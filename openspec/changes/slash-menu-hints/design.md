# Design: Markdown hints in the slash menu

## Context

`defaultSlashItems` in `packages/core/src/extensions/slash-command.ts` lists the blocks, and `slash-menu.tsx` in the kit draws them. Typing in Document mode goes through `typeText`, which turns a marker into a block only for `#`s, bullets, numbers and `>`, and only when `documentMode.markdownShortcuts` is not `'none'`. Typing ```` ``` ````, `---` or `> [!note]` there stays literal, as the code stands today.

## Goals / Non-Goals

**Goals:** a hint is never untrue, and a test keeps it so.

**Non-Goals:** see `proposal.md`.

## Decisions

### 1. The hint is data on the item

`SlashItem` gains `markdown?: string`, next to `description`. A host adding a block can give it a hint in the same place it gives the title.

### 2. The kit asks the editor whether typing works

`editor.markdownShortcuts` is read-only: outside Document mode it is `'all'`, since typed Markdown is simply the text there; in Document mode it is the option, defaulting to `'blocks'`. The menu shows a hint unless it is `'none'`. It is read at render, so `setOptions` and `setMode` take effect on the next opening.

*Alternative.* Filtering hints inside the item's data would need the items to depend on the mode, and the mode changes while the items are fixed.

### 3. A test types every hint

One test iterates `defaultSlashItems` and types each hint through the input handlers. A hint added later that does not work fails it, which makes the "never untrue" goal a check and not a promise (rule 4).

### 4. The hint is decoration to assistive tech

It carries `aria-hidden`, so an option stays named `Heading 1` for screen readers and existing tests. The same block can be chosen from the menu without knowing the hint.

### New public names

| Name | Why |
|---|---|
| `SlashItem.markdown` | Folio-specific: TipTap's items carry no syntax, as its documents are not Markdown. |
| `editor.markdownShortcuts` | Folio-specific, for the same reason. A getter so a UI can respect the option without being told it twice. |

## Risks / Trade-offs

- [Code block and Divider show no hint, though they work in Live mode.] → Showing a hint per mode for two items is more machinery than it is worth until Document mode supports them.
