# Spec Delta

## MODIFIED Requirements

### Requirement: Docs keys

In document mode, Enter in a paragraph MUST start a new paragraph, Shift+Enter MUST break the line,
and Backspace at the start of a block MUST first remove its marker, then remove an empty paragraph
directly above it, and otherwise join it to the block before.

#### Scenario: Enter starts a paragraph

- **WHEN** the cursor is at the end of `One` and Enter then `Two` are typed
- **THEN** the document is `One\n\nTwo`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Enter starts a paragraph, and Backspace unwinds a heading and then joins it"

#### Scenario: Backspace unwinds a heading

- **WHEN** the cursor is at the start of the text in `Text\n\n## Title` and Backspace is pressed twice
- **THEN** the document is `Text\n\nTitle` after the first press and `TextTitle` after the second
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Enter starts a paragraph, and Backspace unwinds a heading and then joins it"

## ADDED Requirements

### Requirement: The caret is never on a break

In document mode, a break is the first blank line after a line with text, outside a block whose blank lines are content, and an empty paragraph is any other such blank line. The caret MUST NOT rest on a break, except a break that is the document's last line.

#### Scenario: Backspace on an empty paragraph after a break

- **WHEN** the cursor is on line 3 of `A\n\n\nB` and Backspace is pressed
- **THEN** the document is `A\n\nB` and the cursor is at offset 1, after `A`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "backspace on an empty paragraph after a break"

#### Scenario: Backspace on an empty paragraph after another

- **WHEN** the cursor is on line 4 of `A\n\n\n\nB` and Backspace is pressed
- **THEN** the document is `A\n\n\nB` and the cursor is at offset 3, on the empty paragraph above
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "backspace on an empty paragraph after another"

#### Scenario: Backspace on the last empty paragraph

- **WHEN** the cursor is at the end of `A\n\n` and Backspace is pressed
- **THEN** the document is `A` and the cursor is at offset 1
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "backspace on the last empty paragraph"

#### Scenario: Enter then Backspace

- **WHEN** the cursor is at the end of any paragraph of a document of paragraphs, and Enter then Backspace are pressed
- **THEN** the document and the cursor are as they were
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "Enter then Backspace restores the document"

#### Scenario: Any sequence of keys

- **WHEN** any sequence of Enter, Backspace, Delete, Space, a letter and the arrow keys runs on a document of paragraphs
- **THEN** after every key the cursor is not on a break that has a line after it
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "no key leaves the cursor on a break"

### Requirement: An empty paragraph holds the space of a paragraph

In document mode, an empty paragraph that is not the document's last line MUST be drawn with the height of a line of text and a break.

#### Scenario: Typing on an empty paragraph moves nothing below

- **WHEN** the cursor is on line 3 of `A\n\n\nB` and `x` is typed
- **THEN** `B` is at the same height on the page as before
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "typing on an empty paragraph moves nothing below"

#### Scenario: A space moves nothing below

- **WHEN** the cursor is on line 3 of `A\n\n\nB` and Space is typed
- **THEN** the document is `A\n\n \nB` and `B` is at the same height on the page as before
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "a space moves nothing below"

#### Scenario: A document opened with blank lines is unchanged

- **WHEN** an editor opens with `A\n\n\n\nB` and nothing is typed
- **THEN** `getMarkdown()` returns `A\n\n\n\nB`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "a document opened with blank lines is unchanged"

### Requirement: Text and blank lines stay in balance

In document mode, giving an empty paragraph text MUST add one blank line when a block lies below it, and emptying a line MUST remove one blank line when the next line is blank and a block lies below it. Other empty paragraphs MUST stay. Whitespace MUST NOT add a line.

#### Scenario: Typing and deleting a letter

- **WHEN** the cursor is on line 3 of `A\n\n\nB`, `x` is typed and Backspace is pressed
- **THEN** the document is `A\n\nx\n\nB` after `x`, and `A\n\n\nB` with the cursor at offset 3 after Backspace
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "typing and deleting a letter"

#### Scenario: Typing on the first of two empty paragraphs

- **WHEN** the cursor is on line 3 of `P\n\n\n\nQ` and `x` is typed
- **THEN** the document is `P\n\nx\n\n\nQ`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "typing on the first of two empty paragraphs"

#### Scenario: Typing on the last of two empty paragraphs

