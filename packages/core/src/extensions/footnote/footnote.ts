import { EditorState, type Transaction } from '@codemirror/state'
import { type EditorView, WidgetType } from '@codemirror/view'
import { tags } from '@lezer/highlight'
import type { BlockContext, Element, Line, MarkdownConfig } from '@lezer/markdown'
import type { Editor } from '../../editor/editor.ts'
import { Extension } from '../../extension/extension.ts'
import { isInside } from '../../helpers/syntax.ts'
import type { PreviewContext } from '../../preview/preview-context.ts'
import { footnoteIndex, nextFootnoteLabel, scanFootnotes } from './footnote-index.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    footnote: {
      /** Write a reference at the cursor and its note at the end of the document, and go to the note. */
      insertFootnote: () => ReturnType
    }
  }
}

const OPEN_BRACKET = 91
const CARET = 94
const CLOSE_BRACKET = 93
const SPACE = 32
/** How many columns of indent a line needs to continue a note. */
const CONTINUATION_INDENT = 4
const DEFINITION = /^\[\^[^\]\s]+\]:[ \t]?/

const SHORTCUT = 'Mod-Alt-f'

/** Syntax a footnote cannot be written inside. */
const NO_FOOTNOTE = /^(?:FencedCode|CodeBlock|InlineCode|BlockMath|InlineMath|HTMLBlock|Table|FootnoteDefinition)$/

/** Whether a note goes on past the line the parser is on: blank lines count if indented text follows. */
const continues = (cx: BlockContext, line: Line): boolean =>
  line.next === -1 ? /^(?: {4}|\t)/.test(cx.peekLine()) : line.indent >= CONTINUATION_INDENT

/** GFM's `[^label]` and `[^label]: note`, which CommonMark reads as a link and a paragraph. */
const footnoteSyntax: MarkdownConfig = {
  defineNodes: [
    { name: 'FootnoteReference', style: tags.link },
    { name: 'FootnoteDefinition', block: true },
    { name: 'FootnoteMark', style: tags.processingInstruction },
  ],
  parseInline: [
    {
      name: 'FootnoteReference',
      before: 'Link',
      parse(cx, next, pos) {
        if (next !== OPEN_BRACKET || cx.char(pos + 1) !== CARET) return -1
        let end = pos + 2
        while (end < cx.end && cx.char(end) !== CLOSE_BRACKET && cx.char(end) > SPACE) end++
        if (end === pos + 2 || cx.char(end) !== CLOSE_BRACKET) return -1
        return cx.addElement(cx.elt('FootnoteReference', pos, end + 1))
      },
    },
  ],
  parseBlock: [
    {
      name: 'FootnoteDefinition',
      before: 'LinkReference',
      parse(cx, line) {
        const mark = line.indent < CONTINUATION_INDENT ? DEFINITION.exec(line.text.slice(line.pos)) : null
        if (!mark) return false
        const from = cx.lineStart + line.pos
        const textFrom = from + mark[0].length
        let source = line.text.slice(line.pos + mark[0].length)
        let end = cx.lineStart + line.text.length
        while (cx.nextLine() && continues(cx, line)) {
          source += `\n${line.text}`
          if (line.next !== -1) end = cx.lineStart + line.text.length
        }
        const inline: readonly Element[] = cx.parser.parseInline(source.slice(0, end - textFrom), textFrom)
        cx.addElement(cx.elt('FootnoteDefinition', from, end, [cx.elt('FootnoteMark', from, textFrom), ...inline]))
        return true
      },
    },
  ],
}

/** Put the cursor at `pos` on a press of a footnote's number. */
class FootnoteNumber extends WidgetType {
  readonly number: number
  readonly className: string
  readonly note: string
  readonly target: (view: EditorView) => number | undefined

  constructor(props: Pick<FootnoteNumber, 'number' | 'className' | 'note' | 'target'>) {
    super()
    this.number = props.number
    this.className = props.className
    this.note = props.note
    this.target = props.target
  }

  override eq(other: FootnoteNumber): boolean {
    return other.number === this.number && other.className === this.className && other.note === this.note
  }

  toDOM(view: EditorView): HTMLElement {
    const number = document.createElement('sup')
    number.className = this.className
    number.textContent = String(this.number)
    if (this.note !== '') number.title = this.note
    number.addEventListener('mousedown', event => {
      event.preventDefault()
      const anchor = this.target(view)
      if (anchor !== undefined) view.dispatch({ selection: { anchor }, scrollIntoView: true, userEvent: 'select' })
    })
    return number
  }

  override ignoreEvent(): boolean {
    return false
  }
}

