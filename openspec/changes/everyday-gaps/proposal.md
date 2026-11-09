# Proposal: everyday gaps against TipTap

## Why

Comparing Folio with TipTap's Notion-like template showed four small features people reach for daily that Markdown can hold and Folio lacks. There is no way to pick an emoji. A heading cannot be linked to. A table row or column can only be added, deleted or aligned. And a footnote written as `[^1]` shows as a stray `^1` link.

## What Changes

- **Emoji.** Typing `:` and two letters after a space or at the start of a line opens a list of matches, typing `:smile:` becomes the emoji, and Insert › Emoji opens a searchable picker. Each inserts the real Unicode character, so the Markdown gains no syntax.
- **Heading links.** A heading's block menu offers "Copy link to heading", which copies `#slug` from the heading's text. A link to `#slug` opens by moving to that heading, and exported HTML carries the anchors.
- **Table rows and columns.** The row and column menus can move, duplicate and clear.
- **Footnotes.** GFM footnotes are parsed and drawn: a superscript number at the reference and a numbered note at the definition. Insert › Footnote and Ctrl/Cmd+Alt+F add one. Deleting the last reference removes its note in Document mode.

Out of scope:

- Skin tones, recently used emoji, custom emoji, and converting emoticons such as `:)`.
- Rendering GitHub's `:name:` as an emoji. It stays plain text.
- Stable heading links: renaming a heading changes its slug, because Markdown has nowhere to store an ID.
- A heading picker in the link popover, and links to anything but headings.
- Table sorting, and moving the header row.
- Notes at the foot of each page: notes appear where the Markdown has them, at the end of the document when Folio adds them.
- Editing a multi-paragraph note in Document mode, where Enter in a note does nothing. Such notes are drawn and saved unchanged, and can be edited in Live or Source mode.
- Footnote references inside table cells, which stay literal text.

## Capabilities

### New Capabilities

- `emoji`: finding and inserting emoji as plain Unicode text.
- `heading-links`: a heading's slug, copying a link to it, and following one.
- `footnotes`: GFM footnote syntax, how notes are drawn, numbered, added and removed.

### Modified Capabilities

- `table-controls`: rows and columns can be moved, duplicated and cleared.

## Impact

A new package `packages/emoji` with two data dependencies, loaded on first use. `packages/core/src/extensions/` (new `footnote.ts`, `heading.ts`, `link.ts`, `table/`), `packages/core/src/document/keys.ts`, `packages/core/src/preview/preview-context.ts`, `packages/core/src/render/`, `packages/ui/src/components/` (slash menu store, new emoji menu and picker, block, table and insert menus), `docs/tiptap-markdown-audit.md`, `docs/design/api.md`, `packages/ui/registry.json`. Existing documents are unaffected until edited, except that `[^x]` with a matching definition now draws as a footnote.
