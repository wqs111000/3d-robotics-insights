import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {buildReports} from './reports.mjs';

const chrome=process.env.REPORT_CHROME||'google-chrome';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rich-report-browser-'));
try{
 fs.mkdirSync(path.join(dir,'content'),{recursive:true});
 fs.cpSync('content/reports',path.join(dir,'content/reports'),{recursive:true});
 buildReports({rootDir:dir});
 const folder=path.join(dir,'dist/reports/agentic-problem-solving');
 const source=fs.readFileSync(path.join(folder,'index.html'),'utf8');
 const script=String.raw`<script>
 addEventListener('load',()=>{
  try{
   const components=[...document.querySelectorAll('[data-rich-component]')];
   if(components.length!==4)throw Error('Expected four components');
   const d=document.querySelector('[data-demo="reliability"]');
   const q=s=>d.querySelector(s);
   if(q('.rich-demo-controls').hidden)throw Error('Controls are not active');
   if(q('[data-result]').textContent!=='35.85%')throw Error('Incorrect initial value');
   const old=q('[data-curve]').getAttribute('points');
   q('[data-p]').value='100';q('[data-p]').dispatchEvent(new Event('input',{bubbles:true}));
   if(q('[data-result]').textContent!=='100.00%'||q('[data-curve]').getAttribute('points')===old)throw Error('Plot did not update');
   q('[data-n]').value='50';q('[data-n]').dispatchEvent(new Event('input',{bubbles:true}));
   if(q('[data-setting]').textContent!=='100% × 50 步')throw Error('Step change not reflected');
   q('[data-reset]').click();
   if(q('[data-result]').textContent!=='35.85%'||q('[data-n]').value!=='20')throw Error('Reset failed');
   for(const c of components)if(c.scrollWidth>c.clientWidth+3)throw Error('Component overflow: '+c.dataset.richComponent);
   document.body.dataset.browserTest='pass';
   document.body.dataset.viewport=String(innerWidth);
  }catch(e){document.body.dataset.browserTest='fail';document.body.dataset.browserError=e.message;}
 });
 </script>`;
 assert.match(source,/<\/body>/);
 const file=path.join(folder,'browser-test.html');
 fs.writeFileSync(file,source.replace('</body>',script+'</body>'));
 for(const width of [1280,390]){
  const args=['--headless','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--dump-dom','--window-size='+width+',900','--virtual-time-budget=3000','--user-data-dir='+path.join(dir,'profile-'+width),pathToFileURL(file).href];
  if(process.env.GITHUB_ACTIONS==='true'||process.getuid?.()===0)args.unshift('--no-sandbox');
  const result=spawnSync(chrome,args,{encoding:'utf8',timeout:60000,maxBuffer:20*1024*1024});
  assert.ifError(result.error);assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/data-browser-test="pass"/,result.stdout.match(/data-browser-error="[^"]+"/)?.[0]||'browser assertions failed');
  const viewport=Number(result.stdout.match(/data-viewport="(\d+)"/)?.[1]);
  assert.ok(width===390?viewport<=600:viewport>=800,'Unexpected viewport: '+viewport);
  console.log('PASS real browser viewport '+viewport+' px: layout, inputs, curve, reset');
 }
}finally{
 fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:150});
}
