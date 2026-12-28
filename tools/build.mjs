import {portal} from './portal.mjs';
import {header} from './header.mjs';
import { checkResourceBudget } from './check-resource-budget.mjs';
import { shareHead, actionBar, homeTitle, homeDescription, publicBase } from './share.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { buildReports } from './reports.mjs';
import { buildObservations } from './observations.mjs';
const read=p=>fs.readFileSync(p,'utf8');
const d=JSON.parse(read('content/articles.json'));
const editorial=JSON.parse(read('content/observations/editorial-review.json'));
const ids=new Set(d.items.map(i=>i.id));
for(const [id,card] of Object.entries(editorial.cards)){if(!ids.has(id)||typeof card.summary!=='string'||card.summary.length<70||card.summary.length>180)throw Error('Invalid editorial card: '+id);}
for(const id of Object.keys(editorial.legacy)){if(!ids.has(id))throw Error('Invalid historical review: '+id);}
for (const i of d.items) {
 if(i.publish_approved!==true) throw Error('Content requires publish_approved: true');
 if(!i.sources?.length || i.sources.some(s=>{try{return new URL(s.url).protocol!=='https:'}catch{return true}})) throw Error('Valid HTTPS source required');
}
for(const issue of d.issues){if(issue.snapshots?.some(i=>i.publish_approved!==true))throw Error('Archive snapshot requires publication approval');}
const research=portal(d);
const json=JSON.stringify({...d,filters:research.filters,editorial_cards:editorial.cards}).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const html=read('template.html')
 .replace('<!--__HEAD_NAV__-->',()=>header())
 .replace('<!--__PORTAL__-->',()=>research.home)
 .replace('<!--__SHARE_HEAD__-->',()=>shareHead({base:d.site.public_url||publicBase,title:homeTitle,description:homeDescription}))
 .replace('<!--__SHARE_PANEL__-->',()=>actionBar())
 .replace('/*__CSS__*/',()=>read('styles.css')).replace('/*__DATA__*/',()=>json).replace('/*__JS__*/',()=>read('app.js'));
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);fs.writeFileSync('dist/.nojekyll','');fs.cpSync('share','dist/share',{recursive:true});console.log(`Built ${d.items.length} publication-approved entries`);
buildReports({siteData:d,connections:research.connections,reportFilters:research.reportFilters,guideList:research.guideList});
buildObservations({data:d});
const cardTest=spawnSync(process.execPath,['tools/test-home-cards.mjs'],{stdio:'inherit'});
if(cardTest.error||cardTest.status!==0)throw new Error('Home card regression failed');
for (const script of ['tools/test-figures.py','tools/illustrate.py','tools/expand-observations.py','tools/source-titles.py','tools/article_navigation.py','tools/presentation_checks.py','tools/test-observations.py','tools/verify-share.py','tools/build-ink.py','tools/test-portal.py']) {
 if(script==='tools/article_navigation.py') research.finish();
 const result=spawnSync('python3',[script],{stdio:'inherit'});
 if(result.error || result.status!==0) throw new Error(`Site build stage failed: ${script}`);
}
fs.writeFileSync('dist/build-info.json',JSON.stringify({commit:process.env.GITHUB_SHA||null,built_at:new Date().toISOString()},null,2)+'\n');

checkResourceBudget('dist',{write:true});
