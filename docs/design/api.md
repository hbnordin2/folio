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
| `@folio-editor/react` | `useEditor`, `useEditorState`, `<EditorContent>`, `<BubbleMenu>`, `<FloatingMenu>`, `EditorProvider` and the feature hooks | core, React |
| UI kit (`packages/ui`, not published) | Toolbar, buttons, menus, link popover, slash menu and the Simple Editor template, copied into your app with the shadcn CLI | core, react, Radix, Lucide, Floating UI |

The core is headless in the way TipTap is. It renders the document, but every menu and toolbar is
yours. You show your own element, and Folio tells you when and where. The UI kit is a ready-made
set of those elements, which you copy in and own (section 12). `apps/playground` renders the kit's
Simple Editor.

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
| `mode` | `'live'`. `'document'` edits like a word processor; `'source'` shows the plain Markdown ("Three modes", below) | none |
| `documentMode` | `{ markdownShortcuts: 'blocks' }`. Which typed Markdown formats in document mode: `'blocks'`, `'all'` or `'none'` | none |
| `attributes` | `{}`. Attributes for the editable element, such as `class` or `aria-label`, or `(state) => attributes` | `editorProps.attributes` |
| `handlers` | none. DOM handlers for `click`, `drop`, `paste` and `keydown` ("DOM handlers", below) | `editorProps.handleClick` and the rest |
| `onBeforeCreate`, `onCreate`, `onUpdate`, `onSelectionUpdate`, `onTransaction`, `onFocus`, `onBlur`, `onPaste`, `onDrop`, `onDelete`, `onError`, `onModeChange`, `onDestroy` | none | the same names |

### Three modes

| Mode | Syntax | Typing | For |
|---|---|---|---|
| `'document'` | never shown | like Google Docs | people who don't know Markdown |
| `'live'` (default) | shown under the cursor | Markdown, in the style of Obsidian | people who do |
| `'source'` | always shown | plain text | editing the Markdown itself |

`setMode` switches between them, and no text changes. In document mode:

- **Hidden syntax is one unit.** The arrow keys, Backspace, Delete and selection skip it whole.
- **Formatting follows the character before the cursor,** and a toggle with nothing selected
  applies to the next typed text.
- **Typed characters stay literal.** Folio escapes only what an edit would turn into syntax, so
  `2 * 3 * 4` stays as typed. A block marker such as `- `, `1. `, `> ` or `# ` still formats once
  its space is typed; `markdownShortcuts` controls this. `editor.markdownShortcuts` reads the setting
  in force: `'all'` outside document mode, where typed Markdown is simply the text. A difference
  from TipTap, whose documents have no typed syntax to report.
- **Docs keys:**
  - Enter starts a paragraph (a blank line) and Shift+Enter breaks the line (a backslash).
  - Backspace at the start of a block removes its marker, then joins it to the block before.
- **Copy** puts rendered HTML, the reader text and the Markdown on the clipboard; a paste into a
  Folio editor keeps the Markdown.
- **Mod-Alt-/ (`revealBlock`)** shows the Markdown of the block holding the cursor until the cursor
  leaves it. A click on math does the same.

**Google Docs' gestures** that Markdown can carry:

- **Selections and words:**
  - Bold, italic and the other marks on a selection that is partly formatted make the whole
    selection formatted once; again removes it, splitting a run around the selection.
  - With the cursor inside a word, a toggle formats the word.
  - Enter or Backspace on an empty list item ends the list.
  - Undo takes typed text back a word at a time.
