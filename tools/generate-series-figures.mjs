// Original editorial schematics for reports 04–06; no measured performance data.
// Requires sharp. Generated SVG and PNG assets are versioned with the reports.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), sharp=require('sharp');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'content/reports/assets');
const C={paper:'#f6f5f0',white:'#ffffff',ink:'#182c29',green:'#257f62',blue:'#316f9b',orange:'#b87533',muted:'#64756d',line:'#dce4da',pale:'#eaf2ec',lightblue:'#edf3f7',lightorange:'#fbf1e6',gray:'#e1e5e2'};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const text=(x,y,s,{size=24,fill=C.ink,weight=400,anchor='start'}={})=>`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${esc(s)}</text>`;
const lines=(x,y,ss,o={})=>ss.map((s,i)=>text(x,y+i*(o.leading||36),s,o)).join('');
const rect=(x,y,w,h,{fill=C.white,stroke=C.line,rx=12,dash=''}={})=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="2"${dash?` stroke-dasharray="${dash}"`:''}/>`;
const line=(x1,y1,x2,y2,{color=C.muted,width=3,dash='',arrow=false}={})=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}"${dash?` stroke-dasharray="${dash}"`:''}${arrow?` marker-end="url(#arrow-${color.slice(1)})"`:''}/>`;
const route=(d,{color=C.muted,width=3,dash='',arrow=true}={})=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"${dash?` stroke-dasharray="${dash}"`:''}${arrow?` marker-end="url(#arrow-${color.slice(1)})"`:''}/>`;
const circle=(x,y,r,fill=C.green,stroke='none')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const defs=()=>`<defs>${[C.muted,C.green,C.blue,C.orange].map(c=>`<marker id="arrow-${c.slice(1)}" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto" markerUnits="strokeWidth"><path d="M0,1 L7,4.5 L0,8" fill="none" stroke="${c}" stroke-width="1.5"/></marker>`).join('')}</defs>`;
const figures=[];
function add(id,series,title,subtitle,height,body){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}" role="img" aria-labelledby="title desc"><title id="title">${esc(title)}</title><desc id="desc">${esc(subtitle)}</desc>${defs()}<rect width="900" height="${height}" fill="${C.paper}"/><g font-family="Noto Sans CJK SC,Microsoft YaHei,sans-serif">${text(40,47,series,{size:18,fill:C.green,weight:600})}${text(40,94,title,{size:30,weight:700})}${text(40,132,subtitle,{size:22,fill:C.muted})}${body}${line(40,height-50,860,height-50,{color:C.line,width:1})}${text(40,height-21,'编辑示意 · 非实验结果',{size:18,fill:C.muted})}</g></svg>`;
 figures.push({id,svg});
}

// 04-1: Immediate collision observations and persistent updates have different gates.
{
 let b=rect(40,180,230,125,{fill:C.lightblue,stroke:C.blue})+text(155,226,'同一份传感观测',{size:25,weight:650,fill:C.blue,anchor:'middle'})+lines(65,263,['时戳 · 位姿','观测有效性'],{size:21,fill:C.muted,leading:29});
 b+=route('M270 242 H321 V218 H363',{color:C.blue})+route('M321 242 V442 H363',{color:C.green});
 b+=rect(370,173,490,155,{fill:C.lightorange,stroke:C.orange})+text(394,212,'当前占据 → 实时碰撞约束',{size:25,weight:650,fill:C.orange})+lines(394,257,['移动的人仍是当前障碍','静态建图剔除，不等于避障剔除'],{size:23,leading:38});
 b+=rect(370,368,490,228,{fill:C.pale,stroke:C.green})+text(394,409,'变化候选 → 持久地图补丁',{size:25,weight:650,fill:C.green})+lines(394,456,['对齐后的多时刻几何','可见覆盖 · 交叉支持 · 冲突检查','满足门控后提交有限区域'],{size:23,leading:43});
 b+=rect(40,360,230,236)+text(64,403,'状态可以不同步',{size:25,weight:650})+lines(64,451,['实时占据先响应','长期参考待确认','历史证据仍保留'],{size:23,leading:44});
 b+=rect(40,629,820,89,{fill:C.white})+text(64,666,'动态分类回答“当前怎样处理”，',{size:24,weight:600})+text(64,701,'持久更新还要回答“哪里、何时、凭什么改变”。',{size:24,fill:C.green});
 add('map-updates-time-scales','04 / 动态环境检测与地图增量更新','当前占据与持久地图，采用不同更新门控','时间尺度示意；不规定通用频率或确认阈值。',795,b);
}

