# Proposal

## Why

Clicking into a table cell swaps it for its raw Markdown in a monospace font, even in Document mode, whose promise is that syntax is never shown. `**Total**` becomes literal asterisks, the row can change height, the caret lands at the end wherever you clicked, and Bold and Mod-B do nothing useful in a cell. The toolbar's Bold is worse: it formats the main selection, somewhere else in the document.

## What Changes

The cell in use becomes a small real editor, called the *cell editor* below. Only one exists at a time; every other cell stays drawn as it is today.

- In Document mode a cell never shows syntax, and follows Document mode's typing, Backspace and cursor rules.
- In Live mode a cell behaves as one line of Live text: syntax shows at the cursor and nowhere else.
- The text keeps the cell's own font, and the cell does not move or resize when clicked.
- A click puts the caret where you clicked. Dragging selects, and double-click selects a word.
- Mod-B and the other mark shortcuts, and the toolbar's mark buttons, format the cell's selection. Links work too.
- Block formatting has no Markdown form inside a GFM cell, so headings, lists, quotes and block inserts refuse while a cell is in use, and their toolbar buttons disable.
- A read-only editor no longer lets you type in a cell (today it does).
- Tab, Enter, the arrows, Escape, undo and the table controls keep their behaviour.

The Markdown written is unchanged: each edit still rewrites the table's pipe text in one transaction.

Out of scope: moving to the next cell with Left and Right at a cell's edge; line breaks inside a cell; images in a cell; the format painter in a cell; autocorrect in a cell; multi-cell selection.

## Capabilities

### New Capabilities

- `table-cell-editing`: how a table cell looks and behaves while it is being edited.

### Modified Capabilities

None.

## Impact

- `packages/core/src/extensions/table/`: the widget loses `contentEditable`; a new `table-cell-editor.ts` owns the one cell editor.
- `packages/core/src/editor/`: `CommandManager`, `isActive` and `focusNow` learn about an inline editor. New public `editor.inlineEditor` and `editor.setInlineEditor()`, and an exported `inline()` tag for commands.
- `packages/core/src/document/`: `copySelection` takes a view; block helpers in `helpers/text-commands.ts` and `definition/node.ts` refuse inside a table.
- `packages/core/src/style/table.css`: the monospace rule goes.
- `packages/core/test/preview.browser.test.ts`: "typing in a cell rewrites the pipe table, and the focused cell shows raw Markdown" specifies the old behaviour and is rewritten.
