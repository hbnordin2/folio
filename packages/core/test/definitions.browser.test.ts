import { type Editor, Mark, Node, StarterKit } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, press, until } from './helpers.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    superscript: { toggleSuperscript: () => ReturnType }
    aside: { toggleAside: () => ReturnType }
    details: { toggleDetails: () => ReturnType }
    loud: { toggleLoud: () => ReturnType }
  }
}

const Superscript = Mark.create({
  name: 'superscript',
  syntax: { delimiter: '^' },
  shortcut: 'Mod-.',
  meta: { icon: 'superscript' },
})

const WikiLink = Node.create({
  name: 'wikiLink',
  syntax: { pattern: /\[\[(?<target>[^\]|]+)(?:\|(?<label>[^\]]+))?\]\]/ },
})

const Aside = Node.create({ name: 'aside', syntax: { prefix: '%% ' } })

const Details = Node.create({
  name: 'details',
  syntax: { fence: ':::', info: /details(?:\s+(?<summary>.*))?/ },
})

const DEFINITIONS = [StarterKit, Superscript, WikiLink, Aside, Details]

const withDefinitions = (content: string): Editor => makeEditor(content, { extensions: DEFINITIONS })

/** The elements in the editor with `className`, as their text. */
const drawn = (editor: Editor, className: string): string[] =>
  Array.from(editor.view.contentDOM.querySelectorAll(`.${className}`), el => el.textContent)

describe('syntax definitions', () => {
  it('a mark defined by its delimiter renders, toggles and reports itself', async () => {
    const editor = withDefinitions('x^2^ and word')
    await until(() => drawn(editor, 'folio-superscript').length > 0)
    expect(drawn(editor, 'folio-superscript')).toEqual(['2'])
    editor.view.dispatch({ selection: { anchor: indexIn(editor, '2') } })
    expect(editor.isActive('superscript')).toBe(true)
    expect(editor.getMeta('superscript')).toEqual({ label: 'Superscript', icon: 'superscript', shortcut: 'Mod-.' })
    const word = indexIn(editor, 'word')
    editor.view.dispatch({ selection: { anchor: word, head: word + 4 } })
    expect(editor.isActive('superscript')).toBe(false)
    press(editor.view.contentDOM, 'Mod-.')
    expect(editor.getMarkdown()).toBe('x^2^ and ^word^')
  })

  it("a pattern node's named groups are its fields", () => {
    const editor = withDefinitions('Go [[Home|start]] or [[Away]]')
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'Home', 1) } })
    expect(editor.getAttributes('wikiLink')).toEqual({ target: 'Home', label: 'start' })
    expect(editor.isActive('wikiLink', { target: 'Home' })).toBe(true)
    expect(drawn(editor, 'folio-wiki-link')).toEqual(['[[Home|start]]', '[[Away]]'])
    expect(editor.commands.updateAttributes('wikiLink', { label: 'begin' })).toBe(true)
    expect(editor.getMarkdown()).toBe('Go [[Home|begin]] or [[Away]]')
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'Away', 1) } })
    expect(editor.getAttributes('wikiLink')).toEqual({ target: 'Away', label: null })
    // An absent optional group has no text to rewrite.
    expect(editor.commands.updateAttributes('wikiLink', { label: 'x' })).toBe(false)
  })

  it('a prefix block draws its lines and toggles its marker', async () => {
    const editor = withDefinitions('one\ntwo')
    editor.view.dispatch({ selection: { anchor: 0, head: editor.state.doc.length } })
    expect(editor.commands.toggleAside()).toBe(true)
    expect(editor.getMarkdown()).toBe('%% one\n%% two')
    await until(() => editor.view.contentDOM.querySelectorAll('.cm-line.folio-aside').length === 2)
    expect(editor.isActive('aside')).toBe(true)
    editor.commands.toggleAside()
    expect(editor.getMarkdown()).toBe('one\ntwo')
  })

  it('a fence container parses its body as Markdown', async () => {
    const editor = withDefinitions(':::details Title\n**bold**\n:::\n\nafter')
    await until(() => drawn(editor, 'folio-strong').length > 0)
    expect(drawn(editor, 'folio-strong')).toEqual(['bold'])
    expect(drawn(editor, 'folio-details-title')).toEqual(['details Title'])
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'bold') } })
    expect(editor.getAttributes('details')).toEqual({ summary: 'Title' })
    expect(editor.commands.updateAttributes('details', { summary: 'Shown' })).toBe(true)
    expect(editor.getMarkdown()).toBe(':::details Shown\n**bold**\n:::\n\nafter')
    editor.commands.toggleDetails()
    expect(editor.getMarkdown()).toBe('**bold**\n\nafter')
    editor.commands.toggleDetails()
    expect(editor.getMarkdown()).toBe(':::details\n**bold**\n:::\n\nafter')
  })

  it('a key the definition writes replaces only that generated part', () => {
    const Loud = Mark.create({
      name: 'loud',
      syntax: { delimiter: '!!' },
      addCommands: () => ({
        toggleLoud:
          () =>
          ({ commands }) =>
            commands.insertMarkdown('LOUD'),
      }),
    })
    const editor = makeEditor('a !!b!! c', { extensions: [StarterKit, Loud] })
    expect(drawn(editor, 'folio-loud')).toEqual(['b'])
    expect(editor.commands.toggleLoud()).toBe(true)
    expect(editor.getMarkdown()).toBe('LOUDa !!b!! c')
    const Quiet = Loud.configure({ HTMLAttributes: { class: 'quiet' } })
    const other = makeEditor('!!b!!', { extensions: [StarterKit, Quiet] })
    expect(drawn(other, 'quiet')).toEqual(['b'])
  })

  it('definitions keep any document byte for byte', async () => {
    const chars = fc.constantFrom(
      'a',
      ' ',
      '\n',
      '^',
      '[',
      ']',
      '|',
      '%',
      ':',
      '*',
      '>',
      '-',
      'd',
      'e',
      't',
      'i',
      'l',
      's',
    )
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: chars, maxLength: 60 }), fc.nat(), async (md, at) => {
        const editor = withDefinitions(md)
        await focusAt(editor, md.length > 0 ? at % (md.length + 1) : 0)
        expect(editor.getMarkdown()).toBe(md)
        editor.destroy()
      }),
      { numRuns: 60 },
    )
  })
})
