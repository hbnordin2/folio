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

### Requirement: Rows and columns can be moved

Body rows MUST move up and down among body rows, and columns left and right with their alignment. The header row MUST NOT move, and no move MUST pass the edge of the table.

#### Scenario: Moving a row down

- **WHEN** `moveRow` runs with direction 1 on the first body row of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** the body rows read `3 4` then `1 2` and the header is unchanged
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "moving a row down"

#### Scenario: A first body row cannot move up

- **WHEN** `can().moveRow` runs with direction -1 on the first body row of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** it returns `false`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "a first body row cannot move up"

#### Scenario: The header row cannot move

- **WHEN** `can().moveRow` runs with direction 1 on the header of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** it returns `false`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "the header row cannot move"

#### Scenario: Moving a column carries its alignment

- **WHEN** `moveColumn` runs with direction 1 on the first column of a table whose first column is centred
- **THEN** the first column's cells are now second, and the second column is centred and the first is not
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "moving a column carries its alignment"

#### Scenario: A last column cannot move right

- **WHEN** `can().moveColumn` runs with direction 1 on the last column
- **THEN** it returns `false`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "a last column cannot move right"

### Requirement: Rows and columns can be duplicated

Duplicating MUST insert a copy directly after the original. The header row MUST NOT be duplicated.

#### Scenario: Duplicating a row

- **WHEN** `duplicateRow` runs on the first body row of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** the body rows read `1 2`, `1 2`, `3 4`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "duplicating a row"

#### Scenario: Duplicating a column

- **WHEN** `duplicateColumn` runs on the second column of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** the header reads `a b b` and the body rows read `1 2 2` and `3 4 4`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "duplicating a column"

#### Scenario: The header cannot be duplicated

- **WHEN** `can().duplicateRow` runs on the header of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** it returns `false`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "the header cannot be duplicated"

### Requirement: Rows and columns can be cleared

Clearing MUST empty each cell of the row or column and keep the row or column.

#### Scenario: Clearing a row

- **WHEN** `clearRow` runs on the first body row of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** the body rows read as two empty cells and `3 4`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "clearing a row"

#### Scenario: Clearing a column

- **WHEN** `clearColumn` runs on the first column of the table with header `a b` and body rows `1 2` and `3 4`
- **THEN** the header reads an empty cell and `b`, and the body rows an empty cell and `2`, and an empty cell and `4`
- **TEST** `packages/core/test/table-moves.browser.test.ts` › "clearing a column"

### Requirement: The row and column menus offer these

The row menu MUST offer Move up, Move down, Duplicate and Clear contents, and the column menu Move left, Move right, Duplicate and Clear contents, disabled where the command cannot run.

#### Scenario: The row menu

- **WHEN** the row menu is open on the first body row
- **THEN** Move up is disabled and Move down, Duplicate and Clear contents are enabled
- **TEST** `packages/ui/test/table-moves.browser.test.tsx` › "the row menu"

#### Scenario: Choosing from the column menu

- **WHEN** the column menu is open on the first column of the table with header `a b` and body rows `1 2` and `3 4`, and Move right is chosen
- **THEN** the header reads `b a`, and the Markdown is one undo step from the original
- **TEST** `packages/ui/test/table-moves.browser.test.tsx` › "choosing from the column menu"
