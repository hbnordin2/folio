# TipTap → Markdown-native editor: audit

Source studied: `ueberdosis/tiptap` @ `5fd5d2f` (v3.30.3, 2026-11-05), MIT.

Rule we're applying: **the richest Markdown dialect we can justify, no raw HTML in the file. Anything that can't be expressed is binned.**

---

## 1. How TipTap handles Markdown today

TipTap v3 ships an official `@tiptap/markdown` package (`packages/markdown`, ~1.8k-line `MarkdownManager.ts`).

- **Parse:** `marked` lexes the Markdown into tokens. Each extension's `parseMarkdown` turns tokens into ProseMirror JSON. Extensions can register custom `markdownTokenizer`s.
- **Serialize:** each extension's `renderMarkdown` turns nodes back into a string.
- **The document of record is still the ProseMirror tree.** Markdown is an import/export format.

The two problems that matter to us:

1. **Round-tripping normalises your file.** The serializers write one fixed form. Italic always comes out as `*x*` (`extension-italic`), headings always as ATX `#` (`extension-heading`), and so on. Open a hand-written file and save it unchanged, and the syntax gets rewritten, which shows up as git diff noise. This is the opposite of Obsidian's "the text *is* the document."
2. **Gaps are filled with HTML or invented syntax:**
   - underline → `<u>…</u>`
   - multi-line table cells → `<br>`
   - details/toggle → `:::details` directives
   - mention → `[@ id="…" label="…"]` shortcodes
   - YouTube/audio → `:::youtube {src=… width=…}:::`

   Extensions with no `renderMarkdown` at all appear to emit only their text, so the formatting silently disappears. That covers color, font-family, text-style, text-align, subscript, superscript, ruby text and Twitch.

So TipTap *can* produce Markdown, but it isn't *backed by* Markdown.

---

## 2. Feature-by-feature verdict

### Keep: core Markdown (CommonMark)
Paragraph, headings 1–6, bold, italic, inline code, fenced code block (+ language), blockquote, bullet list, ordered list (start number only), hard break, horizontal rule, link, image (`src`, `alt`, `title`).

### Keep: GFM
Strikethrough `~~x~~`, task list `- [ ]`, tables (simple, single-line cells, column alignment via `:--:`), autolinks. Footnotes are GFM but TipTap has no footnote extension, so Folio **adds** them.

### Keep: widely adopted extensions (Obsidian dialect)
| TipTap feature | Markdown form | Note |
|---|---|---|
| Highlight | `==x==` | TipTap already does this |
| Inline / block math | `$x$` / `$$…$$` | TipTap already does this |
| Emoji | The Unicode character | TipTap's `:name:` needs a dialect entry; a character is valid Markdown everywhere. A typed `:name:` that is not converted stays plain text |
| Details / toggle | `> [!note]- Title` (foldable callout) | Replace TipTap's `:::details` |
| Mention | `[[Person]]` wikilink | Replace TipTap's `[@ …]` shortcode; no hidden id |
| YouTube / audio / embed | `![](url)` rendered as a player when the URL is media | Replace `:::youtube`; no width/height/start |
| Callouts (new) | `> [!tip]` | Not in TipTap OSS; nice to add |
| Doc metadata (new) | YAML frontmatter | Rendered as a properties panel, like Obsidian |
| Tags (new) | `#tag` | Optional |

### Decide: subscript / superscript
Pandoc's `~x~` / `^x^` exists, but single `~` clashes with GFM's single-tilde strikethrough in some parsers. **Recommendation: bin.** Rarely used in notes.

### Bin
| Feature | Why |
|---|---|
| Underline | No Markdown syntax; TipTap uses `<u>` HTML |
| Text color, font family, font size (text-style) | Presentation, not structure |
| Text align | No syntax |
| Image resize / width / height | No syntax (Obsidian's `![[img\|300]]` is wikilink-only; could revisit) |
| Table merged cells, multi-paragraph cells, column widths, cell backgrounds | GFM tables are a flat grid of inline content |
| Ordered-list styles (roman, alpha) | Markdown only has numbers |
| Unique IDs on blocks | Hidden metadata. Obsidian's `^block-id` could replace it later |
| Ruby text, Twitch | Niche / HTML-only |
| Mention metadata (user id, suggestion char) | Only the visible label survives as a wikilink |

### Unaffected: pure UI and behaviour (this is the TipTap feel we keep)
Bubble menu, floating/slash menu, suggestion popups, drag handle, placeholder, character count, find & replace, invisible characters, table of contents, file handler (drop/paste → `![](…)`), typography input rules, undo/redo, drop/gap cursor, collaboration carets.

**Net:** about 75% of what people actually use in TipTap has a clean Markdown home. What we bin is almost entirely *visual styling* (underline, colors, fonts, alignment, sizing) plus *complex tables*. Structure survives; decoration doesn't.

---

## 3. Architecture recommendation

**Use a text-first editor (CodeMirror 6 + `@lezer/markdown`) and rebuild TipTap's UX on top of it, rather than forcing ProseMirror to be lossless.**

Why:
- **The Markdown string is the actual document.** Nothing gets normalised, so a file you didn't edit saves byte-for-byte unchanged.
- **Obsidian's Live Preview is exactly this stack.** It hides syntax with decorations and reveals `**`, `#` and `[]()` when the cursor enters that range. "Same stuff in both modes" falls out of the architecture for free.
- **Binning is automatic.** If the dialect has no syntax for something, the editor simply can't produce it. There's no lossy export step to police.
- **Collaboration gets simpler.** A Y.Text CRDT on one string is easier than a Yjs XML tree.

What we take from TipTap (MIT, keep the notice):
- **Visual design:** the CSS for typography, spacing, code blocks, task checkboxes, tables, menus.
- **UX patterns:** slash menu, bubble menu, drag handle, suggestion popup. These get re-implemented as CM6 tooltips, panels and gutter widgets that call text-editing commands. For example, "Bold" wraps the selection in `**`.
- **Dialect knowledge:** TipTap's `markdownTokenizer`s and their tests (highlight spacing, task-list continuation, table pipe escaping) are a useful edge-case checklist.

What gets harder than in TipTap:
- **Tables.** In ProseMirror they're real nodes. In a text editor they're a replaced widget that edits the pipe grid underneath. This is the biggest single piece of work. Obsidian's table editor is the reference.
- **Block drag-and-drop.** It has to move text ranges for whole Lezer block nodes instead of PM nodes. Doable, but you build it yourself.
- **Node views** (math, embeds, callouts) become CM6 widget decorations. You also need care with how the cursor enters and leaves them.

The alternative, staying on ProseMirror, means a schema restricted to the dialect above, plus serialising only the blocks that changed so untouched source is kept. That's possible, but you'd fight ProseMirror's model at every step, and you still wouldn't get the "syntax reveals under the cursor" feel.

---

## 4. Suggested next step
A spike in this folder: CodeMirror 6 + `@lezer/markdown` (GFM + highlight/math/callout/wikilink extensions), TipTap's prose CSS, and live-preview decorations for headings, emphasis, links, and task lists, plus a slash menu. Tables and drag handles come after that works.
