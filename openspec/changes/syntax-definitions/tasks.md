# Tasks

## 1. Tests first

- [x] 1.1 `packages/core/test/definition-syntax.unit.test.ts` (unit): the generated parsers.
- [x] 1.2 `packages/core/test/definitions.browser.test.ts` (browser): defined marks and nodes, overrides, round trip.
- [x] 1.3 `packages/core/test/fields.browser.test.ts` (browser): fields of the built-ins.
- [x] 1.4 `packages/ui/test/third-party.browser.test.tsx` (browser): a defined mark in the toolbar.

## 2. Core

- [x] 2.1 `addSyntaxNodes`, `getAttributes`, `isActive` from fields, `updateAttributes`.
- [x] 2.2 `Mark.create` and the delimiter parser.
- [x] 2.3 `Node.create` with the pattern, prefix, fence and node kinds.

## 3. Built-ins

- [x] 3.1 Marks on `Mark.create`; highlight's parser removed.
- [x] 3.2 Heading, quote, link, image, code block and callout on `Node.create`, with fields.

## 4. Finish

- [x] 4.1 `docs/design/api.md`, and the kernel group in `archangel.config.ts`.
- [x] 4.2 Run `scripts/check` locally.
