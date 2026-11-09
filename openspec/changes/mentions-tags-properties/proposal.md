# Proposal: mentions, tags, properties and two view aids

## Why

The comparison with TipTap left five features that Markdown can hold and Folio lacks. Three of them are also rendering bugs today: frontmatter draws as a rule and a stray heading, `[[Ada]]` draws as `[Ada]`, and `#tags` are plain text. The other two, invisible characters and rich link previews, need nothing from the Markdown.

## What Changes

- **Properties.** YAML frontmatter at the start of a document draws as a properties panel of names and values, which can be edited, added to and removed. Each edit rewrites only the line it changes.
- **Mentions.** Typing `@` lists people from a list the host supplies, and choosing one writes `[[Name]]`, drawn as a chip. `[[target|label]]` is drawn by its label.
- **Tags.** `#tag` draws as a tag, and a click reports it to the host.
- **Invisible characters.** View › Show invisible characters marks spaces, tabs and paragraph ends.
- **Link previews.** With a host-supplied fetcher, the link card shows the page's title, description and image.

Out of scope:

- Nested or multi-line YAML in the panel. Such frontmatter is shown read-only as text, can be edited as Markdown, and is saved unchanged.
- Hidden IDs for mentions: a person is their name in the file, so renaming one is a text edit.
- General wikilink navigation between documents, beyond the event a host can act on.
- Autocomplete for tags, a tag index, and tags inside code or links.
- Typed `[[Name]]` becoming a mention in Document mode, where typed text stays literal. `@` is the way in, and Live and Source mode write the syntax directly.
- Saving the invisible-characters setting between sessions.
- Fetching previews in Folio itself: that needs the host's server, and nothing about a preview is stored.

## Capabilities

### New Capabilities

- `properties`: frontmatter's syntax, its panel and how edits are written.
- `mentions`: `[[Name]]` syntax, the `@` list and the chip.
- `tags`: `#tag` syntax and how it is drawn and reported.
- `invisible-characters`: showing spaces, tabs and paragraph ends.
- `link-previews`: the link card's preview from a host-supplied fetcher.

### Modified Capabilities

None.

## Impact

`packages/core/src/extensions/` (new `frontmatter/`, `mention.ts`, `tag.ts`, `invisible-characters.ts`), `packages/core/src/editor/reader-text.ts`, `packages/ui/src/components/` (new properties view, shared suggestion list, link card, Insert and View menus), `packages/ui/src/templates/simple-editor/`, `docs/design/api.md`, `packages/ui/registry.json`. Existing documents change how they draw, not what they hold: frontmatter becomes a panel, and with `SimpleEditor`, `[[x]]` becomes a chip and `#x` a tag.
