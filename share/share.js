'use strict';
for (const panel of document.querySelectorAll('.share-panel')) {
 const url=document.querySelector('link[rel=canonical]').href;
 const title=document.querySelector('meta[property="og:title"]').content;
 const share=panel.querySelector('[data-system-share]');
 const copy=panel.querySelector('[data-copy-share]');
 const fallback=panel.querySelector('.share-url');
 const status=panel.querySelector('.share-status');
 fallback.value=url;
 copy.addEventListener('click',async()=>{
  try {
   await navigator.clipboard.writeText(url);
   fallback.hidden=true;
   status.textContent='已复制链接。';
  } catch {
   fallback.hidden=false;
   fallback.focus();
   fallback.select();
   status.textContent='请长按或选中链接手动复制。';
  }
 });
 if(typeof navigator.share==='function'){
  share.hidden=false;
  share.addEventListener('click',async()=>{
   try {await navigator.share({title,url});}
   catch(error){if(error.name!=='AbortError'){status.textContent='系统分享不可用，请复制链接。';copy.focus();}}
  });
 }
}
