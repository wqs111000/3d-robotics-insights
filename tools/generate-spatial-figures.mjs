// Original editorial diagrams. No experimental measurements or third-party imagery.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const sharp=require('sharp');

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'content/reports/assets');
const C={paper:'#f6f5f0',white:'#ffffff',ink:'#182c29',green:'#257f62',blue:'#316f9b',orange:'#b87533',muted:'#64756d',line:'#dce4da',pale:'#eaf2ec',lightblue:'#edf3f7',lightorange:'#fbf1e6'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text=(x,y,s,{size=24,fill=C.ink,weight=400,anchor='start'}={})=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
const lines=(x,y,ss,o={})=>ss.map((s,i)=>text(x,y+i*(o.leading||35),s,o)).join('');
const rect=(x,y,w,h,{fill=C.white,stroke=C.line,rx=14,dash=''}={})=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2"${dash?` stroke-dasharray="${dash}"`:''}/>`;
const line=(x1,y1,x2,y2,{color=C.muted,width=3,dash='',arrow=false}={})=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}${arrow?` marker-end="url(#arrow-${color.slice(1)})"`:''}/>`;
const route=(d,{color=C.muted,width=3,dash='',arrow=true}={})=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"${dash?` stroke-dasharray="${dash}"`:''}${arrow?` marker-end="url(#arrow-${color.slice(1)})"`:''}/>`;
const circle=(x,y,r,fill=C.green,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const pill=(x,y,w,s,fill=C.pale,color=C.green)=>rect(x,y,w,38,{fill,stroke:fill,rx:19})+text(x+w/2,y+27,s,{size:20,fill:color,weight:600,anchor:'middle'});
const defs=()=>`<defs>${[C.muted,C.green,C.blue,C.orange].map(c=>`<marker id="arrow-${c.slice(1)}" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto" markerUnits="strokeWidth"><path d="M0,1 L7,4.5 L0,8" fill="none" stroke="${c}" stroke-width="1.5"/></marker>`).join('')}<pattern id="disputed" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M-3,3 L3,-3 M0,12 L12,0 M9,15 L15,9" stroke="#d9b18b" stroke-width="1.5"/></pattern></defs>`;
function svg(n,title,subtitle,h,body){return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${h}" viewBox="0 0 900 ${h}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc>${defs()}<rect width="900" height="${h}" fill="${C.paper}"/><g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">${text(40,48,`空间记忆与自主导航  /  ${String(n).padStart(2,'0')}`,{size:18,fill:C.green,weight:600})}${text(40,95,title,{size:30,weight:700})}${text(40,133,subtitle,{size:22,fill:C.muted})}${body}${line(40,h-50,860,h-50,{color:C.line,width:1})}${text(40,h-22,'编辑示意 · 非实验结果',{size:18,fill:C.muted})}</g></svg>`}

const figures=[];

// 01: each type of conflict demands a different update policy.
{
 let b='';
 const rows=[
  ['01','短时运动','人或车正在移动','静态建图分离；避障层仍保留',C.blue,C.lightblue],
  ['02','结构变化','旧箱子移走或新增柜体','积累几何证据，再提交地图补丁',C.green,C.pale],
  ['03','对象换位','同一目标出现在别处','更新位置假设，保留身份与历史',C.orange,C.lightorange],
  ['04','位姿 / 传感器错误','配准漂移、时间错位或无效测量','先检查观测与定位，冻结永久写图',C.muted,C.white]
 ];
 rows.forEach((r,i)=>{const y=167+i*120;b+=rect(40,y,820,103,{fill:r[5]})+circle(75,y+31,17,r[4])+text(75,y+38,r[0],{size:18,fill:C.white,weight:600,anchor:'middle'})+text(107,y+39,r[1],{size:25,weight:650,fill:r[4]})+text(107,y+77,r[2],{size:22,fill:C.muted})+text(430,y+57,r[3],{size:22});});
 figures.push(svg(1,'同一次地图冲突，可能来自四种原因','先判别证据类型，再决定写入哪一层。',720,b));
}

