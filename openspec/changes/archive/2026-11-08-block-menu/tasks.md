# Tasks

## 1. Tests first

- [x] 1.1 Write `packages/core/test/block-commands.browser.test.ts` (browser, Chromium) with one test per core scenario, named as the spec names them; verify they fail for the expected reasons.
- [x] 1.2 Write `packages/ui/test/block-menu.browser.test.tsx` (browser, Chromium) with one test per kit scenario; verify they fail for the expected reasons.

## 2. Core

- [x] 2.1 Move `blockAt`, `dropTargets` and `moveBlockSpec` to `packages/core/src/helpers/blocks.ts`; verify `packages/core/test/syntax.unit.test.ts` and `pnpm exec archangel check` pass.
- [x] 2.2 Add the 4px threshold, the `blockMenu` event and `onBlockMenu`; verify the click, drag and tremble tests.
- [x] 2.3 Add `BlockCommands` with `duplicateBlock`, `moveBlockUp`, `moveBlockDown` and `deleteBlock`, and the shortcuts; add it to the StarterKit; verify the duplicate, move and delete tests.
- [x] 2.4 Add `turnBlockInto`, `BlockType` and `blockTypeAt`; verify the turn tests.
- [x] 2.5 Add `highlightBlock`, the tint plugin and its CSS, and `openBlockMenu`; verify the tint and Mod-. tests.
- [x] 2.6 Document the new names in `docs/design/api.md`; verify the file names each.

## 3. UI kit

- [x] 3.1 Add `onCloseAutoFocus` to `DropdownMenuContent`, and `block-menu.tsx`, to the template and `packages/ui/registry.json`; verify the three kit tests and the registry test.

## 4. Finish

- [x] 4.1 Check clicking the handle, Turn into and Duplicate in the playground, in both themes, with the document unchanged afterwards; add light and dark `block-menu` screenshots to `packages/ui/test/look.browser.test.tsx`.
- [x] 4.2 Run `scripts/check` locally and verify it passes.

## Workflow follow-up

- Archive the change as the last commit, with `openspec archive block-menu --yes`.
