# Tasks

## 1. Tests first

- [x] 1.1 Add the two tests to `packages/core/test/document-mode.browser.test.ts` (browser, Chromium) and the two to `packages/ui/test/slash-menu.browser.test.tsx` (browser, Chromium), named as the spec names them; verify they fail for the expected reasons.

## 2. Core

- [x] 2.1 Add `SlashItem.markdown`, set it on the seven default items, and add `editor.markdownShortcuts` while keeping `packages/core/src/editor/editor.ts` within its line limit; verify the two core tests.
- [x] 2.2 Document both names in `docs/design/api.md`; verify the file names each.

## 3. UI kit

- [x] 3.1 Draw the hint in `slash-menu.tsx` and retake the `slash-menu` screenshots in `packages/ui/test/look.browser.test.tsx`; verify the two kit tests.

## 4. Finish

- [x] 4.1 Check the menu in the playground with the document unchanged afterwards.
- [x] 4.2 Run `scripts/check` locally and verify it passes.

## Workflow follow-up

- Archive the change as the last commit, with `openspec archive slash-menu-hints --yes`.
