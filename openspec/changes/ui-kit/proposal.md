# Proposal: the UI kit

## Why

The playground's chrome is the worst part of Folio: two stacked bars, Unicode glyphs and emoji as
icons, no tooltips, plain menus. TipTap's Simple Editor shows what good looks like, and how it is
built: versioned logic, accessible primitives, and visual components that users copy into their app
and own. This change is phase 2 of the approved v2 design (`docs/design/v2/README.md`, part B).

## What Changes

- Extensions describe themselves through a new `addMeta()` key: a label, an icon name and the
  keyboard shortcut, keyed by feature. The toolbar reads these, so it can never disagree with the
  real keymap.
- `@folio-editor/react` gains `EditorProvider` and `useCurrentEditor`, and headless hooks:
  `useMark`, `useHeading`, `useList`, `useBlock`, `useLink`, `useUndoRedo`, `useCounts`, and a
  `formatShortcut` helper. Each re-renders only when its own values change.
- A new private workspace package, `packages/ui`, holds copy-in source: primitives (Button, Toolbar,
  Tooltip, DropdownMenu, Popover, Input, Kbd), feature components (mark buttons, heading and list
  menus, block buttons, link popover, insert menu, slash menu, theme toggle) and a Simple Editor
  template. It uses Lucide icons and Radix primitives, as TipTap's kit does.
- A shadcn registry, built from `packages/ui`, lets users run `npx shadcn add <url>/simple-editor`.
- The playground becomes the Simple Editor template.

Out of scope: the syntax definitions, fields, node views and other API work of phases 3 to 5. The
link popover reads link fields through the existing `linkAt` helper until phase 3 adds fields.

## Capabilities

### New Capabilities

- `ui-kit`: extension metadata, the headless hooks, and the behaviour of the toolbar, menus, link
  popover, slash menu and template.

### Modified Capabilities

None.

## Impact

`packages/core` (the `addMeta` key and metadata on built-ins), `packages/react` (hooks and
provider), a new `packages/ui`, `apps/playground` (rewritten as the template, in React),
`archangel.config.ts`, `.oxlintrc.json` (React rules for the new folders) and the registry build.
