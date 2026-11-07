import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { ensureSyntaxTree } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { blockAt, calloutSyntax, findSuggestion, highlightSyntax, moveBlockSpec } from '@folio-editor/core'
import { GFM, parser } from '@lezer/markdown'
import { describe, expect, it } from 'vitest'

const dialect = parser.configure([GFM, highlightSyntax, calloutSyntax])

/** Every node in the tree as `Name[from,to]`, for asserting what the grammar produced. */
function nodes(md: string, names: readonly string[]): string[] {
  const out: string[] = []
  dialect.parse(md).iterate({
    enter: n => {
      if (names.includes(n.name)) out.push(`${n.name}[${md.slice(n.from, n.to)}]`)
    },
  })
  return out
}

describe('the dialect grammar', () => {
  it('parses ==highlight== with GFM flanking rules', () => {
    expect(nodes('a ==b== and a == b ==', ['Highlight'])).toEqual(['Highlight[==b==]'])
  })

  it('parses a callout as its own block, not a blockquote', () => {
    const md = '> [!tip]- Title\n> body line\n\n> plain quote'
    expect(nodes(md, ['Callout', 'Blockquote'])).toEqual([
      'Callout[> [!tip]- Title\n> body line]',
      'Blockquote[> plain quote]',
    ])
  })

  it('gives every callout line a QuoteMark', () => {
    expect(nodes('> [!note]\n> a\n> b', ['QuoteMark'])).toHaveLength(3)
  })
})

describe('findSuggestion', () => {
  const slash = { char: '/', allowSpaces: false, allowedPrefixes: [' '], startOfLine: false }

  it('finds a trigger at the start of a line', () => {
    expect(findSuggestion('/hea', 4, 10, slash)).toEqual({ range: { from: 10, to: 14 }, query: 'hea' })
  })

  it('needs an allowed prefix before a trigger mid-line, so a URL path is not a trigger', () => {
    expect(findSuggestion('see a/b', 7, 0, slash)).toBeNull()
    expect(findSuggestion('see /b', 6, 0, slash)).toEqual({ range: { from: 4, to: 6 }, query: 'b' })
  })

  it('stops at a space unless spaces are allowed', () => {
    expect(findSuggestion('/heading 2', 10, 0, slash)).toBeNull()
    expect(findSuggestion('/heading 2', 10, 0, { ...slash, allowSpaces: true })?.query).toBe('heading 2')
  })

  it('respects startOfLine', () => {
    expect(findSuggestion('text /x', 7, 0, { ...slash, startOfLine: true })).toBeNull()
  })
})

const state = (doc: string): EditorState =>
  EditorState.create({ doc, extensions: [markdown({ base: markdownLanguage })] })

/** Move the block whose first line starts with `what` to the line that starts with `before`, or to the end for `'end'`. */
function move(doc: string, what: string, before: string): string {
  const s = state(doc)
  ensureSyntaxTree(s, s.doc.length)
  const block = blockAt(s, doc.indexOf(what))
  if (!block) throw new Error(`no block at ${what}`)
  const target = before === 'end' ? doc.length : doc.indexOf(before)
  return s.update(moveBlockSpec(s, block, target)).state.doc.toString()
}

describe('moving blocks', () => {
  it('moves a paragraph with its blank line', () => {
    expect(move('one\n\ntwo\n\nthree', 'three', 'one')).toBe('three\n\none\n\ntwo')
  })

  it('moves the first block to the end', () => {
    expect(move('one\n\ntwo', 'one', 'end')).toBe('two\n\none')
  })

  it('moves a list item with its children', () => {
    expect(move('- a\n- b\n  - b1\n- c', '- b', '- a')).toBe('- b\n  - b1\n- a\n- c')
  })

  it('re-indents a nested item that lands at the top level', () => {
    expect(move('- a\n  - nested\n- c', '  - nested', '- a')).toBe('- nested\n- a\n- c')
  })
})
