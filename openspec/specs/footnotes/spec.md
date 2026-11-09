# footnotes Specification

## Purpose
How GFM footnotes are parsed, drawn and numbered, how a person adds one, and when a note is removed.

## Requirements

### Requirement: Footnotes are drawn

A reference with a matching definition MUST draw as a superscript number, and the definition as that number and the note's text. Numbers MUST follow the order of first reference. Loading and saving MUST NOT change the Markdown.

#### Scenario: A reference and its note

- **WHEN** `One[^a]\n\n[^a]: The note` opens in document mode
- **THEN** the reader sees `One` with a superscript `1`, and `1` with `The note`, and no `[^a]`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "a reference and its note"

#### Scenario: Numbers follow the references

- **WHEN** `A[^z] B[^a]\n\n[^a]: first\n\n[^z]: second` opens
- **THEN** the reference `z` shows `1`, the reference `a` shows `2`, and each note shows its reference's number
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "numbers follow the references"

#### Scenario: A reference with no note is text

- **WHEN** `One[^a]` opens in document mode
- **THEN** the reader sees `One[^a]`, and no superscript
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "a reference with no note is text"

#### Scenario: Formatting in a note

- **WHEN** `A[^1]\n\n[^1]: **bold** note` opens in document mode
- **THEN** `bold` is bold and no `*` is visible
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "formatting in a note"

#### Scenario: Live mode reveals it

- **WHEN** `One[^a]\n\n[^a]: note` is in live mode and the cursor is inside the reference
- **THEN** `[^a]` is visible
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "live mode reveals it"

#### Scenario: A long document

- **WHEN** a document of 5000 lines has a reference on its first line and its definition on its last, and it opens in document mode
- **THEN** the reference draws as a superscript
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "a long document"

#### Scenario: Any document round-trips

- **WHEN** any string built from text, `[^`, `]`, `:`, spaces and line breaks is loaded
- **THEN** `getMarkdown()` returns it unchanged and the editor does not throw
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "any document round-trips with footnotes"

### Requirement: A person can add a footnote

`insertFootnote` MUST write a reference at the cursor, with the lowest unused number, and its definition at the end of the document, and MUST put the cursor in the note.

#### Scenario: The first footnote

- **WHEN** the cursor is at the end of `One` and `insertFootnote` runs
- **THEN** the Markdown is `One[^1]\n\n[^1]: ` and the cursor is at its end
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "the first footnote"

#### Scenario: The next number

- **WHEN** the document already has references `1` and `3`, and `insertFootnote` runs
- **THEN** the new label is `2`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "the next number"

#### Scenario: The shortcut adds a footnote

- **WHEN** Mod-Alt-f is pressed at the end of `One`
- **THEN** the Markdown is `One[^1]\n\n[^1]: `
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "the shortcut adds a footnote"

#### Scenario: Not inside code

- **WHEN** the cursor is in a fenced code block
- **THEN** `can().insertFootnote` returns `false`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "not inside code"

### Requirement: Footnotes in Document mode

In document mode a reference MUST be one unit to the cursor. Deleting the last reference to a note MUST remove the note in the same undo step. Backspace at the start of a note and Enter in a note MUST change nothing.

#### Scenario: Deleting the reference

- **WHEN** the cursor is after the reference in `One[^1]\n\n[^1]: note` and Backspace is pressed
- **THEN** the Markdown is `One`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "deleting the reference"

#### Scenario: Undo brings both back

- **WHEN** the reference was deleted as above and undo runs
- **THEN** the Markdown is `One[^1]\n\n[^1]: note`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "undo brings both back"

#### Scenario: Another reference keeps the note

- **WHEN** the cursor is after the first reference in `A[^1] B[^1]\n\n[^1]: note` and Backspace is pressed
- **THEN** the Markdown is `A B[^1]\n\n[^1]: note`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "another reference keeps the note"

#### Scenario: Cutting keeps the note

- **WHEN** the reference in `One[^1]\n\n[^1]: note` is selected and cut
- **THEN** the Markdown is `One\n\n[^1]: note`
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "cutting keeps the note"

#### Scenario: Backspace at the start of a note

- **WHEN** the cursor is at the start of the text in `A[^1]\n\n[^1]: note` and Backspace is pressed
- **THEN** the Markdown is unchanged
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "backspace at the start of a note"

#### Scenario: Enter in a note

- **WHEN** the cursor is at the end of `A[^1]\n\n[^1]: note` and Enter is pressed
- **THEN** the Markdown is unchanged
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "enter in a note"

#### Scenario: Going to the note and back

- **WHEN** the superscript reference is clicked, and then the note's number is clicked
- **THEN** the cursor is in the note after the first click, and just after the reference after the second
- **TEST** `packages/core/test/footnotes.browser.test.ts` › "going to the note and back"
