# Proposal: table controls people can understand

## Why

Hovering a table draws every control it has, all at once. The sample's 3 × 3 table shows nine: an
alignment glyph and a × for each column, a × for each body row, and two full-length + bars. On
2026-11-08, hovering that table in the playground showed these faults:

- **Controls overlap each other.** The row × buttons and the add-column bar share the right gutter.
- **Controls cover the document.** The column controls sit over the heading above the table, and
  the add-row bar sits over the paragraph below it. Neither has space of its own.
- **Nothing says what it does.** `⇤`, `↔`, `⇥` and `×` have only a native tooltip, and the
  alignment glyph cycles through three states on click.
- **One click destroys.** A × deletes a row or a column at once, right beside the other controls.

## What Changes

- **Nothing shows at rest, and little shows on use.** The row and column under the pointer, or
  holding the cursor, each get one small handle. There are no per-column or per-row button sets.
- **A handle opens a menu with words:** Insert column left, Align centre, Delete column, and so on.
  Insert and delete stop being one-click glyphs.
- **The right-click menu offers the same actions,** and gains column alignment.
- **Adding stays one click.** One + for a row appears when the pointer is on the last row, and one
  + for a column when it is on the last column, each with a label.
- **Every control stays inside the table's own box,** which reserves room for them, so none can
  cover text. A layout test holds this.

## Not in this change

- **Editing a cell still shows its raw Markdown** (`**bold**`, in a monospace font), even in
  Document mode. That is a fault, but a separate one: fixing it means rich editing inside cells.
- Docs' Format › Table submenu, column resizing and row dragging. GFM cannot store a column width.

## Impact

- **Core:**
  - `extensions/table/table-widget.ts`, `table-overlays.ts` and `style/table.css`
  - a `setColumnAlign` command in `table-commands.ts`
  - a `tableMenu` event
- **UI kit:** `context-menu.tsx`, whose table items are shared with a new `table-menu.tsx`.
- **Behaviour for core-only hosts:** with no `tableMenu` listener, handles are not drawn. The + buttons
  and the table commands remain.
