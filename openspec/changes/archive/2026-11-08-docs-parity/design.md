# Design: Docs parity

The aim: someone who works in Google Docs every day finds Folio's document mode familiar in every
gesture Markdown can express. Where Markdown cannot hold a feature, it is left out rather than
faked.

## The audit

On 2026-11-08 I ran Docs' everyday workflows against the Simple Editor in document mode, with real
keystrokes and clicks in a clean editor.

**Already like Docs:**

| Workflow | Result |
|---|---|
| Mod-Alt-1…6 and Mod-Alt-0 | heading levels, normal text |
| Mod-Shift-7 / 8 / 9 | numbered, bulleted and check lists |
| Tab / Shift+Tab in a list | indent and outdent |
| Typing `1. ` or `- ` | starts a list |
| Enter at the end of a heading | a normal paragraph |
| Enter inside bold text | both halves stay bold |
| Backspace at a paragraph's start | joins it to the one before |
| Deleting across paragraphs | joins the ends |
| Double-click, triple-click | selects a word, then a line |
| Shift+arrows, Alt+arrows, Home | move across hidden syntax as one unit |

**Broken:**

| Workflow | Folio | Docs |
|---|---|---|
| Select all, then type | `# z****`: emptied bold leaves its delimiters | the text replaces everything, with the first paragraph's style |
| Bold a selection that already holds bold | `**a **b** c**`, nested and broken | the whole selection becomes bold |
| Enter on an empty list item | adds a blank line, keeping the list | ends the list |
| Mod-K | writes `[word]()` and opens nothing | opens the link dialog |
| Mod-I with the cursor inside a word | applies to the next typed text only | formats the whole word |
| Undo after typing a sentence | removes the whole sentence | removes it in steps, at pauses and word ends |

**Missing:**

| Docs | Folio |
|---|---|
| Right-click menu | the browser's own menu |
| Mod-\\ clear formatting, Alt+Shift+5 strikethrough, Mod-[ / Mod-] indent | nothing |
| Mod-F find, Mod-H replace | the browser's find, which only sees the visible part of the document |
| Mod-/ keyboard shortcut list | Mod-/ is document mode's "show Markdown" |
| Mod-Shift-C word count | a count in the toolbar only |
| Smart quotes, `--` to a dash, `(c)` to © | none |
| Style dropdown ("Normal text", "Heading 1"…) | a heading menu with icons |
| Insert table with a size grid, image upload | a fixed 2×2 table; no upload unless configured |
| Page look: a white page on a grey canvas | a column on the app background |
| Document outline | none |
| Print, download | none |

## A. Fixes

- **Replacing a selection** grows the deletion over formatting whose whole text it removes before
  deleting, as Backspace already does, so no empty `****` survives.
- **A toggle on a mixed selection.** Bold over text that is partly bold unwraps the bold inside it,
  then wraps the whole selection. If the whole selection is already bold, it unwraps instead. This
  fixes `toggleWrap` in every mode.
- **Enter on an empty list item** ends the list in document mode: the marker goes, and the line
  becomes a paragraph after a blank line. Backspace on an empty item does the same.
- **Mod-K** runs a new `openLinkEditor` command. It emits a `linkEditor` event carrying the link
  or selection range, and the kit opens its link dialog there. With no selection and no link,
  the dialog inserts the URL as its own text, as Docs does.
- **Word toggles.** In document mode, a toggle with an empty cursor inside a word formats the whole
  word, as Docs and Word do. Between words it stays pending.
- **Undo steps.** Document mode starts a new undo group after a pause or at a word boundary after
  typed text, so undo removes a sentence word by word.

## B. Docs shortcuts

Each runs an existing or new command and is listed in `addMeta`, so menus and the shortcut list
show it.

