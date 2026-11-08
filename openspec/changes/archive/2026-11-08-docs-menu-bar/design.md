# Design: Docs' menu bar and toolbar

The aim: someone who knows Google Docs finds each control where Docs keeps it. Docs' controls that
Markdown cannot hold are left out, not faked.

## Docs' layout

Checked on 2026-11-08 against Google's help pages (keyboard shortcuts, word count, preferences,
building blocks), since Docs' editor needs a signed-in account:

- **Confirmed:**
  - Insert › Building blocks › Code block
  - Tools › Preferences, with "Use smart quotes" and "Automatically detect lists"
  - Tools › Word count › "Display word count while typing", a count at the bottom left
  - Alt+/ (Option+/ on a Mac) searches the menus
- **Corrected:**
  - Hiding the menus is Ctrl+Shift+F on every platform, including a Mac, not ⌘.
  - Docs also has "Copy text formatting" (Mod-Alt-C) and "Paste text formatting" (Mod-Alt-V),
    the keyboard form of paint format. `FormatPainter` adds both.

**The header** is two rows on a light tinted background.

1. **The title row** holds the document icon, the title (click to rename), then star, move and save
   status. Share is on the right.
2. **The menu bar**, under the title, holds File, Edit, View, Insert, Format, Tools, Extensions and
   Help.

**The toolbar** is one rounded bar under the header. It holds, in groups:

1. Search the menus (Alt+/)
2. undo, redo, print, spelling, paint format, zoom
3. style ("Normal text")
4. font, size
5. bold, italic, underline, text colour, highlight colour
6. link, comment, image
7. align, line spacing
8. checklist, bullets, numbers, decrease and increase indent
9. clear formatting

On the far right are the editing-mode menu (Editing, Suggesting, Viewing) and a caret that hides
the menus (Ctrl+Shift+F). When the window is narrow, the groups at the end fold into a "⋮" menu.

## Folio's toolbar

Folio keeps every Docs control that Markdown can carry, in Docs' order.

| Docs | Folio |
|---|---|
| Search the menus | ✓ |
| Undo, redo, print | ✓ |
| Spelling | — the browser's spellcheck already marks words, and its menu has the suggestions (Shift+right-click) |
| Paint format | ✓ new, see below |
| Zoom | ✓ new, see below |
| Style | ✓ the existing style dropdown |
| Font, size | — no Markdown form |
| Bold, italic | ✓ |
| Underline, text colour | — no Markdown form |
| Highlight colour | ✓ as one highlight (`==`), with no colours |
| Link, image | ✓ the image button opens the image dialog |
| Comment | — no Markdown form |
| Align, line spacing | — no Markdown form |
| Checklist, bullets, numbers, indent | ✓ |
| Clear formatting | ✓ |
| Editing mode menu | ✓ becomes Folio's mode menu: Document, Live, Markdown, with a pencil icon |
| Hide the menus | ✓ |

These leave the toolbar for the menus: strikethrough, inline code, quote, callout, code block,
Insert, word count, theme and download.

## The menu bar

Each item comes from `editor.getMeta`, so an item whose extension is missing does not show. Items
show the same shortcuts as the toolbar's tooltips and the right-click menu.

**File**
- Download ▸ Markdown (.md), Web page (.html, from `renderToHTML`), Plain text (.txt, from
  `getText`)
- Rename, shown only when the host passes `onTitleChange`
- Print

**Edit**
- Undo, Redo
- Cut, Copy, Paste, Paste without formatting, through the right-click menu's clipboard helpers
- Select all, Delete
- Find and replace

**View**
- Mode ▸ Document, Live, Markdown, as Docs has View › Mode
- Show outline, a check item
- Show Markdown for this block (Mod-Alt-/)
- Theme ▸ Light, Dark, System. This one is Folio's own: Docs has no theme.

**Insert**
- Image ▸ Upload from computer, By URL
- Audio or video
- Table ▸ the size grid
- Building blocks ▸ Callout, Code block. Docs keeps its code block under Building blocks.
- Horizontal line, Equation
- Link

**Format**
- Text ▸ Bold, Italic, Strikethrough, Highlight, Code
- Paragraph styles ▸ Normal text, Heading 1–6, Quote
- Align & indent ▸ Increase indent, Decrease indent
- Bullets & numbering ▸ Bulleted list, Numbered list, Checklist
- Clear formatting

**Tools**
- Word count
- Preferences, a dialog with:
  - "Use smart quotes and dashes", which turns `Autocorrect` on or off
  - "Automatically detect lists", which sets `markdownShortcuts` to `'blocks'` or `'none'`

  Both are set through `configureExtension` and `setOptions`, and kept in the template's state.
  Saving them is the host's job.

**Help**
- Keyboard shortcuts (Mod-/)

Extensions is Docs' add-on store, so Folio has none.

**Keyboard:**
- The menu bar is one tab stop, and arrow keys move across and into the menus (Radix Menubar).
- Alt+/ opens the menu search.
- Ctrl+Shift+F hides or shows the menus on every platform, as in Docs.

## New features

### Paint format (core: `FormatPainter`)

In Docs, a click on the roller copies the selection's formatting. The next selection takes it, and
the roller turns off. A double-click keeps it on until Escape.

- **`startFormatPainter({ sticky })`** records the formatting at the selection. It returns false
  when there is no selection to copy from. The formatting is:
  - the inline marks among bold, italic, strikethrough, highlight and code
  - the block style: paragraph, heading level or quote

  Links are not copied, as in Docs.
- **When the next non-empty selection ends** (mouseup, or a keyboard selection), the painter
  applies the formatting in one undoable step:
  - the target gets exactly the recorded marks, through clear formatting followed by the toggles
  - the paragraphs the target touches take the recorded block style

  Docs copies paragraph style the same way.
