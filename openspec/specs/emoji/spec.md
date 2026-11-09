# emoji Specification

## Purpose
How a person finds and inserts an emoji, which is always written to the Markdown as its Unicode character.

## Requirements

### Requirement: Typing a colon offers matching emoji

After a space or at the start of a line, outside code and Source mode, `:` and two or more characters MUST list matching emoji, and choosing one MUST replace the typed text with the emoji character.

#### Scenario: Choosing a match

- **WHEN** `:smi` is typed after `Hi ` in an editor with the `Emoji` extension, and Enter is pressed once the list shows
- **THEN** the Markdown is `Hi ` followed by the first match's character, and the list is closed
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "choosing a match"

#### Scenario: One character opens nothing

- **WHEN** `:s` is typed
- **THEN** no emoji list is shown
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "one character opens nothing"

#### Scenario: A time does not open it

- **WHEN** `12:30` is typed
- **THEN** no emoji list is shown and the Markdown is `12:30`
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "a time does not open it"

#### Scenario: An emoticon does not open it

- **WHEN** `:)` is typed
- **THEN** no emoji list is shown
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "an emoticon does not open it"

#### Scenario: Escape keeps the text

- **WHEN** `:smi` is typed and Escape is pressed
- **THEN** the Markdown is `:smi` and no list is shown
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "escape keeps the text"

#### Scenario: Inside code

- **WHEN** the cursor is inside a fenced code block and `:smi` is typed
- **THEN** no emoji list is shown and the code holds `:smi`
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "inside code"

#### Scenario: Source mode

- **WHEN** `:smi` is typed in source mode
- **THEN** no emoji list is shown
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "source mode"

### Requirement: A complete shortcode becomes the emoji

Typing the closing colon of an exact shortcode MUST replace it with the emoji character, as one undo step with the typing it completes.

#### Scenario: Typing a whole shortcode

- **WHEN** `:smile:` is typed
- **THEN** the Markdown is the character for `smile`
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "typing a whole shortcode"

#### Scenario: An unknown shortcode stays

- **WHEN** `:notanemoji:` is typed
- **THEN** the Markdown is `:notanemoji:`
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "an unknown shortcode stays"

### Requirement: A picker finds any emoji

Insert › Emoji MUST open a picker that shows emoji by group, filters as a person types, and inserts the chosen character at the cursor.

#### Scenario: Picking from the grid

- **WHEN** the picker is open with the cursor at the end of `a`, and the first emoji is clicked
- **THEN** the Markdown is `a` followed by that character, and the picker is closed
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "picking from the grid"

#### Scenario: Searching the picker

- **WHEN** `rocket` is typed in the picker's search field
- **THEN** 🚀 is shown and 😄 is not
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "searching the picker"

#### Scenario: The slash item

- **WHEN** `/emoji` is typed on an empty line and Enter is pressed
- **THEN** the `/emoji` text is gone and the emoji list trigger `:` is at the cursor
- **TEST** `packages/ui/test/emoji.browser.test.tsx` › "the slash item"

### Requirement: Search matches names and keywords

`searchEmoji` MUST match an emoji's name, shortcode and keywords, ranking shortcodes that start with the query first.

#### Scenario: A keyword finds its emoji

- **WHEN** `searchEmoji('happy')` runs
- **THEN** the results include 😄
- **TEST** `packages/emoji/test/search.unit.test.ts` › "a keyword finds its emoji"

#### Scenario: A prefix ranks first

- **WHEN** `searchEmoji('rock')` runs
- **THEN** the first result's shortcode starts with `rock`
- **TEST** `packages/emoji/test/search.unit.test.ts` › "a prefix ranks first"

#### Scenario: No match

- **WHEN** `searchEmoji('zzzzqq')` runs
- **THEN** the results are empty
- **TEST** `packages/emoji/test/search.unit.test.ts` › "no match"
