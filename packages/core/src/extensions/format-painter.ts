import { EditorView } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'

/** The marks paint format copies. Links are left out, as in Docs. */
const MARKS = ['bold', 'italic', 'strike', 'highlight', 'code'] as const

/** A heading level, as the heading extension's `setHeading` takes it. */
type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

// Keyed by tag name so the levels are named values rather than bare numbers.
const LEVELS: readonly HeadingLevel[] = Object.values({ h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const)

/** A paragraph style: normal text, a heading level, or a quote. */
type BlockStyle = 'paragraph' | 'quote' | HeadingLevel

/** The formatting paint format copies: inline marks and the paragraph style. */
interface Format {
  readonly marks: readonly string[]
  readonly block: BlockStyle | null
}

/** The painter of one editor: whether it is on, and what it copied. */
interface Painter {
  active: boolean
  sticky: boolean
  format: Format | null
  copied: Format | null
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    formatPainter: {
      /**
       * Docs' paint format: copy the selection's formatting, to apply to the next selection. With
       * `sticky`, it applies until `stopFormatPainter` or Escape.
       */
      startFormatPainter: (options?: { sticky?: boolean }) => ReturnType
      /** Turn paint format off. False when it is not on. */
      stopFormatPainter: () => ReturnType
      /** Docs' copy text formatting (Mod-Alt-c in document mode): remember the selection's formatting. */
      copyFormat: () => ReturnType
      /** Docs' paste text formatting (Mod-Alt-v in document mode): give the selection the copied formatting. */
      pasteFormat: () => ReturnType
    }
  }
}

const painters = new WeakMap<Editor, Painter>()

const painterOf = (editor: Editor): Painter => {
  const found = painters.get(editor)
  if (found) return found
  const painter: Painter = { active: false, sticky: false, format: null, copied: null }
  painters.set(editor, painter)
  return painter
}

/** Whether paint format is on in `editor`, and whether it stays on after applying. */
export const formatPainterState = (editor: Editor): { readonly active: boolean; readonly sticky: boolean } => {
  const { active, sticky } = painterOf(editor)
  return { active, sticky }
}

const blockStyleAt = (editor: Editor): BlockStyle | null => {
  if (editor.isActive('bulletList') || editor.isActive('orderedList') || editor.isActive('taskList')) return null
  const level = LEVELS.find(l => editor.isActive('heading', { level: l }))
  if (level !== undefined) return level
  return editor.isActive('blockquote') ? 'quote' : 'paragraph'
}

const formatAt = (editor: Editor): Format => ({
  marks: MARKS.filter(name => editor.isActive(name)),
  block: blockStyleAt(editor),
})

const announce = (editor: Editor, painter: Painter): void => {
  editor.emit('formatPainter', { editor, active: painter.active, sticky: painter.sticky })
}

/**
 * Give the selection exactly `format`, in one transaction: clear its marks, wrap it in the copied
 * ones, and set its paragraph style unless either side is a list.
 */
const applyFormat = (editor: Editor, format: Format): boolean => {
  if (editor.state.selection.main.empty) return false
  const target = blockStyleAt(editor)
  const chain = editor.chain().clearFormatting()
  for (const name of format.marks) chain.toggleNode(name)
  if (target !== null && format.block !== null && format.block !== target) {
    if (target === 'quote') chain.toggleBlockquote()
    if (format.block === 'quote') chain.setParagraph().toggleBlockquote()
    else if (format.block === 'paragraph') chain.setParagraph()
    else chain.setHeading({ level: format.block })
  }
  chain.run()
  return true
}

/** Applies the painter's formatting to a finished selection, and turns it off unless sticky. */
const paint = (editor: Editor): void => {
  const painter = painterOf(editor)
  if (!painter.active || painter.format === null || editor.state.selection.main.empty) return
  applyFormat(editor, painter.format)
  if (painter.sticky) return
  painter.active = false
  painter.format = null
  announce(editor, painter)
}

const COPY = 'Mod-Alt-c'
const PASTE = 'Mod-Alt-v'
/** Above the code block's Mod-Alt-c, which Live and Markdown modes keep, as TipTap has it. */
const BEFORE_CODE_BLOCK = 110

/**
 * Docs' paint format and its keyboard form, copy and paste text formatting (in document mode;
 * elsewhere Mod-Alt-c stays the code block's). Paint format copies the
 * selection's marks (bold, italic, strikethrough, highlight, code) and paragraph style, and applies
 * them to the next selection when it ends.
 */
export const FormatPainter: Extension = Extension.create({
  name: 'formatPainter',
  priority: BEFORE_CODE_BLOCK,
  addMeta: () => ({
    formatPainter: { label: 'Paint format', icon: 'paint-roller', group: 'Text' },
    copyFormat: { label: 'Copy text formatting', icon: 'copy', shortcut: COPY, group: 'Text' },
    pasteFormat: { label: 'Paste text formatting', icon: 'clipboard', shortcut: PASTE, group: 'Text' },
  }),
  addCommands: () => ({
    startFormatPainter:
      ({ sticky = false } = {}) =>
      ({ editor, dispatch }) => {
        if (dispatch) {
          const painter = painterOf(editor)
          painter.active = true
          painter.sticky = sticky
          painter.format = formatAt(editor)
          announce(editor, painter)
        }
        return true
      },
    stopFormatPainter:
      () =>
      ({ editor, dispatch }) => {
        const painter = painterOf(editor)
        if (!painter.active) return false
        if (dispatch) {
          painter.active = false
          painter.format = null
          announce(editor, painter)
        }
        return true
      },
    copyFormat:
      () =>
      ({ editor, dispatch }) => {
        if (dispatch) painterOf(editor).copied = formatAt(editor)
        return true
      },
    pasteFormat:
      () =>
      ({ editor, dispatch }) => {
        const { copied } = painterOf(editor)
        if (copied === null || editor.state.selection.main.empty) return false
        return dispatch === undefined || applyFormat(editor, copied)
      },
  }),
  addKeyboardShortcuts: () => ({
    // Docs' keys in document mode, the mode that edits like Docs.
    [COPY]: ({ editor }) => editor.mode === 'document' && editor.commands.copyFormat(),
    [PASTE]: ({ editor }) => editor.mode === 'document' && editor.commands.pasteFormat(),
    Escape: ({ editor }) => editor.commands.stopFormatPainter(),
  }),
  addCodeMirrorExtensions() {
    const { editor } = this
    return [
      // A selection ends when the mouse button or the Shift key is released.
      EditorView.domEventHandlers({
        mouseup: () => {
          paint(editor)
        },
        keyup: event => {
          if (event.key === 'Shift') paint(editor)
        },
      }),
    ]
  },
})
