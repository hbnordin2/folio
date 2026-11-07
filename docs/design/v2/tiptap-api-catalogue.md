# TipTap styling and extension API: a catalogue for Folio

Sources: TipTap monorepo (`packages/core/src`, `packages/react/src`, `packages/extensions`, `packages/extension-*`), TipTap UI Components (`apps/web/src/components`, `packages/cli`), and Folio (`docs/design/api.md`, `packages/core/src`). Paths below are relative to those roots: `tiptap/…`, `ui/…` (= `tiptap-ui-components/apps/web/src/…`), `folio/…` (= `packages/core/src/…`).

Column "Folio" = **yes** (equivalent exists), **partial**, **no**, with the Folio name.

One finding up front: TipTap v3 now ships first-class Markdown on extensions (`markdownTokenizer`, `parseMarkdown`, `renderMarkdown`, `markdownOptions` in `tiptap/packages/core/src/Extendable.ts`) plus generators `createInlineMarkdownSpec`, `createBlockMarkdownSpec`, `createAtomBlockMarkdownSpec` (`tiptap/packages/core/src/utilities/markdown/`). It also added `addDecorations` with `ReactWidgetRenderer` (`tiptap/packages/react/src/ReactWidgetRenderer.tsx`). Both are the closest TipTap analogues to Folio's model and are covered in sections 2 and 3.

---

## 1. Styling

