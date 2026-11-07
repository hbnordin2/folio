# Proposal: syntax definitions and fields

## Why

Adding a syntax to Folio today means writing a Lezer parser (39 lines for `==highlight==`), a
preview handler, an `isActive` check, a command, a shortcut and its metadata, all by hand. TipTap
users add a mark or a node in a few lines. Folio also has no attributes: a toolbar cannot ask which
heading level or link URL is at the cursor, or change one, without walking the syntax tree itself.
This change is phase 3 of the approved v2 design (`docs/design/v2/README.md`, sections C1 and C2).

## What Changes

- `Mark.create` defines an inline mark between delimiters. From `syntax: { delimiter: '==' }` it
  generates the parser (with GFM's flanking rules), the preview, `isActive`, the toggle command, the
  shortcut and the metadata. It can also bind to a node the grammar already has, such as
  `StrongEmphasis`.
- `Node.create` defines one of four kinds of syntax:
  - `pattern`, an inline atom matched by a regular expression; its named groups are its fields
  - `prefix`, a block whose lines start with a marker, which nests like a quote
  - `fence`, a container between fence lines, whose body is ordinary editable Markdown
  - `node`, a binding to syntax the grammar already parses, with fields read from it
- Each definition returns an ordinary `Extension`. Every generated part is a config key the
  definition can replace, and `configure`, `extend` and `priority` work as before.
- Fields: `editor.getAttributes(name)`, `editor.isActive(name, fields)` comparing fields, and the
  `updateAttributes(name, fields)` command, which rewrites only the text that holds each field.
- The built-in marks, heading, quote, link, image, callout and code block are rewritten on the
  definitions and gain fields.

Out of scope: React node views and DOM handlers (phase 4), and `$nodes`, the remaining commands and
the rest of part C (phase 5). Lists and tables stay hand-written; see `design.md`.

## Capabilities

### New Capabilities

- `syntax-definitions`: declarative marks and nodes, and fields read from and written to the
  Markdown.

## Impact

- `packages/core/src/definition/`: new.
- `packages/core/src/extension/`: the `addSyntaxNodes` key and its collection.
- `packages/core/src/editor/`: `getAttributes`, `isActive` from fields, `updateAttributes`.
- `packages/core/src/extensions/`: the built-ins listed above.
- `docs/design/api.md`, `archangel.config.ts`.
