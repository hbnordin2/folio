# Folio v2: feel like TipTap, extend like TipTap

**Status: draft for review.** Nothing here is built yet. Once it is approved, it becomes an OpenSpec
change with specs and tasks, and is built test-first.

Folio v1 proved that a Markdown-native editor works. It does not yet feel like TipTap, and its API
was a first draft. This design fixes both. It rests on two pieces of research, both in this folder:

- [visual-audit.md](visual-audit.md) compares Folio, screen by screen, with TipTap's Simple Editor.
- [tiptap-api-catalogue.md](tiptap-api-catalogue.md) lists every way TipTap lets you style and
  extend an editor, and whether Folio has an equivalent.

The design has three parts:

- **A. Feel.** The editor surface, held to TipTap's Simple Editor as the bar.
- **B. UI kit.** The toolbar, menus and popovers, built the way TipTap builds them.
- **C. API.** How people style and extend Folio.

Every part keeps one rule: **the Markdown string is the document**. Nothing here adds state the
Markdown does not hold, and an unedited document still saves byte for byte.

---

## A. Feel

The target is concrete: a screenshot of each block type beside TipTap's must be hard to tell apart,
except where Folio deliberately shows Markdown syntax. The review gate for this part is that
side-by-side, signed off by you, not a checklist.

### A1. TipTap's rhythm, as tokens

The stylesheet adopts TipTap's measurements:

- DM Sans for content, and a 648px column with 3rem side padding.
- 16px text at a 1.6 line height, with 20px between paragraphs.
- Headings at 1.5, 1.25 and 1.125em, with top margins of 3, 2.5 and 2em.
- A light code block with a 1px border, and inline code that is grey and bordered.
- A 0.25em blockquote bar in the text colour.
- TipTap's grey, brand and highlight palettes.

All of it stays `--folio-*` tokens, so a theme overrides values, not selectors. Dark mode uses
TipTap's dark greys.

### A2. Syntax that never moves the text

Today the line jumps right when `## `, `> `, `- ` or `1. ` appears under the cursor. In v2, a
revealed block marker is drawn **in the gutter**: the marker sits in a fixed-width slot to the left
of the text column, so the words stay where they were. Inline delimiters (`**`, `` ` ``, `[]()`)
can't move out of the line, because they sit between words. They fade in at reduced contrast over
120ms instead of popping in.

### A3. Blank lines become gaps

A blank line between two blocks is drawn as a short gap, about 0.6em, not a full line. It grows to
full height only while the cursor is on it, so you can still type there. The space between blocks
then comes from the stylesheet (a heading's top margin, a paragraph's 20px), as in TipTap. It no
longer depends on how many blank lines the author typed.

### A4. Real lists

- Every line of a list item gets an indent for its depth and a negative text indent the width of
  its marker, so wrapped lines hang under the text, as in HTML.
- Bullets go disc, circle, square by depth.
- Task checkboxes are TipTap's: a bordered square that fills near-black with a white check, over an
  80ms transition. A done item fades to 50% and is struck through.

### A5. Blocks, restyled

| Block | v2 |
|---|---|
| Code | TipTap's light block. The language and a copy button sit in a small pill at the top right, on hover. Syntax colours have light and dark sets |
| Callout | A subtle fill and an SVG icon per type, with the title in the callout's colour; the toggle chevron animates |
| Table | A clean grid. Row, column and alignment controls float outside the grid on hover, in an overlay, so the table reserves no space for them |
| Image and embed | Rounded, with an outline when selected |
| Divider | TipTap's hairline, with 2.25em of space around it |
| Raw HTML | Still flagged, but quieter: a dotted underline and a tooltip, not a red wash |

### A6. Motion and focus

- Menus fade and scale in over 120ms, using TipTap's easing curves.
- Buttons ease their background over 0.2s.
- Focus rings are visible for keyboard users only (`:focus-visible`).
- The caret and selection use TipTap's brand colours.

### A7. Checked by tests, not only by eye

Each block type gets a fixture document and a Playwright screenshot test in light and dark. A
change to the look then shows up as an image diff in review, instead of slipping in unnoticed.

---

## B. UI kit

TipTap's UI is three layers, and Folio copies the shape:

1. **Logic, in a package.** `@folio-editor/react` gains headless hooks: `useMark('bold')`,
   `useHeading()`, `useList()`, `useLink()`, `useUndoRedo()`, `useBlockMenu()`. Each returns
   `{ isActive, canRun, run, label, shortcut, icon }`, built on `useEditorState` selectors. The
   label, icon name and shortcut come from the extension itself, through a new `addMeta()` key. So
   the toolbar can never disagree with the real keymap, which is a bug TipTap's kit has.
2. **Primitives:** Button, Toolbar, ToolbarGroup, Separator, Tooltip (with shortcut), DropdownMenu,
   Popover, Input, Kbd. They are accessible (roving focus in the toolbar, menus usable from the
   keyboard), animated, and styled from the same `--folio-*` tokens.
3. **Feature components and a template:** MarkButton, HeadingDropdown, ListDropdown, LinkPopover,
   SlashMenu, BlockHandleMenu, TableMenu, and a **Simple Editor** template that matches TipTap's: one
   44px toolbar, centred groups, a theme toggle, a bottom toolbar on mobile, and no bubble menu by
   default.

Icons are one SVG stroke set (Lucide, ISC licence, as TipTap's icons are) at 16px.

**Decision for you: how layers 2 and 3 ship.** Layer 1 is a package either way, because logic needs
bug fixes and versioning.

- **Copy-in (recommended, TipTap's choice).** `npx shadcn add <folio-registry-url>/simple-editor`
  copies the components into your app, and you own and restyle them. This needs no CLI of our own,
  because a shadcn registry is a JSON file.
- **Package.** `@folio-editor/react-ui` ships the components. Updates are easier, but restyling is
  limited to tokens and `className`.

---

## C. API

### C1. Defining syntax without writing a parser

Today a new syntax costs a Lezer parser (39 lines for `==highlight==`), a preview handler, an
`isActive` check, a command and a shortcut. v2 adds declarative definitions that generate all five.
Each one returns a normal `Extension`, so `configure`, `extend` and `priority` still work, and any
generated part can be overridden.

```ts
// An inline mark between delimiters, with GFM's flanking rules. Generates the
// parser, the preview, isActive('highlight'), toggleHighlight() and the shortcut.
export const Highlight = Mark.create({
  name: 'highlight',
  syntax: { delimiter: '==' },
  addKeyboardShortcuts: () => ({ 'Mod-Shift-h': ({ editor }) => editor.commands.toggleHighlight() }),
})

// An atom matched by a pattern. Named groups become its fields.
export const WikiLink = Node.create({
  name: 'wikiLink',
  syntax: { pattern: /\[\[(?<target>[^\]|]+)(?:\|(?<label>[^\]]+))?\]\]/ },
  addNodeView: () => ReactNodeViewRenderer(WikiLinkChip),
})

