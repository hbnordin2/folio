import { delimiterSyntax, fenceSyntax, patternSyntax, prefixSyntax } from '@folio-editor/core'
import { GFM, parser } from '@lezer/markdown'
import { describe, expect, it } from 'vitest'

const dialect = parser.configure([
  GFM,
  delimiterSyntax('Superscript', '^'),
  patternSyntax('WikiLink', /\[\[[^\]]+\]\]/),
  prefixSyntax('Aside', '%% '),
  fenceSyntax('Details', ':::', /^details\b/),
])

/** Every node named in `names`, as `Name[text]`, in document order. */
const nodes = (md: string, names: readonly string[]): string[] => {
  const out: string[] = []
  dialect.parse(md).iterate({
    enter: n => {
      if (names.includes(n.name)) out.push(`${n.name}[${md.slice(n.from, n.to)}]`)
    },
  })
  return out
}

describe('generated syntax', () => {
  it('a delimiter next to a space does not open or close a mark', () => {
    expect(nodes('a ^ b ^ c', ['Superscript'])).toEqual([])
    expect(nodes('x^2^ and ^^y^^', ['Superscript'])).toEqual(['Superscript[^2^]'])
  })

  it('a pattern matches as one atom, and not inside code', () => {
    expect(nodes('see [[Home]] and `[[no]]`', ['WikiLink'])).toEqual(['WikiLink[[[Home]]]'])
  })

  it('a prefix block nests, and gives each line its marker', () => {
    const md = '%% one\n%% %% two\n%%\n%% three\n\nafter'
    expect(nodes(md, ['Aside'])).toEqual(['Aside[%% one\n%% %% two\n%%\n%% three]', 'Aside[%% two]'])
    expect(nodes(md, ['AsideMark'])).toHaveLength(5)
  })

  it('a fence container parses its body as Markdown and ends at its closing fence', () => {
    const md = ':::details Title\n**bold**\n:::\nafter'
    expect(nodes(md, ['Details', 'DetailsInfo', 'StrongEmphasis', 'Paragraph'])).toEqual([
      'Details[:::details Title\n**bold**\n:::]',
      'DetailsInfo[details Title]',
      'Paragraph[**bold**]',
      'StrongEmphasis[**bold**]',
      'Paragraph[after]',
    ])
  })

  it('a closing fence must be as long as its opening', () => {
    const md = '::::details Outer\n:::details Inner\nbody\n:::\nstill outer\n::::\nafter'
    expect(nodes(md, ['Details'])).toEqual([
      'Details[::::details Outer\n:::details Inner\nbody\n:::\nstill outer\n::::]',
      'Details[:::details Inner\nbody\n:::]',
    ])
  })

  it('a fence whose info string does not match is not a container', () => {
    expect(nodes(':::other\ntext\n:::', ['Details'])).toEqual([])
  })
})
