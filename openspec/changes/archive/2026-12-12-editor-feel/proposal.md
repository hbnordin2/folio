# Proposal: editor feel at TipTap's level

## Why

Folio renders Markdown correctly but does not yet look or feel like TipTap. The visual audit
(`docs/design/v2/visual-audit.md`) found three groups of problems. The rhythm of the text column is
off. The chrome uses mismatched glyphs. And live preview has its own problems, which TipTap avoids
by never showing syntax: text jumps when syntax appears, spacing depends on blank lines, wrapped list
lines do not hang, and widgets reserve empty space. This change is phase 1 of the approved v2
design (`docs/design/v2/README.md`, part A).

## What Changes

- The default stylesheet adopts TipTap's Simple Editor measurements as `--folio-*` tokens: content
  font, column width, paragraph and heading spacing, code, quote, rule and checkbox styles, and
  light and dark palettes.
- A revealed block marker (`#`, `>`, `-`, `1.`) is drawn in the gutter beside the text column, so
  revealing it does not move the text.
- A blank line between blocks draws as a short gap, and grows to a full line only while the cursor
  is on it.
- Every line of a list item hangs at its depth, and list markers sit in a slot beside the text.
- Code blocks, callouts, tables, images and flagged HTML are restyled. Table controls move into an
  overlay that reserves no space.
- Screenshot tests hold the look of each block type in light and dark.

Out of scope: the UI kit (toolbar, menus, hooks) and every API change. Those are phases 2 to 5 of
the v2 design.

## Capabilities

### New Capabilities

- `live-preview-layout`: how live preview lays out syntax, gaps and list lines, so that revealing
  syntax never moves text and spacing comes from the stylesheet.

### Modified Capabilities

None.

## Impact

`packages/core/src/style.css`, the preview handlers in `packages/core/src/extensions/`, the table
widget, `packages/math/src/style.css`, the playground's stylesheet, and new screenshot tests and
fixtures under `packages/core/test/`. The Markdown is never changed by any of it.