// A line-prefix block, which nests like a blockquote.
export const Aside = Node.create({ name: 'aside', syntax: { prefix: '%% ' } })

// A fenced container. Its body is Markdown and stays editable.
export const Details = Node.create({
  name: 'details',
  syntax: { fence: ':::', info: /^details(?:\s+(?<summary>.*))?$/ },
})
```

The built-ins are rewritten on these definitions: bold, italic, highlight, heading, quote,
callout and the rest. That proves the definitions are enough, and makes each built-in a short file
that serves as an example. Raw `addMarkdownSyntax` remains for anything they don't cover.

**Decision for you: the names.** `Mark.create` and `Node.create` read naturally to TipTap users. The
catch is that a Folio "node" has no content model; it is a kind of Markdown syntax. The alternative
is `Extension.inline`, `Extension.block` and `Extension.atom`, which are honest but less familiar.
I recommend `Mark` and `Node`, with a line in the docs saying what they mean here.

### C2. Fields: TipTap's attributes, read from the Markdown

Each syntax declares its fields, and the definitions in C1 generate them:

- a link has `href`, `title` and `text`
- a heading has `level`
- an image has `src`, `alt` and `title`
- a callout has `type`, `folded` and `title`

```ts
editor.getAttributes('link')                  // { href, title, text } at the selection
editor.isActive('heading', { level: 2 })      // compares fields, as TipTap does
editor.commands.updateAttributes('link', { href })  // rewrites only the URL's text
```

`updateAttributes` changes the smallest stretch of text that holds the field, so undo,
collaboration and byte stability all keep working.

### C3. Node views rendered by React

```tsx
const ImageView = ({ fields, update, remove, select, selected }: NodeViewProps<ImageFields>) => (
  <figure data-selected={selected}>
    <img src={fields.src} alt={fields.alt} onDoubleClick={select} />
    <input value={fields.alt} onChange={e => update({ alt: e.target.value })} />
  </figure>
)

