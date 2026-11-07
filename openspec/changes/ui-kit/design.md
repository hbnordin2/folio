# Design: the UI kit

Part B of `docs/design/v2/README.md`. This file records the decisions that shape the code.

## Three layers

1. **Metadata (core).** `addMeta()` returns `Record<feature, { label, icon?, shortcut?, group? }>`.
   A built-in declares each shortcut once, as a constant used by both `addKeyboardShortcuts` and
   `addMeta`. `editor.getMeta(feature)` reads it, and returns `undefined` for a feature no installed
   extension describes.
2. **Logic (`@folio-editor/react`, published).** Hooks select from the editor with
   `useEditorState`, so a hook re-renders only when its selected values change. They take the
   editor from an argument or from `EditorProvider`. They contain no markup.
3. **Visuals (`packages/ui`, copy-in).** Components are thin views over the hooks. They are styled
   with plain CSS and `--folio-ui-*` tokens that reuse the editor's scales, so the chrome and the
   document share one palette. Users copy them with the shadcn CLI and edit freely.

## Why copy-in for visuals

Visual code is the part users most want to change, and the part least likely to need fixes once it
works. Logic is the opposite, so it ships as a versioned package. TipTap ships both as copy-in
code; its logic then drifts in every project (`use-mark.ts` keeps its own copy of the shortcuts).

## Accessibility

The toolbar is one tab stop with roving focus (arrow keys, Home and End), as the WAI-ARIA toolbar
pattern specifies. Menus and popovers use Radix, which provides keyboard support, focus return and
`aria-*` wiring. Every icon button has an accessible name, and its tooltip shows the shortcut.

## The slash menu in React

`SlashCommand` takes a renderer with DOM callbacks. The kit adapts it with a small external store:
the renderer callbacks write `{ items, query, selected, rect }` to the store, and a React component
subscribes with `useSyncExternalStore` and renders a portal positioned by Floating UI. Arrow keys
and Enter reach the store through `onKeyDown`.

## Where in the code

- `packages/core/src/extension/extension.ts`: `addMeta`, `ExtensionMeta`.
- `packages/core/src/editor/editor.ts`: `getMeta`.
- `packages/react/src/`: `editor-context.ts`, `editor-provider.tsx`, `hooks.ts`, `format-shortcut.ts`.
- `packages/ui/src/`: `primitives/`, `components/`, `templates/simple-editor/`, `icons.tsx`,
  `styles/`.
- `packages/ui/registry.json` and `scripts/registry.ts`, which builds the item files and checks that
  every import is covered.
- `apps/playground/`: renders the template.

## Limits

None found that drop work silently. A hook given no editor returns inactive, unavailable values and
renders nothing it would need an editor for.
