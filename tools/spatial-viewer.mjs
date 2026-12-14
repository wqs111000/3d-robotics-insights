// Small orthographic 3D renderer: no dependencies, network, WebGL or arbitrary code.
const E=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bad=m=>{throw Error('Spatial report: '+m)};
const object=(x,keys)=>{if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!keys.includes(k)))bad('Unexpected fields');return x};
const number=(x,min,max)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)bad('Invalid number');return x};
const integer=(x,min,max)=>{number(x,min,max);if(!Number.isInteger(x))bad('Expected integer');return x};
const text=(x,max)=>{if(typeof x!=='string'||!x.trim()||x.length>max)bad('Invalid text');return x.trim()};
const array=(x,min,max)=>{if(!Array.isArray(x)||x.length<min||x.length>max)bad('Invalid array length');return x};
const xyz=x=>array(x,3,3).map(v=>number(v,-1000,1000));
const angle=x=>array(x,3,3).map(v=>number(v,-180,180));
const cell=(x,w,h)=>{array(x,2,2);return [integer(x[0],0,w-1),integer(x[1],0,h-1)]};
export const spatialKinds=['frames','trajectory','pathfinding','arm','pointcloud'];
export function validateSpatial(raw){
 const d=object(raw,['version','title','kind','note','data']);
 if(d.version!==1||!spatialKinds.includes(d.kind))bad('Unsupported version or kind');
 const result={version:1,title:text(d.title,160),kind:d.kind,note:text(d.note,600)};
 let a=d.data;
 if(d.kind==='frames'){
  object(a,['translation','rotation','point']);
  a={translation:xyz(a.translation),rotation:angle(a.rotation),point:xyz(a.point)};
 }else if(d.kind==='trajectory'){
  object(a,['poses','reference']);
  a={poses:array(a.poses,2,256).map(xyz),...(a.reference===undefined?{}:{reference:array(a.reference,2,256).map(xyz)})};
 }else if(d.kind==='pathfinding'){
  object(a,['grid','start','goal']);
  const grid=array(a.grid,2,24);
  const w=typeof grid[0]==='string'?grid[0].length:0;
  if(w<2||w>24||grid.some(r=>typeof r!=='string'||r.length!==w||!/^[01]+$/.test(r)))bad('Invalid occupancy grid');
  const start=cell(a.start,w,grid.length),goal=cell(a.goal,w,grid.length);
  if(grid[start[1]][start[0]]!=='0'||grid[goal[1]][goal[0]]!=='0')bad('Start and goal must be free cells');
  a={grid,start,goal};
 }else if(d.kind==='arm'){
  object(a,['lengths','baseHeight','poses']);
  const lengths=array(a.lengths,2,2).map(v=>number(v,0.05,5));
  a={lengths,baseHeight:number(a.baseHeight,0,5),poses:array(a.poses,2,120).map(angle)};
 }else{
  object(a,['points']);
  a={points:array(a.points,2,512).map(xyz)};
 }
 return {...result,data:a};
}

const rad=a=>a*Math.PI/180;
const add=(a,b)=>a.map((v,i)=>v+b[i]);
export function transformPoint(p,t,r){
 const [x,y,z]=r.map(rad),[a,b,c]=p;
 const p1=[a,Math.cos(x)*b-Math.sin(x)*c,Math.sin(x)*b+Math.cos(x)*c];
 const p2=[Math.cos(y)*p1[0]+Math.sin(y)*p1[2],p1[1],-Math.sin(y)*p1[0]+Math.cos(y)*p1[2]];
 return add([Math.cos(z)*p2[0]-Math.sin(z)*p2[1],Math.sin(z)*p2[0]+Math.cos(z)*p2[1],p2[2]],t);
}
export function armFK(lengths,h,q){
 const [yaw,a,b]=q.map(rad),[l1,l2]=lengths;
 const project=(r,z)=>[r*Math.cos(yaw),r*Math.sin(yaw),z+h];
 return [[0,0,0],[0,0,h],project(l1*Math.cos(a),l1*Math.sin(a)),project(l1*Math.cos(a)+l2*Math.cos(a+b),l1*Math.sin(a)+l2*Math.sin(a+b))];
}
export function trajectoryLength(poses){return poses.slice(1).reduce((s,p,i)=>s+Math.hypot(...p.map((v,j)=>v-poses[i][j])),0)}

