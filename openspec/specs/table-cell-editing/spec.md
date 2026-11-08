# table-cell-editing Specification

## Purpose
How a GFM table cell looks and behaves while it is being edited: formatted as the surrounding text is in the same mode, with the caret, selection and formatting commands acting on that cell, while the table's pipe text stays the document.

## Requirements

### Requirement: A cell in use follows its editor mode

A cell being edited MUST draw its inline Markdown by the rules of the editor's mode. In Document mode it MUST NOT show syntax anywhere. In Live mode it MUST show syntax only as Live shows it around the cursor.

#### Scenario: Document mode hides the syntax

- **WHEN** the document is `| a |\n| - |\n| **bold** x |` in document mode and the body cell is clicked on `x`
- **THEN** the cell's text reads `bold x`, `bold` is drawn bold, and `getMarkdown()` is unchanged
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "document mode: a cell in use shows no syntax"

#### Scenario: Live mode shows syntax only at the cursor

- **WHEN** the same document is in live mode with the caret in `x`, and then the caret moves into `bold`
- **THEN** the cell reads `bold x` first, and shows `**bold** x` once the caret is in `bold`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "live mode: a cell in use shows syntax at the cursor only"

#### Scenario: Block syntax stays literal

- **WHEN** a body cell holds `# not a heading` or `- not a list` in document mode and is clicked
- **THEN** the cell shows that text as written, in the cell's normal size, with no list or heading drawn
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a cell's text is inline only"

### Requirement: A cell keeps its look when clicked

Starting to edit a cell MUST NOT change its font, its size or the position of its text.

#### Scenario: Clicking a formatted cell

- **WHEN** a body cell holding `**bold** and *em*` in document mode is measured, then clicked, then measured again
- **THEN** its width, height and text left edge are unchanged, and its font family equals an unfocused cell's
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "clicking a cell changes neither its font nor its box"

### Requirement: The pointer places the caret in a cell

A press on a cell MUST put the caret at the pressed character. Dragging MUST select, and a double press MUST select the word, with no intervening step.

#### Scenario: Clicking in the middle of a word

- **WHEN** a body cell holding `window` is pressed over the `d`, and `X` is typed
- **THEN** the Markdown cell holds `winXdow` or `windXow`, whichever side of `d` was nearer
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a click puts the caret where it landed"

#### Scenario: Dragging and double-clicking

- **WHEN** a cell holding `one two` is double-pressed on `two`, and in another test dragged from before `one` to after `one`
- **THEN** the cell's selection is `two`, and in the other test `one`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "dragging selects, and a double press selects the word"

### Requirement: Editing a cell writes the table's Markdown

Each edit MUST rewrite the table's pipe text in one transaction, with `|` in a cell escaped, a line break becoming a space, and the configured formatting kept. Loading and saving without an edit MUST leave the document byte for byte.

#### Scenario: Typing in a cell

- **WHEN** the document is `| a | b |\n| - | - |\n| 1 | **2** |`, the caret is after `2` in document mode, and `2` is typed
- **THEN** the Markdown is `| a   | b      |\n| --- | ------ |\n| 1   | **22** |` and the cell element is the same element as before
- **TEST** `packages/core/test/preview.browser.test.ts` › "typing in a cell rewrites the pipe table, and the cell shows no syntax"

#### Scenario: A space between words

- **WHEN** a cell holds `x` in document mode with the caret at its end, and ` y z` is typed
- **THEN** the cell's Markdown is `x y z`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a space between words survives"

#### Scenario: A pipe and a pasted line break

- **WHEN** `a|b` is typed in a cell and `c\nd` is pasted after it
- **THEN** the cell's Markdown is `a\|bc d`, the table keeps its shape, and the cell shows `a|bc d`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a pipe is escaped and a line break becomes a space"

#### Scenario: Opening and leaving changes nothing

- **WHEN** any table is loaded, unaligned, and each cell is entered and left without typing
- **THEN** `getMarkdown()` equals the loaded text byte for byte
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "entering and leaving cells writes nothing"

#### Scenario: Undo while editing

- **WHEN** `x` is typed in a cell and Mod-z is pressed with the caret still in it
- **THEN** the Markdown is restored, the cell shows the restored text, and the caret is still in the cell
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "undo restores the cell and keeps the caret in it"

