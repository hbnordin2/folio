# Proposal

## Why

Selecting text in Folio shows nothing, so formatting means a trip to the toolbar at the top of the page. Asana, Kajabi and most document editors put a small toolbar at the selection. Bold over two paragraphs also writes `**one\n\ntwo**`, which is not valid Markdown and shows literal asterisks; a toolbar at the selection would make that bug easy to hit.

## What Changes

Selecting text shows a *selection toolbar*: Bold, Italic, Strikethrough, Code, Highlight and Link, directly above the selection.

- It appears when the pointer is released, not while dragging, and stays put as a selection grows.
- It shows in Document and Live modes, and for text selected in a table cell. It does not show in Source mode, in a read-only editor, or for a selection wholly inside a code block, math block or raw HTML, where marks have no meaning.
- Link swaps the buttons for an address field in the same place, as the document-mode link card does.
- A mark applied across several lines or blocks is written once on each line's text, skipping code, tables, rules and blank lines, so the Markdown stays valid. **This fixes the existing multi-paragraph bug**, and it applies to the top toolbar and the shortcuts as well.
- A mark over a selection that cuts through a different mark grows to take that mark in whole, as overlapping marks show literal asterisks. **This also applies to the top toolbar and the shortcuts.**
- A press that starts a selection hides any `BubbleMenu` until release. **This changes `BubbleMenu` for every host**, and is what TipTap's users expect.

Only marks that exist in Folio's Markdown dialect are offered. Underline, colour and font size have no Markdown form and stay out.

Out of scope: headings or lists in this toolbar (the block menu has them), keyboard focus into it, and hiding it on Escape.

## Capabilities

### New Capabilities

- `selection-toolbar`: the toolbar at selected text, and how marks are written across blocks.

### Modified Capabilities

None.

## Impact

- `packages/core/src/extensions/menus.ts`: the bubble menu waits for pointer release and follows the inline editor.
- `packages/core/src/definition/mark-toggle.ts` and `mark.ts`: marks across lines.
- `packages/react/src/hooks.ts`: `useLink` reads the cell in use.
- `packages/ui/src/components/selection-toolbar.tsx` (new), `link-popover.tsx`, the template, `styles/ui.css` and `registry.json`.
