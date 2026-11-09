# Tasks

## 1. Tests first

- [ ] 1.1 `packages/core/test/blank-lines.browser.test.ts` (browser): one test per scenario in `specs/document-mode/spec.md`, named after it, and the two property tests with fast-check.

## 2. The rule

- [ ] 2.1 `packages/core/src/document/blank-lines.ts`: breaks, empty paragraphs, and the edits that add and remove a blank line. `isSeparator` moves here and skips blank-keeping blocks.

## 3. Drawing

- [ ] 3.1 `folio-empty-paragraph` in `packages/core/src/preview/preview-plugin.ts` and `packages/core/src/style/base.css`.

## 4. Keys

- [ ] 4.1 Backspace and Delete around empty paragraphs in `packages/core/src/document/keys.ts`.
- [ ] 4.2 Typing in `packages/core/src/document/typing.ts`, and emptying a line through Backspace, Delete and selection deletion.
- [ ] 4.3 Formatted paste in `packages/core/src/document/clipboard.ts`.
- [ ] 4.4 Up, Down, Shift+Up and Shift+Down in `packages/core/src/document/document-mode.ts`.

## 5. Finish

- [ ] 5.1 Try the original sequence in the playground: Enter, Enter, Space, Backspace, and the arrow keys.
- [ ] 5.2 Run `scripts/check` locally.
