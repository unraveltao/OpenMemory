import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync, lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const zone = 'Asia/Shanghai';
export function dates(now) {
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(now);
  return Array.from({length: 10}, (_, i) =>
    new Date(Date.parse(today) - i * 86400000).toISOString().slice(0, 10));
}

export function rows(text, heading, pattern) {
  const lines = text.split('\n');
  const start = lines.indexOf('## ' + heading);
  assert(start >= 0 && lines.lastIndexOf('## ' + heading) === start, 'Expected one ' + heading);
  const seen = new Set();
  const result = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) continue;
    if (line.startsWith('## ')) break;
    const parts = pattern.exec(line.trim());
    assert(parts, 'Invalid public index row in ' + heading);
    assert(!seen.has(parts[1]), 'Duplicate public link: ' + parts[1]);
    seen.add(parts[1]);
    result.push(parts);
  }
  return result;
}

export function entry(text, date, label) {
  const parts = /^---\n([\s\S]*?)\n---\n+#[ \t]+([^\n]+)\n+([\s\S]+)$/.exec(text);
  assert(parts, 'Invalid front matter or H1 for ' + date);
  const meta = Object.create(null);
  for (const line of parts[1].split('\n')) {
    const pair = /^(date|title|summary|draft):\s*(.+)$/.exec(line);
    assert(pair && !Object.hasOwn(meta, pair[1]), 'Unexpected or duplicate field for ' + date);
    const value = pair[2].trim();
    meta[pair[1]] = value.startsWith('"') ? JSON.parse(value)
      : value.startsWith("'") && value.endsWith("'") ? value.slice(1, -1).replaceAll("''", "'") : value;
  }
  assert(!Object.hasOwn(meta, 'draft') || meta.draft === 'false', 'Draft in public index');
  assert.equal(meta.date, date);
  assert.equal(meta.title, label);
  assert.equal(parts[2].trim(), date + ' / ' + label);
  assert(meta.summary?.trim() && parts[3].trim(), 'Missing content for ' + date);
  // Forward only public fields. Never include hidden author comments or remote embeds.
  const markdown = parts[3].replace(/<!--[\s\S]*?-->/g, '').trim();
  assert(markdown && !markdown.includes('<!--'), 'Empty body or incomplete comment');
  return {date, title: label, summary: meta.summary, markdown};
}

export function build(read, now = new Date()) {
  const days = dates(now);
  const months = new Set(days.map(date => date.slice(0, 7)));
  const output = [];
  const years = rows(read('journals/README.md'), 'Entries',
    /^- \[(\d{4}) 年\]\(\1\/README\.md\)(?:\s*·\s*\d+ 篇)?$/);
  for (const [, year] of years) {
    if (!days.some(date => date.startsWith(year + '-'))) continue;
    const annual = rows(read('journals/' + year + '/README.md'), '月份目录',
      /^- \[(\d{1,2}) 月\]\((\d{2})\/README\.md\)(?:\s*·\s*\d+ 篇)?$/);
    for (const [, title, mm] of annual) {
      assert(+mm >= 1 && +mm <= 12 && String(+mm) === title, 'Month mismatch');
      const month = year + '-' + mm;
      if (!months.has(month)) continue;
      const root = 'journals/' + year + '/' + mm + '/';
      const daily = rows(read(root + 'README.md'), '日记目录',
        /^- \[(\d{4}-\d{2}-\d{2}) — (.+)\]\((\d{2})\.md\)$/);
      for (const [, date, label, dd] of daily) {
        assert.equal(date, month + '-' + dd);
        assert.equal(new Date(date).toISOString().slice(0,10), date);
        if (!days.includes(date)) continue;
        const file = root + dd + '.md';
        const body = entry(read(file), date, label);
        const digest = createHash('sha256').update(JSON.stringify(body)).digest('hex');
        output.push({body, item: {date, title: label, summary: body.summary, digest,
          url: 'entries/' + date + '.json',
          source: 'https://github.com/unraveltao/OpenMemory/blob/main/' + file}});
      }
    }
  }
  output.sort((a,b) => b.item.date.localeCompare(a.item.date));
  return {index: {version: 1, timeZone: zone, start: days.at(-1), end: days[0],
    updatedAt: now.toISOString(), entries: output.map(x => x.item)}, output};
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const dir = resolve(process.argv[2] || '_site');
  const {index, output} = build(file => {
    let path = '.';
    for (const part of file.split('/')) {
      path = join(path, part);
      assert(!lstatSync(path).isSymbolicLink(), 'Symlink in public path');
    }
    return readFileSync(path,'utf8').replaceAll('\r\n','\n');
  });
  mkdirSync(dir, { recursive: true });
  assert.equal(readdirSync(dir).length, 0, 'Use a fresh output directory');
  mkdirSync(join(dir,'entries'));
  for (const {item,body} of output) writeFileSync(join(dir,item.url),JSON.stringify(body));
  writeFileSync(join(dir,'recent.json'),JSON.stringify(index));
  writeFileSync(join(dir,'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>OpenMemory</title><h1>OpenMemory</h1><p><a href="./recent.json">Recent entries (JSON)</a> · <a href="https://github.com/unraveltao/OpenMemory/tree/main/journals">Full journal archive</a></p></html>');
  console.log(index.start, index.end, output.length, 'indexed public entries');
}