const drawReference = (ctx: PreviewContext): void => {
  const label = ctx.text.slice(2, -1)
  // A table cell's own small editor has no index, so a reference there stays text.
  const index = ctx.state.field(footnoteIndex, false)
  const number = index?.numbers.get(label)
  if (number === undefined) return
  if (ctx.touched) {
    ctx.mark(ctx.from, ctx.to, { class: 'folio-syntax' })
    return
  }
  const widget = new FootnoteNumber({
    number,
    className: 'folio-footnote-ref',
    note: index?.notes.get(label)?.text ?? '',
    target: view => view.state.field(footnoteIndex).notes.get(label)?.start,
  })
  ctx.replace(ctx.from, ctx.to, widget)
}

const drawDefinition = (ctx: PreviewContext): void => {
  const mark = ctx.children('FootnoteMark')[0]
  if (!mark) return
  const label = /\[\^([^\]]+)\]/.exec(ctx.sliceDoc(mark.from, mark.to))?.[1] ?? ''
  const number = ctx.state.field(footnoteIndex, false)?.numbers.get(label)
  ctx.lines(ctx.from, ctx.to, { class: 'folio-footnote-note' })
  if (number === undefined) return
  if (ctx.touched) {
    ctx.mark(mark.from, mark.to, { class: 'folio-syntax' })
    return
  }
  const widget = new FootnoteNumber({
    number,
    className: 'folio-footnote-number',
    note: '',
    target: view => view.state.field(footnoteIndex).references.get(label)?.end,
  })
  ctx.replace(mark.from, mark.to, widget)
}

/** The change that takes a definition out, with the blank lines before it. */
const definitionRemoval = (tr: Transaction, note: { from: number; to: number }): { from: number; to: number } => {
  const doc = tr.newDoc
  for (let n = doc.lineAt(note.from).number - 1; n >= 1; n--) {
    const line = doc.line(n)
    if (line.text.trim() !== '') return { from: line.to, to: note.to }
  }
  return { from: 0, to: Math.min(doc.length, note.to + 1) }
}

/** The labels of references in the text `tr` deleted. */
const deletedLabels = (tr: Transaction): Set<string> => {
  const labels = new Set<string>()
  tr.changes.iterChangedRanges((from, to) => {
    for (const match of tr.startState.sliceDoc(from, to).matchAll(/\[\^([^\]\s]+)\](?!:)/g)) labels.add(match[1] ?? '')
  })
  return labels
}

/** In document mode, deleting a note's last reference deletes the note, in the same undo step. */
const removeOrphanedNotes = (editor: Editor) =>
  EditorState.transactionFilter.of(tr => {
    if (!tr.docChanged || editor.mode !== 'document' || !tr.isUserEvent('delete') || tr.isUserEvent('delete.cut'))
      return tr
    const labels = deletedLabels(tr)
    if (labels.size === 0) return tr
    const after = scanFootnotes(tr.newDoc)
    const gone = [...labels]
      .filter(label => !after.references.has(label))
      .flatMap(label => after.notes.get(label) ?? [])
    if (gone.length === 0) return tr
    return [tr, { changes: gone.map(note => definitionRemoval(tr, note)), sequential: true }]
  })

/** GFM footnotes: a numbered reference in the text and its note, wherever the Markdown has it. */
export const Footnote: Extension = Extension.create({
  name: 'footnote',
  addMeta: () => ({ footnote: { label: 'Footnote', icon: 'superscript', shortcut: SHORTCUT, group: 'Insert' } }),
  addMarkdownSyntax: () => [footnoteSyntax],
  addPreview: () => ({ FootnoteReference: drawReference, FootnoteDefinition: drawDefinition }),
  addCodeMirrorExtensions() {
    return [footnoteIndex, removeOrphanedNotes(this.editor)]
  },
  addCommands: () => ({
    insertFootnote:
      () =>
      ({ state, dispatch }) => {
        if (isInside(state, NO_FOOTNOTE)) return false
        if (dispatch) {
          const label = nextFootnoteLabel(state.field(footnoteIndex))
          const { doc } = state
          const ending = doc.sliceString(Math.max(0, doc.length - 2))
          const gap = ending === '\n\n' || doc.length === 0 ? '' : ending.endsWith('\n') ? '\n' : '\n\n'
          const reference = `[^${label}]`
          const note = `${gap}[^${label}]: `
          dispatch({
            changes: [
              { from: state.selection.main.to, insert: reference },
              { from: doc.length, insert: note },
            ],
            selection: { anchor: doc.length + reference.length + note.length },
            scrollIntoView: true,
            userEvent: 'input.footnote',
          })
        }
        return true
      },
  }),
  addKeyboardShortcuts: () => ({ [SHORTCUT]: ({ editor }) => editor.commands.insertFootnote() }),
})
