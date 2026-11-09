# Design: mentions, tags, properties and two view aids

## Context

See `proposal.md` for why. The current state, read from the code and a parse trace in Chromium:

- `---\ntitle: Hello\ntags: [a, b]\n---` parses as a `HorizontalRule` and a `SetextHeading2` holding a `Link`, and draws as an empty line, `title: Hello`, `tags: a, b` and `---`.
- `[[Ada Lovelace]]` parses as a `Link` inside brackets and draws as `[Ada Lovelace]`.
- In Document mode, typing `#tag` at the start of a line writes `\#tag`, and `escapedMarker` in `packages/core/src/document/typing.ts` removes the backslash only when a space follows. Typed `[[Ada]]` writes `[[Ada\]\]`.
- `drawNodeView` in `packages/core/src/preview/node-view.ts` replaces a multi-line range with a block widget, and `ReactNodeViewRenderer` hands a component `fields`, `update` and `select`.
- `EmojiMenu` and `SlashMenu` differ only in how an item draws.

## Goals / Non-Goals

**Goals:** the behaviour in `specs/`, one change with five independent task groups.

**Non-Goals:** those listed as out of scope in the proposal.

## Decisions

### Which features are on by default

`Frontmatter` joins `StarterKit`, because frontmatter is widespread and today's drawing is wrong. `Mention` and `Tag` are Obsidian dialect, so they stay out of `StarterKit` and `SimpleEditor` adds them. `InvisibleCharacters` is added by `SimpleEditor`, off until toggled.

### Frontmatter is recognised only at the very start

A block parser before `HorizontalRule` accepts `---` on the document's first line and requires a closing `---` or `...`; an unclosed one stays a rule, as in every other Markdown tool.

### A small line reader, not a YAML library

The panel handles what people write by hand: `key: value`, quoted values, and `key: [a, b]`. Any other line, such as a nested map, a block list or a comment, makes the block non-simple: the panel shows the raw text read-only with "Edit Markdown". A YAML library would parse more, but it would serialize a whole block on every edit, and rewriting bytes the person did not touch breaks rule 1. An edit replaces only its own line; a value that needs quoting (holds `: `, ` #`, or starts with a YAML indicator) is written in double quotes.

The panel is `PropertiesView`, a whole-node React view on `FrontmatterWithView`, following `ImageWithView`. Without it, core draws a read-only panel. `Frontmatter` has one field, `source`, the block's text, because a field holds a single value; the view reads it with `parseFrontmatter`. `getText()` leaves frontmatter out, so word counts match what a reader sees, and `renderToHTML` omits it through `ctx.exporting`.

### A mention is its name

`[[Name]]` is what the audit chose: the visible label is all that survives. `[[target|label]]` is read so Obsidian documents draw properly, and Folio writes only the first form. The chip is an atomic widget, so Backspace removes it whole in Document mode. TipTap's `Mention` extension and `suggestion` option carry over; its `id` attribute has no Markdown form.

The `@` list runs only when `items` is given. Clicking a chip emits `mention`, which a host can use to open a profile or a page.

### A tag needs a clean left edge

An inline parser reads `#` when it starts a line or follows whitespace or `(`, then letters, digits, `_`, `-` and `/`, with at least one character that is not a digit. So `#123`, `C#` and `x#y` stay text. `#fff` becomes a tag, as in Obsidian, and this is accepted.

A tag stays editable text with a mark, because the person may want to change a letter. At the start of a line in Document mode, an input handler like `TitleFirst`'s replaces `\#` with `#` when a letter follows, and the existing `# ` heading shortcut is untouched.

### Invisible characters are a view flag

CodeMirror's `highlightWhitespace` draws spaces and tabs, and a widget adds `¶` at the end of each line with text. Both are behind a state field, so toggling is one transaction and writes nothing. They draw without taking width, so turning them on moves no text.

### Previews belong to the host

`linkPreview: (href) => Promise<LinkPreview | null>` is a `SimpleEditor` prop passed to `LinkCard`. Results are held per URL for the session, a stale answer is ignored, and a failure leaves the plain card. `#` links are not fetched. The image uses `referrerPolicy="no-referrer"`.

### One suggestion list

`EmojiMenu` becomes a generic `SuggestionList` with a `renderItem` prop, used by the emoji and mention menus, because a third copy is the structural twin `zanity` rejects.

### Public names

| Name | Package | Why |
|---|---|---|
| `Frontmatter`, `parseFrontmatter`, `setProperty(name, value)`, `removeProperty(name)`, `insertFrontmatter()` | core | No TipTap equivalent; the audit's document metadata |
| `FrontmatterWithView`, `PropertiesView` | ui | Follow `ImageWithView` and `ImageView` |
| `Mention`, `insertMention(name)`, `mention` event | core | TipTap's `Mention`; the event replaces reading `data-id` from the DOM |
| `Tag`, `tag` event | core | The audit's tags; no TipTap equivalent |
| `InvisibleCharacters`, `showInvisibleCharacters()`, `hideInvisibleCharacters()`, `toggleInvisibleCharacters()` | core | TipTap's Pro extension of the same name and commands |
| `linkPreview` prop, `LinkPreview` | ui | No TipTap equivalent |
| `SuggestionList`, `MentionMenu` | ui | Follow `SlashMenu` |
| `mentions` prop | ui | Supplies names for the `@` list |

New CSS classes: `folio-mention`, `folio-tag`, `folio-properties`, `folio-property-name`, `folio-invisible-break`, `folio-ui-link-preview`.

## Risks / Trade-offs

- `SimpleEditor` documents using `#` for things other than tags gain tag styling on words like `#fff`. Hosts can leave `Tag` out by building their own editor.
- Comments inside frontmatter make the block non-simple, so a person cannot use the panel until they remove them. This is the price of never rewriting what they wrote.
- The tag's input handler runs before Document mode's typing, as `TitleFirst` does, so the two must agree on order. A test covers both.

## Migration Plan

None.

## Open Questions

None.