### Requirement: Inline formatting acts on the cell in use

While a cell is in use, mark commands, their shortcuts, link commands and `isActive` for marks MUST act on the cell's selection and MUST NOT change anything outside the table.

#### Scenario: Mod-B on a selection in a cell

- **WHEN** `word` is selected in a body cell of a document with the paragraph `other` above the table, and Mod-b is pressed
- **THEN** the cell's Markdown is `**word**`, `other` is unchanged, the cell shows `word` in bold, and `isActive('bold')` is true
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "Mod-B formats the cell's selection only"

#### Scenario: A toolbar chain keeps the caret in the cell

- **WHEN** `word` is selected in a cell and `editor.chain().focus().toggleItalic().run()` runs
- **THEN** the cell's Markdown is `*word*` and the focus is still in that cell
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a focus chain formats the cell and stays in it"

#### Scenario: A toggle with nothing selected

- **WHEN** the caret is after a space in a cell in document mode, Mod-b is pressed and `hi` is typed
- **THEN** the cell's Markdown ends in `**hi**`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a toggle with nothing selected applies to the next typed text"

### Requirement: Block commands refuse in a cell

GFM cells hold inline content only. While a cell is in use, block commands MUST return false, `can()` MUST report false for them, and the document MUST NOT change.

#### Scenario: A heading requested in a cell

- **WHEN** the caret is in a cell and `toggleHeading({ level: 1 })`, `toggleBulletList()` and `setHorizontalRule()` run
- **THEN** each returns false, `can()` reports false for each, and `getMarkdown()` is unchanged
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "block commands refuse in a cell"

#### Scenario: Table commands still work

- **WHEN** the caret is in a cell and `addRowAfter` runs for that cell, and `isActive('table')` is read before it
- **THEN** `isActive('table')` is true and the table gains a row
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "table commands and isActive('table') work from a cell"

### Requirement: Moving between cells keeps its keys

Tab, Shift-Tab, Enter, ArrowUp, ArrowDown and Escape MUST move as they did before this change, and the cell left MUST be drawn at rest with its new text.

#### Scenario: Tab to the next cell

- **WHEN** the caret is in the first cell of a table with two columns, `x` is typed and Tab is pressed
- **THEN** the next typed character goes in the second cell, and the first cell shows `x` at rest
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "Tab moves to the next cell and leaves the last one drawn"

#### Scenario: Enter on the last row

- **WHEN** the caret is in the last row and Enter is pressed
- **THEN** the table gains a row and the caret is in the same column of it
- **TEST** `packages/core/test/preview.browser.test.ts` › "Enter in the last row adds a row and focuses it"

#### Scenario: Escape leaves the table

- **WHEN** Escape is pressed in a cell of a table followed by a paragraph
- **THEN** the caret is in the main document after the table and typing goes there
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "Escape leaves the table"

### Requirement: Only one cell is edited at a time, and only when it can be

A table MUST have at most one cell in use across the editor. Focus moving to a menu or dialog MUST NOT end it. Focus reaching the main text or another cell, a mode change, and the table leaving the page MUST end it without changing the Markdown.

#### Scenario: A read-only editor

- **WHEN** the editor has `editable: false` and a cell is clicked and `x` is typed
- **THEN** `getMarkdown()` is unchanged and no cell is in use
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a read-only editor edits no cell"

#### Scenario: Focus moves to a dialog and back

- **WHEN** a word is selected in a cell, focus moves to a text input outside the editor, and `setLink({ href: 'https://a.dev' })` runs
- **THEN** the cell's Markdown is `[word](https://a.dev)`
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "a link dialog's focus keeps the cell in use"

#### Scenario: Moving to another cell or the main text

- **WHEN** a cell is in use and another cell is clicked, and then a paragraph is clicked
- **THEN** exactly one cell is in use after the first click, and none after the second
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "one cell is in use at a time"

#### Scenario: Switching mode while editing

- **WHEN** a cell is in use in document mode and the mode is set to source, then live
- **THEN** no cell is in use and `getMarkdown()` is unchanged
- **TEST** `packages/core/test/table-cell-editing.browser.test.ts` › "changing mode ends the edit and changes no text"