// 02: geometry, task memory and timing retain distinct responsibilities.
{
 let b='';
 const rows=[
  ['稳定定位参考','稳定结构 · 地图版本 · 位姿置信度',C.blue,C.lightblue],
  ['导航投影','已确认的通行状态 · 补丁版本',C.green,C.pale],
  ['实时障碍','当前占据 · 观测时间 · 有效期',C.orange,C.lightorange],
  ['语义对象与任务记忆','对象位置 · 最近确认时间 · 导航权限',C.green,C.pale]
 ];
 rows.forEach((r,i)=>{const y=168+i*128;b+=rect(40,y,490,108,{fill:r[3]})+text(65,y+41,r[0],{size:26,weight:650,fill:r[2]})+text(65,y+80,r[1],{size:21,fill:C.muted});});
 b+=rect(615,214,245,282,{fill:C.white,stroke:C.green})+text(737.5,257,'导航请求检查',{size:26,weight:650,anchor:'middle'})+lines(640,307,['坐标与版本一致','当前碰撞约束','已知自由空间','目标权限有效'],{size:24,leading:47});
 b+=route('M530 222 H583 V270 H613',{color:C.blue})+route('M530 350 H613',{color:C.green})+route('M530 478 H580 V429 H613',{color:C.orange})+route('M530 606 H805 V498',{color:C.green,dash:'7 5'});
 b+=text(588,550,'语义提出目标',{size:21,fill:C.green})+text(588,582,'几何决定能否执行',{size:21,fill:C.muted});
 figures.push(svg(2,'空间表示分工：每一层都有时间与版本','记忆中的目标位置，必须经过当前导航约束检查。',745,b));
}

// 03: crossing a former occupied volume differs from occlusion and sensor dropout.
{
 let b=rect(40,169,395,390)+rect(465,169,395,390);
 b+=pill(60,189,355,'可用于建立“旧位置已空”证据')+pill(485,189,355,'遮挡 / 无效深度：证据不足',C.lightorange,C.orange);
 // left: valid farther hit, former object drawn dashed.
 b+=circle(87,350,15,C.blue)+text(65,395,'传感器',{size:22,fill:C.blue});
 b+=rect(201,291,62,118,{fill:'none',stroke:C.orange,dash:'8 5',rx:3})+text(166,271,'旧物体体积',{size:22,fill:C.orange});
 b+=line(105,350,389,350,{color:C.green,width:4})+circle(389,350,8,C.green)+line(399,290,399,410,{color:C.ink,width:6});
 b+=text(298,270,'更远表面',{size:22})+text(314,445,'有效端点',{size:22,fill:C.green});
 b+=text(63,492,'射线穿过旧占据体积',{size:23,weight:600})+text(63,528,'且穿越段确实可观测',{size:22,fill:C.muted});
 // right: current foreground obstacle blocks the old location.
 b+=circle(508,350,15,C.blue)+text(485,395,'传感器',{size:22,fill:C.blue});
 b+=rect(613,302,32,96,{fill:C.orange,stroke:C.orange,rx:2})+text(584,277,'当前遮挡',{size:22,fill:C.orange});
 b+=line(525,350,612,350,{color:C.blue,width:4})+circle(611,350,7,C.blue);
 b+=line(649,350,808,350,{color:C.muted,dash:'6 6',width:2})+rect(744,291,62,118,{fill:'none',stroke:C.orange,dash:'8 5',rx:3});
 b+=text(723,445,'旧物体区',{size:22,fill:C.orange})+text(488,492,'被挡住 ≠ 物体已消失',{size:23,weight:600})+text(488,528,'无效测量也不视为自由',{size:22,fill:C.muted});
 b+=rect(40,588,820,91,{fill:C.pale})+text(64,623,'一次有效自由观测也只是候选证据。',{size:24,weight:600,fill:C.green})+text(64,658,'确认变化还需要时间一致性、视角与定位质量检查。',{size:22,fill:C.muted});
 figures.push(svg(3,'“没有看到”与“看到那里是空的”不同','几何负证据需要有效测量，不能由漏检或深度空洞替代。',760,b));
}

// 04: an auditable, reversible editorial map-maintenance design.
{
 let b='';
 const xs=[40,255,470,685], y=236, names=['保留原始基线','建立变化候选','提交确认补丁','撤回失效补丁'];
 const descriptions=[['只读原地图','记录原始观测'],['有效观测累计','定位质量门控'],['导航图按版本生成','永久参考另行审查'],['新占据再次出现','恢复约束并重规划']];
 xs.forEach((x,i)=>{b+=circle(x+87,199,18,i===3?C.orange:C.green)+text(x+87,206,String(i+1),{size:20,fill:C.white,weight:600,anchor:'middle'})+rect(x,y,175,186,{fill:i===3?C.lightorange:C.white,stroke:i===3?C.orange:C.line})+text(x+87.5,y+43,names[i],{size:23,weight:650,anchor:'middle'})+lines(x+87.5,y+90,descriptions[i],{size:20,fill:C.muted,anchor:'middle',leading:40});if(i<3)b+=line(x+106,199,xs[i+1]+66,199,{color:C.green,arrow:true});});
 b+=route('M772 437 V474 H127 V438',{color:C.orange,dash:'7 5'})+text(450,516,'按补丁 ID 撤销；原始基线和观测始终保留',{size:23,fill:C.orange,anchor:'middle'});
 b+=rect(40,554,820,92,{fill:C.pale})+text(65,590,'每次变更日志',{size:24,weight:650,fill:C.green})+text(65,625,'前后版本  ·  证据 ID  ·  观测时间  ·  修改范围  ·  撤销原因',{size:22,fill:C.muted});
 figures.push(svg(4,'长期地图更新：可确认，也必须可回滚','工程建议：临时通行补丁与永久定位参考分别管理。',725,b));
}

