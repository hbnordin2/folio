# Design: the block menu

## Context

`DragHandle` (`packages/core/src/extensions/drag-handle.ts`) starts a drag on every `mousedown` on the handle. `blockAt` already defines a block: a top-level Markdown block, or a list item with its nested children. `moveBlockSpec` already knows how to lift a block with its blank lines. The table's handles set the pattern this follows: core emits an event, and the kit's `TableMenu` draws worded items at the coordinates in it.

Screens from Notion, Craft, Coda and Loop show the shape: the block is tinted, and a short menu offers type changes and move, duplicate and delete actions.

## Goals / Non-Goals

**Goals:** every action is a command, testable with no UI. A host with only core gets the commands, and no menu without a `blockMenu` listener.

**Non-Goals:** multi-block selection, and anything named out of scope in `proposal.md`.

## Decisions

### 1. A click is a press that did not travel

The drag gains a threshold of 4px from the press. Below it no drop target is chosen and no indicator shows. On release with no travel, the handle emits `blockMenu` if something listens.

*Alternative.* A timer separating click from drag depends on how fast the person is, and could not be tested without timing.

### 2. The event carries a position, as `tableMenu` carries a cell

`blockMenu` is `{ editor, pos, x, y }`, with `pos` on the block's first line and `x`, `y` the handle's bottom-left corner. Commands take `pos` too, so the selection does not have to move for a menu action, and the same commands work from a host's own UI.

`openBlockMenu()` (Mod-.) emits it for the cursor's block, with `x` and `y` from the block's start. It returns false with no listener, as `openLinkEditor` does. Mod-. is unbound today. Mod-/, Notion's key, already opens Folio's shortcuts dialog.

### 3. The tint is one rectangle in a state field

`highlightBlock(pos | null)` sets a `StateField` holding the block's range, cleared by any edit, since the block may have moved or gone. A plugin draws one absolutely positioned `.folio-block-highlight` in `view.dom`, from `lineBlockAt(from).top` to `lineBlockAt(to).bottom`, as the drop indicator is placed.

*Alternative.* Line decorations cannot reach a table or other replaced block, which is one element with no lines, and would draw a seam between lines.

### 4. Commands live in their own extension file, and the text helpers become shared

`extensions/block-commands/` is a new `BlockCommands` extension in the StarterKit. Because extensions may not import each other (`archangel.config.ts`), `blockAt`, `dropTargets` and `moveBlockSpec` move to `helpers/blocks.ts`. The package entry keeps exporting them, so nothing public changes.

Move up and Move down find the neighbour from the parent's children: `Document` for a top-level block, the list for an item. They reuse `moveBlockSpec`.

### 5. Turn into rewrites text, and needs no other extension

`turnBlockInto(pos, type)` strips the block's marker with the shared `BLOCK_PREFIX`, then writes the target. `BlockType` is a closed list, so the extension does not depend on the Heading or List extensions, and the kit offers a type only when `editor.getMeta` finds its feature.

| Source | Target | Written |
|---|---|---|
| any text block | heading or list type | lines joined with one space, since each is one line in Markdown |
| any text block | quote or callout | every line prefixed |
| any text block | code | the lines inside a fence |
| list item | a non-list type | blank lines added on any side touching a line of text, or the text would continue the item above it |
| list item with children, or nested | a non-list type | refused: children have nowhere to go, and a nested item would stay inside its parent |

Code blocks, callouts, tables, images, math and rules are refused. Turning those would mean deciding what happens to content that is not a line of text.

### 6. Move shortcuts follow Docs, not Notion

Move is Alt-Shift-Up and Alt-Shift-Down, as Docs has on macOS. Notion's Mod-Shift-Up is CodeMirror and macOS's "select to document start". Duplicate is Mod-d, as Notion. Pressed in a table cell, these shortcuts return false, as block commands refuse there.

### 7. Copy selects the block first

Copy sets the selection to the block and calls the kit's existing `copyToClipboard`, so a block copies with the same HTML, text and Folio Markdown as a selection does. A refused clipboard shows the same message as the right-click menu.

### 8. Focus returns to the editor

`DropdownMenuContent` gains an `onCloseAutoFocus` prop, as Radix's own, since the menu's anchor is a non-focusable span. The block menu uses it to call `editor.focusNow()`.

### New public names

| Name | Why |
|---|---|
| `blockMenu` event and `onBlockMenu` option | The event pattern of `tableMenu`, itself TipTap's event shape. |
| `openBlockMenu()` | As `openLinkEditor`. |
| `highlightBlock(pos \| null)` | Lets a host's own menu show the tint. |
| `duplicateBlock(pos)`, `moveBlockUp(pos)`, `moveBlockDown(pos)`, `deleteBlock(pos)` | TipTap's commands act on the selection, and these take a position because a menu acts on a block that need not hold the cursor. |
| `turnBlockInto(pos, type)`, `BlockType`, `blockTypeAt(state, pos)` | No TipTap equivalent: its `setNode` depends on a schema. `blockTypeAt` follows `columnAlign`. |
| `BlockCommands` extension | Added to the StarterKit, configurable off as the others are. |
| `BlockMenu` (kit), `.folio-block-highlight` | Kit component and style hook. |

`formatShortcut` now draws arrow keys as arrows, which these are the first shortcuts to need.

## Risks / Trade-offs

- [Mod-d is the browser's bookmark key.] → The keymap prevents it only while the editor has focus. Notion does the same.
- [A press on the handle used to start a drag at once.] → Below 4px of travel nothing visible changed anyway, because the indicator needed a move.
- [A third-party block type falls outside `BlockType`.] → `blockTypeAt` gives `null` and the menu leaves out Turn into. Actions that work on any block still appear.

## Migration Plan

Additive. `blockAt`, `dropTargets` and `moveBlockSpec` keep their exported names.
