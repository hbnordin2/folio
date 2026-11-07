# AGENTS.md

This file is the least certain check in the repository: an agent may skip it, and it costs context
in every session. So it stays short. When a tool can check a rule here, the rule moves into the
tool and its line leaves this file. A line that a tool already enforces names the tool.

1. **The Markdown string is the document.** No feature keeps state the Markdown does not hold, and
   an unedited document saves byte for byte. (The round-trip property test in
   `packages/core/test/editor.browser.test.ts`.)
2. **The dialect is fixed.** CommonMark + GFM + the extensions in `docs/tiptap-markdown-audit.md`.
   What has no Markdown form is binned, not stored as HTML. Raw HTML is shown and flagged, never
   rendered.
3. **TipTap's shape.** The public API follows `docs/design/api.md`. A difference from TipTap needs a
   reason there.
4. A mistake that happens twice becomes a deterministic check: a lint, a type, a test, an
   architecture rule or a CI step. Its error says what is wrong, what to do instead, and where to
   read more.
5. **Everything is on and nothing warns.** Every Oxlint rule is at `error`, zanity fails on
   warnings, and TypeScript runs with every strict flag. (`.oxlintrc.json`, `zanity.toml`,
   `tsconfig.base.json`.)
6. **No exceptions at the call site.** When a check fires on correct code, make the correctness
   explicit enough for the check to verify. When a check is wrong for this codebase, switch it off
   where it is configured, with the reason on the same line, in a PR that says why. (`scripts/check`
   rejects every `disable`, `ignore` and `@ts-` comment in source.)
7. **No debt.** No TODO, no skipped or `.only` test, no temporary workaround. Do it now or don't.
8. **Tests are the executable spec.** Every feature and fix ships with tests that specify its
   behaviour: unit tests in Node for pure logic (`*.unit.test.ts`), browser tests in Chromium for
   anything that touches the DOM (`*.browser.test.ts`), and property tests (fast-check) where an
   input space is large. Tests never sleep or time anything; see the `test-verdicts` skill.
9. **Architecture is checked.** Extensions do not import each other, the kernel knows no extension,
   core is framework-free, and other packages use core only through its entry.
   (`archangel.config.ts`.)
10. Non-trivial work starts with an approved design: an OpenSpec change in `openspec/changes/`.
    Archive it (`openspec archive <change> --yes`) as the last commit of its PR. CI fails while one
    is active.
11. When sources disagree, an approved change in `openspec/changes/` wins over the code it changes.
    Otherwise the code and its tests win over specs and docs. Name every conflict you find; never
    resolve one silently.
12. One task, one PR. Before pushing, run `scripts/check`. CI runs the same script.
13. Comments earn their place. Follow the `comments` skill.
