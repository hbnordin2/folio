# syntax-definitions Specification

## Purpose
Syntax definitions let anyone add a Markdown syntax to Folio in a few lines, as TipTap users add a
mark or a node, and fields let a UI read and change the values that syntax holds, such as a
heading's level or a link's URL, by editing only the text that holds them.

## Requirements

### Requirement: A mark is defined by its delimiter

`Mark.create` with `syntax: { delimiter }` MUST produce an extension that parses the delimited text
with GFM's flanking rules, draws it with its class while hiding the delimiters until the cursor
touches it, reports it with `isActive`, and toggles it with a generated command and shortcut.

#### Scenario: A defined mark renders, toggles and is active

- **WHEN** an editor has `Mark.create({ name: 'superscript', syntax: { delimiter: '^' }, shortcut: 'Mod-.' })`
- **THEN** `^x^` draws `x` with `folio-superscript`, `isActive('superscript')` is true inside it, and the shortcut wraps a selection in `^`
- **TEST** `packages/core/test/definitions.browser.test.ts` › "a mark defined by its delimiter renders, toggles and reports itself"

#### Scenario: A delimiter that does not flank stays text

- **WHEN** the text is `a ^ b ^ c`
- **THEN** no superscript is parsed
- **TEST** `packages/core/test/definition-syntax.unit.test.ts` › "a delimiter next to a space does not open or close a mark"

### Requirement: A node is defined by its syntax

`Node.create` MUST support a `pattern` atom, a `prefix` block and a `fence` container, each parsed
without a hand-written parser, and MUST keep the document byte for byte.

#### Scenario: A pattern node's named groups are its fields

- **WHEN** an editor has a `wikiLink` node with `pattern: /\[\[(?<target>[^\]|]+)(?:\|(?<label>[^\]]+))?\]\]/` and the cursor is in `[[Home|start]]`
- **THEN** `getAttributes('wikiLink')` is `{ target: 'Home', label: 'start' }`
- **TEST** `packages/core/test/definitions.browser.test.ts` › "a pattern node's named groups are its fields"

#### Scenario: A prefix block nests and toggles

- **WHEN** an editor has an `aside` node with `prefix: '%% '` and the command `toggleAside` runs on two plain lines
- **THEN** both lines start with `%% `, both draw with `folio-aside`, and running it again restores them
- **TEST** `packages/core/test/definitions.browser.test.ts` › "a prefix block draws its lines and toggles its marker"

#### Scenario: A fence container keeps its body editable Markdown

- **WHEN** an editor has a `details` node with `fence: ':::'` and the text is a `:::details Title` line, a `**bold**` line and a closing `:::`
- **THEN** the body's bold is parsed and drawn as bold, and `getAttributes('details')` gives the title from the info string
- **TEST** `packages/core/test/definitions.browser.test.ts` › "a fence container parses its body as Markdown"

#### Scenario: A longer outer fence holds a nested container

- **WHEN** a `::::details` container holds a `:::details` container
- **THEN** the inner closing fence does not close the outer container
- **TEST** `packages/core/test/definition-syntax.unit.test.ts` › "a closing fence must be as long as its opening"

#### Scenario: Definitions keep the document byte for byte

- **WHEN** any string is loaded into an editor with every example definition installed
- **THEN** `getMarkdown()` returns it unchanged
- **TEST** `packages/core/test/definitions.browser.test.ts` › "definitions keep any document byte for byte"

### Requirement: Generated parts can be replaced

Every part a definition generates MUST be replaceable by writing that config key, and the result
MUST support `configure` and `extend`.

#### Scenario: A written key wins over the generated one

- **WHEN** a mark definition also writes `addCommands`
- **THEN** its own command runs, and the generated preview and parser still apply
- **TEST** `packages/core/test/definitions.browser.test.ts` › "a key the definition writes replaces only that generated part"

### Requirement: Fields are read from and written to the Markdown

The editor MUST read a feature's fields at the cursor, compare them in `isActive`, and change them
with `updateAttributes` by replacing only the text that holds each field, in one undoable step.

#### Scenario: A heading's level is a field

- **WHEN** the cursor is in `## Title`
- **THEN** `getAttributes('heading')` is `{ level: 2 }`, `isActive('heading', { level: 2 })` is true, and `updateAttributes('heading', { level: 3 })` makes the line `### Title`
- **TEST** `packages/core/test/fields.browser.test.ts` › "a heading's level is read, compared and written"

#### Scenario: Changing a link's URL leaves its text alone

- **WHEN** the cursor is in `[Folio](https://a.example "Home")` and `updateAttributes('link', { href: 'https://b.example' })` runs
- **THEN** the document is `[Folio](https://b.example "Home")`, and one undo restores it
- **TEST** `packages/core/test/fields.browser.test.ts` › "updating a link's URL rewrites only the URL, as one undo step"

#### Scenario: Built-ins report their fields

- **WHEN** the cursor is in an image, a callout or a fenced code block
- **THEN** `getAttributes` gives the image's `src`, `alt` and `title`, the callout's `type`, `folded` and `title`, and the code block's `language`
- **TEST** `packages/core/test/fields.browser.test.ts` › "images, callouts and code blocks report their fields"

#### Scenario: Nothing to update changes nothing

- **WHEN** `updateAttributes('link', { href: 'x' })` runs with the cursor outside any link
- **THEN** it returns false and the document is unchanged
- **TEST** `packages/core/test/fields.browser.test.ts` › "updateAttributes without a node at the cursor changes nothing"

### Requirement: A third-party feature reaches the UI

A feature defined outside Folio MUST work in the UI kit the way a built-in does: its metadata labels
its button, and the button runs and reflects it.

#### Scenario: A defined mark gets a working toolbar button

- **WHEN** a `superscript` mark with `meta: { label: 'Superscript', icon: 'superscript' }` is installed and a toolbar shows `FeatureButton` for it
- **THEN** the button is named Superscript, applies the mark to the selection and shows as pressed
- **TEST** `packages/ui/test/third-party.browser.test.tsx` › "a mark defined outside Folio gets a working toolbar button"

### Requirement: A callout's header is editable through its fields

The callout MUST report whether it is a toggle as the read-only field `foldable`, and giving an
untitled callout a title MUST write the space between the type and the title, so a header view can
edit the header without writing Markdown itself.

#### Scenario: Titling an untitled callout

- **WHEN** the cursor is in `> [!note]` followed by `> body`, and `updateAttributes('callout', { title: 'Heads up' })` runs
- **THEN** `foldable` was false, and the first line is `> [!note] Heads up`
- **TEST** `packages/core/test/fields.browser.test.ts` › "titling an untitled callout writes the space before the title"