// 04-2: Documented decay semantics are not physical proof of free space.
{
 let b='';
 const rows=[
  ['占据概率','随时间向未知 0.5 收敛','表示失去知识，不证明物体已移走',C.blue,C.lightblue],
  ['TSDF 权重 / 存储','权重降低、失效或回收','可选 free distance 赋值须单列配置',C.green,C.pale],
  ['导航消费者','读取有效域与 UNKNOWN 策略','允许搜索未知，仍不等于观测为空闲',C.orange,C.lightorange]
 ];
 rows.forEach((r,i)=>{const y=177+i*151;b+=rect(40,y,820,130,{fill:r[4]})+text(64,y+40,r[0],{size:26,weight:650,fill:r[3]})+text(330,y+41,r[1],{size:24,weight:600})+text(64,y+91,r[2],{size:23,fill:C.muted});});
 b+=rect(40,657,820,122)+text(64,698,'无效深度可触发权重处理，',{size:25,weight:600})+text(64,740,'却不等于“射线穿过旧体积”的有效几何反证。',{size:24,fill:C.green});
 add('map-updates-decay-semantics','04 / 动态环境检测与地图增量更新','衰减：概率、存储和通行规则各有含义','Isaac ROS Nvblox · release-5.1 文档机制归纳。',850,b);
}

// 04-3: Reject stale proposals; rollback an individual patch without losing new evidence.
{
 let b=rect(40,170,510,116,{fill:C.lightblue})+text(64,210,'候选补丁',{size:26,weight:650,fill:C.blue})+text(64,253,'父地图版本 · 位姿版本 · 证据 · 有效区域',{size:22});
 b+=line(295,287,295,328,{color:C.blue,arrow:true});
 b+=rect(40,336,510,104,{fill:C.pale,stroke:C.green})+text(64,376,'一致性与新鲜度校验',{size:25,weight:650,fill:C.green})+text(64,415,'当前基线是否仍匹配？覆盖是否充分？',{size:22});
 b+=line(550,387,603,387,{color:C.orange,arrow:true})+rect(612,334,248,125,{fill:C.lightorange,stroke:C.orange})+text(636,376,'冲突 / 过期',{size:25,weight:650,fill:C.orange})+lines(636,415,['拒绝或重新评估'],{size:22});
 b+=line(295,441,295,482,{color:C.green,arrow:true})+rect(40,490,510,102,{fill:C.pale})+text(64,530,'提交新版本；标记派生结果失效',{size:25,weight:650})+text(64,568,'ESDF · 网格 · 二维投影按依赖更新',{size:22});
 b+=line(295,593,295,634,{color:C.green,arrow:true})+rect(40,642,510,94)+text(64,680,'相关规划确认后再启用新图',{size:25,weight:650})+text(64,715,'发布消息，不等于执行端已切换版本',{size:22,fill:C.muted});
 b+=rect(612,490,248,246)+text(636,532,'后续出现反证',{size:24,weight:650})+lines(636,576,['撤销指定补丁','生成下一版本','保留期间新占据'],{size:22,leading:40});
 b+=route('M736 736 V772 H580 V541 H553',{color:C.orange,dash:'7 5'})+text(40,825,'保留基线与日志；不直接用整张旧快照覆盖当前世界。',{size:23,fill:C.muted});
 add('map-updates-transactions','04 / 动态环境检测与地图增量更新','增量提交与撤销，需要版本和证据共同校验','本文提出的工程接口；不是开源库现成功能承诺。',902,b);
}

