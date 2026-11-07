# Folio's public API

Folio is a Markdown editor with TipTap's interface. Someone who has built with TipTap should be able to guess
most of this page. Where Folio differs, it differs for one reason: **the Markdown string is the
document**. There is no JSON tree, no schema, and no HTML to keep in sync.

This page is the design for the first release. Each section opens with its decision, then the detail.

## 1. Packages

Folio is a set of small packages, so an app pays only for what it uses.

| Package | Holds | Depends on |
|---|---|---|
| `@folio-editor/core` | The `Editor`, the extension API, the Markdown dialect, every built-in extension, and the default stylesheet `@folio-editor/core/style.css` | CodeMirror 6, Lezer, Floating UI |
| `@folio-editor/math` | `$x$` / `$$x$$` rendered with KaTeX | core, KaTeX |
| `@folio-editor/react` | `useEditor`, `useEditorState`, `<EditorContent>`, `<BubbleMenu>`, `<FloatingMenu>` | core, React |

The core is headless in the way TipTap is. It renders the document, but every menu and toolbar is
yours. You show your own element, and Folio tells you when and where. `apps/playground` builds the
full TipTap-style interface on the public API only, as a working reference.

## 2. Creating an editor

```ts
import { Editor, StarterKit } from '@folio-editor/core'
import '@folio-editor/core/style.css' // optional: the default look

const editor = new Editor({
  element: document.querySelector('#editor'),
  content: '# Hello\n\nThis is **Markdown**.',
  extensions: [StarterKit],
  onUpdate: ({ editor }) => save(editor.getMarkdown()),
})
```

| Option | Default | TipTap equivalent |
|---|---|---|
| `element` | none (mount later with `editor.mount(el)`) | `element` |
| `content` | `''`. Always a Markdown string | `content` (JSON/HTML) |
| `extensions` | `[]` | `extensions` |
| `editable` | `true` | `editable` |
| `autofocus` | `false`. Also `'start'`, `'end'`, `'all'`, a position, or `true` | `autofocus` |
| `mode` | `'live'`. `'source'` shows the plain Markdown | none |
| `attributes` | `{}`. Attributes for the editable element, such as `class` or `aria-label` | `editorProps.attributes` |
| `onBeforeCreate`, `onCreate`, `onUpdate`, `onSelectionUpdate`, `onTransaction`, `onFocus`, `onBlur`, `onPaste`, `onDestroy` | none | the same names |

## 3. Reading and writing content

The document is a string, so the content API is small.

```ts
editor.getMarkdown()                       // the document, byte for byte
editor.setMarkdown(md, { emitUpdate: true }) // replaces the document; undo history keeps it
editor.getText()                           // the Markdown with syntax removed: what a reader sees
editor.isEmpty                             // true when the document is whitespace only
```

`getMarkdown()` returns exactly what was loaded when nothing was edited. The round-trip test in
`packages/core` holds this for every fixture file.

## 4. Commands

Commands keep TipTap's three forms. A command edits the Markdown text and returns `true` if it
applied.

```ts
editor.commands.toggleBold()
editor.chain().focus().toggleHeading({ level: 2 }).toggleBold().run()
editor.can().toggleBold()   // would it apply? Nothing changes.
```

A chain is one transaction, so one undo step reverts the whole chain.

Extensions add commands, and TypeScript learns them through module augmentation, as in TipTap:

```ts
declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    highlight: { toggleHighlight: () => ReturnType }
  }
}
```

A command is a function that receives the current state and a `dispatch`. When `can()` runs it,
`dispatch` is `undefined`, so the command checks without writing:

```ts
addCommands: () => ({
  toggleHighlight: () => ({ state, dispatch }) => toggleWrap(state, dispatch, '=='),
})
```

## 5. Asking about the document

```ts
editor.isActive('bold')
editor.isActive('heading', { level: 2 })
editor.isActive('link')
editor.state     // the CodeMirror EditorState
editor.view      // the CodeMirror EditorView: the escape hatch
editor.storage.characterCount.words()
```

