import { renderSpatial } from './spatial-viewer.mjs';
// Versioned declarative components for technical reports. Data only, no author-supplied code.
const escape = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fail = message => { throw new Error('Rich report: '+message); };
const obj = (value, keys) => {
 if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(k=>!keys.includes(k)))fail('Unexpected object fields');
 return value;
};
const str = (value,max=160) => {
 if(typeof value!=='string'||!value.trim()||value.length>max)fail('Invalid text field');
 return value.trim();
};
const num = (value,min,max) => {
 if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)fail('Invalid numeric value');
 return value;
};
const list=(value,min,max)=>{
 if(!Array.isArray(value)||value.length<min||value.length>max)fail('Invalid list length');
 return value;
};
const titleNote=(d)=>({title:str(d.title),note:str(d.note,600)});
const colors=['#257f62','#386fa4','#ac7042','#735b96'];
const fmt=n=>Number(n.toPrecision(6)).toString();
const caption=(title,note)=>'<figcaption>'+escape(title)+'</figcaption><p class="rich-note">'+escape(note)+'</p>';
const textTable=(headers,rows)=>'<div class="table-scroll rich-data" role="region" tabindex="0" aria-label="图表原始数据"><table><thead><tr>'+headers.map(t=>'<th scope="col">'+escape(t)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((t,i)=>i===0?'<th scope="row">'+escape(t)+'</th>':'<td>'+escape(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';

export function renderArchitecture(raw){
 const d=obj(raw,['version','title','layers','note']);
 const {title,note}=titleNote(d);
 const layers=list(d.layers,2,8).map(layer=>{
  obj(layer,['label','items','connector']);
  return {label:str(layer.label,100),items:list(layer.items,1,4).map(x=>str(x,200)),connector:layer.connector===undefined?'':str(layer.connector,100)};
 });
 if(layers.at(-1).connector)fail('Last architecture layer cannot have a connector');
 const body=layers.map((l,i)=>'<li><div class="rich-layer"><strong>'+escape(l.label)+'</strong><div class="rich-layer-items">'+l.items.map(x=>'<span>'+escape(x)+'</span>').join('')+'</div></div>'+(i<layers.length-1?'<div class="rich-connector"><span aria-hidden="true">↕</span> '+escape(l.connector||'接口与反馈')+'</div>':'')+'</li>').join('');
 return '<figure class="report-rich rich-architecture" data-rich-component="architecture">'+caption(title,note)+'<ol class="rich-layers">'+body+'</ol></figure>';
}

export function renderChart(raw){
 const d=obj(raw,['version','title','kind','unit','labels','series','note','min','max']);
 const {title,note}=titleNote(d);
 if(!['line','bar'].includes(d.kind))fail('Unsupported chart kind');
 const unit=str(d.unit,40),labels=list(d.labels,2,12).map(x=>str(x,50));
 if(new Set(labels).size!==labels.length)fail('Duplicate chart labels');
 const series=list(d.series,1,4).map(s=>{
  obj(s,['label','values']);
  if(!Array.isArray(s.values)||s.values.length!==labels.length)fail('Series length mismatch');
  return {label:str(s.label,70),values:s.values.map(v=>num(v,-1e12,1e12))};
 });
 if(new Set(series.map(s=>s.label)).size!==series.length)fail('Duplicate series labels');
 const values=series.flatMap(s=>s.values),min=d.min===undefined?Math.min(0,...values):num(d.min,-1e12,1e12),max=d.max===undefined?Math.max(0,...values):num(d.max,-1e12,1e12);
 if(!(max>min)||values.some(v=>v<min||v>max))fail('Chart axis must contain all values');
 if(d.kind==='bar'&&(min!==0||values.some(v=>v<0)))fail('Bar chart requires zero baseline and non-negative values');
 const legend='<div class="rich-legend">'+series.map((s,i)=>'<span><i style="background:'+colors[i]+'"></i>'+escape(s.label)+'</span>').join('')+'</div>';
 let graphic;
 if(d.kind==='bar'){
  graphic='<div class="rich-bars" role="img" aria-label="'+escape(title+'；单位：'+unit)+'">'+labels.map((label,i)=>'<div class="rich-bar-group"><strong>'+escape(label)+'</strong>'+series.map((s,j)=>'<div class="rich-bar-row"><span class="rich-bar-name">'+escape(s.label)+'</span><div class="rich-bar-track"><span style="width:'+fmt(s.values[i]/max*100)+'%;background:'+colors[j]+'"></span></div><b>'+String(s.values[i])+' '+escape(unit)+'</b></div>').join('')+'</div>').join('')+'</div>';
 }else{
  const x=i=>64+i/(labels.length-1)*540,y=v=>226-(v-min)/(max-min)*194;
  let marks='';
  for(let i=0;i<=4;i++){const v=min+(max-min)*i/4,py=y(v);marks+='<line x1="64" y1="'+fmt(py)+'" x2="604" y2="'+fmt(py)+'" class="rich-gridline"/><text x="55" y="'+fmt(py+4)+'" text-anchor="end">'+escape(fmt(v))+'</text>';}
  marks+=labels.map((l,i)=>'<text x="'+fmt(x(i))+'" y="248" text-anchor="middle">'+escape(l.length>10?l.slice(0,9)+'…':l)+'</text>').join('');
  const lines=series.map((s,j)=>'<polyline fill="none" stroke="'+colors[j]+'" stroke-width="2.5" stroke-dasharray="'+['none','7 3','2 3','10 3 2 3'][j]+'" points="'+s.values.map((v,i)=>fmt(x(i))+','+fmt(y(v))).join(' ')+'"/>'+s.values.map((v,i)=>'<circle cx="'+fmt(x(i))+'" cy="'+fmt(y(v))+'" r="3" fill="'+colors[j]+'"/>').join('')).join('');
  graphic='<svg class="rich-plot" viewBox="0 0 640 270" role="img" aria-label="'+escape(title+'；单位：'+unit)+'"><text x="64" y="16">'+escape(unit)+'</text>'+marks+'<path d="M64 32 V226 H604" class="rich-axis"/>'+lines+'</svg>';
 }
 return '<figure class="report-rich rich-chart" data-rich-component="chart">'+caption(title,note)+legend+graphic+'<details class="rich-chart-data" open><summary>图表数据（'+escape(unit)+'）</summary>'+textTable(['类别',...series.map(s=>s.label)],labels.map((l,i)=>[l,...series.map(s=>String(s.values[i]))]))+'</details></figure>';
}

// Fixed, reviewed calculation; authored data never becomes executable code.
export function reliability(p,n){return 100*Math.pow(p/100,n);}
export function reliabilityPlot(p,n){
 const x=k=>46+(k-1)/99*354,y=v=>170-v*1.42;
 return {points:Array.from({length:100},(_,i)=>x(i+1).toFixed(2)+','+y(reliability(p,i+1)).toFixed(2)).join(' '),cx:x(n).toFixed(2),cy:y(reliability(p,n)).toFixed(2)};
}
export function renderDemo(raw){
 const d=obj(raw,['version','title','kind','defaults','note']);
 const {title,note}=titleNote(d);
 if(d.kind!=='reliability')fail('Unknown demo preset');
 const defaults=obj(d.defaults,['probability','steps']),p=num(defaults.probability,70,100),n=num(defaults.steps,1,100);
 if(!Number.isInteger(p)||!Number.isInteger(n))fail('Demo defaults must be integers');
 const r=reliability(p,n).toFixed(2),plot=reliabilityPlot(p,n);
 const ticks=[0,25,50,75,100].map(v=>'<line x1="46" y1="'+(170-v*1.42)+'" x2="400" y2="'+(170-v*1.42)+'" class="rich-gridline"/><text x="39" y="'+(174-v*1.42)+'" text-anchor="end">'+v+'%</text>').join('');
 const chart='<svg class="rich-plot rich-demo-plot" viewBox="0 0 420 201" role="img" aria-label="随任务步骤增加的成功概率曲线">'+ticks+'<path d="M46 28 V170 H400" class="rich-axis"/><text x="46" y="188">1</text><text x="223" y="188" text-anchor="middle">50 步</text><text x="400" y="188" text-anchor="end">100</text><polyline data-curve fill="none" stroke="#257f62" stroke-width="2.5" points="'+plot.points+'"/><circle data-point cx="'+plot.cx+'" cy="'+plot.cy+'" r="4" fill="#ac7042"/></svg>';
 return '<figure class="report-rich rich-demo" data-rich-component="demo" data-demo="reliability" data-default-p="'+p+'" data-default-n="'+n+'">'+caption(title,note)+'<div class="rich-demo-controls" hidden><label>单步成功率 <input type="range" min="70" max="100" step="1" value="'+p+'" data-p aria-label="单步成功率百分比"><span data-p-label>'+p+'%</span></label><label>任务步骤 <input type="range" min="1" max="100" step="1" value="'+n+'" data-n aria-label="任务步骤数"><span data-n-label>'+n+'</span></label><button type="button" data-reset>恢复默认参数</button></div><div class="rich-demo-result"><span>参数：<span data-setting>'+p+'% × '+n+' 步</span></span><strong><output data-result aria-live="polite">'+r+'%</output></strong><span>全部步骤成功的概率</span></div>'+chart+'<p class="rich-note">公式：P = p^N。PDF 与禁用 JavaScript 的阅读器保留默认计算和曲线；网页可调整参数。</p></figure>';
}

export const richKinds=new Set(['insight-architecture','insight-chart','insight-demo','insight-spatial']);
export function renderRichBlock(kind,lines){
 if(!Array.isArray(lines))fail('Expected component lines');
 const source=lines.join('\n');
 if(source.length>24000)fail('Component too large');
 let d;
 try{d=JSON.parse(source);}catch{fail('Component must be valid JSON');}
 if(!d||typeof d!=='object'||Array.isArray(d)||d.version!==1)fail('Unsupported component version');
 if(kind==='insight-architecture')return renderArchitecture(d);
 if(kind==='insight-chart')return renderChart(d);
 if(kind==='insight-demo')return renderDemo(d);
 if(kind==='insight-spatial')return renderSpatial(d);
 fail('Unknown component kind');
}

function wireRichDemos(){
 for(const root of document.querySelectorAll('[data-demo="reliability"]')){
  const q=s=>root.querySelector(s),p=q('[data-p]'),n=q('[data-n]'),controls=q('.rich-demo-controls');
  if(!p||!n||!controls)continue;
  const update=()=>{
   const a=Number(p.value),b=Number(n.value),plot=reliabilityPlot(a,b);
   q('[data-p-label]').textContent=a+'%';q('[data-n-label]').textContent=b;
   q('[data-setting]').textContent=a+'% × '+b+' 步';
   q('[data-result]').textContent=reliability(a,b).toFixed(2)+'%';
   q('[data-curve]').setAttribute('points',plot.points);
   q('[data-point]').setAttribute('cx',plot.cx);q('[data-point]').setAttribute('cy',plot.cy);
  };
  p.addEventListener('input',update);n.addEventListener('input',update);
  q('[data-reset]').addEventListener('click',()=>{p.value=root.dataset.defaultP;n.value=root.dataset.defaultN;update();});
  update();controls.hidden=false;
 }
}
export const richRuntime=reliability.toString()+'\n'+reliabilityPlot.toString()+'\n('+wireRichDemos.toString()+')();\n';

export const richCSS=[
 '.report-rich{margin:28px 0;padding:20px 18px;border:1px solid var(--line);border-radius:9px;background:white;min-width:0;break-inside:avoid}',
 '.report-rich figcaption{font-size:16px;font-weight:650;line-height:1.55;color:var(--ink);margin:0 0 6px}',
 '.article-body .rich-note{font-size:12px;color:#52675b;margin:6px 0 14px;line-height:1.65}',
 '.article-body .rich-layers{list-style:none;padding:0;margin:0}.article-body .rich-layers>li{margin:0}',
 '.rich-layer{border:1px solid #b8cfc2;border-radius:6px;background:#edf2e9;padding:12px;text-align:center}',
 '.rich-layer>strong{display:block;font-size:14px;margin-bottom:7px}.rich-layer-items{display:flex;flex-wrap:wrap;gap:7px;justify-content:center}',
 '.rich-layer-items span{font-size:12px;line-height:1.6;flex:1 1 110px;padding:7px;background:white;border:1px solid #dce4da;border-radius:4px;min-width:0;overflow-wrap:anywhere}',
 '.rich-connector{text-align:center;font-size:11px;color:#52675b;padding:4px 0}.rich-connector span{font-size:18px;color:#257f62;vertical-align:middle}',
 '.rich-legend{display:flex;gap:7px 18px;flex-wrap:wrap;font-size:12px;color:#394e42;margin:12px 0}.rich-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}',
 '.rich-plot{display:block;width:100%;height:auto;max-width:100%;overflow:visible;font-size:11px;fill:#4f6458}.rich-gridline{stroke:#dce4da;stroke-width:1}.rich-axis{stroke:#8aa197;stroke-width:1;fill:none}',
 '.rich-bars{display:grid;gap:13px}.rich-bar-group>strong{font-size:13px}.rich-bar-row{display:grid;grid-template-columns:minmax(60px,120px) 1fr auto;align-items:center;gap:8px;font-size:12px;margin-top:4px}.rich-bar-name{overflow-wrap:anywhere}.rich-bar-track{height:12px;border-radius:3px;background:#edf2e9;overflow:hidden}.rich-bar-track span{display:block;height:100%;border-radius:3px}.rich-bar-row b{font-weight:600;white-space:nowrap}',
 '.rich-chart-data{margin-top:12px;font-size:12px}.rich-chart-data summary{cursor:pointer;color:var(--green)}.article-body .rich-data{margin:8px 0 0}.rich-data table{min-width:260px;font-size:12px}.rich-data th:first-child,.rich-data td:first-child{min-width:0}',
 '.rich-demo-controls:not([hidden]){display:grid;gap:8px;margin:14px 0}.rich-demo-controls label{display:grid;grid-template-columns:88px 1fr 48px;align-items:center;gap:8px;font-size:13px}.rich-demo-controls input{width:100%;min-width:0;accent-color:#257f62}.rich-demo-controls label span{text-align:right;font-variant-numeric:tabular-nums}.rich-demo-controls button{justify-self:end;border:1px solid var(--line);border-radius:5px;background:#edf2e9;color:#257f62;padding:6px 12px;font-size:12px}',
 '.rich-demo-result{display:grid;gap:2px;text-align:center;background:#edf2e9;border-radius:6px;padding:12px;color:#394e42;font-size:12px}.rich-demo-result strong{font-size:32px;line-height:1.2;color:#182c29;font-variant-numeric:tabular-nums}.rich-demo-plot{max-width:520px;margin:14px auto}',
 '@media(max-width:600px){.report-rich{padding:14px 10px}.rich-bar-row{grid-template-columns:minmax(46px,80px) 1fr auto;font-size:11px}.rich-layer-items span{flex-basis:85px}.rich-demo-controls label{grid-template-columns:76px 1fr 40px}.rich-plot{font-size:13px}}',
 '@media print{.report-rich{margin:16px 0;padding:10px;print-color-adjust:exact;-webkit-print-color-adjust:exact}.rich-demo-controls{display:none!important}.rich-chart-data summary{display:none}.rich-chart-data:not([open])>.rich-data{display:block}.rich-data table{min-width:0;font-size:8pt}.rich-plot{max-height:90mm}.rich-note{font-size:8pt}.rich-layer-items span{font-size:9pt}}'
].join('\n');