| # | Mechanism | What it is | Tiny example | Folio |
|---|---|---|---|---|
| S1 | Headless default | Core renders semantic HTML with no theme. Only a few structural rules are injected | `new Editor({ extensions:[StarterKit] })` renders bare `<p>`, `<h2>`… | **yes**. Core draws `folio-*` classes, theme is the optional `style.css` |
| S2 | Injected base CSS (`injectCSS`, `injectNonce`) | `tiptap/core/src/style.ts` (71 lines: `.ProseMirror` white-space, gapcursor, hideselection) injected as a `<style>` unless disabled. Nonce for CSP | `new Editor({ injectCSS:false })` | **partial**. CodeMirror's own theme injects; no `injectCSS` switch or nonce option (CM uses `EditorView.cspNonce`) |
| S3 | `.tiptap` / `.ProseMirror` root classes | Every editor root gets both; all themes are written against them | `.tiptap p.is-empty::before{…}` | **yes**. `.folio.cm-editor`, `.cm-content` |
| S4 | ProseMirror state classes | `.ProseMirror-focused`, `.ProseMirror-selectednode` (node selection), `.ProseMirror-gapcursor`, `.ProseMirror-hideselection` | `.ProseMirror-selectednode img{outline:2px solid}` | **partial**. `.cm-focused`, `.cm-selectionBackground`. No "selected widget" class |
| S5 | `editorProps.attributes` | Attributes (or a function of state) on the contenteditable | `editorProps:{ attributes:{ class:'prose max-w-none' } }` | **yes**. `attributes` option (static only, no `(state)=>attrs`) |
| S6 | `HTMLAttributes` option | Every node/mark extension merges `options.HTMLAttributes` into `renderHTML` | `Bold.configure({ HTMLAttributes:{ class:'font-black' } })` | **yes**. `HTMLAttributes` on every built-in, merged by `mergeAttributes` |
| S7 | `renderHTML` | Returns a DOMOutputSpec array, which decides tag, attrs and the content hole (`0`) | `renderHTML:({HTMLAttributes})=>['mark',mergeAttributes(this.options.HTMLAttributes,HTMLAttributes),0]` | **partial**. Preview handlers (`ctx.mark/lines`) style text but cannot choose a tag; text spans are always CM `<span>`s |
| S8 | `addAttributes().x.renderHTML` | Map one attribute to DOM attrs/styles | `color:{ renderHTML:a=>({ style:`color:${a.color}` }) }` | **no** (no attributes) |
| S9 | `addGlobalAttributes` | Inject an attribute (and its rendering) into other extensions' types | `addGlobalAttributes:()=>[{ types:['heading','paragraph'], attributes:{ textAlign:{ default:'left', renderHTML:a=>({style:`text-align:${a.textAlign}`}) } } }]` | **no**. Nearest: a higher-priority extension re-claiming the node name, which replaces rather than adds |
| S10 | Node views (vanilla) | `addNodeView` returns `{ dom, contentDOM, update, selectNode, stopEvent, ignoreMutation, destroy }` | `tiptap/packages/extension-details/src/details.ts:134` | **partial**. `ctx.replace(..., new WidgetType)`, but there is no `contentDOM`. Text inside cannot stay editable |
| S11 | Framework node views | `ReactNodeViewRenderer(Component, { as, className, attrs, update, stopEvent })`. Component gets `NodeViewProps` | `addNodeView:()=>ReactNodeViewRenderer(ImageUpload)` (`ui/components/tiptap-node/image-upload-node/image-upload-node-extension.ts:115`) | **no** |
| S12 | Mark views | `addMarkView` and `ReactMarkViewRenderer` for inline wrappers | `addMarkView:()=>ReactMarkViewRenderer(CommentMark)` | **no** |
| S13 | Decorations + framework widgets | `addDecorations(){ return { create:({state})=>[Decoration.Node(...)] } }`, plus `ReactWidgetRenderer(Component,{editor,pos,key,props})` | `tiptap/packages/core/src/Extendable.ts:220-250` | **yes/partial**. Preview handlers *are* this. No framework widget renderer |
| S14 | Focus extension | Adds `has-focus` class to the node(s) holding the cursor. `mode:'all'/'deepest'/'shallowest'` | `Focus.configure({ className:'has-focus', mode:'deepest' })` | **partial**. `ctx.touched`/`lineTouched` inside handlers. No generic block-level class |
| S15 | Placeholder extension | `is-empty`/`is-editor-empty` classes and `data-placeholder` on empty nodes, styled with `::before` | `Placeholder.configure({ placeholder:({node})=>node.type.name==='heading'?'Title':'Write…' })` | **partial**. `Placeholder` draws a widget on the empty cursor line. Per-block-type placeholders and classes are not offered |
| S16 | Selection extension | Keeps a `selection` class on the selected text when the editor blurs | `Selection.configure({ className:'selection' })` | **partial**. CM draws selection layers; no blurred-selection class |
| S17 | Tailwind / `prose` | Docs pattern: `editorProps.attributes.class='prose …'` plus `HTMLAttributes` with utility classes | as S5/S6 | **yes**. `attributes` + `HTMLAttributes`; `<EditorContent className="prose">` |
| S18 | UI-components token layer | SCSS: `:root` CSS variables `--tt-gray-light-*`, `--tt-brand-color-*`, `--tt-radius-*`; per-node partials (`tiptap-node/*/…-node.scss`) scoped to `.tiptap.ProseMirror`, dark via `.dark &` | `ui/styles/_variables.scss`, `ui/components/tiptap-node/paragraph-node/paragraph-node.scss` | **yes**. `--folio-*` tokens (~113 uses in `style.css`), dark via `prefers-color-scheme` and `[data-theme=dark]`. One file, not per-node partials |
| S19 | Data attributes for UI state | Components expose `data-active-state="on"`, `data-disabled`, `data-style` for styling | `ui/components/tiptap-ui/link-popover/link-popover.tsx:281` | n/a (no UI kit yet) |
| S20 | Static renderer / `generateHTML` | Render JSON to HTML/React without an editor, for read-only views | `generateHTML(json,[StarterKit])` | **no**. No "render Markdown with Folio's look, no editor" |

---

## 2. Extending

### 2a. Schema (TipTap) vs. syntax (Folio)

