import type { EditorState } from '@codemirror/state'
import { blockAt, type DraggableBlock } from '../../helpers/blocks.ts'
import { linePrefix, withoutLinePrefix } from '../../helpers/text-commands.ts'

/** The text block types, named as the features that draw them. */
export type BlockType =
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'heading6'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'blockquote'
  | 'codeBlock'
  | 'callout'

const TYPE_OF_NODE: Readonly<Record<string, BlockType>> = {
  Paragraph: 'paragraph',
  ATXHeading1: 'heading1',
  ATXHeading2: 'heading2',
  ATXHeading3: 'heading3',
  ATXHeading4: 'heading4',
  ATXHeading5: 'heading5',
  ATXHeading6: 'heading6',
  Blockquote: 'blockquote',
}

/** What a type's single line starts with. */
const LIST_MARKER: Partial<Record<BlockType, string>> = { bulletList: '- ', orderedList: '1. ', taskList: '- [ ] ' }
const HEADING_MARKER: Partial<Record<BlockType, string>> = {
  heading1: '# ',
  heading2: '## ',
  heading3: '### ',
  heading4: '#### ',
  heading5: '##### ',
  heading6: '###### ',
}

const listItemType = (line: string): BlockType => {
  const marker = linePrefix(line)
  if (marker.includes('[')) return 'taskList'
  return /\d/.test(marker) ? 'orderedList' : 'bulletList'
}

/** The type of the text block at `pos`, or `null` for any other block. */
export const blockTypeAt = (state: EditorState, pos: number): BlockType | null => {
  const block = blockAt(state, pos)
  if (!block) return null
  if (block.listItem) return listItemType(state.doc.lineAt(block.from).text)
  return TYPE_OF_NODE[block.node.name] ?? null
}

const quoted = (lines: readonly string[]): string[] => lines.map(line => (line === '' ? '>' : `> ${line}`))

/** A fence longer than any run of backticks in `lines`. */
const fenceFor = (lines: readonly string[]): string => {
  const longest = Math.max(0, ...lines.flatMap(line => (line.match(/`+/g) ?? []).map(run => run.length)))
  return '`'.repeat(Math.max('```'.length, longest + 1))
}

/** `lines` written as `type`. */
const written = (type: BlockType, lines: readonly string[]): string => {
  const joined = lines.filter(line => line.trim() !== '').join(' ')
  const single = LIST_MARKER[type] ?? HEADING_MARKER[type]
  if (single !== undefined) return single + joined
  if (type === 'blockquote') return quoted(lines).join('\n')
  if (type === 'callout') return ['> [!note]', ...quoted(lines)].join('\n')
  if (type === 'codeBlock') {
    const fence = fenceFor(lines)
    return [fence, ...lines, fence].join('\n')
  }
  return lines.join('\n')
}

interface TurnChange {
  readonly from: number
  readonly to: number
  readonly insert: string
}

/** The blank lines a list item needs when it leaves its list, so its text does not continue a neighbour's. */
const outsideList = (state: EditorState, block: DraggableBlock, text: string): string => {
  const { doc } = state
  const line = doc.lineAt(block.from).number
  const before = line > 1 && doc.line(line - 1).text.trim() !== '' ? '\n' : ''
  const after = line < doc.lines && doc.line(line + 1).text.trim() !== '' ? '\n' : ''
  return before + text + after
}

/** The rewrite of list item `block` as `type`, or `null` when it cannot leave its list. */
const turnListItem = (state: EditorState, block: DraggableBlock, type: BlockType): TurnChange | null => {
  const first = state.doc.lineAt(block.from)
  const indent = /^\s*/.exec(first.text)?.[0] ?? ''
  const marker = LIST_MARKER[type]
  if (marker !== undefined) {
    return { from: first.from, to: first.to, insert: indent + marker + withoutLinePrefix(first.text) }
  }
  // Children have nowhere to go, and a nested item would stay inside its parent as a continuation.
  if (indent !== '' || block.to > first.to) return null
  return {
    from: first.from,
    to: first.to,
    insert: outsideList(state, block, written(type, [withoutLinePrefix(first.text)])),
  }
}

/** The rewrite of the text block `block` as `type`, or `null` when it cannot become one. */
export const turnChange = (state: EditorState, block: DraggableBlock, type: BlockType): TurnChange | null => {
  if (block.listItem) return turnListItem(state, block, type)
  const source = state.sliceDoc(block.from, block.to).split('\n')
  const lines = block.node.name === 'Paragraph' ? source : source.map(line => withoutLinePrefix(line))
  return { from: block.from, to: block.to, insert: written(type, lines) }
}
