# Design: document mode

The goal: someone who has never seen Markdown edits a Folio document as they would a Google Doc,
and the file stays plain Markdown that any tool reads. This file records the editing rules and the
decisions behind them.

## Three modes, one document

| Mode | `EditorMode` | Label | Syntax | For |
|---|---|---|---|---|
| Document | `'document'` | Document | never shown | people who don't know Markdown |
| Live | `'live'` | Live | shown under the cursor | people who do, in the style of Obsidian |
| Markdown | `'source'` | Markdown | always shown | editing the text itself |

Switching mode changes no text. All three share the parser, the preview handlers, the commands and
the node views. Document mode adds one compartment of rules, active only in that mode, beside the
preview.

**Decision for you: the name.** `'document'` reads well in code (`setMode('document')`) and in the
toggle. "Editor" was the working name, but every mode is an editor. Rich, Visual and Docs are the
alternatives.

## Drawing: never reveal

The preview engines take a `reveal` flag. In document mode, `PreviewContext.touches` is false
everywhere, so every handler draws as if the cursor were elsewhere. No preview handler changes.

Node views stay drawn when the cursor is next to them. Their props gain `mode`, so a view can hide
an "Edit Markdown" control. In document mode, `select()` puts the cursor after the node and leaves
it drawn.

A few kinds of syntax hold something that is only editable as source in Live mode. Document mode
gives each a control instead:

| Syntax | Control |
|---|---|
| A link's URL and title | A link card on click: open, edit, remove. Core gives the state and position (`linkAt`, the click handler); the kit draws the card. |
| A code block's language | A header on the fence line, as a first-line node view in the kit; core keeps a plain label. |
| Math | `@folio-editor/math` opens an inline TeX field on click, previewing as you type. |
| A callout's type and fold | The kit's header view (phase 4); core keeps `updateAttributes`. |
| An image's alt text | The kit's image view (phase 4). |
| Anything else, such as raw HTML or a pattern node with no view | `revealBlock` (Mod-/): the block holding the cursor shows its Markdown, as in Live mode, until the cursor leaves it. |

## The cursor: syntax is one unit

Every range the preview hides becomes an atomic range in document mode, including inline ones such
as `**` and a link's `](url)`. CodeMirror then moves the cursor over each range in one step, and
Backspace, Delete and word movement remove or skip it whole. No cursor position can be inside
hidden syntax.

At a boundary such as `x|**bold**`, the positions before and after `**` are different offsets but
the same place on screen. The cursor rests on the outer side of opening syntax and on the inner side
of closing syntax (`x|**b`, `d|**`). That is the position where typing does what the next rule says.
After any selection change in document mode, the cursor moves to that canonical side.

## Typing: formatting follows the character before

Docs and Word give typed text the formatting of the character before the cursor. With the
canonical side above, inserting at the cursor already does this:

- after `**bold|**`, text goes inside the bold
- at `x|**bold**`, text goes before it, so it is not bold

At the start of a block, typed text takes the formatting of the character after the cursor.

**Pending formatting.** Bold, italic and the other toggles with an empty selection set a pending
state, as ProseMirror's stored marks do. It lives in a CodeMirror state field and is cleared when
the cursor moves.

- The next typed text is written with the delimiters around it, and the cursor stays inside.
- Toggling off inside a run closes it before the typed text and reopens it after: `**bo**new**ld**`.
- Nothing is written until text is typed, so empty `****` never reaches the file.

**Every write is checked.** Delimiters only mean what they mean after parsing: flanking rules,
neighbouring delimiters and escapes all matter. So each formatting write re-parses the paragraph
and checks that the formatting is what was intended. When it is not, Folio uses another form
before it gives up:

- `*` instead of `_`
- moving a space outside the delimiters
- an escape next to them

A property test types random text with random toggles and checks the formatting.

## Typed text is literal

An edit in document mode is typing, a plain-text paste, or a deletion. After each one, a
normalising step compares the affected paragraphs' syntax before and after. It escapes any
delimiter or marker that the edit turned into syntax, writing a `\` in front of the character the
user typed. Text that is still literal stays unescaped, so files keep few backslashes:

- `2 * 3` stays as it is
- typing a second `*` that would close an emphasis writes `2 * 3 \* 4`

**Line-start shortcuts stay.** Docs autoformats `- `, `* `, `1. ` and `> ` at the start of a line,
so document mode keeps those as shortcuts; the marker is hidden at once. `# ` is not a Docs
shortcut, but `markdownShortcuts: 'blocks'` (the default) keeps it too, because headings have no
other quick path.

**Option `markdownShortcuts`:** `'blocks'` (default), `'all'` (inline syntax such as `**x**` and
`[a](b)` formats as you type) or `'none'`.

Converted HTML pastes and commands are not normalised: their syntax is intended.

The invariant, as a property test: with `markdownShortcuts: 'none'`, any sequence of typed
characters gives a document whose reader text (`getText()`) is exactly what was typed.

## Keys