| Key | What | Example | Folio |
|---|---|---|---|
| `Node.create` / `Mark.create` | Typed schema entries; `Extension` for behaviour only | `Node.create({ name:'callout', group:'block', content:'block+' })` | **partial**. One `Extension.create`; syntax via `addMarkdownSyntax` (raw Lezer) |
| `content`, `group`, `marks`, `inline`, `atom`, `selectable`, `draggable`, `code`, `defining`, `isolating`, `whitespace` | Content model and editing semantics | `atom:true, inline:true` (mention) | **no**. Lezer decides structure. "atom"/"selectable" have no equivalent (widgets are hidden-text replacements) |
| Mark flags `inclusive`, `excludes`, `exitable`, `spanning`, `keepOnSplit` | Mark typing behaviour | `Link.extend({ inclusive:false })` | **no** (not needed: delimiters are text) |
| `addAttributes` (`default`, `parseHTML`, `renderHTML`, `rendered:false`, `keepOnSplit`) | Typed per-node fields | `level:{ default:1 }` | **no**. Fields are text ranges read by hand (`linkAt` in `folio/extensions/link.ts`) |
| `parseHTML` | Rules for HTML input | `parseHTML:()=>[{ tag:'mark' }]` | **partial**. `pasteHTML(html)→markdown\|null` (chain of responsibility) |
| `renderText` | Plain-text serialization (clipboard, `getText`) | Mention `renderText` | **partial**. `getText()` uses `reader-text.ts`, not per-extension |
| `markdownTokenizer`, `parseMarkdown`, `renderMarkdown`, `markdownOptions.indentsContent/htmlReopen` | Markdown in/out per extension (marked-based) | `markdownTokenizer:{ name:'highlight', level:'inline', start:'==', tokenize(src){…} }` | **yes, differently**. Lezer grammar; no render step needed (text is the document) |
| `createInlineMarkdownSpec` / `createBlockMarkdownSpec` / `createAtomBlockMarkdownSpec` | Generate tokenizer+parse+render for `[name a="b"]…[/name]`, `:::name {a=b}` and atom `:::name {…}` | `markdown: createAtomBlockMarkdownSpec({ nodeName:'youtube', requiredAttributes:['src'] })` | **no**. This is gap (a) |
| `extendNodeSchema` / `extendMarkSchema` | Add schema fields to other types | `extendNodeSchema:()=>({ selectable:false })` | **no** |
| `topNode`, `linebreakReplacement` | Doc root, hard-break mapping | — | n/a |

### 2b. Behaviour

| Key | What | Example | Folio |
|---|---|---|---|
| `addCommands` + module augmentation | Chainable commands `(...)=>({tr,state,dispatch,chain,can,commands,editor})=>bool` | `toggleHighlight:()=>({commands})=>commands.toggleMark(this.name)` | **yes**. `addCommands`, `({state,dispatch})`. Helpers `toggleWrap`, `setLinePrefix`, `insertBlock` |
| Core command library (~70: `insertContentAt`, `setNode`, `toggleNode`, `wrapIn`, `updateAttributes`, `extendMarkRange`, `deleteRange`, `setTextSelection`, `first`, `forEach`, `command`…) | Generic building blocks | `chain().focus().extendMarkRange('link').setLink({href}).run()` | **partial**. `focus`, `setMarkdown`, `insertMarkdown`, `selectAll` plus per-extension commands. No `insertMarkdownAt(range)`, `replaceRange`, `updateAttributes`, `extendRange`, `first`, `command` |
| `addKeyboardShortcuts` | Keymap with `this.editor` | `'Mod-Shift-h':()=>this.editor.commands.toggleHighlight()` | **yes** |
| `addInputRules` + `markInputRule`, `nodeInputRule`, `textblockTypeInputRule`, `wrappingInputRule`, `textInputRule` | Regex on typed text to transform | `markInputRule({ find:/(?:==)([^=]+)(?:==)$/, type:this.type })` | **n/a/partial**. Typing Markdown is already the input; `textInputRule`-style replacements (`(c)`→`©`, `->`→`→`) have no helper |
| `addPasteRules` + `markPasteRule`, `nodePasteRule`, `textPasteRule` | Regex on pasted text | Link autolink-on-paste, YouTube URL→node | **partial**. `paste` event can rewrite `markdown`; `pasteHTML`. No per-extension rule list |
| `transformPastedHTML` | Chain HTML cleaners | strip `style=` | **yes**. `pasteHTML` (first-wins rather than chained) |
| `editorProps.handleKeyDown/handleClick/handleDoubleClick/handleDOMEvents/handleDrop/handlePaste/handleTextInput/transformPasted/transformPastedText/clipboardTextSerializer` | Raw PM view props, per editor or via plugin | `editorProps:{ handleDrop:(view,e)=>uploadFiles(e) }` | **partial**. Only via `addCodeMirrorExtensions` (`EditorView.domEventHandlers`, as `Link` does). No editor-option or extension key |
| `addProseMirrorPlugins` | Raw plugins | `[new Plugin({ props:{…} })]` | **yes**. `addCodeMirrorExtensions` |
| `addDecorations` (`create`, `createInRange`, `update:'changedRanges'\|'manual'`, `shouldUpdate`) | Managed decorations | see S13 | **yes**. `addPreview` (block handlers run doc-wide; inline in viewport) |
| `dispatchTransaction({transaction,next})` | Middleware over every transaction | log/veto | **partial**. CM `EditorState.transactionFilter` via escape hatch |
| `enableInputRules` / `enablePasteRules` / `enableCoreExtensions` | Global switches | `enableInputRules:['link']` | **no** (little need) |
| `Suggestion` (`char`, `items`, `render`, `command`, `allow`, `allowSpaces`, `startOfLine`, `pluginKey`) | Trigger-char autocomplete | Mention, slash menus | **yes**. `Suggestion`, `SlashCommand` with TipTap's render contract |
| `FileHandler`, `DragHandle`, `UniqueID`, `TrailingNode`, `CharacterCount`, `UndoRedo`, `Typography` | Utility extensions | — | **partial**. `DragHandle`, `CharacterCount`, `History`, `MarkdownPaste` exist; no FileHandler (drop/paste files), Typography |

