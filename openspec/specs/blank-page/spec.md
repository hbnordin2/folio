# blank-page Specification

## Purpose
What an empty document offers a person in the template, and exactly which Markdown typing on it or choosing a starter writes.

## Requirements

### Requirement: An empty document invites a start and writes nothing

While the Markdown of an editable template in document mode is the empty string, the page MUST show a title prompt, one hint and the starters. Showing them MUST NOT change the Markdown or report a change.

#### Scenario: A new document

- **WHEN** `SimpleEditor` renders with content `` and no `mode`
- **THEN** the reader sees "Untitled", "Type / to add a block", and the buttons Meeting notes, Project brief and To-do list within the viewport; the Markdown is empty and `onChange` was not called
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "a new document shows the title, hint and starters and writes nothing"

#### Scenario: A document with anything in it

- **WHEN** `SimpleEditor` renders with content `a`, and again with a single space as content
- **THEN** neither shows "Type / to add a block" or a starter button
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "a document with anything in it is not blank"

#### Scenario: Typing ends it, emptying brings it back

- **WHEN** `/` is typed on the blank page and then deleted with Backspace
- **THEN** the starter buttons are gone while the Markdown is `/`, and are shown again when it is empty
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "typing ends the blank page and emptying brings it back"

#### Scenario: Other modes and read-only

- **WHEN** `SimpleEditor` renders empty with `mode="live"`, and the blank page is rendered for an empty document-mode editor after `setEditable(false)`
- **THEN** neither shows the hint or a starter button
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "no blank page in other modes or read-only"

### Requirement: A starter is plain Markdown, chosen in one undoable step

Choosing a starter MUST replace the empty document with that starter's Markdown as one undo step, and put the cursor at the end of its first line. Every default starter MUST be Markdown in the fixed dialect that saves byte for byte.

#### Scenario: Choosing a starter

- **WHEN** the To-do list button is clicked on the blank page
- **THEN** the Markdown is the To-do list starter, `onChange` received it, the buttons are gone, and typing `x` makes the first line `# To-do listx`
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "choosing a starter writes its Markdown and puts the cursor on its title"

#### Scenario: Undoing a starter

- **WHEN** the Meeting notes button is clicked and then Mod-z is pressed
- **THEN** the Markdown is empty and the buttons are shown again
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "undo after a starter returns to the blank page"

#### Scenario: Every default starter

- **WHEN** each default starter's Markdown is loaded into a document-mode editor
- **THEN** `getMarkdown()` returns it unchanged, it has exactly one level-1 heading, on its first line, and it holds no `<` and no line ending in a space
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "every default starter is plain Markdown"

#### Scenario: A host's starters

- **WHEN** `SimpleEditor` renders empty with `starters={[{ title: 'Essay', markdown: '# Essay' }]}`, and again with `starters={[]}`
- **THEN** the first shows only an Essay button, which writes `# Essay`; the second shows no buttons and still shows the hint
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "a host chooses the starters"

### Requirement: A letter typed on an empty document starts a title

In a document-mode editor with `TitleFirst` installed and block shortcuts on, a letter typed when the Markdown is empty MUST write `# ` before itself. Any other first character MUST be handled as it is without the extension.

#### Scenario: Typing a title

- **WHEN** `Hello` is typed into an empty editor, one character at a time
- **THEN** the Markdown is `# Hello` and the reader's text is `Hello`
- **TEST** `packages/core/test/title-first.browser.test.ts` › "a letter on an empty document starts a title"

#### Scenario: Other first characters

- **WHEN** `- a`, `1. a`, `> a`, `# a`, `/` and `2024` are each typed into an empty editor
- **THEN** the Markdown is exactly what was typed
- **TEST** `packages/core/test/title-first.browser.test.ts` › "other first characters stay as they are"

#### Scenario: Only the empty document

- **WHEN** `b` is typed at the end of the document `a`, and at the start of a document holding one blank line
- **THEN** no `#` is written
- **TEST** `packages/core/test/title-first.browser.test.ts` › "only the empty document starts a title"

#### Scenario: Ways out

- **WHEN** `H` is typed into an empty editor and undo runs; and, separately, Backspace is pressed at offset 2 of `# Hello`
- **THEN** the Markdown is empty after the undo, and `Hello` after the Backspace
- **TEST** `packages/core/test/title-first.browser.test.ts` › "undo and Backspace leave a title"

#### Scenario: Where the rule is off

- **WHEN** `Hello` is typed into an empty editor in document mode with `markdownShortcuts: 'none'`, in live mode, and in document mode without `TitleFirst`
- **THEN** the Markdown is `Hello` each time
- **TEST** `packages/core/test/title-first.browser.test.ts` › "the rule is off where typing stays literal"

#### Scenario: The title prompt follows the rule

- **WHEN** `SimpleEditor` renders empty with the rule off through the Tools preference that stops detecting lists
- **THEN** the reader does not see "Untitled", and still sees the hint and starter buttons
- **TEST** `packages/ui/test/blank-page.browser.test.tsx` › "no title prompt where typing stays literal"
