import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags as t } from '@lezer/highlight'

/**
 * Visual language lifted from TipTap's demo styles (MIT, ueberdosis/tiptap
 * demos/setup/style.scss + Examples/Default/styles.scss), re-applied to
 * CodeMirror lines/marks instead of ProseMirror DOM nodes.
 */

const mono = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace"

export const folioTheme = EditorView.theme({
  '&': { fontSize: '1rem', color: 'var(--black)', backgroundColor: 'transparent' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'inherit', lineHeight: '1.6', overflow: 'visible' },
  '.cm-content': {
    maxWidth: '44rem',
    margin: '0 auto',
    padding: '3rem 1.5rem 30vh',
    caretColor: 'var(--purple)',
  },
  '.cm-line': { padding: '0' },
  '.cm-cursor': { borderLeftColor: 'var(--purple)', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'rgba(106, 0, 245, 0.12) !important',
  },

  // Revealed syntax (cursor is inside the element)
  '.cm-formatting': { color: 'var(--gray-4)' },

  // Headings
  '.cm-h': { fontWeight: '700', lineHeight: '1.2', textWrap: 'pretty' },
  '.cm-h1': { fontSize: '1.75rem', paddingTop: '2rem', paddingBottom: '0.5rem' },
  '.cm-h2': { fontSize: '1.4rem', paddingTop: '1.75rem', paddingBottom: '0.4rem' },
  '.cm-h3': { fontSize: '1.15rem', paddingTop: '1.25rem', paddingBottom: '0.25rem' },
  '.cm-h4, .cm-h5, .cm-h6': { fontSize: '1rem', paddingTop: '1rem' },
  '.cm-h .cm-formatting': { fontWeight: '500' },

  // Inline marks
  '.cm-strong': { fontWeight: '700' },
  '.cm-em': { fontStyle: 'italic' },
  '.cm-strike': { textDecoration: 'line-through' },
  '.cm-highlight': { backgroundColor: 'var(--yellow)', borderRadius: '0.2rem', padding: '0.1em 0' },
  '.cm-inline-code': {
    backgroundColor: 'var(--purple-light)',
    borderRadius: '0.4rem',
    fontFamily: mono,
    fontSize: '0.85em',
    padding: '0.2em 0.3em',
  },
  '.cm-inline-code .cm-formatting': { color: 'var(--gray-4)' },
  '.cm-link': {
    color: 'var(--purple)',
    textDecoration: 'underline',
    textUnderlineOffset: '2px',
    cursor: 'pointer',
  },
  '.cm-link-url': { fontSize: '0.9em' },

  // Blockquote (TipTap: 3px left border, 1rem padding)
  '.cm-quote': { borderLeft: '3px solid var(--gray-3)', paddingLeft: '1rem !important' },

  // Code block (TipTap: dark pre, 0.5rem radius)
  '.cm-codeblock': {
    backgroundColor: 'var(--black)',
    color: 'var(--white)',
    fontFamily: mono,
    fontSize: '0.8rem',
    padding: '0 1rem !important',
    caretColor: 'var(--white)',
  },
  '.cm-codeblock-start': {
    borderTopLeftRadius: '0.5rem',
    borderTopRightRadius: '0.5rem',
    paddingTop: '0.75rem !important',
    marginTop: '0.5rem',
  },
  '.cm-codeblock-end': {
    borderBottomLeftRadius: '0.5rem',
    borderBottomRightRadius: '0.5rem',
    paddingBottom: '0.75rem !important',
    marginBottom: '0.5rem',
  },
  '.cm-codeblock .cm-formatting': { color: 'rgba(255,255,255,0.4)' },
  '.cm-code-lang': {
    fontSize: '0.7rem',
    color: 'rgba(255,255,255,0.45)',
    textTransform: 'lowercase',
    letterSpacing: '0.02em',
  },
  '&.cm-focused .cm-codeblock .cm-selectionBackground': { backgroundColor: 'rgba(255,255,255,0.2) !important' },

  // Lists & tasks
  '.cm-bullet': { display: 'inline-block', width: '1.1em', color: 'var(--black)', fontWeight: '700' },
  '.cm-list-number': { color: 'var(--gray-5)' },
  '.cm-task-checkbox': { display: 'inline-block', width: '1.6em', verticalAlign: 'baseline' },
  '.cm-task-checkbox input': {
    margin: '0',
    width: '1rem',
    height: '1rem',
    accentColor: 'var(--purple)',
    cursor: 'pointer',
    verticalAlign: '-0.15em',
  },
  '.cm-task-done': { color: 'var(--gray-5)', textDecoration: 'line-through' },

  // Divider (TipTap: 1px gray-2, 2rem margin)
  '.cm-hr': {
    display: 'inline-block',
    width: '100%',
    borderTop: '1px solid var(--gray-3)',
    verticalAlign: 'middle',
  },

  // Media
  '.cm-image': { maxWidth: '100%', borderRadius: '0.5rem', display: 'block', margin: '0.5rem 0' },
  '.cm-embed': {
    width: '100%',
    aspectRatio: '16 / 9',
    border: '0',
    borderRadius: '0.5rem',
    display: 'block',
    margin: '0.5rem 0',
  },

  // Tables (spike: aligned source)
  '.cm-table': { fontFamily: mono, fontSize: '0.85rem', backgroundColor: 'var(--gray-1)', padding: '0 0.5rem !important' },

  // Outside the dialect
  '.cm-not-dialect': {
    textDecoration: 'underline wavy var(--red)',
    textUnderlineOffset: '3px',
    backgroundColor: 'var(--red-light)',
  },

  // ---------- Slash menu (TipTap dropdown look) ----------
  '.cm-tooltip.cm-tooltip-autocomplete': {
    backgroundColor: 'var(--white)',
    border: '1px solid var(--gray-1)',
    borderRadius: '0.7rem',
    boxShadow: 'var(--shadow)',
    padding: '0.375rem',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'inherit',
    maxHeight: '20rem',
    minWidth: '15rem',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > completion-section': {
    fontSize: '0.7rem',
    fontWeight: '600',
    color: 'var(--gray-5)',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    padding: '0.5rem 0.5rem 0.25rem',
    border: 'none',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    padding: '0.3rem 0.5rem',
    borderRadius: '0.4rem',
    fontSize: '0.9rem',
    color: 'var(--black)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--gray-3)',
    color: 'var(--black)',
  },
  '.cm-slash-icon': {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '1.75rem',
    height: '1.75rem',
    borderRadius: '0.4rem',
    border: '1px solid var(--gray-3)',
    backgroundColor: 'var(--white)',
    fontSize: '0.75rem',
    fontWeight: '600',
    flexShrink: '0',
  },
  '.cm-completionLabel': { flex: '1' },
  '.cm-completionDetail': { fontFamily: mono, fontSize: '0.75rem', fontStyle: 'normal', color: 'var(--gray-4)' },
  '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: '600' },

  // ---------- Bubble menu (TipTap bubble look) ----------
  '.cm-tooltip.cm-bubble': {
    display: 'flex',
    gap: '0.125rem',
    padding: '0.2rem',
    backgroundColor: 'var(--white)',
    border: '1px solid var(--gray-1)',
    borderRadius: '0.7rem',
    boxShadow: 'var(--shadow)',
    transform: 'translateY(-0.35rem)',
  },
  '.cm-bubble-btn': {
    font: 'inherit',
    fontSize: '0.85rem',
    minWidth: '2rem',
    height: '2rem',
    padding: '0 0.5rem',
    border: 'none',
    borderRadius: '0.4rem',
    backgroundColor: 'transparent',
    color: 'var(--black)',
    cursor: 'pointer',
  },
  '.cm-bubble-btn:hover': { backgroundColor: 'var(--gray-3)' },
  '.cm-bubble-btn.is-active': { backgroundColor: 'var(--purple)', color: 'var(--white)' },
  '.cm-bubble-StrongEmphasis': { fontWeight: '700' },
  '.cm-bubble-Emphasis': { fontStyle: 'italic' },
  '.cm-bubble-Strikethrough': { textDecoration: 'line-through' },
  '.cm-bubble-InlineCode': { fontFamily: mono, fontSize: '0.75rem' },
  '.cm-bubble-Highlight': { backgroundColor: 'var(--yellow)' },
})

