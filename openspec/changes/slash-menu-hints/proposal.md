# Proposal

## Why

Folio is a Markdown editor, but nothing in it teaches Markdown. Notion's slash menu shows the characters you could type instead (`#`, `##`, `-`, `>`) beside each block. It takes up almost no room, and people pick the shortcuts up as they go.

## What Changes

The slash menu shows, in muted text at the right of an item, the Markdown that makes that block when typed at the start of a line.

| Item | Hint |
|---|---|
| Heading 1, 2, 3 | `#`, `##`, `###` |
| Bullet list | `-` |
| Numbered list | `1.` |
| Task list | `- [ ]` |
| Quote | `>` |

- A hint appears only if typing it really works in the current editor. With `documentMode: { markdownShortcuts: 'none' }`, where typed characters stay literal, Document mode shows no hints.
- Code block, Divider and Callout have no hint for now: typing ```` ``` ````, `---` or `> [!note]` in Document mode stays literal text, so a hint there would be untrue.
- A host's own slash items can carry a hint through a new `markdown` field.

Out of scope: making those three shortcuts work in Document mode, hover previews of each block, and filtering the menu by typing a hint.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ui-kit`: the slash menu shows Markdown hints.

## Impact

- `packages/core/src/extensions/slash-command.ts`: `SlashItem.markdown`, set on the default items.
- `packages/core/src/editor/editor.ts`: a read-only `editor.markdownShortcuts`.
- `packages/ui/src/components/slash-menu.tsx` and `styles/ui.css`.
