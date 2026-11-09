# Spec Delta

## ADDED Requirements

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