// Deterministic four-connected A*, unit edge costs, Manhattan heuristic.
export function aStar(grid,start,goal){
 const w=grid[0].length,h=grid.length,key=([x,y])=>y*w+x,xy=k=>[k%w,Math.floor(k/w)],s=key(start),g=key(goal);
 const heuristic=k=>{const p=xy(k);return Math.abs(p[0]-goal[0])+Math.abs(p[1]-goal[1])};
 const open=new Set([s]),closed=new Set(),distance=new Map([[s,0]]),parents=new Map(),expanded=[];
 while(open.size){
  const cur=[...open].sort((a,b)=>distance.get(a)+heuristic(a)-distance.get(b)-heuristic(b)||heuristic(a)-heuristic(b)||a-b)[0];
  open.delete(cur);if(closed.has(cur))continue;closed.add(cur);expanded.push(xy(cur));
  if(cur===g){const path=[];for(let k=g;;k=parents.get(k)){path.push(xy(k));if(k===s)break}return {expanded,path:path.reverse()}}
  const [x,y]=xy(cur);
  for(const [nx,ny] of [[x+1,y],[x,y+1],[x-1,y],[x,y-1]]){
   if(nx<0||ny<0||nx>=w||ny>=h||grid[ny][nx]!=='0')continue;
   const k=key([nx,ny]),cost=distance.get(cur)+1;
   if(closed.has(k)||cost>=(distance.get(k)??Infinity))continue;
   distance.set(k,cost);parents.set(k,cur);open.add(k);
  }
 }
 return {expanded,path:[]};
}

