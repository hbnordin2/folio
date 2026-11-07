# Tasks

## 1. Tests first

- [x] 1.1 `packages/core/test/layout.browser.test.ts` (browser): one test per scenario in `specs/live-preview-layout/spec.md`.
- [x] 1.2 `packages/core/test/look.browser.test.ts` (browser): fixtures per block type, screenshots in light and dark.

## 2. Tokens and typography

- [x] 2.1 Rewrite `packages/core/src/style.css` tokens and rules to TipTap's Simple Editor measurements.
- [x] 2.2 Update `packages/math/src/style.css` and the playground stylesheet to the same tokens.

## 3. Layout

- [x] 3.1 Gutter-hung markers for headings, quotes and callouts.
- [x] 3.2 Gap lines owned by the core.
- [x] 3.3 Depth, hanging lines and the marker slot for bullet, ordered and task lists.

## 4. Blocks

- [x] 4.1 Code block: light block, language and copy pill, compact fence lines.
- [x] 4.2 Callouts with SVG icons; quieter raw-HTML flag; image selection outline.
- [x] 4.3 Table controls in an overlay.

## 5. Finish

- [x] 5.1 Side-by-side review images against TipTap's Simple Editor.
- [x] 5.2 Run `scripts/check` locally.
- [ ] 5.3 Render the Linux reference screenshots with `scripts/screenshots` (needs a working Docker) before the first push.
