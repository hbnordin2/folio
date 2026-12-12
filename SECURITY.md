# Security

Report a vulnerability privately through GitHub's
[private vulnerability reporting](https://github.com/hbnordin2/folio/security/advisories/new), not in a public issue or pull
request. Say what is affected, how to reproduce it, and what an attacker could do with it.

Folio is a library that runs in the browser of the app that embeds it. It has no server, stores
nothing and holds no credentials, so the likely issues are script injection through a Markdown
document or a paste, and a dependency with a known flaw.

Only the latest release is fixed.