- **WHEN** the cursor is on line 4 of `P\n\n\n\nQ` and `x` is typed
- **THEN** the document is `P\n\n\nx\n\nQ`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "typing on the last of two empty paragraphs"

#### Scenario: Space then Backspace

- **WHEN** the cursor is on line 3 of `A\n\n\nB`, and Space then Backspace are pressed
- **THEN** the document is `A\n\n\nB`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "space then Backspace"

#### Scenario: Space then a letter

- **WHEN** the cursor is on line 3 of `A\n\n\nB`, and Space then `x` are typed
- **THEN** the document is `A\n\n x\n\nB`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "space then a letter"

#### Scenario: Typing at the end of the document

- **WHEN** the cursor is at the end of `A\n\n` and `x` is typed
- **THEN** the document is `A\n\nx`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "typing at the end of the document"

#### Scenario: Deleting a selected paragraph

- **WHEN** the text `B` of `A\n\nB\n\nC` is selected and Backspace is pressed
- **THEN** the document is `A\n\n\nC` and the cursor is at offset 3
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "deleting a selected paragraph"

#### Scenario: Pasting formatted text on an empty paragraph

- **WHEN** the cursor is on line 3 of `A\n\n\nB` and HTML `<p><b>x</b></p>` is pasted
- **THEN** the document is `A\n\n**x**\n\nB`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "pasting formatted text on an empty paragraph"

### Requirement: Backspace and Delete remove an adjacent empty paragraph

In document mode, Backspace at the start of a block's text and Delete at the end of it MUST remove an adjacent empty paragraph, and MUST NOT join text across one.

#### Scenario: Backspace with an empty paragraph above

- **WHEN** the cursor is at the start of `B` in `A\n\n\nB` and Backspace is pressed
- **THEN** the document is `A\n\nB` and the cursor is at the start of `B`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "backspace with an empty paragraph above"

#### Scenario: Delete with an empty paragraph below

- **WHEN** the cursor is at the end of `A` in `A\n\n\nB` and Delete is pressed
- **THEN** the document is `A\n\nB` and the cursor is at offset 1
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "delete with an empty paragraph below"

#### Scenario: Joining with no empty paragraph

- **WHEN** the cursor is at the start of `B` in `A\n\nB` and Backspace is pressed
- **THEN** the document is `AB`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "joining with no empty paragraph"

### Requirement: Up and Down keep the column across a break

In document mode, Up and Down that cross a break MUST keep the column the cursor started in, as far as the line allows.

#### Scenario: Down across a break

- **WHEN** the cursor is at column 8 of line 1 in `Hello world again\n\nAnother line here` and Down is pressed
- **THEN** the cursor is on line 3 at the same horizontal position, within 8 pixels
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "down across a break"

#### Scenario: Up across a break

- **WHEN** the cursor is at column 8 of line 3 in `Hello world again\n\nAnother line here` and Up is pressed
- **THEN** the cursor is on line 1 at the same horizontal position, within 8 pixels
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "up across a break"

#### Scenario: Down through an empty paragraph

- **WHEN** the cursor is at column 8 of line 1 in `Hello world\n\n\nHello world` and Down is pressed twice
- **THEN** the cursor is on line 3 after the first press, and on line 4 at the same horizontal position, within 8 pixels, after the second
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "down through an empty paragraph"

#### Scenario: Extending the selection

- **WHEN** the cursor is at column 8 of line 1 in `Hello world again\n\nAnother line here` and Shift+Down is pressed
- **THEN** the selection runs from column 8 of line 1 to line 3 at the same horizontal position, within 8 pixels
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "extending the selection"

### Requirement: A blank line in a code block is a line

In document mode, a blank line inside a block whose blank lines are content MUST NOT be a break or an empty paragraph.

#### Scenario: The caret reaches it

- **WHEN** the cursor is at the end of `one` in a fenced block holding `one`, a blank line and `two`, and Down is pressed
- **THEN** the cursor is on the blank line
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "the caret reaches it"

#### Scenario: It is drawn as a line

- **WHEN** a fenced block holds `one`, a blank line and `two`
- **THEN** the blank line has neither the class `folio-gap` nor `folio-empty-paragraph`
- **TEST** `packages/core/test/blank-lines.browser.test.ts` › "it is drawn as a line"
