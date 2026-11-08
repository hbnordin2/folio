# Proposal: Docs' menu bar and toolbar

## Why

The Simple Editor's toolbar holds everything, so it reads as chaos. Google Docs keeps its toolbar
short and puts the rest in a menu bar above it. Folio has no menu bar. As a result, the toolbar
carries things Docs never shows there:

- strikethrough, inline code, quote, callout and code block, as small icons that are hard to tell
  apart
- a text "Insert" button
- word count, the Document / Live / Markdown switch, the theme toggle and download

At narrow widths, the toolbar runs off the edge. Docs moves what doesn't fit into a "More" menu.

## What Changes

- **A, the menu bar.**
  - File, Edit, View, Insert, Format, Tools and Help, holding Docs' items wherever Markdown can
    carry them. Each item comes from the installed features, so a missing extension hides its item.
  - An optional title row above, for a host that passes `title`.
- **B, a toolbar in Docs' order, with only Docs' items:**
  - search the menus, undo, redo, print, paint format, zoom
  - style
  - bold, italic, highlight
  - link, image
  - checklist, bullets, numbers, decrease indent, increase indent
  - clear formatting
  - on the right, the mode menu (Document, Live, Markdown) where Docs has its editing-mode menu,
    and a button that hides the menus

  Items that don't fit move into a "More" menu.
- **C, Docs features the new chrome needs:**
  - **Paint format:** a new core extension, `FormatPainter`.
  - **Zoom:** scales the page. It is not stored.
  - **Search the menus:** Alt+/, as in Docs.
  - **Word count while typing:** an option in the word count dialog.
  - **Preferences:** smart quotes, and automatic lists, which switches Markdown shortcuts.
  - **Download as Markdown, HTML or plain text.**
- **D, the look.** Docs' rounded toolbar on a tinted header, the menu bar's text menus, and the
  canvas behind both.

## Not in this change

Docs items with no Markdown form stay out, as before:

- font, size, underline, text colour, alignment and line spacing
- comments, suggesting mode, sharing and version history

Spelling uses the browser's own check, which already works. Folio has no file system, so New, Open
and Rename are the host's to add. The template's `title` and `onTitleChange` props make Rename
possible.

## Impact

- **Core:** a new `extensions/format-painter.ts`, added to the StarterKit; `setOptions` takes
  `documentMode`.
- **UI kit:**
  - a menubar primitive, built on `@radix-ui/react-menubar` (a new dependency), as shadcn's
    Menubar is
  - new components: `menu-bar.tsx`, `menu-search.tsx`, `zoom-menu.tsx`, `paint-format.tsx`,
    `mode-menu.tsx` and `toolbar-overflow.tsx`
  - changes to `simple-editor.tsx`, `simple-editor.css`, `dialogs.tsx` and `file-actions.tsx`
  - `insert-menu.tsx` becomes the menu bar's Insert menu, and its toolbar button goes
- **Registry:** the new components are added to `registry.json`.
- **Screenshots:** the toolbar's reference screenshots are retaken, and the menu bar gets its own.
