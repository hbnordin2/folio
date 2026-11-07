# Spike findings (2026-11-07)

These come from the throwaway spike in `src/`. They're for planning the real codebase. None of it is a spec.

## Proven: the text-first approach holds up

| Spike | Result | Where |
|---|---|---|
| Live preview + cursor reveal | Works. Syntax hides and reveals per element, or per line for block markers | `livePreview.ts` |
| Editable table grid | Works. The cell editor is `contenteditable` inside a block widget. CodeMirror ignores mutations inside widgets, so each cell edit re-serialises the pipe table. Focused cell = raw Markdown, other cells = rendered | `table.ts`, `blocks.ts` |
| Drag handle | Works for top-level blocks and list items. List items are re-indented to where they land | `dragHandle.ts` |
| Web / Google Docs paste | Works. HTML → dialect Markdown. Inline-style marks (bold/italic/strike) survive; colour, underline, size and merged cells are binned | `paste.ts` |
| Display + inline math | Works. KaTeX widget; clicking shows the source with a live preview below | `math.ts`, `dialect.ts` |
| Callouts + toggles | Works. `> [!type]±`; the chevron flips `-`/`+` in the text | `livePreview.ts`, `blocks.ts` |
| Fixed toolbar, link popover, placeholder, word count | Works. Every action is a text edit, and active state is read back from the parse tree | `toolbar.ts`, `menus.ts` |

## Learned constraints (design rules for the real build)

1. **Two decoration layers.** Inline decorations go in a ViewPlugin (viewport only, cheap). Anything that replaces whole lines (tables, display math, folds) *must* come from a StateField (whole document).
2. **Widgets with their own editing** (table cells) need `ignoreEvent() → true`, `updateDOM()` patching that leaves the focused cell alone, and a check that the source is still in sync before writing back.
3. **Never use `requestAnimationFrame` for widget focus.** It stalls in background tabs. CodeMirror's own measuring also needs a visible tab, so e2e tests must run in a foreground or headless page.
4. **Undo is free.** Every widget writes through CodeMirror transactions, so history covers table edits, drags and paste.
5. **Paste must look for "inline element that contains blocks"** (Google Docs wraps everything in `<b style="font-weight:normal">`).

## Decisions still open

- **Table formatting:** the spike pads columns on every edit (readable source, but one edit touches every row in git). The alternative is minimal-diff, rewriting only the edited row.
- **Fold state in the file:** `> [!note]-` vs `+` currently changes the document when you click the chevron. Should folding be view-only instead?
- **Table cells:** rendered with a mini regex renderer (`inline.ts`). The real build should reuse the Lezer parse.

## Not yet tried / known gaps

- Arrow-key navigation *into* tables and math (you click to enter; arrowing out works).
- IME / mobile / touch drag, and cursor-reveal "jump" tuning.
- Large-document performance (the StateField walks the whole tree on every selection change).
- Image upload/paste of files, `[[wikilink]]` / `@mention` / `:emoji:` pickers, collaboration.
- Bundle size: ~500 kB+ because of `language-data` + KaTeX. Needs lazy loading.
