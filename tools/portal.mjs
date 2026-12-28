import {icon,header} from './header.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { actionBar, shareHead, publicBase } from './share.mjs';
import { escapeHTML as esc } from './reports.mjs';

const read = name => JSON.parse(fs.readFileSync(name, 'utf8'));
const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, text);
};
const fmt = n => String(n).padStart(2,'0');
const date = text => esc(text.replaceAll('-', '.'));
const check = (ok, message) => { if (!ok) throw Error('Portal: '+message); };
export function portal(data) {
  const {topics, guides, connections, briefs, filters} = read('content/portal.json');
  const reports = read('content/reports/index.json').reports.filter(r=>r.publish_approved===true)
    .sort((a,b)=>b.updated_at.localeCompare(a.updated_at));
  const articles = data.items.filter(i=>i.publish_approved===true)
    .sort((a,b)=>(b.event_date||'').localeCompare(a.event_date||''));
  const ids = new Map(articles.map(a=>[a.id,a]));
  const slugs = new Map(reports.map(r=>[r.slug,r]));
  const base = data.site.public_url || publicBase;
  const topicURL = t=>`topics/${t}/`;
  const guideURL = g=>`${topicURL(g.topic)}#${g.id}`;
  const url = id => slugs.has(id) ? `reports/${id}/` : `observations/${id}/`;
  const byTopic = t => articles.filter(a=>a.topic===t);
  const latest = [...data.issues].sort((a,b)=>b.date.localeCompare(a.date))[0];
  const guideIDs = new Set();
  check(guides.length && reports.length,'missing homepage reading');
  for (const r of reports) check((r.related_items||[]).every(id=>ids.has(id)), 'unpublished observation in '+r.slug);
  for(const t of data.topics) {
    check(/^[a-z0-9-]+$/.test(t.id) && topics[t.id]?.intro && byTopic(t.id).length, t.id);
    check(topics[t.id].reports.length && topics[t.id].reports.every(s=>slugs.has(s)), 'invalid topic reports '+t.id);
  }
  for(const g of guides) {
    check(/^[a-z0-9-]+$/.test(g.id) && !guideIDs.has(g.id) && data.topics.some(t=>t.id===g.topic), g.id);
    guideIDs.add(g.id);
    check(g.steps.length>=2 && g.steps.every(([id,title,note])=>(slugs.has(id)||ids.has(id))&&title&&note), g.id);
  }
  for(const [slug,links] of Object.entries(connections)) {
    check(slugs.has(slug) && Object.entries(links).every(([id,note])=>ids.has(id)&&slugs.get(slug).related_items.includes(id)&&note.trim()),slug);
  }
  const strip = (root='',current='') => `<div class="tracks">${data.topics.map(t=>
    `<a href="${root}${topicURL(t.id)}" ${t.id===current?'aria-current="page"':''}>${icon(t.id)}<span>${esc(t.label)}<small>${byTopic(t.id).length} 篇观察 · ${topics[t.id].reports.length} 篇报告</small></span></a>`
  ).join('')}</div>`;
  const questions = (root='') => `<div class="questions">${guides.map(g=>
    `<a href="${root}${guideURL(g)}"><small>${esc(g.label)}</small><strong>${esc(g.question)}</strong><span>→</span></a>`
  ).join('')}</div>`;
  // Supplementary filters do not change a paper's primary topic or its archive record.
  const labels = new Map(data.topics.map(t=>[t.id,t.label]));
  for(const f of filters) {
    check(!labels.has(f.id) && /^[a-z0-9-]+$/.test(f.id) && f.items.every(id=>ids.has(id))
      && f.reports.every(slug=>slugs.has(slug)), 'invalid secondary filter '+f.id);
    labels.set(f.id,f.label);
  }
  const reportFilters = [...labels].map(([id,label])=>({
    id,label,reports:topics[id]?.reports || filters.find(f=>f.id===id).reports
  }));
  const guideList = '<details class="report-guides"><summary>按研究问题阅读</summary>'+questions('../')+'</details>';
  const latestItems = latest.snapshots || latest.item_ids.map(id=>ids.get(id));
  const home = `<div class="wrap" id="latest">
    <section aria-labelledby="weekly">
      <div class="digest-heading">
        <div><h1 id="weekly">最新技术观察</h1><span>第 ${esc(latest.number)} 期 <b>·</b> ${date(latest.date)}</span></div>
        <a href="?issue=all" aria-label="查看全部技术观察">查看全部 →</a>
      </div>
      <div class="digest-grid">${latestItems.map(i=>{
        check(ids.has(i.id) && i.publish_approved===true, 'unpublished homepage item');
        const summary=briefs[i.id]||i.summary.split('。')[0]+'。';
        return `<a class="digest-story" href="${url(i.id)}">
          <small>${esc(labels.get(i.topic))}</small>
          <h2>${esc(i.title)}</h2><p>${esc(summary)}</p>
        </a>`;
      }).join('')}</div>
    </section>
    <section data-report-feature aria-labelledby="research">
      <div class="digest-heading"><h2 id="research">最新深度研究</h2>
        <a href="reports/" aria-label="查看全部深度研究">查看全部 →</a>
      </div>
      ${reports.slice(0,3).map(r=>`<a class="digest-report" href="${url(r.slug)}">
        <h3>${esc(r.title)}</h3><time datetime="${esc(r.updated_at)}">${date(r.updated_at)}</time></a>`).join('')}
    </section>
  </div>`;
  function page(route,title,description,body) {
    const root = '../'.repeat(route.split('/').length-1);
    write('dist/'+route+'index.html',`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · 3D &amp; Robotics Insights</title>
      <meta name="description" content="${esc(description)}">${shareHead({base,root,title,description,canonical:new URL(route,base).href})}
      <link rel="stylesheet" href="${root}styles.css"><link rel="stylesheet" href="${root}portal.css"></head>
      <body><header class="site-header">${header(root,route==='search/'?'search':'reports')}</header><main class="wrap portal subpage">
      <div class="port-heading"><h1>${esc(title)}</h1>${actionBar()}</div><p class="dek">${esc(description)}</p>
      ${body}</main></body></html>`);
  }
  function renderTopics() {
    page('topics/','研究专题','按专题查阅历期观察与深度报告，也可以从一个具体问题开始。',
      strip('../')+'<h2 id="guides">问题导读</h2>'+questions('../'));
    // Preserve the old draft topic URL and its #twin reading path.
    write('dist/topics/real2sim2real/index.html', '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>仿真与 Real2Sim2Real</title><script>location.replace("../simulation/"+location.search+(location.hash||"#twin"))</script><a href="../simulation/#twin">仿真与 Real2Sim2Real</a></html>');
    for(const t of data.topics) {
      const topic = topics[t.id];
      const guide = guides.filter(g=>g.topic===t.id).map(g=>`<section id="${g.id}" class="guide">
        <div class="kicker">问题导读　/　${esc(g.label)}</div><h2>${esc(g.question)}</h2><p>${esc(g.intro)}</p>
        <ol>${g.steps.map(([id,name,note],n)=>`<li><a href="../../${url(id)}"><small>${fmt(n+1)}　${slugs.has(id)?'深度报告':'技术观察'} ↗</small><strong>${esc(name)}</strong>${esc(note)}</a></li>`).join('')}</ol>
        <small>各篇采用不同任务和评测条件，适合对读机制与边界，不能据此做统一排名。</small></section>`).join('');
      const row = (id,title,note) => `<a class="paper-row" href="../../${url(id)}"><strong>${esc(title)}</strong><small>${esc(note)}</small></a>`;
      page(topicURL(t.id),t.label,topic.intro,guide+`<div class="shelves"><section><h2>深度研究</h2>${topic.reports.map(s=>{
        const r=slugs.get(s);return row(s,r.title,r.subtitle);
      }).join('')}</section><section><h2>历期技术观察</h2>${byTopic(t.id).map(a=>row(a.id,a.title,a.name+' · '+date(a.event_date||'日期未注明'))).join('')}
      <a class="all-topic" href="../../?issue=all&amp;topic=${t.id}#articles">查看全期卡片与筛选 →</a></section></div>
      <div class="port-heading"><h2>继续探索</h2><a href="../#guides">全部问题 →</a></div>${strip('../../',t.id)}`);
    }
  }
  // Enrich generated pages only, after the legacy observation editor has rendered its body.
  function finish() {
    fs.rmSync('dist/topics',{recursive:true,force:true});
    renderTopics();
    const extra = read('content/observations/v2/index.json').items;

    const docs=[];
    for(const entry of [...articles,...reports]) {
      const slug=entry.slug||entry.id, route=url(slug);
      const file='dist/'+route+'index.html';
      let html=fs.readFileSync(file,'utf8');
      const t = entry.topic || data.topics.find(t=>topics[t.id].reports.includes(slug))?.id;
      const paths = guides.filter(g=>g.steps.some(([id])=>id===slug));
      const context = paths.map(g=>{
        const n=g.steps.findIndex(([id])=>id===slug), next=g.steps[n+1];
        return `<div class="path-line"><a href="../../${guideURL(g)}">导读 ${n+1}/${g.steps.length} · ${esc(g.question)}</a>${next?`<a href="../../${url(next[0])}">下一篇 · ${esc(next[1])} →</a>`:''}</div>`;
      }).join('');
      const topicLink=t?`<a class="topic-return" href="../../${topicURL(t)}">专题 · ${esc(data.topics.find(x=>x.id===t).label)} ↗</a>`:'';
      const anchor=entry.slug?'<p class="eyebrow">':'<p class="breadcrumb">';
      check(html.includes(anchor),route);
      html=html.replace(anchor,()=>context+(entry.slug?topicLink:'')+anchor);
      if (entry.topic) {
        const label=esc(data.topics.find(x=>x.id===entry.topic).label);
        html=html.replace('</a> / '+label+'</p>',()=>'</a> / <a href="../../'+topicURL(t)+'">'+label+'</a></p>');
      }
      if(!entry.slug) {
        const targets = new Set([...reports.filter(r=>r.related_items?.includes(slug)).map(r=>r.slug),...(extra[slug]?.related||[]).filter(s=>slugs.has(s))]);
        const reading = [...targets].sort((a,b)=>Number(!!connections[b]?.[slug])-Number(!!connections[a]?.[slug])).map(s=>
          `<a class="related-paper" href="../../reports/${s}/">${esc(slugs.get(s).title)}<small>${esc(connections[s]?.[slug]||slugs.get(s).subtitle)}</small></a>`
        ).join('');
        check(html.includes('<!--portal-reading-->'),route);
        html=html.replace('<!--portal-reading-->',()=>reading);
        if (!reading) html=html.replace('<h3>相关深度报告</h3><div class="related-reading"></div>','')
          .replace('<div class="related"><strong>延伸阅读：</strong></div>','');
      }
      html=html.replace('</head>','<link rel="stylesheet" href="../../portal.css"></head>');
      write(file,html);
      const text=fs.readFileSync('dist/'+route+(entry.slug?'report':'article')+'.md','utf8')
        .replace(/```[\s\S]*?```/g,' ').replace(/\]\([^)]+\)/g,']').replace(/\{#[^}]+\}/g,'').replace(/[#*|\[\]]/g,' ').replace(/\s+/g,' ');
      docs.push({route,title:entry.title,kind:entry.slug?'深度报告':'技术观察',keywords:[entry.name,...(entry.tags||entry.topics||[]),entry.summary].filter(Boolean).join(' '),text});
    }
    write('dist/search/index.json',JSON.stringify(docs));
    page('search/','全站搜索',`检索 ${articles.length} 篇技术观察与 ${reports.length} 篇深度报告的标题、关键词和正文。空格可组合多个关键词。`,
      `<form role="search" class="full-search"><input type="search" name="q" aria-label="全站搜索" placeholder="搜索论文、技术或研究问题"><button>搜索</button></form>
      <div class="topics" id="scope">${['全部','技术观察','深度报告'].map((s,n)=>`<button type="button" class="topic" data-kind="${n?s:''}">${s}</button>`).join('')}</div>
      <p role="status" id="matches"></p><div id="results"></div><noscript>全文搜索需要 JavaScript。<a href="../topics/">浏览研究专题</a></noscript><script src="search.js" defer></script>`);
    fs.copyFileSync('search.js','dist/search/search.js');
    for(const f of ['styles.css','portal.css'])fs.copyFileSync(f,'dist/'+f);
  }
  return {home,connections,filters,reportFilters,guideList,finish};
}
