// Original editorial schematics for report 08. No model or robotics experiments.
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
const figures=[];
function add(id,title,subtitle,height,body){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc>${defs}<rect width="900" height="${height}" fill="${C.paper}"/><g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">${text(40,47,'08 / 三维重建基础模型与在线 SLAM',18,C.green,600)}${text(40,94,title,30,C.ink,700)}${text(40,132,subtitle,22,C.muted)}${body}<path d="M40 ${height-50} H860" stroke="${C.line}"/>${text(40,height-21,'编辑示意 · 非实验结果',18,C.muted)}</g></svg>`;
 figures.push({id,svg});
}
{
 let b='';
 const rows=[
  ['整组重建','给定集合的全部视图',['相机 / 深度 / 点图','验收：整组质量与处理成本'],C.blue,C.lightblue],
  ['因果流式几何','当前帧 + 可保留的历史',['增量输出 / 缓存策略','验收：漂移、延迟与资源增长'],C.orange,C.lightorange],
  ['在线 SLAM','传感输入 + 地图与优化状态',['跟踪 / 恢复 / 回环 / 更新','验收：持续一致性与下游地图'],C.green,C.pale]
 ];
 rows.forEach((r,i)=>{const y=182+i*181;b+=box(40,y,820,155,r[4])+text(64,y+43,r[0],27,r[3],650)+text(64,y+88,r[1],22)+lines(440,y+54,r[2],22,C.ink,44);});
 b+=box(40,746,820,116)+text(64,790,'比较之前，先声明未来帧是否可见。',26,C.ink,650)+text(64,830,'在线系统使用批量模型时，窗口与优化成本一起计入。',22,C.muted);
 add('geometry-three-contracts','几何预测与持续建图，分别验收','三种交付形态；模型可以作为其中一个模块。',934,b);
}
{
 let b=box(40,180,390,122,C.lightblue)+text(64,223,'预测几何',26,C.blue,650)+lines(64,263,['模型、权重、预处理与分数'],21,C.ink,32);
 b+=box(470,180,390,122,C.pale)+text(494,223,'实际观测与参考',26,C.green,650)+text(494,263,'时间、位姿、深度与有效区域',21);
 b+=arrow('M235 303 V335 H450 V367',C.blue)+arrow('M665 303 V335 H450',C.green);
 b+=box(170,375,560,118)+text(195,419,'检查坐标、尺度、残差与可见性',26,C.ink,650)+text(195,458,'预测置信度与实测误差分别保存',22,C.muted);
 b+=arrow('M450 494 V529 H235 V562')+arrow('M450 529 H665 V562',C.orange);
 b+=box(40,570,390,130,C.pale,C.green)+text(64,614,'通过：接受观测',26,C.green,650)+lines(64,654,['保留原始帧关联','写入版本化子地图'],22,C.ink,31);
 b+=box(470,570,390,130,C.lightorange,C.orange)+text(494,614,'不足：保留未决',26,C.orange,650)+lines(494,654,['等待新视角或参考','不自动填为自由空间'],22,C.ink,31);
 b+=arrow('M235 701 V747')+box(40,755,820,136)+text(64,800,'回环或尺度修正：同步处理受影响的派生层',25,C.ink,650)+lines(64,841,['轨迹 / 稠密几何 / 距离场 / 语义对象 / 导航目标','可选重积分、子地图变换或失效重建；保留旧版本。'],22,C.muted,32);
 add('geometry-map-interface','把候选几何变成可回溯的地图','本文建议的集成接口，未宣称已有现成 ROS 2 实现。',966,b);
}
{
 let b=box(40,177,820,104)+text(64,220,'固定图像、传感输入、权重与资源预算',26,C.ink,650)+text(64,259,'离线整组与在线前缀分别比较，记录时间关联规则。',22,C.muted);
 const panels=[
  [40,318,'尺度与形状',['SE(3)：旋转 + 平移','Sim(3)：再允许统一尺度','分别报告，避免掩盖尺度误差'],C.blue,C.lightblue],
  [470,318,'实时与最终轨迹',['保存每帧实际发布的状态','另存最终优化结果','标记丢失、回环与恢复事件'],C.green,C.pale],
  [40,572,'几何与覆盖',['误差与保留比例共同报告','薄障碍、门洞单独检查','未观测区域保持可见'],C.green,C.pale],
  [470,572,'延迟与资源',['端到端 p50 / p95','峰值内存、排队与丢帧','沿序列长度记录变化'],C.orange,C.lightorange]
 ];
 panels.forEach(r=>{b+=box(r[0],r[1],390,218,r[5])+text(r[0]+24,r[1]+47,r[2],27,r[4],650)+lines(r[0]+24,r[1]+97,r[3],22,C.ink,38);});
 b+=text(40,846,'P0 契约 → P1 持续运行 → P2 地图下游影响',25,C.ink,650)+text(40,888,'均为未执行方案；不把论文数值填为本站实验结果。',23,C.muted);
 add('geometry-evaluation-contract','对齐方法和评价对象，都写进实验协议','低轨迹误差只支持它实际测量的能力。',962,b);
}
await fs.mkdir(output,{recursive:true});
for(const {id,svg} of figures){await fs.writeFile(path.join(output,id+'.svg'),svg);await sharp(Buffer.from(svg)).png().toFile(path.join(output,id+'.png'));}
console.log(`Generated ${figures.length} original geometry figures.`);
