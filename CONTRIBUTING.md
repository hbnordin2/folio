# Contributing

Folio is designed before it is built. A change starts as an OpenSpec change in
`openspec/changes/`: a short proposal, the behaviour as requirements with test scenarios, a design,
and a task list. The design is reviewed, then built test-first in the same pull request, then
archived into `openspec/specs/`.

## Before you start

- For a small fix, open a pull request with the fix and a test that fails without it.
- For anything else, open an issue that says what you need and why. That issue is the brief the
  design answers.

## Working on the code

You need Node 24 and pnpm (the version `packageManager` pins, through `corepack enable`), plus the
checkers below. CI pins the same versions.

```bash
brew install actionlint zizmor typos-cli lychee
corepack enable
pnpm install
pnpm exec playwright install chromium
```

Install [zanity](https://github.com/benomahony/zanity) 0.1.33 from its release page, and check the
download's SHA-256 against the one the release lists.

| Command | What it does |
|---|---|
| `pnpm dev` | The playground at <http://localhost:5173>, against the packages' source |
| `pnpm test:watch` | Every test, rerun on change |
| `scripts/check` | Every check CI runs: format, types, lint, architecture, dead code, sanity, tests, package shape, spelling, workflows, links and OpenSpec |

`scripts/check` is what CI runs, so a green run locally is a green run there. Run it before you push.

## Where things go

- A new feature is an extension in `packages/core/src/extensions/`. It may use `src/editor`,
  `src/extension`, `src/preview` and `src/helpers`, and never another extension;
  `archangel check` enforces this.
- Its tests sit in `packages/core/test/`: `*.unit.test.ts` for logic that needs no DOM (run in
  Node), `*.browser.test.ts` for anything that renders (run in Chromium).
- Its CSS goes in `packages/core/src/style.css`, as `folio-` classes that read `--folio-` tokens.

[AGENTS.md](AGENTS.md) holds the rules every contributor follows, human or agent.
