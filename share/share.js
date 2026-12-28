'use strict';
for (const bar of document.querySelectorAll('.action-bar')) {
 const canonical=document.querySelector('link[rel=canonical]').href;
 const currentURL=()=>{
  const u=new URL(canonical);
  for(const [key,value] of new URLSearchParams(location.search)) {
   if(['issue','topic','q','kind'].includes(key))u.searchParams.set(key,value);
  }
  if(document.querySelector('#radar-data, .guide'))u.hash=location.hash;
  return u.href;
 };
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
 fallback.value=currentURL();
 copy.addEventListener('click',async()=>{
  try {
   fallback.value=currentURL();
   await navigator.clipboard.writeText(fallback.value);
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
  try {await navigator.share({title,url:currentURL()});}
  catch(error){if(error.name!=='AbortError')show('无法打开分享，可复制链接');}
 });
 bar.addEventListener('keydown',event=>{
  if(event.key==='Escape' && status.textContent){
   if(!fallback.hidden)copy.focus();clear();
  }
 });
 document.addEventListener('pointerdown',event=>{if(!bar.contains(event.target))clear();});
}
