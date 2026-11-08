## ADDED Requirements

### Requirement: Document mode never shows syntax

In `mode: 'document'` the editor MUST draw every piece of syntax as Live mode draws it away from
the cursor, wherever the selection is, and MUST keep the document byte for byte.

#### Scenario: The cursor in bold text

- **WHEN** the cursor is inside `**bold**` in document mode
- **THEN** the text shows as bold and no `*` is visible

#### Scenario: Switching modes changes no text

- **WHEN** any document is loaded and the mode is switched between document, live and source
- **THEN** `getMarkdown()` returns it unchanged

### Requirement: Syntax is one unit for the cursor

In document mode, hidden syntax MUST be skipped whole by cursor movement, Backspace, Delete and
selection, and the cursor MUST never rest inside it.

#### Scenario: Arrowing past a link's address

- **WHEN** the cursor is after the text of `[docs](https://a.dev) next` and the right arrow is pressed once
- **THEN** the cursor is after `)`, before ` next`

#### Scenario: Backspace after bold

- **WHEN** the cursor is at the end of `**bold**` and Backspace is pressed
- **THEN** the document is `**bol**`

### Requirement: Typed text follows the formatting before it

Typed text MUST take the formatting of the character before the cursor, and a mark toggled with an
empty selection MUST apply to the text typed next without writing empty delimiters.

#### Scenario: Continuing bold

- **WHEN** the cursor is at the end of `**bold**` and `er` is typed
- **THEN** the document is `**bolder**`

#### Scenario: A pending toggle

- **WHEN** Mod-b is pressed with an empty selection in `Hi ` and `there` is typed
- **THEN** the document is `Hi **there**`, and pressing Mod-b alone, then moving away, writes nothing

### Requirement: Typed text is literal

With `markdownShortcuts: 'none'`, any sequence of typed characters MUST give a document whose reader
text is exactly what was typed. With the default `'blocks'`, list, quote and heading markers at the
start of a line MUST still format.

#### Scenario: Asterisks stay asterisks

- **WHEN** `2 * 3 * 4` is typed in document mode
- **THEN** it shows as `2 * 3 * 4` and is not italic

#### Scenario: A list shortcut

- **WHEN** `- ` is typed at the start of an empty line in document mode
- **THEN** the line is a bullet list item and no `-` is visible

### Requirement: Docs keys

In document mode, Enter in a paragraph MUST start a new paragraph, Shift+Enter MUST break the line,
and Backspace at the start of a block MUST first remove its marker and then join it to the block
before.

#### Scenario: Enter starts a paragraph

- **WHEN** the cursor is at the end of `One` and Enter then `Two` are typed
- **THEN** the document is `One\n\nTwo`

#### Scenario: Backspace unwinds a heading

- **WHEN** the cursor is at the start of the text in `Text\n\n## Title` and Backspace is pressed twice
- **THEN** the document is `Text\n\nTitle` after the first press and `TextTitle` after the second

### Requirement: The clipboard carries rendered text

Copy in document mode MUST put the rendered HTML and the reader text on the clipboard, and a copy
pasted into a Folio editor MUST keep its Markdown.

#### Scenario: Copy and paste between Folio editors

- **WHEN** `a **b** c` is selected and copied in document mode, and pasted into another Folio editor
- **THEN** the plain-text flavour is `a b c` and the second editor receives `a **b** c`
