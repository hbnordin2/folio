# Design: editor feel at TipTap's level

The design is part A of `docs/design/v2/README.md`, with the measurements in
`docs/design/v2/visual-audit.md`. This file records only the decisions about how live preview lays
out text, because those need editor work rather than CSS.

## Gutter-hung block syntax

A revealed block marker is a mark decoration whose element is taken out of the line's flow
(`position: absolute`) and placed against the left edge of the text, ending where the text starts.
CodeMirror still measures the characters inside it, so the caret, clicks and selection work on the
marker as on any text. Hidden, the marker is a replaced range as before. Either way the text after
it starts at the same x position, which is the requirement.

List markers use the same slot. A bullet widget, a checkbox widget, an ordered number and a revealed
`- ` all sit in one fixed-width slot that ends at the item's text column.

## Gaps

A blank line between blocks gets a line class whose height is the paragraph gap token. While the
editor has focus and the cursor is on that line, the class is not applied, so the line has full
height for typing. Block spacing beyond the gap (for example a heading's top margin) is padding on
the block's first line, computed as the TipTap margin minus the gap.

## Hanging list lines

Each line inside a list item gets a line decoration that sets a depth custom property. The
stylesheet turns depth into padding, and the leading indentation characters of the line are hidden,
even when the cursor is on the line, so the text column depends only on depth. Indentation is still
edited with Tab and Shift-Tab, which change the characters.

## Where in the code

- `packages/core/src/extensions/heading.ts`, `blocks.ts` (quote), `lists.ts`, `callout.ts`,
  `code-block.ts`: the handlers mark markers with the gutter class and add depth and gap classes.
- `packages/core/src/preview/`: a gap handler, owned by the core, because gaps are between blocks
  rather than inside one.
- `packages/core/src/extensions/table/table-widget.ts`: controls move to an overlay.
- `packages/core/src/style.css`: tokens and rules.

## Limits

None found that drop work silently. Gaps and depth classes are line decorations over visible ranges,
so they cost the same as the existing inline preview pass.
