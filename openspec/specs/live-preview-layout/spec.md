# live-preview-layout Specification

## Purpose
Live preview layout keeps the text column still while Markdown syntax is revealed and hidden, and
takes block spacing from the stylesheet rather than from how many blank lines the author typed.

## Requirements

### Requirement: Revealing a block marker does not move the text

When the cursor enters a heading, quote or list line, the line's block marker MUST appear without
changing the horizontal position of the text that follows it.

#### Scenario: Heading marker appears in the gutter

- **WHEN** the document is `## Title` and the cursor moves onto the line
- **THEN** `## ` becomes visible and the first character of `Title` keeps its horizontal position
- **TEST** `packages/core/test/layout.browser.test.ts` › "a revealed heading marker leaves the text in place"

#### Scenario: List marker swaps without moving the text

- **WHEN** the document is `- item` and the cursor moves onto the line
- **THEN** the bullet is replaced by `- ` in the same slot and `item` keeps its horizontal position
- **TEST** `packages/core/test/layout.browser.test.ts` › "a revealed list marker leaves the text in place"

### Requirement: Blank lines between blocks draw as gaps

A blank line between two blocks MUST draw shorter than a line of text, unless the focused editor has
the cursor on it, in which case it MUST draw at full line height.

#### Scenario: A blank line is short

- **WHEN** the document is `a\n\nb` and the cursor is on `a`
- **THEN** the blank line is shorter than the line holding `a`
- **TEST** `packages/core/test/layout.browser.test.ts` › "a blank line between blocks is a short gap"

#### Scenario: The cursor's blank line is full height

- **WHEN** the cursor moves onto the blank line
- **THEN** the blank line is as tall as the line holding `a`
- **TEST** `packages/core/test/layout.browser.test.ts` › "the blank line holding the cursor is full height"

### Requirement: List lines hang at their depth

Every line of a list item MUST start its text at the same horizontal position, set by the item's
depth, whether the line is the item's first line or a later one.

#### Scenario: Nested item text is indented by depth

- **WHEN** the document is `- a\n  - b`
- **THEN** the text `b` starts to the right of the text `a`
- **TEST** `packages/core/test/layout.browser.test.ts` › "a nested item starts one level further in"

#### Scenario: A wrapped list line hangs under the text

- **WHEN** a list item's text wraps onto a second visual line
- **THEN** the second visual line starts at the same horizontal position as the item's text, not under its bullet
- **TEST** `packages/core/test/layout.browser.test.ts` › "a wrapped list line hangs under its text"

### Requirement: Widgets reserve no space for their controls

A table MUST NOT reserve layout space for controls that show only on hover.

#### Scenario: The table starts where its block starts

- **WHEN** the document is a GFM table and the pointer is elsewhere
- **THEN** the table's first row starts at the top of the table's block
- **TEST** `packages/core/test/layout.browser.test.ts` › "a table reserves no space for its hover controls"

### Requirement: The look of each block type is held by screenshots

Each block type MUST have a fixture document whose rendering in light and dark is compared against a
reviewed screenshot.

#### Scenario: A changed rendering fails the comparison

- **WHEN** a change alters how a block type renders
- **THEN** the screenshot comparison for that block type fails until the new screenshot is reviewed and accepted
- **TEST** `packages/core/test/look.browser.test.ts` › "renders each block type as reviewed"
