# tags Specification

## Purpose
How `#tag` is recognised and drawn, and how a host learns of a click.

## Requirements

### Requirement: A tag is recognised by its left edge

With `Tag` installed, `#` at the start of a line or after whitespace or `(`, followed by letters, digits, `_`, `-` or `/` with at least one non-digit, MUST draw as a tag. Loading and saving MUST NOT change the Markdown.

#### Scenario: A word after a space draws as a tag

- **WHEN** `See #tag-one now` opens in document mode
- **THEN** a `.folio-tag` reads `#tag-one`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a word after a space draws as a tag"

#### Scenario: A nested tag draws whole

- **WHEN** `#a/b` opens in document mode
- **THEN** a `.folio-tag` reads `#a/b`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a nested tag draws whole"

#### Scenario: A number stays text

- **WHEN** `Issue #123` opens in document mode
- **THEN** there is no `.folio-tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a number stays text"

#### Scenario: A hash after a letter stays text

- **WHEN** `C# and x#y` opens in document mode
- **THEN** there is no `.folio-tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a hash after a letter stays text"

#### Scenario: A heading stays a heading

- **WHEN** `# Title` opens in document mode
- **THEN** there is a heading and no `.folio-tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a heading stays a heading"

#### Scenario: An escaped hash stays text

- **WHEN** `\\#tag` opens in document mode
- **THEN** there is no `.folio-tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "an escaped hash stays text"

#### Scenario: Inside code a tag is text

- **WHEN** `` `#tag` `` opens in document mode
- **THEN** there is no `.folio-tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "inside code a tag is text"

### Requirement: Typing a tag

In document mode, a tag typed at the start of a line MUST be written as a tag, and `# ` MUST still start a heading.

#### Scenario: A tag typed at the start of a line is a tag

- **WHEN** `#tag` is typed on an empty document with `TitleFirst` installed, in document mode
- **THEN** the Markdown is `#tag`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a tag typed at the start of a line is a tag"

#### Scenario: A hash and a space still start a heading

- **WHEN** `# x` is typed at the start of a line in document mode
- **THEN** the Markdown is `# x`
- **TEST** `packages/core/test/tag.browser.test.ts` › "a hash and a space still start a heading"

### Requirement: A host learns of a click

A click on a tag MUST emit `tag` with its name, without the `#`.

#### Scenario: Clicking a tag emits its name

- **WHEN** the tag in `#a/b` is clicked
- **THEN** `tag` fires with `a/b`
- **TEST** `packages/core/test/tag.browser.test.ts` › "clicking a tag emits its name"