const palette={x:'#bd5149',y:'#36815e',z:'#3e70b1',main:'#257f62',ref:'#b87936',grid:'#dae4de',dark:'#294238',wall:'#889c95',search:'#a9d8e7',path:'#15805f',point:'#597d91'};
const fmt=x=>Number(x.toFixed(3)).toString();
const metric=p=>'('+p.map(fmt).join(', ')+') m';
const origin=[0,0,0];
function line(a,b,color=palette.main,width=1.5,dash=''){return {type:'line',a,b,color,width,dash}}
function dot(p,color=palette.main,r=3){return {type:'dot',p,color,r}}
function label(p,t,color=palette.dark){return {type:'label',p,t,color}}
function poly(points,color=palette.main,width=2,dash=''){return points.slice(1).map((b,i)=>line(points[i],b,color,width,dash))}
function axes(t,r,s,prefix){
 return [[s,0,0],[0,s,0],[0,0,s]].flatMap((p,i)=>{
  const q=transformPoint(p,t,r),name=['X','Y','Z'][i],color=palette[name.toLowerCase()];
  return [line(t,q,color,2.7),dot(q,color,2.4),label(q,prefix+name,color)];
 });
}
function planeCell(x,y,color){
 return {type:'face',points:[[x,y,0],[x+1,y,0],[x+1,y+1,0],[x,y+1,0]],color};
}
function centerCell(p,z=0.04){return [p[0]+0.5,p[1]+0.5,z]}
function boxLines(x,y){
 const b=[[x,y,0],[x+1,y,0],[x+1,y+1,0],[x,y+1,0]],t=b.map(p=>[p[0],p[1],0.55]);
 return [...poly([...b,b[0]],palette.wall,1),...poly([...t,t[0]],palette.wall,1.5),...b.map((p,i)=>line(p,t[i],palette.wall,1))];
}
export function makeModel(d){
 const a=d.data;
 if(d.kind==='frames'){
  const s=Math.max(0.5,Math.hypot(...a.translation)*0.35,Math.hypot(...a.point)*0.6);
  const bounds=[origin,a.translation,...[origin,a.translation].flatMap(p=>[add(p,[s,s,s]),add(p,[-s,-s,-s])]),add(a.translation,[Math.hypot(...a.point),Math.hypot(...a.point),Math.hypot(...a.point)]),add(a.translation,[-Math.hypot(...a.point),-Math.hypot(...a.point),-Math.hypot(...a.point)])];
  return {count:1,bounds,make:state=>{
   const r=[a.rotation[0],a.rotation[1],state.turn],p=transformPoint(a.point,a.translation,r);
   return {shapes:[...axes(origin,[0,0,0],s,'W'),...axes(a.translation,r,s,'B'),line(origin,a.translation,palette.ref,1.3,'5 4'),line(a.translation,p,palette.main,2,'4 3'),dot(p,palette.main,4),label(p,'P'),dot(origin,palette.dark,3),dot(a.translation,palette.dark,3)],status:'RzRyRx；局部点 '+metric(a.point)+' → 世界点 '+metric(p)+'；偏航 '+state.turn+'°'};
  }};
 }
 if(d.kind==='trajectory'){
  const {poses,reference}=a;
  return {count:poses.length,bounds:[...poses,...(reference||[]),origin],make:state=>{
   const i=state.step,p=poses[i],span=trajectoryLength(poses.slice(0,i+1)),total=trajectoryLength(poses);
   return {shapes:[...(reference?poly(reference,palette.ref,1.6,'5 4'):[]),...poly(poses,'#c0d7ca',2),...poly(poses.slice(0,i+1),palette.main,3),dot(poses[0],palette.dark,4),dot(poses.at(-1),palette.ref,4),dot(p,palette.main,5),label(poses[0],'起点'),label(poses.at(-1),'终点'),label(p,'当前')],status:'采样 '+(i+1)+' / '+poses.length+'；位置 '+metric(p)+'；累计弧长 '+fmt(span)+' / '+fmt(total)+' m'};
  }};
 }
 if(d.kind==='pathfinding'){
  const {grid,start,goal}=a,search=aStar(grid,start,goal),w=grid[0].length,h=grid.length;
  const base=grid.flatMap((r,y)=>Array.from(r,(v,x)=>[planeCell(x,y,v==='1'?'#d3ddd8':'#f4f7f4'),...(v==='1'?boxLines(x,y):[])])).flat();
  const count=search.expanded.length+Math.max(1,search.path.length);
  return {count,bounds:[[0,0,0],[w,h,0.55]],make:state=>{
   const seen=search.expanded.slice(0,Math.min(state.step+1,search.expanded.length)),done=state.step>=search.expanded.length,route=done?search.path.slice(0,state.step-search.expanded.length+1):[];
   const shapes=[...base,...seen.map(([x,y])=>planeCell(x,y,palette.search)),...poly(route.map(p=>centerCell(p,0.11)),palette.path,3),dot(centerCell(start),palette.main,4),dot(centerCell(goal),palette.ref,4),label(centerCell(start,0.2),'S'),label(centerCell(goal,0.2),'G')];
   if(route.length)shapes.push(dot(centerCell(route.at(-1),0.12),palette.path,4));
   return {shapes,status:'A* 四邻域；展开 '+seen.length+' / '+search.expanded.length+' 个节点；'+(done?(search.path.length?'最短路径 '+(search.path.length-1)+' 步；回放 '+route.length+' / '+search.path.length:'无可达路径'):'搜索回放')};
  }};
 }
 if(d.kind==='arm'){
  const {lengths,baseHeight,poses}=a,reach=lengths[0]+lengths[1],workspace=[];
  for(let yaw=0;yaw<360;yaw+=45)for(let s=-45;s<=90;s+=45)for(let e=-90;e<=90;e+=45)workspace.push(armFK(lengths,baseHeight,[yaw,s,e]).at(-1));
  const tips=poses.map(q=>armFK(lengths,baseHeight,q).at(-1));
  return {count:poses.length,bounds:[[-reach,-reach,baseHeight-reach],[reach,reach,baseHeight+reach],origin],make:state=>{
   const q=state.joints||poses[state.step],p=armFK(lengths,baseHeight,q);
   return {shapes:[...workspace.map(p=>dot(p,'#c3d5cc',1.7)),...poly(tips,palette.ref,1.4,'5 4'),...poly(p,palette.main,4),...p.map(v=>dot(v,palette.dark,4)),dot(p.at(-1),palette.ref,5),label(p.at(-1),'TCP')],status:'关节角 '+q.map(fmt).join('°, ')+'°；TCP '+metric(p.at(-1))+'；浅色点为离散工作空间采样'};
  }};
 }
 const points=a.points,lo=Math.min(...points.map(p=>p[2])),hi=Math.max(...points.map(p=>p[2]));
 return {count:1,bounds:points,make:()=>({shapes:points.map(p=>dot(p,['#386fa4','#27896d','#af783e'][Math.min(2,Math.floor(3*(p[2]-lo)/Math.max(1e-9,hi-lo)))]||palette.point,2.4)),status:points.length+' 个三维点；颜色按相对高度分组；单位 m'})};
}

