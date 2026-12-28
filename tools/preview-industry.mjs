// Run AFTER a normal build. No preview files are written to the Pages directory.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {header} from './header.mjs';
import {shareHead, actionBar} from './share.mjs';
import {renderMarkdown, escapeHTML as esc} from './reports.mjs';
import {checkResourceBudget} from './check-resource-budget.mjs';

const revision='aa951e5f69855c44a6d6520cb7d39f85a849250e';
const sample=name=>execFileSync('git',['show',revision+':content/business/'+name],{encoding:'utf8'});
const i=JSON.parse(sample('index.json')).issues.find(item=>item.id==='business-2026-12-07');
if(i?.preview_approved!==true || i.publish_approved!==false || i.slug!=='2026-12-07'
    || i.content_file!=='issues/'+i.slug+'.md') throw Error('Expected the preview-only issue from PR #1');
const md=sample(i.content_file);
const {html,headings}=renderMarkdown(md);
const cases=headings.filter(h=>/^\d\d · /.test(h.title));
if(cases.length!==i.highlights.length || i.sources.some(s=>!s.url.startsWith('https://') || !html.includes(esc(s.url)))) throw Error('Check cases or primary sources');
const dir='dist-industry-preview';
const route='business/'+i.slug+'/';
const label='第 '+String(i.number).padStart(2,'0')+' 期';
const status='<span class="sample-tag">样稿</span>';
const date=`<time datetime="${i.date}">${i.date.replaceAll('-','.')}</time>`;
const write=(name,text)=>{
  const file=path.join(dir,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,text);
};
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const insert=(source,marker,addition)=>{
  if(source.split(marker).length!==2) throw Error('Missing or duplicate marker '+marker);
  return source.replace(marker,()=>addition+marker);
};
if(fs.existsSync(dir))throw Error('Choose a clean build directory. Move dist-industry-preview aside first.');
if(fs.existsSync('dist/business'))throw Error('A business section already exists in this build');
fs.cpSync('dist',dir,{recursive:true});

const front=`<section class="industry-front" aria-labelledby="industry">
  <div class="digest-heading"><div><h2 id="industry">产业洞察</h2>${status}</div>
    <a href="business/">进入栏目 →</a></div>
  <a class="digest-report" href="${route}"><div><h3>${esc(i.title)}</h3>
  <p>${esc(i.summary)}</p></div>${date}</a>
</section>`;
write('index.html',insert(read('index.html'),'  </div>\n  <section class="wrap content"',front+'\n'));
const docs=JSON.parse(read('search/index.json'));
docs.push({route,title:i.title,kind:'产业洞察',keywords:[...i.topics,i.summary,...i.highlights.map(h=>h.company)].join(' '),
  text:md.replace(/\]\([^)]+\)/g,']').replace(/[#*|\[\]]/g,' ').replace(/\s+/g,' ')});
write('search/index.json',JSON.stringify(docs));
write('search/index.html',insert(read('search/index.html').replace('篇深度报告的标题','篇深度报告及 1 篇产业洞察样稿的标题'),
    '</div>\n      <p role="status" id="matches">','<button type="button" class="topic" data-kind="产业洞察">产业洞察</button>'));

function page(article,body) {
  const root=article?'../../':'../', title=article?i.title:'产业洞察';
  const url=article?route:'business/';
  write(url+'index.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · 3D &amp; Robotics Insights</title>
    <meta name="robots" content="noindex,nofollow"><meta name="insights-preview" content="true">
    ${shareHead({root,article,title,canonical:'./',description:i.summary})}
    <link rel="stylesheet" href="${root}${article?'reports/reports.css':'styles.css'}">
    <link rel="stylesheet" href="${root}portal.css"></head><body id="top" class="industry-page">
    <header class="site-header">${header(root,'industry')}</header>
    ${body}${article?'<script defer src="../../reports/reports.js"></script>':''}</body></html>`);
}
const rows=i.highlights.map((h,n)=>`<a class="case-row" href="${i.slug}/#${cases[n].id}">
  <span class="stage">${esc(h.stage)}</span><span class="case-info"><strong>${esc(h.company)}</strong>
  <span>${esc(h.signal)}</span></span><small>${esc(h.evidence)}</small><span aria-hidden="true">→</span></a>`).join('');
page(false,`<main class="wrap portal industry-index">
  <h1>产业洞察</h1>
  <p class="dek">跟踪机器人进入真实场景后的订单、交付与持续运营。</p>
  <article class="issue-lead"><div class="issue-label">${status} 具身机器人商业周报 · ${label} ${date}</div>
  <h2><a href="${i.slug}/">${esc(i.title)}</a></h2><p>${esc(i.summary)}</p>
  <a class="read-issue" href="${i.slug}/">阅读全文 →</a></article>
  <h2 class="cases">本期案例</h2>${rows}
  <footer><a href="../">← 首页</a>${actionBar()}</footer></main>`);
const toc=`<nav class="toc-links" aria-label="本期目录">${headings.map(h=>`<a href="#${h.id}">${esc(h.title)}</a>`).join('')}</nav>`;
page(true,`<main class="report-shell"><aside class="toc-desktop"><p class="toc-title">本期目录</p>${toc}</aside>
  <article class="report-article"><header>
    <div class="issue-label"><a href="../">产业洞察</a> / 商业周报 · ${label} ${status}</div>
    <h1>${esc(i.title)}</h1><p class="subtitle">${esc(i.summary)}</p>
    <div class="report-meta-row"><div class="metadata"><span>观察期 ${i.period_start} 至 ${i.period_end}</span>
    <a href="issue.md" download>下载 Markdown</a></div>${actionBar()}</div>
  </header><details class="toc-mobile"><summary>本期目录</summary>${toc}</details>
  <div class="article-body">${html}</div>
  <footer class="report-footer"><a href="../">← 产业洞察</a>　<a href="#top">回到顶部 ↑</a></footer></article></main>`);
write(route+'issue.md',`# ${i.title}\n\n> 产业洞察 · 商业周报 · ${label} · 样稿，未发布\n\n${md}`);

// Add the fourth navigation link only to the private copy, including older articles.
for(const file of fs.readdirSync(dir,{recursive:true}).filter(f=>f.endsWith('index.html'))) {
  const text=read(file);
  if(!text.includes('class="portal-head"'))continue;
  const root='../'.repeat(file.split('/').length-1);
  const active=file.startsWith('business/')?' aria-current="page"':'';
  write(file,insert(text,'<a class="lookup"',`<a data-nav="industry" href="${root}business/"${active}>产业洞察</a>\n      `));
}
write('portal.css',read('portal.css')+'\n'+fs.readFileSync('industry.css','utf8'));
write('share/share.js',read('share/share.js').replace('const u=new URL(canonical);',
  'if(document.querySelector("meta[name=insights-preview]") || new URLSearchParams(location.search).get("kind")==="产业洞察")return location.href; const u=new URL(canonical);'));
write('build-info.json',JSON.stringify({...JSON.parse(read('build-info.json')),preview:true,sample:revision}));
checkResourceBudget(dir,{write:true});
console.log('Private industry preview built in '+dir);
