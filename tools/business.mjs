import fs from 'node:fs';
import path from 'node:path';
import { renderMarkdown, escapeHTML as e } from './reports.mjs';
import { shareHead, actionBar, publicBase } from './share.mjs';

const previewHead = '<meta name="insights-preview" content="true"><meta name="robots" content="noindex,nofollow">';
const previewNote = '<p class="preview-note" role="note">分支预览 · 此页面为测试构建</p>';

function httpsURL(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) throw Error('Business source requires HTTPS without credentials');
  return url.href;
}
function date(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) throw Error(`Invalid business date: ${field}`);
}
function nonempty(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw Error(`Missing business ${field}`);
}

export function validateBusinessIndex(index) {
  if (index.schema_version !== 1 || !Array.isArray(index.issues)) throw Error('Invalid business index schema');
  nonempty(index.title, 'title'); nonempty(index.description, 'description');
  const ids = new Set(), slugs = new Set(), numbers = new Set();
  for (const issue of index.issues) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(issue.slug) || slugs.has(issue.slug)) throw Error('Invalid/duplicate business slug');
    if (issue.id !== `business-${issue.slug}` || ids.has(issue.id)) throw Error('Invalid/duplicate business ID');
    if (!Number.isInteger(issue.number) || issue.number < 1 || numbers.has(issue.number)) throw Error('Invalid/duplicate business number');
    if (issue.content_file !== `issues/${issue.slug}.md`) throw Error('Invalid business content path');
    for (const field of ['title', 'summary']) nonempty(issue[field], field);
    for (const field of ['date', 'period_start', 'period_end', 'research_as_of']) date(issue[field], field);
    if (issue.date !== issue.slug || issue.period_start > issue.period_end || issue.period_end > issue.date || issue.research_as_of < issue.date) throw Error('Invalid business observation period');
    for (const flag of ['publish_approved', 'preview_approved', 'owner_reviewed', 'independently_tested']) if (typeof issue[flag] !== 'boolean') throw Error(`Missing business evidence flag: ${flag}`);
    if (!Array.isArray(issue.topics) || !issue.topics.length) throw Error('Business topics required');
    issue.topics.forEach(topic => nonempty(topic, 'topic'));
    if (!Array.isArray(issue.sources) || !issue.sources.length) throw Error('Business sources required');
    for (const source of issue.sources) {
      httpsURL(source.url);
      for (const field of ['label', 'publisher', 'evidence_type']) nonempty(source[field], `source ${field}`);
      for (const field of ['published_at', 'checked_on']) date(source[field], `source ${field}`);
      if (source.published_at > source.checked_on || source.checked_on > issue.research_as_of) throw Error('Invalid business source dates');
    }
    if (!Array.isArray(issue.highlights)) throw Error('Business highlights required');
    for (const item of issue.highlights) for (const field of ['company', 'signal', 'stage', 'evidence']) nonempty(item[field], `highlight ${field}`);
    ids.add(issue.id); slugs.add(issue.slug); numbers.add(issue.number);
  }
}

function frame({ title, description, canonical, base, root, body, article = false, preview = false }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f6f5f0"><title>${e(title)} · 3D &amp; Robotics Insights</title><meta name="description" content="${e(description)}">${preview ? previewHead : ''}${shareHead({ base, title, description, canonical, article, root })}<link rel="stylesheet" href="${root}reports/katex/katex.min.css"><link rel="stylesheet" href="${root}reports/reports.css"><link rel="stylesheet" href="${root}business/business.css"></head><body id="top" class="business-page"><a class="skip-link" href="#main">跳到正文</a><header class="site-header"><div class="header-inner"><a class="brand" href="${root}" aria-label="3D &amp; Robotics Insights 首页"><img src="${root}share/icon.svg" width="36" height="36" alt=""><span><strong>3D &amp; Robotics</strong><small>Insights</small></span></a><nav class="site-nav" aria-label="主导航"><a href="${root}#articles">技术观察</a><a href="${root}reports/">深度报告</a><a href="${root}business/" aria-current="page">商业周报</a></nav></div><div class="progress" aria-hidden="true"><span id="reading-progress"></span></div></header>${body}<footer class="business-footer"><p>3D &amp; Robotics Insights · 从原始资料出发，观察机器人产业的真实进展。</p><a href="https://github.com/wqs111000/3d-robotics-insights">GitHub 源码与搭建说明 ↗</a></footer><script src="${root}reports/reports.js" defer></script><script src="${root}business/business.js" defer></script></body></html>`;
}
const number = issue => String(issue.number).padStart(2, '0');
const searchable = issue => [issue.title, issue.summary, ...issue.topics, ...issue.highlights.flatMap(h => [h.company, h.signal, h.stage, h.evidence]), ...issue.sources.flatMap(s => [s.label, s.publisher])].join(' ');
const tags = issue => issue.topics.map(t => `<span>${e(t)}</span>`).join('');

