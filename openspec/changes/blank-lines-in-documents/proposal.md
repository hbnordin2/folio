# Proposal: one rule for blank lines in Document mode

## Why

In Document mode a blank line in the Markdown means one of two things: the first after a block is the break between blocks, and any others are empty paragraphs. Enter, Backspace, Delete, typing, paste and the arrow keys each decide this separately and disagree. So the caret lands inside a gap or loses its column, text below moves when nothing above changed, empty paragraphs appear and vanish, and Backspace can merge two paragraphs in the Markdown while they still look separate.

## What Changes

One rule, which every key follows. A **break** is the first blank line after a line with text. An **empty paragraph** is any other blank line.

- The caret never rests on a break, and removing an empty paragraph puts it at the end of the text above, in one key press.
- An empty paragraph takes the same height as a paragraph with text and the break below it, so typing on one moves nothing.
- Typing on an empty paragraph adds exactly the one blank line that keeps it separate, and leaves other empty paragraphs alone. Deleting that text takes the blank line away again.
- Spaces typed on an empty paragraph add no line.
- Backspace at the start of a paragraph, and Delete at the end of one, remove an adjacent empty paragraph instead of joining text across it.
- Up and Down cross a break and keep the column.
- Pasted formatted text on an empty paragraph stays separate from the text below.
- A blank line inside a code block is an ordinary line, which the caret can land on.

Out of scope:

- Live mode, where syntax is shown and a blank line is plain text. Its 6-pixel growth when the caret enters a blank line stays.
- Rewriting a document's blank lines when it opens. An unedited document still saves byte for byte.
- Text entered through an input method (IME) on an empty paragraph directly above a block, which goes through the browser's composition and is not separated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `document-mode`: blank lines have one meaning for every key, and Backspace and Delete remove an adjacent empty paragraph before joining.

## Impact

`packages/core/src/document/` (`keys.ts`, `typing.ts`, `clipboard.ts`, `document-mode.ts`, and new `blank-lines.ts`, `deletion.ts` and `vertical.ts`), `packages/core/src/preview/preview-plugin.ts`, `packages/core/src/style/base.css`, and new tests. No public API changes.
