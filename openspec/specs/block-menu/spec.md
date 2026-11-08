# block-menu Specification

## Purpose
The actions a Markdown block offers from its handle: changing its type, duplicating, moving, copying and deleting it. Each one is an edit of the Markdown text, and the menu that names them adds no state to the document.

## Requirements

### Requirement: A click on the handle opens the block menu

A press and release on a block's handle without travelling MUST emit `blockMenu` with the block's position and MUST NOT move the block. A press that travels MUST drag as before and MUST NOT emit `blockMenu`.

#### Scenario: Clicking the handle

- **WHEN** the document is `one\n\ntwo`, a `blockMenu` listener is set, and the handle beside `two` is pressed and released in place
- **THEN** the listener gets the position of `two`, and the Markdown is unchanged
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a click on the handle emits blockMenu and moves nothing"

#### Scenario: Dragging the handle

- **WHEN** the handle beside `two` in `one\n\ntwo` is pressed and dragged above `one`
- **THEN** the Markdown is `two\n\none` and no `blockMenu` was emitted
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a drag moves the block and emits no blockMenu"

#### Scenario: A press with a small tremble

- **WHEN** the handle is pressed, the pointer moves 2px, and it is released
- **THEN** `blockMenu` is emitted and the Markdown is unchanged
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a small tremble is still a click"

#### Scenario: The keyboard's way in

- **WHEN** the cursor is in `two` and Mod-. is pressed, and in a second editor nothing listens for `blockMenu`
- **THEN** the listener gets the position of `two`, and in the second editor `openBlockMenu()` returns false
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "Mod-. opens the menu for the cursor's block, and needs a listener"

### Requirement: The block in question is tinted while the menu is open

While a block has the highlight, one rectangle MUST cover exactly the block's lines, including a table or other replaced block. Clearing it MUST remove the rectangle, and neither MUST change the Markdown.

#### Scenario: Tinting a multi-line block

- **WHEN** `highlightBlock` runs for a two-line paragraph, and then for a table, and then with `null`
- **THEN** the tint spans the paragraph's two lines, then the table's box, then is gone, and `getMarkdown()` never changes
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "the tint covers the block, tables included, and writes nothing"

### Requirement: A block can be duplicated

`duplicateBlock(pos)` MUST insert a copy directly after the block and put the cursor in the copy, as one undo step.

#### Scenario: A paragraph

- **WHEN** `duplicateBlock` runs on `one` in `one\n\ntwo`
- **THEN** the Markdown is `one\n\none\n\ntwo`, and one undo restores it
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "duplicates a paragraph"

#### Scenario: A list item with children

- **WHEN** `duplicateBlock` runs on `a` in `- a\n  - b\n- c`
- **THEN** the Markdown is `- a\n  - b\n- a\n  - b\n- c`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "duplicates a list item with its children"

#### Scenario: The last block

- **WHEN** `duplicateBlock` runs on `one`, the only block in the document
- **THEN** the Markdown is `one\n\none`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "duplicates the last block"

### Requirement: A block moves past one neighbour

`moveBlockUp(pos)` and `moveBlockDown(pos)` MUST swap the block with its previous or next neighbour at the same level, and MUST return false with no neighbour there.

#### Scenario: Top-level blocks

- **WHEN** `moveBlockDown` runs on `one` in `one\n\ntwo\n\nthree`, and `moveBlockUp` on `three` in the result
- **THEN** the Markdown is `two\n\none\n\nthree`, and then `two\n\nthree\n\none`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "moves top-level blocks past one neighbour"

#### Scenario: A list item stays in its list

- **WHEN** `moveBlockDown` runs on `a` in `- a\n- b\n\nafter`, and on `b` of the original
- **THEN** the first gives `- b\n- a\n\nafter`, and the second returns false and changes nothing
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a list item moves within its list only"

#### Scenario: The ends of the document

- **WHEN** `can().moveBlockUp` is asked for the first block and `can().moveBlockDown` for the last
- **THEN** both are false
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "no move past the ends"

### Requirement: A block can be deleted

