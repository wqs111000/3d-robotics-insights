'use strict';
(() => {
 const data = JSON.parse(document.querySelector('#radar-data').textContent);
 const $ = selector => document.querySelector(selector);
 const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const choices = [...data.topics,...(data.filters||[])];
 const topics = Object.fromEntries(choices.map(t => [t.id, t]));
 const matches = (item,id) => item.topic===id || topics[id]?.items?.includes(item.id);
 const issues = [...data.issues].sort((a,b) => b.date.localeCompare(a.date));
 const published = new Set(data.items.filter(i => i.publish_approved === true).map(i => i.id));
 const articleURL = id => 'observations/' + encodeURIComponent(id) + '/';
 function legacyRedirect() {
  if (!location.hash.startsWith('#item/')) return false;
  try {
   const id = decodeURIComponent(location.hash.slice(6));
   if (published.has(id)) { location.replace(articleURL(id)); return true; }
  } catch (_) {}
  return false;
 }
 if (legacyRedirect()) return;

 const params = new URLSearchParams(location.search);
 const requestedTopic = params.get('topic') === 'real2sim2real' ? 'simulation' : params.get('topic');
 const topic = Object.hasOwn(topics,requestedTopic) ? requestedTopic : 'all';
 const requested = params.get('issue') || (topic !== 'all' ? 'all' : null);
 const state = {
  issue: requested === 'all' ? null : issues.some(i => i.id === requested) ? requested : issues[0]?.id ?? null,
  topic, query: params.get('q') || ''
 };
 const issueData = () => issues.find(i => i.id === state.issue);
 const selected = () => (issueData()?.snapshots || data.items).filter(i => i.publish_approved === true);
 function remember() {
  const url = new URL(location.href);
  url.searchParams.set('issue', state.issue || 'all');
  if (state.topic === 'all') url.searchParams.delete('topic'); else url.searchParams.set('topic', state.topic);
  if (state.query) url.searchParams.set('q', state.query); else url.searchParams.delete('q');
  url.hash = 'articles';
  history.replaceState(null, '', url);
 }
 function renderTopics() {
  const available = choices.filter(t => t.id===state.topic || selected().some(i => matches(i,t.id)));
  $('#topics').innerHTML = [{id:'all',label:'全部'}, ...available].map(t => `<button class="topic ${t.id === state.topic ? 'active' : ''}" data-topic="${esc(t.id)}" aria-pressed="${t.id === state.topic}">${esc(t.label)}</button>`).join('');
 }
 function cardKind(item) {
  const kinds={baseline:'技术基线',new_paper:'论文解析',previous_period_addendum:'论文补录',code_update:'代码更新',new_release:'版本发布',update:'技术进展',new_project:'开源项目'};
  return Object.hasOwn(kinds,item.change_kind)?kinds[item.change_kind]:'技术观察';
 }
 function cardSummary(i) { return data.editorial_cards?.[i.id]?.summary || i.summary; }
 function renderCard(i) {
  const tags=(Array.isArray(i.tags)?i.tags:[]).filter(t=>typeof t==='string'&&t.trim()).slice(0,4);
  const tagMarkup=tags.length?`<div class="card-tags" aria-label="技术关键词">${tags.map(t=>`<span class="card-tag">${esc(t)}</span>`).join('')}</div>`:'';
  return `<article class="card card-v2" data-card-id="${esc(i.id)}"><div class="card-top"><span class="card-category">${esc(topics[i.topic]?.label || '技术观察')}</span><span class="card-date">${esc((i.event_date || '日期未注明').replaceAll('-','.'))}</span></div><p class="project">${esc(i.name)}</p><h3><a class="card-title" style="display:block;text-decoration:none" href="${articleURL(i.id)}">${esc(i.title)}</a></h3><p class="card-summary">${esc(cardSummary(i))}</p>${tagMarkup}<div class="card-footer"><span class="card-kind">${esc(cardKind(i))}</span><a class="card-read" href="${articleURL(i.id)}" aria-label="阅读 ${esc(i.name)} 技术详情">阅读技术详情 <span aria-hidden="true">→</span></a></div></article>`;
 }
 function renderCards() {
  const query = state.query.trim().toLowerCase();
  const items = selected().filter(i => (state.topic === 'all' || matches(i,state.topic)) && (!query || [i.name,i.title,i.summary,cardSummary(i),i.judgment,...(i.tags || [])].join(' ').toLowerCase().includes(query))).sort((a,b) => (b.event_date || '').localeCompare(a.event_date || '') || (a.order || 0) - (b.order || 0));
  const issue = issueData();
  $('#issue-heading').textContent = issue ? `第 ${issue.number || issue.id.split('-').pop()} 期 · ${issue.date.replaceAll('-','.')}` : '全部内容';
  $('#result-count').textContent = `${items.length} 篇`;
  $('#cards').innerHTML = items.map(renderCard).join('');
  $('#empty').hidden = items.length > 0;
  $('#show-all').hidden = state.issue === null;
 }
 function renderArchive() {
  $('#archives').innerHTML = issues.map(i => `<a class="archive-item" href="?issue=${encodeURIComponent(i.id)}#articles" data-issue="${esc(i.id)}"><span class="archive-number">${esc(i.number || '—')}</span><span class="archive-info"><strong>${esc(i.title.replace(/^\d+\s*·\s*/,''))}</strong><small>${esc(i.date.replaceAll('-','.'))} · ${(i.item_ids || []).length} 篇</small></span><span class="archive-arrow">↗</span></a>`).join('');
 }
 document.addEventListener('click', e => {
  const el = e.target.closest('[data-topic]');
  if (!el) return;
  if (el.dataset.topic) state.topic = el.dataset.topic;
  renderTopics(); renderCards(); remember();
 });
 $('#search').value = state.query;
 $('#search').addEventListener('input', e => { state.query = e.target.value; renderCards(); remember(); });
 $('#show-all').addEventListener('click', () => { state.issue = null; renderTopics(); renderCards(); remember(); });
 // Keep shared issue URLs and the original in-page archive links functional.
 function showView() {
  if (legacyRedirect()) return;
  const archive = location.hash === '#archive';
  const listing = !archive && (location.hash === '#articles' || ['issue','topic','q'].some(k=>params.has(k)));
  $('#latest').hidden = listing || archive;
  $('#articles').hidden = !listing;
  $('#archive').hidden = !archive;
  for(const name of ['home','observations']) {
   const node=$('[data-nav="'+name+'"]');
   if ((name === 'home') === !(listing || archive)) node.setAttribute('aria-current','page');
   else node.removeAttribute('aria-current');
  }
  if (archive) renderArchive();
  if (listing) { renderTopics(); renderCards(); }
 }
 addEventListener('hashchange',showView);
 showView();
})();
