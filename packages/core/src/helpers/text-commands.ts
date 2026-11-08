import { type ChangeSpec, EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state'
import type { CommandProps } from '../editor/types.ts'
import { isInside } from './syntax.ts'

/**
 * Text edits that commands share. Each takes the state and returns the edit as a spec, or `null`
 * when it does not apply, so it is testable with an `EditorState` and no view.
 */

/** Whether the cursor is in a GFM table, whose cells hold inline text only, so no block can go there. */
export const inTable = (state: EditorState): boolean => isInside(state, 'Table')

/**
 * Wrap each selection range in `open`…`close`, or unwrap it when it is already wrapped (either
 * just outside the range, or as the range's own first and last characters).
 */
export const toggleWrapSpec = (state: EditorState, open: string, close: string = open): TransactionSpec => {
  return {
    ...state.changeByRange(range => {
      const openFrom = range.from - open.length
      const closeTo = range.to + close.length
      const before = state.sliceDoc(openFrom, range.from)
      const after = state.sliceDoc(range.to, closeTo)
      // `*` is also the inside of `**`: a single star next to another star belongs to bold.
      const partOfLonger =
        state.sliceDoc(openFrom - 1, openFrom) === open[0] && state.sliceDoc(closeTo, closeTo + 1) === close[0]
      if (before === open && after === close && !partOfLonger) {
        return {
          changes: [
            { from: openFrom, to: range.from },
            { from: range.to, to: closeTo },
          ],
          range: EditorSelection.range(openFrom, range.to - open.length),
        }
      }
      const text = state.sliceDoc(range.from, range.to)
      if (text.length > open.length + close.length && text.startsWith(open) && text.endsWith(close)) {
        return {
          changes: { from: range.from, to: range.to, insert: text.slice(open.length, text.length - close.length) },
          range: EditorSelection.range(range.from, range.to - open.length - close.length),
        }
      }
      return {
        changes: [
          { from: range.from, insert: open },
          { from: range.to, insert: close },
        ],
        range: EditorSelection.range(range.from + open.length, range.to + open.length),
      }
    }),
    scrollIntoView: true,
    userEvent: 'input.format',
  }
}

/** A command that toggles `open`…`close` around the selection. */
export const toggleWrap = (props: CommandProps, open: string, close: string = open): boolean => {
  props.dispatch?.(toggleWrapSpec(props.state, open, close))
  return true
}

const BLOCK_PREFIX = /^(\s*)(#{1,6} |> ?|[-*+] \[[ x]\] |[-*+] |\d+[.)] )?/i

/** The block marker at the start of a line, such as `## `, `- [ ] `, `> ` or `1. `, or `''`. */
export const linePrefix = (text: string): string => {
  return BLOCK_PREFIX.exec(text)?.[2] ?? ''
}

/** `text` without its indent and block marker. */
export const withoutLinePrefix = (text: string): string => text.replace(BLOCK_PREFIX, '')

/** Markers compare by kind: any number is `1. `, any task state is `- [ ] `. */
const prefixKind = (prefix: string): string => {
  return prefix.replace(/\d+/, '1').replace(/\[x\]/i, '[ ]').replace(/^[*+]/, '-').trimEnd()
}

/**
 * Give every selected line the block marker `prefix` (`''` for a paragraph). Numbered lists count
 * up from 1. With `toggle`, when every non-blank selected line already has a marker of this kind,
 * they become paragraphs instead.
 */
export const setLinePrefixSpec = (state: EditorState, prefix: string, toggle = false): TransactionSpec | null => {
  const sel = state.selection.main
  const first = state.doc.lineAt(sel.from).number
  const last = state.doc.lineAt(sel.to).number
  const lines = Array.from({ length: last - first + 1 }, (_, i) => state.doc.line(first + i))
  const nonBlank = lines.filter(l => l.text.trim() !== '' || first === last)
  const allHave = toggle && nonBlank.every(l => prefixKind(linePrefix(l.text)) === prefixKind(prefix))
  const target = allHave ? '' : prefix
  const numbered = /^\d+\. $/.test(target)
  const changes = nonBlank.map((l, i) => {
    const m = BLOCK_PREFIX.exec(l.text)
    const from = l.from + (m?.[1]?.length ?? 0)
    const to = from + (m?.[2]?.length ?? 0)
    const insert = numbered ? `${String(i + 1)}. ` : target
    return { from, to, insert }
  })
  if (changes.every(c => state.sliceDoc(c.from, c.to) === c.insert)) return null
  const changeSet = state.changes(changes)
  return {
    changes: changeSet,
    // A cursor stays after the new marker; a range grows to cover the markers of its lines.
    selection: sel.empty
      ? EditorSelection.cursor(changeSet.mapPos(sel.head, 1))
      : EditorSelection.range(
          changeSet.mapPos(sel.anchor, sel.anchor <= sel.head ? -1 : 1),
          changeSet.mapPos(sel.head, sel.anchor <= sel.head ? 1 : -1),
        ),
    userEvent: 'input.format',
  }
}

export const setLinePrefix = (props: CommandProps, prefix: string, toggle = false): boolean => {
  if (inTable(props.state)) return false
  const spec = setLinePrefixSpec(props.state, prefix, toggle)
  if (!spec) return false
  props.dispatch?.(spec)
  return true
}

/**
 * Insert a block on its own lines at the cursor: on the cursor's line when it is blank, otherwise
 * after it with a blank line between. The cursor goes `cursorOffset` characters into the block.
 */
export const insertBlockSpec = (
  state: EditorState,
  block: string,
  cursorOffset: number = block.length,
): TransactionSpec => {
  const line = state.doc.lineAt(state.selection.main.head)
  const blank = line.text.trim() === ''
  const from = blank ? line.from : line.to
  const lead = blank ? '' : '\n\n'
  const nextLine = line.number < state.doc.lines ? state.doc.line(line.number + 1) : null
  const trail = nextLine && nextLine.text.trim() !== '' ? '\n' : ''
  return {
    changes: { from, to: line.to, insert: lead + block + trail },
    selection: { anchor: from + lead.length + cursorOffset },
    scrollIntoView: true,
    userEvent: 'input.format',
  }
}

export const insertBlock = (props: CommandProps, block: string, cursorOffset?: number): boolean => {
  if (inTable(props.state)) return false
  props.dispatch?.(insertBlockSpec(props.state, block, cursorOffset))
  return true
}

/** The selected lines, first to last. */
const selectedLines = (state: EditorState): { from: number; to: number; text: string }[] => {
  const sel = state.selection.main
  const first = state.doc.lineAt(sel.from).number
  const last = state.doc.lineAt(sel.to).number
  return Array.from({ length: last - first + 1 }, (_, i) => state.doc.line(first + i))
}

/**
 * Add `prefix` to the start of every selected line that lacks it, keeping any marker already
 * there, so blocks nest. When every non-blank selected line has it, remove it instead.
 */
export const togglePrefixSpec = (state: EditorState, prefix: string): TransactionSpec => {
  const lines = selectedLines(state)
  const nonBlank = lines.filter(l => l.text.trim() !== '' || lines.length === 1)
  const bare = prefix.trimEnd()
  const has = (text: string): boolean => text.startsWith(prefix) || (bare !== '' && text.trimEnd() === bare)
  const remove = nonBlank.every(l => has(l.text))
  const changes = nonBlank.flatMap((l): ChangeSpec[] => {
    if (remove) return [{ from: l.from, to: l.from + Math.min(prefix.length, l.text.length) }]
    return has(l.text) ? [] : [{ from: l.from, insert: prefix }]
  })
  const changeSet = state.changes(changes)
  const { anchor, head } = state.selection.main
  const forward = anchor <= head
  // A range grows to cover the markers of its lines, as `setLinePrefixSpec` does.
  return {
    changes: changeSet,
    selection: EditorSelection.range(
      changeSet.mapPos(anchor, forward ? -1 : 1),
      changeSet.mapPos(head, forward ? 1 : -1),
    ),
    scrollIntoView: true,
    userEvent: 'input.format',
  }
}

export const togglePrefix = (props: CommandProps, prefix: string): boolean => {
  if (inTable(props.state)) return false
  props.dispatch?.(togglePrefixSpec(props.state, prefix))
  return true
}

/**
 * Put `open` on a line before the selected lines and `close` on a line after them, as for a fenced
 * container.
 */
export const wrapLinesSpec = (state: EditorState, open: string, close: string): TransactionSpec => {
  const lines = selectedLines(state)
  const first = lines[0]
  const last = lines.at(-1)
  if (!first || !last) return {}
  return {
    changes: [
      { from: first.from, insert: `${open}\n` },
      { from: last.to, insert: `\n${close}` },
    ],
    scrollIntoView: true,
    userEvent: 'input.format',
  }
}

/** Remove the lines at `openFrom` and, when given, `closeFrom`: a container's fence lines. */
export const unwrapLinesSpec = (state: EditorState, openFrom: number, closeFrom: number | null): TransactionSpec => {
  const open = state.doc.lineAt(openFrom)
  const close = closeFrom === null ? null : state.doc.lineAt(closeFrom)
  const changes = [{ from: open.from, to: Math.min(open.to + 1, state.doc.length) }]
  if (close && close.number !== open.number) changes.push({ from: Math.max(close.from - 1, 0), to: close.to })
  return { changes, scrollIntoView: true, userEvent: 'input.format' }
}
