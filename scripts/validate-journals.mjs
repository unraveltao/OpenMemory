import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {dates, entry, rows} from './recent.mjs';

// Last published snapshot before the numbered-heading contract was adopted.
// Unchanged legacy entries retain their historical heading style. Every
// indexed entry changed from this snapshot is checked on EVERY deployment.
export const FORMAT_BASELINE = 'b5be8a9d8500784b027a940b8f0c29b2348c9dc4';
const DAY = /^journals\/(\d{4})\/(\d{2})\/(\d{2})\.md$/;
const INDEX = /^journals\/(?:\d{4}\/(?:\d{2}\/)?)?README\.md$/;

function validDate(date) {
  const time = Date.parse(date);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === date;
}

function descending(values, path) {
  for (let i = 1; i < values.length; i++) {
    assert(values[i - 1] > values[i], path + ': expected unique reverse chronological rows');
  }
}

function countHeader(text, count, path) {
  const matches = [...text.matchAll(/· 共 (\d+) 篇[ \t]*$/gm)];
  assert(matches.length === 1 && Number(matches[0][1]) === count,
    path + ': incorrect index count (expected ' + count + ')');
}

export function validateHeadings(markdown, path) {
  let fence = null;
  let n = 0;
  for (const line of markdown.split('\n')) {
    // Markdown code blocks may contain illustrative headings, which are
    // not theme headings in the rendered journal.
    if (fence) {
      const close = /^ {0,3}(\x60{3,}|~{3,})[ \t]*$/.exec(line);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      continue;
    }
    const open = /^ {0,3}(\x60{3,}|~{3,})/.exec(line);
    if (open) { fence = open[1]; continue; }
    const heading = /^ {0,3}(#{1,6})(?:[ \t]+(.*)|$)/.exec(line);
    if (!heading) continue;
    const level = heading[1].length;
    assert(level === 2 || level === 3, path + ': use only H2 and H3 in the journal body');
    if (level === 3) {
      assert(n > 0, path + ': H3 requires a preceding theme H2');
      continue;
    }
    n++;
    const prefix = String(n).padStart(2, '0') + ' / ';
    const label = heading[2] || '';
    assert(n <= 99 && label.startsWith(prefix) && /^\S/.test(label.slice(prefix.length)),
      path + ': expected H2 "' + prefix + 'Theme"');
    const theme = label.slice(prefix.length);
    // Reject explicit time-label headings, not prose themes that happen
    // to mention a time of day (for example, "下午的一次发现").
    const timeLabel = /^(?:(?:凌晨|清晨|早晨|早上|上午|中午|白天|下午|傍晚|晚上|夜间|深夜|跨日凌晨)(?=$|[ \t]*[｜|:：—])|\d{1,2}[:：]\d{2}(?=$|[ \t｜|:：—–-]))/u;
    assert(!timeLabel.test(theme), path + ': move explicit time labels into the body');
  }
  assert(!fence, path + ': unclosed fenced code block');
  assert(n > 0, path + ': at least one numbered H2 is required');
  return n;
}

function strictEntry(text, body, path, date) {
  const front = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert(front, path + ': missing public front matter');
  const fields = front[1].split('\n');
  assert(fields.length === 3, path + ': expected exactly title, date and summary');
  const found = new Set();
  for (const line of fields) {
    const parts = /^(title|date|summary):\s*(.+)$/.exec(line);
    assert(parts && !found.has(parts[1]), path + ': unexpected or duplicate public field');
    found.add(parts[1]);
    if (parts[1] === 'date') {
      assert.equal(parts[2], date, path + ': date must be plain YYYY-MM-DD');
    } else {
      assert(parts[2].startsWith('"'), path + ': title and summary must be double-quoted JSON strings');
      const value = JSON.parse(parts[2]);
      assert(typeof value === 'string' && value.trim() && !/[\r\n]/.test(value),
        path + ': title and summary must be nonempty single-line strings');
    }
  }
  validateHeadings(body.markdown, path);
}

// All indexed entries receive path/date/title/summary and index integrity
// checks. The strict formatting gate additionally applies to modern or
// revised entries. An unlisted unchanged file may be an intentional withdrawal.
export function validateArchive(read, {
  now = new Date(), strictPaths = [], touchedPaths = [], trackedPaths = []
} = {}) {
  const today = dates(now)[0];
  const strict = new Set(strictPaths);
  const indexed = new Set();
  const visited = new Set(['journals/README.md']);
  let count = 0;
  let checkedStrict = 0;
  const root = 'journals/README.md';
  const yearRows = rows(read(root), 'Entries',
    /^- \[(\d{4}) 年\]\(\1\/README\.md\) · (\d+) 篇$/);
  descending(yearRows.map(row => row[1]), root);
  for (const [, year, expectedYear] of yearRows) {
    const annualPath = 'journals/' + year + '/README.md';
    visited.add(annualPath);
    const annual = read(annualPath);
    const monthRows = rows(annual, '月份目录',
      /^- \[(\d{1,2}) 月\]\((\d{2})\/README\.md\) · (\d+) 篇$/);
    assert(monthRows.length, annualPath + ': empty month index');
    descending(monthRows.map(row => row[2]), annualPath);
    let yearCount = 0;
    for (const [, monthLabel, mm, expectedMonth] of monthRows) {
      assert(+mm >= 1 && +mm <= 12 && String(+mm) === monthLabel, annualPath + ': invalid month');
      const prefix = 'journals/' + year + '/' + mm + '/';
      const monthPath = prefix + 'README.md';
      visited.add(monthPath);
      const monthly = read(monthPath);
      const dayRows = rows(monthly, '日记目录',
        /^- \[(\d{4}-\d{2}-\d{2}) — (.+)\]\((\d{2})\.md\)$/);
      assert(dayRows.length, monthPath + ': empty daily index');
      descending(dayRows.map(row => row[1]), monthPath);
      assert.equal(dayRows.length, Number(expectedMonth), monthPath + ': count disagrees with annual index');
      countHeader(monthly, dayRows.length, monthPath);
      for (const [, date, title, dd] of dayRows) {
        const path = prefix + dd + '.md';
        assert(date === year + '-' + mm + '-' + dd && validDate(date),
          path + ': invalid date or index path');
        assert(date <= today, path + ': future journal is not publishable');
        assert(!indexed.has(path), path + ': duplicate journal');
        indexed.add(path);
        const raw = read(path);
        const body = entry(raw, date, title);
        if (strict.has(path)) {
          strictEntry(raw, body, path, date);
          checkedStrict++;
        }
      }
      yearCount += dayRows.length;
    }
    assert.equal(yearCount, Number(expectedYear), annualPath + ': count disagrees with root index');
    countHeader(annual, yearCount, annualPath);
    count += yearCount;
  }

  for (const path of trackedPaths) {
    if (!path.startsWith('journals/') || !path.toLowerCase().endsWith('.md')) continue;
    assert(DAY.test(path) || INDEX.test(path), path + ': invalid archive Markdown path');
    if (INDEX.test(path)) assert(visited.has(path), path + ': orphan index');
    const dateMatch = DAY.exec(path);
    if (dateMatch) assert(validDate(dateMatch.slice(1).join('-')), path + ': invalid calendar date');
  }
  // Additions/edits in this change must be indexed. A withdrawal is performed
  // by removing an index link, not by editing the unlisted journal file.
  for (const path of touchedPaths) {
    if (DAY.test(path)) assert(indexed.has(path), path + ': changed journal missing from index');
  }
  return {count, checkedStrict};
}

function listGit(args) {
  return execFileSync('git', args, {encoding: 'utf8'}).split('\0').filter(Boolean);
}
function changedSince(base) {
  assert(/^[a-f0-9]{40}$/.test(base), 'Missing or invalid Git baseline');
  return listGit(['diff', '--name-only', '-z', '--no-renames', '--diff-filter=AMT',
    base, 'HEAD', '--', 'journals/']);
}
function readFile(file) {
  let path = '.';
  for (const part of file.split('/')) {
    path = join(path, part);
    assert(!lstatSync(path).isSymbolicLink(), file + ': symbolic link in public path');
  }
  return new TextDecoder('utf-8', {fatal: true}).decode(readFileSync(path)).replaceAll('\r\n', '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const event = process.env.JOURNAL_EVENT || '';
  const base = event === 'pull_request' ? process.env.JOURNAL_PR_BASE
    : event === 'push' ? process.env.JOURNAL_BEFORE : '';
  const touchedPaths = (event === 'pull_request' || event === 'push')
    ? changedSince(base) : [];
  const strictPaths = [...new Set([...changedSince(FORMAT_BASELINE), ...touchedPaths])];
  const result = validateArchive(readFile, {
    strictPaths, touchedPaths,
    trackedPaths: listGit(['ls-files', '-z', '--', 'journals/'])
  });
  console.log('Journal quality gate passed:', result.count, 'indexed entries;',
    result.checkedStrict, 'modern/revised entries checked for strict format');
}
