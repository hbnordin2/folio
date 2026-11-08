# Tasks

## 1. Tests first

- [x] 1.1 Write `packages/core/test/marks-across-lines.browser.test.ts` and `packages/core/test/bubble-menu.browser.test.ts` (browser, Chromium) with one test per scenario, named as the spec names them; verify they fail for the expected reasons.
- [x] 1.2 Write `packages/ui/test/selection-toolbar.browser.test.tsx` (browser, Chromium) with one test per scenario; verify they fail for the expected reasons.

## 2. Core

- [x] 2.1 Add `toggleMarkLines` and route selections over several lines to it from `Mark.create`; verify the marks-across-lines tests and the existing document-mode tests.
- [x] 2.2 Hold a `BubbleMenu` back while the pointer is pressed, and re-evaluate on release; verify the two bubble-menu pointer tests and `packages/core/test/preview.browser.test.ts`.
- [x] 2.3 Make the bubble menu follow the inline editor and `selectionUpdate`; verify the cell test.

## 3. UI kit

- [x] 3.1 Make `useLink` read the inline editor, export `LinkEditor` within the kit, and hide the link card in a cell; verify `packages/ui/test/document-mode.browser.test.tsx`.
- [x] 3.2 Add `selection-toolbar.tsx`, its styles, the template entry and `packages/ui/registry.json`; verify the kit tests and the registry test.

## 4. Finish

- [x] 4.1 Add light and dark `selection-toolbar` screenshots to `packages/ui/test/look.browser.test.tsx`, and check a real drag, Bold and Link in the playground with the document unchanged afterwards.
- [x] 4.2 Run `scripts/check` locally and verify it passes.

## Workflow follow-up

- Archive the change as the last commit, with `openspec archive selection-toolbar --yes`.
