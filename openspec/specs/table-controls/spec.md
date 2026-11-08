# table-controls Specification

## Purpose
What a table shows while it is used: only the controls for the cell in use, inside the table's own
box, with every action beyond adding named in words.

## Requirements

### Requirement: A table shows only the controls for the cell in use

A table MUST show no controls at rest. For the cell under the pointer, or else the cell holding the
cursor, it MUST show one column handle and, for a body row, one row handle. A + for adding a column
or a row MUST show only on the last column or the last row.

#### Scenario: At rest and on hover

- **WHEN** a 3 × 3 table is at rest, and then the pointer is over the cell in body row 1, column 2
- **THEN** no control is visible at rest, and on hover exactly one column handle is above column 2 and one row handle is beside body row 1
- **TEST** `packages/core/test/table-controls.browser.test.ts` › "only the active cell's handles show"

#### Scenario: Adding

- **WHEN** the pointer is on the last row and the last column, and each + is pressed
- **THEN** the + buttons are labelled "Add row" and "Add column", are hidden away from those edges, and a row and a column are added
- **TEST** `packages/core/test/table-controls.browser.test.ts` › "the add buttons show at the last row and column"

### Requirement: Table controls never cover anything

Every visible table control MUST lie inside the table's own box, and no two MUST intersect.

#### Scenario: Every cell of a table

- **WHEN** the pointer visits each cell of a 3 × 3 table with a paragraph above and below it
- **THEN** at each cell every visible control lies inside the table's box and no two controls intersect
- **TEST** `packages/core/test/table-controls.browser.test.ts` › "controls stay inside the table and apart"

### Requirement: Table actions are named

A handle MUST emit `tableMenu` with its cell and axis, and MUST NOT be drawn when nothing listens.
The UI kit MUST offer named actions from a handle and from the right-click menu, including column
alignment through `setColumnAlign`.

#### Scenario: The handle reports its cell

- **WHEN** a column handle is pressed with a `tableMenu` listener, and a table is drawn with no listener
- **THEN** the listener gets the cell and the `column` axis, and the table with no listener draws no handle
- **TEST** `packages/core/test/table-controls.browser.test.ts` › "a handle emits tableMenu, and needs a listener"

#### Scenario: Aligning a column

- **WHEN** `setColumnAlign` sets a column to centre, right and left
- **THEN** its delimiter becomes `:---:`, `---:` and `---`
- **TEST** `packages/core/test/table-controls.browser.test.ts` › "setColumnAlign rewrites the delimiter row"

#### Scenario: The kit's menus

- **WHEN** a column handle is pressed and Align centre then Delete column are chosen, a row handle is pressed and Insert row below is chosen, and a cell is right-clicked
- **THEN** the Markdown follows each choice, and the right-click menu offers Align centre
- **TEST** `packages/ui/test/table-menu.browser.test.tsx` › "the handles' menus and the right-click menu name the table actions"
