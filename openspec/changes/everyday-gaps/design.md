# Design: everyday gaps against TipTap

## Context

See `proposal.md` for why. The current state, read from the code and a parse trace:

- `Suggestion` in `packages/core/src/suggestion/suggestion.ts` already handles triggers, queries, Escape and popups. `SlashMenuStore` connects one to React.
- `@lezer/markdown` parses `[^1]` as a `Link` and `[^1]: note` as a paragraph holding that link, so `One[^1]` draws as `One^1`.
- Table commands go through `rewrite` in `packages/core/src/extensions/table/table-commands.ts`, which parses the table to a `TableModel`, changes it and serializes it.
- `window.open(href)` is how every link opens, so `#slug` would open the application's own page.
- `renderToHTML` draws through the same preview handlers as the editor.

## Goals / Non-Goals

**Goals:** the behaviour in `specs/`, one change with four independent task groups.

**Non-Goals:** those listed as out of scope in the proposal.

## Decisions

### Emoji are characters, not syntax

`docs/tiptap-markdown-audit.md` lists emoji as `:name:`. This design differs, and the audit is corrected: a Unicode character is already valid Markdown in every renderer, needs no dialect entry and survives any tool. TipTap stores a node and renders a shortcode, which Folio has no reason to copy. Hence `insertEmoji(char)` in place of TipTap's `setEmoji(shortcode)`.

### A separate package, loaded on first use

`packages/emoji` holds the extension, following `packages/math`. Data comes from `gemoji`, GitHub's own emoji list (MIT, about 360 KB), which supplies the shortcodes people already know and search keywords. It is loaded by dynamic `import()` when a list or the picker first opens, so an editor that never opens one downloads none of it. `SimpleEditor` includes the extension by default. Rejected: `emojibase-data`, 52 MB unpacked, and `unicode-emoji-json` with `emojilib`, which have no GitHub shortcodes, so `:smile:` would not mean what people expect.

### The `:` trigger stays out of the way

`Suggestion` is configured with `char: ':'` and its default prefix rule, so `12:30`, `Note:` and URLs never open it. The list stays closed until the query has two characters and has a match, so `:)` opens nothing. It is off in Source mode and inside code. A typed closing colon that completes an exact shortcode replaces the text, in a transaction filter on that keystroke. The filter needs the data loaded, which the first two characters of the shortcode already start, so someone typing a whole shortcode faster than the first download keeps the text.

### One menu store

`SlashMenuStore`'s logic moves to a generic `SuggestionMenuStore<Item>`, used by both menus, and their shared positioning to one hook, because a second copy would be the structural twin `zanity` rejects. `SlashMenuStore` remains exported.

### A heading's slug is computed, never stored

GitHub's rule: lower-case, keep letters, numbers, `_` and `-`, spaces become `-`, and a repeated slug gains `-1`, `-2`. TipTap's copy-anchor needs its `UniqueID` extension, which has no Markdown form.

`Link` opens a `#` link by moving to the heading instead of `window.open`. `PreviewContext` gains a read-only `exporting`, true only under `renderToHTML`, and `Heading` adds `id` to the line then. Editor lines get no `id`, because a page can hold two editors or its own anchors.

### Table operations are model edits

Six commands go through `rewrite`. A column's alignment travels with it. The header row cannot be moved or duplicated, and the first body row cannot move above it, because GFM's first row is structurally the header. Clearing a column clears its header cell too.

### Footnotes are core syntax

`Footnote` is in `StarterKit`, and can be switched off like any other part. `FootnoteReference` is an inline parser placed before `Link`. `FootnoteDefinition` is a block parser placed before `LinkReference`, taking the first line and following lines indented by four spaces.

A reference is drawn only when a definition exists, as GFM requires; otherwise the text stays visible. Definitions and order come from a state field that scans the document's lines, because the syntax tree may not have reached notes at the end of a long document yet. Displayed numbers follow first-reference order, and labels in the text are never renumbered, so an edit changes only what it must.

`insertFootnote` uses the lowest unused number and writes the definition at the end of the document. In Document mode a transaction filter on deletions removes a definition once its last reference has gone. Cut is excluded, by giving it the user event `delete.cut`, so a cut reference can be pasted back with its note.

Backspace at the start of a note and Enter in a note do nothing in Document mode, added to the node-name checks already in `packages/core/src/document/keys.ts`.

### Public names

| Name | Package | Why |
|---|---|---|
| `Emoji`, `insertEmoji(char)` | emoji | TipTap's `Emoji` extension, inserting a character (see above) |
| `searchEmoji`, `loadEmoji`, `EmojiItem`, `emojiSlashItem` | emoji | The list's data for a custom picker, and the slash item |
| `EmojiMenu`, `EmojiPicker` | ui | Follow `SlashMenu` |
| `SuggestionMenuStore` | ui | Any suggestion's popup state |
| `headingSlug`, `scrollToHeading(slug)` | core | No TipTap equivalent; `scrollToHeading` lets a host follow `location.hash` |
| `headingLink` prop | ui | Turns a slug into the host's full URL; `#slug` by default |
| `PreviewContext.exporting` | core | Export-only drawing |
| `moveRow`, `moveColumn`, `duplicateRow`, `duplicateColumn`, `clearRow`, `clearColumn` | core | TipTap's table handle menu actions, taking a cell like Folio's other table commands |
| `Footnote`, `insertFootnote()` | core | TipTap has no footnotes, and `insert…` matches `insertTable` |

New CSS classes: `folio-footnote-ref`, `folio-footnote-number`, `folio-footnote-note`, `folio-ui-emoji-grid`.

## Risks / Trade-offs

- The state field scans lines, so a `[^1]` inside a code fence affects the numbering, and a definition inside one can make a reference draw. This is accepted, as the alternative shows references wrongly in long documents.
- Scanning the document on each change is linear in its length. The scan is skipped when the document holds no `[^`.
- A filter that removes a definition uses a text match to find whether a reference remains, so a reference inside code keeps the note. This errs towards keeping text.
- The emoji chunk adds a pause on the first `:` of a session. The list opens when the data arrives.

## Migration Plan

None.

## Open Questions

None.