// 05-1: A representation is selected by the query it must answer.
{
 let b='';
 const cards=[
  ['占据栅格','哪里已知自由 / 占用 / 未知？','还需定义传感模型与有效域',C.blue,C.lightblue],
  ['TSDF → ESDF','先融合表面，再查询障碍距离','距离查询仍需检查有效性',C.green,C.pale],
  ['点云 / 表面网格','表面在哪里？如何保存几何？','未采到点不直接等于空闲',C.green,C.pale],
  ['3D Gaussian Splatting','从新视角看起来是什么样？','外观基元不直接提供碰撞保证',C.orange,C.lightorange],
  ['稠密语义特征','哪些位置与查询语义相关？','特征相似不等于实例确认',C.blue,C.lightblue],
  ['对象 / 地点 / 关系图','哪些实例与地点存在关系？','关系边不自动成为通行边',C.orange,C.lightorange]
 ];
 cards.forEach((r,i)=>{const x=40+(i%2)*420,y=176+Math.floor(i/2)*184;b+=rect(x,y,400,160,{fill:r[4]})+text(x+22,y+40,r[0],{size:i===3?23:25,weight:650,fill:r[3]})+text(x+22,y+87,r[1],{size:22})+text(x+22,y+128,r[2],{size:21,fill:C.muted});});
 b+=text(40,766,'多种表达可以共存；通过坐标、时间和版本保持关联。',{size:24,fill:C.green,weight:600});
 add('scene-queries','05 / 三维场景表达与语义空间记忆','先定义需要回答的问题，再选择场景表示','几何、外观和语义查询，承担不同的系统职责。',843,b);
}

// 05-2: Compression changes which evidence and detail are directly retained.
{
 let b='';
 const rows=[
  ['稠密像素 / 点 / 体素特征','保留空间局部属性','代价：特征量随采样增长',C.blue,C.lightblue],
  ['实例聚合与对象记忆','以对象为单位检索与更新','风险：误合并、局部属性被平均',C.green,C.pale],
  ['地点与关系图','组织跨对象、跨房间的查询','风险：过时关系与不确定身份',C.orange,C.lightorange]
 ];
 rows.forEach((r,i)=>{const y=177+i*184;b+=rect(40,y,515,146,{fill:r[4]})+text(64,y+41,r[0],{size:26,weight:650,fill:r[3]})+text(64,y+84,r[1],{size:23})+text(64,y+124,r[2],{size:22,fill:C.muted});if(i<2)b+=line(295,y+146,295,y+178,{color:C.muted,arrow:true});});
 b+=rect(601,177,259,514,{fill:C.white,stroke:C.green})+text(625,219,'保留证据索引',{size:25,weight:650,fill:C.green})+lines(625,272,['原始图像 / 几何','对应观察位姿','对象关联依据','采样与压缩配置','模型 / 地图版本','有效时间区间'],{size:22,leading:55});
 [250,434,618].forEach(y=>{b+=line(555,y,597,y,{color:C.green,dash:'5 4',arrow:true});});
 b+=text(40,747,'可按任务停在任一级；压缩后的结果应能追溯来源。',{size:24,fill:C.green,weight:600});
 add('scene-compression','05 / 三维场景表达与语义空间记忆','从稠密特征到对象图：压缩也会丢失信息','表达取舍示意；不是所有方法共用的一条固定流水线。',825,b);
}

// 05-3: Semantic similarity produces hypotheses, then geometric and temporal checks.
{
 let b=rect(40,174,390,130,{fill:C.lightblue})+text(64,217,'语义检索候选',{size:26,weight:650,fill:C.blue})+lines(64,261,['类别 / 特征相似','实例身份仍需核实'],{size:22,leading:30});
 b+=rect(470,174,390,130,{fill:C.pale})+text(494,217,'时空记忆记录',{size:26,weight:650,fill:C.green})+lines(494,261,['坐标系 / 地图版本','观测时间 / 证据来源'],{size:22,leading:30});
 b+=route('M235 305 V343 H450 V373',{color:C.blue})+route('M665 305 V343 H450',{color:C.green,arrow:false});
 b+=rect(165,382,570,122)+text(450,425,'生成候选观察姿态',{size:27,weight:650,anchor:'middle'})+text(450,469,'包含位置与朝向；避开对象中心及实体内部',{size:23,anchor:'middle'});
 b+=line(450,505,450,548,{color:C.green,arrow:true});
 b+=rect(40,556,820,134,{fill:C.lightorange,stroke:C.orange})+text(64,597,'硬约束与目标验证',{size:26,weight:650,fill:C.orange})+text(64,640,'机体 / 路径 / 停止空间 / 当前障碍 / 可见性',{size:24})+text(64,675,'旧结果失效或证据不足：重新观察、重查或明确退出',{size:22,fill:C.muted});
 b+=line(450,691,450,733,{color:C.green,arrow:true})+rect(165,741,570,80,{fill:C.pale,stroke:C.green})+text(450,791,'提交可执行目标，并持续检查条件',{size:26,weight:650,fill:C.green,anchor:'middle'});
 add('scene-executable-targets','05 / 三维场景表达与语义空间记忆','语义命中之后，还需要空间与时间验证','相似度、对象关系和历史位置都不能直接授权行动。',899,b);
}

