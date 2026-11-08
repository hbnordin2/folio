# Proposal: Docs parity

## Why

Document mode made typing behave like Google Docs, but the editor still doesn't feel like Docs.
The user called it out: right-click isn't right, and a lot is simply missing. A hands-on audit of
Docs' everyday workflows (recorded in `design.md`) found:

- **Bugs in document mode:**
  - replacing a selection can leave stray `****`
  - bolding a selection that holds bold text nests it
  - Enter on an empty list item doesn't end the list
- **Missing Docs shortcuts:** clear formatting, strikethrough, indent, find and replace, the
  shortcut list, word count.
- **Missing UI:** right-click menu, link dialog, find bar, style dropdown, table grid, outline,
  page look.

The goal: as close to Google Docs as Markdown allows, adding nothing Markdown cannot hold.

## What Changes

- **A, fixes:** the document-mode bugs the audit found, plus Docs' word-level behaviour for
  toggles and undo.
- **B, Docs shortcuts:** clear formatting, strikethrough, indent and outdent, the link dialog, word
  count, the shortcut list, and plain paste.
- **C, right-click menu:** core positions it and reports what is under the pointer; the kit draws
  Docs' menu, which changes with context (text, link, table, image).
- **D, find and replace:** matches the text the reader sees, not the Markdown.
- **E, automatic substitutions:** smart quotes, dashes, ellipses and ©.
- **F, page and chrome:**
  - Docs' page look and toolbar order, with a style dropdown
  - a document outline, dialogs for word count and shortcuts
  - an insert menu with a table grid and image upload, print and download
- **G, tables:** insert and delete rows and columns from the menu, and Docs' Tab and arrow keys.

Out of scope, because Markdown cannot hold them: fonts, sizes, colours, underline, alignment, line
spacing, page breaks, headers and footers, comments, suggestions, image size and wrapping, columns
and merged cells.

## Capabilities

### New Capabilities

- `docs-parity`: Docs' shortcuts, menus, find and replace, substitutions and page chrome, in
  document mode and the UI kit.

## Impact

- `packages/core/src/document/`, `src/extensions/`: fixes, shortcuts, `ContextMenu`, `Find`,
  `Autocorrect`, table commands.
- `packages/ui/src/`: context menu, link dialog, find bar, style dropdown, table grid, outline,
  dialogs, page theme.
- `docs/design/api.md`.
