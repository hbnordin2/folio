## ADDED Requirements

### Requirement: A callout's header is editable through its fields

The callout MUST report whether it is a toggle as the read-only field `foldable`, and giving an
untitled callout a title MUST write the space between the type and the title, so a header view can
edit the header without writing Markdown itself.

#### Scenario: Titling an untitled callout

- **WHEN** the cursor is in `> [!note]` followed by `> body`, and `updateAttributes('callout', { title: 'Heads up' })` runs
- **THEN** `foldable` was false, and the first line is `> [!note] Heads up`
- **TEST** `packages/core/test/fields.browser.test.ts` › "titling an untitled callout writes the space before the title"
