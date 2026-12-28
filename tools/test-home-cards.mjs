import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const data=JSON.parse(fs.readFileSync('content/articles.json','utf8'));
const editorial=JSON.parse(fs.readFileSync('content/observations/editorial-review.json','utf8'));
data.editorial_cards=editorial.cards;
const source=fs.readFileSync('app.js','utf8');
const css=fs.readFileSync('styles.css','utf8');
function render(issue,query='',topic='all'){
 const nodes=new Map();
 function node(selector){
  if(!nodes.has(selector))nodes.set(selector,{textContent:'',innerHTML:'',value:'',hidden:false,addEventListener(){},scrollIntoView(){},setAttribute(){},removeAttribute(){}});
  return nodes.get(selector);
 }
 node('#radar-data').textContent=JSON.stringify(data);
 const location={href:'https://example.test/?'+new URLSearchParams({issue,q:query,topic}),search:'?'+new URLSearchParams({issue,q:query,topic}),hash:'',replace(){throw Error('unexpected redirect')}};
 vm.runInNewContext(source,{document:{querySelector:node,addEventListener(){}},location,URL,URLSearchParams,history:{replaceState(){}},addEventListener(){},matchMedia:()=>({matches:false})});
 return node('#cards').innerHTML;
}
const kinds={baseline:'技术基线',new_paper:'论文解析',previous_period_addendum:'论文补录',code_update:'代码更新',update:'技术进展'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let total=0;
for(const issue of data.issues){
 const expected=issue.snapshots.filter(i=>i.publish_approved===true);
 const html=render(issue.id);
 const cards=[...html.matchAll(/<article class="card card-v2" data-card-id="([^"]+)">([\s\S]*?)<\/article>/g)];
 assert.equal(cards.length,expected.length,issue.id);
 for(const i of expected){
  const card=cards.find(m=>m[1]===i.id)?.[2];
  assert.ok(card,i.id);
  assert.ok(card.includes(esc(i.title))&&card.includes(esc(editorial.cards[i.id]?.summary||i.summary))&&card.includes(esc(i.name)),i.id);
  assert.ok(card.includes(esc((i.event_date||'日期未注明').replaceAll('-','.'))),i.id);
  assert.ok(card.includes('class="card-tags"')&&card.includes('class="card-footer"'),i.id);
  assert.equal((card.match(/class="card-tag"/g)||[]).length,Math.min(4,i.tags.length),i.id);
  for(const tag of i.tags.slice(0,4))assert.ok(card.includes('>'+esc(tag)+'</span>'),i.id);
  assert.ok(card.includes('class="card-read" href="observations/'+encodeURIComponent(i.id)+'/'),i.id);
  assert.ok(card.includes('阅读技术详情'),i.id);
  if(kinds[i.change_kind])assert.ok(card.includes('>'+kinds[i.change_kind]+'</span>'),i.id);
  total++;
 }
}
for(const [id,c] of Object.entries(editorial.cards)){assert.ok(c.summary.length>=70&&c.summary.length<=180,id);assert.ok(/[。；]/.test(c.summary),id);}
const all=render('all');
assert.equal((all.match(/data-card-id=/g)||[]).length,data.items.filter(i=>i.publish_approved===true).length);
// Both former tracks are now one topic; preserve the legacy query parameter.
const simulation=data.topics.find(t=>t.id==='simulation');
assert.equal(data.topics.length,4);
assert.equal(simulation.label,'仿真与 Real2Sim2Real');
assert.ok(!data.topics.some(t=>t.id==='real2sim2real'));
for(const i of [...data.items,...data.issues.flatMap(issue=>issue.snapshots)])assert.ok(data.topics.some(t=>t.id===i.topic),i.id);
const latest=data.issues.find(i=>i.id==='issue-2026-12-26');
assert.equal(latest.item_ids.length,6);
const filtered=render(latest.id,'','simulation');
assert.equal((filtered.match(/data-card-id=/g)||[]).length,3);
for(const id of ['arxiv-2612-41437','arxiv-2612-12589','arxiv-2612-26114'])assert.ok(filtered.includes('data-card-id="'+id+'"'));
assert.ok(filtered.includes('代码更新')&&filtered.includes('论文补录'));
assert.equal(render(latest.id,'','real2sim2real'),filtered);
assert.equal((render('all','','simulation').match(/data-card-id=/g)||[]).length,data.items.filter(i=>i.topic==='simulation'&&i.publish_approved).length);
assert.equal(render('all','','real2sim2real'),render('all','','simulation'));
assert.ok(render('all','MessyNav').includes('data-card-id="arxiv-2611-07417"'));
assert.ok(css.includes('.card.card-v2')&&css.includes('.card-footer')&&css.includes('.card-tags')&&css.includes('@media(max-width:700px)'));
console.log('Home card regression passed: '+data.issues.length+' issues, '+total+' archived cards; all-content and search render verified.');
