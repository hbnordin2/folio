# Tasks

## 1. Tests first

- [ ] 1.1 Emoji: `packages/emoji/test/search.unit.test.ts` (unit) and `packages/ui/test/emoji.browser.test.tsx` (browser), one test per scenario in `specs/emoji/spec.md`.
- [ ] 1.2 Heading links: `packages/core/test/heading-slug.unit.test.ts` (unit) and `packages/ui/test/heading-links.browser.test.tsx` (browser), one test per scenario in `specs/heading-links/spec.md`.
- [ ] 1.3 Tables: `packages/core/test/table-moves.browser.test.ts` (browser) and `packages/ui/test/table-moves.browser.test.tsx` (browser), one test per scenario in `specs/table-controls/spec.md`.
- [ ] 1.4 Footnotes: `packages/core/test/footnotes.browser.test.ts` (browser), one test per scenario in `specs/footnotes/spec.md`, and a round-trip property test.

## 2. Emoji

- [ ] 2.1 `packages/emoji`: package setup, lazy data, `searchEmoji`, `Emoji`, the closing-colon rule.
- [ ] 2.2 `SuggestionMenuStore` from `SlashMenuStore`.
- [ ] 2.3 `EmojiMenu`, `EmojiPicker`, Insert › Emoji, the `Emoji` slash item, and `SimpleEditor`.

## 3. Heading links

- [ ] 3.1 `headingSlug`, `scrollToHeading`, and `#` links in `Link` and the link card.
- [ ] 3.2 `PreviewContext.exporting`, and heading anchors in `renderToHTML`.
- [ ] 3.3 "Copy link to heading" in the block menu, and the `headingLink` prop.

## 4. Tables

- [ ] 4.1 The six commands in `table-commands.ts`.
- [ ] 4.2 The row and column menus.

## 5. Footnotes

- [ ] 5.1 The inline and block parsers, the state field, and the preview.
- [ ] 5.2 `insertFootnote`, its shortcut, Insert › Footnote and the slash item.
- [ ] 5.3 Document mode: the deletion filter, `delete.cut`, Backspace and Enter in a note.

## 6. Finish

- [ ] 6.1 Correct `docs/tiptap-markdown-audit.md` for emoji and record the differences in `docs/design/api.md`.
- [ ] 6.2 Update `packages/ui/registry.json`.
- [ ] 6.3 Try each feature in the playground.
- [ ] 6.4 Run `scripts/check` locally.
