import { EditorSelection, EditorState, type TransactionSpec } from '@codemirror/state'
import { insertBlockSpec, linePrefix, setLinePrefixSpec, togglePrefixSpec, toggleWrapSpec } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'

/**
 * A document with the selection marked: `|` for the cursor, or `«` … `»` for a range (not `[`,
 * which Markdown uses). Every command here is tested as text in, text out.
 */
function at(marked: string): EditorState {
  const anchor = marked.indexOf('«')
  if (anchor !== -1) {
    const head = marked.indexOf('»') - 1
    return EditorState.create({
      doc: marked.replace('«', '').replace('»', ''),
      selection: EditorSelection.single(anchor, head),
    })
  }
  const cursor = marked.indexOf('|')
  return EditorState.create({ doc: marked.replace('|', ''), selection: EditorSelection.cursor(cursor) })
}

/** The document after applying a spec, with the selection marked the same way. */
function show(state: EditorState, spec: TransactionSpec | null): string {
  if (!spec) return 'null'
  const next = state.update(spec).state
  const { from, to, empty } = next.selection.main
  const doc = next.doc.toString()
  return empty
    ? `${doc.slice(0, from)}|${doc.slice(from)}`
    : `${doc.slice(0, from)}«${doc.slice(from, to)}»${doc.slice(to)}`
}

describe('toggleWrapSpec', () => {
  it('wraps a selection', () => {
    const s = at('a «word» b')
    expect(show(s, toggleWrapSpec(s, '**'))).toBe('a **«word»** b')
  })

  it('unwraps when the markers sit just outside the selection', () => {
    const s = at('a **«word»** b')
    expect(show(s, toggleWrapSpec(s, '**'))).toBe('a «word» b')
  })

  it('unwraps when the selection includes the markers', () => {
    const s = at('a «**word**» b')
    expect(show(s, toggleWrapSpec(s, '**'))).toBe('a «word» b')
  })

  it('adds italic inside bold instead of eating one star of the bold', () => {
    const s = at('**«word»**')
    expect(show(s, toggleWrapSpec(s, '*'))).toBe('***«word»***')
  })

  it('inserts an empty pair at a cursor, with the cursor between', () => {
    const s = at('a | b')
    expect(show(s, toggleWrapSpec(s, '`'))).toBe('a `|` b')
  })
})

describe('setLinePrefixSpec', () => {
  it('turns a paragraph into a heading', () => {
    const s = at('Ti|tle')
    expect(show(s, setLinePrefixSpec(s, '## '))).toBe('## Ti|tle')
  })

  it('replaces one block marker with another', () => {
    const s = at('- [ ] ta|sk')
    expect(show(s, setLinePrefixSpec(s, '> '))).toBe('> ta|sk')
  })

  it('toggles a list off when every selected line already is one', () => {
    const s = at('- «a\n- b»')
    expect(show(s, setLinePrefixSpec(s, '- ', true))).toBe('«a\nb»')
  })

  it('counts numbered items up from one and leaves blank lines alone', () => {
    const s = at('«a\n\nb\nc»')
    expect(show(s, setLinePrefixSpec(s, '1. '))).toBe('«1. a\n\n2. b\n3. c»')
  })

  it('treats any number and any task state as the same kind when toggling', () => {
    const s = at('«3. a\n7. b»')
    expect(show(s, setLinePrefixSpec(s, '1. ', true))).toBe('«a\nb»')
  })

  it('returns null when nothing would change', () => {
    const s = at('## Ti|tle')
    expect(setLinePrefixSpec(s, '## ')).toBeNull()
  })
})

describe('insertBlockSpec', () => {
  it('fills a blank line', () => {
    const s = at('a\n\n|')
    expect(show(s, insertBlockSpec(s, '---\n', 4))).toBe('a\n\n---\n|')
  })

  it('goes after a line with text, separated by a blank line', () => {
    const s = at('a|')
    expect(show(s, insertBlockSpec(s, '$$\n\n$$', 3))).toBe('a\n\n$$\n|\n$$')
  })
})

describe('linePrefix', () => {
  it.each([
    ['# h', '# '],
    ['###### h', '###### '],
    ['> q', '> '],
    ['- [x] t', '- [x] '],
    ['* b', '* '],
    ['12) n', '12) '],
    ['plain', ''],
    ['#nospace', ''],
  ])('reads %j as %j', (line, prefix) => {
    expect(linePrefix(line)).toBe(prefix)
  })
})

describe('togglePrefixSpec', () => {
  it('adds the prefix to each selected line, keeping markers already there', () => {
    expect(show(at('«one\n- two»'), togglePrefixSpec(at('«one\n- two»'), '%% '))).toBe('«%% one\n%% - two»')
  })

  it('removes it when every non-blank selected line has it, including a bare marker line', () => {
    const state = at('«%% one\n%%\n%% two»')
    expect(show(state, togglePrefixSpec(state, '%% '))).toBe('«one\n\ntwo»')
  })

  it('adds it only where it is missing when some lines have it', () => {
    const state = at('«%% one\ntwo»')
    expect(show(state, togglePrefixSpec(state, '%% '))).toBe('«%% one\n%% two»')
  })
})
