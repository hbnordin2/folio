## MODIFIED Requirements

### Requirement: Docs' page and chrome in the template

The Simple Editor MUST show Docs' page look, a menu bar and toolbar in Docs' order, a style
dropdown, an Insert menu with a table grid, a document outline, and word-count and shortcut
dialogs, and the table commands MUST rewrite the table's Markdown.

#### Scenario: The style dropdown

- **WHEN** the cursor is in a level-2 heading
- **THEN** the dropdown reads "Heading 2", and choosing "Normal text" makes the line a paragraph
- **TEST** `packages/ui/test/docs-chrome.browser.test.tsx` › "the style dropdown names the style at the cursor and changes it"

#### Scenario: Outline and dialogs

- **WHEN** a document has two headings, the second is clicked in the outline, and Mod-Shift-C then Mod-/ are pressed
- **THEN** the outline marks the second heading as current, and the word count and shortcut dialogs open
- **TEST** `packages/ui/test/docs-chrome.browser.test.tsx` › "the outline lists the headings and jumps to one"
- **TEST** `packages/ui/test/docs-chrome.browser.test.tsx` › "Mod-Shift-C and Mod-/ open the word count and shortcut dialogs"

#### Scenario: Table rows and columns by command

- **WHEN** a row and a column are added and deleted on a table, and its last column is deleted
- **THEN** the table's Markdown follows each change, and deleting the last column deletes the table
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "inserts and deletes rows and columns, and deleting the last column deletes the table"

#### Scenario: Inserting a table by size

- **WHEN** a 3 × 4 cell is chosen in the menu bar's Insert › Table grid
- **THEN** a table with 3 columns, a header row and 3 body rows is inserted
- **TEST** `packages/ui/test/docs-chrome.browser.test.tsx` › "the insert menu inserts a table by size"
