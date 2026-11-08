## MODIFIED Requirements

### Requirement: Syntax without a visible form has a control

Document mode MUST give a way to edit what it never shows: a block's Markdown on request, math on
click, and in the UI kit a link card and a code block's language.

#### Scenario: Showing a block's Markdown

- **WHEN** Mod-Alt-/ is pressed in a paragraph with bold text, and the cursor then leaves the block
- **THEN** the paragraph shows its `**` while the cursor is in it, and hides it again after
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "Mod-Alt-/ shows the Markdown of the block holding the cursor"

#### Scenario: Editing math

- **WHEN** drawn inline math is clicked in document mode
- **THEN** its TeX shows, to edit as Live mode edits it
- **TEST** `packages/math/test/math.browser.test.ts` › "in document mode, a click on drawn math shows its TeX to edit"

#### Scenario: The template's controls

- **WHEN** the Simple Editor opens, a code block's language field is typed into, and the cursor is put in a link
- **THEN** the mode toggle offers Document, Live and Markdown with Document pressed, the fence's language changes, and a card shows the link's address and removes the link
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "starts in document mode, with three modes to choose from"
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "a code block shows its language as a field"
- **TEST** `packages/ui/test/document-mode.browser.test.tsx` › "the link card shows the address of the link at the cursor and removes it"

#### Scenario: Keystrokes reach the rules

- **WHEN** real keystrokes are typed at the end of bold text in document mode
- **THEN** the text continues the bold
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "keystrokes reach the document-mode rules"
