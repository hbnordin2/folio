# Tasks

## 1. Tests first

- [x] 1.1 Emoji: `packages/emoji/test/search.unit.test.ts` (unit) and `packages/ui/test/emoji.browser.test.tsx` (browser), one test per scenario in `specs/emoji/spec.md`.
- [x] 1.2 Heading links: `packages/core/test/heading-slug.unit.test.ts` (unit) and `packages/ui/test/heading-links.browser.test.tsx` (browser), one test per scenario in `specs/heading-links/spec.md`.
- [x] 1.3 Tables: `packages/core/test/table-moves.browser.test.ts` (browser) and `packages/ui/test/table-moves.browser.test.tsx` (browser), one test per scenario in `specs/table-controls/spec.md`.
- [x] 1.4 Footnotes: `packages/core/test/footnotes.browser.test.ts` (browser), one test per scenario in `specs/footnotes/spec.md`, and a round-trip property test.

## 2. Emoji

- [x] 2.1 `packages/emoji`: package setup, lazy data, `searchEmoji`, `Emoji`, the closing-colon rule.
- [x] 2.2 `SuggestionMenuStore` from `SlashMenuStore`.
- [x] 2.3 `EmojiMenu`, `EmojiPicker`, Insert › Emoji, the `Emoji` slash item, and `SimpleEditor`.

## 3. Heading links

- [x] 3.1 `headingSlug`, `scrollToHeading`, and `#` links in `Link` and the link card.
- [x] 3.2 `PreviewContext.exporting`, and heading anchors in `renderToHTML`.
- [x] 3.3 "Copy link to heading" in the block menu, and the `headingLink` prop.

## 4. Tables

- [x] 4.1 The six commands in `table-commands.ts`.
- [x] 4.2 The row and column menus.

## 5. Footnotes

- [x] 5.1 The inline and block parsers, the state field, and the preview.
- [x] 5.2 `insertFootnote`, its shortcut, Insert › Footnote and the slash item.
- [x] 5.3 Document mode: the deletion filter, `delete.cut`, Backspace and Enter in a note.

## 6. Finish

- [x] 6.1 Correct `docs/tiptap-markdown-audit.md` for emoji and record the differences in `docs/design/api.md`.
- [x] 6.2 Update `packages/ui/registry.json`.
- [x] 6.3 Try the emoji list and a footnote in the playground.
- [x] 6.4 Run `scripts/check` locally.
