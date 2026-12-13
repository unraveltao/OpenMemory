import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build, dates} from '../scripts/recent.mjs';

const now = new Date('2026-12-31T16:10:00Z');
function fixture(list) {
  const files = {'journals/README.md': '## Entries\n'};
  for (const date of list) {
    const [y,m,d] = date.split('-');
    const annual = 'journals/' + y + '/';
    const monthly = annual + m + '/';
    if (!(annual+'README.md' in files)) {
      files['journals/README.md'] += '- ['+y+' 年]('+y+'/README.md)\n';
      files[annual+'README.md']='## 月份目录\n';
    }
    if (!(monthly+'README.md' in files)) {
      files[annual+'README.md'] += '- ['+Number(m)+' 月]('+m+'/README.md)\n';
      files[monthly+'README.md']='## 日记目录\n';
    }
    files[monthly+'README.md'] += '- ['+date+' — Note]('+d+'.md)\n';
    files[monthly+d+'.md']='---\ntitle: "Note"\ndate: '+date+'\nsummary: test\n---\n\n# '+date+' / Note\n\nA<!-- omit -->B';
  }
  return files;
}
test('Shanghai midnight, inclusive interval, new year and leap day',()=>{
  assert.equal(dates(now)[0],'2027-01-01');
  assert.equal(dates(now).at(-1),'2026-12-23');
  assert.equal(dates(new Date('2026-12-31T15:59:59Z'))[0],'2026-12-31');
  assert.equal(dates(new Date('2024-03-01T12:00Z'))[1],'2024-02-29');
});
test('only announced entries, no future or expired bodies, no comments',()=>{
  const files=fixture(['2026-12-22','2026-12-23','2027-01-01','2027-01-02']);
  delete files['journals/2026/12/22.md'];
  delete files['journals/2027/01/02.md'];
  files['journals/2026/12/30.md']='unlisted';
  const {index,output}=build(f=>files[f],now);
  assert.deepEqual(index.entries.map(e=>e.date),['2027-01-01','2026-12-23']);
  assert(!JSON.stringify(index).includes('markdown'));
  assert(output.every(x=>x.body.markdown==='AB'));
});
test('empty index and a full ten days',()=>{
  assert.equal(build(f=>fixture([])[f],now).index.entries.length,0);
  const files=fixture(dates(now));assert.equal(build(f=>files[f],now).output.length,10);
});
test('reject draft, missing file, malformed path, duplicate or mismatched title',()=>{
  const file='journals/2027/01/01.md',list='journals/2027/01/README.md';
  for(const modify of [
    x=>delete x[file], x=>x[file]=x[file].replace('title:', 'draft: true\ntitle:'),
    x=>x[file]=x[file].replace(' / Note',' / Altered'),
    x=>x[list]=x[list].replace('01.md','../01.md'),
    x=>x[list]=x[list].replace('01.md','02.md'),
    x=>x[list]+=x[list].split('\n')[1]
  ]){
    const files=fixture(['2027-01-01']);modify(files);
    assert.throws(()=>build(f=>files[f],now))
  }
});