| Key | In document mode |
|---|---|
| Enter | In a paragraph, writes `\n\n` and starts a new one. In a list, quote, callout or code block it does what it does today. |
| Shift+Enter | A hard line break, written `\` and a newline. |
| Enter on an empty paragraph | Another empty line. It stays in the file and draws at full height, as Docs shows it. Other Markdown tools collapse extra blank lines; that is a stated limit, not a bug. |
| Backspace at the start of a heading or quote line | Removes the marker; the line becomes a paragraph. |
| Backspace at the start of a list item | Outdents, then removes the marker (today's `deleteMarkupBackward`). |
| Backspace at the start of a paragraph | Joins it to the block before, deleting the blank line between. |
| Tab / Shift+Tab | Indent and outdent list items; in a table, the next and previous cell. |
| Mod-/ | `revealBlock`. |

## Clipboard

Copy in document mode puts three formats on the clipboard:

- `text/html`: the selection through `renderToHTML`
- `text/plain`: the reader text
- `text/x-folio-markdown`: the Markdown slice

A paste that carries the Folio format inserts that Markdown. Any other HTML goes through
`htmlToMarkdown`, as today. Plain text is normalised, so it pastes literally.

## Definitions

`Mark.create` already knows its delimiter, and `Node.create` its syntax. They generate:

- **For a mark:** pending-formatting support, the canonical cursor sides, and the escape for its
  delimiter.
- **For a pattern node:** the whole node as one atomic unit, edited through its node view or
  `revealBlock`.
- **For a prefix or fence node:** the Backspace and Enter rules above.

Hand-written extensions add an `addDocumentMode()` key that returns the same parts. So third-party
syntax, such as a wiki link, behaves in document mode without extra work.

## The UI kit

- `ModeToggle` shows three segments: Document, Live, Markdown.
- The kit adds a link card and the code-language header.

**Decision for you: the template's starting mode.** Document is the right default for a Docs-like
product, and Live for a Markdown-first one. I recommend Document for the Simple Editor, since it
copies TipTap's Docs-like template.

## What document mode does not do

These have no Markdown form and stay out by the "bin, not bind" decision:

- underline, text colour, fonts and alignment
- comments, suggestions and page layout

## Build order

Each step ends green on `scripts/check`.

1. The mode, never-reveal and atomic syntax.
2. Typing: canonical sides, pending formatting, checked writes.
3. Normalising and `markdownShortcuts`.
4. Keys.
5. Clipboard.
6. Controls: link card, code language, math, `revealBlock`.
7. Definitions and `addDocumentMode`.
8. The kit's toggle and starting mode.

## As built

Where the code differs from the design above, and why:

- **The cursor's side is chosen when text is typed, not after every move.** Typed text goes before
  a hidden run touching the cursor, and after it at the start of a block or after a link's address.
  That gives the same result without moving the cursor on every selection change.
- **A bare block marker waits for its space.** In CommonMark, a lone `-` or `1.` on a line is
  already an empty list item, but Docs formats only after the space. Folio escapes the typed
  marker (`\-`), and typing the space turns it into the real marker.
- **Escaping stops at the first level that works.** Folio tries the text as typed, then with the
  typed punctuation escaped, then also escaping the syntax the text completed. Escaping only the
  closing backtick of `` `a` `` still leaves a code span.
- **Formatting falls back in three steps:**
  1. Inside the run.
  2. After the run, with the formatting pending, so the next character resumes it.
  3. Without that run's formatting, keeping the text exactly. Markdown cannot write some
     combinations: an italic `*` directly before a letter (`*\**a`) does not close.
- **Math opens its source on click,** using `revealBlock`, and is then edited as in Live mode,
  which already previews it. There is no separate TeX popover.
- **No `addDocumentMode` key.** Document mode reads what each preview handler hides, so every
  definition and hand-written extension gets the cursor, deletion and escaping rules without a new
  key. `Mark.create` generates pending formatting for its toggle.
- **The arrow keys, Home and End are bound to CodeMirror's motion commands.** These skip atomic
  ranges; the browser's own caret cannot step over hidden text.
- **Every write also checks the line's block.** A typed `1.` makes an empty list item while the
  number still shows, so comparing text alone is not enough. Unless the typed text completes a
  marker shortcut, the line's top-level block must stay what it was.
- **Some punctuation is escaped from the start.** A typed `*`, `_`, `~`, `=`, backtick, bracket or
  backslash directly against hidden syntax gets a backslash. Unescaped, a later letter can change
  CommonMark's flanking rules and turn it, or the syntax beside it, into something else. Other
  punctuation, such as `!` after bold text, stays as typed.
- **A character counts as escaped only after an odd number of backslashes:** `\\_` leaves the `_`
  bare.
- **`getText()` bugs found by the property tests, and fixed.** It used to drop:
  - escaped characters entirely, instead of only their backslash
  - every `()`
  - raw HTML tags, which Folio shows as flagged text
  - the brackets of a bare `[text]` with no address, which is literal text
- **Not yet:**
  - `isActive` does not reflect pending formatting, so a toolbar button shows as pressed only once
    text is typed.
  - Text typed during IME composition is left to the browser, unescaped.
