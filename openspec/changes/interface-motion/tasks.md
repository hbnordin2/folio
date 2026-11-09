# Tasks

## 1. Tests first

- [x] 1.1 `packages/ui/test/motion.unit.test.ts` (unit): "every duration is a token", "reduced motion zeroes every duration".
- [x] 1.2 `packages/ui/test/motion.browser.test.tsx` (browser): "the slash menu starts at the caret", "the slash menu is hidden until placed", "a dialog has an entrance", "a menu leaves and is then removed".
- [x] 1.3 `packages/core/test/motion.browser.test.ts` (browser): "a toggled checkbox animates in place", "a click leaves the checkbox checked", "a checkbox drawn checked does not animate", "a moved block is tinted where it landed", "a moved table is tinted", "the tint clears on the next action", "typing does not tint", "typing starts no animation in the text".

## 2. Tokens

- [x] 2.1 Add `--folio-duration-enter`, `--folio-duration-settle` and `--folio-easing-out` to `packages/core/src/style/tokens.css`, with the reduced-motion block.
- [x] 2.2 Replace every literal duration in the style sheets, and remove the selection toolbar's own reduced-motion rule.

## 3. Surfaces

- [x] 3.1 `packages/ui/src/components/slash-menu.tsx` is placed with `left` and `top`, and stays hidden until placed.
- [x] 3.2 Entrances for `.folio-ui-modal`, its backdrop, the link card and the blank page.
- [x] 3.3 Exits on `data-state="closed"` for menus, popovers and tooltips.
- [x] 3.4 Press response on buttons and menu items.

## 4. Document

- [x] 4.1 `updateDOM` on `CheckboxWidget`, and the tick transition.
- [x] 4.2 The moved-block tint in `packages/core/src/extensions/block-commands/`.

## 5. Finish

- [x] 5.1 Try the `/` menu and a block-menu move in the playground.
- [x] 5.2 Run `scripts/check` locally.