// 05: three memory authority states; no claim of physical disappearance.
{
 let b='';
 const rows=[['VERIFIED_ACTIVE','已验证，可参与目标生成',C.green,C.pale],['SUSPECT','可疑：暂停直接导航权限',C.orange,C.lightorange],['DORMANT_UNTRUSTED','休眠：不再直接引导导航',C.muted,C.white]];
 rows.forEach((r,i)=>{const y=170+i*164;b+=rect(160,y,580,100,{fill:r[3],stroke:r[2]})+text(450,y+39,r[0],{size:25,weight:700,fill:r[2],anchor:'middle'})+text(450,y+76,r[1],{size:24,anchor:'middle'});});
 b+=line(450,271,450,331,{color:C.orange,arrow:true})+rect(470,280,298,38,{fill:C.paper,stroke:C.paper,rx:0})+text(478,307,'首个负证据组',{size:20,fill:C.orange});
 b+=line(450,435,450,495,{color:C.orange,arrow:true})+rect(470,443,298,38,{fill:C.paper,stroke:C.paper,rx:0})+text(478,470,'几何上不同的负证据组',{size:20,fill:C.orange});
 b+=route('M160 548 H98 V220 H157',{color:C.green})+route('M160 384 H98',{color:C.green,arrow:false});
 b+=text(49,671,'严格验证的新鲜正证据可恢复；休眠不等于消失。',{size:24,fill:C.green,weight:600});
 b+=text(49,711,'左侧回路：新鲜正证据；记录证据组，避免重复计数。',{size:21,fill:C.muted});
 b+=text(49,746,'几何分组不保证统计独立。',{size:21,fill:C.muted});
 figures.push(svg(5,'语义记忆状态：撤销权限，保留历史','依据论文机制重绘；这里管理的是导航授权状态。',830,b));
}

// 06: no route is ever drawn through unconfirmed disputed space.
{
 let b=rect(40,170,395,450)+rect(465,170,395,450);
 b+=text(62,212,'确认前：只走已知连通区',{size:24,weight:650})+text(487,212,'逐段确认后：移动观察点',{size:24,weight:650});
 for(const x of [60,485]){
   b+=rect(x,247,355,244,{fill:C.pale,stroke:C.line,rx:0});
   b+=line(x,247,x+355,247,{color:C.ink,width:7})+line(x,491,x+355,491,{color:C.ink,width:7});
 }
 b+=rect(276,250,136,238,{fill:'url(#disputed)',stroke:C.orange,rx:0})+line(276,250,276,488,{color:C.orange,width:4,dash:'9 5'});
 b+=circle(100,404,14,C.blue)+text(82,445,'起点',{size:21,fill:C.blue})+circle(223,357,11,C.green)+route('M113 404 L178 404 L221 371',{color:C.green});
 b+=`<path d="M223 357 L390 276 L390 458 Z" fill="${C.green}" opacity="0.10"/>`+line(223,357,390,276,{color:C.green,width:2,dash:'5 5'})+line(223,357,390,458,{color:C.green,width:2,dash:'5 5'});
 b+=text(156,294,'可达观察点',{size:22,fill:C.green})+text(284,350,'争议区',{size:22,fill:C.orange})+text(284,386,'不跨越',{size:22,fill:C.orange});
 // right: a first band has now been confirmed, next region is still disputed.
 b+=rect(698,250,139,238,{fill:'url(#disputed)',stroke:C.orange,rx:0})+rect(635,250,63,238,{fill:'#dcefe2',stroke:C.green,rx:0})+line(635,250,635,488,{color:C.muted,width:2,dash:'5 6'})+line(698,250,698,488,{color:C.orange,width:4,dash:'9 5'});
 b+=circle(525,404,14,C.blue)+circle(671,357,11,C.green)+route('M538 404 L609 404 L666 372',{color:C.green});
 b+=`<path d="M671 357 L824 276 L824 458 Z" fill="${C.green}" opacity="0.10"/>`+line(671,357,824,276,{color:C.green,width:2,dash:'5 5'})+line(671,357,824,458,{color:C.green,width:2,dash:'5 5'});
 b+=text(544,294,'新观察点',{size:22,fill:C.green})+text(713,351,'仍待确认',{size:21,fill:C.orange})+text(714,386,'不跨越',{size:21,fill:C.orange});
 b+=lines(63,536,['橙虚线：旧地图阻塞边界','路径全程位于确认自由区'],{size:22,fill:C.muted,leading:38});
 b+=lines(488,536,['浅绿：新确认的自由区','证据不足则停下、换视角'],{size:22,fill:C.muted,leading:38});
 b+=text(40,671,'图为概念俯视图；每次推进仍需检查机器人外形与安全余量。',{size:22,fill:C.muted});
 figures.push(svg(6,'主动观察：向可达观察位姿移动','先获得通行证据，再逐段扩大可以行动的范围。',750,b));
}

