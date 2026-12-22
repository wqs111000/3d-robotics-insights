const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const homeTitle='三维与机器人技术观察';
export const homeDescription='3D 和机器人的个人技术笔记站。每周跟进值得读的论文、开源项目与工程案例，附原始链接与工程分析。';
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
const icons={
 md:'<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 15v-5l3 3 3-3v5m5-5v5m-2-2 2 2 2-2"/>',
 pdf:'<path d="M13 3H6a1.5 1.5 0 0 0-1.5 1.5v15A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5V9zM13 3v6h6.5"/><text x="12" y="16.3" fill="currentColor" stroke="none" text-anchor="middle" font-size="6.1" font-family="system-ui,sans-serif" font-weight="750">PDF</text>',
 share:'<path d="M12 15V3m-4 4 4-4 4 4M7 10H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2"/>',
 link:'<path d="M10 13.5a3.6 3.6 0 0 0 5.1 0l3.7-3.7a3.6 3.6 0 0 0-5.1-5.1l-2.1 2.1m2.4 3.7a3.6 3.6 0 0 0-5.1 0l-3.7 3.7a3.6 3.6 0 0 0 5.1 5.1l2.1-2.1"/>'
};
const svg=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+icons[name]+'</svg>';
const label=text=>' class="action" title="'+text+'" aria-label="'+text+'"';
export function actionBar({report=false,inline=false,markdown=null}={}) {
 if(markdown!==null&&!/^[a-z0-9-]+\.md$/.test(markdown))throw Error('Invalid Markdown download path');
 const downloads=report?'<a'+label('下载 Markdown')+' href="report.md" download>'+svg('md')+'</a><a'+label('下载 PDF')+' href="report.pdf" download>'+svg('pdf')+'</a><span class="action-split" aria-hidden="true"></span>':markdown?'<a'+label('下载 Markdown')+' href="'+markdown+'" download>'+svg('md')+'</a><span class="action-split" aria-hidden="true"></span>':'';
 return '<!--actions:start--><div class="action-bar'+(inline?' action-bar-inline':'')+'" role="group" aria-label="'+(report?'报告工具':markdown?'周报工具':'分享工具')+'">'+downloads
  +'<button'+label('直接分享')+' type="button" data-system-share>'+svg('share')+'</button>'
  +'<button'+label('复制链接')+' type="button" data-copy-share>'+svg('link')+'</button>'
  +'<div class="action-feedback"><p role="status"></p><input class="action-url" aria-label="可手动复制的链接" readonly hidden></div></div><!--actions:end-->';
}
