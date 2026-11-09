# Design: one rule for blank lines in Document mode

## Context

See `proposal.md` for why. The current state, read from the code and from key-by-key traces in Chromium:

- `isSeparator` in `packages/core/src/preview/preview-plugin.ts` defines a break. `separators` in `packages/core/src/document/document-mode.ts` makes it an atomic range (one CodeMirror treats as a single unit for the caret).
- `isSeparator` does not check for code blocks, so a blank line in a fenced block is atomic and the caret skips it.
- `EditorView.moveVertically` snaps out of an atomic range, so a move that lands in a break goes to the end of the line above or the start of the line below.
- `backspaceAtBlockStart` in `packages/core/src/document/keys.ts` sets the selection directly, which is not snapped, so the caret can land on a break. A second press then joins `A\n\nB` into `A\nB`.
- `backspaceAtBlockStart` and `joinNext` search past every blank line for text, so `A\n\n\nB` becomes `AB`.
- `ownParagraph` in `packages/core/src/document/typing.ts` adds a blank line only when the next line has text, and treats a space like a letter.
- Nothing removes a blank line when deleting text empties a line.
- `pasteHandler` in `packages/core/src/document/clipboard.ts` inserts formatted text with `replaceSelection`, so `A\n\n\nB` becomes `A\n\n**x**\nB`.
- An empty paragraph is 26 pixels tall with no gap below, and a paragraph with text is 26 pixels with a 20-pixel break below.

## Goals / Non-Goals

**Goals:** the behaviour in `specs/document-mode/spec.md`, with the rule in one module.

**Non-Goals:** those listed as out of scope in the proposal.

## Decisions

### The rule lives in `document/blank-lines.ts`

`isSeparator` gains the code-block check and moves into the new module, with `isEmptyParagraph(state, n)` beside it. The module also holds the two edits that keep the count right: the blank line to add when a line gains text, and the blank line to remove when a line loses it. `preview-plugin.ts` imports from it. Alternative: fix each key where it is; that is the arrangement that produced the disagreement.

### Text and blank lines balance by one

A run of k blank lines between two blocks shows k−1 empty paragraphs. Giving an empty paragraph text leaves k−1 blank lines, and the same empty paragraphs need k, so typing adds exactly one when a block lies anywhere below. Emptying a line is the inverse: it removes one when the next line is blank and a block lies below. Where only blank lines follow, as at the end of a document, nothing is added, because no block needs separating. This keeps the existing `b\n` result in `packages/core/test/title-first.browser.test.ts`.

A line holding only spaces counts as empty, and the added line goes after those spaces. Whitespace itself adds nothing, because it does not make the line a paragraph in the Markdown.

### An empty paragraph is drawn with the break it stands in for

Document mode gives an empty paragraph, except the last line of the document, the line decoration `folio-empty-paragraph` with `padding-bottom: var(--folio-block-gap)`. Its height then equals a text line plus its break, and every step of typing or deleting leaves the blocks below where they were. Padding sits inside the line, so CodeMirror's height map measures it and a click on it lands on the empty paragraph. Alternative: the line's `line-height`; that would make the caret taller.

### Up and Down recompute when they cross a break

The document keymap binds Up, Down, Shift+Up and Shift+Down. They use CodeMirror's `moveVertically`. If the result crossed a break, they place the caret at the goal column on the nearest visual line beyond the break, with `posAtCoords`, and keep the goal column for the next press. Alternative: a fake line height for the gap; it depends on the distance CodeMirror guesses and fails on tall headings.

### Backspace and Delete

- Backspace on the first empty paragraph after a break removes it and puts the caret at the end of the text above. At the end of a document the break goes too, so `A\n\n` becomes `A`.
- Backspace on any other empty paragraph removes it and moves the caret to the empty paragraph above, as today.
- Backspace at the start of text with an empty paragraph directly above removes that empty paragraph, and the caret stays at the start of the text. Delete at the end of text does the same below.
- With no empty paragraph between, joining is unchanged: `A\n\nB` becomes `AB`.

### Public names

No exports, options, commands or events are added. New internal CSS class: `folio-empty-paragraph`.

## Risks / Trade-offs

- Key sequences are a large input space. Mitigation: a property test runs random sequences and checks that the caret is never on a break, and that Enter followed by Backspace restores document and caret.
- `moveVertically` is reimplemented only for the case of crossing a break, so wrapped lines and everything else stay CodeMirror's.
- An existing document with several blank lines now draws them taller than today, by 20 pixels per empty paragraph. Its Markdown does not change.
- Selection drawn across an empty paragraph includes its padding, as it does across a break.

## Migration Plan

None.

## Open Questions

None.
