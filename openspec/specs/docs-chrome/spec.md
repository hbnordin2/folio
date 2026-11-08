# docs-chrome Specification

## Purpose
Google Docs' chrome in the template: a menu bar and a toolbar holding Docs' controls in Docs' order,
with paint format, zoom, menu search and the live word count, and only what Markdown can carry.

## Requirements

### Requirement: A menu bar in Docs' order

The Simple Editor MUST show a menu bar with File, Edit, View, Insert, Format, Tools and Help, holding
Docs' items that Markdown can carry. An item MUST NOT show when its feature is not installed.

#### Scenario: Running items from the menus

- **WHEN** Format › Text › Strikethrough is chosen with a word selected, and File › Download › Web page is chosen
- **THEN** the word is wrapped in `~~`, and the downloaded file holds `renderToHTML`'s output for the document
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "menu items run their features"

#### Scenario: Missing features

- **WHEN** the Simple Editor runs with the StarterKit's `table` turned off
- **THEN** the Insert menu has no Table item
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "a missing extension hides its item"

#### Scenario: Preferences

- **WHEN** "Use smart quotes and dashes" is turned off in Tools › Preferences and `"` is typed
- **THEN** the quote stays straight
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "preferences switch smart quotes off"

#### Scenario: Searching and hiding the menus

- **WHEN** Alt+/ is pressed, "strike" is typed and Enter pressed with a word selected, and then Ctrl+Shift+F is pressed
- **THEN** the word is struck through, and the menu bar is hidden
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "the menu search runs an item, and Ctrl+Shift+F hides the menus"

### Requirement: A toolbar with only Docs' controls

The toolbar MUST hold, in order:

- search the menus, undo, redo, print, paint format, zoom
- style
- bold, italic, highlight
- link, image
- checklist, bullets, numbers, decrease indent, increase indent
- clear formatting
- on the right, the mode menu and the hide-menus button

Groups that don't fit MUST move into a "More" menu.

#### Scenario: Docs' order

- **WHEN** the Simple Editor is 1440px wide
- **THEN** the toolbar's controls are named in the order above, and none of strikethrough, code, quote, callout, code block, word count, theme or download is among them
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "the toolbar holds Docs' controls in Docs' order"

#### Scenario: Overflow

- **WHEN** the Simple Editor is 600px wide and "More" › "Numbered list" is chosen
- **THEN** the list buttons are in the "More" menu, and the line becomes a numbered list
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "controls that do not fit move into More and still work"

### Requirement: Paint format

`FormatPainter` MUST copy the selection's inline marks (bold, italic, strikethrough, highlight,
code) and its block style. It MUST apply them in one undoable step to the next selection, and MUST
stop after one apply unless it is sticky.

#### Scenario: Painting once

- **WHEN** the painter starts on bold text in a level-2 heading, and `plain` in a paragraph is then selected
- **THEN** `plain` is bold, its line is a level-2 heading, the painter is off, and one undo restores the paragraph
- **TEST** `packages/core/test/format-painter.browser.test.ts` › "paints marks and block style once, in one undo step"

#### Scenario: Copy and paste text formatting

- **WHEN** Mod-Alt-c is pressed with italic text selected, and Mod-Alt-v with a plain word selected
- **THEN** the plain word is italic
- **TEST** `packages/core/test/format-painter.browser.test.ts` › "Mod-Alt-c and Mod-Alt-v copy and paste text formatting"

#### Scenario: Sticky painting and links

- **WHEN** a sticky painter starts on a bold link, two words are selected in turn, and Escape is pressed
- **THEN** both words are bold and neither is a link, and the painter is off
- **TEST** `packages/core/test/format-painter.browser.test.ts` › "a sticky painter applies until Escape and never copies links"

### Requirement: Zoom

Zoom MUST scale the page's width, margins and text by the chosen factor without storing anything,
and the cursor MUST land where a click lands.

#### Scenario: Zooming in

- **WHEN** zoom is set to 150% and a word on the page is clicked
- **THEN** the sheet is 1.5 times its width at 100%, the cursor is inside that word, and the Markdown is unchanged
- **TEST** `packages/ui/test/zoom.browser.test.tsx` › "zoom scales the page and clicks still land"

### Requirement: Word count while typing

The word count dialog MUST offer "Display word count while typing". When it is checked, a count MUST
show on the page and follow typing.

#### Scenario: The live count

- **WHEN** the option is checked and a word is typed
- **THEN** the count on the page goes up by one
- **TEST** `packages/ui/test/menu-bar.browser.test.tsx` › "the word count can show while typing"