### 2c. Rendering (node/mark views)

| API | What | Folio |
|---|---|---|
| `NodeViewProps`: `node`, `editor`, `getPos()`, `selected`, `decorations`, `extension`, `HTMLAttributes`, `updateAttributes(attrs)`, `deleteNode()` (`tiptap/core/src/types.ts:750-810`) | The data and the write-back API a view gets | **partial**. A handler gets `ctx.node/from/to/text/children/sliceDoc`; a `WidgetType` gets `view` in `toDOM(view)` and must compute its range and dispatch itself (see `TableWidget.#mutate` in `folio/extensions/table/table-widget.ts`, `CheckboxWidget` in `lists.ts`) |
| `NodeViewWrapper` (`as`), `NodeViewContent` (editable hole, `as`) | Wrapper and editable content inside a React view | **no**. Hole is impossible; inner text can only stay as decorated CM text *around* widgets |
| Options `stopEvent`, `ignoreMutation`, `contentDOMElementTag`, `update`, `selectedOnTextSelection`, `trackNodeViewPosition` | Event/mutation control | **partial**. `WidgetType.ignoreEvent`, `eq`, `updateDOM` |
| `ReactRenderer` | Render any React component into a DOM node with editor context (used by suggestion popups) | **no** |
| `useReactNodeView()` | Hook inside node views (`onDragStart`, `nodeViewContentRef`) | **no** |

### 2d. Lifecycle, storage, composition

| API | What | Folio |
|---|---|---|
| `onBeforeCreate/onCreate/onUpdate/onSelectionUpdate/onTransaction/onFocus/onBlur/onDestroy` on extensions | Lifecycle with `this.editor/options/storage` | **yes** (+ `onModeChange`) |
| `addStorage`, `editor.storage[name]`, typed via `Storage` augmentation | Per-editor mutable state | **yes** (augmentation for storage typing: check, api.md shows untyped `editor.storage.characterCount`) |
| `priority` (default 100) | Ordering of plugins, keymaps, parse rules | **yes** |
| `configure` (deep-merges options), `extend` with `this.parent?.()` | Variants and overrides | **yes** (`HTMLAttributes` merged; other options shallow) |
| `addExtensions` | Bundles (StarterKit with `false` to disable members) | **yes**; check whether StarterKit accepts `{ link:false }` |
| `addOptions` with `this.parent?.()` to extend parent options | | **yes** via `field()` |

### 2e. Editor API

