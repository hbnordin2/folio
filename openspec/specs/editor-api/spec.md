# editor-api Specification

## Purpose
The editor API beyond defining features: commands that edit and select by position and feature,
queries over the document, styling hooks, changes to a running editor, rendering without an editor,
and isolation of extensions that throw, so an app can build on Folio as it would on TipTap.

## Requirements

### Requirement: Commands edit and select by position and feature

The editor MUST provide `insertMarkdownAt`, `deleteRange`, `setTextSelection`, `extendRange`,
`toggleNode`, `first` and `command`, each a text edit or selection change that chains and undoes
like any command.

#### Scenario: Positions and ranges

- **WHEN** `insertMarkdownAt`, `deleteRange` and `setTextSelection` run with positions and ranges, including one past the end
- **THEN** the text changes at those positions, a range past the end is cut to the document, and an empty range deletes nothing
- **TEST** `packages/core/test/commands.browser.test.ts` › "insertMarkdownAt, deleteRange and setTextSelection edit and select by position"

#### Scenario: Selecting a whole node

- **WHEN** the cursor is in a link and `extendRange('link')` runs
- **THEN** the whole link is selected; outside a link it returns false
- **TEST** `packages/core/test/commands.browser.test.ts` › "extendRange selects the whole node at the selection"

#### Scenario: Toggling by name, and the first command that applies

- **WHEN** `toggleNode('heading', { level: 2 })` runs, then `first` with a failing, a succeeding and a third command
- **THEN** the line becomes a level-2 heading, and `first` runs only the first two
- **TEST** `packages/core/test/commands.browser.test.ts` › "toggleNode runs the feature toggle, and first stops at the first command that applies"

### Requirement: The document can be queried by feature

`editor.$nodes(name, fields?)` and `editor.$node(name, fields?)` MUST return handles with the node's
range, text, Markdown, fields, parent and children, and a handle MUST refuse to write once the
document has changed.

#### Scenario: Finding nodes

- **WHEN** a document has headings of levels 1, 2, 2 and 3
- **THEN** `$nodes('heading', { level: 2 })` gives the two level-2 headings with their reader text and Markdown
- **TEST** `packages/core/test/query.browser.test.ts` › "finds nodes by feature and fields, with their text and Markdown"

#### Scenario: Structure and stale handles

- **WHEN** a handle updates its node, and then an older handle tries to write
- **THEN** the first write applies, the stale one returns false, and a fresh query writes again
- **TEST** `packages/core/test/query.browser.test.ts` › "a handle knows its parent and children, and writes until the document changes"

### Requirement: Styling hooks

Folio MUST let an app add attributes to other extensions' elements, mark the focused block, show
per-block placeholders, and compute the editable element's attributes from the state.

#### Scenario: Global attributes

- **WHEN** an extension adds an `id` to headings and a data attribute to links
- **THEN** the heading's line carries the `id` and a span over the link text carries the data attribute
- **TEST** `packages/core/test/styling.browser.test.ts` › "global attributes reach other extensions’ elements: lines for a block, a span for inline text"

#### Scenario: The focused block

- **WHEN** the cursor is in the second item of a list
- **THEN** with `shallowest` both list lines carry `is-active-block`, and with `deepest` only the item's line does
- **TEST** `packages/core/test/styling.browser.test.ts` › "Focus marks the lines of the block holding the cursor"

#### Scenario: Placeholders per block

- **WHEN** the cursor is on a line holding only `## `, then on an empty line
- **THEN** the placeholder function is given the heading with its level, and then no node, and the line carries `is-empty`
- **TEST** `packages/core/test/styling.browser.test.ts` › "Placeholder text depends on the block, and its line is marked empty"

#### Scenario: Attributes from the state

- **WHEN** `attributes` is a function of the state
- **THEN** the editable element's attributes follow each change, and it keeps `folio-content`
- **TEST** `packages/core/test/styling.browser.test.ts` › "attributes may be a function of the state"

#### Scenario: The token list matches the stylesheet

- **WHEN** `FOLIO_TOKENS` is compared with the custom properties `style/tokens.css` defines
- **THEN** they are the same set
- **TEST** `packages/core/test/tokens.browser.test.ts` › "lists exactly the custom properties tokens.css defines"

### Requirement: A running editor can change

`setOptions`, `configureExtension` and `registerExtension` MUST change a running editor without
recreating it, keeping the document and each extension's storage.

#### Scenario: Running options

- **WHEN** `setOptions` changes attributes, editability and mode
- **THEN** the editor shows each change
- **TEST** `packages/core/test/reconfigure.browser.test.ts` › "setOptions changes attributes, editability and mode"

#### Scenario: Registering a full extension

- **WHEN** a mark with syntax and a command is registered on a running editor, used, and removed
- **THEN** its syntax draws and its command runs at once, its `onCreate` runs, and after removal neither remains
- **TEST** `packages/core/test/reconfigure.browser.test.ts` › "a registered extension with syntax and commands works at once, and leaves when removed"

#### Scenario: Configuring an extension

- **WHEN** `configureExtension('placeholder', { placeholder: 'Second' })` runs
- **THEN** the new text shows, other extensions keep their storage, and an unknown name throws an error that names it
- **TEST** `packages/core/test/reconfigure.browser.test.ts` › "configureExtension changes a running extension’s options and keeps its storage"

#### Scenario: Configuring an extension inside a kit

- **WHEN** `configureExtension('link', { openOnClick: false })` runs on an editor with the StarterKit
- **THEN** the link extension has the new option and the document and its features are unchanged
- **TEST** `packages/core/test/reconfigure.browser.test.ts` › "a nested extension of a kit can be configured, and a rebuilt editor keeps its document"

### Requirement: Documents render without an editor

`renderToHTML(markdown, extensions)` MUST draw a document as an unfocused editor draws it, with the
same classes, global attributes and widgets, and escape the text it writes.

#### Scenario: The editor's classes, without syntax

- **WHEN** a document with a heading, bold, a link, a list and a callout is rendered
- **THEN** the output has the editor's classes and the callout header, and no Markdown syntax
- **TEST** `packages/core/test/render.browser.test.ts` › "draws a document with the editor’s classes and no syntax"

#### Scenario: Attributes and block widgets

- **WHEN** a document with a heading and a table is rendered with a global attribute on headings
- **THEN** the heading carries it and the table is drawn as a grid
- **TEST** `packages/core/test/render.browser.test.ts` › "includes global attributes and block widgets such as tables"

#### Scenario: Escaping

- **WHEN** the text holds `<`, `&` and quotes
- **THEN** the output shows them as text
- **TEST** `packages/core/test/render.browser.test.ts` › "escapes the text it writes"

### Requirement: A broken extension cannot break typing

A preview handler or node view that throws MUST be reported once through the `error` event, its
node MUST show as text, and editing MUST carry on.

#### Scenario: A throwing preview handler

- **WHEN** the handler for bold throws on every call
- **THEN** bold shows as its Markdown, one `error` event names the handler, and typing still works
- **TEST** `packages/core/test/errors.browser.test.ts` › "a throwing preview handler is reported once, its node shows as text, and typing carries on"

#### Scenario: A throwing node view

- **WHEN** an image's node view throws in `create`
- **THEN** the image's Markdown is drawn instead, and one `error` event names the view
- **TEST** `packages/core/test/errors.browser.test.ts` › "a node view that throws draws its Markdown instead"
