import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { renderMarkdown, buildReports } from './reports.mjs';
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
test('agentic report includes all seven flow diagrams',()=>{
 const parsed=renderMarkdown(fs.readFileSync('content/reports/agentic-problem-solving.md','utf8'));
 assert.equal((parsed.html.match(/class="report-flow"/g)||[]).length,7);
 assert.equal(parsed.headings.length,16);
 assert.equal(parsed.referenceCount,18);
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
 test('related observations retained',()=>assert.match(read('reports/mobile-manipulation/index.html'),/\.\.\/\.\.\/#item\/fast-livo2/));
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
