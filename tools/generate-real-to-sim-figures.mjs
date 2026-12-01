// Original editorial schematics for report 09. No simulation or measured results.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url), sharp=require('sharp');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=path.join(root,'content/reports/assets');
const C={paper:'#f6f5f0',white:'#ffffff',ink:'#182c29',green:'#257f62',blue:'#316f9b',orange:'#b87533',muted:'#64756d',line:'#dce4da',pale:'#eaf2ec',lightblue:'#edf3f7',lightorange:'#fbf1e6'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text=(x,y,s,size=24,color=C.ink,weight=400)=>`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" font-weight="${weight}">${esc(s)}</text>`;
const lines=(x,y,ss,size=23,color=C.ink,leading=36)=>ss.map((s,i)=>text(x,y+i*leading,s,size,color)).join('');
const box=(x,y,w,h,fill=C.white,stroke=C.line)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const arrow=(d,color=C.green)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" marker-end="url(#a${color.slice(1)})"/>`;
const defs=`<defs>${[C.green,C.blue,C.orange,C.muted].map(c=>`<marker id="a${c.slice(1)}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,1 L7,4 L0,7" fill="none" stroke="${c}" stroke-width="1.5"/></marker>`).join('')}</defs>`;
const figures=[];
function add(id,title,subtitle,height,body){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc>${defs}<rect width="900" height="${height}" fill="${C.paper}"/><g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">${text(40,47,'09 / Real-to-Sim 场景构建',18,C.green,600)}${text(40,94,title,30,C.ink,700)}${text(40,132,subtitle,22,C.muted)}${body}<path d="M40 ${height-50} H860" stroke="${C.line}"/>${text(40,height-21,'编辑示意 · 非实验结果',18,C.muted)}</g></svg>`;figures.push({id,svg});
}
{
 let b='';const rows=[
 ['外观','给定相机能看见什么？','留出视角、遮挡与辨识',C.blue,C.lightblue],
 ['米制几何','表面在哪里、尺寸多少？','尺度、距离、覆盖范围',C.green,C.pale],
 ['碰撞与通行','机体能否经过或到达？','净空、薄障碍、连通性',C.orange,C.lightorange],
 ['运动与物理','物体怎样变化或受力？','轨迹、关节、接触配置',C.green,C.pale],
 ['传感与任务','输入什么、何时完成？','时钟、传感器、评价协议',C.blue,C.lightblue]
 ];
 rows.forEach((r,i)=>{const y=179+i*130;b+=box(40,y,820,112,r[4])+text(64,y+42,r[0],25,r[3],650)+text(64,y+82,r[1],22)+text(510,y+63,r[2],22,C.ink,500);});
 b+=box(40,850,820,107)+text(64,892,'共同契约：坐标、时间、资产版本与来源',26,C.ink,650)+text(64,932,'各层分别验收；同一文件可以服务多个查询。',23,C.muted);
 add('real-to-sim-asset-layers','按机器人需要的查询，拆分场景交付','本文建议的数据分工；不要求第一版实现全部层。',1027,b);
}
{
 let b=box(40,180,390,365,C.lightblue)+box(470,180,390,365,C.lightorange);
 b+=text(64,226,'可见几何：门洞存在',25,C.blue,650)+text(494,226,'示意错误：代理封住门洞',24,C.orange,650);
 // Top-down schematic. No dimensions or measured scene data.
 b+=`<rect x="75" y="340" width="105" height="30" fill="${C.blue}"/><rect x="290" y="340" width="105" height="30" fill="${C.blue}"/><circle cx="235" cy="440" r="28" fill="${C.pale}" stroke="${C.green}" stroke-width="3"/>`;
 b+=arrow('M235 403 V285')+text(89,507,'外观视图没有揭示代理错误',22,C.muted);
 b+=`<rect x="505" y="340" width="320" height="30" fill="${C.orange}"/><circle cx="665" cy="440" r="28" fill="${C.pale}" stroke="${C.green}" stroke-width="3"/><path d="M652 386 L678 412 M678 386 L652 412" stroke="${C.orange}" stroke-width="4"/>`+text(513,507,'碰撞查询可能得到不同答案',22,C.muted);
 b+=text(40,592,'示例用于解释失配；不代表引擎默认行为。',24,C.muted);
 b+=box(40,627,820,197)+text(64,671,'固定条件后，做成对检查',27,C.ink,650)+lines(64,713,['可见表面 ↔ 碰撞代理：是否对齐、漏面或过度简化','碰撞代理 ↔ NavMesh：半径、高度、坡度与静态物体','原始 mesh ↔ 占据图：生成高度、分辨率与几何来源'],22,C.ink,39);
 b+=box(40,857,820,108,C.pale)+text(64,900,'再用实际机体包络与朝向检查轨迹。',25,C.green,650)+text(64,939,'路径存在，只说明相应查询与近似模型给出了可达结果。',21,C.muted);
 add('real-to-sim-collision-contract','同一个场景，几何查询需要互相核对','示意俯视图；无真实尺寸、算法输出或实验数据。',1035,b);
}
{
 let b=box(40,177,820,101)+text(64,220,'共同任务清单 + 固定传感器与执行配置',26,C.ink,650)+text(64,258,'不可达、不可投影和被过滤任务都进入记录。',22,C.muted);
 const rows=[
 ['资产正确',['尺度、净空、漏障碍','表面与碰撞代理是否一致'],'支持几何与查询结论',C.blue,C.lightblue],
 ['仿真有效',['成功、碰撞、错误停止','时钟与重置是否可重放'],'支持指定仿真协议结论',C.green,C.pale],
 ['真实迁移',['同条件任务与完整失败记录','声明场景、机型及样本量'],'支持相应真实任务范围',C.orange,C.lightorange]
 ];
 rows.forEach((r,i)=>{const y=315+i*171;b+=box(40,y,820,145,r[4])+text(64,y+43,r[0],26,r[3],650)+lines(250,y+47,r[1],22,C.ink,39)+text(250,y+121,r[2],21,C.muted);});
 b+=box(40,852,820,111)+text(64,895,'目标环境适配与未见场景泛化，分开报告。',25,C.ink,650)+text(64,936,'同一房间的新起终点，不自动构成新场景泛化。',22,C.muted);
 add('real-to-sim-evaluation','分三阶段验证，不互相替代结论','R0 / R1 / R2 尚未执行，不填入任何自测数值。',1035,b);
}
await fs.mkdir(output,{recursive:true});
for(const {id,svg} of figures){await fs.writeFile(path.join(output,id+'.svg'),svg);await sharp(Buffer.from(svg)).png().toFile(path.join(output,id+'.png'));}
console.log(`Generated ${figures.length} original real-to-sim figures.`);