| API | What | Example | Folio |
|---|---|---|---|
| `getAttributes(name)` | Attributes of the mark/node at the selection | `editor.getAttributes('link').href` | **no** (only `linkAt(state,pos)` for links) |
| `isActive(name, attrs)` / `isActive(attrs)` | Active check, attribute match | `isActive('heading',{level:2})`, `isActive({textAlign:'right'})` | **yes** (name form) |
| `can()`, `chain()`, `commands` | | | **yes** |
| `$node(sel, attrs)`, `$nodes`, `$pos(pos)`, `$doc`; `NodePos` (`node, pos, from, to, range, attributes, textContent, content=` setter, `parent/children/before/after/closest/querySelector(All)`, `setAttribute`) (`tiptap/core/src/NodePos.ts`) | DOM-like query over the document | `editor.$nodes('heading',{level:2})?.map(h=>h.textContent)` | **no**. Users drop to `syntaxTree(editor.state)` |
| `getJSON/getHTML/getText({blockSeparator,textSerializers})`, `setContent`, `insertContent(At)` with `parseOptions` | Content I/O | | **partial**. `getMarkdown/setMarkdown/getText/insertMarkdown`. No HTML export, no `insertMarkdownAt(pos)` |
| `isEmpty`, `isEditable`, `isFocused`, `isDestroyed`, `isMounted` | | | **yes** (not `isMounted`) |
| `setEditable(bool, emitUpdate)`, `setOptions(partial)` | | | **yes** `setEditable`, **no** `setOptions` (but `setMode`) |
| `registerPlugin(plugin, handlePlugins)` / `unregisterPlugin(key)` | Attach at runtime | | **yes** `registerExtension` (keys + CM extensions only) |
| `extensionManager`, `schema`, `view`, `state` | Escape hatches | | **yes** `extensionManager`, `view`, `state` |
| Events `beforeCreate, create, update, selectionUpdate, transaction, focus, blur, destroy, paste, drop, delete, contentError, mount, unmount` | | | **partial**. Folio: + `paste` (rewritable), `modeChange`; missing `drop`, `delete`, `mount/unmount` |
| Helpers `findParentNode`, `findChildren(InRange)`, `getMarkRange`, `getNodeAttributes`, `getText(Between)`, `posToDOMRect`, `isNodeSelection`, `isTextSelection`, `mergeAttributes`, `generateHTML/JSON/Text` | Public toolbox | | **partial**. `ancestorAt`, `isInside`, `childrenNamed`, `mergeAttributes`, `toggleWrap`, `setLinePrefix`, `insertBlock`, `parseTable/serializeTable`. Missing a positional rect helper and a "node at pos" helper |

### 2f. React