function initial(d,m){return {yaw:35,pitch:28,step:m.count-1,turn:d.kind==='frames'?d.data.rotation[2]:0,joints:null}}
function project(bounds,yaw,pitch){
 const mid=[0,1,2].map(j=>(Math.min(...bounds.map(p=>p[j]))+Math.max(...bounds.map(p=>p[j])))/2);
 const radius=Math.max(0.1,...bounds.map(p=>Math.hypot(...p.map((v,i)=>v-mid[i]))));
 const scale=126/radius,a=rad(yaw),b=rad(pitch);
 return p=>{const [x,y,z]=p.map((v,i)=>v-mid[i]),u=Math.cos(a)*x-Math.sin(a)*y,v=Math.sin(a)*x+Math.cos(a)*y;return [240+u*scale,154+(Math.sin(b)*v-Math.cos(b)*z)*scale,Math.cos(b)*v+Math.sin(b)*z]};
}
function svg(d,m,state){
 const {shapes,status}=m.make(state),P=project(m.bounds,state.yaw,state.pitch);
 const pair=p=>P(p).slice(0,2).map(fmt).join(',');
 const depth=s=>s.type==='dot'?P(s.p)[2]:0;
 // Ground and search cells first, lines above them, point samples depth-sorted, labels last.
 const shapesOrdered=[...shapes.filter(s=>s.type==='face'),...shapes.filter(s=>s.type==='line'),...shapes.filter(s=>s.type==='dot').sort((a,b)=>depth(a)-depth(b)),...shapes.filter(s=>s.type==='label')];
 const body=shapesOrdered.map(s=>{
  if(s.type==='face')return '<polygon points="'+s.points.map(pair).join(' ')+'" fill="'+s.color+'" stroke="#d0ddd5" stroke-width=".6"/>';
  if(s.type==='line'){const a=P(s.a),b=P(s.b);return '<line x1="'+fmt(a[0])+'" y1="'+fmt(a[1])+'" x2="'+fmt(b[0])+'" y2="'+fmt(b[1])+'" stroke="'+s.color+'" stroke-width="'+s.width+'" stroke-linecap="round"'+(s.dash?' stroke-dasharray="'+s.dash+'"':'')+'/>'}
  const [x,y]=P(s.p);
  if(s.type==='dot')return '<circle cx="'+fmt(x)+'" cy="'+fmt(y)+'" r="'+s.r+'" fill="'+s.color+'"/>';
  return '<text x="'+fmt(x+5)+'" y="'+fmt(y-6)+'" fill="'+s.color+'" font-size="12" paint-order="stroke" stroke="white" stroke-width="2">'+E(s.t)+'</text>';
 }).join('');
 return {html:'<svg class="spatial-svg" viewBox="0 0 480 308" role="img" aria-label="'+E(d.title)+'；正交投影"><rect x="0.5" y="0.5" width="479" height="307" rx="8" fill="#f7faf8" stroke="#dce4da"/>'+body+'</svg>',status};
}
export function renderSpatial(raw){
 const d=validateSpatial(raw),m=makeModel(d),s=svg(d,m,initial(d,m));
 const description={frames:'世界坐标 W、局部坐标 B；红 X、绿 Y、蓝 Z。',trajectory:'绿色估计轨迹；棕色虚线为参考轨迹（若提供）。',pathfinding:'灰色障碍；浅蓝展开节点；绿色最终路线；S 起点，G 终点。',arm:'绿色连杆；棕色虚线为离散末端轨迹；浅色点为采样工作空间。',pointcloud:'蓝、绿、棕依次表示相对高度；不含纹理或表面网格。'}[d.kind];
 return '<figure class="report-rich spatial-report" data-rich-component="spatial" data-spatial-kind="'+d.kind+'" data-spatial-config="'+E(JSON.stringify(d))+'"><figcaption>'+E(d.title)+'</figcaption><p class="rich-note">'+E(d.note)+'</p><div class="spatial-static">'+s.html+'<p class="spatial-status">'+E(s.status)+'</p></div><div class="spatial-live" hidden></div><p class="rich-note">'+E(description)+' 静态图保留于 PDF；交互仅在点击后加载。</p><button type="button" class="spatial-launch" hidden aria-expanded="false">启动三维交互</button><p class="spatial-error" role="status" hidden></p></figure>';
}

