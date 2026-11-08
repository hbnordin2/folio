# Design: editing a table cell as formatted text

## Context

A cell is a `contenteditable="plaintext-only"` element in `TableWidget` (`packages/core/src/extensions/table/table-widget.ts`). On focus it swaps its drawn content for its raw text, and `table.css` switches it to the monospace font. A contenteditable holding plain text cannot hide syntax, so Document mode's rules cannot apply to it.

Commands run on `editor.view`. CodeMirror leaves events inside a widget alone, so Mod-B in a cell does nothing, and a toolbar Bold formats the main selection, which is elsewhere in the document.

## Goals / Non-Goals

**Goals:** a cell in use obeys the same drawing, typing and cursor rules as the text around it, using the code that already implements them. At most one extra editor exists. See `proposal.md` for what is out of scope.

**Non-Goals:** any change to the Markdown a table writes, or to drawing at rest (`render-inline.ts`). A custom `Mark.create` mark is drawn at rest only as plain text today, so such a mark gains its style while the cell is in use; making the rest drawing share the preview handlers is separate work.

## Decisions

### 1. One nested CodeMirror for the cell in use

The *cell editor* is an `EditorView` whose document is the cell's text (with `\|` already unescaped), mounted inside the cell while it is in use. It is destroyed when the cell is left, and the cell is drawn by `renderInline` again. Obsidian's table editor is built this way.

It reuses `previewEngine` and `documentMode` as they are, so Document mode's atomic syntax, typed-text rules, pending marks and paste apply without a second implementation.

*Alternatives.* Drawing formatted text in the contenteditable and mapping positions by hand would reimplement all of Document mode. Drawing table rows in the main view with hidden pipes cannot give a column grid. One editor per cell costs thousands of views on a large table.

### 2. The cell's grammar is inline only

A GFM cell cannot hold a heading or a list, so `# x` in a cell is text. The cell editor's language is the editor's Markdown syntax with every block parser removed, keeping inline parsers, including those from extensions. A transaction filter turns line breaks into spaces.

### 3. Each edit writes through the existing path

The cell editor's update listener calls the existing rewrite (`#mutate`, exported as a function), so one transaction replaces the table's pipe text. The reverse direction is `updateDOM`: when the model's text differs from the cell editor's document (undo, or a collaborator), it applies the minimal differing range, tagged with an annotation that the listener skips. The caret therefore stays put, and a write cannot loop.

Undo stays on the main history. The cell editor has none.

### 4. A press is forwarded to the cell editor

The widget's cells stop being contenteditable. A new `ViewPlugin`, `table-cell-editor.ts`, listens natively on the editor (it has `editor` from `addCodeMirrorExtensions`, which `addPreview` does not). On a primary-button `mousedown` on a cell not in use, it prevents the default, mounts the cell editor, and dispatches a copy of the event at the new `contentDOM`. CodeMirror's own mouse handling then places the caret from the coordinates, tracks a drag, and counts clicks. Later presses reach it directly.

Keyboard entry (`focusCell`, Tab, Enter) uses `tabindex="-1"` on the cell: `focusin` mounts the editor with the caret at the end, as today.

### 5. The main selection sits on the table

Entering a cell sets the main selection to the table's start. A selection there touches nothing visible, because the table is one atomic widget, and it gives the rest of the system a truthful answer: `isActive('table')` is true, the outline highlights the right section, and the widget stays in the viewport.

### 6. Commands choose a target, tagged `inline`

An `inline(command)` tag marks a command that acts on inline text: every `Mark.create` toggle, `setLink`, `unsetLink`, `openLinkEditor`, `insertMarkdown` and clear formatting. While an inline editor is set, a tagged command runs against it. Everything else runs on the main document as today: `setMarkdown`, undo, and the table commands, which take their cell as an argument.

`chain()` keeps one builder per target and commits the cell's first, so a chain never mixes states. A chain that touches both is two transactions, which no built-in chain does. `focusNow` focuses the inline editor when one is set, so `chain().focus().toggleBold()` keeps the caret in the cell. `isActive` and `getAttributes` read the inline editor's state for syntax nodes, and `editor.state` stays the document.

### 7. Block commands refuse on position

The block helpers (`setLinePrefix`, `togglePrefix`, `insertBlock`, `wrapLinesSpec` callers, and `definition/node.ts`) return false when the selection is inside a `Table` node. With decision 5 this covers a cell without naming cells, and it also stops `toggleHeading` from corrupting pipe text in Source mode. The toolbar already disables through `can()`.

*Alternative.* A list of refused commands would miss every third-party command and need maintaining. A third-party block command that does not use the helpers is not refused, and would act at the table's start.

A table stores a cell trimmed, so `updateDOM` does not treat a space just typed at a cell's edge as a difference; otherwise a space could not be typed between two words.

### 8. Shortcuts: `Mod-` bindings only

The cell editor's keymap is, in order: the table's keys (Tab, Enter, arrows, Escape, Mod-z), then every extension binding whose key starts with `Mod-`. These call `editor.commands`, so they route by decision 6, and decision 7 refuses the block ones. Plain keys such as Backspace and Enter from list extensions never run, because they would act on the main selection. Other `addCodeMirrorExtensions` output is not installed in the cell editor.

### 9. Staying in use across menus

The edit ends when focus reaches the main content or another cell, on Escape, on a mode change, and when the widget is destroyed. It does not end when focus leaves the editor, because Radix menus and the link dialog take focus and return it. The main editor's selection survives the same way. The ring uses `:focus-within`, and the cell carries `data-editing` while in use, which `table-controls.ts` reads in place of `:focus`.

### New public names

| Name | Why |
|---|---|
| `editor.inlineEditor` (read-only, `EditorView \| null`) | No TipTap equivalent: ProseMirror has one view. Folio's cell needs a second, and UI that positions against the caret must find it. |
| `editor.setInlineEditor(view \| null)` | Lets an extension register it, so the kernel names no table (rule 9). |
| `editor.inlineEditorExtensions()` | What a nested editor needs to edit inline Markdown as this editor does: its grammar, mode and shortcuts. Lets the extension build the view without the kernel knowing tables. |
| `inline(command)` | Marks a command as acting on inline text. A TipTap command has one document, so has no such need. Kept on the command itself so `addCommands` keeps TipTap's shape. |
| `.folio-table-cell[data-editing]` | Style hook for the cell in use. |

`contenteditable` leaves `.folio-table-cell` and `tabindex="-1"` arrives.

## Risks / Trade-offs

- [CodeMirror may treat the forwarded `mousedown` differently from a real one.] → Its handlers do not check `isTrusted`, and the two pointer scenarios in the spec prove it. If they fail, the fallback is mounting on `pointerover`, so the real press lands in the editor.
- [The outer CodeMirror could react to DOM changes or selection inside the nested one.] → Widgets ignore mutations and `ignoreEvent` stays true; the outer view only touches the DOM selection when its own `contentDOM` has focus. Tests assert the caret stays in the cell across a table rewrite.
- [A cell editor is heavier than a contenteditable.] → There is only one, created on entry. The grammar is built once per extension set.
- [`Mod-` shortcuts from third-party extensions run in a cell.] → Those that act at the selection see the table's start. This is the same limit as decision 7.

## Migration Plan

No document changes. One existing test specifying raw Markdown on focus is rewritten, as named in `proposal.md`. `editor.state` and `editor.view` keep their meaning.
