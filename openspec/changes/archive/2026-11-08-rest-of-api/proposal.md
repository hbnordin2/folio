# Proposal: the rest of the API

## Why

Phase 5 of the approved v2 design (`docs/design/v2/README.md`, sections C5 to C10). With phases 1 to
4, Folio has TipTap's shape for creating, extending, styling and drawing features, but an app still
cannot: insert at a position or select a range by command, query the document for its headings or
links, add attributes to another extension's elements, change options on a running editor, render a
document without an editor, or survive an extension that throws.

## What Changes

- **C5 commands:** `insertMarkdownAt`, `deleteRange`, `setTextSelection`, `extendRange`,
  `toggleNode`, `first` and `command`, beside the existing `updateAttributes`.
- **C6 queries:** `editor.$nodes(name, fields?)` and `editor.$node(name, fields?)` return node
  handles with `name`, `from`, `to`, `text`, `fields`, `markdown`, `parent`, `children`,
  `update(fields)` and `setMarkdown(md)`.
- **C7 styling hooks:**
  - one documented order for what reaches an element
  - `addGlobalAttributes`
  - a `Focus` extension that puts `is-active-block` on the block holding the cursor
  - per-block `Placeholder` text, with an `is-empty` class
  - `attributes` as a function of the state
  - stylesheet partials under `style/`, and a typed token list
- **C8 running editors:**
  - `editor.setOptions({ attributes, editable, mode, handlers })`
  - `editor.configureExtension(name, options)`
  - `registerExtension` accepts any extension, rebuilding syntax, preview and commands
- **C9:** `renderToHTML(markdown, extensions)` draws a document with the editor's classes.
- **C10:** a preview handler or node view that throws is reported once through an `error` event,
  its node falls back to text, and typing carries on.

## Capabilities

### New Capabilities

- `editor-api`: commands, queries, styling hooks, running-editor changes, static rendering and
  error isolation.

## Impact

`packages/core/src/` (editor, extension manager, preview engine, new `query/` and `render/` folders,
`Focus`, `Placeholder`, the stylesheet split), `packages/core/package.json` exports, `docs/design/api.md`.