/** Source mode: same document, no decorations, monospace. */
export const sourceTheme = EditorView.theme({
  '.cm-content': { fontFamily: mono, fontSize: '0.9rem' },
})

/**
 * Syntax colours, scoped to fenced code blocks only. Token classes are emitted
 * everywhere, but only `.cm-codeblock` gives them colour, so Markdown prose
 * (and flagged inline HTML) never picks up code colours.
 */
const codeTokens = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], class: 'tok-kw' },
  { tag: [t.string, t.special(t.string), t.regexp], class: 'tok-str' },
  { tag: [t.number, t.bool, t.null, t.atom], class: 'tok-num' },
  { tag: [t.comment, t.lineComment, t.blockComment], class: 'tok-comment' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], class: 'tok-fn' },
  { tag: [t.typeName, t.className], class: 'tok-type' },
  { tag: [t.propertyName, t.attributeName], class: 'tok-prop' },
])
export const codeHighlighting = [
  syntaxHighlighting(codeTokens),
  EditorView.theme({
    '.cm-codeblock .tok-kw': { color: '#c792ea' },
    '.cm-codeblock .tok-str': { color: '#c3e88d' },
    '.cm-codeblock .tok-num': { color: '#f78c6c' },
    '.cm-codeblock .tok-comment': { color: '#7f848e', fontStyle: 'italic' },
    '.cm-codeblock .tok-fn': { color: '#82aaff' },
    '.cm-codeblock .tok-type': { color: '#ffcb6b' },
    '.cm-codeblock .tok-prop': { color: '#f07178' },
  }),
]

