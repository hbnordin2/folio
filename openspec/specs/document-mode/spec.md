# document-mode Specification

## Purpose
Document mode lets people who don't know Markdown edit a Folio document as they would a Google Doc:
syntax is never shown, the cursor treats it as one unit, typed text stays literal, and the keys
and clipboard behave as in Docs, while the Markdown string stays the document.

## Requirements

### Requirement: Document mode never shows syntax

In `mode: 'document'` the editor MUST draw every piece of syntax as Live mode draws it away from
the cursor, wherever the selection is, and MUST keep the document byte for byte.

#### Scenario: The cursor in bold text

- **WHEN** the cursor is inside `**bold**` in document mode
- **THEN** the text shows as bold and no `*` is visible
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "never shows syntax, and switching modes changes no text"

#### Scenario: Switching modes changes no text

- **WHEN** any document is loaded and the mode is switched between document, live and source
- **THEN** `getMarkdown()` returns it unchanged
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "never shows syntax, and switching modes changes no text"

### Requirement: Syntax is one unit for the cursor

In document mode, hidden syntax MUST be skipped whole by cursor movement, Backspace, Delete and
selection, and the cursor MUST never rest inside it.

#### Scenario: Arrowing past a link's address

- **WHEN** the cursor is after the text of `[docs](https://a.dev) next` and the right arrow is pressed once
- **THEN** the cursor is after `)`, before ` next`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "the cursor passes hidden syntax in one step"

#### Scenario: Backspace after bold

- **WHEN** the cursor is at the end of `**bold**` and Backspace is pressed
- **THEN** the document is `**bol**`, and deleting the last letter removes the delimiters too
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Backspace deletes the visible character before the cursor and keeps the formatting"

### Requirement: Typed text follows the formatting before it

Typed text MUST take the formatting of the character before the cursor, and a mark toggled with an
empty selection MUST apply to the text typed next without writing empty delimiters.

#### Scenario: Continuing bold

- **WHEN** the cursor is at the end of `**bold**` and `er` is typed
- **THEN** the document is `**bolder**`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "typed text takes the formatting of the character before it"

#### Scenario: A pending toggle

- **WHEN** Mod-b is pressed with an empty selection in `Hi ` and `there` is typed
- **THEN** the document is `Hi **there**`, and pressing Mod-b alone, then moving away, writes nothing
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "a toggle with nothing selected applies to the next typed text, and writes nothing alone"

### Requirement: Typed text is literal

With `markdownShortcuts: 'none'`, any sequence of typed characters MUST give a document whose reader
text is exactly what was typed. With the default `'blocks'`, list, quote and heading markers at the
start of a line MUST still format.

#### Scenario: Asterisks stay asterisks

- **WHEN** `2 * 3 * 4` is typed in document mode
- **THEN** it shows as `2 * 3 * 4` and is not italic
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "typed asterisks stay asterisks, and a list marker still makes a list"

#### Scenario: Any typed text stays literal

- **WHEN** any sequence of characters, including Markdown punctuation, is typed with `markdownShortcuts: 'none'`
- **THEN** `getText()` is exactly the typed text
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "with no shortcuts, any typed text is exactly what the reader sees"

#### Scenario: Formatting toggles never change the text

- **WHEN** characters are typed with bold and italic toggled at random between them
- **THEN** `getText()` is exactly the typed text
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "formatting toggled while typing never changes the typed text"

#### Scenario: Inline shortcuts when asked for

- **WHEN** `a **b** c` is typed with `markdownShortcuts: 'all'`
- **THEN** `b` is bold and ` c` is not
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "with every shortcut on, typed inline syntax formats"

#### Scenario: A list shortcut

- **WHEN** `- ` is typed at the start of an empty line in document mode
- **THEN** the line is a bullet list item and no `-` is visible, while a `-` alone stays a `-`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "typed asterisks stay asterisks, and a list marker still makes a list"

### Requirement: Docs keys

In document mode, Enter in a paragraph MUST start a new paragraph, Shift+Enter MUST break the line,
and Backspace at the start of a block MUST first remove its marker and then join it to the block
before.

#### Scenario: Enter starts a paragraph

- **WHEN** the cursor is at the end of `One` and Enter then `Two` are typed
- **THEN** the document is `One\n\nTwo`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Enter starts a paragraph, and Backspace unwinds a heading and then joins it"

#### Scenario: Backspace unwinds a heading

- **WHEN** the cursor is at the start of the text in `Text\n\n## Title` and Backspace is pressed twice
- **THEN** the document is `Text\n\nTitle` after the first press and `TextTitle` after the second
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Enter starts a paragraph, and Backspace unwinds a heading and then joins it"

### Requirement: The clipboard carries rendered text

Copy in document mode MUST put the rendered HTML and the reader text on the clipboard, and a copy
pasted into a Folio editor MUST keep its Markdown.

#### Scenario: Copy and paste between Folio editors

- **WHEN** `a **b** c` is selected and copied in document mode, and pasted into another Folio editor
- **THEN** the plain-text flavour is `a b c` and the second editor receives `a **b** c`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "copy carries rendered HTML, reader text and Folio Markdown, and a Folio paste keeps it"

### Requirement: Syntax without a visible form has a control

Document mode MUST give a way to edit what it never shows: a block's Markdown on request, math on
click, and in the UI kit a link card and a code block's language.

#### Scenario: Showing a block's Markdown

- **WHEN** Mod-Alt-/ is pressed in a paragraph with bold text, and the cursor then leaves the block
- **THEN** the paragraph shows its `**` while the cursor is in it, and hides it again after
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Mod-Alt-/ shows the Markdown of the block holding the cursor"

#### Scenario: Editing math

- **WHEN** drawn inline math is clicked in document mode
- **THEN** its TeX shows, to edit as Live mode edits it
- **TEST** `packages/math/test/math.browser.test.ts` › "in document mode, a click on drawn math shows its TeX to edit"

#### Scenario: The template's controls

- **WHEN** the Simple Editor opens, a code block's language field is typed into, and the cursor is put in a link
- **THEN** the mode toggle offers Document, Live and Markdown with Document pressed, the fence's language changes, and a card shows the link's address and removes the link
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "starts in document mode, with three modes to choose from"
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "a code block shows its language as a field"
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "the link card shows the address of the link at the cursor and removes it"

#### Scenario: Keystrokes reach the rules

- **WHEN** real keystrokes are typed at the end of bold text in document mode
- **THEN** the text continues the bold
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "keystrokes reach the document-mode rules"
