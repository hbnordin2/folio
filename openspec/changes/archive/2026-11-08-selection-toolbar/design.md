# Design: the selection toolbar

## Context

`BubbleMenu` in `packages/core/src/extensions/menus.ts` already positions a host's element above the selection, and `<BubbleMenu>` in `packages/react` wraps it. The kit uses it only for the document-mode link card. `MarkButton` in `feature-buttons.tsx` already draws a mark's control with its label, shortcut, pressed and disabled state. Pressing a kit `Button` keeps focus in the editor.

Three things stand in the way: the bubble menu shows mid-drag, it reads only the main view, so a table cell's selection is invisible to it, and `toggleMarkSpec` writes one mark across any range, including across a blank line.

## Goals / Non-Goals

**Goals:** the toolbar is small kit code on top of existing parts, and it never leads to invalid Markdown.

**Non-Goals:** see `proposal.md`.

## Decisions

### 1. The kit composes what exists

`SelectionToolbar` is a `<BubbleMenu>` holding the `Toolbar` primitive, five `MarkButton`s at `size="small"`, a separator and a Link button. It adds no state beyond whether the link field is open.

`shouldShow` is: selection not empty, mode not source, editable, focused, and the selection not wholly inside a literal block (`isInside` with `FencedCode`, `CodeBlock`, `BlockMath`, `HTMLBlock` or `CommentBlock`).

### 2. A press holds the menu back

`menuPlugin` tracks `mousedown` on the editor and `mouseup` on the document. While pressed, `measure` reports `show: false`. The `mouseup` calls `position()`, because a release does not change the editor and no update would otherwise re-evaluate it.

*Alternative.* Delaying with a timer would make the verdict depend on speed, and could not be tested without timing. Doing this only in the kit would need the plugin to re-evaluate on release anyway.

This holds for every `BubbleMenu`, so the link card also waits for release. It is the only behaviour change to existing hosts.

### 3. The bubble menu reads the inline editor

`MenuKind` gains `followsInline`, true for the bubble menu only. `measure` uses `editor.inlineEditor ?? view` for the selection and the anchor. The plugin subscribes to the editor's `selectionUpdate` event, which a cell editor emits, since a selection change there is no update of the main view. `position` passes a `key` to `requestMeasure`, so two triggers in a frame measure once.

The link card is told to stay hidden in a cell (`editor.inlineEditor === null`), because `linkAt` reads the main document with the cell's positions. `useLink` reads `e.inlineEditor?.state ?? e.state`, so the Link control is right in a cell.

### 4. Link edits in place

Link swaps the buttons for the existing `LinkEditor`, which `link-popover.tsx` exports. Focus in its input keeps the menu open: `keepOpen` already covers focus inside the element. Closing it restores the buttons.

### 5. A mark across lines is one mark per line

`toggleMarkLines` in `mark-toggle.ts` handles any selection that covers more than one line, for atomic marks too:

1. For each line, the part to mark is the selection clipped to the line, less its block markers (`prefixLength`) and a callout's `[!type]±`, and trimmed. A line is skipped when blank, or inside `FencedCode`, `CodeBlock`, `BlockMath`, `HTMLBlock`, `CommentBlock`, `Table` or `HorizontalRule`.
2. If every part already has the mark, each loses it. Otherwise each part without it gets it, and parts that have it are left alone.
3. All changes are in one transaction, so one undo.

It works line by line, not paragraph by paragraph, so that a soft-wrapped paragraph needs no second rule. `**a**\n**b**` reads the same as one bold run, and Markdown has no way to span the blank line between paragraphs.

A selection on one line goes through the existing `toggleMarkSpec` unchanged, so no existing behaviour moves.

*Alternative.* Hiding the toolbar for multi-block selections would leave the top toolbar and Mod-B writing invalid Markdown.

### 5a. A mark never overlaps another

A selection that cuts through a different mark grows to take it in whole. Markdown marks nest and cannot overlap, and a mid-word cut cannot be written by closing and reopening the other mark, since the delimiters would merge into one run. So italic over half a bold phrase covers the whole phrase, which formats slightly more than was selected but is always valid.

### 6. Look and motion

The toolbar uses the link card's surface and z-index in `styles/ui.css` (`.folio-ui-selection-toolbar`). It sits above the chrome rather than beneath it when the selection is near the top of the page. `[data-state='open']` plays a 100ms fade and a slight rise using `opacity` and `translate`, which leaves the `transform` Folio positions it with alone. It is off under `prefers-reduced-motion`.

### New public names

| Name | Why |
|---|---|
| `SelectionToolbar` (kit) | TipTap's templates draw the same thing from `BubbleMenu`. |
| `.folio-ui-selection-toolbar` | Style hook. |

`LinkEditor` becomes exported from its file for the kit's own use only, not from the package entry.

## Risks / Trade-offs

- [`BubbleMenu` now waits for release for every host.] → TipTap hosts expect this, and a selection made by keyboard or command is unaffected. The change is named in `proposal.md`.
- [A press that does not start a selection, such as a click in existing text, holds the menu back until release.] → Nothing would have shown for an empty selection anyway.
- [A selection's anchor is its first line, which can be off-screen after Select all.] → The toolbar is then off-screen too, and the top toolbar still applies.

## Migration Plan

No document or API migration. Existing documents already holding `**a\n\nb**` stay as they are.
