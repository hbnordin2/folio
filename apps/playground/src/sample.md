# Folio

This editor has **no document model** besides the Markdown you see in the `.md` panel. Move your cursor into any *formatted* text and the raw syntax appears; move away and it renders again.

Type `/` on an empty line for the block menu, select text for the bubble toolbar, or hover a block and grab the ⠿ handle to move it.

## Inline marks

You get **bold**, *italic*, ~~strikethrough~~, `inline code`, ==highlights==, inline math like $e^{i\pi} + 1 = 0$, and [links](https://tiptap.dev). Put your cursor in a link to edit its URL.

## Lists

- Bullets render as dots
- Press Enter to continue a list
  - Nested items work too
  - Drag me by the handle

1. Numbered lists
2. Keep their numbers

- [x] Task lists are GFM
- [ ] Click a checkbox to toggle the `[ ]` in the text
- [ ] Nothing hidden: the file is just `- [ ]`

## Callouts

> [!tip] Callouts are Obsidian syntax
> They're just blockquotes with a `[!type]` tag, so any Markdown tool still shows them as quotes.

> [!note]- A toggle (click the chevron)
> Folded by default. The fold state is the `-` / `+` in the Markdown.

## Tables

| Feature    | Markdown       | Status          |
| ---------- | :------------: | --------------: |
| Highlight  | `==x==`        | **rendered**    |
| Math       | `$x$`, `$$x$$` | rendered        |
| Underline  | n/a            | ~~binned~~      |

Click a cell to edit it. Tab moves between cells; Enter goes down; hover for row, column and alignment controls.

## Media

An image line plays audio or video when its URL points to a media file, and YouTube and Vimeo links embed. Drop an audio or video file here to add one.

![A T. rex roar](https://interactive-examples.mdn.mozilla.net/media/cc0-audio/t-rex-roar.mp3)

![Flower](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4)

## Math

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

## Code

```ts
// Code blocks use TipTap's dark style
function greet(name: string): string {
  return `Hello, ${name}`
}
```

---

## Outside the dialect

Raw HTML like <u>underline</u> isn't part of the dialect, so it's flagged rather than rendered. Paste rich text from a web page or Google Docs and it's converted to Markdown, with unsupported formatting dropped.