Each extension answers `isActive` for its own names. Folio asks the Lezer syntax tree at the
selection, so "active" always means "the Markdown here is that syntax".

Menu components attach to a running editor with `editor.registerExtension(extension)`, which returns
a function that removes it again, like TipTap's `registerPlugin`. It accepts keyboard shortcuts and
CodeMirror extensions; syntax, preview handlers and commands are fixed when the editor is created,
so it throws, naming the key, for an extension that has them.

## 6. Events

The `onX` options and `editor.on('x', handler)` are the same events, as in TipTap. `on` returns a
function that removes the handler, and `off` also works.

| Event | When | Payload |
|---|---|---|
| `beforeCreate` | before the view exists | `{ editor }` |
| `create` | the editor is ready | `{ editor }` |
| `update` | the Markdown changed | `{ editor, transaction }` |
| `selectionUpdate` | the selection moved and the Markdown did not change | `{ editor, transaction }` |
| `transaction` | any state change | `{ editor, transaction }` |
| `focus` / `blur` | focus entered or left the editor | `{ editor, event }` |
| `paste` | before a paste is inserted | `{ editor, event, markdown }`. Set `markdown` to change what is inserted |
| `modeChange` | `setMode` switched live and source | `{ editor, mode }` |
| `destroy` | `destroy()` ran | `{ editor }` |

## 7. Extensions

An extension is one feature: its parser rule, how it looks, its commands, its keys and its
lifecycle. `Extension.create` is TipTap's shape:

```ts
import { Extension, isInside, toggleWrap } from '@folio-editor/core'

export const Highlight = Extension.create<HighlightOptions>({
  name: 'highlight',
  addOptions: () => ({ HTMLAttributes: {} }),
  addMarkdownSyntax: () => [highlightSyntax],   // a Lezer Markdown extension
  addPreview() {                                 // how the syntax looks in live mode
    return { Highlight: ctx => ctx.inlineMark({ class: 'folio-highlight' }, 'HighlightMark') }
  },
  addIsActive: () => ({ highlight: ({ editor }) => isInside(editor.state, 'Highlight') }),
  addCommands: () => ({ toggleHighlight: () => props => toggleWrap(props, '==') }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-h': ({ editor }) => editor.commands.toggleHighlight() }),
})

Highlight.configure({ HTMLAttributes: { class: 'my-highlight' } })
Highlight.extend({ addKeyboardShortcuts: () => ({ 'Mod-h': ({ editor }) => editor.commands.toggleHighlight() }) })
```

| Key | Purpose | TipTap equivalent |
|---|---|---|
| `name`, `priority` | Identity; higher priority runs first | the same |
| `addOptions`, `addStorage` | Configuration; per-editor mutable state at `editor.storage[name]` | the same |
| `addExtensions` | Bundle other extensions (StarterKit uses this) | the same |
| `addMarkdownSyntax` | Lezer Markdown extensions this feature needs | the schema (`addNodes`/`parseHTML`) |
| `addPreview` | How each syntax node looks in live mode (below) | `renderHTML`, `addNodeView`, `addMarkView` |
| `addIsActive` | Answers `editor.isActive(name, attributes)` | `isActive` |
| `addCommands`, `addKeyboardShortcuts` | Behaviour | the same |
| `addCodeLanguages` | Languages for highlighting inside fenced code | `CodeBlockLowlight` |
| `pasteHTML` | Converts pasted HTML to Markdown | `transformPastedHTML` |
| `addCodeMirrorExtensions` | Raw CodeMirror extensions, the escape hatch | `addProseMirrorPlugins` |
| `onCreate`, `onUpdate`, `onSelectionUpdate`, `onTransaction`, `onFocus`, `onBlur`, `onDestroy` | Lifecycle, with `this.editor`, `this.options`, `this.storage` | the same |

### Preview handlers: Folio's node views

Live mode is built from **preview handlers**. Each handler is keyed by a Lezer node name. It runs for
every node of that name in view and decides how the node looks. It never changes the text. The
context gives a small vocabulary:

