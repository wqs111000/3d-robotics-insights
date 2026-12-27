'use strict';
(async () => {
 const form=document.querySelector('.full-search');
 const input=form.elements.q;
 const buttons=[...document.querySelectorAll('#scope button')];
 const status=document.querySelector('#matches');
 const output=document.querySelector('#results');
 const params=new URLSearchParams(location.search);
 input.value=params.get('q')||'';
 let kind=buttons.find(b=>b.dataset.kind===params.get('kind'))?.dataset.kind||'';
 let docs;
 function render() {
   for(const b of buttons) {
     const selected=b.dataset.kind===kind;
     b.classList.toggle('active',selected);
     b.setAttribute('aria-pressed',String(selected));
   }
   if(!docs)return;
   const words=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
   const hits=[];
   for(const d of docs) {
     if(kind && d.kind!==kind) continue;
     const title=d.title.toLowerCase(), intro=d.keywords.toLowerCase(), body=d.text.toLowerCase();
     if(!words.every(w=>title.includes(w)||intro.includes(w)||body.includes(w)))continue;
     const score=words.reduce((s,w)=>s+(title.includes(w)?5:intro.includes(w)?2:1),0);
     const at=words.map(w=>body.indexOf(w)).find(i=>i>=0)??0;
     hits.push({d,score,start:Math.max(0,at-35)});
   }
   status.textContent=hits.length?`找到 ${hits.length} 篇`:'没有匹配的文章，试试减少关键词或切换到全部。';
   output.replaceChildren(...hits.sort((a,b)=>b.score-a.score).map(({d,start})=>{
     const a=document.createElement('a'), title=document.createElement('strong'), desc=document.createElement('small');
     a.className='paper-row';
     a.href='../'+d.route;
     title.textContent=d.kind+' · '+d.title;
     desc.textContent=(start?'…':'')+d.text.slice(start,start+130)+'…';
     a.append(title,desc);
     return a;
   }));
 }
 function update(){
   const u=new URL(location.href);
   for(const [k,v] of Object.entries({q:input.value.trim(),kind})) {
     if(v)u.searchParams.set(k,v);else u.searchParams.delete(k);
   }
   history.replaceState(null,'',u);
   render();
 }
 form.addEventListener('submit',e=>{e.preventDefault();update();});
 input.addEventListener('input',update);
 for(const b of buttons)b.addEventListener('click',()=>{kind=b.dataset.kind;update();});
 render();
 status.textContent='正在读取站内索引…';
 try {
   const res=await fetch('index.json');
   if(!res.ok)throw Error(res.status);
   docs=await res.json();
   render();
 } catch {
   status.textContent='索引暂时无法加载，请刷新重试，或从上方进入研究专题。';
 }
})();
