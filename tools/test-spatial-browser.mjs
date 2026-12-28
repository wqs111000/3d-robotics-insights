import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {buildReports} from './reports.mjs';
const chrome=process.env.REPORT_CHROME||'google-chrome',dir=fs.mkdtempSync(path.join(os.tmpdir(),'spatial-browser-'));
let server;
try{
 fs.mkdirSync(path.join(dir,'content'),{recursive:true});
 fs.cpSync('content/reports',path.join(dir,'content/reports'),{recursive:true});
 buildReports({rootDir:dir});
 const dist=path.join(dir,'dist'),reports=['geometry-foundation-models-slam','interactive-navigation','mobile-manipulation','real-to-sim-scene-construction'];
 const figures=reports.flatMap(slug=>[...fs.readFileSync(path.join(dist,'reports',slug,'index.html'),'utf8').matchAll(/<figure\b[^>]*\bdata-rich-component="spatial"[^>]*>[\s\S]*?<\/figure>/g)].map(m=>m[0]));
 assert.equal(figures.length,5);
 const script=String.raw`<script>
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const until=async f=>{for(let i=0;i<100;i++){if(f())return;await wait(50)}throw Error('Timed out')};
 addEventListener('load',async()=>{
  try{
   const items=[...document.querySelectorAll('[data-spatial-kind]')];
   assert(items.length===5,'count');
   assert(!performance.getEntriesByType('resource').some(r=>r.name.includes('spatial-viewer.mjs')),'eager load');
   for(const item of items){
    const q=s=>item.querySelector(s),kind=item.dataset.spatialKind,button=q('.spatial-launch'),staticView=q('.spatial-static');
    assert(!staticView.hidden&&!button.hidden,'static fallback '+kind);
    // Smooth scrolling may still be in flight under Chrome's virtual clock.
    // The viewer intentionally stops playback for offscreen figures.
    const center=()=>{
     item.scrollIntoView({block:'center',behavior:'instant'});
     const rect=item.getBoundingClientRect();
     assert(rect.bottom>0&&rect.top<innerHeight,'figure outside viewport '+kind);
    };
    center();button.click();
    await until(()=>button.getAttribute('aria-expanded')==='true'||!q('.spatial-error').hidden);
    assert(button.getAttribute('aria-expanded')==='true','open '+kind);
    const before=q('.spatial-view').innerHTML;
    const yaw=q('[data-control="yaw"]');yaw.value='-40';yaw.dispatchEvent(new Event('input',{bubbles:true}));
    assert(q('.spatial-view').innerHTML!==before,'projection '+kind);
    if(kind==='frames'){
     const old=q('.spatial-live .spatial-status').textContent,t=q('[data-control="turn"]');t.value='90';t.dispatchEvent(new Event('input',{bubbles:true}));
     assert(q('.spatial-live .spatial-status').textContent!==old,'coordinate transform');
    }
    if(kind==='arm'){
     const old=q('.spatial-live .spatial-status').textContent,t=q('[data-control="joint1"]');t.value='-20';t.dispatchEvent(new Event('input',{bubbles:true}));
     assert(q('.spatial-live .spatial-status').textContent!==old,'arm motion');
    }
    if(q('[data-control="step"]')){
     const step=q('[data-control="step"]');step.value='0';step.dispatchEvent(new Event('input',{bubbles:true}));
     assert(step.value==='0','seek');
     const play=q('[data-action="play"]');center();await wait(100);
     play.click();await wait(420);assert(Number(step.value)>0,'playback '+kind);
     if(play.textContent==='暂停')play.click();
     q('[data-action="reset"]').click();assert(step.value===step.max,'reset '+kind);
    }
    q('[data-action="top"]').click();assert(q('[data-control="pitch"]').value==='90','top view');
    assert(item.scrollWidth<=item.clientWidth+3,'overflow '+kind);
    button.click();assert(!staticView.hidden&&q('.spatial-live').hidden&&!q('.spatial-live').children.length,'close '+kind);
   }
   assert(performance.getEntriesByType('resource').filter(r=>r.name.includes('spatial-viewer.mjs')).length===1,'shared lazy module');
   document.body.dataset.spatialTest='pass';document.body.dataset.viewport=String(innerWidth);
  }catch(e){document.body.dataset.spatialTest='fail';document.body.dataset.error=e.message}
 });
 </script>`;
 const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/reports/reports.css"><body><main class="article-body" style="max-width:820px;margin:auto;padding:12px">'+figures.join('')+'</main><script src="/reports/reports.js" defer></script>'+script+'</body></html>';
 let moduleRequests=0;
 server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/test'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return}
  const name=url.pathname;
  if(!['/reports/reports.js','/reports/reports.css','/reports/spatial-viewer.mjs'].includes(name)){res.writeHead(404);res.end();return}
  if(name.endsWith('.mjs'))moduleRequests++;
  res.setHeader('Content-Type',name.endsWith('.css')?'text/css':'text/javascript; charset=utf-8');
  res.end(fs.readFileSync(path.join(dist,name.slice(1))));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 for(const width of [1280,390]){
  const before=moduleRequests;
  const args=['--headless','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--dump-dom','--window-size='+width+',900','--virtual-time-budget=18000','--user-data-dir='+path.join(dir,'profile-'+width),'http://127.0.0.1:'+server.address().port+'/test'];
  if(process.env.GITHUB_ACTIONS==='true'||process.getuid?.()===0)args.unshift('--no-sandbox');
  const stdout=await new Promise((resolve,reject)=>{
   const p=spawn(chrome,args,{stdio:['ignore','pipe','pipe']});let out='',err='';
   const timeout=setTimeout(()=>{p.kill('SIGKILL');reject(Error('Browser timeout'))},60000);
   p.stdout.on('data',d=>out+=d);p.stderr.on('data',d=>err+=d);
   p.on('error',e=>{clearTimeout(timeout);reject(e)});p.on('close',code=>{clearTimeout(timeout);if(code===0)resolve(out);else reject(Error(err))});
  });
  assert.match(stdout,/data-spatial-test="pass"/,stdout.match(/data-error="[^"]+"/)?.[0]||'Browser assertions failed');
  assert.equal(moduleRequests-before,1,'module loaded once per page');
  const viewport=Number(stdout.match(/data-viewport="(\d+)"/)?.[1]);assert.ok(width===390?viewport<=600:viewport>=800);
  console.log('PASS spatial browser '+viewport+'px: lazy load, projection, kinematics, seek, playback, reset and close');
 }
}finally{
 if(server)await new Promise(resolve=>server.close(resolve));
 fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:150});
}
