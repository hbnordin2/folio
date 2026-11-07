# Linting

Folio's lint config, `.oxlintrc.json`, is a port of an existing ESLint config
to Oxlint. It keeps every rule that applies to library code and that Oxlint can run, at `error`.
This page says how it was built and what it leaves out, so a rule that seems missing can be checked
against a decision.

## How the rules run

| How | Rules | Notes |
|---|---|---|
| Native Oxlint | 332 | 74 of them are React and jsx-a11y rules, scoped to `packages/react/**` |
| Type-aware (oxlint-tsgolint) | 54 | `options.typeAware` is on, so `pnpm exec oxlint` runs them |
| ESLint plugins loaded as Oxlint `jsPlugins` | 297 | unicorn (as `unicorn-js`, for the rules Oxlint has no native port of), sonarjs, regexp, playwright, de-morgan, no-secrets, depend, and core `no-restricted-syntax` through `tools/oxlint/eslint-core.mjs` |
| Local rules | 4 | `tools/oxlint/`: `folio/no-inline-disable`, and the original config's `deterministic-test` rules (no sleeps or clocks deciding a verdict, no per-test timeouts, runner configs declare deadlines) |

Every Oxlint category is off, so no rule arrives at `warn` by default; the list above is the whole
list. `denyWarnings` and `reportUnusedDisableDirectives` are on.

## Exceptions

An exception is an `overrides` entry in `.oxlintrc.json`, scoped by path, with its reason in a
comment. There are no inline disable comments: `folio/no-inline-disable` rejects them, and
`scripts/check` greps for file-wide ones, which would otherwise silence that rule too.

## What was left out, and why

- **No Oxlint equivalent:** `@typescript-eslint/naming-convention` (it needs type information and
  cannot load as a plugin). There is no substitute yet.
- **Replaced by another tool:** `import-x/no-extraneous-dependencies` → knip and the archangel rule
  `no-dev-dependency-in-source`. `eslint-comments/*` → `folio/no-inline-disable` and
  `reportUnusedDisableDirectives`. `project-structure` → archangel's naming and folder rules.
- **Not JavaScript:** package.json rules → publint and `@arethetypeswrong/cli`; JSON rules → Biome;
  YAML → actionlint; CSS rules → not ported.
- **Not this codebase:** the original config's app-specific rules,
  React component-test rules (testing-library, jest-dom), and the @eslint-react rules. Add the last
  as `jsPlugins` if `packages/react` grows past its two hooks and three components.
- **Already a syntax error:** `no-octal`, in ES modules.
