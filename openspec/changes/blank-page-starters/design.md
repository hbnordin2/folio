# Design: the blank page

## Context

See `proposal.md` for why. Today `SimpleEditor` configures `Placeholder` with one string, drawn as a widget on the empty first line (`packages/core/src/extensions/placeholder.ts`). The sheet has a minimum height of one Letter page, taller than most windows, and the window scrolls. Folio has no `insertContent` command; `editor.setMarkdown` replaces the document and stays in the undo history. No existing template test types on an empty document.

## Goals / Non-Goals

**Goals:** nothing is written until a person acts; the big title is not a promise the editor breaks when typing starts; every slash menu hint stays true on the blank page.

**Non-Goals:** see `proposal.md`.

## Decisions

### 1. The first letter writes the heading, and only a letter

A large "Untitled" over text that then appears at body size looks broken, so the first line must really be a title. An empty document cannot start as `# `, because that would write to an unedited document. So the marker is written at the moment of the first keystroke.

The trigger is one test: the text matches `^\p{L}`. Every Markdown marker and `/` starts with something other than a letter, so hints need no list of exceptions.

*Alternatives.* A separate title field holds text the Markdown does not, which rule 1 forbids; `SimpleEditor`'s `title` prop is the file's name and stays that. Inspecting the line after a space, to catch `2024 plan` as a title, would rewrite text already typed.

### 2. `TitleFirst` is an opt-in extension

It is an `EditorView.inputHandler` at `Prec.highest`, installed by `SimpleEditor` before `Autocorrect`. It acts only when `editor.mode` is `document`, `editor.markdownShortcuts` is not `none`, and the document length is 0. Core's Document mode keeps Google Docs' behaviour of starting in plain text, for hosts that do not ask for this.

TipTap users get a title-first document with `Document.extend({ content: 'heading block*' })`. Folio cannot constrain Markdown that way, and does not need to: this writes a heading once and then leaves the text alone, so `TitleFirst` differs in name and in being only a typing rule.

### 3. The kit draws the rest around the existing placeholder

"Untitled" is `Placeholder` text: a function returns it when the document is empty and the title rule applies, otherwise the `placeholder` prop. `BlankPage`, rendered in the sheet after `EditorContent`, reads the state through `useEditorState` and renders nothing unless the document is `''`, the mode is `document` and the editor is editable. Its `data-title` attribute is set when the title rule applies, and the template's stylesheet uses `:has()` on it to give the first line the level-1 heading's size, so the caret and the prompt match the first typed letter.

The hint sits absolutely below the first line. The chips use `position: sticky` at the bottom of the sheet, so they stay at the bottom of the window however tall the sheet is.

### 4. A chip calls `setMarkdown`

`editor.setMarkdown(starter.markdown)` emits `update` and is one undo step. Then the cursor goes to the end of line 1 and the editor takes focus, so a person can edit the title at once. The chips are a `group` labelled "Start from a template".

### 5. Starters are data in the kit

`Starter` is `{ title, markdown }`; `defaultStarters` holds the three. They live in the kit, not core: choosing what a new document offers is a product decision a host copies and changes. Their content uses headings, lists, task lists and one GFM table, with sample words in place of blanks so no line ends in a space.

### New public names

| Name | Why |
|---|---|
| `TitleFirst` (core export) | Folio-specific typing rule; TipTap's equivalent is a content expression, which Markdown has no form of. |
| `BlankPage` (kit export) | A component in the kit's usual shape, reading the editor from context. |
| `Starter`, `defaultStarters` (kit exports) | Data a host can extend. TipTap has no equivalent. |
| `SimpleEditorProps.starters` | Host choice of starters; default `defaultStarters`. |
| `.folio-ui-blank-page`, `.folio-ui-blank-hint`, `.folio-ui-blank-starters` | Kit classes, named as the others are. |

## Risks / Trade-offs

- [A person who wants the first line to be plain text gets a heading.] → Backspace at its start, or "Normal text" in the style menu, makes it a paragraph. This departs from Google Docs, which starts in Normal text; `TitleFirst` is one line to remove from the template.
- [A title starting with a digit or emoji stays a paragraph.] → It is what keeps `1.` and the other hints true.
- [The first letter of an IME composition does not reach the input handler, so a title typed through one stays a paragraph.] → Accepted for now; typing is unaffected otherwise.
- [The style dropdown reads "Normal text" until the first letter is typed.] → That is the true state of an empty document.
- [`Tab` on the empty document moves focus to the first chip, leaving the editor.] → That is how a keyboard reaches the chips; once there is text, `Tab` behaves as it does elsewhere.
