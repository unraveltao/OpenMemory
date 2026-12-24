import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateArchive, validateHeadings} from '../scripts/validate-journals.mjs';

const now = new Date('2026-12-24T08:00:00Z');
const root = 'journals/README.md';
const annual = 'journals/2026/README.md';
const nov = 'journals/2026/11/README.md';
const dec = 'journals/2026/12/README.md';
const newer = 'journals/2026/12/21.md';
const older = 'journals/2026/12/20.md';
const historic = 'journals/2026/11/15.md';

function journal(date, title = 'Note', body = '## 01 / Theme\n\nText.\n\n## 02 / Other\n\nMore.') {
  return '---\ntitle: "' + title + '"\ndate: ' + date + '\nsummary: "Summary"\n---\n\n# ' + date + ' / ' + title + '\n\n' + body + '\n';
}
function fixture() {
  return {
    [root]: '## Entries\n\n- [2026 年](2026/README.md) · 3 篇\n',
    [annual]: '# 2026 年\n\n[返回总索引](../README.md) · 共 3 篇\n\n## 月份目录\n\n- [12 月](12/README.md) · 2 篇\n- [11 月](11/README.md) · 1 篇\n',
    [dec]: '# 12 月\n\n[返回年度索引](../README.md) · 共 2 篇\n\n## 日记目录\n\n- [2026-12-21 — Note](21.md)\n- [2026-12-20 — Note](20.md)\n',
    [nov]: '# 11 月\n\n[返回年度索引](../README.md) · 共 1 篇\n\n## 日记目录\n\n- [2026-11-15 — Note](15.md)\n',
    [newer]: journal('2026-12-21'),
    [older]: journal('2026-12-20'),
    [historic]: journal('2026-11-15', 'Note', '## 晚上｜旧版标题\n\nLegacy content.')
  };
}
function check(f = fixture(), opts = {}) {
  return validateArchive(path => {
    assert(Object.hasOwn(f, path), path + ': missing file');
    return f[path];
  }, {now, strictPaths: [newer, older], trackedPaths: Object.keys(f), ...opts});
}

test('accept valid archive with strict new entries and unchanged legacy headings', () => {
  assert.deepEqual(check(), {count: 3, checkedStrict: 2});
  assert.throws(() => check(fixture(), {strictPaths: [historic]}), /expected H2/);
});

test('reject invalid heading numbering, time label, extra H1 and dangling H3', () => {
  for (const body of [
    '## 02 / Theme\n\nText.',
    '## 01 / Theme\n\n## 03 / Third',
    '## 01 / Theme\n\n## 01 / Duplicate',
    '## 1 / Theme',
    '## 01 / 深夜｜主题',
    '## 01 / 16:23｜主题',
    '### Subsection\n\n## 01 / Theme',
    '## 01 / Theme\n\n# Extra',
    '## 01 / Theme\n\n#### Too deep',
    'Only prose',
    '## 01 / Theme\n\n~~~text\nunclosed'
  ]) assert.throws(() => validateHeadings(body, 'test.md'));
  assert.equal(validateHeadings('## 01 / 下午的一次发现\n\n~~~markdown\n## 99 / Sample\n# Example\n~~~\n\n### Subsection\n\n## 02 / Other', 'test.md'), 2);
});

test('reject mismatched and malformed metadata, private fields, invalid dates', () => {
  for (const alter of [
    text => text.replace('date: 2026-12-21', 'date: 2026-12-22'),
    text => text.replace('# 2026-12-21 / Note', '# 2026-12-21 / Wrong'),
    text => text.replace('title: "Note"', 'title: "Wrong"'),
    text => text.replace('summary: "Summary"', 'summary: bare'),
    text => text.replace('summary: "Summary"', 'summary: ""'),
    text => text.replace('summary: "Summary"', 'summary: "one\\ntwo"'),
    text => text.replace('title:', 'Review: Pending\ntitle:'),
    text => text.replace('title:', 'draft: true\ntitle:'),
    text => text.replace('title: "Note"\n', 'title: "Note"\ntitle: "Note"\n')
  ]) {
    const f = fixture(); f[newer] = alter(f[newer]);
    assert.throws(() => check(f));
  }
  const f = fixture(); f[dec] = f[dec].replace('2026-12-21', '2026-12-32').replace('21.md', '32.md');
  assert.throws(() => check(f), /invalid date/);
  const future = fixture(); future[dec] = future[dec].replace('2026-12-21', '2026-12-25').replace('21.md', '25.md');
  assert.throws(() => check(future), /future journal/);
});

test('reject missing, duplicate or unsorted rows and any count discrepancy', () => {
  for (const alter of [
    f => delete f[newer],
    f => f[dec] += '- [2026-12-21 — Note](21.md)\n',
    f => f[dec] = f[dec].replace('- [2026-12-21 — Note](21.md)\n- [2026-12-20 — Note](20.md)', '- [2026-12-20 — Note](20.md)\n- [2026-12-21 — Note](21.md)'),
    f => f[dec] = f[dec].replace('共 2 篇', '共 1 篇'),
    f => f[annual] = f[annual].replace('12/README.md) · 2 篇', '12/README.md) · 1 篇'),
    f => f[annual] = f[annual].replace('共 3 篇', '共 2 篇'),
    f => f[root] = f[root].replace('· 3 篇', '· 2 篇'),
    f => f[dec] = f[dec].replace('(21.md)', '(20.md)'),
    f => f['journals/2026/12/invalid.md'] = 'bad',
    f => f['journals/2026/10/README.md'] = 'orphaned'
  ]) {
    const f = fixture(); alter(f);
    assert.throws(() => check(f));
  }
});

test('reject changed journal missing from index, allow intentional index-only withdrawal', () => {
  const f = fixture();
  f[dec] = f[dec].replace('共 2 篇', '共 1 篇').replace('- [2026-12-21 — Note](21.md)\n', '');
  f[annual] = f[annual].replace('共 3 篇', '共 2 篇').replace('12/README.md) · 2 篇', '12/README.md) · 1 篇');
  f[root] = f[root].replace('· 3 篇', '· 2 篇');
  assert.throws(() => check(f, {touchedPaths: [newer]}), /missing from index/);
  assert.deepEqual(check(f), {count: 2, checkedStrict: 1});
});