| API | Folio |
|---|---|
| `useEditor({ immediatelyRender, shouldRerenderOnTransaction })`, `<EditorContent>`, `useEditorState({selector, equalityFn})`, `<EditorProvider>`/`useCurrentEditor()`, `<BubbleMenu>`/`<FloatingMenu>` with `shouldShow`, `options` (Floating UI) | **yes** for `useEditor`, `useEditorState`, `EditorContent`, `BubbleMenu`, `FloatingMenu`. **no** for `EditorProvider`/`useCurrentEditor` (the UI kit's `useTiptapEditor(providedEditor)` relies on it), `ReactRenderer`, `ReactNodeViewRenderer`, `ReactWidgetRenderer` |

### 2g. UI kit distribution (TipTap UI Components)

- Three layers: `tiptap-ui-primitive` (Button, Toolbar, Popover, DropdownMenu, Tooltip, Input, Card, Badge, Separator, Spacer); `tiptap-ui` feature components, each a folder of `use-x.ts` hook + `x-button.tsx` (mark-button, heading-dropdown-menu, link-popover, list-dropdown-menu, color-highlight-popover, image-upload-button, undo-redo…); `tiptap-node` per-node SCSS plus React node views (image-upload-node); template `tiptap-templates/simple/simple-editor.tsx`.
- Hook shape (`ui/components/tiptap-ui/mark-button/use-mark.ts`): pure functions `canToggleMark(editor,type)`, `isMarkActive`, `toggleMark`, `shouldShowButton`, then `useMark({editor,type,hideWhenUnavailable,onToggled})` returns `{ isVisible, isActive, canToggle, handleMark, label, shortcutKeys, Icon }`. The button is a thin view over the hook, so users can restyle the button or reuse only the hook.
- Distribution: `npx @tiptap/cli init` / `add <component>` copies source (shadcn-style) into the user's tree with `@/` aliases (`packages/cli/src/commands/{init,add}.ts`). Users own and edit the code; nothing is versioned in `node_modules`.

---

## 3. The 10 most valuable gaps for Folio, ranked

### 1. Declarative syntax definitions (gap a)
Writing `==x==` costs 39 lines of Lezer flanking logic (`folio/syntax/highlight.ts`) plus a preview, isActive and a command, and each new syntax repeats the same 4-key boilerplate (`folio/extensions/inline-marks.ts`). TipTap's answer (`createInlineMarkdownSpec` etc.) uses shortcode/Pandoc syntax because it must round-trip JSON. Folio can do better because the syntax *is* the format. Proposal: four factories that generate `addMarkdownSyntax` + `addPreview` + `addIsActive` + `toggle/set` commands + a `fields` reader (gap 3). Every generated part stays overridable via `extend`.

```ts
// Inline delimiter: GFM flanking rules, nesting, preview = inlineMark, toggleX, isActive
Mark.markdown({ name:'highlight', delimiter:'==', class:'folio-highlight', shortcut:'Mod-Shift-h' })
Mark.markdown({ name:'sup', open:'^', close:'^', tag:'sup' })        // asymmetric allowed

// Atom: a regex or a template; fields are named captures; renders a widget
Atom.markdown({ name:'wikilink', pattern:/\[\[(?<target>[^\]|]+)(?:\|(?<label>[^\]]+))?\]\]/,
  render: ({ fields }) => chip(fields.label ?? fields.target) })     // widget unless touched

// Line-prefix block: `!!! ` or `%% `; nests like Blockquote when `container: true`
Block.markdown({ name:'aside', prefix:'%% ', container:true, class:'folio-aside' })

// Fenced container: ::: name {attrs} … ::: , or ``` lang; body parsed as Markdown
Block.markdown({ name:'details', fence:':::', info:/^details(?:\s+(?<summary>.*))?$/,
  header: ({ fields }) => summaryWidget(fields.summary) })
```
Names: `Mark`/`Node` read as schema to TipTap users. That helps discoverability, but a Folio "Node" has no content model. `Extension.inline({...})`, `Extension.block({...})`, `Extension.atom({...})` avoid implying a schema. Factories return a normal `Extension`, so `configure`/`extend`/`priority` still work. Keep raw `addMarkdownSyntax` for anything the factories do not cover.

### 2. Framework widgets that edit the Markdown back (gap b)
TipTap: `ReactNodeViewRenderer` + `updateAttributes`/`deleteNode`/`getPos`, and `ReactWidgetRenderer` with a stable `key`. Folio's widgets hand-roll DOM and dispatch (`TableWidget.#mutate`, `CheckboxWidget`). Proposal: a framework-neutral widget contract in core, with a React adapter in `@folio-editor/react`.

```ts
// core: preview handler returns a widget backed by a renderer
ctx.replace(ctx.from, ctx.to, ctx.component(ImageView, { key:'image', props:{ src, alt } }))

// react
export const ImageView = ({ fields, range, editor, update, remove, select, touched }: WidgetProps<ImageFields>) =>
  <figure><img src={fields.src} alt={fields.alt} onClick={select}/>
    <input value={fields.alt} onChange={e => update({ alt: e.target.value })}/></figure>

Image.extend({ addPreview: () => ({ Image: reactWidget(ImageView) }) })
```
Write-back semantics, Markdown-first:
- `range()` resolves *lazily* to the node's current `{from,to}`: re-find the node by the widget's position mapped through changes. Never capture `from` at construction (the `getPos()`-may-be-undefined pitfall).
- `update(partialFields)` → calls the extension's `serialize(fields)` (generated by gap 1, or hand-written) and dispatches *one minimal change* (only the field's text range when the field maps to a range, e.g. the URL of `![alt](url)`), so undo, collaboration and byte-stability stay sane. `setMarkdown(text)` replaces the whole range for complex cases (tables).
- `remove()`, `select()` (moves the cursor inside so the raw text reveals; that is Folio's "edit source" gesture).
- The component stays mounted across re-decoration when `eq` says equal (derive `eq` from `key` + shallow fields), using `updateDOM` to rerender React with new props instead of recreating. Render into the `EditorContent` React tree via portals so context works (as TipTap's `ReactRenderer` does).
- Header-only widgets (callout header, details summary) use `ctx.widget`/`replace` on the head line only, and the body stays editable CM text. That is Folio's honest replacement for `NodeViewContent`. Document plainly that a widget can never host editable text.

### 3. `getAttributes` / fields from Markdown (gap c)
Proposal: each extension declares `addFields()` → `Record<nodeName, (node, state) => fields>`; the factories generate it. Editor API:
```ts
editor.getAttributes('link')        // { href, title, text } at the selection, {} if none
editor.getAttributes('heading')     // { level: 2 }
editor.getAttributes('image')       // { src, alt, title }
editor.isActive('link', { href:'https://x' })  // compared against fields, as TipTap
```
Also return ranges (`editor.getRange('link')` → `{from,to, fields: {href:{from,to,value}}}`) so commands can do `updateAttributes('link', { href })` by replacing just the field's text. `linkAt` becomes the reference implementation.

### 4. A document query API (`$node`-style)
TipTap's `NodePos` gives `editor.$nodes('heading',{level:2})`. Folio users currently need Lezer. Proposal: `editor.$nodes('heading', { level: 2 })` returning `{ name, from, to, text, fields, markdown, children, parent, setMarkdown(md), update(fields) }` built on the syntax tree and gap 3. Read is cheap; writes go through the same minimal-change path as widgets. Use for outlines, TOC, linters.

### 5. DOM and editor handlers as first-class keys (gap d)
Today they are only reachable through `addCodeMirrorExtensions` + `EditorView.domEventHandlers`. Proposal: an `addDOMHandlers()` extension key and an `editorProps`-like editor option, typed with editor-aware args and priority ordering:
```ts
addDOMHandlers: () => ({
  click: ({ editor, event, pos, node }) => …,      // node = innermost syntax node at pos, with fields
  drop:  ({ editor, event, pos, files }) => …,     // return true to handle
  paste: ({ editor, event, markdown, files }) => …,
  keydown: ({ editor, event }) => …,
})
```
Compile to `EditorView.domEventHandlers` ordered by `priority`. Add `drop` and `delete` events to `editor.on`. Ship a `FileHandler` built on it (paste/drop images → `onPaste(files, pos)` → `insertMarkdownAt`).

### 6. Position-aware content commands
Missing core commands that TipTap users reach for daily: `insertMarkdownAt(posOrRange, md)`, `deleteRange(range)`, `setTextSelection(range)`, `extendRange(name)` (TipTap `extendMarkRange`), `updateAttributes(name, fields)`, `first([...])`, `command(fn)`, `wrapIn(prefix)`/`toggleBlock(name)`. All are text edits, so they fit the model directly.

### 7. Styling hooks that TipTap users expect
- `attributes` accepting `(state) => attrs`, like `editorProps.attributes`.
- A generic block-state line class: `is-active-block`/`has-focus` on lines of the block holding the cursor (Focus extension), and `is-empty` + `data-placeholder` per block type (Placeholder with `placeholder: ({ node }) => …`).
- A `selected` widget state class (PM's `.ProseMirror-selectednode`) when the cursor sits directly before/after an atom widget or a widget is clicked.
- Per-feature CSS: split `style.css` into importable partials (`style/core.css`, `style/table.css`, `style/callout.css`) or `@layer folio` so overrides need no specificity fights. Publish the token list as a typed object for CSS-in-JS users.
- A `globalAttributes`-style hook: `addGlobalAttributes: () => [{ nodes:['ATXHeading*'], attributes: ({ fields }) => ({ id: slug(fields.text) }) }]`, which adds attributes to other extensions' rendered elements without re-claiming the node. This makes heading anchors, data attributes for analytics and `dir` possible.

### 8. UI building blocks (gap e)
TipTap separates pure functions (`canToggleMark`, `isMarkActive`, `toggleMark`), a hook (`useMark` → `{isVisible,isActive,canToggle,handleMark,label,shortcutKeys,Icon}`) and a copy-in button. Recommendation for Folio:
- **Package** the logic: `@folio-editor/react` exports headless hooks `useMark('bold')`, `useHeading()`, `useLink()` (fields + `set/unset`, using gap 3), `useList()`, `useUndoRedo()`, each built on `useEditorState` with selectors (not ad-hoc `selectionUpdate` listeners as `use-mark.ts` does), plus `EditorProvider`/`useCurrentEditor`. Logic needs bug fixes and versioning; a package delivers them.
- **Copy-in** the visuals: a `folio add toolbar|link-popover|slash-menu` CLI, or simply an `apps/playground`-sourced registry (shadcn registry JSON works with `npx shadcn add <url>`, so no custom CLI is needed). Users own the markup and CSS.
- Name-keyed metadata (`label`, `icon`, `shortcut`) should come from the extension (`addMeta()` or command metadata) rather than hard-coded tables like `MARK_SHORTCUT_KEYS`, which drift from real keymaps.

### 9. Read-only/static rendering
TipTap: `generateHTML`, `@tiptap/static-renderer`. Folio lacks a way to show a document with the same look and no editor (previews, SSR, email). Proposal: `renderStatic(markdown, extensions) → HTML` reusing the same preview handlers in "untouched" mode over a headless `EditorState`, or `editor.getHTML()` for the live doc. Widgets need an optional `toStaticHTML()`.

### 10. Runtime registration of full extensions and option updates
`registerExtension` rejects syntax, preview and commands (api.md §5). TipTap allows `registerPlugin` plus `setOptions`. Proposal: put syntax, preview and command sets in CM `Compartment`s and reconfigure on `registerExtension` (re-parse is cheap for documents of this size), and add `editor.setOptions({ attributes, editable, … })` and `extension.setOptions` via storage for things like Placeholder text or Link `openOnClick`.

Also worth noting but lower: `textInputRule` helpers (smart quotes, arrows; a `Typography` extension); typed `Storage` augmentation; `StarterKit.configure({ x:false })`; per-extension `renderText` for `getText()`; a `transaction` middleware key (`dispatchTransaction`) for read-only regions or validation.

---

## 4. TipTap pitfalls worth not copying

1. **Lossy, non-standard Markdown.** `createInlineMarkdownSpec` emits shortcodes like `[mention id="madonna" label="Madonna"]` and `createBlockMarkdownSpec` emits Pandoc `:::callout {type=info}` (`tiptap/core/src/utilities/markdown/*.ts`). `markdownOptions.htmlReopen` exists because the JSON→Markdown serializer cannot always write overlapping marks back as Markdown and falls back to `<em>` (`Extendable.ts:356-375`). Folio's byte-stable round-trip is the selling point; factories must emit the syntax users already write.
2. **Positions that go stale.** `getPos()` returns `number | undefined` (`NodeViewProps`), and widgets need a "stable, position-independent key" or they remount and lose state (`ReactWidgetRenderer.tsx` docs). Folio's widgets should resolve ranges lazily and key by identity, not position.
3. **Decorations that can freeze the editor.** `addDecorations` docs: `create` "must not throw. An exception escapes through `editor.commands.*` and stops the document from updating" (`Extendable.ts:240-241`). Folio should catch and log per handler so one bad preview handler cannot break typing.
4. **Re-render footguns in React.** `shouldRerenderOnTransaction` is "legacy behavior that will be removed" and `immediatelyRender` needs SSR detection with a dev warning (`react/src/useEditor.ts:28-34,101-107`). Folio already defaults to selector-based `useEditorState`; keep that and never re-render on every transaction.
5. **Option churn and deprecations.** Mention: `renderLabel` deprecated for `renderText`+`renderHTML` (`extension-mention/src/mention.ts:42`); `suggestion` vs `suggestions`. Link: `validate` deprecated for `shouldAutoLink` + `isAllowedUri` (`extension-link/src/link.ts:92-137`). Pick one shape per concern before 1.0.
6. **Several overlapping ways to style one element.** `HTMLAttributes` option, `addAttributes().renderHTML`, `addGlobalAttributes`, `renderHTML`, node views and decorations can all set classes on the same node, with merge order the user must learn. Folio should keep one documented order: base class → `HTMLAttributes` → global attributes → handler output.
7. **"Headless" that still injects CSS.** Core injects a `<style>` tag unless `injectCSS:false`, and CSP needs `injectNonce` (`core/src/style.ts`, `types.ts:318-322`). Folio should keep its "no CSS unless imported" stance and document CodeMirror's own base theme and `EditorView.cspNonce`.
8. **UI kit logic that is copied, not versioned, and hard-codes the schema.** `use-mark.ts` hard-codes mark names, shortcuts (`MARK_SHORTCUT_KEYS`, a second copy of the keymap that nothing keeps in sync with `addKeyboardShortcuts`) and special cases (`isNodeTypeSelected(editor,["image"])`). It also reads `isActive` at render while only subscribing to `selectionUpdate` for visibility. Copy-in means these bugs never get fixed in user projects. Version the logic, copy only the visuals.
9. **Schema strictness surfacing as runtime errors.** `enableContentCheck`/`emitContentError`/`contentError` event exist because content can be invalid for the schema (`types.ts:424-452`). Folio has no invalid input. Do not introduce a content model in the syntax factories that could reject text; unknown syntax should simply render as text.
10. **Node views that own their DOM.** `stopEvent`, `ignoreMutation`, `contentDOMElementTag`, `selectedOnTextSelection` (`types.ts:760-778`, `NodeView.ts:166`) are the cost of letting a component own editable content. Folio's text-stays-editable model avoids this class of selection and IME bugs. Keep widgets non-editable and reveal source on touch.
