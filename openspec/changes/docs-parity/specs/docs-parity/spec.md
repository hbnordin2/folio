## ADDED Requirements

### Requirement: Selections are replaced and formatted as in Docs

Replacing a selection in document mode MUST leave no empty formatting. A toggle on a selection
that partly holds the mark MUST make the whole selection carry it once.

#### Scenario: Select all and type

- **WHEN** everything in `# A`, a blank line, `b **c**` is selected in document mode and `z` is typed
- **THEN** the document is `# z`

#### Scenario: Bold over partly bold text

- **WHEN** all of `a **b** c` is selected and Mod-b is pressed
- **THEN** the document is `**a b c**`

### Requirement: Lists end as in Docs

Enter or Backspace on an empty list item in document mode MUST end the list.

#### Scenario: Enter on an empty item

- **WHEN** the cursor is on the empty second item of `- a` / `- ` and Enter is pressed
- **THEN** the document is `- a`, a blank line, and an empty paragraph holding the cursor

### Requirement: Docs' keyboard shortcuts

Document mode MUST answer Docs' shortcuts for clear formatting, strikethrough, indent, links, word
count and the shortcut list, each listed in the editor's metadata.

#### Scenario: Clear formatting

- **WHEN** all of `a **b** *c*` is selected and Mod-\ is pressed
- **THEN** the document is `a b c`

#### Scenario: The link dialog

- **WHEN** a word is selected and Mod-K is pressed
- **THEN** the `linkEditor` event fires with the word's range, and the document is unchanged

### Requirement: A right-click menu

In document mode, a right-click MUST open the kit's menu at the pointer, with the actions that fit
what is under it, and Shift+right-click MUST open the browser's menu.

#### Scenario: Right-click on a link

- **WHEN** a link is right-clicked in the Simple Editor
- **THEN** a menu at the pointer offers cut, copy, paste, open link and remove link

#### Scenario: Right-click in a table

- **WHEN** a table cell is right-clicked
- **THEN** the menu offers inserting and deleting rows and columns, and choosing one changes the table's Markdown

### Requirement: Find and replace over the visible text

Find MUST match the text the reader sees, and replace MUST write the replacement as typed text.

#### Scenario: Find across formatting

- **WHEN** the document is `**bo**ld and [bold](https://bold.example)` and `bold` is found
- **THEN** there are two matches, the first spanning `**bo**ld` and the second the link's text, not its address

### Requirement: Automatic substitutions

In document mode, Autocorrect MUST turn straight quotes, double hyphens, three dots and (c) into
their typographic forms, never in code, and undo straight after MUST restore what was typed.

#### Scenario: Quotes and dashes

- **WHEN** `"Hi" -- it's...` is typed
- **THEN** the text is `“Hi” – it’s…`, and one undo restores the last `...`

### Requirement: Docs' page and chrome in the template

The Simple Editor MUST show Docs' page look, toolbar order, a style dropdown, an insert menu with a
table grid, a document outline, and word-count and shortcut dialogs.

#### Scenario: The style dropdown

- **WHEN** the cursor is in a level-2 heading
- **THEN** the dropdown reads "Heading 2", and choosing "Normal text" makes the line a paragraph

#### Scenario: Inserting a table by size

- **WHEN** a 3 × 4 cell is chosen in the insert menu's table grid
- **THEN** a table with 3 columns, a header row and 3 body rows is inserted
