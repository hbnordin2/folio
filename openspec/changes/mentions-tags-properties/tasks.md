# Tasks

## 1. Tests first

- [x] 1.1 Properties: `packages/core/test/frontmatter-lines.unit.test.ts` (unit), `packages/core/test/frontmatter.browser.test.ts` (browser) and `packages/ui/test/properties.browser.test.tsx` (browser), one test per scenario in `specs/properties/spec.md`, and a round-trip property test.
- [x] 1.2 Mentions: `packages/core/test/mention.browser.test.ts` (browser) and `packages/ui/test/mention-menu.browser.test.tsx` (browser), one test per scenario in `specs/mentions/spec.md`.
- [x] 1.3 Tags: `packages/core/test/tag.browser.test.ts` (browser), one test per scenario in `specs/tags/spec.md`.
- [x] 1.4 Invisible characters: `packages/core/test/invisible-characters.browser.test.ts` (browser) and `packages/ui/test/invisible-characters.browser.test.tsx` (browser), one test per scenario in `specs/invisible-characters/spec.md`.
- [x] 1.5 Link previews: `packages/ui/test/link-preview.browser.test.tsx` (browser), one test per scenario in `specs/link-previews/spec.md`.

## 2. Properties

- [x] 2.1 The block parser and line reader, `Frontmatter` and its commands, its read-only drawing, and `getText` and export leaving it out.
- [x] 2.2 `PropertiesView`, `FrontmatterWithView`, Insert › Properties and `SimpleEditor`.

## 3. Mentions

- [x] 3.1 `Mention`: syntax, chip, `insertMention`, the `@` suggestion and the `mention` event.
- [x] 3.2 `SuggestionList` from `EmojiMenu`, `MentionMenu`, and the `mentions` prop.

## 4. Tags

- [x] 4.1 `Tag`: syntax, mark, the `tag` event and the start-of-line input handler, added to `SimpleEditor`.

## 5. Invisible characters

- [x] 5.1 `InvisibleCharacters` and its commands.
- [x] 5.2 View › Show invisible characters.

## 6. Link previews

- [x] 6.1 `linkPreview`, its per-URL results, and the card.

## 7. Finish

- [x] 7.1 Record the differences in `docs/design/api.md`, and update `packages/ui/registry.json`.
- [x] 7.2 Try frontmatter, a mention and a tag in the playground.
- [x] 7.3 Run `scripts/check` locally.
