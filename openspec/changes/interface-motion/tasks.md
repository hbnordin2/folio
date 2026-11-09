# Tasks

## 1. Tests first

- [ ] 1.1 `packages/ui/test/motion.unit.test.ts` (unit): "every duration is a token", "reduced motion zeroes every duration".
- [ ] 1.2 `packages/ui/test/motion.browser.test.tsx` (browser): "the slash menu starts at the caret", "the slash menu is hidden until placed", "a dialog has an entrance", "a menu leaves and is then removed".
- [ ] 1.3 `packages/core/test/motion.browser.test.ts` (browser): "a toggled checkbox animates in place", "a checkbox drawn checked does not animate", "a moved block is tinted where it landed", "the tint clears on the next action", "typing does not tint", "typing starts no animation in the text".

## 2. Tokens

- [ ] 2.1 Add `--folio-duration-enter`, `--folio-duration-settle` and `--folio-easing-out` to `packages/core/src/style/tokens.css`, with the reduced-motion block.
- [ ] 2.2 Replace every literal duration in the style sheets, and remove the selection toolbar's own reduced-motion rule.

## 3. Surfaces

- [ ] 3.1 `folio-ui-in` animates `scale`; `packages/ui/src/components/slash-menu.tsx` stays hidden until placed.
- [ ] 3.2 Entrances for `.folio-ui-modal`, its backdrop, the link card and the blank page.
- [ ] 3.3 Exits on `data-state="closed"` for menus, popovers and tooltips.
- [ ] 3.4 Press response on buttons and menu items.

## 4. Document

- [ ] 4.1 `updateDOM` on `CheckboxWidget`, and the tick transition.
- [ ] 4.2 The moved-block tint in `packages/core/src/extensions/block-commands/`.

## 5. Finish

- [ ] 5.1 Try each motion in the playground in light and dark.
- [ ] 5.2 Run `scripts/check` locally.
