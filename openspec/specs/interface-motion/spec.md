# interface-motion Specification

## Purpose
When Folio's interface animates, how surfaces arrive and leave, what acknowledges an action in the document, and how a reader turns all of it off.

## Requirements

### Requirement: The slash menu appears at the caret

The `/` menu MUST NOT be visible anywhere but at the caret, on any frame of its entrance.

#### Scenario: Opening the menu

- **WHEN** `/` is typed on the empty last line of the document `a\n\nb\n\n`
- **THEN** with the entrance held at its first frame, the menu's left and top are within 12 pixels of the caret's left and bottom
- **TEST** `packages/ui/test/motion.browser.test.tsx` › "the slash menu starts at the caret"

#### Scenario: Before the position is known

- **WHEN** the menu has been rendered and its position is not yet computed
- **THEN** its computed `visibility` is `hidden`
- **TEST** `packages/ui/test/motion.browser.test.tsx` › "the slash menu is hidden until placed"

### Requirement: Surfaces arrive and leave

Dialogs and the blank page MUST have an entrance. Menus, popovers and tooltips MUST have an entrance and an exit, and MUST be removed once the exit ends. A menu of the menu bar MUST have no exit.

#### Scenario: A dialog opens

- **WHEN** a `Modal` opens
- **THEN** its panel has a running animation
- **TEST** `packages/ui/test/motion.browser.test.tsx` › "a dialog has an entrance"

#### Scenario: A menu closes

- **WHEN** an open `DropdownMenu` is dismissed with Escape
- **THEN** the menu has a running animation and is still present, and once that animation is finished it is gone from the page
- **TEST** `packages/ui/test/motion.browser.test.tsx` › "a menu leaves and is then removed"

#### Scenario: Going from one menu bar menu to the next

- **WHEN** an item in the menu bar's Format menu is chosen, and File is clicked straight after
- **THEN** the File menu opens and stays open
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "menu items run their features"

### Requirement: A task checkbox animates only when toggled

A task checkbox MUST animate when a person toggles it, and MUST NOT animate when it is drawn for any other reason, such as opening or scrolling.

#### Scenario: Toggling

- **WHEN** the checkbox of `- [ ] a` is clicked
- **THEN** the Markdown is `- [x] a`, the input element is the same one as before, and it has a running transition
- **TEST** `packages/core/test/motion.browser.test.ts` › "a toggled checkbox animates in place"

#### Scenario: A real click

- **WHEN** a person clicks the checkbox of `- [ ] a`
- **THEN** the Markdown is `- [x] a` and the checkbox shows as checked
- **TEST** `packages/core/test/motion.browser.test.ts` › "a click leaves the checkbox checked"

#### Scenario: Opening a checked task

- **WHEN** an editor opens with `- [x] a`
- **THEN** the checkbox and its tick have no running animation or transition
- **TEST** `packages/core/test/motion.browser.test.ts` › "a checkbox drawn checked does not animate"

### Requirement: A moved block shows where it landed

A moved block MUST be tinted briefly at its new position. The tint MUST NOT change the Markdown.

#### Scenario: Moving by command

- **WHEN** `moveBlockDown` runs on `a` in `a\n\nb`
- **THEN** the Markdown is `b\n\na`, and a visible element with the class `folio-block-moved` covers the line `a`
- **TEST** `packages/core/test/motion.browser.test.ts` › "a moved block is tinted where it landed"

#### Scenario: Moving a table

- **WHEN** `moveBlockDown` runs on the table in `| a |\n| - |\n| b |\n\nc`
- **THEN** the Markdown is `c\n\n| a |\n| - |\n| b |`, and a visible element with the class `folio-block-moved` has a height greater than one line
- **TEST** `packages/core/test/motion.browser.test.ts` › "a moved table is tinted"

#### Scenario: The next action clears it

- **WHEN** the block has been moved and the caret then moves
- **THEN** no element with the class `folio-block-moved` is visible
- **TEST** `packages/core/test/motion.browser.test.ts` › "the tint clears on the next action"

#### Scenario: A change that is not a move

- **WHEN** `x` is typed in `a\n\nb`
- **THEN** no element with the class `folio-block-moved` is visible
- **TEST** `packages/core/test/motion.browser.test.ts` › "typing does not tint"

### Requirement: Typing does not animate

Characters, lines and the page MUST NOT animate because of typing.

#### Scenario: Typing a character

- **WHEN** `x` is typed at the end of `a`
- **THEN** no element inside `.cm-content` has a running animation other than revealed syntax
- **TEST** `packages/core/test/motion.browser.test.ts` › "typing starts no animation in the text"

### Requirement: Motion comes from tokens and a reader can turn it off

Every `transition` and `animation` in Folio's style sheets MUST take its duration from a token. Under `prefers-reduced-motion: reduce`, every duration token MUST be `0s`.

#### Scenario: A literal duration

- **WHEN** the style sheets of `packages/core`, `packages/math` and `packages/ui` are read
- **THEN** no `transition` or `animation` declaration holds a literal duration
- **TEST** `packages/ui/test/motion.unit.test.ts` › "every duration is a token"

#### Scenario: Reduced motion

- **WHEN** the style sheets are read
- **THEN** a `prefers-reduced-motion: reduce` block sets each `--folio-duration*` token defined in `tokens.css` to `0s`
- **TEST** `packages/ui/test/motion.unit.test.ts` › "reduced motion zeroes every duration"
