# Design: node views and DOM handlers

Sections C3 and C4 of `docs/design/v2/README.md`. This file records the decisions that shape the
code.

## The contract

```ts
interface NodeViewRenderer {
  create(props: NodeViewProps): NodeView
  covers?: 'node' | 'firstLine'
}
interface NodeView {
  readonly dom: HTMLElement
  update?(props: NodeViewProps): void
  destroy?(): void
}
interface NodeViewProps {
  editor; name; fields; selected
  update(fields): boolean   // through the fields' writers, one transaction
  select(): void            // focus, cursor at the end of what the view covers: shows the source
  remove(): boolean         // deletes the node's text
  range(): { from, to } | null
}
```

`addNodeView()` belongs to the extension's own feature: the syntax node its `addSyntaxNodes` gives
under the extension's name. `Image.extend({ addNodeView })` keeps the name, so it works on every
definition. An extension with a view and no such syntax node fails at creation with an error that
says so.

## Where a view draws

A view replaces what it covers while no selection touches it. A selection that covers it whole and
starts and ends outside it makes it `selected` instead, as TipTap's selected node does.

Views run inside the preview engines, not beside them, because a view and the preview handler for
the same node have to agree on who draws what. When a view draws, the range it covers is claimed:
any `replace` or `hide` a preview handler asks for inside that range is dropped, and line styles
and marks still apply. So the callout's preview keeps drawing the box and its body, and the view
draws only the header line. Each engine claims; only one draws the widget: the block engine when the
node's preview handler is a block handler or the covered range spans lines, otherwise the inline
engine.

## The range is computed, never stored

Each prop function finds the node again when it runs: the view's element gives a document position
(`posAtDOM`), and the node is the outermost node of the feature starting there (or on that line,
for `firstLine`). If the node is gone, `update` and `remove` return false and `range` returns null.

## Mounting

The widget's DOM is the view's `dom`. When the node changes and CodeMirror offers a new widget,
`updateDOM` hands the new props to the mounted view instead of rebuilding it, so React state
survives edits. Events inside a view are left to the view.

`ReactNodeViewRenderer` keeps a portal store per editor. `EditorContent` renders the store's
portals, so views share the app's React tree and context. A view renders on React's schedule, not
inside CodeMirror's update.

## The table stays a core widget

The v2 build order puts the table on a React view, but C3 also says a view never hosts editable
text, and every table cell is editable text. The second rule is the one that prevents bugs, so the
table keeps its core widget, which already rewrites the Markdown on each edit. Moving it would need
the editable-content design C3 rules out.

## DOM handlers

`handlers` (editor option) and `addDOMHandlers()` take `click`, `drop`, `paste` and `keydown`. They
run at the highest precedence, before keymaps and CodeMirror's defaults, editor option first and
then extensions by priority. Returning true stops the rest and prevents the default.

- `click`: `{ editor, event, pos, node }`, where `node` is the innermost feature at `pos` with its
  `name`, `from`, `to` and `fields`, or null.
- `drop`: `{ editor, event, pos, files }`.
- `paste`: `{ editor, event, markdown, files }`. `markdown` is the converted HTML or the plain
  text. If no handler takes the paste, the `paste` event fires as before.
- `keydown`: `{ editor, event }`.

The `drop` event fires for every drop on the editor, before handlers. The `delete` event fires once
per range of text a transaction removes, with `from` and `to` in the document before it and the
removed `text`.

## FileHandler

`FileHandler.configure({ upload, accept, onError })`. `upload(file)` returns a promise of the URL.
`accept` is a list of MIME patterns, default `['image/*']`. The insert position is mapped through
every edit made while the uploads run, and each file becomes `![](url)`, joined by blank lines.
A file that fails goes to `onError` and is skipped. Nothing is written until the upload ends, so
the document never holds a placeholder.
