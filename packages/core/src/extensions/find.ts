import { type EditorState, StateEffect, type StateEffectType, StateField } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import { readerTextWithPositions } from '../editor/reader-text.ts'
import { Extension } from '../extension/extension.ts'

/** How to search: case-sensitively, and only whole words. */
export interface FindOptions {
  readonly caseSensitive?: boolean
  readonly wholeWord?: boolean
}

/** A search over the reader's text, its matches as document ranges, and the current one. */
export interface FindState {
  readonly query: string
  readonly options: FindOptions
  readonly matches: readonly { readonly from: number; readonly to: number }[]
  /** The index of the current match, or -1. */
  readonly current: number
}

const EMPTY: FindState = { query: '', options: {}, matches: [], current: -1 }

const escapeRegExp = (text: string): string => text.replaceAll(/[.*+?^${}()|[\]\\]/g, ch => `\\${ch}`)

/** The ranges where `query` appears in what the reader sees, mapped back to the document. */
const matchesOf = (state: EditorState, query: string, options: FindOptions): FindState['matches'] => {
  if (query === '') return []
  const { text, positions } = readerTextWithPositions(state)
  const word = options.wholeWord === true ? String.raw`\b` : ''
  const pattern = new RegExp(`${word}${escapeRegExp(query)}${word}`, options.caseSensitive === true ? 'g' : 'gi')
  const out: { from: number; to: number }[] = []
  for (const match of text.matchAll(pattern)) {
    const first = positions[match.index]
    const last = positions[match.index + match[0].length - 1]
    if (first !== undefined && last !== undefined) out.push({ from: first, to: last + 1 })
  }
  return out
}

const setFind: StateEffectType<Pick<FindState, 'query' | 'options' | 'current'>> = StateEffect.define()

/** The search and its matches, kept current as the document changes. */
const findField: StateField<FindState> = StateField.define<FindState>({
  create: () => EMPTY,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setFind)) continue
      const matches = matchesOf(tr.state, effect.value.query, effect.value.options)
      return { ...effect.value, matches, current: Math.min(effect.value.current, matches.length - 1) }
    }
    if (!tr.docChanged || value.query === '') return value
    const matches = matchesOf(tr.state, value.query, value.options)
    return { ...value, matches, current: Math.min(value.current, matches.length - 1) }
  },
  provide: field =>
    EditorView.decorations.from(field, value => {
      const marks = value.matches.map((m, i) => (i === value.current ? currentMatch : match).range(m.from, m.to))
      return marks.length === 0 ? Decoration.none : Decoration.set(marks, true)
    }),
})

const match = Decoration.mark({ class: 'folio-find-match' })
const currentMatch = Decoration.mark({ class: 'folio-find-match folio-find-current' })

/** The editor's search, for a find bar to show its count and position. */
export const findState = (state: EditorState): FindState => state.field(findField, false) ?? EMPTY

/** Replace `range` with `text` as typed text, so document mode keeps it literal. */
const typeOver = (editor: Editor, range: { from: number; to: number }, text: string): void => {
  const view = editor.view
  const replaceSimply = () => view.state.update({ changes: { ...range, insert: text } })
  const handled = view.state
    .facet(EditorView.inputHandler)
    .some(handler => handler(view, range.from, range.to, text, replaceSimply))
  if (!handled) view.dispatch(replaceSimply())
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    find: {
      /** Search the reader's text for `query`, and select the first match at or after the cursor. */
      findText: (query: string, options?: FindOptions) => ReturnType
      findNext: () => ReturnType
      findPrevious: () => ReturnType
      /** Replace the current match with `text`, written as typed, and move to the next. */
      replace: (text: string) => ReturnType
      replaceAll: (text: string) => ReturnType
      /** End the search and remove its highlights. */
      clearFind: () => ReturnType
    }
  }
}

const FIND = 'Mod-f'
const REPLACE = 'Mod-h'

/** Select the match `step` away from the current one, wrapping around, and scroll to it. */
const goTo = (editor: Editor, step: -1 | 0 | 1): boolean => {
  const current = findState(editor.state)
  const count = current.matches.length
  if (count === 0) return false
  const index = (Math.max(current.current, 0) + step + count) % count
  const target = current.matches[index]
  if (!target) return false
  editor.view.dispatch({
    effects: setFind.of({ query: current.query, options: current.options, current: index }),
    selection: { anchor: target.from, head: target.to },
    scrollIntoView: true,
  })
  return true
}

/**
 * Google Docs' find and replace, over the text the reader sees: `bold` matches across `**`, and a
 * link matches its text, not its address. Mod-F and Mod-H ask for a find bar with the `dialog`
 * event (`find`, `replace`); without one, the browser's find runs.
 */
export const Find: Extension = Extension.create({
  name: 'find',
  addMeta: () => ({
    find: { label: 'Find', icon: 'search', shortcut: FIND },
    replace: { label: 'Find and replace', icon: 'replace', shortcut: REPLACE },
  }),
  addCodeMirrorExtensions: () => [findField],
  addCommands: () => ({
    findText:
      (query, options = {}) =>
      ({ editor, state, dispatch }) => {
        const matches = matchesOf(state, query, options)
        const head = state.selection.main.from
        const first = Math.max(
          0,
          matches.findIndex(m => m.from >= head),
        )
        const target = matches[first]
        dispatch?.({
          effects: setFind.of({ query, options, current: target ? first : -1 }),
          ...(target && { selection: { anchor: target.from, head: target.to }, scrollIntoView: true }),
        })
        return editor.isEditable || matches.length > 0
      },
    findNext:
      () =>
      ({ editor, dispatch }) =>
        dispatch === undefined ? findState(editor.state).matches.length > 0 : goTo(editor, 1),
    findPrevious:
      () =>
      ({ editor, dispatch }) =>
        dispatch === undefined ? findState(editor.state).matches.length > 0 : goTo(editor, -1),
    replace:
      text =>
      ({ editor, dispatch }) => {
        const current = findState(editor.state)
        const target = current.matches[current.current]
        if (!target) return false
        if (dispatch) {
          typeOver(editor, target, text)
          // The matches were found again after the edit; the one at this index is the next.
          goTo(editor, 0)
        }
        return true
      },
    replaceAll:
      text =>
      ({ editor, dispatch }) => {
        const { matches } = findState(editor.state)
        if (matches.length === 0) return false
        if (dispatch) for (const target of matches.toReversed()) typeOver(editor, target, text)
        return true
      },
    clearFind:
      () =>
      ({ dispatch }) => {
        dispatch?.({ effects: setFind.of({ query: '', options: {}, current: -1 }) })
        return true
      },
  }),
  addKeyboardShortcuts: () => ({
    [FIND]: ({ editor }) => editor.commands.openDialog('find'),
    [REPLACE]: ({ editor }) => editor.commands.openDialog('replace'),
  }),
})
