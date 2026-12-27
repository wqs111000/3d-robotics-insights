import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderMarkdown, buildReports } from './reports.mjs';
import vm from 'node:vm';
import { transformPoint, armFK, trajectoryLength, aStar, validateSpatial, renderSpatial } from './spatial-viewer.mjs';
import { checkResourceBudget, limits } from './check-resource-budget.mjs';
import { reliability, reliabilityPlot, richRuntime } from './rich-reports.mjs';
let checks=0;
const test=(label,fn)=>{fn();checks++;console.log(`PASS ${label}`)};
const index=JSON.parse(fs.readFileSync('content/reports/index.json','utf8'));
const figures=JSON.parse(fs.readFileSync('content/reports/figures.json','utf8')).reports;
const expected={'mobile-manipulation':[13,32],'vision-language-navigation':[14,24]};
for(const r of index.reports){
 const md=fs.readFileSync(`content/reports/${r.content_file}`,'utf8'), parsed=renderMarkdown(md);
 if(expected[r.slug]){
  test(`${r.slug}: chapter count`,()=>assert.equal(parsed.headings.length,expected[r.slug][0]));
  test(`${r.slug}: reference count`,()=>assert.equal(parsed.referenceCount,expected[r.slug][1]));
 }
 test(`${r.slug}: no private chat identifiers`,()=>assert.doesNotMatch(md,/chatgpt\.com\/share|file_[0-9a-f]+|你(?:的|现有)|以现有MID|chant/i));
 test(`${r.slug}: evidence flags`,()=>{assert.equal(r.owner_reviewed,false);assert.equal(r.independently_tested,false)});
 test(`${r.slug}: declared figures`,()=>assert.equal((figures[r.slug]||[]).length,r.figure_count||0));
 test(`${r.slug}: figure sections`,()=>{for(const f of figures[r.slug]||[])assert.ok(parsed.headings.some(h=>h.id===f.section))});
}
const parsed=renderMarkdown(fs.readFileSync('content/reports/mobile-manipulation.md','utf8'));
test('citation anchors',()=>assert.match(parsed.html,/href="#ref-21"/));
test('reference targets',()=>assert.match(parsed.html,/id="ref-32"/));
test('tables accessible',()=>assert.match(parsed.html,/role="region" tabindex="0"/));
test('declarative flow diagrams are static, accessible and escaped',()=>{
 const fence=String.fromCharCode(96).repeat(3);
 const html=renderMarkdown(fence+'flow\ntitle: Example\nstep: Input | Data\nstep: Verify | <script>alert(1)</script>\nfeedback: Retry\nnote: Schematic\n'+fence).html;
 assert.match(html,/<figure class="report-flow">/);
 assert.match(html,/<figcaption>Example<\/figcaption>/);
 assert.match(html,/<ol class="flow-steps">/);
 assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(html,/<script>/);
 assert.match(html,/class="flow-feedback"/);
 assert.throws(()=>renderMarkdown(fence+'flow\ntitle: Invalid\nstep: Only one | Data\n'+fence),/Flow needs/);
});
const rich=(kind,data)=>renderMarkdown('~~~'.replaceAll('~',String.fromCharCode(96))+'insight-'+kind+'\n'+JSON.stringify({version:1,...data})+'\n'+String.fromCharCode(96).repeat(3)).html;
const chartFixture={title:'Values',kind:'line',unit:'%',labels:['A','B','C'],series:[{label:'s',values:[0,12.5,100]}],min:0,max:100,note:'Mathematical example'};
test('rich report charts include static SVG and accessible source data',()=>{
 const html=rich('chart',chartFixture);
 assert.match(html,/<svg class="rich-plot"/);
 assert.match(html,/points="64,226 334,201.75 604,32"/);
 assert.match(html,/<th scope="row">B<\/th><td>12.5<\/td>/);
 assert.match(html,/<details class="rich-chart-data" open>/);
 const bar=rich('chart',{...chartFixture,kind:'bar'});
 assert.match(bar,/width:12.5%/);
 assert.match(bar,/width:100%/);
 assert.throws(()=>rich('chart',{...chartFixture,min:1}),/axis must contain/);
 assert.throws(()=>rich('chart',{...chartFixture,kind:'bar',min:-1}),/zero baseline/);
 assert.throws(()=>rich('chart',{...chartFixture,series:[{label:'s',values:[1]}]}),/length mismatch/);
 assert.throws(()=>rich('chart',{...chartFixture,series:[{label:'s',values:[null,1,2]}]}),/Invalid numeric/);
 assert.throws(()=>rich('chart',{...chartFixture,labels:['A','A','C']}),/Duplicate chart labels/);
 const exact=rich('chart',{...chartFixture,series:[{label:'s',values:[0.000001,12.5,100]}]});
 assert.match(exact,/<td>0.000001<\/td>/);
});
test('rich components escape data and reject unexpected fields, kinds and versions',()=>{
 const a=rich('architecture',{title:'<script>alert(1)</script>',note:'safe',layers:[{label:'Agent',items:['<img onerror=alert(1)>'],connector:'feedback'},{label:'Verifier',items:['test']}]});
 assert.match(a,/data-rich-component="architecture"/);
 assert.match(a,/&lt;script&gt;/);assert.doesNotMatch(a,/<script>|<img/);
 assert.throws(()=>rich('architecture',{title:'X',note:'N',layers:[{label:'only',items:['x']}]}),/Invalid list length/);
 assert.throws(()=>rich('chart',{...chartFixture,script:'alert(1)'}),/Unexpected object fields/);
 assert.throws(()=>rich('chart',{...chartFixture,version:2}),/Unsupported component version/);
 assert.throws(()=>rich('unknown',{}),/Unknown report component/);
});
test('reliability demo has a truthful no-JS and print fallback',()=>{
 const html=rich('demo',{kind:'reliability',title:'Independent events',defaults:{probability:95,steps:20},note:'No retry'});
 assert.match(html,/data-result aria-live="polite">35.85%/);
 assert.match(html,/rich-demo-controls" hidden/);
 assert.match(html,/data-curve/);
 assert.equal(reliability(100,100),100);
 assert.equal(reliability(70,1),70);
 assert.equal(reliabilityPlot(95,20).points.split(' ').length,100);
 assert.throws(()=>rich('demo',{kind:'reliability',title:'bad',defaults:{probability:101,steps:20},note:'test'}),/Invalid numeric/);
 assert.throws(()=>rich('demo',{kind:'arbitrary-code',title:'bad',defaults:{probability:95,steps:20},note:'test'}),/Unknown demo preset/);
});
test('browser runtime updates independent demos and resets defaults',()=>{
 function fake(p,n){
  const nodes={};
  for(const key of ['[data-p]','[data-n]','.rich-demo-controls','[data-p-label]','[data-n-label]','[data-setting]','[data-result]','[data-curve]','[data-point]','[data-reset]']){
   nodes[key]={value:'',textContent:'',hidden:true,events:{},attrs:{},addEventListener(k,fn){this.events[k]=fn;},setAttribute(k,v){this.attrs[k]=v;}};
  }
  nodes['[data-p]'].value=String(p);nodes['[data-n]'].value=String(n);
  return {nodes,dataset:{defaultP:String(p),defaultN:String(n)},querySelector:s=>nodes[s]};
 }
 const a=fake(95,20),b=fake(99,10);
 vm.runInNewContext(richRuntime,{document:{querySelectorAll:()=>[a,b]}});
 assert.equal(a.nodes['[data-result]'].textContent,'35.85%');
 assert.equal(b.nodes['[data-result]'].textContent,'90.44%');
 assert.equal(a.nodes['.rich-demo-controls'].hidden,false);
 a.nodes['[data-p]'].value='100';a.nodes['[data-p]'].events.input();
 assert.equal(a.nodes['[data-result]'].textContent,'100.00%');
 assert.equal(b.nodes['[data-result]'].textContent,'90.44%');
 a.nodes['[data-reset]'].events.click();
 assert.equal(a.nodes['[data-result]'].textContent,'35.85%');
 assert.equal(a.nodes['[data-point]'].attrs.cx,reliabilityPlot(95,20).cx);
});
test('agentic report component counts and source citations match metadata',()=>{
 const parsed=renderMarkdown(fs.readFileSync('content/reports/agentic-problem-solving.md','utf8'));
 const report=index.reports.find(r=>r.slug==='agentic-problem-solving');
 assert.equal((parsed.html.match(/class="report-flow"/g)||[]).length,report.flow_count);
 for(const [kind,count] of Object.entries(report.rich_components))assert.equal((parsed.html.match(new RegExp('data-rich-component="'+kind+'"','g'))||[]).length,count);
 assert.equal(parsed.headings.length,16);
 assert.equal(parsed.referenceCount,18);
});
test('spatial geometry and deterministic A* are numerically correct',()=>{
 const close=(p,q)=>p.forEach((v,i)=>assert.ok(Math.abs(v-q[i])<1e-9));
 close(transformPoint([1,0,0],[1,2,3],[0,0,90]),[1,3,3]);
 close(armFK([1,1],0.5,[90,0,90]).at(-1),[0,1,1.5]);
 assert.equal(trajectoryLength([[0,0,0],[3,4,0],[3,4,2]]),7);
 const search=aStar(['000','010','000'],[0,1],[2,1]);
 assert.equal(search.path.length,5);
 assert.ok(search.path.every(([x,y])=>['000','010','000'][y][x]==='0'));
 assert.equal(aStar(['010','010','010'],[0,0],[2,2]).path.length,0);
 assert.equal(aStar(['00','00'],[0,0],[0,0]).path.length,1);
});
test('spatial schemas reject malicious fields and oversized geometry; fallback is static',()=>{
 const fixture={version:1,title:'<script>not code</script>',kind:'frames',note:'test',data:{translation:[1,2,3],rotation:[0,0,90],point:[1,0,0]}};
 const html=renderSpatial(fixture);
 assert.match(html,/class="spatial-svg"/);
 assert.match(html,/class="spatial-launch" hidden/);
 assert.match(html,/&lt;script&gt;/);
 assert.doesNotMatch(html,/<script>|<iframe>/);
 assert.throws(()=>validateSpatial({...fixture,src:'https://example.com'}),/Unexpected fields/);
 assert.throws(()=>validateSpatial({...fixture,kind:'pointcloud',data:{points:Array.from({length:513},()=>[0,0,0])}}),/Invalid array length/);
 assert.throws(()=>validateSpatial({...fixture,kind:'pathfinding',data:{grid:['10','00'],start:[0,0],goal:[1,1]}}),/free cells/);
 assert.throws(()=>validateSpatial({...fixture,data:{...fixture.data,point:[Infinity,0,0]}}),/Invalid number/);
});
test('all published report spatial counts match metadata',()=>{
 let count=0;const kinds=new Set();
 for(const r of index.reports){
  const md=fs.readFileSync('content/reports/'+r.content_file,'utf8'),html=renderMarkdown(md).html;
  const matches=[...html.matchAll(/data-spatial-kind="([^"]+)"/g)];
  assert.equal(matches.length,r.spatial_count||0,r.slug);
  count+=matches.length;for(const m of matches)kinds.add(m[1]);
 }
 assert.equal(count,5);assert.deepEqual([...kinds].sort(),['arm','frames','pathfinding','pointcloud','trajectory']);
});
test('resource budget counts uncompressed bytes and rejects oversized deployment and external assets',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'resource-budget-'));
 try{
  fs.mkdirSync(path.join(dir,'reports','demo'),{recursive:true});
  fs.writeFileSync(path.join(dir,'reports','spatial-viewer.mjs'),'test');
  fs.writeFileSync(path.join(dir,'reports','demo','index.html'),'<figure data-rich-component="spatial">test</figure>');
  const s=checkResourceBudget(dir);
  assert.equal(s.viewerBytes,4);assert.equal(s.reports.length,1);
  assert.equal(s.siteBytes,4+Buffer.byteLength('<figure data-rich-component="spatial">test</figure>'));
  assert.throws(()=>checkResourceBudget(dir,{thresholds:{...limits,initialSpatialPerReport:4}}),/initial spatial/);
  assert.throws(()=>checkResourceBudget(dir,{thresholds:{...limits,siteHard:4}}),/hard deployment/);
  fs.mkdirSync(path.join(dir,'reports','spatial-assets'));fs.writeFileSync(path.join(dir,'reports','spatial-assets','demo.glb'),'data');
  assert.throws(()=>checkResourceBudget(dir),/External spatial assets/);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('raw HTML escaped',()=>assert.match(renderMarkdown('<img src=x onerror=alert(1)>').html,/&lt;img/));
test('unsafe URL rejected',()=>assert.throws(()=>renderMarkdown('[bad](javascript:alert)')));
test('missing citation rejected',()=>assert.throws(()=>renderMarkdown('example [999]')));
test('duplicate heading rejected',()=>assert.throws(()=>renderMarkdown('## A {#same}\n\n## B {#same}')));
test('unfinished code rejected',()=>assert.throws(()=>renderMarkdown('```\ncode')));
test('table column mismatch rejected',()=>assert.throws(()=>renderMarkdown('| a | b |\n| --- | --- |\n| c |')));
test('display math is static HTML and accessible MathML',()=>{
 const html=renderMarkdown('$$\n\\mathbf{H}=\\sum_{i=1}^{N}\\mathbf{J}_i^{\\mathsf T}\\mathbf{J}_i\n$$').html;
 assert.match(html,/class="math-display"/);assert.match(html,/class="katex-html" aria-hidden="true"/);
 assert.match(html,/<math xmlns="http:\/\/www.w3.org\/1998\/Math\/MathML"/);
 assert.doesNotMatch(html,/<script/);
});
test('inline math survives bold and punctuation',()=>{
 const html=renderMarkdown('误差为 **$r_i^2$**，且 \\(x \\leq y\\)。').html;
 assert.equal((html.match(/class="math-inline"/g)||[]).length,2);
 assert.match(html,/<strong><span class="math-inline"/);
});
test('code, links, currency and escaped dollars stay literal',()=>{
 const html=renderMarkdown('成本 $5 和 $10；\\$20。`x=$HOME; [999]` [源 $x$](https://example.org/$x$)\n\n```text\n$fake$ [999]\n```').html;
 assert.doesNotMatch(html,/class="katex/);assert.match(html,/成本 \$5 和 \$10；\$20/);
 assert.match(html,/<code>x=\$HOME; \[999\]<\/code>/);
 assert.match(html,/href="https:\/\/example.org\/\$x\$"/);
});
test('math brackets are not citation markers',()=>{
 assert.match(renderMarkdown('$a[1]+b[2]$').html,/class="math-inline"/);
});
test('table pipes inside math and code stay in one cell',()=>{
 const html=renderMarkdown('| 公式 | 代码 |\n| --- | --- |\n| $|x|$ | `a|b` |').html;
 assert.equal((html.match(/<td>/g)||[]).length,2);assert.match(html,/class="math-inline"/);
});
test('unclosed display and invalid TeX reject the build',()=>{
 assert.throws(()=>renderMarkdown('$$\nx^2'),/Unclosed display math/);
 assert.throws(()=>renderMarkdown('$$\n\\notARealMathCommand{x}\n$$'),/Invalid math expression/);
 assert.throws(()=>renderMarkdown('\\(x+1'),/Unclosed inline math/);
});
test('math cannot emit trusted HTML or links',()=>{
 const html=renderMarkdown('$$\n\\href{javascript:alert(1)}{x}\n$$').html;
 assert.doesNotMatch(html,/<a\b|<script\b|<img\b/);
});
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'insights-report-'));
try {
 fs.mkdirSync(path.join(dir,'content'),{recursive:true});
 fs.cpSync('content/reports',path.join(dir,'content/reports'),{recursive:true});
 fs.mkdirSync(path.join(dir,'dist'),{recursive:true});
 const originalData='<script type="application/json" id="radar-data">{"items":[{"id":"unchanged"}]}</script>';
 fs.writeFileSync(path.join(dir,'dist/index.html'),`<html><a class="header-link" href="#archive">往期</a><section class="wrap archive-section"></section>${originalData}</html>`);
 const fixture={site:{public_url:'https://wqs111000.github.io/3d-robotics-insights/'},items:[{id:'fast-livo2',name:'FAST-LIVO2',title:'原观察条目'}]};
 buildReports({rootDir:dir,siteData:fixture});
 const read=p=>fs.readFileSync(path.join(dir,'dist',p),'utf8');
 test('rich components and local runtime survive full report build',()=>{const page=read('reports/agentic-problem-solving/index.html');assert.match(page,/data-rich-component="architecture"/);assert.match(page,/data-rich-component="demo"/);assert.match(read('reports/reports.js'),/function wireRichDemos/);assert.match(read('reports/reports.css'),/rich-demo-controls/);});
 test('math stylesheet and all fonts are local and complete',()=>{
  const sheet=read('reports/katex/katex.min.css');
  for(const url of sheet.matchAll(/url\(([^)]+)\)/g)){
   const asset=url[1].replace(/["']/g,'');
   assert.ok(asset.startsWith('fonts/'));
   assert.ok(fs.existsSync(path.join(dir,'dist/reports/katex',asset)),asset);
  }
  assert.ok(read('reports/katex/LICENSE').includes('The MIT License'));
  assert.ok(!fs.existsSync(path.join(dir,'dist/reports/katex/katex.mjs')));
 });
 test('spatial reports ship a local on-demand module and stay within budget',()=>{const s=checkResourceBudget(path.join(dir,'dist'));assert.equal(s.reports.length,4);assert.equal(s.reports.reduce((n,r)=>n+r.components,0),5);assert.ok(s.viewerBytes>0&&s.viewerBytes<100*1024);const page=read('reports/geometry-foundation-models-slam/index.html');assert.match(page,/data-spatial-kind="frames"/);assert.doesNotMatch(page,/<script[^>]+spatial-viewer/);assert.match(read('reports/reports.js'),/import\(url\)/);});
 test('home data bytes preserved',()=>assert.ok(read('index.html').includes(originalData)));
 test('home navigation integrated',()=>assert.match(read('index.html'),/href="reports\/"/));
 for(const r of index.reports.filter(r=>r.publish_approved)){
  const page=read(`reports/${r.slug}/index.html`);
  test(`${r.slug}: four direct report actions`,()=>{
   const bar=page.match(/<!--actions:start-->([\s\S]*?)<!--actions:end-->/)?.[1]||'';
   assert.match(bar,/href="report.md" download/);
   assert.match(bar,/href="report.pdf" download/);
   assert.match(bar,/data-system-share/);
   assert.match(bar,/data-copy-share/);
   assert.equal((bar.match(/aria-label="/g)||[]).length,6);
   assert.doesNotMatch(page,/id="print-report"|class="share-panel"/);
  });
  test(`${r.slug}: static article`,()=>assert.ok(page.includes(r.title)));
  test(`${r.slug}: Markdown exported`,()=>assert.ok(read(`reports/${r.slug}/report.md`).startsWith('# '+r.title)));
  test(`${r.slug}: canonical`,()=>assert.ok(page.includes(`https://wqs111000.github.io/3d-robotics-insights/reports/${r.slug}/`)));
  test(`${r.slug}: no external scripts/fonts`,()=>assert.doesNotMatch(page,/<(?:script|link)[^>]+(?:src|href)="https:[^"]+\.(?:js|css)/));
  test(`${r.slug}: local math styles`,()=>assert.match(page,/href="\.\.\/\.\.\/reports\/katex\/katex.min.css"/));
 }
 test('related observations retained',()=>assert.match(read('reports/mobile-manipulation/index.html'),/\.\.\/\.\.\/observations\/fast-livo2\//));
 buildReports({rootDir:dir,siteData:fixture});
 test('repeat build has one nav/feature',()=>{assert.equal((read('index.html').match(/data-reports-nav/g)||[]).length,1);assert.equal((read('index.html').match(/data-report-feature/g)||[]).length,1)});
 const meta=structuredClone(index);for(const r of meta.reports)r.publish_approved=false;
 fs.writeFileSync(path.join(dir,'content/reports/index.json'),JSON.stringify(meta));
 buildReports({rootDir:dir,siteData:fixture});
 test('withdrawn reports removed',()=>{for(const r of index.reports)assert.ok(!fs.existsSync(path.join(dir,`dist/reports/${r.slug}/index.html`)))});
 test('draft metadata not exposed',()=>assert.equal(JSON.parse(read('reports/index.json')).reports.length,0));
 test('withdrawn feature removed',()=>assert.doesNotMatch(read('index.html'),/data-report-feature/));
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log(`${checks} tests passed`);
