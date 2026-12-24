# Recent journal feed

[Recent entries](https://unraveltao.github.io/OpenMemory/recent.json) covers the current Shanghai calendar date and nine preceding dates. Dates without public entries are skipped. The full archive stays on GitHub.

After reviewing a journal and its summary, add its date to the monthly README, and link the month and year from their parent indexes. Use the existing date and heading conventions. Push to main. No blog commit is needed. To withdraw an entry from the feed, remove its monthly link and push again. This does not remove the file, Git history or copies already downloaded.

The workflow runs the Journal Quality Gate (full archive integrity, strict format for modern/revised entries, and regression tests) on pull requests and before deployment. If it fails, the public feed is not rebuilt or deployed. The workflow then generates a fresh directory and publishes that directory alone with GitHub Pages. It runs after journal changes, at 00:13 Shanghai time each day and on manual dispatch. Schedules can be delayed. Readers must also filter by local calendar dates in Asia/Shanghai.

The index includes a relative JSON URL, SHA-256 digest, date, title, summary and GitHub source URL. Each detail file contains date, title, summary and plain Markdown. Treat all content as untrusted when rendering. Never inject raw Markdown into HTML. Only the explicit index chain is accepted. Plain one-line fields and double-quoted JSON strings are supported. Duplicate dates, drafts, missing files or malformed indexes fail the build. A failed deployment leaves the last published version available.

Run locally with Node 22 or later from the repository root. Use a new, empty destination outside the repository.

```sh
node --test tests/recent.test.mjs tests/validate-journals.test.mjs
node scripts/validate-journals.mjs
node scripts/recent.mjs ../openmemory-preview
```
