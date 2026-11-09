# invisible-characters Specification

## Purpose
How spaces, tabs and paragraph ends are shown on request, without changing the Markdown or moving text.

## Requirements

### Requirement: Invisible characters can be shown

`showInvisibleCharacters` MUST mark spaces and tabs and show `¶` at the end of each line with text. Showing them MUST NOT change the Markdown or move text. They MUST start hidden.

#### Scenario: Invisible characters start hidden

- **WHEN** `a b` opens with `InvisibleCharacters`
- **THEN** there is no `.cm-highlightSpace` and no `.folio-invisible-break`
- **TEST** `packages/core/test/invisible-characters.browser.test.ts` › "invisible characters start hidden"

#### Scenario: Spaces and paragraph ends are marked when shown

- **WHEN** `showInvisibleCharacters` runs on `a b`
- **THEN** a `.cm-highlightSpace` and one `.folio-invisible-break` are drawn, and the Markdown is `a b`
- **TEST** `packages/core/test/invisible-characters.browser.test.ts` › "spaces and paragraph ends are marked when shown"

#### Scenario: Blank lines get no paragraph mark

- **WHEN** `showInvisibleCharacters` runs on `a\n\nb`
- **THEN** two `.folio-invisible-break` are drawn
- **TEST** `packages/core/test/invisible-characters.browser.test.ts` › "blank lines get no paragraph mark"

#### Scenario: Showing them moves no text

- **WHEN** `showInvisibleCharacters` runs on `hello world`
- **THEN** the position of `world` on the page is the same as before, to within half a pixel
- **TEST** `packages/core/test/invisible-characters.browser.test.ts` › "showing them moves no text"

#### Scenario: Hiding them removes the marks

- **WHEN** `toggleInvisibleCharacters` runs twice on `a b`
- **THEN** there is no `.folio-invisible-break`
- **TEST** `packages/core/test/invisible-characters.browser.test.ts` › "hiding them removes the marks"

### Requirement: The View menu toggles them

View › Show invisible characters MUST toggle them and show its state.

#### Scenario: The View menu toggles the marks

- **WHEN** View › Show invisible characters is chosen on `a b`
- **THEN** a `.folio-invisible-break` is drawn, and the item is checked when View is opened again
- **TEST** `packages/ui/test/invisible-characters.browser.test.tsx` › "the View menu toggles the marks"
