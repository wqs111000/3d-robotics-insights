// Original editorial schematics for report 07. No experimental results.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), sharp = require('sharp');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'content/reports/assets');
const C = {paper:'#f6f5f0',white:'#ffffff',ink:'#182c29',green:'#257f62',blue:'#316f9b',orange:'#b87533',muted:'#64756d',line:'#dce4da',pale:'#eaf2ec',lightblue:'#edf3f7',lightorange:'#fbf1e6'};
const esc = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text = (x,y,s,size=24,color=C.ink,weight=400) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}">${esc(s)}</text>`;
const lines = (x,y,ss,size=23,color=C.ink,leading=36) => ss.map((s,i)=>text(x,y+i*leading,s,size,color)).join('');
const box = (x,y,w,h,fill=C.white,stroke=C.line) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const arrow = (d,color=C.green) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" marker-end="url(#a${color.slice(1)})"/>`;
const defs = `<defs>${[C.green,C.blue,C.orange,C.muted].map(c=>`<marker id="a${c.slice(1)}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,1 L7,4 L0,7" fill="none" stroke="${c}" stroke-width="1.5"/></marker>`).join('')}</defs>`;
const figures = [];
function add(id,title,subtitle,height,body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc>${defs}<rect width="900" height="${height}" fill="${C.paper}"/><g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">${text(40,47,'07 / 记忆驱动的 ObjectNav 与 VLN',18,C.green,600)}${text(40,94,title,30,C.ink,700)}${text(40,132,subtitle,22,C.muted)}${body}<path d="M40 ${height-50} H860" stroke="${C.line}"/>${text(40,height-21,'编辑示意 · 非实验结果',18,C.muted)}</g></svg>`;
  figures.push({id,svg});
}

{
 let b='';
 const rows=[
  ['工作上下文与任务状态',['最近观察、指代、子指令进度'],['新任务重新初始化','审计事件仍可保留'],C.blue,C.lightblue],
  ['场景记忆',['对象、地点、原始观察与版本'],['按协议跨任务保留','换场景或失效时重验'],C.green,C.pale],
  ['行为经验',['当时条件、采取的动作、结果'],['检索时检查适用条件','区分成功与失败原因'],C.orange,C.lightorange]
 ];
 rows.forEach((r,i)=>{const y=178+i*174;b+=box(40,y,820,150,r[4])+text(64,y+43,r[0],27,r[3],650)+lines(64,y+91,r[1],22)+lines(560,y+57,r[2],22,C.ink,41);});
 b+=box(40,723,820,105)+text(64,765,'模型参数另列；场景记忆保留不等于测试时训练。',24,C.ink,600)+text(64,803,'报告新目标、tour 边界与场景切换时，各自清除了什么。',22,C.muted);
 add('memory-nav-lifetimes','记忆的内容与生命周期，需要分别声明','这是建议的数据分工，不是一套模型的默认配置。',900,b);
}

{
 let b=box(170,177,560,94,C.lightblue)+text(195,216,'目标类型、实例约束、路线进度',26,C.blue,650)+text(195,250,'检索对象 / 地点 / 原始观察 / 行为记录',22);
 b+=arrow('M450 272 V310',C.blue)+box(170,318,560,108)+text(195,360,'候选返回来源、时间与版本',26,C.ink,650)+text(195,399,'相似度参与排序；当前有效性需要检查',22,C.muted);
 b+=arrow('M450 427 V458 H235 V488')+arrow('M450 458 H665 V488',C.orange);
 b+=box(40,496,390,130,C.pale,C.green)+text(65,539,'有历史候选：主动复核',26,C.green,650)+lines(65,579,['去可观察的位置','核对身份、位置与任务条件'],22,C.ink,31);
 b+=box(470,496,390,130,C.lightorange,C.orange)+text(495,539,'证据不足：探索或换视角',25,C.orange,650)+lines(495,579,['允许在已知空间补充观察','未知边界只是候选来源之一'],22,C.ink,31);
 b+=arrow('M235 627 V657 H450 V694')+arrow('M665 627 V657 H450',C.orange);
 b+=box(40,702,820,136)+text(64,746,'共同检查：可达性、机体、视场与当前障碍',26,C.ink,650)+lines(64,787,['执行后分别记录：导航结果 / 目标确认 / 指令进度','新反证撤回旧依据；视野不足保留未决；失败进入恢复。'],22,C.muted,34);
 b+=text(40,894,'历史可用于识别，但旧位置可以已经失去行动依据。',24,C.green,600);
 add('memory-nav-decision-loop','先检索，再验证，最后决定行动与停止','编辑提出的闭环接口；并非任何论文的现成集成包。',970,b);
}

{
 let b=box(40,177,820,96,C.white)+text(64,219,'同一任务序列、传感器、定位、执行器与预算',26,C.ink,650)+text(64,254,'物体变化时间表也固定；不将未来标注写入记忆。',22,C.muted);
 const cols=[['A · 每目标重置',['仅用本次任务','已获得的场景记录'],C.blue,C.lightblue],['B · 持续保留',['跨任务保存','不检查历史有效性'],C.orange,C.lightorange],['C · 保留与核实',['跨任务保存','按证据复核或撤回'],C.green,C.pale]];
 cols.forEach((r,i)=>{const x=40+i*280;b+=box(x,305,260,145,r[3],r[2])+text(x+20,349,r[0],25,r[2],650)+lines(x+20,392,r[1],22,C.ink,33);});
 b+=text(40,501,'分别测试四类条件',26,C.ink,650);
 const cs=[['静态重复目标','是否减少重复搜索'],['目标搬动','能否停止追逐旧位置'],['相似实例','能否避免错误确认'],['路线有顺序要求','是否遗漏必须经过的事件']];
 cs.forEach((r,i)=>{const x=40+(i%2)*420,y=528+Math.floor(i/2)*122;b+=box(x,y,400,102)+text(x+24,y+40,r[0],25,C.ink,650)+text(x+24,y+78,r[1],22,C.muted);});
 b+=box(40,802,820,112,C.pale)+text(64,843,'同时报告收益、错误与代价',26,C.green,650)+text(64,884,'成功 / 错误停止 / 过期回访 / 总时间 / 资源占用',23);
 b+=text(40,958,'同输入检索检查与改变后续视野的闭环实验分开。',24,C.muted);
 add('memory-nav-evaluation','固定条件，才能判断收益是否来自记忆','A / B / C 为建议消融；尚未运行或填写任何结果。',1034,b);
}

await fs.mkdir(output,{recursive:true});
for(const {id,svg} of figures){
 await fs.writeFile(path.join(output,id+'.svg'),svg);
 await sharp(Buffer.from(svg)).png().toFile(path.join(output,id+'.png'));
}
console.log(`Generated ${figures.length} original memory-navigation figures.`);
