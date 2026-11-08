# Tasks

## 1. Tests first

- [x] 1.1 Write `packages/core/test/table-cell-editing.browser.test.ts` (browser, Chromium) with one test per scenario, named as the spec names them, using real pointer and keyboard input and the stylesheet import; verify they fail for the expected reasons.
- [x] 1.2 Rewrite "typing in a cell rewrites the pipe table, and the cell shows no syntax" in `packages/core/test/preview.browser.test.ts` (browser); verify it fails against the old cell.

## 2. Kernel

- [x] 2.1 Add `editor.inlineEditor`, `editor.setInlineEditor()` and the `inline()` tag; route `commands`, `chain`, `can`, `focusNow`, `isActive` and `getAttributes`, with a builder per target; verify with the "focus chain" and "Mod-B" tests.
- [x] 2.2 Tag every `Mark.create` toggle, the link commands, `insertMarkdown` and clear formatting; verify the "toggle with nothing selected" and "link dialog" tests.
- [x] 2.3 Make the block helpers and `definition/node.ts` refuse inside a `Table`; verify "block commands refuse in a cell" and the existing `packages/core/test` suite.
- [x] 2.4 Make `copySelection` take a view; verify by copying from a cell in the "document mode" test.

## 3. Cell editor

- [x] 3.1 Add `table-cell-editor.ts`: mount and unmount, inline-only grammar, line-break filter, keymap, and write-through with the skip annotation; verify the typing, pipe, undo and "writes nothing" tests.
- [x] 3.2 Remove `contentEditable` and the focus swap from `table-widget.ts`, forward presses, and enter by keyboard; verify the pointer and Tab tests.
- [x] 3.3 Set the main selection on entry, and end the edit per decision 9; verify "one cell is in use", "read-only" and "changing mode".
- [x] 3.4 Replace the monospace rule in `style/table.css` with the nested editor's reset and `:focus-within` ring; read `data-editing` in `table-controls.ts`; verify "clicking a cell changes neither its font nor its box" and the existing `table-controls.browser.test.ts`.
- [x] 3.5 Document `inlineEditor`, `setInlineEditor` and `inline()` in `docs/design/api.md`; verify the file names each.

## 4. Finish

- [x] 4.1 Retake any changed table screenshots and check clicking, typing and Bold in a cell in the playground in document and live modes.
- [x] 4.2 Run `scripts/check` locally and verify it passes.

## Workflow follow-up

- Archive the change as the last commit, with `openspec archive table-cell-editing --yes`.
