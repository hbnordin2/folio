# Folio

A Markdown editor with TipTap's interface, where **the Markdown string is the document**.

Folio renders Markdown in place, the way Obsidian's live preview does: syntax such as `**`, `#` and
`[]()` hides until the cursor touches it, and the text you edit is always the file you save. On
top of that it has TipTap's API and feel: `Editor`, `Extension.create`, `commands`, `chain()`,
`can()`, `isActive()`, events, a bubble menu, a slash menu and a drag handle.

```ts
import { Editor, StarterKit } from '@folio-editor/core'
import '@folio-editor/core/style.css'

const editor = new Editor({
  element: document.querySelector('#editor'),
  content: '# Hello\n\nThis is **Markdown**.',
  extensions: [StarterKit],
  onUpdate: ({ editor }) => save(editor.getMarkdown()),
})

editor.chain().focus().toggleHeading({ level: 2 }).toggleBold().run()
```

## Packages

| Package | What it is |
|---|---|
| [`@folio-editor/core`](packages/core) | The editor, the extension API, the Markdown dialect, every built-in extension and the default stylesheet |
| [`@folio-editor/math`](packages/math) | `$inline$` and `$$display$$` math with KaTeX |
| [`@folio-editor/react`](packages/react) | `useEditor`, `useEditorState`, `<EditorContent>`, `<BubbleMenu>`, `<FloatingMenu>` |

`apps/playground` is the full TipTap-style editor (toolbar, menus, slash commands, link editing)
built on the public API only. Run it with `pnpm dev`.

## What is Markdown, and what is not

Folio's dialect is CommonMark, GitHub-Flavoured Markdown (tables, task lists, strikethrough) and
the common extensions: `==highlight==`, `$math$`, `> [!note]` callouts and toggles, and
`![](youtube-url)` embeds. Formatting with no Markdown form (underline, colour, fonts, alignment,
merged table cells) is not available, and pasting it from elsewhere keeps the text and drops the
formatting. [docs/tiptap-markdown-audit.md](docs/tiptap-markdown-audit.md) goes through TipTap
feature by feature.

## Documentation

- [docs/design/api.md](docs/design/api.md): the public API, and where it differs from TipTap
- [docs/linting.md](docs/linting.md): how the lint config was built, and what it leaves out
- [CONTRIBUTING.md](CONTRIBUTING.md): how to work on Folio

## Licence

MIT. Folio's default stylesheet follows TipTap's demo styles, which are MIT-licensed; see
[LICENSE](LICENSE).
