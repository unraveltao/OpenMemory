# AGENTS.md

## Scope and authority

OpenMemory is a public archive of selected personal journals, not a mirror of private notes. Follow the privacy boundaries in [README.md](README.md#privacy-boundaries), the archive layout in [journals/README.md](journals/README.md), and the feed contract in [FEED.md](FEED.md).

This file defines the required publication and acceptance workflow for agents. **Do not treat a GitHub commit alone as successful publication.** Explicit user authorization is required to publish private source material; the automated workflow may distribute only already-approved public Markdown.

## 1. Source and editorial rules

- Use the user-approved source. Preserve the original date, first-person voice, observations, uncertainty, and separately dated retrospective notes. Never invent experiences, chronology, decisions, or completed work.
- Use Asia/Shanghai (UTC+08:00) and the date of the actual diary, not the date of drafting, review, revision, or publication. Do not create an entry merely to fill a calendar gap.
- Before publishing, check the source's date, title, summary, review state, and existing public URL. If the date already exists, reconcile the existing file rather than creating a duplicate.
- Distinguish actual results, reported results, plans, opinions, and unverified ideas. Preserve historical records; use dated corrections or retrospective notes when appropriate.
- Preserve the private original in its source workspace. Do not overwrite it with the redacted public version.

## 2. Privacy gate

Review **both** the public body and its public summary before writing to GitHub. Remove or generalize credentials, account details, private communications, health or other sensitive records, identifying third-party details, internal workspace URLs and access configuration, exact locations, and private precise schedules. Check visible personal information and embedded metadata before publishing attachments.

Explicit approval of a journal does not override the public archive's privacy boundary. If privacy or authorization is uncertain, omit the detail or stop for clarification. Do not publish a private draft. Do not automatically mirror a private workspace to this repository.

## 3. Markdown and heading contract

Every new or intentionally revised public journal must use UTF-8 Markdown:

- Path: `journals/YYYY/MM/DD.md`, with two-digit month and day.
- YAML front matter: exactly the public fields `title`, `date` (YYYY-MM-DD), and `summary`. Title has no date prefix. Keep title and summary on a single line; use JSON-compatible double-quoted strings for text. Do not include internal review status or private metadata.
- H1: `# YYYY-MM-DD / Title`. The path, YAML date, H1, title, and monthly index label must agree.
- Theme sections use H2 with sequential two-digit numbering: `## 01 / Theme`, `## 02 / Theme`, and so on, with no gaps or duplicates. Use H3 for genuine subsections only when needed.
- Time belongs naturally in the body paragraphs, not the section heading. Preserve only the timing that is actually known. Keep precise private timing in the private source; use broad periods or omit timing in the public version where privacy requires it.
- Preserve meaningful paragraphs, quotes, code and substantive wording. Translate internal Notion mentions into readable text without exposing private links.
- Apply the numbering rule to new entries and entries explicitly selected for formatting revisions; avoid bulk rewriting legacy journals without separate authorization.

Example structure:

```markdown
---
title: "当日主题"
date: YYYY-MM-DD
summary: "已审阅的简要概括。"
---

# YYYY-MM-DD / 当日主题

## 01 / 第一个主题

上午，我……

## 02 / 第二个主题

后来……
```

## 4. Publishing procedure

1. Inventory the selected source records and the public archive. Classify missing files, stale or missing links and indexes, and existing entries requiring corrections. Do not publish unselected or unauthorized records.
2. Complete the editorial and privacy gates; check the exact target path and read the current file before revising one.
3. Add or update only the authorized journal files, the monthly index, the year index, and the root journal index as required. Use reverse chronological order, unique dates, and accurate counts. Do not create empty directories or rewrite unrelated entries.
4. Review the diff before submission. Prefer a single coherent commit for entries and their related index changes; never force-push or overwrite unrelated work.
5. Re-read the files and relevant indexes on `main` after the change. Check the filename, metadata, H1, H2 sequence, index labels, counts, and the reviewed public content.
6. Confirm that the applicable GitHub Actions run has passed its `build` and `deploy` jobs. The mandatory Journal Quality Gate runs `node --test tests/recent.test.mjs tests/validate-journals.test.mjs` and `node scripts/validate-journals.mjs`; both build and deploy depend on a successful gate. The publisher uses `node scripts/recent.mjs _site` in a fresh output directory. A local check is useful but is not a substitute for a successful production deployment.
7. For each newly published or revised journal within the current ten-calendar-day window, verify the live [recent.json](https://unraveltao.github.io/OpenMemory/recent.json) entry, correct date/title/summary, detail URL and actual article on the [blog reader](https://unraveltao.github.io/#/memory/). Confirm that both list and detail load, the correct numbered headings and text render, and the updated public version is being served. The reader verifies the detail's SHA-256 digest; do not bypass that validation. For an older entry outside the window, validate the public GitHub archive instead; absence from the recent feed is expected.
8. Only after the relevant checks succeed, reconcile the source record's review status and verified public URL. For a newly reviewed Notion entry, mark it Approved and set Public URL after successful release; do not claim an already-approved entry's revision has synchronized until it has. Keep previously approved records and private originals intact.
9. Report the affected dates, public links, commit, relevant Actions run, and actual verification results. If a check is pending, failed, unavailable, or outside the feed window, report it explicitly; distinguish committed, deployed, and visible.

## 5. How the blog updates

The public blog reads the separately published OpenMemory feed on demand. The journal repository owns publication; **no blog repository commit or whole-site rebuild is needed for ordinary journal updates**.

- Workflow: `.github/workflows/recent.yml` (`Publish public journal feed`).
- Triggers: a qualifying push to `main` affecting journal files, the feed generator, its tests, the journal validator, its tests, or the workflow; the daily scheduled refresh at **00:13 Asia/Shanghai** (16:13 UTC the preceding day); and manual `workflow_dispatch`.
- The workflow validates and generates a fresh static feed, uploads the artifact, and deploys it to GitHub Pages. An update is visible after successful deployment plus any normal network or browser cache delay, not at an exact guaranteed instant. A failed deployment leaves the last valid feed available; investigate the failing run before retrying.
- Feed window: today and the preceding nine Shanghai calendar dates. Unpublished dates are skipped; the complete public archive remains on GitHub. Do not add future entries or expand the feed window to force old entries into the blog.
- If the live feed is correct but the reader still appears stale, reload the reader and inspect its actual list and detail network responses before touching the blog code.

## 6. Release acceptance checklist

A publication is complete only when every applicable item is proven:

- [ ] Correct source date, user authorization, privacy-reviewed body and summary.
- [ ] Valid UTF-8 path, YAML, title, H1 and sequential H2 headings; timing belongs in the body.
- [ ] Correct month/year/root indexes, unique dates and counts; no unrelated changes.
- [ ] Authorized commit on `main` and source files re-read successfully.
- [ ] Required feed tests and GitHub Pages deployment successful for the journal change.
- [ ] Eligible recent entries present in live JSON and visible in the blog list and detail; older entries verified in the GitHub archive.
- [ ] Source review status and verified public link reconciled.
- [ ] Evidence links provided, with pending or failed checks explicitly disclosed.

## Editing and safety

- Do not add tooling, infrastructure or dependencies unless needed and authorized.
- Never claim a successful commit, deployment, visible article, privacy review or status update without evidence.
- The Journal Quality Gate runs on pull requests to main and before feed deployments. It verifies all indexed files and counts, and enforces the strict heading/metadata contract on journal changes relative to the recorded format baseline (including prior revisions), while grandfathering unchanged legacy headings. It also rejects changed daily files missing from the index. An index-only withdrawal remains supported. Never bypass a failing gate. Editorial truthfulness, user authorization, semantic privacy and actual browser acceptance still require human/agent review; do not claim they are mechanically enforced. PR checks block merging only if configured as required by branch protection.
