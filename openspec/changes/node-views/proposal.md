# Proposal: node views and DOM handlers

## Why

A Folio feature can draw itself only with CodeMirror widgets written by hand in DOM code, so an app
cannot draw an image or a callout header with its own React components, and a widget that edits
its node has to find its position and write the Markdown itself. Nor can an app react to clicks,
drops, pastes or keys without raw CodeMirror extensions, or turn a dropped image into Markdown. This
change is phase 4 of the approved v2 design (`docs/design/v2/README.md`, sections C3 and C4).

## What Changes

- An `addNodeView()` extension key returns a framework-neutral `NodeViewRenderer`. While the cursor
  is outside the node, the view's element replaces the node, or only its first line for a block
  with a header. The view gets the node's fields and `update`, `select`, `remove` and `range`, which
  work out the node's position when called, so a stale position never writes to the wrong place.
- Views stay mounted across edits and are destroyed when the cursor reveals the source. A selected
  view gets `selected` and a `data-selected` attribute.
- `@folio-editor/react` adds `ReactNodeViewRenderer(Component)`. Views render through portals
  under `EditorContent`, so React context reaches them.
- An `addDOMHandlers()` extension key and a `handlers` editor option handle `click`, `drop`,
  `paste` and `keydown`, the editor option first, then extensions by priority. A click handler
  gets the feature node at the click with its fields; paste and drop get files.
- The editor emits `drop` and `delete` events.
- A `FileHandler` extension uploads pasted or dropped files through your function and inserts
  `![](url)`.
- The Simple Editor template draws images and callout headers with React node views.

Out of scope: the table stays on its core widget (see `design.md`), and C5 to C10 are phase 5.

## Capabilities

### New Capabilities

- `node-views`: node views, DOM handlers, editor events for drops and deletions, and file uploads.

## Impact

- `packages/core/src/preview/`: the node view widget and its place in the preview engines.
- `packages/core/src/editor/`: DOM handlers, the `drop` and `delete` events.
- `packages/core/src/extensions/file-handler.ts`: new.
- `packages/react/src/`: `ReactNodeViewRenderer` and the portals in `EditorContent`.
- `packages/ui/src/`: the image and callout views in the template.
- `docs/design/api.md`.