// 07: Max merge cannot erase static lethal costs; patch upstream, preserve constraints.
{
 let b=rect(40,172,820,168);
 b+=text(65,211,'常见误解：障碍层清空了，静态障碍就会消失？',{size:25,weight:650});
 b+=pill(65,244,237,'Static：occupied',C.lightorange,C.orange)+text(319,272,'+', {size:26,weight:650})+pill(354,244,227,'Obstacle：free',C.pale,C.green)+text(608,272,'Max →',{size:25,fill:C.muted})+pill(715,244,120,'occupied',C.lightorange,C.orange);
 b+=text(65,316,'取最大代价时，free 不能抹掉静态层的 occupied。',{size:22,fill:C.muted});
 b+=rect(40,370,820,329,{fill:C.pale})+text(65,410,'工程建议：先生成有版本的导航图，再合成安全约束',{size:25,weight:650,fill:C.green});
 b+=rect(65,444,230,95)+text(180,481,'保留的地图基线',{size:24,weight:600,anchor:'middle'})+text(180,518,'+ 经验证补丁',{size:23,fill:C.green,anchor:'middle'});
 b+=line(298,492,352,492,{color:C.green,arrow:true})+rect(360,444,192,95,{stroke:C.green})+text(456,482,'导航投影图',{size:24,weight:650,anchor:'middle'})+text(456,518,'带版本与撤销记录',{size:19,fill:C.muted,anchor:'middle'});
 b+=line(555,492,609,492,{color:C.green,arrow:true})+rect(617,444,215,165)+lines(724,482,['实时障碍','keepout 禁行区','膨胀 / 外形检查'],{size:23,anchor:'middle',leading:43});
 b+=text(65,587,'经证实的自由只更新允许修改的地图范围。',{size:23,fill:C.green,weight:600})+text(65,636,'不是全局 Override，也不清除当前障碍或禁行约束。',{size:22,fill:C.muted});
 figures.push(svg(7,'Nav2 图层合成：free 不等于全局擦除','先厘清数据层与合成规则，再讨论恢复和重规划。',785,b));
}

// 08: a diagnostic 2x2 visibility matrix, not a quantitative results chart.
{
 let b='';
 b+=text(244,201,'目标在原位置',{size:24,weight:650,anchor:'middle'})+text(490,201,'目标已不在',{size:24,weight:650,anchor:'middle'});
 b+=rect(133,230,221,158,{fill:C.pale})+rect(365,230,250,158,{fill:C.lightblue})+rect(133,400,221,158,{fill:C.lightorange})+rect(365,400,250,158,{fill:C.white});
 b+=lines(243,281,['正证据可确认','若漏检后清除','属于误删'],{size:23,anchor:'middle',leading:35})+lines(490,281,['有效自由反证','支持“观测区域为空”','仍需质量门控'],{size:22,anchor:'middle',leading:35});
 b+=lines(243,451,['看不到很正常','不能据此删除','需要换视角'],{size:23,anchor:'middle',leading:35})+lines(490,451,['真实消失也未知','缺少可观测证据','不能提前清空'],{size:23,anchor:'middle',leading:35});
 b+=text(47,301,'可见',{size:24,weight:650})+text(34,478,'不可见',{size:24,weight:650});
 b+=rect(650,230,210,328,{stroke:C.green})+text(755,274,'另行验收',{size:25,weight:650,fill:C.green,anchor:'middle'})+lines(674,326,['几何碰撞','定位稳定性','恢复通行时间','任务成功率','误清除代价'],{size:23,leading:43});
 b+=rect(40,599,820,98,{fill:C.pale})+text(64,637,'“可见”表示旧位置具备可观测条件。',{size:24,weight:600,fill:C.green})+text(64,675,'检测与地图指标不能直接替代导航和任务验收。',{size:23,fill:C.muted});
 figures.push(svg(8,'把真值与可观测性分开，才能解释失败','二维诊断矩阵：实验设计示意，未填入任何测量结果。',780,b));
}

await fs.mkdir(out,{recursive:true});
for(let i=0;i<figures.length;i++){
 const base=`spatial-${String(i+1).padStart(2,'0')}`;
 await fs.writeFile(path.join(out,base+'.svg'),figures[i]);
 await sharp(Buffer.from(figures[i])).png().toFile(path.join(out,base+'.png'));
}
console.log(`Generated ${figures.length} original SVG diagrams and PNG copies.`);
