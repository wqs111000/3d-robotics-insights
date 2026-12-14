import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const MiB=1024*1024;
export const limits={initialSpatialPerReport:500*1024,component:2*MiB,spatialPerReport:5*MiB,spatialSite:100*MiB,viewer:100*1024,siteWarning:300*MiB,siteHard:500*MiB};
function allFiles(root,dir=root){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
  const p=path.join(dir,e.name);
  if(e.isSymbolicLink())throw Error('Symlink not allowed in deploy directory: '+p);
  if(e.isDirectory())return allFiles(root,p);
  if(!e.isFile())throw Error('Unexpected deploy entry: '+p);
  return [{path:path.relative(root,p).split(path.sep).join('/'),bytes:fs.statSync(p).size,full:p}];
 });
}
export function checkResourceBudget(root,{write=false,thresholds=limits}={}){
 const files=allFiles(root),reportPages=files.filter(f=>/^reports\/[a-z0-9-]+\/index\.html$/.test(f.path));
 const problems=[],warnings=[],reports=[];
 const viewer=files.find(f=>f.path==='reports/spatial-viewer.mjs')?.bytes||0;
 if(viewer>thresholds.viewer)problems.push('Spatial viewer exceeds runtime budget');
 const boot=files.find(f=>f.path==='reports/reports.js');
 const source=boot?fs.readFileSync(boot.full,'utf8'):'';
 // Count the tiny activation loader, not the entire pre-existing report runtime.
 const lazyLoader=source.includes('const url=new URL(\'spatial-viewer.mjs\'')?Buffer.byteLength(source.slice(source.lastIndexOf('(()=>{'))):0;
 let spatialTotal=viewer+lazyLoader;
 for(const f of reportPages){
  const html=fs.readFileSync(f.full,'utf8'),components=[...html.matchAll(/<figure\b[^>]*\bdata-rich-component="spatial"[^>]*>[\s\S]*?<\/figure>/g)];
  if(!components.length)continue;
  const sizes=components.map(m=>Buffer.byteLength(m[0])),sum=sizes.reduce((a,b)=>a+b,0),initial=sum+lazyLoader;
  if(sizes.some(n=>n>thresholds.component))problems.push(f.path+': spatial component too large');
  if(initial>thresholds.initialSpatialPerReport)problems.push(f.path+': initial spatial markup exceeds budget');
  if(sum+viewer>thresholds.spatialPerReport)problems.push(f.path+': total spatial payload exceeds budget');
  reports.push({path:f.path,components:components.length,markupBytes:sum,initialBytes:initial,onDemandViewerBytes:viewer});spatialTotal+=sum;
 }
 // Phase 1 deliberately has no external models, assets or network URLs.
 const external=files.filter(f=>f.path.startsWith('reports/spatial-assets/'));
 if(external.length)problems.push('External spatial assets are not enabled in this release');
 if(spatialTotal>thresholds.spatialSite)problems.push('Spatial content exceeds site-wide budget');
 if(reports.length&&!viewer)problems.push('Spatial reports require the local viewer');
 const manifestPath='resource-budget.json',previous=files.find(f=>f.path===manifestPath)?.bytes||0;
 const total=files.reduce((a,f)=>a+f.bytes,0)-previous;
 const stats={schemaVersion:1,siteBytes:total,manifestExcluded:true,siteWarningBytes:thresholds.siteWarning,siteHardBytes:thresholds.siteHard,spatialBytes:spatialTotal,viewerBytes:viewer,lazyLoaderBytes:lazyLoader,reports,warnings,problems};
 // Account for the manifest itself before deployment, including its final size.
 if(total>thresholds.siteWarning)warnings.push('Site exceeds soft size warning');
 if(total>thresholds.siteHard)problems.push('Site exceeds hard deployment size');
 if(write){
  let body=JSON.stringify(stats,null,2)+'\n';
  if(total+Buffer.byteLength(body)>thresholds.siteWarning&&!warnings.includes('Site exceeds soft size warning'))warnings.push('Site exceeds soft size warning');
  if(total+Buffer.byteLength(body)>thresholds.siteHard&&!problems.includes('Site exceeds hard deployment size'))problems.push('Site exceeds hard deployment size');
  body=JSON.stringify(stats,null,2)+'\n';fs.writeFileSync(path.join(root,manifestPath),body);
 }
 for(const message of warnings)console.warn('WARNING: '+message);
 if(problems.length)throw Error(problems.join('; '));
 return stats;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const s=checkResourceBudget(process.argv[2]||'dist',{write:true});
 console.log('Resource budget: '+(s.siteBytes/MiB).toFixed(2)+' MiB site (excluding manifest); '+(s.spatialBytes/1024).toFixed(1)+' KiB spatial content; '+(s.viewerBytes/1024).toFixed(1)+' KiB shared on-demand viewer.');
}
