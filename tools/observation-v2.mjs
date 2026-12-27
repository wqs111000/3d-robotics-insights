import fs from 'node:fs';
import path from 'node:path';
import {shareHead,actionBar,publicBase} from './share.mjs';
import {renderMarkdown,escapeHTML as esc} from './reports.mjs';
import {mathCSS} from './math.mjs';

const SECTIONS=['overview','background','innovations','mechanism','results','limitations','reproduction','judgment'];
const css=String.raw`:root{--ink:#182c29;--muted:#687a70;--line:#dce4da;--green:#257f62;--paper:#f6f5f0}*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:24px}body{background:var(--paper);color:var(--ink);margin:0;font:16px/1.9 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}a{color:var(--green);text-underline-offset:3px}a:focus-visible{outline:2px solid var(--green);outline-offset:4px}.site-header{border-bottom:1px solid var(--line)}.header-inner{max-width:1040px;margin:auto;padding:14px 24px;display:flex;align-items:center;justify-content:space-between;gap:15px}.brand{font-size:15px;line-height:1.4;font-weight:700;text-decoration:none;color:var(--ink)}.brand small{display:block;color:var(--muted);font-size:11px;font-weight:400}.site-nav{display:flex;gap:18px;font-size:13px;white-space:nowrap}.site-nav a{text-decoration:none}.shell{max-width:1040px;margin:auto;display:grid;grid-template-columns:174px minmax(0,1fr);gap:35px;padding:35px 24px 72px}.toc{position:sticky;top:22px;align-self:start;font-size:13px;max-height:calc(100vh - 44px);overflow:auto}.toc p{font-size:12px;color:var(--muted);margin-top:0}.toc a{display:block;border-left:2px solid var(--line);padding:6px 10px;text-decoration:none;color:#566b60;line-height:1.55}.toc a:hover{color:var(--green);border-color:var(--green)}.mobile-toc{display:none}.article-content{min-width:0}.breadcrumb{font-size:12px;color:var(--muted);margin:0 0 20px}.eyebrow{font-size:12px;color:var(--green);margin:0 0 8px}.project{font-size:16px;font-weight:600;color:#4e6c5c;margin:0}h1{font-size:33px;letter-spacing:-.035em;line-height:1.4;margin:7px 0 12px}.subtitle{font-size:14px;color:var(--muted);line-height:1.6}.sub{font-size:17px;color:#405d50;margin:14px 0}.metadata{display:flex;flex-wrap:wrap;gap:8px 18px;color:var(--muted);font-size:12px;margin:10px 0 18px}.meta-links{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0}.meta-links a{background:white;border:1px solid var(--line);border-radius:6px;padding:5px 12px;text-decoration:none;font-size:13px}.article-body h2{font-size:22px;line-height:1.5;letter-spacing:-.02em;margin:39px 0 16px;border-bottom:1px solid var(--line);padding-bottom:10px;scroll-margin-top:20px}.article-body h3{font-size:17px;margin:25px 0 10px;line-height:1.6}.article-body p{margin:14px 0;line-height:1.95}.article-body ul,.article-body ol{padding-left:24px}.article-body li{margin:9px 0}.article-body code{font:0.86em ui-monospace,monospace;background:#e9eee6;padding:2px 4px;border-radius:3px}.article-body pre{background:#eaf0e8;border:1px solid var(--line);padding:15px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.65;font-size:13px;border-radius:6px}.article-body pre code{padding:0;background:none;font-size:1em}.article-body sup{font-size:11px;line-height:0}.article-body sup a{text-decoration:none;margin-left:1px}.table-scroll{overflow-x:auto;max-width:100%;margin:20px 0;background:white;border:1px solid var(--line);border-radius:7px}table{width:100%;min-width:500px;border-collapse:collapse;font-size:14px;line-height:1.7}th,td{text-align:left;vertical-align:top;padding:11px 12px;border-bottom:1px solid var(--line)}th{background:#edf2e9}tr:last-child td{border:0}.mechanism,.results-figure{margin:24px 0;padding:15px 14px;background:white;border:1px solid var(--line);border-radius:8px}.mechanism svg,.results-figure svg{display:block;width:100%;height:auto;max-width:100%}.figure-title{font-weight:650;font-size:15px;margin:0 0 9px}.mechanism figcaption,.results-figure figcaption{margin:10px 0 0;font-size:13px;color:#52675b;line-height:1.75}.figure-credit{display:block;font-size:11px;margin-top:4px;color:var(--muted)}.sources{list-style:none;padding:0}.sources li{border-bottom:1px solid var(--line);padding:10px 0}.last{border-top:1px solid var(--line);margin-top:30px;padding-top:16px;display:flex;gap:18px;font-size:13px;flex-wrap:wrap}.related{display:flex;gap:15px;flex-wrap:wrap;font-size:14px;margin:18px 0}.article-content .action-bar{margin:10px 0}@media(max-width:780px){.shell{display:block;padding:25px 18px 55px}.toc{display:none}.mobile-toc{display:block;margin:20px 0;border:1px solid var(--line);padding:12px 14px;border-radius:7px;background:#edf2e9}.mobile-toc a{display:block;padding:6px 0;font-size:13px;text-decoration:none}h1{font-size:27px}.article-body h2{font-size:20px}.header-inner{padding:12px 17px}.site-nav{gap:12px}.mechanism,.results-figure{padding:10px 8px}.table-scroll{width:100%}}@media print{.toc,.mobile-toc,.site-header,.last,.action-bar{display:none}.shell{display:block;padding:0}.mechanism,.results-figure{break-inside:avoid}}`;

