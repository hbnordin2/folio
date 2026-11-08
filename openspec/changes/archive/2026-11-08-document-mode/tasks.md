# Tasks

## 1. The mode

- [x] 1.1 `EditorMode` gains `'document'`; its compartment; the preview's `reveal` flag; node view props gain `mode`.
- [x] 1.2 Hidden ranges are atomic in document mode; the cursor keeps to the canonical side.

## 2. Typing

- [x] 2.1 Pending formatting for mark toggles with an empty selection.
- [x] 2.2 Checked formatting writes, with fallback forms; property test.
- [x] 2.3 Normalising: escape what an edit turned into syntax; `markdownShortcuts`; property test that typed text stays literal.

## 3. Keys and clipboard

- [x] 3.1 Enter, Shift+Enter, Backspace, Tab and `revealBlock`.
- [x] 3.2 Copy with HTML, plain text and Folio Markdown; paste of the Folio format.

## 4. Controls and definitions

- [x] 4.1 Link card state in core and the card in the kit; code-language header; math popover.
- [x] 4.2 `Mark.create` and `Node.create` generate document-mode parts; `addDocumentMode`.

## 5. The kit and finish

- [x] 5.1 `ModeToggle` with three segments; the Simple Editor's starting mode.
- [x] 5.2 `docs/design/api.md`, then `scripts/check`.
