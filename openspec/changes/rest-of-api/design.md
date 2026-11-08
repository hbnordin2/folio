# Design: the rest of the API

Sections C5 to C10 of `docs/design/v2/README.md`. This file records the decisions that shape the
code and the places where it is narrower than the design.

## Commands (C5)

All are text edits through the existing command manager, so they chain and undo as one step.

| Command | Does |
|---|---|
| `insertMarkdownAt(pos \| { from, to }, md)` | Inserts, or replaces the range |
| `deleteRange({ from, to })` | Deletes |
| `setTextSelection(pos \| { from, to })` | Selects |
| `extendRange(name)` | Selects the whole `name` node at the selection, TipTap's `extendMarkRange` |
| `toggleNode(name, attributes?)` | Runs `toggle<Name>(attributes)`, the toggle every definition generates |
| `first(commands)` | Runs each `(props) => boolean` until one returns true |
| `command(fn)` | Runs one `(props) => boolean` |

## Queries (C6)

`$nodes(name, fields?)` walks the syntax tree for the feature's node and keeps those whose fields
equal `fields`. `$node` is the first of them, as in TipTap. A handle is a snapshot of one state:
`parent` and `children` are the nearest enclosing and contained feature nodes of any kind, and
`update` and `setMarkdown` return false once the document has changed, so a stale handle never
writes. This keeps C3's rule that a position is never trusted after an edit.

`text` is the reader text of the node's range, as `getText()` computes it for the document.

## Styling (C7)

What reaches an element, in order, each later one adding to the earlier:

1. the base class (`folio-<name>`)
2. the extension's `HTMLAttributes`
3. global attributes from `addGlobalAttributes`
4. a node view's own element, which replaces the drawn element entirely

`addGlobalAttributes()` returns `[{ types: ['heading'], attributes: ({ node, state }) => ({ id }) }]`.
A block feature (its node covers whole lines) gets them on its lines; an inline feature gets them on
a span over its text.

`Focus.configure({ className, mode })` marks the lines of the block that holds the cursor:
`shallowest` (default) is the top-level block, `deepest` the innermost.

`Placeholder`'s function receives `{ editor, node, empty }`, where `node` is the feature at the line
(a heading's `{ name: 'heading', fields: { level } }`), or null. It shows on an empty line and on a
line that holds only a block marker such as `# ` or `- `, and that line gets `is-empty`.

`attributes` in the editor options may be `(state) => attributes`.

The stylesheet is split into partials in `src/style/`: `tokens.css`, `base.css`, `code.css`,
`callout.css`, `table.css` and `drag-handle.css`. `style.css` imports them all. `FOLIO_TOKENS` lists
every custom property `tokens.css` defines; a unit test keeps the two equal.

## Running editors (C8)

`setOptions` reconfigures compartments for `attributes`, `editable`, `mode` and `handlers`.

`configureExtension(name, options)` and a `registerExtension` call whose extension adds syntax,
preview, commands or other creation-time keys rebuild the extension manager, then reconfigure one
compartment that holds everything extensions contribute: the Markdown language, so the document
re-parses, the preview engines, DOM handlers, keymaps and raw CodeMirror extensions. Storage is
kept by extension name. An extension with only keymaps and CodeMirror extensions keeps the cheaper
path that appends it without a rebuild. A registered extension gets `onCreate`, and `onDestroy` when
it is removed.

## Rendering without an editor (C9)

`renderToHTML(markdown, extensions)` parses with the extensions' grammar, runs every preview handler
over the whole document as if nothing had focus, and writes each line with its line attributes,
marks and widgets. It uses the editor's class names (`folio cm-editor`, `cm-content`, `cm-line`), so
the stylesheet draws it as the editor draws an unfocused document.

Narrower than the design:

- Widgets draw themselves with DOM calls, so `renderToHTML` needs a DOM: a browser, or on a server
  a DOM implementation such as happy-dom installed globally.
- Node views are not drawn. The preview handlers' own drawing appears instead, since a React view
  renders asynchronously and has no static form yet.
- Code inside fences is highlighted with the Markdown tree's tags only. Nested languages load
  asynchronously in the editor, so their tokens are not available to one synchronous call.

## Errors (C10)

The preview engine wraps each handler call. A handler that throws has its decorations for that node
dropped and its children skipped, so the node shows as plain text, and the error is reported once
per handler. A node view whose `create` throws draws the node's Markdown as text; one whose `update`
throws is rebuilt through `create`. Reports go to the new `error` editor event,
`{ editor, error, source }`, or to `reportError` when nothing listens.
