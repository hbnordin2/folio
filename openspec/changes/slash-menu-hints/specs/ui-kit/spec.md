# Spec Delta

## ADDED Requirements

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
