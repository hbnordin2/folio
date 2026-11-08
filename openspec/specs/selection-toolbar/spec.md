# selection-toolbar Specification

## Purpose
Formatting selected text where it is selected: the toolbar that appears at a selection, when it appears, and how a mark is written when the selection covers more than one line, so the Markdown stays valid.

## Requirements

### Requirement: Selected text shows the toolbar

A non-empty selection in a focused, editable editor in Document or Live mode MUST show the selection toolbar above it, with one control for each installed mark and for Link.

#### Scenario: Selecting a word

- **WHEN** `hello world` is in document mode and `world` is selected
- **THEN** a toolbar named `Text formatting` is visible above `world`, with Bold, Italic, Strikethrough, Code, Highlight and Link
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "selecting a word shows the toolbar above it"

#### Scenario: Collapsing the selection

- **WHEN** the toolbar shows and the cursor is collapsed, or the selected text is typed over
- **THEN** the toolbar is hidden
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "a collapsed selection hides the toolbar"

#### Scenario: Where it does not show

- **WHEN** text is selected in source mode, in a read-only editor, and wholly inside a fenced code block
- **THEN** the toolbar is hidden each time
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "no toolbar in source mode, read-only or code"

#### Scenario: Only installed marks

- **WHEN** the editor has no `highlight` extension and text is selected
- **THEN** the toolbar has no Highlight control
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "only installed marks are offered"

### Requirement: The toolbar's controls format the selection

A mark control MUST toggle the mark on the selection, keep the selection and the toolbar, and show as pressed while the mark is on.

#### Scenario: Bold from the toolbar

- **WHEN** `world` is selected in `hello world` and Bold is pressed
- **THEN** the Markdown is `hello **world**`, `world` is still selected, Bold shows as pressed, and the editor keeps focus
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "Bold formats the selection and keeps it"

#### Scenario: Adding a link

- **WHEN** `world` is selected, Link is pressed, `https://a.dev` is entered and Enter is pressed
- **THEN** the Markdown is `hello [world](https://a.dev)`, and the toolbar's buttons were replaced by the address field until then
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "Link swaps in an address field"

### Requirement: A bubble menu waits for the pointer

A `BubbleMenu` MUST stay hidden from the press that starts a selection until its release, and MUST then be evaluated without any further change to the editor.

#### Scenario: Dragging out a selection

- **WHEN** `hello world` is pressed before `hello`, dragged past `world`, and released
- **THEN** the menu is hidden during the drag and visible after the release
- **TEST** `packages/core/test/bubble-menu.browser.test.ts` › "a bubble menu shows on release, not while dragging"

#### Scenario: A selection made without the pointer

- **WHEN** a selection is made by command or by Shift and an arrow key
- **THEN** the menu shows at once
- **TEST** `packages/core/test/bubble-menu.browser.test.ts` › "a selection made without the pointer shows at once"

### Requirement: A bubble menu follows the cell in use

While a table cell is being edited, a `BubbleMenu` MUST use that cell's selection and position, and MUST update when that selection changes.

#### Scenario: Selecting text in a cell

- **WHEN** the cell holding `word` is in use and `word` is selected in it
- **THEN** the menu shows beside the cell's text, and hides when that selection collapses
- **TEST** `packages/core/test/bubble-menu.browser.test.ts` › "a bubble menu follows the selection in a table cell"

#### Scenario: A link in a cell from the toolbar

- **WHEN** `word` is selected in a cell in use, and Link is used to set `https://a.dev`
- **THEN** the cell's Markdown is `[word](https://a.dev)`
- **TEST** `packages/ui/test/selection-toolbar.browser.test.tsx` › "Link works on a selection in a table cell"

### Requirement: A mark across lines is written on each line

A mark toggled over a selection covering more than one line MUST be written once around each line's selected text, MUST leave out block markers, and MUST NOT touch blank lines, tables, rules or literal blocks. It MUST be one undo step.

#### Scenario: Two paragraphs

- **WHEN** all of `one\n\ntwo` is selected and bold is toggled, and toggled again
- **THEN** the Markdown is `**one**\n\n**two**`, and then `one\n\ntwo`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "two paragraphs are marked one by one, and unmarked"

#### Scenario: Part of each line

- **WHEN** the selection runs from `ne` in `one` to `tw` in `two` of `one\n\ntwo`
- **THEN** the Markdown is `o**ne**\n\n**tw**o`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "only the selected part of each line is marked"

#### Scenario: Block markers stay outside

- **WHEN** all of `# a\n\n- b\n- c\n\n> d` is selected and italic is toggled
- **THEN** the Markdown is `# *a*\n\n- *b*\n- *c*\n\n> *d*`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "block markers stay outside the mark"

#### Scenario: One line marked and one not

- **WHEN** all of `**one**\n\ntwo` is selected and bold is toggled
- **THEN** the Markdown is `**one**\n\n**two**`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "a line already marked is left alone when others are not"

#### Scenario: Blocks a mark cannot enter

- **WHEN** a selection covers `one`, a fenced code block, a table, a `---` rule and `two`, and bold is toggled
- **THEN** only `one` and `two` are wrapped, and the code, table and rule are byte for byte the same
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "code, tables and rules are left alone"

#### Scenario: A callout's heading

- **WHEN** all of `> [!note] Title\n> body` is selected and bold is toggled
- **THEN** the Markdown is `> [!note] **Title**\n> **body**`, and it is still a callout
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "a callout's type stays outside the mark"

#### Scenario: Inline code over two lines

- **WHEN** all of `one\n\ntwo` is selected and code is toggled
- **THEN** the Markdown is `` `one`\n\n`two` ``
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "inline code is written on each line"

#### Scenario: One undo

- **WHEN** bold is toggled over `one\n\ntwo` and undo runs once
- **THEN** the Markdown is `one\n\ntwo`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "one undo removes every line's mark"

### Requirement: A mark never overlaps another

A mark toggled over a selection that cuts through a different mark MUST grow to take that mark in whole, since Markdown marks can only nest, and MUST show no delimiters to the reader.

#### Scenario: Cutting through bold

- **WHEN** `has **no document model** besides` is selected from its start to the middle of `document`, and italic is toggled
- **THEN** the Markdown is `*has **no document model*** besides` and the reader sees `has no document model besides`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "a selection that cuts through another mark takes it in"

#### Scenario: Cutting from the other side

- **WHEN** `has **no document** model` is selected from `document` to its end, and strikethrough is toggled
- **THEN** the Markdown is `has ~~**no document** model~~`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "a selection cutting the other side takes it in too"

#### Scenario: Wholly inside another mark

- **WHEN** `document` in `has **no document model** besides` is selected and italic is toggled
- **THEN** the Markdown is `has **no *document* model** besides`
- **TEST** `packages/core/test/marks-across-lines.browser.test.ts` › "a selection wholly inside another mark nests in it"
