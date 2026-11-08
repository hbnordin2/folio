import { isolateHistory } from '@codemirror/commands'
import { syntaxTree } from '@codemirror/language'
import { type Extension as CodeMirrorExtension, Prec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { EditorMode } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'

/**
 * One automatic substitution: when the text before the cursor matches `pattern` (anchored at the
 * cursor), its first group, or the whole match without groups, becomes `replace`.
 */
export interface Substitution {
  readonly pattern: RegExp
  readonly replace: string | ((match: RegExpExecArray) => string)
}

export interface AutocorrectOptions {
  readonly substitutions: readonly Substitution[]
  /** The modes it works in. Default document mode only, as Markdown writers type `--` on purpose. */
  readonly modes: readonly EditorMode[]
}

/** Google Docs' automatic substitutions. */
export const DOCS_SUBSTITUTIONS: readonly Substitution[] = [
  { pattern: /(?:^|[\s([{])(")$/, replace: '“' },
  { pattern: /(")$/, replace: '”' },
  { pattern: /(?:^|[\s([{])(')$/, replace: '‘' },
  { pattern: /(')$/, replace: '’' },
  { pattern: /\S(--)\S$/, replace: '—' },
  { pattern: / (--) $/, replace: '–' },
  { pattern: /(\.\.\.)$/, replace: '…' },
  { pattern: /(\(c\))$/i, replace: '©' },
  { pattern: /(\(r\))$/i, replace: '®' },
  { pattern: /(\(tm\))$/i, replace: '™' },
  { pattern: /(->)$/, replace: '→' },
  { pattern: /(<-)$/, replace: '←' },
]

const CODE = /^(?:InlineCode|FencedCode|CodeBlock|InlineMath|BlockMath|HTMLBlock|URL|Autolink)$/

const inCode = (view: EditorView, pos: number): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(view.state).resolveInner(pos, -1); n; n = n.parent) {
    if (CODE.test(n.name)) return true
  }
  return false
}

/** The substitution the text before `pos` completes: the range to replace and its new text. */
const completed = (
  view: EditorView,
  pos: number,
  substitutions: readonly Substitution[],
): { from: number; to: number; insert: string } | null => {
  const line = view.state.doc.lineAt(pos)
  const before = view.state.sliceDoc(line.from, pos)
  for (const { pattern, replace } of substitutions) {
    const match = pattern.exec(before)
    if (!match) continue
    const group = match[1] ?? match[0]
    const start = line.from + match.index + match[0].lastIndexOf(group)
    const insert = typeof replace === 'string' ? replace : replace(match)
    return { from: start, to: start + group.length, insert }
  }
  return null
}

/**
 * Google Docs' automatic substitutions: curly quotes, dashes, `…`, ©, ® and ™, and arrows, never in
 * code. Each is its own undo step, so undo straight after brings back what was typed. The result
 * is plain Unicode, which any Markdown tool shows as it is.
 */
export const Autocorrect: Extension<AutocorrectOptions> = Extension.create<AutocorrectOptions>({
  name: 'autocorrect',
  addOptions: () => ({ substitutions: DOCS_SUBSTITUTIONS, modes: ['document'] }),
  addCodeMirrorExtensions() {
    const { editor, options } = this
    const handler = (view: EditorView, from: number, to: number, text: string): boolean => {
      if (view.composing || !options.modes.includes(editor.mode)) return false
      // Let the typing rules write the text first, then substitute in a step of its own.
      const others = view.state.facet(EditorView.inputHandler).filter(h => h !== handler)
      const plain = () =>
        view.state.update({ changes: { from, to, insert: text }, selection: { anchor: from + text.length } })
      if (others.every(h => !h(view, from, to, text, plain))) view.dispatch(plain())
      const head = view.state.selection.main.head
      const change = inCode(view, head) ? null : completed(view, head, options.substitutions)
      if (change) {
        view.dispatch({
          changes: change,
          annotations: isolateHistory.of('before'),
          userEvent: 'input.autocorrect',
        })
      }
      return true
    }
    const extension: CodeMirrorExtension = Prec.highest(EditorView.inputHandler.of(handler))
    return [extension]
  },
})