export function buildBusiness({ rootDir = '.', outDir = 'dist', siteData = null, preview = false } = {}) {
  const read = p => fs.readFileSync(path.join(rootDir, p), 'utf8');
  const index = JSON.parse(read('content/business/index.json'));
  validateBusinessIndex(index);
  const base = httpsURL((siteData?.site?.public_url || publicBase).replace(/\/?$/, '/'));
  const issues = index.issues.filter(i => i.publish_approved === true || (preview && i.preview_approved === true)).sort((a, b) => b.date.localeCompare(a.date));
  const renderedIssues = issues.map(issue => {
    const md = read(`content/business/${issue.content_file}`);
    const rendered = renderMarkdown(md);
    return { issue, md, rendered };
  });
  const output = path.join(rootDir, outDir);
  fs.rmSync(path.join(output, 'business'), { recursive: true, force: true });
  const write = (p, content) => { const file = path.join(output, p); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); };
  write('business/business.css', fs.readFileSync(new URL('../business.css', import.meta.url), 'utf8'));
  write('business/business.js', fs.readFileSync(new URL('../business.js', import.meta.url), 'utf8'));

  for (const { issue, md, rendered } of renderedIssues) {
    const toc = `<nav class="toc-links" aria-label="周报目录">${rendered.headings.map(h => `<a href="#${h.id}">${e(h.title)}</a>`).join('')}</nav>`;
    const position = issues.findIndex(i => i.id === issue.id), older = issues[position + 1], newer = issues[position - 1];
    const body = `<main id="main" class="report-shell business-article-shell"><aside class="toc-desktop"><a class="column-back" href="../">← 全部商业周报</a><p class="toc-title">本期内容</p>${toc}</aside><article class="report-article">${preview ? previewNote : ''}<header class="business-article-header"><p class="eyebrow">具身机器人商业周报 · 第 ${number(issue)} 期</p><h1>${e(issue.title)}</h1><p class="subtitle">${e(issue.summary)}</p><div class="report-meta-row"><div class="metadata"><span><time datetime="${issue.date}">${issue.date}</time></span><span>观察期 ${issue.period_start} — ${issue.period_end}</span><span>资料核查 ${issue.research_as_of}</span></div>${actionBar({ markdown: 'issue.md' })}</div><div class="business-tags">${tags(issue)}</div></header><details class="toc-mobile"><summary>本期目录 · ${rendered.headings.length} 个章节</summary>${toc}</details><div class="article-body">${rendered.html}</div><footer class="report-footer"><div class="issue-pagination">${older ? `<a href="../${older.slug}/">← 上一期 · 第 ${number(older)} 期</a>` : '<a href="../">← 全部商业周报</a>'}${newer ? `<a href="../${newer.slug}/">下一期 · 第 ${number(newer)} 期 →</a>` : ''}</div><a class="back-top" href="#top">回到顶部 ↑</a></footer></article></main>`;
    write(`business/${issue.slug}/index.html`, frame({ title: issue.title, description: issue.summary, canonical: `${base}business/${issue.slug}/`, base, root: '../../', body, article: true, preview }));
    write(`business/${issue.slug}/issue.md`, `# 具身机器人商业周报 · 第 ${number(issue)} 期\n\n# ${issue.title}\n\n${issue.summary}\n\n日期：${issue.date}｜观察期：${issue.period_start}—${issue.period_end}｜资料核查：${issue.research_as_of}\n\n${preview ? '> 分支预览，此文件来自测试构建。\n\n' : ''}${md}`);
  }

  const latest = issues[0];
  const featured = latest ? `<section class="business-featured" aria-labelledby="latest-title"><div class="featured-main"><p class="eyebrow">${preview && !latest.publish_approved ? '本期预览' : '最新一期'} <span>· 第 ${number(latest)} 期</span></p><h2 id="latest-title"><a href="${latest.slug}/">${e(latest.title)}</a></h2><p class="featured-summary">${e(latest.summary)}</p><div class="business-tags">${tags(latest)}</div><div class="featured-bottom"><span><time datetime="${latest.date}">${latest.date}</time> · 观察期 ${latest.period_start} — ${latest.period_end}</span><a class="business-read" href="${latest.slug}/">阅读本期 <span aria-hidden="true">↗</span></a></div></div><aside class="business-signals" aria-label="本期关注"><p class="signals-label">本期关注</p>${latest.highlights.slice(0, 3).map((item, n) => `<div class="business-signal"><span class="signal-number">0${n + 1}</span><div><h3>${e(item.company)}</h3><p>${e(item.signal)}</p><small>${e(item.stage)} · ${e(item.evidence)}</small></div></div>`).join('')}</aside></section>` : '<section class="business-empty"><h2>首期内容准备中</h2><p>这里将持续归档具身机器人商业周报。</p></section>';
  const cards = issues.map(issue => `<article class="business-card" data-business-issue data-search="${e(searchable(issue))}" data-topics="${e(JSON.stringify(issue.topics))}"><div class="business-card-number"><span>ISSUE</span><strong>${number(issue)}</strong></div><div class="business-card-content"><div class="metadata"><time datetime="${issue.date}">${issue.date}</time><span>观察期 ${issue.period_start} — ${issue.period_end}</span></div><h3><a href="${issue.slug}/">${e(issue.title)}</a></h3><p>${e(issue.summary)}</p><div class="business-tags">${tags(issue)}</div></div><a class="card-arrow" href="${issue.slug}/" aria-label="阅读第 ${issue.number} 期：${e(issue.title)}">↗</a></article>`).join('');
  const topicOptions = [...new Set(issues.flatMap(i => i.topics))].sort().map(topic => `<option value="${e(topic)}">${e(topic)}</option>`).join('');
  const listing = `<main id="main" class="business-listing">${preview ? previewNote : ''}<header class="business-heading"><div><p class="eyebrow">BUSINESS &amp; DEPLOYMENT</p><h1>${e(index.title)}</h1><p class="subtitle">${e(index.description)}</p></div>${actionBar()}</header><div class="business-lenses"><span>客户需求</span><span>交付与运营</span><span>技术与商业判断</span></div>${featured}<section class="business-archive" id="archive" aria-labelledby="archive-title"><div class="business-archive-heading"><h2 id="archive-title">往期周报</h2><p>${issues.length ? `本站从第 ${Math.min(...issues.map(i => i.number))} 期开始收录，按原周报期号归档。` : '独立期号，持续记录。'}</p></div><div class="business-filters"><label class="business-search"><span aria-hidden="true">⌕</span><input id="business-search" type="search" placeholder="搜索企业、场景或技术" aria-label="搜索商业周报"></label><label class="topic-filter"><span class="sr-only">筛选周报主题</span><select id="business-topic" aria-label="筛选周报主题"><option value="">全部主题</option>${topicOptions}</select></label><span id="business-count" role="status" aria-live="polite">${issues.length} 期</span></div><div id="business-issues">${cards}</div><p id="business-no-result" class="no-result"${issues.length ? ' hidden' : ''}>${issues.length ? '没有找到相关周报，试试其他关键词或主题。' : '暂无已发布周报。'}</p></section><aside class="business-editorial"><h2>如何看一条商业进展</h2><div><p><strong>先看真实需求</strong><br>谁在使用、为什么采购，解决了什么具体问题。</p><p><strong>再看落地阶段</strong><br>订单、交付、验收和持续运营，分别记录。</p><p><strong>最后看证据边界</strong><br>企业自述、客户确认与公开披露，分别判断。</p></div></aside></main>`;
  write('business/index.html', frame({ title: index.title, description: index.description, canonical: `${base}business/`, base, root: '../', body: listing, preview }));
  write('business/index.json', JSON.stringify({ schema_version: index.schema_version, title: index.title, description: index.description, preview, issues }, null, 2) + '\n');

  const home = path.join(output, 'index.html');
  if (fs.existsSync(home)) {
    let html = fs.readFileSync(home, 'utf8').replace(/<aside\b[^>]*data-business-feature[\s\S]*?<\/aside>/g, '');
    if (!html.includes('data-business-nav')) {
      const hook = '<a class="header-link" href="#archive">往期</a>';
      if (!html.includes(hook)) throw Error('Homepage business navigation hook changed');
      html = html.replace(hook, `<a class="header-link" data-business-nav href="business/">商业周报</a>${hook}`);
    }
    html = html.replace(previewHead, '');
    if (preview) html = html.replace('</head>', `${previewHead}</head>`);
    if (latest) {
      const marker = '<section class="wrap archive-section"';
      if (!html.includes(marker)) throw Error('Homepage business feature hook changed');
      html = html.replace(marker, `<aside class="wrap business-home-feature" data-business-feature><div><p>商业周报 · 第 ${number(latest)} 期${preview && !latest.publish_approved ? ' · 分支预览' : ''}</p><a href="business/${latest.slug}/">${e(latest.title)} →</a><p>${e(latest.summary)}</p></div><a class="business-home-all" href="business/">全部周报 ↗</a></aside>${marker}`);
    }
    fs.writeFileSync(home, html);
  }
  console.log(`Built ${issues.length} business issue(s) (${preview ? 'branch preview' : 'publication-approved only'})`);
  return { issueCount: issues.length, preview };
}
