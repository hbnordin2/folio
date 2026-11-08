# ui-kit Specification

## Purpose
The UI kit gives Folio a toolbar, menus and a template at TipTap's level, built from versioned
logic and copy-in visuals, with labels and shortcuts that come from the extensions themselves.

## Requirements

### Requirement: Extensions describe their features

A built-in extension MUST describe each feature it adds with a label, and with the keyboard shortcut
that its keymap binds, when it binds one.

#### Scenario: A described shortcut is the bound shortcut

- **WHEN** the metadata for `bold` names a shortcut and that shortcut is pressed
- **THEN** the selected text becomes bold
- **TEST** `packages/core/test/meta.browser.test.ts` › "the shortcut in a feature's metadata runs that feature"

#### Scenario: An absent feature has no metadata

- **WHEN** the editor is created without the table extension
- **THEN** the metadata for `table` is undefined
- **TEST** `packages/core/test/meta.browser.test.ts` › "a feature no extension provides has no metadata"

### Requirement: Hooks follow the editor without extra renders

Each hook MUST reflect the editor's current state and MUST NOT re-render its component when the
values it returns have not changed.

#### Scenario: A mark hook follows the selection

- **WHEN** the cursor moves into bold text
- **THEN** `useMark('bold')` returns active, and returns inactive again when the cursor leaves
- **TEST** `packages/react/test/hooks.browser.test.tsx` › "useMark follows the cursor in and out of bold text"

#### Scenario: Typing does not re-render a toolbar button

- **WHEN** text is typed in a plain paragraph
- **THEN** a component that uses `useMark('bold')` does not render again
- **TEST** `packages/react/test/hooks.browser.test.tsx` › "typing plain text does not re-render a mark hook"

#### Scenario: The link hook reads and writes the URL

- **WHEN** the cursor is in `[docs](https://a.dev)` and the hook sets `https://b.dev`
- **THEN** the Markdown is `[docs](https://b.dev)`
- **TEST** `packages/react/test/hooks.browser.test.tsx` › "useLink reads and rewrites the link at the cursor"

### Requirement: The toolbar is one keyboard stop

The toolbar MUST take one tab stop, and arrow keys MUST move focus between its controls.

#### Scenario: Arrow keys move along the toolbar

- **WHEN** focus is on the first toolbar control and the right arrow key is pressed
- **THEN** focus moves to the next enabled control, and only the focused control is in the tab order
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "arrow keys move focus along the toolbar"

### Requirement: Toolbar controls run their features

A toolbar control MUST run its feature on the editor, and MUST show whether the feature is active.

#### Scenario: The bold button bolds the selection

- **WHEN** a word is selected and the bold button is pressed
- **THEN** the word is wrapped in `**` and the button reports itself as pressed
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "the bold button bolds the selection and shows it is pressed"

#### Scenario: The heading menu sets the heading

- **WHEN** the heading menu is opened and "Heading 2" is chosen
- **THEN** the line starts with `## `
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "the heading menu turns the line into a heading"

#### Scenario: A button's tooltip shows its shortcut

- **WHEN** the pointer rests on the bold button
- **THEN** a tooltip shows "Bold" and the platform's form of the bold shortcut
- **TEST** `packages/ui/test/toolbar.browser.test.tsx` › "a button's tooltip names it and shows its shortcut"

### Requirement: The link popover edits the link at the cursor

The link popover MUST show the URL of the link at the cursor and MUST rewrite or remove that link.

#### Scenario: Editing a link's URL

- **WHEN** the cursor is in a link, the popover's address is changed and Enter is pressed
- **THEN** only the link's URL changes in the Markdown
- **TEST** `packages/ui/test/link-popover.browser.test.tsx` › "the link popover rewrites the URL of the link at the cursor"

### Requirement: The slash menu inserts blocks

Typing `/` MUST open a menu of blocks that filters as the query grows, and choosing an item MUST
replace the query with that block.

#### Scenario: Choosing a block from the slash menu

- **WHEN** `/h2` is typed and Enter is pressed
- **THEN** the menu closes and the line is `## `
- **TEST** `packages/ui/test/slash-menu.browser.test.tsx` › "the slash menu filters and inserts the chosen block"

### Requirement: Every registry item can be installed

Every item in the UI registry MUST list files that exist and every npm package its files import.

#### Scenario: The registry matches the source

- **WHEN** the registry is built
- **THEN** each item's files exist and each package imported by those files is listed as a dependency or comes from another listed item
- **TEST** `packages/ui/test/registry.unit.test.ts` › "every registry item lists its files and their imports"

### Requirement: The slash menu shows what could be typed instead

An item with a `markdown` hint MUST show it beside its title when typed Markdown makes blocks in the current editor, and MUST NOT show it when typed characters stay literal. The hint MUST NOT change the option's accessible name.

#### Scenario: Hints in Document mode

- **WHEN** `/` is typed on an empty line in document mode
- **THEN** Heading 1 shows `#`, Bullet list shows `-`, Task list shows `- [ ]`, Quote shows `>`, Code block shows no hint, and the option is still named `Heading 1`
- **TEST** `packages/ui/test/slash-menu.browser.test.tsx` › "items show the Markdown that makes them"

#### Scenario: Typed characters stay literal

- **WHEN** `/` is typed in document mode with `markdownShortcuts: 'none'`, and then the mode is switched to live and `/` is typed again
- **THEN** no item shows a hint at first, and Heading 1 shows `#` in live mode
- **TEST** `packages/ui/test/slash-menu.browser.test.tsx` › "no hints where typed characters stay literal"

### Requirement: A default hint is true

Every `markdown` hint on a default slash item, typed at the start of an empty line in document mode followed by a space and text, MUST make that item's block.

#### Scenario: Every hint, typed

- **WHEN** each default item's hint is typed character by character in an empty document-mode editor, followed by a space and `a`
- **THEN** the Markdown is the hint, a space and `a`, and the reader's text is `a`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "every default slash hint makes its block when typed"

#### Scenario: What editors report

- **WHEN** `markdownShortcuts` is read in document mode with no option, with `'none'`, and in live mode with `'none'`
- **THEN** it is `blocks`, then `none`, then `all`
- **TEST** `packages/core/test/document-mode.browser.test.ts` › "editor.markdownShortcuts says what typed Markdown does"
