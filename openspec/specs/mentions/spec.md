# mentions Specification

## Purpose
How `[[Name]]` is drawn as a chip, how the `@` list writes one, and how a host learns of a click.

## Requirements

### Requirement: A mention draws as a chip

With `Mention` installed, `[[Name]]` MUST draw as a chip reading `@Name`, and `[[target|label]]` as `@label`. Loading and saving MUST NOT change the Markdown.

#### Scenario: A name draws as a chip

- **WHEN** `See [[Ada Lovelace]]` opens in document mode
- **THEN** a `.folio-mention` reads `@Ada Lovelace` and no bracket is visible
- **TEST** `packages/core/test/mention.browser.test.ts` › "a name draws as a chip"

#### Scenario: A label draws in place of its target

- **WHEN** `[[ada|Ada L.]]` opens in document mode
- **THEN** a `.folio-mention` reads `@Ada L.`
- **TEST** `packages/core/test/mention.browser.test.ts` › "a label draws in place of its target"

#### Scenario: Single brackets stay a link

- **WHEN** `[a](b) [c]` opens in document mode
- **THEN** there is no `.folio-mention`
- **TEST** `packages/core/test/mention.browser.test.ts` › "single brackets stay a link"

#### Scenario: Live mode reveals the syntax

- **WHEN** `[[Ada]]` is in live mode and the cursor is inside it
- **THEN** `[[Ada]]` is visible
- **TEST** `packages/core/test/mention.browser.test.ts` › "live mode reveals the syntax"

#### Scenario: Backspace removes a chip whole

- **WHEN** the cursor is just after `[[Ada]]` in `A [[Ada]]` in document mode and Backspace is pressed
- **THEN** the Markdown is `A `
- **TEST** `packages/core/test/mention.browser.test.ts` › "backspace removes a chip whole"

#### Scenario: Inside code a mention is text

- **WHEN** `` `[[Ada]]` `` opens in document mode
- **THEN** there is no `.folio-mention`
- **TEST** `packages/core/test/mention.browser.test.ts` › "inside code a mention is text"

### Requirement: A host learns of a click

A click on a chip MUST emit `mention` with the name, and MUST NOT change the Markdown.

#### Scenario: Clicking a chip emits the name

- **WHEN** the chip of `[[Ada|A]]` is clicked
- **THEN** `mention` fires with name `Ada` and the Markdown is unchanged
- **TEST** `packages/core/test/mention.browser.test.ts` › "clicking a chip emits the name"

### Requirement: The at sign lists people

With `items` given, `@` after a space or at the start of a line MUST list matches, and choosing one MUST write `[[Name]]`. Without `items`, `@` MUST be plain text.

#### Scenario: Choosing a person writes the mention

- **WHEN** `mentions` holds `Ada Lovelace`, `@Ad` is typed after `Hi `, and Enter is pressed
- **THEN** the Markdown is `Hi [[Ada Lovelace]]`
- **TEST** `packages/ui/test/mention-menu.browser.test.tsx` › "choosing a person writes the mention"

#### Scenario: An email address opens nothing

- **WHEN** `a@b` is typed
- **THEN** no list is shown
- **TEST** `packages/ui/test/mention-menu.browser.test.tsx` › "an email address opens nothing"

#### Scenario: Without a host list nothing opens

- **WHEN** `SimpleEditor` has no `mentions`, and `@Ad` is typed
- **THEN** no list is shown and the Markdown is `@Ad`
- **TEST** `packages/ui/test/mention-menu.browser.test.tsx` › "without a host list nothing opens"
