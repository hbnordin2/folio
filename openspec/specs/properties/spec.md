# properties Specification

## Purpose
How YAML frontmatter is recognised, drawn as a panel of names and values, and edited one line at a time.

## Requirements

### Requirement: Frontmatter is recognised at the start of a document

A block opened by `---` on the first line and closed by `---` or `...` MUST be frontmatter. Anywhere else, or unclosed, `---` MUST keep its CommonMark meaning. Loading and saving MUST NOT change the Markdown.

#### Scenario: A closed block at the start draws as a panel

- **WHEN** `---\ntitle: Hello\ntags: [a, b]\n---\n\nBody` opens in document mode
- **THEN** a `.folio-properties` panel shows `title`, `Hello`, `tags`, and no line reads `---`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "a closed block at the start draws as a panel"

#### Scenario: An unclosed block stays a rule

- **WHEN** `---\nnot closed` opens in document mode
- **THEN** a rule and the text `not closed` are drawn, and there is no panel
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "an unclosed block stays a rule"

#### Scenario: A block later in the document stays a rule

- **WHEN** `Text\n\n---\na: b\n---` opens in document mode
- **THEN** there is no panel
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "a block later in the document stays a rule"

#### Scenario: Live mode reveals the source

- **WHEN** `---\ntitle: Hello\ntags: [a, b]\n---\n\nBody` is in live mode and the cursor is inside the block
- **THEN** the line `title: Hello` is visible
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "live mode reveals the source"

#### Scenario: Any document round-trips with frontmatter

- **WHEN** any string built from `---`, `...`, `a: b`, `[`, `]`, spaces and line breaks is loaded
- **THEN** `getMarkdown()` returns it unchanged and the editor does not throw
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "any document round-trips with frontmatter"

### Requirement: Frontmatter is not part of the reading text

`getText()` and exported HTML MUST leave frontmatter out.

#### Scenario: The text leaves frontmatter out

- **WHEN** `getText()` runs on `---\ntitle: Hello\ntags: [a, b]\n---\n\nBody`
- **THEN** the result is `Body`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "the text leaves frontmatter out"

#### Scenario: The exported page leaves frontmatter out

- **WHEN** `renderToHTML` runs on `---\ntitle: Hello\ntags: [a, b]\n---\n\nBody`
- **THEN** the output does not contain `Hello`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "the exported page leaves frontmatter out"

### Requirement: Simple properties are read and written line by line

`key: value`, quoted values and `key: [a, b]` MUST be read as properties. Setting or removing one MUST change only its own line. A value that YAML would misread MUST be written in double quotes.

#### Scenario: A plain, a quoted and a list value are read

- **WHEN** the block holds `a: 1`, `b: "x: y"` and `c: [p, q]`
- **THEN** the properties are `a` = `1`, `b` = `x: y`, `c` = `p, q`
- **TEST** `packages/core/test/frontmatter-lines.unit.test.ts` › "a plain, a quoted and a list value are read"

#### Scenario: A nested map makes the block non-simple

- **WHEN** the block holds `a:` and `  b: 1`
- **THEN** the block is reported as non-simple
- **TEST** `packages/core/test/frontmatter-lines.unit.test.ts` › "a nested map makes the block non-simple"

#### Scenario: A comment makes the block non-simple

- **WHEN** the block holds `# note` and `a: 1`
- **THEN** the block is reported as non-simple
- **TEST** `packages/core/test/frontmatter-lines.unit.test.ts` › "a comment makes the block non-simple"

#### Scenario: A block with a comment cannot be set

- **WHEN** `setProperty('title', 'New')` runs on `---\ntitle:   Hello\n# nope: x\n---`
- **THEN** `can().setProperty` is `false` and the Markdown is unchanged, as the block holds a comment
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "a block with a comment cannot be set"

#### Scenario: An edit keeps the other lines byte for byte

- **WHEN** `setProperty('b', '2')` runs on `---\na:   1\nb: 1\n---`
- **THEN** the Markdown is `---\na:   1\nb: 2\n---`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "an edit keeps the other lines byte for byte"

#### Scenario: A new property is added before the closing line

- **WHEN** `setProperty('b', '2')` runs on `---\na: 1\n---`
- **THEN** the Markdown is `---\na: 1\nb: 2\n---`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "a new property is added before the closing line"

#### Scenario: A value YAML would misread is quoted

- **WHEN** `setProperty('a', 'x: y')` runs on `---\na: 1\n---`
- **THEN** the Markdown is `---\na: "x: y"\n---`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "a value YAML would misread is quoted"

#### Scenario: Removing a property removes its line

- **WHEN** `removeProperty('a')` runs on `---\na: 1\nb: 2\n---`
- **THEN** the Markdown is `---\nb: 2\n---`
- **TEST** `packages/core/test/frontmatter.browser.test.ts` › "removing a property removes its line"

### Requirement: The panel edits properties

`PropertiesView` MUST edit a value on Enter or leaving the field, add and remove properties, and show non-simple blocks read-only. Insert › Properties MUST add a block at the start of a document that has none.

#### Scenario: Editing a value writes the Markdown

- **WHEN** the value of `title` is changed to `New` in the panel of `---\ntitle: Hello\ntags: [a, b]\n---\n\nBody` and Enter is pressed
- **THEN** the Markdown starts `---\ntitle: New\n`
- **TEST** `packages/ui/test/properties.browser.test.tsx` › "editing a value writes the Markdown"

#### Scenario: Adding a property writes the Markdown

- **WHEN** "Add property" is used to add name `b` and value `2` on `---\na: 1\n---`
- **THEN** the Markdown is `---\na: 1\nb: 2\n---`
- **TEST** `packages/ui/test/properties.browser.test.tsx` › "adding a property writes the Markdown"

#### Scenario: A non-simple block is shown read-only

- **WHEN** the document starts with a block holding `a:` and `  b: 1`
- **THEN** the panel shows that text, and has no value fields
- **TEST** `packages/ui/test/properties.browser.test.tsx` › "a non-simple block is shown read-only"

#### Scenario: Insert adds a block at the start

- **WHEN** Insert › Properties is chosen in a document reading `Body`
- **THEN** the Markdown is `---\ntitle: \n---\n\nBody`
- **TEST** `packages/ui/test/properties.browser.test.tsx` › "insert adds a block at the start"
