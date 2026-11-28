import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const root=path.resolve(process.argv[2]||'dist');
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const figures=json('content/reports/figures.json').reports;
const chrome=process.env.REPORT_CHROME||'google-chrome';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'report-pdf-'));
try {
 for(const report of json(path.join(root,'reports','index.json')).reports){
  if(!/^[a-z0-9-]+$/.test(report.slug))throw Error('Bad report slug');
  const dir=path.join(root,'reports',report.slug);
  const html=path.join(dir,'.pdf-source.html'), pdf=path.join(dir,'report.pdf');
  let document=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  const own=new Set((figures[report.slug]||[]).filter(f=>f.local_file).map(f=>f.id));
  // Include original diagrams. For third-party material retain captions and credited links
  // without bundling the image bytes into a separately downloadable publication.
  document=document.replace(/<figure class="research-figure"[^>]*data-report-figure="([^"]+)"[^>]*>[\s\S]*?<\/figure>/g,
   (figure,id)=>own.has(id)?figure:figure.replace(/<a class="figure-image"[\s\S]*?<\/a>/,''));
  document=document.replaceAll('loading="lazy"','loading="eager"')
   .replaceAll('decoding="async"','decoding="sync"')
   .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  fs.writeFileSync(html,document);
  try{
   fs.rmSync(pdf,{force:true});
   const args=['--headless','--disable-gpu','--disable-background-networking','--no-first-run','--no-pdf-header-footer',
      '--user-data-dir='+profile,'--print-to-pdf='+pdf,pathToFileURL(html).href];
   if(process.env.GITHUB_ACTIONS==='true')args.unshift('--no-sandbox');
   const run=spawnSync(chrome,args,{encoding:'utf8',windowsHide:true,timeout:60000});
   if(run.error||run.status!==0||!fs.existsSync(pdf))throw Error('PDF generation failed for '+report.slug+': '+(run.error||run.stderr));
   const data=fs.readFileSync(pdf);
   if(!data.subarray(0,5).equals(Buffer.from('%PDF-'))||data.length<9000)throw Error('Invalid export for '+report.slug);
   console.log('Generated '+report.slug+' ('+data.length+' bytes)');
  }finally{fs.rmSync(html,{force:true});}
 }
}finally{try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:150});}catch{console.warn('Temporary PDF browser profile will be cleaned by the runner.');}}