- **Keys:**
  - Mod-\\ clears formatting, keeping links.
  - Alt+Shift+5 strikes through; Mod-] and Mod-[ indent and outdent list items.
  - Mod-K asks for the link dialog through the `linkEditor` event.
  - Mod-/ and Mod-Shift-C ask for the shortcut and word-count dialogs through the `dialog` event,
    and Mod-F and Mod-H ask for the find bar the same way. Without a listener, the browser's find
    runs.
- **`ContextMenu`:** in document mode, a right-click moves the cursor as Docs does and emits
  `contextMenu` with what is under the pointer: the feature node, a table cell, whether in a list.
  The kit draws the menu. Shift+right-click keeps the browser's menu.
- **`Find`:** searches the reader's text, so `bold` matches across `**` and a link matches its text.
  - `findText(query, { caseSensitive, wholeWord })`, `findNext()`, `findPrevious()`
  - `replace(text)` and `replaceAll(text)`, which write the replacement as typed text, so document
    mode keeps it literal
  - `clearFind()`; `findState(state)` gives the matches and the current one
- **`Autocorrect`** (document mode by default): curly quotes, en and em dashes, `…`, ©, ® and ™,
  and arrows, never in code. Each is its own undo step.
- **Table commands** for a `TableCell` (`{ table, row, column }`): `addRowBefore`, `addRowAfter`,
  `addColumnBefore`, `addColumnAfter`, `deleteRow`, `deleteColumn` and `deleteTable`.
- **Other new commands:** `deleteSelection()`, `clearFormatting()`, `indent()`, `outdent()` and
  `openDialog(name)`.

Some formatting has no Markdown form next to some text: an italic `*` directly before a letter is
one case. Document mode then keeps the text exactly and drops that run's formatting.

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

Every editor has these commands, whatever its extensions:

| Command | Does | TipTap equivalent |
|---|---|---|
| `setMarkdown(md)`, `insertMarkdown(md)` | Replaces the document; inserts at the selection | `setContent`, `insertContent` |
| `insertMarkdownAt(pos \| { from, to }, md)` | Inserts at a position, or in place of a range | `insertContentAt` |
| `deleteRange({ from, to })` | Deletes a range | the same |
| `setTextSelection(pos \| { from, to })` | Moves the cursor or selects | the same |
| `selectAll()`, `focus(position?)` | | the same |
| `extendRange(name)` | Selects the whole `name` node at the selection | `extendMarkRange` |
| `updateAttributes(name, fields)` | Rewrites only the text holding those fields | the same |
| `toggleNode(name, attributes?)` | Runs the feature's `toggle<Name>(attributes)` | `toggleNode` |
| `first([...commands])`, `command(fn)` | Runs commands written in place; `first` stops at the first that applies | the same |
| `revealBlock()` | In document mode, shows the Markdown of the block holding the cursor; false in other modes | none |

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

`$nodes` and `$node` query the whole document by feature, for outlines, tables of contents and
linters, without touching Lezer:

```ts
editor.$nodes('heading', { level: 2 }).map(h => h.text)   // every level-2 heading's text
editor.$node('link')?.update({ href })                       // the first link
```

A handle has `name`, `from`, `to`, `text` (without syntax), `markdown`, `fields`, `parent` and
`children` (the nearest feature nodes around and inside it), `update(fields)` and
`setMarkdown(md)`. It is a snapshot: once the document changes, its writes return false, so query
again.

### Changing a running editor

| Call | Changes |
|---|---|
| `editor.setOptions({ attributes, editable, mode, handlers })` | Those options |
| `editor.configureExtension(name, options)` | An installed extension's options, such as Placeholder's text or Link's `openOnClick`, merged with what it has; this works for extensions inside a kit too |
| `editor.registerExtension(extension)` | Adds any extension, and returns a function that removes it, like TipTap's `registerPlugin` |

An extension with only keyboard shortcuts and CodeMirror extensions, such as a menu, is added
without a rebuild. Any other change rebuilds what every extension contributes, and the document
re-parses; each extension keeps its storage. A registered extension gets `onCreate`, and
`onDestroy` when it is removed.

### Rendering without an editor

`renderToHTML(markdown, extensions)` returns the document drawn as an unfocused editor draws it,
with the same classes, so `style.css` gives it the same look: for previews, emails and printing.
Widgets draw themselves with the DOM, so it needs one: a browser, or on a server a DOM
implementation such as happy-dom. Node views are not drawn (their preview handlers' drawing is),
and code inside fences gets the Markdown tree's highlighting only, since nested languages load
asynchronously.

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
| `paste` | before a paste is inserted, unless a DOM handler took it | `{ editor, event, markdown }`. Set `markdown` to change what is inserted |
| `drop` | something was dropped on the editor, before the DOM handlers | `{ editor, event, pos, files }` |
| `contextMenu` | a right-click the `ContextMenu` extension covers | `{ editor, x, y, node, empty, cell, inList }` |
| `linkEditor` | Mod-K asks a UI for its link dialog | `{ editor, from, to, href }` |
| `dialog` | a shortcut asks a UI for a dialog: `wordCount`, `shortcuts`, `find`, `replace` | `{ editor, name }` |
| `delete` | a transaction removed text; once per removed range | `{ editor, transaction, from, to, text }`, with `from` and `to` in the document before it |
| `error` | a preview handler or node view threw; each is reported once and its node shows as text. Without a listener, the error goes to `reportError` | `{ editor, error, source }` |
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
| `addPreview` | How each syntax node looks in live mode (below) | `renderHTML`, `addMarkView` |
| `addSyntaxNodes` | The syntax node each feature is, with its fields | the schema's attributes |
| `addNodeView` | Draws the extension's feature with your element while the cursor is outside it (below) | `addNodeView` |
| `addDOMHandlers` | Clicks, drops, pastes and keys, after the editor's `handlers` (below) | `editorProps` in a plugin |
| `addGlobalAttributes` | Attributes on other extensions' elements: `[{ types: ['heading'], attributes: ({ node, state }) => ({ id }) }]` | `addGlobalAttributes` |
| `addIsActive` | Answers `editor.isActive(name, attributes)`, where fields do not | `isActive` |
| `addCommands`, `addKeyboardShortcuts` | Behaviour | the same |
| `addCodeLanguages` | Languages for highlighting inside fenced code | `CodeBlockLowlight` |
| `pasteHTML` | Converts pasted HTML to Markdown | `transformPastedHTML` |
| `addMeta` | How each feature presents itself in a UI: `{ label, icon?, shortcut?, group? }`, read with `editor.getMeta(name)` | none; TipTap's UI kit hard-codes these |
| `addCodeMirrorExtensions` | Raw CodeMirror extensions, the escape hatch | `addProseMirrorPlugins` |
| `onCreate`, `onUpdate`, `onSelectionUpdate`, `onTransaction`, `onFocus`, `onBlur`, `onDestroy` | Lifecycle, with `this.editor`, `this.options`, `this.storage` | the same |

### Defining syntax: `Mark` and `Node`

Most features are a piece of syntax plus the usual parts: a parser, a look, `isActive`, a command, a
shortcut and metadata. `Mark.create` and `Node.create` generate all of them from a declaration, and
return an ordinary `Extension`, so `configure`, `extend` and `priority` work, and any key you write
replaces the part it would generate.

```ts
import { Mark, Node } from '@folio-editor/core'

// An inline mark between delimiters, with GFM's flanking rules.
export const Superscript = Mark.create({
  name: 'superscript',
  syntax: { delimiter: '^' },        // parser, preview (class folio-superscript), isActive, toggleSuperscript()
  shortcut: 'Mod-.',                 // the keymap and the metadata share it
  meta: { label: 'Superscript', icon: 'superscript' },
})

// An inline atom. Named groups are fields.
export const WikiLink = Node.create({
  name: 'wikiLink',
  syntax: { pattern: /\[\[(?<target>[^\]|]+)(?:\|(?<label>[^\]]+))?\]\]/ },
})

// A block whose lines start with a marker; it nests like a quote. Generates toggleAside().
export const Aside = Node.create({ name: 'aside', syntax: { prefix: '%% ' } })

// A container between fences. The body is ordinary Markdown and stays editable. Close it with a
// fence at least as long as the opening, so `::::` can hold `:::`. Generates toggleDetails().
export const Details = Node.create({
  name: 'details',
  syntax: { fence: ':::', info: /details(?:\s+(?<summary>.*))?/ },
})
```

A Folio `Node` is a kind of Markdown syntax, not a schema node: it has no content model, and any
text is still a valid document. Declare the generated commands for TypeScript as with any
extension (`interface Commands { superscript: { toggleSuperscript: () => ReturnType } }`).

`syntax: { node }` gives a node the grammar already parses a name and fields, with no parser or
look generated; the built-in heading, link, image, code block and callout are written that way. A
mark can bind the same way, as bold does with `{ delimiter: '**', node: 'StrongEmphasis', markNode:
'EmphasisMark' }`. Raw `addMarkdownSyntax` and `addPreview` remain for anything the kinds above do
not cover.

### Fields: TipTap's attributes, read from the Markdown

A field is a value held in the text, such as a heading's level or a link's URL.

```ts
editor.getAttributes('link')                         // { href, title, text } at the selection
editor.isActive('heading', { level: 2 })             // compares fields, as TipTap does
editor.commands.updateAttributes('link', { href })   // rewrites only the URL, as one undo step
```

| Feature | Fields |
|---|---|
| `heading` | `level` |
| `link` | `href`, `title`, `text` |
| `image` | `src`, `alt`, `title` |
| `codeBlock` | `language` |
| `callout` | `type`, `folded`, `foldable` (read-only), `title` |
| a pattern or fence node | the named groups of its pattern or `info` |

A definition adds its own with `fields`, built from `childText(name)`, `textBetween(name)`,
`groupField(pattern, group)`, or any `{ read, write }`. `write` returns the edits for one field;
`updateAttributes` returns false, changing nothing, when a field cannot be written, such as an
optional group that is absent. Fields live in the `addSyntaxNodes` key, which a hand-written
extension can use too.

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
extension with a higher `priority` whose handler claims the same node name, or give it a node view.

### Node views

A node view draws a feature with your own element, which edits the node through its fields. It is
shown while no selection touches the node; a cursor inside shows the Markdown source, which is
Folio's "edit source". `core` defines the contract and `@folio-editor/react` renders components:

```tsx
const ImageView = ({ fields, update, select, remove, selected }: NodeViewProps) => (
  <figure data-selected={selected}>
    <img src={String(fields.src)} alt={String(fields.alt)} onDoubleClick={select} />
    <input value={String(fields.alt)} onChange={e => update({ alt: e.target.value })} />
  </figure>
)

Image.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) })
Callout.extend({ addNodeView: () => ReactNodeViewRenderer(CalloutHeader, { covers: 'firstLine' }) })
```

| Prop | Meaning |
|---|---|
| `fields` | The node's fields, as `getAttributes` reads them |
| `selected` | A selection covers the node whole, as with select-all; the element also gets `data-selected` |
| `update(fields)` | Rewrites only those fields' text, in one undoable step |
| `select()` | Focuses the editor with the cursor at the end of the node, which shows its source |
| `remove()` | Deletes the node's text |
| `range()` | The node's range now, or `null` once it is gone |

None of these holds a position: each finds the node when it runs, so a view never writes to a stale
place. A view stays mounted while its node changes and unmounts when the cursor reveals the source.
`covers: 'firstLine'` replaces only a block's first line, such as a callout's header, so the body
stays ordinary text. A view never hosts the document's editable text; form fields inside it edit
fields. Inside what a view covers, preview handlers' `replace` and `hide` do nothing, while their
line styles still apply. The view belongs to the extension's own feature, so the extension needs a
syntax node under its own name, as every `Mark` and `Node` has. React views render through portals
under `EditorContent`, so they see the app's context.

The table keeps its own widget: each of its cells is editable text, which node views do not host.

### DOM handlers

`addDOMHandlers()` and the editor's `handlers` option take TipTap's `editorProps` handlers. They run
before keymaps and CodeMirror's own handling: `handlers` first, then extensions by priority. A
handler returns `true` when it handled the event, which stops the rest and prevents the default.

| Handler | Props |
|---|---|
| `click` | `{ editor, event, pos, node }`. `node` is the innermost feature at `pos`: `{ name, from, to, fields }`, or `null` |
| `drop` | `{ editor, event, pos, files }` |
| `paste` | `{ editor, event, markdown, files }`. `markdown` is the converted HTML or the plain text |
| `keydown` | `{ editor, event }` |

`FileHandler.configure({ upload, accept, onError })` turns pasted and dropped files into `![](url)`.
`upload(file)` resolves to the URL; `accept` defaults to `['image/*']`. Nothing is written until the
upload ends, at the drop position moved by any edits made meanwhile.

## 8. Styling

Folio ships no inline styles that you cannot override.

- Every element Folio draws has a stable class in the `folio-` namespace: `folio-heading folio-heading-2`, `folio-strong`, `folio-syntax` (revealed delimiters), `folio-task-checkbox`,
  `folio-table`, `folio-callout folio-callout-tip`, and so on. `packages/core/src/style/` lists them, each with its token.
- `@folio-editor/core/style.css` is the default look, TipTap's look. It reads CSS custom properties
  (`--folio-color-text`, `--folio-color-accent`, `--folio-font-mono`, `--folio-radius`, …) and has a
  dark variant under `prefers-color-scheme` and `[data-theme="dark"]`. Skip the import to style
  from nothing.
- Every extension takes `HTMLAttributes`, merged onto what it draws, so a utility-class setup such as
  Tailwind works without a stylesheet.
- The editable element gets `attributes` from the editor options, fixed or worked out from the
  state.

What reaches an element, in order, each adding to the one before: the base class (`folio-<name>`),
the extension's `HTMLAttributes`, then global attributes from `addGlobalAttributes`. A node view
replaces the drawn element entirely. A block feature gets global attributes on its lines, an
inline one on a span over its text.

- `Focus.configure({ className, mode })` puts `is-active-block` on the lines of the block holding
  the cursor: the top-level block (`shallowest`, the default) or the innermost (`deepest`).
- `Placeholder.configure({ placeholder: ({ node, empty }) => … })` shows per-block text, such as
  `Heading 2` on a line holding only `## `; `node` is the feature on the line with its fields, or
  `null`. The line gets `is-empty`.
- A node view drawn while a selection covers it whole gets `data-selected`.
- The stylesheet is in partials: `@folio-editor/core/style/tokens.css` and `style/base.css`, plus
  `code.css`, `callout.css`, `table.css` and `drag-handle.css` for the features you use. `style.css`
  imports them all.
- `FOLIO_TOKENS` lists every custom property, and `FolioToken` is its type, for CSS-in-JS themes.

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

A `SlashItem` can carry `markdown`, the characters that make its block when typed at the start of a
line, such as `##`. The kit's menu shows it beside the title unless `editor.markdownShortcuts` is
`'none'`. Folio-specific: TipTap's items carry no syntax.

`TitleFirst` makes a letter typed on an empty document in document mode write `# ` before itself, so
the first line is a title. Other first characters, such as `/`, `-` and digits, stay as they are. It
is a typing rule only: TipTap's `Document.extend({ content: 'heading block*' })` has no Markdown form.

The kit's `BlankPage` is what an empty, editable document in document mode offers: one hint and a
button per `Starter` (`{ title, markdown }`), default `defaultStarters`. A button writes the
starter's Markdown as one undo step. `SimpleEditor` shows it and takes a `starters` prop.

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

`EditorProvider` puts an editor in context, and `useCurrentEditor()` reads it. The feature hooks
take an editor as their last argument or read it from context. Each one returns a `Feature`: the
state a control needs, an action, and how the feature presents itself (from `addMeta`). A hook
re-renders only when one of those values changes.

```tsx
function BoldButton() {
  const bold = useMark('bold')   // { isAvailable, isActive, canRun, label, icon, shortcut, run }
  if (!bold.isAvailable) return null
  return (
    <button aria-pressed={bold.isActive} disabled={!bold.canRun} onClick={bold.run} title={formatShortcut(bold.shortcut)}>
      {bold.label}
    </button>
  )
}
```

| Hook | Returns |
|---|---|
| `useMark(name)`, `useBlock(name)`, `useList(name)`, `useHeadingLevel(level)` | A `Feature` |
| `useFeature(spec)` | A `Feature` for your own extension's command |
| `useCurrentHeading()` | The heading level at the cursor, or `null` |
| `useUndoRedo()` | `{ undo, redo }`, two `Feature`s |
| `useLink()` | The link at the cursor, with `setLink(href)` and `unsetLink()` |
| `useCounts()` | `{ words, characters }` |

`ReactNodeViewRenderer(Component, { as, className, covers })` makes a node view from a component
that takes `NodeViewProps` ("Node views", above).

`formatShortcut('Mod-Shift-x')` gives `⌘⇧X` on Apple platforms and `Ctrl+Shift+X` elsewhere;
`shortcutKeys` gives the keys one by one, for `<kbd>` elements.

## 11. Where Folio differs from TipTap, on purpose

| TipTap | Folio | Why |
|---|---|---|
| `getJSON()`, `getHTML()`, `setContent(json)` | `getMarkdown()`, `setMarkdown(md)` | The Markdown is the only document |
| Schema: `Node.create`, `Mark.create` with a content model | `Node.create`, `Mark.create` declaring Markdown syntax | Syntax comes from the Markdown grammar, not a schema |
| Underline, colour, font, alignment, merged cells | Not available | They have no Markdown form; see `docs/tiptap-markdown-audit.md` |
| `addNodeView` (a DOM node may own editable content) | Node views draw a node and edit its fields; editable text stays text | Views inside editable content bring selection and IME bugs |
| Content can be invalid for the schema | Any string is a valid document | Markdown has no invalid input |

### Actions on a whole block

TipTap's commands act on the selection. These take a position, because a menu acts on a block that need not hold the cursor. They come with the StarterKit's `BlockCommands`.

```ts
editor.commands.duplicateBlock(pos)
editor.commands.moveBlockUp(pos)          // and moveBlockDown: past one neighbour at the same level
editor.commands.deleteBlock(pos)
editor.commands.turnBlockInto(pos, 'heading2')   // a BlockType; blockTypeAt(state, pos) reads it
editor.commands.highlightBlock(pos)       // null clears the tint
editor.commands.openBlockMenu()           // emits `blockMenu` for the cursor's block
```

`blockMenu` is `{ editor, pos, x, y }`, emitted by a click on the drag handle or by `openBlockMenu()`. `BlockMenu` in the UI kit draws it.

### Nested editors

ProseMirror has one view, so a TipTap command has one document to act on. Folio edits a table cell
with a second CodeMirror view holding only that cell's text. `editor.view` and `editor.state` stay the
document.

```ts
editor.inlineEditor                // the nested view holding the cursor, or null
editor.setInlineEditor(view)       // an extension says which one; null when it closes
editor.inlineEditorExtensions()    // grammar, mode and Mod- shortcuts for a nested view
```

A command acting on inline text wraps itself in `inline()`, and runs in the nested view while one is
set. Any other command runs on the document.

```ts
addCommands: () => ({ toggleSuperscript: () => inline(props => toggleWrap(props, '^')) })
```

## 12. The UI kit

TipTap's Simple Editor, for Markdown, as code you own. It is not an npm package: the shadcn CLI
copies the files into your app, and from then on they are yours to edit. Logic stays in
`@folio-editor/react`, which you update as a dependency, so a copied component holds markup and
styles only.

```sh
npx shadcn add <folio-registry-url>/simple-editor.json
```

| Registry item | Files |
|---|---|
| `folio-primitives` | `Button`, `Toolbar`, `Tooltip`, `Kbd`, `Input`, dropdown and popover wrappers, `Icon`, and `ui.css` |
| `folio-components` | `MarkButton`, `BlockButton`, `ListButton`, `UndoRedoButtons`, `HeadingMenu`, `ListMenu`, `InsertMenu`, `LinkPopover`, `LinkCard` (document mode's link address card), `EditorContextMenu` (Docs' right-click menu), `StyleMenu` (Normal text, Heading 1–6), `InsertMenu` (image dialog, table size grid), `FindBar`, `EditorDialogs` (word count, shortcuts), `DocumentOutline`, `PrintButton`, `DownloadButton`, `CommandButton`, `SlashMenu`, `ThemeToggle`, `ModeToggle` (Document, Live, Markdown), and the node views `ImageView`, `CalloutHeader` and `CodeBlockHeader` with `ImageWithView`, `CalloutWithView` and `CodeBlockWithView` |
| `simple-editor` | `SimpleEditor`, laid out as Google Docs: a toolbar in Docs' order over a white page on a grey canvas, the outline beside it, the right-click menu, find bar, dialogs and link card, a slash menu, a drag handle, and React views for images, callout headers and code languages. It starts in document mode; pass `mode` to change that, `upload` to upload images, `outline={false}` to hide the outline, and `starters` to choose what the blank page offers |

```tsx
import { SimpleEditor } from '@/components/folio/templates/simple-editor/simple-editor'

<SimpleEditor content={markdown} onChange={save} extensions={[Mathematics]} codeLanguages={languages} />
```

The kit is styled with plain CSS. Its `--folio-ui-*` tokens are built from the editor's
`--folio-*` scales, so the chrome and the document change together, and `.folio-theme` applies
them to anything portalled out of the editor, such as menus. `packages/ui/registry.json` lists
each item's files and dependencies; `pnpm --filter @folio-editor/ui registry` builds the item files
into `packages/ui/dist/r/`, and a unit test checks that every import is covered.

## Differences from TipTap in the everyday extras

| TipTap | Folio | Why |
|---|---|---|
| `Emoji` stores a node and `setEmoji(shortcode)` inserts it | `insertEmoji(char)` inserts the Unicode character | A character is already valid Markdown, so the dialect gains nothing and every tool can read it |
| Copy anchor link needs `UniqueID` | `headingSlug` computes the slug from the heading's text | `UniqueID` is hidden metadata with no Markdown form. Renaming a heading changes its slug |
| No footnote extension | `Footnote` with `insertFootnote()` | GFM has footnotes, and `insert…` matches `insertTable` |
| `Mention` stores an `id` and a label | `[[Name]]`, with `insertMention(name)` and a `mention` event | The audit keeps only the visible label, so nothing is hidden. The event replaces reading `data-id` from the DOM |
| `InvisibleCharacters` is a Pro extension | The same name and commands, in core | Nothing about it reaches the Markdown |
| No frontmatter or tags | `Frontmatter` with `setProperty`, `removeProperty` and `insertFrontmatter`; `Tag` with a `tag` event | The audit's document metadata and tags |
