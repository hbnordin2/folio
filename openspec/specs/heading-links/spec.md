# heading-links Specification

## Purpose
How a heading gets a linkable slug from its own text, how a person copies that link, and how Folio follows one.

## Requirements

### Requirement: A heading's slug comes from its text

A heading's slug MUST be its text lower-cased, keeping letters, numbers, `_` and `-`, with spaces as `-`. A repeated slug MUST gain `-1`, `-2` in document order.

#### Scenario: Punctuation is dropped and case lowered

- **WHEN** the heading text is `Hello, World!`
- **THEN** the slug is `hello-world`
- **TEST** `packages/core/test/heading-slug.unit.test.ts` › "punctuation is dropped and case lowered"

#### Scenario: Other scripts

- **WHEN** the heading text is `Über uns`
- **THEN** the slug is `über-uns`
- **TEST** `packages/core/test/heading-slug.unit.test.ts` › "other scripts"

#### Scenario: Repeated headings

- **WHEN** a document has three headings reading `Notes`
- **THEN** their slugs are `notes`, `notes-1` and `notes-2`
- **TEST** `packages/core/test/heading-slug.unit.test.ts` › "repeated headings"

#### Scenario: Formatting in a heading

- **WHEN** the heading is `## **Bold** title`
- **THEN** the slug is `bold-title`
- **TEST** `packages/core/test/heading-slug.unit.test.ts` › "formatting in a heading"

### Requirement: A heading's link can be copied

The block menu of a heading MUST offer "Copy link to heading", which writes `#slug`, or the host's `headingLink` result, to the clipboard. Other blocks MUST NOT offer it.

#### Scenario: Copying the link

- **WHEN** the block menu is open on `## Next steps` and "Copy link to heading" is chosen
- **THEN** the clipboard holds `#next-steps` and the Markdown is unchanged
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "copying the link"

#### Scenario: The host's URL

- **WHEN** `headingLink` is `s => 'https://a.dev/doc#' + s`, and the link is copied from `## Next steps`
- **THEN** the clipboard holds `https://a.dev/doc#next-steps`
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "the host's URL"

#### Scenario: A paragraph has no such item

- **WHEN** the block menu is open on a paragraph
- **THEN** "Copy link to heading" is not shown
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "a paragraph has no such item"

### Requirement: A heading link goes to the heading

Opening a link whose destination is `#slug` for a heading in the document MUST move the cursor to that heading and scroll it into view, and MUST NOT open a window.

#### Scenario: Following a link

- **WHEN** the document holds `[go](#next-steps)` and `## Next steps`, and Open is chosen in the link card
- **THEN** the cursor is in the heading and `window.open` was not called
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "following a link"

#### Scenario: A slug with no heading

- **WHEN** the document holds `[go](#nothing)` and Open is chosen
- **THEN** the cursor does not move and `window.open` was not called
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "a slug with no heading"

#### Scenario: The host follows a hash

- **WHEN** `scrollToHeading('next-steps')` runs
- **THEN** the cursor is in the heading, and the command returns `true`
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "the host follows a hash"

### Requirement: Exported headings carry their anchors

`renderToHTML` MUST give each heading an `id` of its slug. The editor's own lines MUST NOT have one.

#### Scenario: The exported page

- **WHEN** `renderToHTML` runs on `## Next steps`
- **THEN** the output has a heading line with `id="next-steps"`
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "the exported page"

#### Scenario: The editor's lines

- **WHEN** an editor shows `## Next steps`
- **THEN** no element inside its content has an `id` of `next-steps`
- **TEST** `packages/ui/test/heading-links.browser.test.tsx` › "the editor's lines"