| Helper | Effect |
|---|---|
| `ctx.mark(from, to, attributes)` | Style a range |
| `ctx.lines(from, to, attributes)` | Style whole lines |
| `ctx.hide(from, to)` | Hide syntax, which reappears while the selection touches the node |
| `ctx.inlineMark(attributes, markName)` | The common case: style the node, and hide its delimiters unless touched |
| `ctx.replace(from, to, widget)` | Show a widget in place of the text, such as a checkbox or an image |
| `ctx.widget(pos, widget)` / `ctx.collapse(from, to)` | Insert a widget; hide whole lines (block handlers) |
| `ctx.touched` / `ctx.lineTouched(pos)` | Is the editor focused with the selection in this node, or on this line? |
| `ctx.skipChildren()` | Do not visit the node's children |

A handler that replaces whole lines (a table, display math, a folded callout) is declared as
`{ block: true, handle }`. Folio then runs it for the whole document, because CodeMirror requires that for
decorations that change the height of lines.

To restyle a built-in, configure its `HTMLAttributes`. To render a built-in differently, write an
extension with a higher `priority` whose handler claims the same node name.

## 8. Styling

Folio ships no inline styles that you cannot override.

- Every element Folio draws has a stable class in the `folio-` namespace: `folio-heading folio-heading-2`, `folio-strong`, `folio-syntax` (revealed delimiters), `folio-task-checkbox`,
  `folio-table`, `folio-callout folio-callout-tip`, and so on. ``packages/core/src/style.css` lists them, each with its token.
- `@folio-editor/core/style.css` is the default look, TipTap's look. It reads CSS custom properties
  (`--folio-color-text`, `--folio-color-accent`, `--folio-font-mono`, `--folio-radius`, …) and has a
  dark variant under `prefers-color-scheme` and `[data-theme="dark"]`. Skip the import to style
  from nothing.
- Every extension takes `HTMLAttributes`, merged onto what it draws, so a utility-class setup such as
  Tailwind works without a stylesheet.
- The editable element gets `attributes` from the editor options.

## 9. Menus and suggestions

Folio positions your menus. It never draws them.

```ts
BubbleMenu.configure({
  element: document.querySelector('#bubble'),
  shouldShow: ({ editor, from, to }) => from !== to,
  placement: 'top',
})

FloatingMenu.configure({ element: document.querySelector('#floating') })

SlashCommand.configure({
  items: ({ query }) => blocks.filter(b => b.title.toLowerCase().includes(query)),
  render: () => ({ onStart, onUpdate, onKeyDown, onExit }),  // TipTap's Suggestion contract
})
```

`Suggestion` is the general utility under `SlashCommand`, for `@mentions`, `[[links]]` or `:emoji:`.
Its `render` contract is TipTap's, so an existing TipTap suggestion UI ports with small changes.

## 10. React

```tsx
const editor = useEditor({ extensions: [StarterKit], content })
const isBold = useEditorState({ editor, selector: ({ editor }) => editor.isActive('bold') })

return (
  <>
    <BubbleMenu editor={editor}><button onClick={() => editor.chain().focus().toggleBold().run()}>B</button></BubbleMenu>
    <EditorContent editor={editor} className="prose" />
  </>
)
```

`useEditorState` re-renders only when its selector's result changes, as in TipTap 3.

## 11. Where Folio differs from TipTap, on purpose

| TipTap | Folio | Why |
|---|---|---|
| `getJSON()`, `getHTML()`, `setContent(json)` | `getMarkdown()`, `setMarkdown(md)` | The Markdown is the only document |
| Schema: `Node.create`, `Mark.create` | `Extension.create` with `markdown.parser` and `preview` | Syntax comes from the Markdown grammar, not a schema |
| Underline, colour, font, alignment, merged cells | Not available | They have no Markdown form; see `docs/tiptap-markdown-audit.md` |
| `addNodeView` (a DOM node owns the content) | Preview handlers decorate text that stays editable | The text stays the source of truth |
| Content can be invalid for the schema | Any string is a valid document | Markdown has no invalid input |
