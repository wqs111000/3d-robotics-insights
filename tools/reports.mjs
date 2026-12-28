import {header} from './header.mjs';
import { shareHead, actionBar } from './share.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { renderMath, inlineMathAt, copyMathAssets, mathCSS } from './math.mjs';
import { richKinds, renderRichBlock, richCSS, richRuntime } from './rich-reports.mjs';

export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function safeHref(value) {
 if (/^#[a-z0-9-]+$/.test(value)) return value;
 try { const u = new URL(value); if (u.protocol === 'https:') return u.href; } catch {}
 throw new Error(`Unsupported report link: ${value}`);
}
function renderInline(text, cites) {
 let html = '', plain = '', i = 0;
 const append = value => { html += escapeHTML(plain) + value; plain = ''; };
 while (i < text.length) {
  if (text[i] === '`') {
   const delimiter = text.slice(i).match(/^`+/)[0], end = text.indexOf(delimiter, i + delimiter.length);
   if (end >= 0) { append(`<code>${escapeHTML(text.slice(i + delimiter.length, end))}</code>`); i = end + delimiter.length; continue; }
  }
  if (text[i] === '[') {
   const link = text.slice(i).match(/^\[([^\]]+)\]\(([^\s)]+)\)/);
   if (link) {
    append(`<a href="${escapeHTML(safeHref(link[2]))}"${link[2].startsWith('#') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escapeHTML(link[1])}</a>`);
    i += link[0].length; continue;
   }
   const citation = text.slice(i).match(/^\[(\d+)\]/);
   if (citation) {
    cites.add(citation[1]);
    append(`<sup><a class="citation" href="#ref-${citation[1]}" aria-label="参考资料 ${citation[1]}">[${citation[1]}]</a></sup>`);
    i += citation[0].length; continue;
   }
  }
  if (text.startsWith('**', i)) {
   const end = text.indexOf('**', i + 2);
   if (end >= 0) { append(`<strong>${renderInline(text.slice(i + 2, end), cites)}</strong>`); i = end + 2; continue; }
  }
  const math = inlineMathAt(text, i);
  if (math) { append(renderMath(math.source)); i = math.end; continue; }
  if (text[i] === '\\' && /[$|`]/.test(text[i + 1] || '')) { plain += text[i + 1]; i += 2; continue; }
  plain += text[i++];
 }
 return html + escapeHTML(plain);
}

function tableCells(row) {
 const text = row.trim().replace(/^\|/, '').replace(/\|$/, ''), cells = [];
 let cell = '', i = 0;
 while (i < text.length) {
  if (text[i] === '`') {
   const delimiter = text.slice(i).match(/^`+/)[0], end = text.indexOf(delimiter, i + delimiter.length);
   if (end >= 0) { cell += text.slice(i, end + delimiter.length); i = end + delimiter.length; continue; }
  }
  const math = inlineMathAt(text, i);
  if (math) { cell += text.slice(i, math.end); i = math.end; continue; }
  if (text[i] === '\\' && text[i + 1] === '|') { cell += '\\|'; i += 2; continue; }
  if (text[i] === '|') { cells.push(cell.trim()); cell = ''; i++; continue; }
  cell += text[i++];
 }
 cells.push(cell.trim());
 return cells;
}

// A small, declarative flow block for AI-authored reports. No HTML, JS or URLs.
export function renderFlow(lines) {
 const data={title:'',steps:[],feedback:'',note:''};
 for(const raw of lines){
  if(!raw.trim())continue;
  const match=raw.match(/^(title|step|feedback|note):\s*(.+)$/);
  if(!match)throw new Error('Invalid flow diagram line: '+raw);
  const [,key,value]=match;
  if(key==='step'){
   const parts=value.split('|').map(x=>x.trim());
   if(parts.length!==2||parts.some(x=>!x)||parts.some(x=>x.length>160))throw new Error('Flow step needs label | description');
   data.steps.push(parts);
  }else{
   if(data[key]||value.length>500)throw new Error('Duplicate or oversized flow '+key);
   data[key]=value;
  }
 }
 if(!data.title||data.steps.length<2||data.steps.length>8)throw new Error('Flow needs a title and 2–8 steps');
 const e=escapeHTML;
 return '<figure class="report-flow"><figcaption>'+e(data.title)+'</figcaption><ol class="flow-steps">'+data.steps.map(([label,description])=>'<li><strong>'+e(label)+'</strong><span>'+e(description)+'</span></li>').join('')+'</ol>'+(data.feedback?'<p class="flow-feedback"><strong>反馈 ↺</strong> '+e(data.feedback)+'</p>':'')+(data.note?'<p class="flow-note">'+e(data.note)+'</p>':'')+'</figure>';
}
const flowCSS = '.report-flow{margin:26px 0;padding:18px 16px;border:1px solid var(--line);border-radius:8px;background:#fff;break-inside:avoid}.report-flow figcaption{font-size:15px;font-weight:650;color:var(--ink);margin:0 0 18px}.article-body .flow-steps{display:flex;flex-wrap:nowrap;gap:22px;list-style:none;padding:0;margin:0}.article-body .flow-steps li{position:relative;flex:1 1 0;min-width:0;margin:0;padding:12px 10px;border:1px solid #b8cfc2;border-radius:6px;background:#edf2e9;text-align:center;font-size:13px;line-height:1.6;overflow-wrap:anywhere}.flow-steps li strong,.flow-steps li span{display:block}.flow-steps li span{font-size:12px;color:#4f6458;margin-top:5px}.flow-steps li:not(:last-child)::after{content:"→";position:absolute;right:-19px;top:50%;transform:translateY(-50%);color:var(--green);font-size:16px}.article-body .flow-feedback{margin:14px 0 0;border-left:3px solid #ac8350;padding:7px 10px;background:#f7f2e8;font-size:12px;color:#695331}.article-body .flow-note{margin:12px 0 0;color:var(--muted);font-size:12px}@media screen and (max-width:760px){.article-body .flow-steps{flex-direction:column;gap:20px}.article-body .flow-steps li{flex:auto}.flow-steps li:not(:last-child)::after{content:"↓";right:50%;top:auto;bottom:-23px;transform:translateX(50%)}}@media print{.report-flow{break-inside:avoid;margin:18px 0;padding:10px}.article-body .flow-steps{flex-wrap:nowrap;gap:18px}.article-body .flow-steps li{flex:1 1 0;font-size:9pt}.flow-steps li span,.article-body .flow-feedback,.article-body .flow-note{font-size:8pt}}';

// Deliberately small Markdown subset; raw HTML is escaped, not executed.
export function renderMarkdown(markdown) {
 const lines = markdown.replace(/\r/g, '').split('\n'), out = [], headings = [], used = new Set();
 const refs = new Set(), cites = new Set();
 const inline = text => renderInline(text, cites);
 let i = 0, referenceMode = false;
 while (i < lines.length) {
  const s = lines[i].trim();
  if (!s) { i++; continue; }
  if (s.startsWith('```')) {
   const kind=s.slice(3).trim(), isFlow=kind==='flow';
   if(kind.startsWith('insight-')&&!richKinds.has(kind))throw new Error('Unknown report component: '+kind);
   const body = []; i++;
   while (i < lines.length && !lines[i].trim().startsWith('```')) body.push(lines[i++]);
   if (i === lines.length) throw new Error('Unclosed code fence');
   i++; out.push(isFlow?renderFlow(body):richKinds.has(kind)?renderRichBlock(kind,body):`<pre><code>${escapeHTML(body.join('\n'))}</code></pre>`); continue;
  }
  if (s === '$$' || s === '\\[') {
   const closing = s === '$$' ? '$$' : '\\]', start = i + 1, body = []; i++;
   while (i < lines.length && lines[i].trim() !== closing) body.push(lines[i++]);
   if (i === lines.length) throw new Error(`Unclosed display math at line ${start}`);
   i++;
   try { out.push(renderMath(body.join('\n'), true)); }
   catch (error) { throw new Error(`Math at line ${start}: ${error.message}`, { cause: error }); }
   continue;
  }
  if (s.startsWith('$$') && s.endsWith('$$') && s.length > 4) {
   out.push(renderMath(s.slice(2, -2), true)); i++; continue;
  }
  const h = s.match(/^(#{2,3})\s+(.+?)(?:\s+\{#([a-z0-9-]+)\})?$/);
  if (h) {
   const id = h[3] || `section-${used.size + 1}`;
   if (used.has(id)) throw new Error(`Duplicate heading ${id}`);
   used.add(id); referenceMode = id === 'references';
   if (h[1].length === 2) headings.push({id, title:h[2]});
   out.push(`<h${h[1].length} id="${id}" tabindex="-1">${inline(h[2])}</h${h[1].length}>`); i++; continue;
  }
  if (s.startsWith('|') && i + 1 < lines.length && /^\|[\s:|\-]+\|$/.test(lines[i + 1].trim())) {
   const head = tableCells(s), rows = []; i += 2;
   while (i < lines.length && lines[i].trim().startsWith('|')) {
    const cells = tableCells(lines[i++]);
    if (cells.length !== head.length) throw new Error('Mismatched table columns');
    rows.push(`<tr>${cells.map(c=>`<td>${inline(c)}</td>`).join('')}</tr>`);
   }
   out.push(`<div class="table-scroll" role="region" tabindex="0" aria-label="技术对照表，可横向滚动"><table><thead><tr>${head.map(c=>`<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`); continue;
  }
  if (/^(\d+\.|-)\s/.test(s)) {
   const ordered = /^\d+\./.test(s), items = [];
   while (i < lines.length && (ordered ? /^\d+\.\s/ : /^-\s/).test(lines[i].trim())) {
    const line = lines[i++].trim(), n = line.match(/^\d+/)?.[0];
    if (referenceMode && n) { if (refs.has(n)) throw new Error(`Duplicate reference ${n}`); refs.add(n); }
    items.push(`<li${referenceMode && n ? ` id="ref-${n}"` : ''}>${inline(line.replace(/^(\d+\.|-)\s+/, ''))}</li>`);
   }
   const tag = ordered ? 'ol' : 'ul'; out.push(`<${tag}${referenceMode?' class="references"':''}>${items.join('')}</${tag}>`); continue;
  }
  if (s.startsWith('> ')) { out.push(`<blockquote>${inline(s.slice(2))}</blockquote>`); i++; continue; }
  const p = [s]; i++;
  while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|```|\|\s*|> |\d+\.\s|-\s|\$\$|\\\[)/.test(lines[i].trim())) p.push(lines[i++].trim());
  out.push(`<p>${inline(p.join(' '))}</p>`);
 }
 for (const n of cites) if (!refs.has(n)) throw new Error(`Missing reference ${n}`);
 return {html:out.join('\n'), headings, referenceCount:refs.size};
}

const css = `:root{--ink:#182c29;--green:#257f62;--muted:#687a70;--line:#dce4da;--paper:#f6f5f0}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:90px}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.85 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}a{color:var(--green);text-underline-offset:3px}button,input{font:inherit}button{cursor:pointer}a:focus-visible,button:focus-visible,input:focus-visible,summary:focus-visible,[tabindex="0"]:focus-visible{outline:2px solid var(--green);outline-offset:4px}.skip-link{position:absolute;top:-100px}.skip-link:focus{top:5px;left:10px;background:white;z-index:20}.site-header{position:sticky;top:0;z-index:10;background:var(--paper);border-bottom:1px solid var(--line)}.header-inner{max-width:1100px;margin:auto;min-height:68px;padding:0 24px;display:flex;align-items:center;justify-content:space-between;gap:16px}.brand{display:flex;align-items:center;gap:9px;text-decoration:none;color:var(--ink);line-height:1.2}.brand svg{width:32px;height:32px;color:var(--green);flex-shrink:0}.brand strong{display:block;font-size:16px;white-space:nowrap}.brand small{display:block;font-size:10px;color:var(--muted);margin-top:4px;letter-spacing:.08em}.site-nav{display:flex;gap:20px;white-space:nowrap}.site-nav a{font-size:13px;text-decoration:none;min-height:44px;display:flex;align-items:center}.site-nav [aria-current]{font-weight:700;border-bottom:2px solid var(--green)}.progress{height:2px;background:var(--line)}.progress span{display:block;background:var(--green);height:100%;width:0}.report-shell{max-width:1100px;margin:0 auto;padding:36px 24px 70px;display:grid;grid-template-columns:218px minmax(0,1fr);gap:48px}.toc-desktop{align-self:start;position:sticky;top:100px;max-height:calc(100dvh - 130px);overflow:auto}.toc-title{font-size:12px;letter-spacing:.1em;color:var(--muted);margin:0 0 15px}.toc-links a{display:block;font-size:12px;color:var(--muted);text-decoration:none;line-height:1.7;padding:7px 8px;border-left:2px solid var(--line);margin-bottom:2px}.toc-links a:hover,.toc-links a[aria-current]{color:var(--green);background:#edf2e9;border-color:var(--green)}.toc-mobile{display:none}.report-article{min-width:0}.eyebrow{font-size:11px;letter-spacing:.08em;color:var(--green);font-weight:650;margin:0 0 8px}h1{font-size:36px;line-height:1.35;letter-spacing:-.035em;margin:0 0 14px}.subtitle{font-size:17px;line-height:1.8;color:#4f6458;margin:0 0 16px}.metadata{font-size:12px;color:var(--muted);display:flex;flex-wrap:wrap;gap:6px 16px}.report-meta-row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px 16px;margin:0 0 14px}.report-meta-row .metadata{min-width:0}.report-meta-row .action-bar{margin-left:auto}@media(max-width:370px){.report-meta-row .action-bar{margin-left:0}}.article-body{font-size:16px;overflow-wrap:anywhere}.article-body p{margin:16px 0}.article-body h2{font-size:23px;line-height:1.55;margin:48px 0 18px;padding-bottom:10px;border-bottom:1px solid var(--line);letter-spacing:-.02em;scroll-margin-top:90px}.article-body h2:first-child{margin-top:28px}.article-body h3{font-size:18px;margin:28px 0 12px;line-height:1.6}.article-body strong{font-weight:650}.article-body ul,.article-body ol{padding-left:24px}.article-body li{margin:10px 0}.article-body code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.86em;background:#e9eee6;border-radius:3px;padding:2px 4px;overflow-wrap:anywhere}.article-body pre{background:#eaf0e8;border:1px solid var(--line);border-radius:6px;padding:17px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.85;font-size:14px}.article-body pre code{padding:0;background:none;font-size:1em}.article-body blockquote{margin:22px 0;padding:12px 18px;border-left:3px solid var(--green);background:#edf2e9}.table-scroll{margin:24px 0;overflow-x:auto;border:1px solid var(--line);border-radius:6px;background:#fff}table{border-collapse:collapse;width:100%;min-width:520px;font-size:14px;line-height:1.8}th,td{text-align:left;vertical-align:top;padding:12px 14px;border-bottom:1px solid var(--line)}th{background:#edf2e9;font-weight:650}tr:last-child td{border:0}th:first-child,td:first-child{min-width:130px}sup{font-size:11px;line-height:0}sup a{text-decoration:none;margin:0 1px}.references{font-size:13px;color:#4f6458;line-height:1.85}.references li{scroll-margin-top:95px;padding:5px 0}.references a{overflow-wrap:anywhere}.references li:target{background:#e1eddf;border-radius:4px}.report-footer{border-top:1px solid var(--line);margin-top:36px;padding-top:24px;font-size:13px;color:var(--muted)}.report-footer h2{font-size:16px;color:var(--ink)}.related{display:grid;gap:7px}.related a{font-size:13px}.back-top{display:block;text-align:right;margin:24px 0}.listing{max-width:920px;margin:32px auto 80px;padding:0 24px}.listing h1{font-size:30px}.listing .subtitle{font-size:15px;margin:0 0 24px}.list-search{display:flex;gap:14px;align-items:center;margin:0 0 24px}.list-search input{max-width:440px;min-width:0;flex:1;background:white;border:1px solid var(--line);border-radius:5px;padding:10px 12px;font-size:16px}.list-search span{font-size:12px;color:var(--muted);white-space:nowrap}.report-card{background:white;border:1px solid var(--line);border-radius:9px;padding:24px;margin:16px 0}.report-card[hidden]{display:none}.report-card h2{font-size:23px;line-height:1.55;margin:8px 0}.report-card h2 a{color:var(--ink);text-decoration:none}.report-card h2 a:hover{color:var(--green)}.report-card p{font-size:15px;color:#4f6458;margin:10px 0}.report-card .tags{font-size:12px;color:var(--muted)}.report-card .read-link{font-size:13px}.no-result{color:var(--muted);font-size:14px}@media(max-width:800px){.report-shell{display:block;padding:24px 20px 50px}.toc-desktop{display:none}.toc-mobile{display:block;margin:20px 0 24px;border:1px solid var(--line);border-radius:6px;background:#edf2e9;padding:10px 14px}.toc-mobile summary{cursor:pointer;font-size:13px;color:var(--green);min-height:24px}.toc-mobile .toc-links{margin-top:12px}.toc-mobile .toc-links a{font-size:13px;padding:9px}.header-inner{padding:0 16px;min-height:62px;gap:10px}.brand strong{font-size:14px}.brand svg{width:28px;height:28px}.site-nav{gap:14px}.site-nav a{font-size:12px}h1{font-size:29px}.subtitle{font-size:16px}.article-body{font-size:16px}.article-body h2{font-size:21px;margin-top:38px}.metadata{font-size:11px;gap:4px 10px}.article-body pre{padding:12px;font-size:12px}.listing{padding:0 20px}.listing h1{font-size:27px}.report-card{padding:18px}.report-card h2{font-size:21px}.table-scroll{margin-left:0;margin-right:0}td,th{padding:10px 12px}}@media(max-width:360px){.brand svg{display:none}.site-nav{gap:10px}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}@media print{body{background:white;font-size:11pt;line-height:1.65}.site-header,.toc-desktop,.toc-mobile,.action-bar,.skip-link,.back-top,.related,.report-footer{display:none!important}.report-shell{display:block;max-width:none;padding:0}.article-body{font-size:11pt}.article-body h2{break-after:avoid;font-size:16pt;margin-top:26px}.article-body h3{break-after:avoid}h1{font-size:24pt}.table-scroll{overflow:visible;border:0}table{min-width:0;font-size:9pt}thead{display:table-header-group}tr{break-inside:avoid}pre{white-space:pre-wrap}.references{font-size:9pt}a{color:inherit}sup{font-size:8pt}figure{break-inside:avoid}figure img{max-width:100%;max-height:155mm;object-fit:contain}@page{size:A4;margin:18mm}}`;
const js = `(()=>{const q=s=>document.querySelector(s);const progress=q('#reading-progress');if(progress){const tick=()=>{const span=document.documentElement.scrollHeight-innerHeight;progress.style.width=(span>0?Math.min(100,scrollY/span*100):0)+'%'};addEventListener('scroll',tick,{passive:true});addEventListener('resize',tick);tick()}if('IntersectionObserver'in window){const links=[...document.querySelectorAll('.toc-links a')];const observer=new IntersectionObserver(entries=>{const visible=entries.filter(x=>x.isIntersecting);if(!visible.length)return;const id=visible[0].target.id;links.forEach(a=>{if(a.getAttribute('href')==='#'+id)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})},{rootMargin:'-90px 0px -65% 0px'});document.querySelectorAll('.article-body h2').forEach(h=>observer.observe(h))}const search=q('#report-search');
 if(search) {
  const topic=q('#report-topic'), params=new URLSearchParams(location.search);
  search.value=params.get('q')||'';
  if(topic)topic.value=params.get('topic')==='real2sim2real'?'simulation':params.get('topic')||'';
  function filterReports(){
   const term=search.value.trim().toLowerCase(), id=topic?.value||'';
   let n=0;
   document.querySelectorAll('.report-card').forEach(card=>{
    card.hidden=!!(id&&!card.dataset.topics.split(' ').includes(id))||!card.textContent.toLowerCase().includes(term);
    if(!card.hidden)n++;
   });
   q('#report-count').textContent=n+' 篇';
   q('#no-result').hidden=n>0;
   const url=new URL(location.href);
   for(const [k,v] of [['topic',id],['q',search.value]]) {
    if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
   }
   if(url.href!==location.href)history.replaceState(null,'',url);
  }
  search.addEventListener('input',filterReports);
  topic?.addEventListener('change',filterReports);
  filterReports();
 }
})();`;

function frame({title,description,canonical,root,body,article=false}) {
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f6f5f0"><title>${escapeHTML(title)} · 3D &amp; Robotics Insights</title><meta name="description" content="${escapeHTML(description)}">${shareHead({base:new URL(root,canonical).href, title, description, canonical, article, root})}<link rel="stylesheet" href="${root}reports/katex/katex.min.css"><link rel="stylesheet" href="${root}reports/reports.css">${article?'':`<link rel="stylesheet" href="${root}portal.css">`}</head><body id="top"><a class="skip-link" href="#main">跳到正文</a><header class="site-header">${header(root,'reports')}<div class="progress" aria-hidden="true"><span id="reading-progress"></span></div></header>${body}<script src="${root}reports/reports.js" defer></script></body></html>`;
}

const spatialBoot = String.raw`
(()=>{
 const script=document.currentScript;if(!script)return;
 const url=new URL('spatial-viewer.mjs',script.src).href;
 let viewer;
 for(const root of document.querySelectorAll('[data-spatial-kind]')){
  const button=root.querySelector('.spatial-launch'),error=root.querySelector('.spatial-error');
  if(!button||!error)continue;
  let dispose=null;button.hidden=false;
  button.addEventListener('click',async()=>{
   if(dispose){dispose();dispose=null;button.textContent='启动三维交互';button.setAttribute('aria-expanded','false');return}
   button.disabled=true;error.hidden=true;
   try{
    viewer??=import(url);const module=await viewer;
    dispose=module.mountSpatial(root);button.textContent='关闭三维交互';button.setAttribute('aria-expanded','true');
   }catch(e){viewer=null;error.textContent='交互加载失败；仍可阅读静态图。';error.hidden=false}
   finally{button.disabled=false}
  });
 }
})();`;
const spatialCSS = [
 '.spatial-svg{display:block;width:100%;height:auto;max-width:100%;font-family:system-ui,sans-serif}.article-body .spatial-status{font-size:12px;color:#394e42;margin:8px 0;overflow-wrap:anywhere;line-height:1.6}',
 '.spatial-launch,.spatial-actions button{min-height:36px;padding:6px 12px;border:1px solid #b8cfc2;border-radius:5px;background:#edf2e9;color:#257f62;font-size:13px}.spatial-launch:disabled{opacity:.6}.spatial-error{font-size:12px;color:#9c452f}',
 '.spatial-controls{display:grid;gap:7px;margin:12px 0}.spatial-controls label{display:grid;grid-template-columns:minmax(76px,100px) minmax(0,1fr) minmax(58px,auto);align-items:center;gap:8px;font-size:12px}.spatial-controls input{width:100%;min-width:0;accent-color:#257f62}.spatial-controls output{font-variant-numeric:tabular-nums;text-align:right}.spatial-actions{display:flex;gap:7px;flex-wrap:wrap}',
 '@media(max-width:600px){.spatial-controls label{grid-template-columns:76px minmax(0,1fr) 60px;gap:5px}.spatial-svg text{font-size:14px}}',
 '@media print{.spatial-static{display:block!important}.spatial-live,.spatial-launch,.spatial-error{display:none!important}.spatial-svg{max-height:100mm}.spatial-report{break-inside:avoid}}'
].join('\n');

export function buildReports({rootDir='.',outDir='dist',siteData=null,connections=null,reportFilters=[],guideList=""}={}) {
 const read = p=>fs.readFileSync(path.join(rootDir,p),'utf8');
 const index=JSON.parse(read('content/reports/index.json'));
 const publicURL = siteData?.site?.public_url || 'https://wqs111000.github.io/3d-robotics-insights/';
 const base = safeHref(publicURL.endsWith('/')?publicURL:publicURL+'/');
 const reports=index.reports.filter(r=>r.publish_approved===true).sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
 const slugs=new Set();
 fs.rmSync(path.join(rootDir,outDir,'reports'),{recursive:true,force:true});
 const write=(p,body)=>{const full=path.join(rootDir,outDir,p);fs.mkdirSync(path.dirname(full),{recursive:true});fs.writeFileSync(full,body)};
 write('reports/reports.css',css+mathCSS+flowCSS+richCSS+spatialCSS);write('reports/reports.js',js+'\n'+richRuntime+'\n'+spatialBoot);
 copyMathAssets(path.join(rootDir,outDir,'reports/katex'));
 write('reports/spatial-viewer.mjs',fs.readFileSync(new URL('./spatial-viewer.mjs',import.meta.url),'utf8'));
 for(const r of reports){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.slug)||slugs.has(r.slug))throw Error('Invalid/duplicate report slug');
  if(!/^[a-z0-9-]+\.md$/.test(r.content_file))throw Error('Invalid report content path');
  for(const flag of ['owner_reviewed','independently_tested'])if(typeof r[flag]!=='boolean')throw Error(`Missing evidence flag ${flag}`);
  slugs.add(r.slug);
  const md=read(`content/reports/${r.content_file}`), rendered=renderMarkdown(md);
  const toc=`<nav class="toc-links" aria-label="报告目录">${rendered.headings.map(h=>`<a href="#${h.id}">${escapeHTML(h.title)}</a>`).join('')}</nav>`;
  const related=(r.related_items||[]).map(id=>siteData?.items?.find(item=>item.id===id)).filter(Boolean);
  // Publication bookkeeping stays in the source index, not the reading interface.
  const body=`<main id="main" class="report-shell"><aside class="toc-desktop"><p class="toc-title">阅读导航</p>${toc}</aside><article class="report-article"><header><p class="eyebrow">TECHNICAL REPORT · ${escapeHTML(r.category)}</p><h1>${escapeHTML(r.title)}</h1><p class="subtitle">${escapeHTML(r.subtitle)}</p><div class="report-meta-row"><div class="metadata"><span>资料截止 ${escapeHTML(r.research_as_of)}</span><span>${rendered.referenceCount} 条参考资料</span></div>${actionBar({report:true})}</div></header><details class="toc-mobile"><summary>目录 · ${rendered.headings.length} 个章节</summary>${toc}</details><div class="article-body">${rendered.html}</div><footer class="report-footer">${related.length?`<h2>相关技术观察</h2><div class="related">${related.map(i=>`<a href="../../observations/${encodeURIComponent(i.id)}/">${escapeHTML(i.name)} · ${escapeHTML(i.title)}${connections?.[r.slug]?.[i.id]?`<small>${escapeHTML(connections[r.slug][i.id])}</small>`:''}</a>`).join('')}</div>`:''}<a class="back-top" href="#top">回到顶部 ↑</a></footer></article></main>`;
  write(`reports/${r.slug}/index.html`,frame({title:r.title,description:r.summary,canonical:`${base}reports/${r.slug}/`,root:'../../',body,article:true}));
  write(`reports/${r.slug}/report.md`,`# ${r.title}\n\n${r.subtitle}\n\n资料截止：${r.research_as_of}\n\n${md}`);
 }
 const picker=reportFilters.length?`<select id="report-topic" aria-label="按专题筛选报告"><option value="">全部专题</option>${reportFilters.map(t=>`<option value="${escapeHTML(t.id)}">${escapeHTML(t.label)}</option>`).join('')}</select>`:'';
 const cards=reports.map(r=>`<article class="report-card" data-topics="${reportFilters.filter(t=>t.reports.includes(r.slug)).map(t=>escapeHTML(t.id)).join(' ')}"><div class="metadata"><span>${escapeHTML(r.category)}</span><span>${escapeHTML(r.research_as_of)}</span></div><h2><a href="${r.slug}/">${escapeHTML(r.title)}</a></h2><p>${escapeHTML(r.summary)}</p><p class="tags">${r.topics.map(escapeHTML).join(' / ')}</p><a class="read-link" href="${r.slug}/">阅读全文 →</a></article>`).join('');
 write('reports/index.html',frame({title:'深度报告',description:'按问题梳理前沿技术路线、评测证据和应用边界。',canonical:`${base}reports/`,root:'../',body:`<main id="main" class="listing"><h1>深度报告</h1>${guideList}<div class="list-search">${picker}<input id="report-search" type="search" placeholder="搜索报告、主题或技术" aria-label="搜索深度报告"><span id="report-count" role="status" aria-live="polite">${reports.length} 篇</span></div>${cards}<p id="no-result" class="no-result" hidden>没有匹配的报告，试试其他关键词。</p></main>`}));
 write('reports/index.json',JSON.stringify({schema_version:index.schema_version,reports},null,2)+'\n');
 const home=path.join(rootDir,outDir,'index.html');
 if(!connections && fs.existsSync(home)){
  let html=fs.readFileSync(home,'utf8');
  const hook='<a class="header-link" href="#archive">往期</a>';
  if(!html.includes('data-reports-nav')){
   if(!html.includes(hook))throw Error('Homepage navigation hook changed; refusing silent integration');
   html=html.replace(hook,`<nav data-reports-nav aria-label="内容导航" style="display:flex;align-items:center;gap:12px"><a class="header-link" href="reports/">深度报告</a>${hook}</nav>`);
  }
  html=html.replace(/<aside class="wrap" data-report-feature[\s\S]*?<\/aside>/g,'');
  if(reports.length){
   const marker='<section class="wrap archive-section"',r=reports[0];
   if(!html.includes(marker))throw Error('Homepage report hook changed');
   html=html.replace(marker,`<aside class="wrap" data-report-feature style="border-top:1px solid var(--line);padding:20px 0 24px"><p style="font-size:12px;color:var(--muted);margin:0 0 6px">深度报告 · 独立专题</p><a href="reports/${r.slug}/" style="font-size:17px;color:var(--ink);font-weight:600;text-decoration:none">${escapeHTML(r.title)} →</a><p style="font-size:13px;color:var(--muted);margin:6px 0 0">${escapeHTML(r.subtitle)}</p></aside>${marker}`);
  }
  fs.writeFileSync(home,html);
 }
 console.log(`Built ${reports.length} approved report(s); observation data unchanged`);
 return {reportCount:reports.length};
}
