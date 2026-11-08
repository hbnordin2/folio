import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import type { Editor } from '../../editor/editor.ts'
import type { Command, CommandProps } from '../../editor/types.ts'
import { Extension } from '../../extension/extension.ts'
import { blockAt, type DraggableBlock, lineRange, moveBlockSpec, removalOf } from '../../helpers/blocks.ts'
import { childrenNamed } from '../../helpers/syntax.ts'
import { blockHighlight, setBlockHighlight } from './block-highlight.ts'
import { type BlockType, blockTypeAt, turnChange } from './block-turn.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    blockCommands: {
      /** Copy the block at `pos` directly after itself, with the cursor in the copy. */
      duplicateBlock: (pos: number) => ReturnType
      /** Swap the block at `pos` with its previous neighbour at the same level. */
      moveBlockUp: (pos: number) => ReturnType
      /** Swap the block at `pos` with its next neighbour at the same level. */
      moveBlockDown: (pos: number) => ReturnType
      deleteBlock: (pos: number) => ReturnType
      /** Rewrite the text block at `pos` as `type`, keeping its text. */
      turnBlockInto: (pos: number, type: BlockType) => ReturnType
      /** Tint the block at `pos`, or clear the tint with `null`. */
      highlightBlock: (pos: number | null) => ReturnType
      /** Emit `blockMenu` for the cursor's block. False when nothing listens. */
      openBlockMenu: () => ReturnType
    }
  }
}

const DUPLICATE = 'Mod-d'
const MOVE_UP = 'Alt-Shift-ArrowUp'
const MOVE_DOWN = 'Alt-Shift-ArrowDown'
const OPEN_MENU = 'Mod-.'

/** The blocks at `block`'s level: its list's items, or the document's top-level blocks. */
const siblingsOf = (state: EditorState, block: DraggableBlock): SyntaxNode[] => {
  if (block.listItem) return block.node.parent ? childrenNamed(block.node.parent, 'ListItem') : []
  const out: SyntaxNode[] = []
  for (let child = syntaxTree(state).topNode.firstChild; child; child = child.nextSibling) out.push(child)
  return out
}

/** The line start that takes `block` past one neighbour in direction `step`, or `null` at the end of its level. */
const moveTarget = (state: EditorState, block: DraggableBlock, step: 1 | -1): number | null => {
  const { doc } = state
  const siblings = siblingsOf(state, block)
  const at = siblings.findIndex(node => node.from === block.node.from)
  const neighbour = at === -1 ? undefined : siblings[at + step]
  if (!neighbour) return null
  if (step < 0) return doc.lineAt(neighbour.from).from
  if (block.listItem) {
    const end = doc.lineAt(neighbour.to)
    return end.number < doc.lines ? doc.line(end.number + 1).from : doc.length
  }
  const beyond = siblings[at + 2]
  return beyond ? doc.lineAt(beyond.from).from : doc.length
}

/** What deleting `block` removes: the whole list when it is that top-level list's only item. */
const deletedBlock = (state: EditorState, block: DraggableBlock): DraggableBlock => {
  const list = block.listItem ? block.node.parent : null
  if (list?.parent?.name !== 'Document' || childrenNamed(list, 'ListItem').length > 1) return block
  return { ...lineRange(state, list), listItem: false, node: list }
}

const move =
  (pos: number, step: 1 | -1) =>
  ({ state, dispatch }: CommandProps): boolean => {
    const block = blockAt(state, pos)
    const target = block && moveTarget(state, block, step)
    if (!block || target === null) return false
    dispatch?.({ ...moveBlockSpec(state, block, target), userEvent: 'move.line' })
    return true
  }

/** Where a keyboard opens the menu: the cursor's block, unless the cursor is in a table cell. */
const cursorBlock = (editor: Editor): DraggableBlock | null =>
  editor.inlineEditor ? null : blockAt(editor.state, editor.state.selection.main.head)