// 06-1: Free-side frontier convention, reachable viewpoint and occluded alternative.
{
 let b='';
 const gx=60,gy=192,s=44;
 for(let r=0;r<7;r++)for(let c=0;c<11;c++){
  const occupied=c===0||(r===0&&c<7)||(c===6&&r<3);
  const fill=occupied?C.ink:c>=7?C.gray:C.pale;
  b+=rect(gx+c*s,gy+r*s,s,s,{fill,stroke:'#ffffff',rx:0});
 }
 b+=line(365,324,365,500,{color:C.orange,width:5});
 b+=`<path d="M302 390 L510 333 L510 447 Z" fill="${C.blue}" opacity="0.12"/>`;
 b+=line(302,390,510,333,{color:C.blue,width:2,dash:'5 4'})+line(302,390,510,447,{color:C.blue,width:2,dash:'5 4'});
 b+=circle(126,434,13,C.blue)+text(104,473,'起点',{size:20,fill:C.blue});
 b+=route('M140 434 H242 Q258 434 258 418 V403 Q258 390 279 390 H287',{color:C.green,width:4});
 b+=circle(302,390,13,C.green)+line(303,390,330,390,{color:C.green,arrow:true})+text(270,365,'A',{size:25,weight:700,fill:C.green});
 b+=circle(302,258,12,C.orange)+line(315,258,338,258,{color:C.orange,width:4})+text(273,234,'B',{size:25,weight:700,fill:C.orange});
 b+=line(354,413,372,431,{color:C.muted,width:3})+line(354,431,372,413,{color:C.muted,width:3});
 b+=text(405,290,'未知区域',{size:23,fill:C.muted})+text(397,477,'等待新的观测',{size:21,fill:C.muted});
 b+=rect(580,192,280,308)+text(604,232,'边界与姿态',{size:26,weight:650});
 const legend=[['自由',C.pale],['未知',C.gray],['占据',C.ink],['前沿',C.orange]];
 legend.forEach((r,i)=>{const y=263+i*48;b+=rect(605,y-20,28,28,{fill:r[1],stroke:r[1],rx:4})+text(652,y+2,r[0],{size:23});});
 b+=rect(40,540,820,133,{fill:C.white})+text(64,581,'A：路径与观察方向可行；B：观察被墙遮挡。',{size:24,weight:600})+text(64,623,'叉号仅表示前沿的几何代表点，不保证可停车。',{size:23,fill:C.muted})+text(64,659,'移动路径停在确认自由区内，视线可以探向未知。',{size:23,fill:C.green});
 b+=text(40,727,'采用自由侧前沿约定；地面支撑与机器人外形需另行检查。',{size:22,fill:C.muted});
 add('exploration-frontier-viewpoint','06 / 主动感知、Frontier 与自主探索','Frontier 是边界，观察目标应是可达姿态','示意地图不代表某个项目的实验环境。',805,b);
}

