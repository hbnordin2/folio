# Design: syntax definitions and fields

Sections C1 and C2 of `docs/design/v2/README.md`. This file records the decisions that shape the
code.

## A definition is an extension

`Mark.create(config)` and `Node.create(config)` take an `ExtensionConfig` plus `syntax`, and
optionally `shortcut`, `meta`, `fields` and `className`. They return an `Extension` whose config
holds generated keys, with the keys the caller wrote laid over them. So a generated part is replaced
by writing that key, and nothing else about extensions changes.

The generated keys:

| Key | Generated from |
|---|---|
| `addMarkdownSyntax` | `syntax`, unless it binds to an existing node |
| `addPreview` | the kind's default look, with `className` (default `folio-<name>`) and `HTMLAttributes` |
| `addSyntaxNodes` | the Lezer node name and the fields |
| `addCommands` | `toggle<Name>` for a mark, a prefix block and a fence |
| `addKeyboardShortcuts` | `shortcut`, bound to the toggle command |
| `addMeta` | `meta` and `shortcut`, so a shortcut is declared once |
| `addOptions` | `{ HTMLAttributes: {} }` when the caller writes none |

Lezer node names come from the extension name in Pascal case: `highlight` gives `Highlight` and
`HighlightMark`, so a definition rewrites a built-in without renaming its nodes or classes.

The names follow the approved decision: `Mark` and `Node`. A Folio node is a kind of Markdown
syntax, not a schema node with a content model; the docs say so.

## Fields

`addSyntaxNodes()` returns `Record<feature, { node: string | RegExp, fields }>`. A field reads a
value from a node and may write one back:

```ts
interface Field {
  read(node: FieldNode): FieldValue
  write?(node: FieldNode, value: FieldValue): readonly ChangeSpec[] | null
}
```

`FieldNode` is the Lezer node with the state. Helpers build common fields: `childText('URL')`
reads and writes a child node's text, and pattern and fence definitions build one field per named
group from the match indices (the regular expression's `d` flag), so a write replaces exactly the
group's text.

- `getAttributes(name)` reads every field of the innermost node of that feature at the cursor.
- `isActive(name, fields)` uses an extension's own `addIsActive` check when it has one. Otherwise it
  is true when the selection is inside the feature's node and each given field equals the read
  value.
- `updateAttributes(name, fields)` collects every field's changes into one transaction. It returns
  false, changing nothing, when there is no such node at the cursor or a field cannot be written.

The editor answers these from the syntax tree when asked. It stores no node and no position.

## The four kinds of node

- **pattern**: an inline parser that runs the expression anchored at each position, after a cheap
  check of the first character when the expression starts with a literal. Default look: the match
  drawn with its class; no syntax is hidden, because the text is all there is.
- **prefix**: a composite block, like a quote. Every line carries `<Name>Mark` for its marker, and a
  blank continuation may drop the trailing space. Default look: each line gets the class, and the
  marker hides until its line is touched, then shows in the gutter, as the quote's does. Command:
  `toggle<Name>` adds the marker to every selected line, or removes it when every non-blank line has
  it.
- **fence**: a composite block whose continuation reads the previous line. The opening line is the
  fence and an info string that must match `info`; the block continues until a bare fence at least
  as long as the opening, as code fences do. That makes nesting work with longer outer fences
  (`::::`). The body is parsed as Markdown and stays editable. Default look: the fence lines take
  `<class>-fence`, their fence characters hide until touched, and the body lines take the class.
- **node**: no parser and no default look; it gives an existing grammar node a name and fields.

## Built-ins

Bold, italic, strike, code and highlight are marks; highlight's 39-line parser becomes
`{ delimiter: '==' }`. Heading, link, image and code block bind with `node` and gain `level`,
`href`/`title`/`text`, `src`/`alt`/`title` and `language`. The quote is a bound `prefix` that keeps
its own command, which replaces another block marker rather than nesting. The callout binds its
existing `Callout` node and gains `type`, `folded` and `title`.

Lists and tables stay hand-written. Their behaviour (continuing markers, renumbering, cell
navigation) is most of their code and no definition kind would describe it. That is narrower than
"and the rest" in the v2 design, on purpose.

## Where in the code

- `packages/core/src/definition/`: `mark.ts`, `node.ts`, `fields.ts`, and one file per generated
  parser (`delimiter-syntax.ts`, `pattern-syntax.ts`, `prefix-syntax.ts`, `fence-syntax.ts`). It
  joins the kernel group in `archangel.config.ts`, so it may not import a built-in.
- `packages/core/src/extension/`: `addSyntaxNodes` and its collection.
- `packages/core/src/editor/editor.ts`: `getAttributes`, `isActive`; `command-manager.ts`:
  `updateAttributes`.

## Limits

- A pattern node is inline only, and cannot span lines.
- A fence container without a closing fence runs to the end of the document, as a code fence does.