const control=(name,label,min,max,value)=>'<label>'+label+' <input type="range" data-control="'+name+'" min="'+min+'" max="'+max+'" step="'+(name==='turn'||name.startsWith('joint')?'any':'1')+'" value="'+value+'"><output data-value="'+name+'">'+value+'</output></label>';
export function mountSpatial(root){
 const d=validateSpatial(JSON.parse(root.dataset.spatialConfig)),m=makeModel(d),state=initial(d,m),live=root.querySelector('.spatial-live');
 let timer=null,observer=null,disposed=false;
 const animated=m.count>1,playing=()=>timer!==null;
 live.innerHTML='<div class="spatial-view"></div><p class="spatial-status" aria-live="off"></p><div class="spatial-controls">'+control('yaw','视角方位',-180,180,state.yaw)+control('pitch','视角俯仰',-85,90,state.pitch)+(d.kind==='frames'?control('turn','局部偏航',-180,180,state.turn):'')+(animated?control('step','回放帧',0,m.count-1,state.step):'')+(d.kind==='arm'?['底座偏航','肩关节','肘关节'].map((label,i)=>control('joint'+i,label,-180,180,d.data.poses[state.step][i])).join(''):'')+'<div class="spatial-actions">'+(animated?'<button type="button" data-action="play">播放</button>':'')+'<button type="button" data-action="reset">重置</button><button type="button" data-action="top">俯视</button></div></div>';
 const q=s=>live.querySelector(s),input=n=>q('[data-control="'+n+'"]'),out=n=>q('[data-value="'+n+'"]');
 const draw=()=>{
  if(disposed)return;
  const s=svg(d,m,state);q('.spatial-view').innerHTML=s.html;q('.spatial-status').textContent=s.status;
  for(const n of ['yaw','pitch','turn','step'])if(input(n)){input(n).value=state[n];out(n).textContent=n==='step'?String(state[n]+1)+' / '+m.count:fmt(state[n])+'°'}
  if(d.kind==='arm'){const angles=state.joints||d.data.poses[state.step];angles.forEach((v,i)=>{input('joint'+i).value=v;out('joint'+i).textContent=fmt(v)+'°'})}
 };
 const stop=()=>{if(timer!==null){clearInterval(timer);timer=null}if(q('[data-action="play"]'))q('[data-action="play"]').textContent='播放'};
 const advance=()=>{if(document.hidden||state.step>=m.count-1){stop();return}state.step++;state.joints=null;draw();if(state.step>=m.count-1)stop()};
 for(const element of live.querySelectorAll('[data-control]')){
  element.addEventListener('input',()=>{
   stop();const n=element.dataset.control,v=Number(element.value);
   if(n.startsWith('joint')){state.joints=[...(state.joints||d.data.poses[state.step])];state.joints[Number(n.slice(5))]=v}else{state[n]=v;if(n==='step')state.joints=null}draw();
  });
 }
 if(animated)q('[data-action="play"]').addEventListener('click',()=>{if(playing()){stop();return}if(state.step>=m.count-1)state.step=0;state.joints=null;draw();q('[data-action="play"]').textContent='暂停';timer=setInterval(advance,120)});
 q('[data-action="reset"]').addEventListener('click',()=>{stop();Object.assign(state,initial(d,m));draw()});
 q('[data-action="top"]').addEventListener('click',()=>{stop();state.yaw=0;state.pitch=90;draw()});
 const visibility=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',visibility);
 if(typeof IntersectionObserver!=='undefined'){observer=new IntersectionObserver(entries=>{if(entries.some(e=>!e.isIntersecting))stop()});observer.observe(root)}
 live.hidden=false;root.querySelector('.spatial-static').hidden=true;draw();
 return ()=>{disposed=true;stop();observer?.disconnect();document.removeEventListener('visibilitychange',visibility);live.hidden=true;live.replaceChildren();root.querySelector('.spatial-static').hidden=false};
}
