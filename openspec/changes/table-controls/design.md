# Design: table controls people can understand

## What Docs does

Google's Docs keeps table actions in words: right-click gives Insert row above, Insert row below,
Insert column left, Insert column right and the delete actions, and hovering shows a small + to add.
Those notes come from tutorials and Google's help page, since the editor itself needs a signed-in
account. Folio follows the principle: few controls, and words for anything beyond adding.

## The controls

| Moment | What shows |
|---|---|
| Table at rest | Nothing |
| Pointer over a cell, or cursor in one | One column handle, above that column. One row handle, left of that row, for body rows |
| Pointer on the last column | One + beside the table: "Add column" |
| Pointer on the last row | One + under the table: "Add row" |

The header row has no row handle: GFM needs exactly one header row, so it cannot be moved or
deleted.

The active cell is the one under the pointer, or, when the pointer is outside the table, the one
holding the cursor. Handles move with it. They follow `pointerover` and `focusin` on the grid, not
timers.

Each handle is a real button with an accessible name ("Column options", "Row options") and a
three-dot mark. Handles and + buttons take `tabindex="-1"`, because Tab moves between cells. The
keyboard route is the context-menu key on a cell, which opens the right-click menu with the same
actions.

## The menus

A handle emits a new `tableMenu` event: `{ editor, cell, axis, x, y }`, where `axis` is `row` or
`column` and `x` and `y` are the handle's corner. The kit draws:

| Column handle | Row handle |
|---|---|
| Insert column left | Insert row above |
| Insert column right | Insert row below |
| — | — |
| Align left, Align centre, Align right (the current one checked) | Delete row |
| — | Delete table |
| Delete column | |
| Delete table | |

The two lists live in one place in `table-menu.tsx` and the right-click menu uses them too, so it
gains alignment.

Handles are drawn only while something listens for `tableMenu`, as the right-click menu does with
`contextMenu`. A host using core alone keeps the + buttons and the table commands.

Alignment becomes a command, `setColumnAlign(cell, align)`, written through the same table rewrite
as the others. Align left clears the column's marker, giving `---`, as the old cycle did. The
widget's alignment cycle and its per-column and per-row delete buttons are removed.

## Layout

The widget reserves its own room, so nothing can land on text:

- `padding-top: 0.75rem` for the column handle, which straddles the top border
- `padding-left: 0.75rem` for the row handle, which straddles the left border
- `padding-right: 1.5rem` for the add-column +
- `padding-bottom: 1.5rem` for the add-row +

`estimatedHeight` includes this padding. The handles use the page's text colour on a subtle fill, so
they can be found on the dark theme, and the same size in every mode. The block drag handle stays in the gutter outside the widget, so it cannot touch a
row handle.

`placeOverlays` keeps its job of lining controls up with cells, now for one column handle, one row
handle and two + buttons. It also runs when the active cell changes.

## Testing

- **Core (`table-controls.browser.test.ts`):**
  - at rest no control is visible
  - hovering a cell shows one column handle over that column and one row handle beside that row
  - every visible control's rectangle lies inside the table's box and no two intersect, at each
    cell of a 3 × 3 table
  - the + buttons appear only on the last row and last column, and add a row and a column
  - a handle emits `tableMenu` with its cell and axis
  - with no listener, no handle is drawn
  - `setColumnAlign` rewrites the delimiter row: `:---:`, `---:`, and `---` for left
- **UI (`table-menu.browser.test.tsx`):**
  - the column handle's menu names its items, and Align centre and Delete column change the Markdown
  - the row handle's menu inserts and deletes a row
  - the right-click menu offers alignment
- **Screenshots:** a hovered table, in light and dark.

## Changes made while building

- **The table's left margin is negative by the row handle's room,** so the grid stays in line with
  the text around it.
- **The right-click menu has alignment in an "Align column" submenu,** because that menu was already
  long. The column handle's menu lists the three flat.
- **Which cell is active is tracked by `table-controls.ts`,** a native listener in the extension,
  because only the extension has the editor and can ask whether anything listens for `tableMenu`.