Image.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) })
```

- `update(fields)` writes the change back through C2, as one minimal edit.
- `select()` puts the cursor inside, which reveals the Markdown source. That is Folio's "edit
  source" gesture.
- The node's range is worked out when it is needed, never stored, so a stale position can't
  corrupt the document. That avoids TipTap's `getPos()`-may-be-undefined problem.
- Views stay mounted across edits, render through portals (so React context works), and are keyed
  by node identity.
- A view never hosts editable text. Blocks with a header and a body, such as callouts and details,
  replace only the header line, and the body stays ordinary editable text. That is Folio's honest
  equivalent of `NodeViewContent`, and it avoids the class of selection and IME bugs that editable
  node views bring.
- `core` defines a framework-neutral contract. `@folio-editor/react` provides
  `ReactNodeViewRenderer`, and a Vue or Svelte adapter could follow.

### C4. DOM handlers and files

There is an `addDOMHandlers()` extension key and a `handlers` editor option, TipTap's `editorProps`:

```ts
addDOMHandlers: () => ({
  click: ({ editor, event, pos, node }) => …,   // node: the syntax at pos, with its fields
  drop:  ({ editor, event, pos, files }) => …,  // return true when handled
  paste: ({ editor, event, markdown, files }) => …,
  keydown: ({ editor, event }) => …,
})
```

They run in priority order. The editor gains `drop` and `delete` events, and a `FileHandler`
extension turns pasted or dropped images into `![](…)` through your upload function.

### C5. The commands people reach for

All of these are text edits:

- `insertMarkdownAt(posOrRange, md)`, `deleteRange(range)`, `setTextSelection(range)`
- `extendRange('link')` (TipTap's `extendMarkRange`) and `updateAttributes(name, fields)`
- `toggleNode(name)`, `first([...])` and `command(fn)`

### C6. Querying the document

`editor.$nodes('heading', { level: 2 })` and `editor.$node('link')` return objects with:

- `name`, `from`, `to`, `text` and `fields`
- `markdown`, `parent` and `children`
- `update(fields)` and `setMarkdown(md)`

These cover outlines, tables of contents and linters without touching Lezer.

### C7. Styling hooks

- **One documented order** for what reaches an element: base class, then `HTMLAttributes`, then
  global attributes, then node-view output. TipTap has five overlapping ways and no stated order.
- **`addGlobalAttributes`**: add attributes to other extensions' elements without replacing them,
  for things like heading anchors, `dir`, or analytics data attributes.
- **`Focus`**: an `is-active-block` class on the lines of the block holding the cursor.
- **`Placeholder`** gets per-block text, `placeholder: ({ node }) => …`, and an `is-empty` class.
- **Selected widgets** get a `data-selected` attribute, TipTap's `ProseMirror-selectednode`.
- **`attributes`** may also be a function of the state.
- **Stylesheet partials**: `style/base.css`, `style/table.css` and so on, to import what you use. A
  typed token list is published for CSS-in-JS users.

### C8. Changing a running editor

- `editor.setOptions({ attributes, editable, … })`, plus option updates for extensions such as
  Placeholder text or Link's `openOnClick`.
- `registerExtension` accepts full extensions. Syntax, preview and commands move into CodeMirror
  compartments, and the document re-parses.

### C9. Rendering without an editor

`renderToHTML(markdown, extensions)` draws a document with the same classes and the same look, for
previews, server rendering and email. Node views can supply a static form.

### C10. A broken extension can't break typing

A preview handler or node view that throws is caught and reported once. Its node falls back to
plain text, and typing carries on. In TipTap, one throwing decoration stops every update.

---

## Not copied from TipTap, on purpose

- Shortcode and Pandoc syntax (`[mention id=…]`, `:::callout {type=info}`), and HTML fallback for
  overlapping marks. Definitions emit the syntax people already write.
- A content model that can reject input. Any string is a valid document, and unknown syntax shows as
  text.
- Node views that own editable content.
- Logic that is copied into apps and never gets fixes. Hooks are versioned; only visuals are copied.

---

## Build order

Each phase ends green on `scripts/check`. Phases 1 and 2 come first because they are what you see.

1. **Feel (A1–A6)**, with the screenshot tests (A7). Review gate: the side-by-side, signed off by you.
2. **UI kit (B)**: hooks, primitives and the Simple Editor template; the playground becomes the template.
3. **Syntax definitions and fields (C1, C2)**, with every built-in rewritten on them.
4. **Node views and handlers (C3, C4)**, with the image, callout header and table on React views in
   the template.
5. **The rest of the API (C5–C10)**.

## Decisions needed

1. **UI distribution**: copy-in via a shadcn registry (recommended), or a `react-ui` package?
2. **Names**: `Mark.create` / `Node.create` (recommended), or `Extension.inline` / `block` / `atom`?
3. **Bubble menu in the template**: off by default, matching TipTap (recommended), or on?