/** Run `run` on the cursor's block; false in a table cell, where the block is the table. */
const onCursorBlock =
  (run: (editor: Editor, pos: number) => boolean) =>
  ({ editor }: { readonly editor: Editor }): boolean => {
    const block = cursorBlock(editor)
    return block !== null && run(editor, block.from)
  }

const duplicateBlock =
  (pos: number): Command =>
  ({ state, dispatch }) => {
    const block = blockAt(state, pos)
    if (!block) return false
    const text = state.sliceDoc(block.from, block.to)
    const insert = `${block.listItem ? '\n' : '\n\n'}${text}`
    dispatch?.({
      changes: { from: block.to, insert },
      selection: { anchor: block.to + insert.length },
      userEvent: 'input.duplicate',
    })
    return true
  }

const deleteBlock =
  (pos: number): Command =>
  ({ state, dispatch }) => {
    const block = blockAt(state, pos)
    if (!block) return false
    dispatch?.({ changes: removalOf(state, deletedBlock(state, block)), userEvent: 'delete.block' })
    return true
  }

const turnBlockInto =
  (pos: number, type: BlockType): Command =>
  ({ state, dispatch }) => {
    const block = blockAt(state, pos)
    const current = blockTypeAt(state, pos)
    if (!block || current === null) return false
    if (current === type) return true
    const changes = turnChange(state, block, type)
    if (!changes) return false
    dispatch?.({ changes, userEvent: 'input.format' })
    return true
  }

const highlightBlock =
  (pos: number | null): Command =>
  ({ state, dispatch }) => {
    if (pos === null) {
      dispatch?.({ effects: setBlockHighlight.of(null) })
      return true
    }
    const block = blockAt(state, pos)
    if (!block) return false
    dispatch?.({ effects: setBlockHighlight.of({ from: block.from, to: block.to }) })
    return true
  }

const openBlockMenu =
  (): Command =>
  ({ editor, dispatch }) => {
    const block = cursorBlock(editor)
    if (!block || !editor.listens('blockMenu')) return false
    if (dispatch) {
      const box = editor.view.coordsAtPos(block.from, 1)
      const content = editor.view.contentDOM.getBoundingClientRect()
      editor.emit('blockMenu', { editor, pos: block.from, x: box?.left ?? content.left, y: box?.bottom ?? content.top })
    }
    return true
  }

/** Duplicate, move, delete and retype whole blocks. Each is an edit of the block's Markdown. */
export const BlockCommands: Extension = Extension.create({
  name: 'blockCommands',
  addMeta: () => ({
    duplicateBlock: { label: 'Duplicate', icon: 'copy', shortcut: DUPLICATE, group: 'Blocks' },
    moveBlockUp: { label: 'Move up', icon: 'arrow-up', shortcut: MOVE_UP, group: 'Blocks' },
    moveBlockDown: { label: 'Move down', icon: 'arrow-down', shortcut: MOVE_DOWN, group: 'Blocks' },
    openBlockMenu: { label: 'Block options', icon: 'ellipsis-vertical', shortcut: OPEN_MENU, group: 'Blocks' },
  }),
  addCommands: () => ({
    duplicateBlock,
    moveBlockUp: pos => props => move(pos, -1)(props),
    moveBlockDown: pos => props => move(pos, 1)(props),
    deleteBlock,
    turnBlockInto,
    highlightBlock,
    openBlockMenu,
  }),
  addKeyboardShortcuts: () => ({
    [DUPLICATE]: onCursorBlock((editor, pos) => editor.commands.duplicateBlock(pos)),
    [MOVE_UP]: onCursorBlock((editor, pos) => editor.commands.moveBlockUp(pos)),
    [MOVE_DOWN]: onCursorBlock((editor, pos) => editor.commands.moveBlockDown(pos)),
    [OPEN_MENU]: ({ editor }) => editor.commands.openBlockMenu(),
  }),
  addCodeMirrorExtensions: () => [blockHighlight],
})