// 06-2: Global region ordering, local viewing and executable motion remain separate.
{
 let b=rect(40,175,625,170,{fill:C.lightblue})+text(64,216,'全局：下一片区域值得先访问吗？',{size:26,weight:650,fill:C.blue});
 const pts=[[105,283,'A'],[249,267,'B'],[398,298,'C'],[565,265,'D']];
 b+=route('M105 283 L249 267 L398 298 L565 265',{color:C.blue,width:3});
 pts.forEach(([x,y,label])=>{b+=circle(x,y,22,C.white,C.blue)+text(x,y+8,label,{size:23,fill:C.blue,weight:650,anchor:'middle'});});
 b+=line(350,346,350,381,{color:C.green,arrow:true});
 b+=rect(40,390,625,170,{fill:C.pale})+text(64,431,'局部：在哪里看，能获得有效新信息？',{size:26,weight:650,fill:C.green});
 [136,330,525].forEach((x,i)=>{b+=`<path d="M${x} 510 L${x+64} 464 L${x+64} 547 Z" fill="${i===1?C.green:C.muted}" opacity="0.12"/>`+circle(x,510,11,i===1?C.green:C.muted)+line(x,510,x+37,501,{color:i===1?C.green:C.muted,arrow:true});});
 b+=text(300,548,'选定姿态',{size:19,fill:C.green});
 b+=line(350,561,350,596,{color:C.green,arrow:true});
 b+=rect(40,605,625,170,{fill:C.lightorange})+text(64,646,'执行：能转弯、停止并退出吗？',{size:26,weight:650,fill:C.orange});
 b+=route('M95 726 C158 661 243 773 320 708 S456 697 565 724',{color:C.orange,width:4});
 b+=rect(79,709,35,35,{fill:C.white,stroke:C.orange,rx:5})+rect(552,709,35,35,{fill:C.white,stroke:C.orange,rx:5});
 b+=rect(708,175,152,600,{fill:C.white})+text(784,219,'持续反馈',{size:24,weight:650,fill:C.green,anchor:'middle'})+lines(731,272,['地图更新','定位变化','新障碍','路径失效'],{size:23,leading:57})+route('M784 701 V593',{color:C.green,width:4})+lines(731,480,['重验关联','局部重算'],{size:23,leading:57});
 b+=text(40,829,'收益仅用于排序已通过运动学、碰撞与观测约束的候选。',{size:23,fill:C.green,weight:600});
 add('exploration-hierarchical-planning','06 / 主动感知、Frontier 与自主探索','区域顺序、观察姿态与运动轨迹分别决策','分层思想可借鉴；飞行器轨迹不能直接照搬到地面底盘。',907,b);
}

// 06-3: Record different termination reasons and fixed evaluation denominators.
{
 let b=rect(40,176,820,74,{fill:C.lightblue})+text(450,223,'候选集合为空 / 无法继续选择目标',{size:27,weight:650,fill:C.blue,anchor:'middle'});
 const rs=[['限定评估域内任务已完成','域内完成',C.green,C.pale],['时间、里程或能量预算耗尽','预算停止',C.blue,C.lightblue],['前沿仍存在，但不可达或被拒绝','探索受阻',C.orange,C.lightorange],['定位、地图或传感器状态失效','异常停止',C.muted,C.white]];
 rs.forEach((r,i)=>{const y=282+i*94;b+=rect(40,y,570,75,{fill:r[3]})+text(64,y+47,r[0],{size:24})+line(612,y+38,657,y+38,{color:r[2],arrow:true})+rect(665,y,195,75,{fill:r[3],stroke:r[2]})+text(762,y+47,r[1],{size:25,fill:r[2],weight:650,anchor:'middle'});});
 b+=rect(40,695,400,148)+text(64,738,'几何覆盖',{size:25,weight:650,fill:C.green})+lines(64,779,['已有效观测的评估单元','÷ 预先定义的可观测评估域'],{size:22,leading:35});
 b+=rect(460,695,400,148)+text(484,738,'任务成功',{size:25,weight:650,fill:C.blue})+lines(484,779,['满足目标验证条件的任务','÷ 全部规定任务'],{size:22,leading:35});
 b+=text(40,895,'不事后删掉不可达区域；“走过”也不等于“看见”。',{size:23,fill:C.muted});
 add('exploration-stopping-and-denominators','06 / 主动感知、Frontier 与自主探索','没有目标可选，不等于整个世界探索完毕','建议停止分类与评测分母；没有填入实验百分比。',973,b);
}

await fs.mkdir(out,{recursive:true});
for(const {id,svg} of figures){
 await fs.writeFile(path.join(out,id+'.svg'),svg);
 await sharp(Buffer.from(svg)).png().toFile(path.join(out,id+'.png'));
}
console.log(`Generated ${figures.length} original series figures.`);