| Shortcut | Command |
|---|---|
| Mod-\\ | `clearFormatting()`: removes inline formatting in the selection, keeping the text |
| Alt+Shift+5 | `toggleStrike()`, beside the existing Mod-Shift-x |
| Mod-] / Mod-[ | `indent()` / `outdent()`: list items, and quotes by one level |
| Mod-K | `openLinkEditor()` |
| Mod-Shift-C | `openDialog('wordCount')`, an event the kit answers |
| Mod-/ | `openDialog('shortcuts')`, an event the kit answers |
| Mod-Shift-V | paste without formatting. The browser sends plain text, which document mode already keeps literal. A test checks it |

**Decision for you:** document mode's "show Markdown" moves from Mod-/ to Mod-Alt-/, so Mod-/ means
what it means in Docs.

## C. Right-click menu

Core keeps its rule that it positions menus and never draws them.

- **Core:** a `ContextMenu` extension. On `contextmenu` in document mode, it:
  - moves the cursor to the click unless the click is inside the selection, as Docs does
  - calls `preventDefault`
  - places the kit's element at the pointer
  - reports what is under the pointer: the feature node with its fields (from `featureAt`),
    whether the selection is empty, and whether the click is in a table cell, image, link or code
- **Kit:** `ContextMenu` draws Docs' menu from that report.

| Always | When it applies |
|---|---|
| Cut, Copy, Paste, Paste without formatting, Delete | |
| Link… (Mod-K) | on a link: Open link, Remove link |
| Format: bold, italic, strikethrough, code, highlight; Normal text, Heading 1–3; Clear formatting | |
| | in a table: insert row above or below, column left or right; delete row, column, table |
| | on an image: Alt text…, Remove image |
| | in a list: Convert to bullets, numbers or checklist |
| Show Markdown (Mod-Alt-/) | |

Paste and Paste without formatting use the asynchronous clipboard API. Where the browser refuses
it, the menu tells the user the shortcut, as Docs does.

**Decision for you:** the custom menu replaces the browser's, and with it the spelling suggestions.
Docs solves this with its own spellchecker. I recommend Shift+right-click to show the browser's
menu, with a line at the foot of Folio's menu saying so.

## D. Find and replace

- **Core:** `Find` searches the reader's text, not the Markdown. It maps each match back to
  document ranges, so `bold` matches across `**` and a link matches its text, not its URL.
  - It draws matches with `folio-find-match` and the current one with `folio-find-current`.
  - Commands: `findText(query, { caseSensitive, wholeWord })`, `findNext()`, `findPrevious()`,
    `replace(text)` and `replaceAll(text)`.
  - A replacement is written as typed text, so it stays literal and takes the formatting at the
    match.
- **Kit:** a Docs-style find bar at the top right, opened by Mod-F (Mod-H opens the replace row).
  It shows "1 of 3", previous and next, match case, and closes on Escape.

## E. Automatic substitutions

`Autocorrect`, on by default in document mode, as in Docs' Preferences:

- `"` and `'` become curly quotes, by context
- `--` becomes an en dash between spaces, or an em dash between words
- `...` becomes `…`
- `(c)`, `(r)` and `(tm)` become ©, ® and ™
- `->` and `<-` become → and ←

Undo straight after a substitution restores what was typed, as in Docs. None of these apply in
code. The output is plain Unicode, so the Markdown stays portable. A `substitutions` option
replaces or extends the list.

## F. Page and chrome (kit)

- **Page theme:** a `folio-page` look on the template's document area.
  - A grey canvas, and a white page 8.5 inches wide with 1-inch side margins and a shadow.
  - Docs' text sizes: Arial 11pt, with Docs' heading sizes and spacing.
  - Tokens drive it, so dark mode and custom themes keep working.
- **Toolbar in Docs' order:**
  - undo, redo, print
  - the style dropdown
  - bold, italic, strikethrough, code, highlight
  - link, image, table
  - check, bullet and numbered lists; outdent, indent
  - quote, callout, code block
  - clear formatting
  - mode and theme at the end
- **Style dropdown:** Normal text, Title (H1) and Heading 1–5, each drawn in its own style, as Docs
  draws it.
- **Insert menu:**
  - image: upload, or by URL
  - table: a size grid up to 10 × 10
  - divider, math, callout
- **Document outline:** a left panel listing the headings from `$nodes('heading')`. It indents by
  level, highlights the heading the cursor is under, and jumps on click. It is hidden on narrow
  screens.
- **Dialogs:**
  - word count: words, characters, and characters without spaces, for the selection or the document
  - keyboard shortcuts: from the editor's metadata, searchable
- **Image upload:** the template takes an `upload` option and turns `FileHandler` on with it. The
  playground uses object URLs, so nothing leaves the page.
- **Print and download:** print draws the document through `renderToHTML` with a print stylesheet.
  Download saves the Markdown as `.md`.

## G. Tables

- Commands for the grid that core's table already models: `addRowBefore`, `addRowAfter`,
  `addColumnBefore`, `addColumnAfter`, `deleteRow`, `deleteColumn` and `deleteTable`.
- Tab in the last cell adds a row. Arrow keys at the grid's edges leave the table.
- The context menu and the toolbar use these commands.

## Left out: no Markdown form

Fonts, sizes, text and highlight colours, underline, alignment and line spacing are left out. So
are page breaks, headers, footers and page numbers, comments and suggesting mode, image size,
cropping and wrapping, columns, merged cells and list numbering styles.

The style dropdown has no "Subtitle", because Markdown has no subtitle. "Title" is Heading 1.

## Build order

Each phase ends green on `scripts/check`, and its tests are written first.

1. A: fixes.
2. B: shortcuts and the commands behind them.
3. C: the right-click menu.
4. F: page, toolbar, style dropdown, insert menu, dialogs, outline. This is what makes it look like
   Docs.
5. D: find and replace.
6. E: substitutions.
7. G: tables.

## As built

Where the code differs from the design above, and why:

- **The style dropdown has no "Title".** Labelling `#` as "Title" and `##` as "Heading 1" would
  contradict Docs' own shortcuts: Mod-Alt-1 is Heading 1, and Folio binds it to `#`. It would also
  contradict what Markdown tools call those lines. So the dropdown reads Normal text and Heading
  1–6, matching the shortcuts and the file.
- **Docs' "Title" and "Subtitle" have no equivalent.** That is the cost of the decision above.
- **Bold, italic and the other marks follow Docs on a selection in every mode,** not only in
  document mode. `toggleWrap` stays for marks with no syntax node and for empty selections in
  Live mode. Spaces at a selection's edges stay outside the delimiters, and so do the edges of a
  split, so the delimiters still close.
- **Tables already did most of G.** Tab in the last cell adds a row and the arrow keys leave at the
  grid's edges. The new commands are the row and column operations.
- **Print** draws the whole document with `renderToHTML` into a hidden frame that carries the
  page's stylesheets, because the editor draws only what is on screen.
- **The link dialog is the existing link popover,** opened by the `linkEditor` event.
- **Clear formatting** removes marks written the same on both sides (`**`, `*`, `~~`, `==`,
  backticks). Links keep their address, as in Docs, where clear formatting leaves links alone.