- **`copyFormat()` (Mod-Alt-c) and `pasteFormat()` (Mod-Alt-v)** are Docs' copy and paste text
  formatting. They record and apply the same formatting without arming the painter. The copied
  formatting stays until the next copy.
- **`stopFormatPainter()`**, Escape, or a non-sticky apply turns the painter off.
- **The `formatPainter` event** reports `{ active, sticky }` for the button's pressed state.

The recorded formatting lives in the extension's storage while the painter is on. It is a tool's
state, like the find query, not document state. It is cleared when the painter stops.

### Zoom

The menu offers Fit, 50%, 75%, 90%, 100%, 125%, 150% and 200%, as Docs does.

Zoom sets `--folio-page-zoom` on the page. The sheet's width, margins and font size are multiplied
by it in `simple-editor.css`. Fit chooses the largest zoom at which the sheet fits the canvas.

CSS `zoom` and `transform: scale` are not used. CodeMirror measures positions from the DOM, and
scaling only the variables keeps clicks and the cursor exact. A browser test clicks at a word under
150% zoom and checks the cursor lands on it.

The zoom is not stored: it is how the reader views the page, not part of the document.

### Search the menus

Docs' search box at the start of the toolbar finds any menu item. Folio's button, or Alt+/, opens
a searchable list of every menu item that has an action, with its path ("Format › Text ›
Strikethrough") and its shortcut. Enter runs it.

The list is built from the same item definitions as the menu bar, so the two cannot drift apart.

### Word count while typing

The word count dialog gains Docs' "Display word count while typing" checkbox. When it is checked, a
small count shows at the bottom left of the page and updates as you type, as in Docs.

## Overflow

The toolbar's groups are measured with a `ResizeObserver`. Groups that don't fit, starting from the
end, are hidden and shown as items in a "More" (⋮) menu. Docs folds its toolbar the same way.

The measurement uses widths, not time. Tests set the editor's width, wait for the "More" button,
and check which items moved.

Under 480px, the toolbar keeps its current place at the bottom of the screen. The menu bar folds
into a single "Menus" button whose submenus are File, Edit and the rest.

## The look

- **The header** uses Docs' tinted background: `#f9fbfd` in light, the canvas colour in dark.
- **The toolbar** is a rounded bar (`border-radius: 24px`) in `#edf2fa` (light) or the surface
  colour (dark). Its buttons are 28px, and a 1px rule separates groups.
- **The menu bar's titles** are 14px text buttons with no icons.
- **Open menus** use the existing `folio-ui-menu` style.

The toolbar's reference screenshots are retaken, and the menu bar and the overflow menu get their
own.

## Components and the registry

- **New primitive:**
  - `primitives/menubar.tsx`: `Menubar`, `MenubarMenu`, `MenubarTrigger`, `MenubarContent`,
    `MenubarItem`, `MenubarSub`, `MenubarCheckboxItem` and `MenubarSeparator`, with the same props
    as the dropdown primitives
- **New components:**
  - `menu-items.ts`: the item tree for the menu bar, the search and the overflow
  - `menu-bar.tsx`: `EditorMenuBar`
  - `menu-search.tsx`
  - `zoom-menu.tsx`
  - `paint-format.tsx`
  - `mode-menu.tsx`, which replaces the segmented `ModeToggle` in the template; `ModeToggle` stays
    exported
  - `toolbar-overflow.tsx`
- **`InsertMenu`'s toolbar button is removed.** Its dialogs and table grid move into the Insert
  menu.
- **The registry test** checks each new item, as for every other.

## Testing

- **Core (`format-painter.browser.test.ts`):**
  - painting from `**bold** heading` onto plain text in a paragraph makes the target bold, and a
    heading
  - sticky mode applies twice, then Escape stops it
  - a link is not copied
  - one undo reverts one apply
- **UI (`menu-bar.browser.test.tsx`):**
  - each menu opens and runs an item
  - a missing extension hides its item
  - Download as .html produces `renderToHTML`'s output
  - Preferences turn off smart quotes, after which `"` stays straight
  - Ctrl+Shift+F hides the menus
  - the menu search finds "Strikethrough" and runs it
- **UI (`toolbar.browser.test.tsx`, updated):**
  - the toolbar's items are in Docs' order
  - at 600px, the last groups are in the "More" menu and still work
- **UI (`zoom.browser.test.tsx`):**
  - at 150%, the sheet is 1.5 times as wide
  - a click on a word places the cursor in it
  - Fit fits the canvas
- **Screenshots:** the header in light and dark, and the open "More" menu.

## Changes made while building

- **Copy and paste text formatting work only in document mode.** Mod-Alt-c is the code block's
  shortcut in TipTap's API, and Folio keeps it. Document mode is the mode that edits like Docs, so
  there `FormatPainter` takes Mod-Alt-c and Mod-Alt-v first, at a priority above the code block's.
  Live and Markdown modes keep the code block's key.
- **`setOptions` takes `documentMode`.** "Automatically detect lists" switches
  `markdownShortcuts` on a running editor. A change to `handlers` or `documentMode` now rebuilds
  what extensions contribute, which is the same path that `configureExtension` takes.
- **Insert › Image is one item, not a submenu.** The image dialog already offers both upload and
  URL, so "Upload from computer" and "By URL" would open the same dialog.
- **The Modal primitive keeps focus while its parent re-renders, and starts on the first field.**
  The menu search found two problems in the Modal. It re-ran its focus effect whenever it was given
  a new `onClose`, which sent each keystroke's focus to the close button. And it focused the close
  button before the dialog's own field.
- **Helpers live in their own files.** Print and download, the theme, preferences, the chrome's
  keys and page zoom moved to `.ts` files, as the fast-refresh lint requires. Components and their
  helpers stay apart.
