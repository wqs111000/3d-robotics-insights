'use strict';
for (const bar of document.querySelectorAll('.action-bar')) {
 const url=document.querySelector('meta[name="insights-preview"]')?.content==='true'?location.href:document.querySelector('link[rel=canonical]').href;
 const title=document.querySelector('meta[property="og:title"]').content;
 const share=bar.querySelector('[data-system-share]');
 const copy=bar.querySelector('[data-copy-share]');
 const fallback=bar.querySelector('.action-url');
 const status=bar.querySelector('[role=status]');
 let timer;
 const clear=()=>{clearTimeout(timer);status.textContent='';fallback.hidden=true;};
 const show=(message,hold=false)=>{
  clear();status.textContent=message;
  if(!hold)timer=setTimeout(clear,2600);
 };
 fallback.value=url;
 copy.addEventListener('click',async()=>{
  try {
   await navigator.clipboard.writeText(url);
   show('已复制链接');
  } catch {
   show('选中链接后即可复制',true);
   fallback.hidden=false;fallback.focus();fallback.select();
  }
 });
 share.addEventListener('click',async()=>{
  clear();
  if(typeof navigator.share!=='function'){
   show('此浏览器不支持直接分享，可复制链接');return;
  }
  try {await navigator.share({title,url});}
  catch(error){if(error.name!=='AbortError')show('无法打开分享，可复制链接');}
 });
 bar.addEventListener('keydown',event=>{
  if(event.key==='Escape' && status.textContent){
   if(!fallback.hidden)copy.focus();clear();
  }
 });
 document.addEventListener('pointerdown',event=>{if(!bar.contains(event.target))clear();});
}
