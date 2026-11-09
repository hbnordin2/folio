# Design: interface motion

## Context

See `proposal.md` for why. The current state, read from the code:

- `--folio-duration-short`, `--folio-duration` and `--folio-easing` exist in `packages/core/src/style/tokens.css`, but `packages/ui/src/styles/ui.css` also hard-codes `120ms` and `150ms` with its own curve, and the checkbox in `packages/core/src/style/base.css` hard-codes `80ms`.
- The only `prefers-reduced-motion` rule covers the selection toolbar.
- `folio-ui-in` animates `transform`. The `/` menu is placed by an inline `transform: translate(...)` from Floating UI. A CSS animation overrides the inline value, so the menu travels from the window's origin to the caret while it fades in. Radix menus are unaffected because Radix places a wrapper around them.
- The menu is also rendered before its position is known, at `translate(0, 0)`.
- `CheckboxWidget` in `packages/core/src/extensions/list-item.ts` has no `updateDOM`, so toggling replaces the input and its existing colour transition never plays.

## Goals / Non-Goals

**Goals:** the behaviour in `specs/interface-motion/spec.md`, one set of tokens, and verdicts that do not depend on time.

**Non-Goals:** those listed as out of scope in the proposal.

## Decisions

### Entrances use `scale` and `translate`, never `transform`

`folio-ui-in` animates the individual `scale` property, which composes with an inline `transform` instead of replacing it. This is what the selection toolbar already does with `translate`. Alternative: a wrapper element around the `/` menu; it adds DOM to solve what one property solves.

### The `/` menu stays hidden until it is placed

The menu uses Floating UI's `isPositioned`: `visibility: hidden` until then, with the entrance animation starting only once it is true. Alternative: compute the position synchronously; Floating UI's computation is asynchronous.

### Reduced motion is one rule that zeroes the tokens

A `prefers-reduced-motion: reduce` block in `tokens.css` sets every duration token to `0s`, and the selection toolbar's own rule is removed. A unit test reads the style sheets and fails on a literal duration in any `transition` or `animation`, so the single rule stays sufficient. Radix waits for `animationend` before unmounting; a `0s` animation still fires it. Alternative: a media query per element; that is the arrangement that left all but one uncovered.

### Exits are Radix's `data-state="closed"`

Radix keeps closed content mounted until its animation ends, so an exit is CSS only. The `/` menu, the selection toolbar and `Modal` have no such mechanism. The first two should leave at once anyway (see the proposal). `Modal` gets an entrance only; an exit would need delayed unmounting and focus return for a 100 ms effect.

### The tick animates through `updateDOM`

`CheckboxWidget` gains `updateDOM`, which sets `checked` and the label on the existing input, so CSS transitions run on a toggle. A widget drawn fresh, on opening or scrolling, starts in its final state, so nothing animates. The tick is always present and goes from `scale: 0.6; opacity: 0` to full. The `mousedown` handler reads `box.checked` instead of the widget's `this.checked`, which would otherwise go stale.

### The moved-block tint lives in `BlockCommands`

A state field beside `block-highlight.ts` watches transactions with the user events `move.line` and `move.drop`, and takes the moved range from the change that inserts text. It draws one line decoration per line, with a tint that fades through a CSS animation, and clears on the next transaction. It is view state, like the existing block highlight, and is absent from the Markdown. `BlockCommands` is in `StarterKit`; a drop with `DragHandle` but no `BlockCommands` gets no tint. Alternative: a separate extension; it would hold one field and need installing beside the other two.

### Public names

New CSS tokens, following the existing `--folio-duration*` and `--folio-easing` names, with no TipTap equivalent because TipTap ships no animation tokens:

- `--folio-duration-enter`: 150 ms, surfaces arriving.
- `--folio-duration-settle`: 800 ms, the moved-block tint.
- `--folio-easing-out`: `cubic-bezier(0.16, 1, 0.3, 1)`, the curve `ui.css` hard-codes today.

New internal CSS class: `folio-block-moved`. No exports, options, commands or events are added.

## Risks / Trade-offs

- Screenshot tests may catch an animation in flight. Mitigation: the affected screenshots wait for `getAnimations()` to finish.
- `:active` scale on buttons could disturb a tooltip anchor. `scale` is 0.97 at most and does not change layout.
- A tint on a very long moved block fades across all of its drawn lines. This is accepted.

## Migration Plan

None. New tokens have defaults.

## Open Questions

None.
