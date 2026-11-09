# link-previews Specification

## Purpose
How the link card shows a page preview from a fetcher the host supplies, without storing anything in the Markdown.

## Requirements

### Requirement: The link card shows a preview from the host

With `linkPreview` given, the card for an external link MUST show its title, description and image once they arrive, MUST ask for a URL once per session, and MUST NOT change the Markdown.

#### Scenario: A preview shows in the link card

- **WHEN** `linkPreview` resolves `{ title: 'T', description: 'D', image: 'i.png' }` and the cursor is in `[a](https://a.dev)`
- **THEN** the card shows `T`, `D` and an image, and the Markdown is unchanged
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a preview shows in the link card"

#### Scenario: A URL is fetched once

- **WHEN** the cursor leaves that link and returns to it
- **THEN** `linkPreview` was called once
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a URL is fetched once"

#### Scenario: A failed fetch leaves the plain card

- **WHEN** `linkPreview` rejects
- **THEN** the card shows the address, with no preview
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a failed fetch leaves the plain card"

#### Scenario: A null result leaves the plain card

- **WHEN** `linkPreview` resolves `null`
- **THEN** the card shows the address, with no preview
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a null result leaves the plain card"

#### Scenario: A heading link is not fetched

- **WHEN** the cursor is in `[a](#b)`
- **THEN** `linkPreview` was not called
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a heading link is not fetched"

#### Scenario: A late answer for another link is ignored

- **WHEN** the first link's answer arrives after the cursor has moved to a second link
- **THEN** the card shows the second link's preview only
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "a late answer for another link is ignored"

#### Scenario: Without a fetcher the card is plain

- **WHEN** `SimpleEditor` has no `linkPreview` and the cursor is in a link
- **THEN** the card shows the address, with no preview
- **TEST** `packages/ui/test/link-preview.browser.test.tsx` › "without a fetcher the card is plain"
