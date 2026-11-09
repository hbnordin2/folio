# Tasks

## 1. Tests first

- [x] 1.1 Write the five `TitleFirst` tests in `packages/core/test/title-first.browser.test.ts` (browser, Chromium), named as the spec names them; verify they fail for the expected reason.
- [x] 1.2 Write the nine blank page tests in `packages/ui/test/blank-page.browser.test.tsx` (browser, Chromium), named as the spec names them; verify they fail for the expected reason.

## 2. Core

- [x] 2.1 Add `TitleFirst` in `packages/core/src/extensions/title-first.ts` and export it from `packages/core/src/index.ts`; verify the five core tests pass.
- [x] 2.2 Document `TitleFirst` in `docs/design/api.md`; verify the file names it.

## 3. UI kit

- [x] 3.1 Add `Starter` and `defaultStarters` in `packages/ui/src/components/starters.ts`; verify "every default starter is plain Markdown".
- [x] 3.2 Add `BlankPage` in `packages/ui/src/components/blank-page.tsx`, list it in `packages/ui/registry.json`, and export the new names from `packages/ui/src/index.ts`; verify the registry test passes.
- [x] 3.3 Install `TitleFirst`, the title prompt, `BlankPage` and the `starters` prop in `packages/ui/src/templates/simple-editor/simple-editor.tsx`, with the styles in `simple-editor.css` and `styles/ui.css`, within the file and function line limits; verify the nine kit tests pass.
- [x] 3.4 Add blank page screenshots, light and dark, to `packages/ui/test/look.browser.test.tsx`; verify they pass on a second run.
- [x] 3.5 Document `BlankPage`, `Starter`, `defaultStarters` and `starters` in `docs/design/api.md`; verify the file names each.

## 4. Finish

- [x] 4.1 In the playground with an empty document, check the page at desktop and phone widths, type a title, choose a starter, undo it, and press Tab to see whether the chips take focus; restore the saved playground document and verify it is byte for byte the same.
- [x] 4.2 Run `scripts/check` locally and verify it passes.

## Workflow follow-up

- Archive the change as the last commit, with `openspec archive blank-page-starters --yes`.
