const icons = {
  slam:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M12 6v3m0 6v3m-6-6h3m6 0h3 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  reconstruction:'M12 2 2 7.5v10L12 23l10-5.5v-10L12 2Zm0 21V13L2 7.5M12 13l10-5.5M7 5l10 5.5V16',
  navigation:'M3 11 21 3l-7 18-3-8-8-2ZM11 13 21 3',
  simulation:'M12 2 2 7l10 5 10-5-10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
  real2sim2real:'M3 10a9 9 0 0 1 15-5l3 3m0-6v6h-6M21 14a9 9 0 0 1-15 5l-3-3m0 6v-6h6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6'
};
export const icon = id => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[id]||icons.reconstruction}"/></svg>`;
export function header(root='',section='home') {
  return `<div class="portal-head">
    <a class="portal-brand" href="${root||'./'}"><img src="${root}share/icon.svg" width="36" height="36" alt="首页"><span>3D &amp; Robotics<small>Insights</small></span></a>
    <nav data-reports-nav aria-label="内容导航">
      <a data-nav="home" href="${root||'./'}"${section==='home'?' aria-current="page"':''}>首页</a>
      <a data-nav="observations" href="${root}?issue=all"${section==='observations'?' aria-current="page"':''}>技术观察</a>
      <a href="${root}reports/"${section==='reports'?' aria-current="page"':''}>深度研究</a>
      <a class="lookup" href="${root}search/" aria-label="全站搜索"${section==='search'?' aria-current="page"':''}>${icon('search')}<span>搜索</span></a></nav></div>`;
}
