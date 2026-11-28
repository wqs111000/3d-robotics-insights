const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const homeTitle='三维与机器人技术观察';
export const homeDescription='读懂三维视觉、机器人导航与具身智能：每周技术观察、原始研究链接与可落地的工程分析。';
const siteName='3D & Robotics Insights';
export const publicBase='https://wqs111000.github.io/3d-robotics-insights/';
export function shareHead({base=publicBase,canonical=base,title,description,article=false,root=''}) {
 const square=new URL('share/icon-512.png',base).href, wide=new URL('share/cover-1200.png',base).href;
 const meta=(attr,key,val)=>'<meta '+attr+'="'+key+'" content="'+esc(val)+'">';
 const og=(key,val)=>meta('property','og:'+key,val), tw=(key,val)=>meta('name','twitter:'+key,val);
 const coverAlt='三维与机器人技术观察：3D & Robotics Insights';
 return [
  '<link rel="canonical" href="'+esc(canonical)+'">',
  '<link rel="icon" type="image/svg+xml" href="'+root+'share/icon.svg">',
  '<link rel="apple-touch-icon" sizes="180x180" href="'+root+'share/apple-touch-icon.png">',
  '<link rel="image_src" href="'+esc(square)+'">',
  og('title',title),og('description',description),og('type',article?'article':'website'),og('url',canonical),og('site_name',siteName),og('locale','zh_CN'),
  ...[[square,512,512,'深绿底的薄荷绿立方体标志'],[wide,1200,630,coverAlt]].flatMap(([url,w,h,alt])=>[og('image',url),og('image:type','image/png'),og('image:width',w),og('image:height',h),og('image:alt',alt)]),
  tw('card','summary_large_image'),tw('title',title),tw('description',description),tw('image',wide),tw('image:alt',coverAlt),
  '<link rel="stylesheet" href="'+root+'share/share.css">',
  '<script defer src="'+root+'share/share.js"></script>',
 ].join('\n');
}
export function sharePanel({cover=false}={}) {
 return '<details class="share-panel"><summary>分享</summary><div class="share-content"><div class="share-actions"><button type="button" data-system-share hidden>系统分享</button><button type="button" data-copy-share>复制链接</button>'+(cover?'<a href="share/cover-1200.png" download="3D-Robotics-Insights.png">下载分享封面</a>':'')+'</div><input class="share-url" aria-label="可手动复制的分享链接" readonly hidden><p class="share-status" role="status"></p><p class="share-hint">在微信里，也可以从右上角菜单转发。</p></div></details>';
}
