# Proposal

## Why

A block's handle in Folio only drags, so a click on it does nothing. Notion, Craft, Coda and Loop all open a menu of actions from that handle, and people who have used those apps reach for it. Changing a paragraph into a heading or a list also needs a trip to the top toolbar today.

## What Changes

Clicking a block's handle opens a *block menu*, a short menu of worded actions for that block, and tints the block while it is open.

- **Turn into**, a submenu with the block's current type ticked: Text, Heading 1 to 3, Bulleted list, Numbered list, To-do list, Quote, Code and Callout.
- **Duplicate** (Mod-d), **Move up** and **Move down** (Alt-Shift-Up and Alt-Shift-Down), **Copy** and **Delete**.
- Mod-. opens the same menu for the block holding the cursor, so the keyboard has a way in.
- Dragging the handle still moves the block. A press only counts as a drag once the pointer has travelled, so a click no longer risks a move.
- Move up and Move down stay among a block's neighbours: a list item moves within its list. At the ends they are disabled.
- Turn into is not offered for tables, images, math, rules or existing code blocks and callouts, because their contents do not convert to a line of text.
- Every action is an edit of the Markdown text and adds no state to the document. The tint is view state only.

Out of scope: selecting several blocks, "Search actions" in the menu, the block's colour, "Copy link to block", the floating selection toolbar and blank-page starters.

## Capabilities

### New Capabilities

- `block-menu`: the actions a block offers from its handle, and the commands behind them.

### Modified Capabilities

None.

## Impact

- `packages/core/src/extensions/drag-handle.ts`: click detection and the new event. `blockAt`, `dropTargets` and `moveBlockSpec` move to `packages/core/src/helpers/blocks.ts`, still exported from the package entry.
- `packages/core/src/extensions/block-commands/` (new): the commands and the tint.
- `packages/core/src/editor/types.ts` and `option-handlers.ts`: the `blockMenu` event.
- `packages/ui/src/components/block-menu.tsx` (new), the template and `registry.json`.