`deleteBlock(pos)` MUST remove the block with the blank lines that separated it, leaving the blocks around it one blank line apart.

#### Scenario: Between two blocks

- **WHEN** `deleteBlock` runs on `two` in `one\n\ntwo\n\nthree`
- **THEN** the Markdown is `one\n\nthree`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "deletes a block between two others"

#### Scenario: The last and the only block

- **WHEN** `deleteBlock` runs on `two` in `one\n\ntwo`, and on `one` in `one`
- **THEN** the Markdown is `one`, and then the empty string
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "deletes the last and the only block"

### Requirement: A text block can be turned into another type

`turnBlockInto(pos, type)` MUST rewrite a paragraph, heading, quote or list item as `type`, keeping its text, and `blockTypeAt` MUST report its current type. It MUST return false for any other block.

#### Scenario: A paragraph to each type

- **WHEN** `turnBlockInto` runs on `one` in `one` for each of `heading2`, `bulletList`, `orderedList`, `taskList`, `blockquote`, `codeBlock` and `callout`
- **THEN** the Markdown is, in turn, `## one`, `- one`, `1. one`, `- [ ] one`, `> one`, a fence around `one`, and `> [!note]\n> one`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "turns a paragraph into each type"

#### Scenario: Back to text

- **WHEN** `turnBlockInto` with `paragraph` runs on each of `## one`, `> one` and `- one`
- **THEN** each gives `one`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "turns each type back to text"

#### Scenario: A two-line paragraph to a heading

- **WHEN** `turnBlockInto` with `heading1` runs on the paragraph `one\ntwo`
- **THEN** the Markdown is `# one two`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a heading joins the paragraph's lines"

#### Scenario: A list item in the middle of a list

- **WHEN** `turnBlockInto` with `paragraph` runs on `b` in `- a\n- b\n- c`
- **THEN** the Markdown is `- a\n\nb\n\n- c`, so that `b` does not continue `a`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a list item leaves its list with blank lines around it"

#### Scenario: A list item with children keeps to list types

- **WHEN** `can().turnBlockInto` is asked for `a` in `- a\n  - b` with `paragraph` and with `orderedList`
- **THEN** the first is false, the second true, and running it gives `1. a\n  - b`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a list item with children keeps to list types"

#### Scenario: A nested list item keeps to list types

- **WHEN** `can().turnBlockInto` is asked for `b` in `- a\n  - b` with `paragraph` and with `orderedList`
- **THEN** the first is false and the second true
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "a nested list item keeps to list types"

#### Scenario: Blocks with no text to convert

- **WHEN** `can().turnBlockInto` is asked for a table, a fenced code block, a callout and a horizontal rule
- **THEN** each is false and `blockTypeAt` is `null`
- **TEST** `packages/core/test/block-commands.browser.test.ts` › "tables, code, callouts and rules do not turn"

### Requirement: The block menu names its actions

The UI kit MUST draw the block menu for `blockMenu`, offer only installed types, tick the current one, disable a move with nowhere to go, clear the tint on close, and return focus to the editor.

#### Scenario: Turning a paragraph into a heading from the menu

- **WHEN** the handle beside a paragraph is clicked, and Turn into then Heading 2 are chosen
- **THEN** the paragraph is `## ` in the Markdown, the menu is closed, no tint shows, and the editor has focus
- **TEST** `packages/ui/test/block-menu.browser.test.tsx` › "Turn into changes the block and closes the menu"

#### Scenario: What the menu offers

- **WHEN** the menu opens on the first paragraph of a document, and on a table
- **THEN** the first shows Text ticked and Move up disabled, and the second has no Turn into but has Duplicate and Delete
- **TEST** `packages/ui/test/block-menu.browser.test.tsx` › "the menu ticks the type and disables what cannot run"

#### Scenario: A blocked clipboard

- **WHEN** Copy is chosen and the browser refuses clipboard access
- **THEN** the block stays as it was and a message names the Mod-c shortcut
- **TEST** `packages/ui/test/block-menu.browser.test.tsx` › "Copy says so when the browser blocks the clipboard"