/** Styles for the block-level spikes: tables, callouts, math, drag handle, popovers. */
export const folioBlocksTheme = EditorView.theme({
  // ---------- Table grid ----------
  '.cm-table-widget': { position: 'relative', margin: '0.75rem 0 1.5rem', paddingRight: '1.75rem' },
  '.cm-table-scroll': { position: 'relative', overflowX: 'auto' },
  '.cm-table-widget table': { borderCollapse: 'collapse', width: '100%', tableLayout: 'auto', fontSize: '0.95rem' },
  '.cm-table-widget th, .cm-table-widget td.cm-table-cell': {
    border: '1px solid var(--gray-3)',
    padding: '0.4rem 0.6rem',
    minWidth: '4rem',
    verticalAlign: 'top',
    outline: 'none',
    lineHeight: '1.5',
  },
  '.cm-table-widget th': { backgroundColor: 'var(--gray-1)', fontWeight: '600', textAlign: 'left' },
  '.cm-table-widget .cm-table-cell:focus': {
    boxShadow: 'inset 0 0 0 2px var(--purple)',
    fontFamily: mono,
    fontSize: '0.85rem',
    backgroundColor: 'var(--white)',
  },
  '.cm-table-widget code': {
    backgroundColor: 'var(--purple-light)',
    borderRadius: '0.4rem',
    fontFamily: mono,
    fontSize: '0.85em',
    padding: '0.15em 0.3em',
  },
  '.cm-table-widget mark': { backgroundColor: 'var(--yellow)', color: 'inherit', borderRadius: '0.2rem' },
  '.cm-table-widget a': { color: 'var(--purple)' },
  '.cm-table-colctl td': { border: 'none', padding: '0 0 0.15rem', textAlign: 'center', height: '1.25rem' },
  '.cm-table-colctl button, .cm-table-rowctl button': {
    font: 'inherit',
    fontSize: '0.7rem',
    lineHeight: '1',
    border: 'none',
    background: 'var(--gray-2)',
    color: 'var(--gray-5)',
    borderRadius: '0.3rem',
    padding: '0.15rem 0.35rem',
    margin: '0 0.1rem',
    cursor: 'pointer',
    opacity: '0',
    transition: 'opacity 0.1s',
  },
  '.cm-table-widget:hover .cm-table-colctl button': { opacity: '1' },
  '.cm-table-widget tr:hover .cm-table-rowctl button': { opacity: '1' },
  '.cm-table-colctl button:hover, .cm-table-rowctl button:hover': { background: 'var(--gray-3)', color: 'var(--black)' },
  '.cm-table-rowctl': { border: 'none !important', padding: '0 0 0 0.25rem !important', width: '1.5rem', verticalAlign: 'middle !important' },
  '.cm-table-add': {
    position: 'absolute',
    border: 'none',
    background: 'var(--gray-1)',
    color: 'var(--gray-5)',
    borderRadius: '0.4rem',
    cursor: 'pointer',
    opacity: '0',
    transition: 'opacity 0.1s',
    fontSize: '0.9rem',
  },
  '.cm-table-widget:hover .cm-table-add': { opacity: '1' },
  '.cm-table-add:hover': { background: 'var(--gray-3)', color: 'var(--black)' },
  '.cm-table-add-row': { left: '0', right: '1.75rem', bottom: '-1.4rem', height: '1.1rem' },
  '.cm-table-add-col': { top: '1.4rem', right: '-1.6rem', bottom: '0', width: '1.2rem' },

  // ---------- Callouts ----------
  '.cm-callout': {
    '--callout': 'var(--purple)',
    backgroundColor: 'color-mix(in srgb, var(--callout) 7%, transparent)',
    borderLeft: '3px solid var(--callout)',
    padding: '0 1rem !important',
  },
  '.cm-callout-first': { paddingTop: '0.6rem !important', borderTopRightRadius: '0.5rem', marginTop: '0.25rem' },
  '.cm-callout-last': { paddingBottom: '0.6rem !important', borderBottomRightRadius: '0.5rem', marginBottom: '0.25rem' },
  '.cm-callout-tip, .cm-callout-success': { '--callout': '#16a34a' },
  '.cm-callout-warning': { '--callout': '#d97706' },
  '.cm-callout-danger': { '--callout': '#dc2626' },
  '.cm-callout-question': { '--callout': '#2563eb' },
  '.cm-callout-quote': { '--callout': 'var(--gray-4)' },
  '.cm-callout-head': { display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginRight: '0.4rem' },
  '.cm-callout-icon': { color: 'var(--callout)', fontWeight: '700' },
  '.cm-callout-title': { fontWeight: '600', color: 'var(--callout)' },
  '.cm-callout-chevron': {
    border: 'none',
    background: 'transparent',
    color: 'var(--callout)',
    cursor: 'pointer',
    fontSize: '1.1rem',
    lineHeight: '1',
    padding: '0 0.2rem',
    transform: 'rotate(90deg)',
    transition: 'transform 0.15s',
    order: '3',
  },
  '.cm-callout-chevron.is-folded': { transform: 'rotate(0deg)' },

  // ---------- Math ----------
  '.cm-math-block': { textAlign: 'center', padding: '0.75rem 0', cursor: 'pointer', borderRadius: '0.5rem', overflowX: 'auto' },
  '.cm-math-block:hover': { backgroundColor: 'var(--gray-1)' },
  '.cm-math-preview': { cursor: 'default', backgroundColor: 'var(--gray-1)', marginBottom: '0.5rem', borderTopLeftRadius: '0', borderTopRightRadius: '0' },
  '.cm-math-source': { fontFamily: mono, fontSize: '0.85rem', backgroundColor: 'var(--gray-1)', padding: '0 1rem !important' },
  '.cm-math-source-inline': { fontFamily: mono, fontSize: '0.85em', backgroundColor: 'var(--gray-1)', borderRadius: '0.3rem' },
  '.cm-math-inline': { padding: '0 0.1em' },
  '.cm-math-error': { color: 'var(--red)', fontFamily: mono, fontSize: '0.8rem' },

  // ---------- Placeholder ----------
  '.cm-placeholder-line': { color: 'var(--gray-4)', pointerEvents: 'none', userSelect: 'none' },

  // ---------- Drag handle ----------
  '.cm-drag-handle': {
    position: 'absolute',
    width: '1.25rem',
    height: '1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'var(--gray-4)',
    borderRadius: '0.3rem',
    cursor: 'grab',
    opacity: '0',
    pointerEvents: 'none',
    transition: 'opacity 0.1s',
    zIndex: '5',
    fontSize: '0.9rem',
    userSelect: 'none',
  },
  '.cm-drag-handle.is-visible': { opacity: '1', pointerEvents: 'auto' },
  '.cm-drag-handle:hover': { backgroundColor: 'var(--gray-2)', color: 'var(--black)' },
  '.cm-drop-indicator': {
    position: 'absolute',
    height: '2px',
    backgroundColor: 'var(--purple)',
    borderRadius: '1px',
    display: 'none',
    zIndex: '5',
    pointerEvents: 'none',
  },
  '.cm-drop-indicator.is-visible': { display: 'block' },
  '.is-drag-source': { opacity: '0.4' },

  // ---------- Link popover ----------
  '.cm-tooltip.cm-link-popover': {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    padding: '0.25rem',
    backgroundColor: 'var(--white)',
    border: '1px solid var(--gray-1)',
    borderRadius: '0.7rem',
    boxShadow: 'var(--shadow)',
    transform: 'translateY(0.35rem)',
  },
  '.cm-link-popover input': {
    font: 'inherit',
    fontSize: '0.85rem',
    width: '16rem',
    border: 'none',
    outline: 'none',
    padding: '0.35rem 0.5rem',
    background: 'transparent',
    color: 'var(--black)',
  },
  '.cm-link-popover button': {
    font: 'inherit',
    fontSize: '0.8rem',
    height: '1.9rem',
    padding: '0 0.55rem',
    border: 'none',
    borderRadius: '0.4rem',
    background: 'transparent',
    color: 'var(--black)',
    cursor: 'pointer',
  },
  '.cm-link-popover button:hover': { background: 'var(--gray-3)' },
})
