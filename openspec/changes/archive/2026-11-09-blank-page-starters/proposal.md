# Proposal

## Why

A new Folio document opens as an empty sheet with one line of small grey text. Notion and Google Docs both use that moment to give a person somewhere to begin. Folio can do the same with nothing but Markdown: a starter is text, and an empty document stays an empty string until someone acts.

## What Changes

The blank page is what `SimpleEditor` shows in Document mode while the Markdown is exactly the empty string.

- It shows a large, muted "Untitled" where the title will go, and one hint below it: "Type / to add a block".
- Pinned to the bottom of the visible page are chips, one button per starter: **Meeting notes**, **Project brief**, **To-do list**. A chip replaces the empty document with that starter's Markdown, as one undoable step. Undo brings the blank page back.
- "Untitled" is true. In a title-first editor, a letter typed on the empty document writes `# ` before itself, so the first line is a level-1 heading. Anything else typed first (`/`, `-`, `1.`, `>`, `#`, a digit) stays what it is, so every slash menu hint keeps working. Backspace at the start of the heading makes it a paragraph, as for any heading.
- With `documentMode: { markdownShortcuts: 'none' }`, where typed characters stay literal, the title rule is off and the large "Untitled" is not shown.
- A host chooses its own starters through a `starters` prop; `starters={[]}` shows no chips.
- Showing the blank page writes nothing. Loading an empty document and saving it returns the empty string.

Out of scope: the blank page in Live and Source modes; starters in the slash menu; a template gallery; variables such as today's date; animation (a later pass).

## Capabilities

### New Capabilities

- `blank-page`: what an empty document offers, and what typing or choosing a starter writes.

### Modified Capabilities

None.

## Impact

- New in `packages/core/src/extensions/`: `title-first.ts`, the `TitleFirst` extension.
- New in `packages/ui/src/components/`: `blank-page.tsx` and `starters.ts`; `packages/ui/registry.json` lists them.
- `packages/ui/src/templates/simple-editor/simple-editor.tsx` and `simple-editor.css`, `packages/ui/src/styles/ui.css`.
- `docs/design/api.md` documents the new names.
