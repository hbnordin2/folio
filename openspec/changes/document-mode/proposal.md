# Proposal: document mode

## Why

Folio has two modes. **Markdown** (`source`) shows the plain text. **Live** draws the Markdown in
place, in the style of Obsidian, and shows each piece of syntax again when the cursor touches it.
Live mode expects the writer to know Markdown:

- the syntax reappears under the cursor
- the arrow keys and Backspace step through hidden characters one at a time
- typing next to bold text sometimes continues it and sometimes doesn't
- typing `1. `, `# ` or `2 * 3 * 4` can format by accident
- Enter does not start a new paragraph

People who know Google Docs, and not Markdown, need a mode that never asks them to.

## What Changes

- A third mode, **Document** (`mode: 'document'`), beside Live and Markdown. The Markdown string
  is still the document; only the editing rules differ.
- **Syntax is never shown.** The preview draws as in Live mode, but no selection reveals syntax.
- **Syntax is one unit.** The cursor, arrow keys, Backspace, Delete and selection skip each hidden
  piece of syntax whole.
- **Formatting follows the character before the cursor,** as in Docs and Word. A shortcut or
  toolbar toggle with nothing selected applies to what you type next.
- **Typed text is literal.** An edit that would turn typed characters into syntax escapes them
  instead.
  - At the start of a line, the list and quote markers stay shortcuts, as Docs autoformats them.
  - An option keeps inline shortcuts such as `**` for people who want them.
- **Docs keys:**
  - Enter starts a paragraph and Shift+Enter breaks the line.
  - Backspace at the start of a block turns it into a paragraph, then joins it to the block before.
- **Clipboard:** copy puts the rendered HTML and the plain text on the clipboard, as Docs does.
  Inside Folio, the Markdown goes too, so formatting survives a paste.
- **Controls for syntax that has no visible form:**
  - a link card
  - a code block's language
  - math
  - `revealBlock` (Mod-/), which shows the Markdown of the block holding the cursor as an escape hatch
- **Definitions get it for free.** `Mark.create` and `Node.create` generate the document-mode
  behaviour, so third-party syntax works in it too.
- **The UI kit:** the mode toggle gets three segments: Document, Live, Markdown.

## Capabilities

### New Capabilities

- `document-mode`: the Document mode and its editing rules.

## Impact

- `packages/core/src/editor/`: the third mode and its compartment.
- `packages/core/src/document/`: new; cursor, typing, keys, escaping and clipboard rules.
- `packages/core/src/definition/`: definitions describe their document-mode behaviour.
- `packages/core/src/preview/`: reveal off, atomic hidden ranges.
- `packages/math`: an editing popover for math in document mode.
- `packages/ui`: the mode toggle, a link card, and a code-language header.
- `docs/design/api.md`.
