# Proposal: interface motion

## Why

Folio's editing is correct but its interface does not respond with any care. Menus vanish, dialogs snap open, a moved block gives no sign of where it landed, and the `/` menu flies in from the top-left of the window. Motion is also set in three inconsistent ways, and only one element respects a reader's reduced-motion setting.

## What Changes

Motion here means short interface animation. It only ever acknowledges something the person did, and never changes the Markdown.

- The `/` menu appears at the caret from its first frame.
- Dialogs, the link card and the blank page arrive with the same short entrance as menus.
- Menus, popovers and tooltips leave with a short fade instead of vanishing.
- A task checkbox animates its tick when toggled, and not when a document opens or scrolls.
- Toolbar and menu buttons give a slight press response.
- A block moved by drag, keyboard or menu shows a brief tint where it landed.
- Every duration and easing comes from a token, and a reader's reduced-motion setting turns all of it off.

Out of scope:

- Typing, and anything else that moves text while writing. Characters, lines and the page never animate.
- A gliding caret. Google Docs' caret jumps, and Document mode follows Docs.
- Blocks sliding to their new position. Lines are drawn only near the viewport, so a block can leave the drawn range mid-move.
- An exit animation for the `/` menu and the selection toolbar, which close because of typing or selecting and must get out of the way at once, or for the menu bar's menus, which leave at once in Google Docs.
- The animation of mode changes and zoom.

## Capabilities

### New Capabilities

- `interface-motion`: when the interface animates, how it arrives and leaves, and how a reader turns it off.

### Modified Capabilities

None.

## Impact

`packages/core/src/style/` (tokens, checkbox, moved-block tint), `packages/core/src/extensions/list-item.ts`, `packages/core/src/extensions/block-commands/`, `packages/ui/src/styles/ui.css`, `packages/ui/src/components/slash-menu.tsx`, and new tests. No public API changes except new CSS tokens. The Markdown is not affected.
