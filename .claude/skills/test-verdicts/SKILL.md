---
name: test-verdicts
description: Rules for test verdicts that do not depend on timing. Use when writing, fixing or reviewing a test that waits on the editor, a widget or a menu, is flaky, or asserts how much work something does.
---

# Test verdicts

A test passes or fails because of what Folio did, never because of how fast the machine ran it. So
a test never sleeps, never compares a duration against a threshold, and never sets its own timeout
to make a slow case pass. Vitest's config sets one deadline for every test and hook.

## Wait on the operation's result, not on time

Wait for the state the operation produces, then assert it. `until()` in
`packages/core/test/helpers.ts` re-checks a condition once per animation frame until it holds, so
the test's deadline, not a sleep, ends a wait that never resolves. Prefer waiting on something the
operation itself sets, such as `editor.isFocused` after `focusNow()`, or a menu's
`data-state="open"`, over waiting on a side effect several steps later.

CodeMirror lays out on animation frames, so a test that reads coordinates or positions a menu needs
a visible page. The browser project runs headless Chromium, where frames run; a background tab does
not run them, so never debug layout there.

## Flaky tests

A passing rerun is not evidence of repair. Reproduce the ordering or state dependency locally,
repair the shared owner or the defective test, and add a counterexample that fails without the
repair. A test that passes locally and fails in CI is investigated locally: compare versions, the
command, the selected tests and the config. Nobody reruns CI to search for a lucky pass.

## Work, not time

A performance test asserts how much work Folio does: how many decorations a handler builds, how
many times the tree is walked, how many transactions a chain dispatches. It never asserts a
duration. Every work count has a control that restores the old defect and shows the count rejects
it, and sits beside an assertion that the result is right.
