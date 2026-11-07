# Why Folio looks worse than TipTap: a visual audit

![Folio today beside TipTap's Simple Editor](side-by-side.png)

The comparison is with TipTap's Simple Editor template (MIT, `ueberdosis/tiptap-ui-components`),
captured from https://template.tiptap.dev/preview/templates/simple at 1100×900. TipTap's values
below come from its stylesheets: `styles/_variables.scss`, `tiptap-templates/simple/simple-editor.scss`
and `tiptap-node/*/*.scss`.

The gap is not one big thing. It is about twenty small ones, and they add up. They fall into three
groups: rhythm, chrome, and Folio-specific problems that TipTap does not have.

## 1. Rhythm: the text column

| | TipTap | Folio today | Effect |
|---|---|---|---|
| Content font | DM Sans, optical sizing | inherits the page (system font) | Generic, slightly cramped |
| Column | 648px, 3rem side padding | 44rem (704px), 1.5rem padding | Lines too long; text near the edge |
| Paragraph gap | `margin-top: 20px` | a blank line: one full line (25.6px), plus nothing | Gaps are as tall as text lines, so paragraphs feel double-spaced |
| H1 / H2 / H3 | 1.5em / 1.25em / 1.125em, weight 700/700/600, top margin 3em / 2.5em / 2em, little bottom margin | 1.75em / 1.4em / 1.15em, top padding 2rem + the blank line above | Headings too big, and the space above them is padding plus a blank line, so it is uneven |
| Lists | real indent, disc → circle → square by depth, hanging indent for wrapped lines | bullet widget, nesting shows as two leading spaces, wrapped lines run under the bullet | Nested lists look broken |
| Task checkbox | custom 1em square, filled near-black when checked with a white check mask, 80ms transition; done text at 50% opacity, struck | native checkbox tinted purple | Looks like a form, not a document |
| Code block | light: 4% grey fill, 1px border, 6px radius, 1em padding | near-black block, white text, a floating "ts" label | Heavy; the darkest thing on the page draws the eye |
| Inline code | grey fill, 1px border, 0.875em | lavender fill, no border | Reads as a highlight, not code |
| Blockquote | 0.25em solid bar in the text colour, italic content | 3px faint grey bar | Quote barely registers |
| Selection | `rgba(157,138,255,.2)` lavender | similar | Fine |
| Highlight | yellow and blue tones from a palette | one yellow | Fine, but only one colour |

## 2. Chrome: toolbar and menus

| | TipTap | Folio playground |
|---|---|---|
| Bars | one 44px sticky toolbar, centred groups, hairline separators | two stacked bars (a brand header and a tool row), left aligned, a word count crammed right |
| Icons | one SVG stroke icon set (lucide style), 16px, muted grey, same weight | Unicode glyphs and emoji: ↶ ❝ ⓘ ▦ ∑ 🔗. Different sizes, weights and baselines |
| Buttons | 32px, 12px radius, 0.2s eased background transitions, tooltips with shortcuts | 32px, 8px radius, no tooltips (only `title`), no transitions |
| Dropdowns | Radix menus with an icon per item, a check on the active one, enter/exit animation | plain list, no icons, no animation |
| Selection | no bubble menu in the template: just the soft highlight | a bubble menu appears on every selection |
| Placeholder | italic "Write, type '/' for commands…" | upright, different text per case |

## 3. Problems TipTap does not have

These come from editing Markdown text in place. TipTap avoids them by having no syntax; Folio has to
solve them on purpose.

1. **The text jumps when syntax appears.** Put the cursor in a heading and `## ` appears in front of
   it, pushing the whole line right. The same happens for `> `, `- ` and `1. `. Obsidian has this
   problem too, and it is the main reason live preview feels twitchy.
2. **Blank lines are the spacing.** Markdown separates blocks with blank lines, and CodeMirror shows
   each one as a full line of text height. So spacing depends on how many blank lines the author
   typed, and it can't be made smaller than a line.
3. **Lines are flat.** CodeMirror lays out one line at a time, so a list item's wrapped second line
   sits under its bullet unless each line is given its own hanging indent.
4. **Widgets reserve space.** The table's column-control row is invisible until hover but still
   takes up its height, which is why the table sits in a gap.

## What fixing it takes

Groups 1 and 2 are a stylesheet and a UI kit: match TipTap's tokens and build the chrome from real
components. Group 3 needs editor work, set out in the v2 design:

- **Hang block syntax in the gutter.** When revealed, `#`, `>`, `-` and `1.` are drawn to the left
  of the text column, so the text never moves.
- **Make blank lines small.** A blank line between blocks becomes a short gap (about 0.6em). It grows
  to full height only while the cursor is on it, so you can still type there. Block spacing then
  comes from the stylesheet, as TipTap's margins do.
- **Indent each list line.** Every line of a list item gets padding for its depth and a negative
  text indent for its marker, so wrapped lines hang like HTML lists.
- **Put widget controls in an overlay.** Table controls float outside the grid instead of taking
  space in it.
