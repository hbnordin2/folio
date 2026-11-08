# docs-parity Specification

## Purpose
Docs parity makes Folio's document mode and Simple Editor feel like Google Docs in every gesture
Markdown can carry: selections and keys, the right-click menu, find and replace, automatic
substitutions, and Docs' page and chrome, adding nothing Markdown cannot hold.

## Requirements

### Requirement: Selections are replaced and formatted as in Docs

Replacing a selection in document mode MUST leave no empty formatting. A toggle on a selection
that partly holds the mark MUST make the whole selection carry it once.

#### Scenario: Select all and type

- **WHEN** everything in `# A`, a blank line, `b **c**` is selected in document mode and `z` is typed
- **THEN** the document is `# z`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "select all and type leaves no empty formatting"

#### Scenario: Unbolding part of a run

- **WHEN** `two` is selected in `**one two three**` and Mod-b is pressed, and `hello ` with its space is bolded in another line
- **THEN** the documents are `**one** two **three**` and `say **hello** there`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "unbolding part of a bold run splits it, and spaces at the selection edge stay outside"

#### Scenario: A toggle inside a word

- **WHEN** the cursor is inside `hello` with nothing selected and Mod-i is pressed in document mode
- **THEN** the document is `*hello* world`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "a toggle inside a word formats the word"

#### Scenario: Undo a word at a time

- **WHEN** `one two three` is typed in document mode and undo runs twice
- **THEN** the document is `one two ` and then `one `
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "undo takes typed text back a word at a time"

#### Scenario: Bold over partly bold text

- **WHEN** all of `a **b** c` is selected and Mod-b is pressed
- **THEN** the document is `**a b c**`, and Mod-b again makes it `a b c`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "bold over partly bold text makes the whole selection bold once, and again removes it"

### Requirement: Lists end as in Docs

Enter or Backspace on an empty list item in document mode MUST end the list.

#### Scenario: Enter on an empty item

- **WHEN** the cursor is on the empty second item of `- a` / `- ` and Enter is pressed
- **THEN** the document is `- a`, a blank line, and an empty paragraph holding the cursor
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "Enter and Backspace on an empty list item end the list"

### Requirement: Docs' keyboard shortcuts

Document mode MUST answer Docs' shortcuts for clear formatting, strikethrough, indent, links, word
count and the shortcut list, each listed in the editor's metadata.

#### Scenario: Clear formatting

- **WHEN** all of `a **b** *c*` is selected and Mod-\ is pressed
- **THEN** the document is `a b c`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "Mod-\\ clears formatting in the selection, splitting what reaches outside, and keeps links"

#### Scenario: Indent, strikethrough and dialogs

- **WHEN** Mod-] and Mod-[ are pressed in a list item, Alt+Shift+5 on a selection, and Mod-/ and Mod-Shift-C anywhere
- **THEN** the item indents and outdents, the selection is struck through, and the `dialog` event asks for `shortcuts` and `wordCount`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "Mod-] and Mod-[ indent and outdent list items, and Alt+Shift+5 strikes through"
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "Mod-/ and Mod-Shift-C ask for the shortcut and word count dialogs"

#### Scenario: Plain paste

- **WHEN** plain text holding Markdown punctuation is pasted in document mode
- **THEN** the reader sees exactly the pasted text
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "a plain-text paste stays literal"

#### Scenario: The link dialog

- **WHEN** a word is selected and Mod-K is pressed
- **THEN** the `linkEditor` event fires with the word's range, and the document is unchanged
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "Mod-K asks for the link dialog, and writes nothing itself"

### Requirement: A right-click menu

In document mode, a right-click MUST open the kit's menu at the pointer, with the actions that fit
what is under it, and Shift+right-click MUST open the browser's menu.

#### Scenario: Right-click on a link

- **WHEN** a link is right-clicked in the Simple Editor
- **THEN** a menu at the pointer offers cut, copy, paste, open link and remove link
- **TEST** `packages/ui/test/context-menu.browser.test.tsx` › "on a link it offers the clipboard, open and remove; Shift+right-click keeps the browser menu"

#### Scenario: Right-click in a table

- **WHEN** a table cell is right-clicked
- **THEN** the menu offers inserting and deleting rows and columns, and choosing one changes the table's Markdown
- **TEST** `packages/ui/test/context-menu.browser.test.tsx` › "in a table it inserts and deletes rows and columns"

### Requirement: Find and replace over the visible text

Find MUST match the text the reader sees, and replace MUST write the replacement as typed text.

#### Scenario: Find across formatting

- **WHEN** the document is `**bo**ld and [bold](https://bold.example)` and `bold` is found
- **THEN** there are two matches, the first spanning `**bo**ld` and the second the link's text, not its address
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "finds the text the reader sees, across formatting and not in addresses"

#### Scenario: Replace keeps the replacement literal

- **WHEN** `cat` is found and replaced with `*dog*`, then the case-sensitive `cat` is replaced everywhere with `bird`
- **THEN** the reader sees `*dog* and bird and Cat`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "replaces as typed text, keeping it literal, and replaces all"

#### Scenario: The find bar

- **WHEN** Mod-F is pressed in the Simple Editor and `fish` is typed, then Enter
- **THEN** the bar reads "1 of 2", then "2 of 2", the matches are highlighted, and Escape removes them
- **TEST** `packages/ui/test/docs-chrome.browser.test.tsx` › "Mod-F opens the find bar, which counts matches and steps through them"

### Requirement: Automatic substitutions

In document mode, Autocorrect MUST turn straight quotes, double hyphens, three dots and (c) into
their typographic forms, never in code, and undo straight after MUST restore what was typed.

#### Scenario: Not in code, not in Live mode

- **WHEN** `...` is typed in inline code, and `(c)` in Live mode
- **THEN** neither is substituted
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "substitutes nothing in code, and only in document mode by default"

#### Scenario: Quotes and dashes

- **WHEN** `"Hi" -- it's...` is typed
- **THEN** the text is `“Hi” – it’s…`, and one undo restores the last `...`
- **TEST** `packages/core/test/docs-parity.browser.test.ts` › "curls quotes, makes dashes and ellipses, and one undo brings back what was typed"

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