function textLines(value){if(!Array.isArray(value)||value.some(x=>typeof x!=='string'||x.length>18))throw Error('Diagram labels must be short');return value;}
function diagram(spec,item){
 const {nodes,edges}=spec;
 if(!Array.isArray(nodes)||nodes.length<3||nodes.length>7)throw Error('Invalid node count: '+item.id);
 const by=new Map(nodes.map(n=>[n.id,n]));
 if(by.size!==nodes.length)throw Error('Duplicate diagram node');
 const W=720,H=spec.height||380;
 const shapes=nodes.map(n=>{
  if(![n.x,n.y,n.w,n.h].every(Number.isFinite)||n.x<0||n.y<0||n.x+n.w>W||n.y+n.h>H)throw Error('Diagram out of bounds');
  const lines=textLines(n.lines);
  return '<g><rect x="'+n.x+'" y="'+n.y+'" width="'+n.w+'" height="'+n.h+'" rx="8" fill="'+(n.accent?'#e1eee7':'#f2f5f0')+'" stroke="'+(n.accent?'#42826b':'#bbcfc2')+'" stroke-width="1.5"/>'+lines.map((l,i)=>'<text x="'+(n.x+n.w/2)+'" y="'+(n.y+n.h/2+(i-(lines.length-1)/2)*22+6)+'" fill="#24483c" font-size="'+(i===0?'18':'15')+'" font-weight="'+(i===0?'650':'400')+'" text-anchor="middle">'+esc(l)+'</text>').join('')+'</g>';
 }).join('');
 const paths=edges.map(e=>{
  if(!by.has(e.from)||!by.has(e.to)||!Array.isArray(e.points)||e.points.length<2||e.points.some(p=>p.length!==2||!p.every(Number.isFinite)||p[0]<0||p[0]>W||p[1]<0||p[1]>H))throw Error('Bad diagram edge');
  return '<polyline points="'+e.points.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+(e.dashed?'#889b8b':'#408970')+'" stroke-width="2.2" '+(e.dashed?'stroke-dasharray="5 5" ':'')+'marker-end="url(#obs-arrow)"/>';
 }).join('');
 return '<figure class="mechanism" aria-label="'+esc(spec.title)+'"><div class="figure-title">'+esc(spec.title)+'</div><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(spec.alt)+'"><title>'+esc(spec.alt)+'</title><defs><marker id="obs-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#408970"/></marker></defs>'+paths+shapes+'</svg><figcaption>'+esc(spec.caption)+'<span class="figure-credit">原创技术示意 · 据 '+esc(item.name)+' 公开资料整理</span></figcaption></figure>';
}
function chart(spec,item){
 if(!Array.isArray(spec.rows)||spec.rows.length<2||spec.rows.length>7||!(spec.max>0))throw Error('Invalid result chart');
 const h=70+spec.rows.length*52, left=238,w=375;
 const rows=spec.rows.map((r,i)=>{
  if(!Number.isFinite(r.value)||r.value<0||r.value>spec.max||r.label.length>24)throw Error('Invalid result row');
  const y=26+i*52;
  return '<text x="14" y="'+(y+19)+'" font-size="16" fill="#24483c">'+esc(r.label)+'</text><rect x="'+left+'" y="'+y+'" width="'+w+'" height="23" rx="4" fill="#edf0eb"/><rect x="'+left+'" y="'+y+'" width="'+(r.value/spec.max*w)+'" height="23" rx="4" fill="'+(r.highlight?'#31876a':'#99b0a6')+'"/><text x="706" y="'+(y+18)+'" text-anchor="end" font-size="16" font-weight="600" fill="#24483c">'+esc(r.display)+'</text>';
 }).join('');
 return '<figure class="results-figure"><div class="figure-title">'+esc(spec.title)+'</div><svg viewBox="0 0 720 '+h+'" role="img" aria-label="'+esc(spec.alt)+'"><title>'+esc(spec.alt)+'</title>'+rows+'<text x="'+left+'" y="'+(h-17)+'" font-size="14" fill="#60786b">0</text><text x="'+(left+w)+'" y="'+(h-17)+'" font-size="14" text-anchor="end" fill="#60786b">'+esc(spec.axis)+'</text></svg><figcaption>'+esc(spec.caption)+'<span class="figure-credit">依据作者公开结果重绘 · 非本站独立实测</span></figcaption></figure>';
}
function insertAfterHeading(html,id,markup){
 const re=new RegExp('(<h2 id="'+id+'"[^>]*>[^<]*(?:<[^>]+>[^<]*)*?</h2>)');
 if(!re.test(html))throw Error('Missing figure section '+id);
 return html.replace(re,'$1'+markup);
}
export function buildObservationV2({item,topic,data,dir}){
 if(item.detail_version!==2)throw Error('Only v2 detail allowed');
 const base=data.site?.public_url||publicBase, id=item.id;
 const config=JSON.parse(fs.readFileSync('content/observations/v2/index.json','utf8')).items[id];
 if(!config)throw Error('Missing v2 detail spec '+id);
 const md=fs.readFileSync(path.join('content/observations/v2',id+'.md'),'utf8');
 const sources=item.sources;
 if(!Array.isArray(sources)||sources.length<2)throw Error('Primary source links missing');
 const refs=sources.map((s,j)=>{
  const u=new URL(s.url);
  if(u.protocol!=='https:'||u.username||u.password||!s.title||!s.checked_on)throw Error('Invalid v2 source');
  return (j+1)+'. ['+s.title.replace(/\]/g,'')+']('+s.url+')';
 }).join('\n');
 const parsed=renderMarkdown(md+'\n\n## 原始资料 {#references}\n\n'+refs+'\n');
 const actual=parsed.headings.map(h=>h.id);
 if(JSON.stringify(actual)!==JSON.stringify([...SECTIONS,'references'])||parsed.referenceCount!==sources.length)throw Error('Invalid v2 chapter/reference contract '+id);
 if(!SECTIONS.every(s=>new RegExp('## [^\\n]+\\{#'+s+'\\}').test(md)))throw Error('Missing v2 sections');
 let body=parsed.html.replace(/href="#ref-(\d+)"/g,'href="#source-$1"').replace(/id="ref-(\d+)"/g,'id="source-$1"').replace(/<ol class="references">([\s\S]*?)<\/ol>/, '<ul class="sources">$1</ul>');
 body=insertAfterHeading(body,'mechanism',diagram(config.diagram,item));
 body=insertAfterHeading(body,'results',chart(config.chart,item));
 const toc=parsed.headings.map(h=>'<a href="#'+h.id+'">'+esc(h.title)+'</a>').join('');
 const canon=new URL('observations/'+id+'/',base).href;
 const issueNo=data.issues.find(x=>x.id===item.issue_ids[0])?.number||'';
 const links=sources.map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.label)+'</a>').join('');
 const reportIndex=JSON.parse(fs.readFileSync('content/reports/index.json','utf8')).reports;
 const related=(config.related||[]).map(slug=>{const r=reportIndex.find(r=>r.slug===slug&&r.publish_approved);return r?'<a href="../../reports/'+r.slug+'/">'+esc(r.title)+'</a>':'';}).join('');
 const kinds={previous_period_addendum:'前期补录',new_paper:'新论文',code_update:'代码更新',update:'技术进展',new_release:'版本发布',new_project:'开源项目'};
 const kindLabel=Object.hasOwn(kinds,item.change_kind)?kinds[item.change_kind]:'技术观察';
 const eventLabel=item.date_label||'事件日期';
 const page='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="'+esc(item.summary)+'"><title>'+esc(item.title)+' · 技术观察</title>'+shareHead({base,canonical:canon,title:item.title,description:item.summary,article:true,root:'../../'})+'<link rel="stylesheet" href="../../reports/katex/katex.min.css"><style>'+css+mathCSS+'</style></head><body><header class="site-header"><div class="header-inner"><a href="../../" class="brand">3D &amp; Robotics<small>Insights</small></a><nav class="site-nav"><a href="../../#articles">技术观察</a><a href="../../reports/">深度报告</a></nav></div></header><main id="main" class="shell"><aside class="toc"><p>阅读导航</p>'+toc+'</aside><article class="article-content" data-observation-version="2"><p class="breadcrumb"><a href="../../?issue='+encodeURIComponent(item.issue_ids[0])+'#articles">技术观察 · 第'+esc(issueNo)+'期</a> / '+esc(topic)+'</p><p class="eyebrow">'+esc(topic)+' · '+esc(kindLabel)+'</p><p class="project">'+esc(item.name)+'</p><h1>'+esc(item.title)+'</h1><p class="subtitle">'+esc(config.paper_title)+'</p><p class="sub">'+esc(item.summary)+'</p><div class="metadata"><span>'+esc(eventLabel)+' '+esc(item.event_date)+'</span><span>核查 '+esc(item.checked_on)+'</span><span>作者报告 · 未独立实测</span></div>'+actionBar({inline:true})+'<div class="meta-links">'+links+'<a href="article.md" download>Markdown</a></div><details class="mobile-toc"><summary>目录 · 8 个章节</summary>'+toc+'</details><div class="article-body">'+body+'</div>'+(related?'<div class="related"><strong>延伸阅读：</strong>'+related+'</div>':'')+'<footer class="last"><a href="../../?issue='+encodeURIComponent(item.issue_ids[0])+'#articles">返回本期</a><a href="#main">回到顶部 ↑</a></footer></article></main></body></html>';
 const target=path.join(dir,id);fs.mkdirSync(target,{recursive:true});
 fs.writeFileSync(path.join(target,'index.html'),page);
 fs.writeFileSync(path.join(target,'article.md'),'# '+item.title+'\n\n'+md+'\n\n## 原始资料\n\n'+refs+'\n');
 return {id,path:'observations/'+id+'/',sections:SECTIONS,figures:2,source_count:sources.length,han:[...md.matchAll(/[\u3400-\u9fff]/g)].length};
}
