/* Хранилище в личном репозитории GitHub. Ключ лежит только в этом браузере.
   krug.json пишет приложение; press/ и inbox/ пишет GPT. */
const GH=(()=>{
 const g=(k,d)=>{try{return JSON.parse(localStorage.getItem('krug.gh.'+k))??d}catch{return d}},s=(k,v)=>{try{localStorage.setItem('krug.gh.'+k,JSON.stringify(v))}catch{}};
 let cfg=g('cfg',null),sha=null,etag=null,busy=false,again=false,timer=0,H=null;
 const enc=p=>p.split('/').map(encodeURIComponent).join('/');
 const b64=t=>{const b=new TextEncoder().encode(t);let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(o)};
 const un=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0)));
 async function api(p,o={}){const r=await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${enc(p)}`,{...o,cache:'no-store',headers:{Authorization:'Bearer '+cfg.tok,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...o.headers}});return r}
 const fail=r=>Object.assign(new Error('gh '+r.status),{status:r.status});
 /* эти разделы живут только на устройстве: в krug.json их нет, и это не повод для записи */
 const LOCAL=['issues'];
 /* слияние: у каждой записи свое время, побеждает свежая */
 function merge(M,R){let up=false;for(const c in R)if(M[c]){const o={...M[c]};for(const id in R[c]){const a=o[id],b=R[c][id];if(!a||(b._t||0)>(a._t||0))o[id]=b;else if((a._t||0)>(b._t||0))up=true}for(const id in o)if(!R[c][id])up=true;M[c]=o}for(const c in M)if(!LOCAL.includes(c)&&!R[c]&&Object.keys(M[c]).length)up=true;return up}
 async function pull(){const r=await api('krug.json',{headers:etag?{'If-None-Match':etag}:{}});if(r.status===304)return false;if(r.status===404){sha=null;return true}if(!r.ok)throw fail(r);etag=r.headers.get('etag');const j=await r.json();sha=j.sha;let t=j.content?un(j.content):null;if(!t){const q=await api('krug.json',{headers:{Accept:'application/vnd.github.raw+json'}});if(!q.ok)throw fail(q);t=await q.text()}const up=merge(H.M,JSON.parse(t));H.changed();return up}
 async function push(){const keep={};for(const c in H.M)if(!LOCAL.includes(c))keep[c]=H.M[c];const r=await api('krug.json',{method:'PUT',body:JSON.stringify({message:'круг: запись',content:b64(JSON.stringify(keep)),...(sha?{sha}:{})})});if(r.status===409||r.status===422){etag=null;await pull();return push2()}if(!r.ok)throw fail(r);sha=(await r.json()).content.sha;etag=null}
 let tries=0;async function push2(){if(tries++>3){tries=0;throw new Error('gh conflict')}await push();tries=0}
 async function news(){const l=await api('press');if(l.ok){const f=(await l.json()).filter(x=>/^\d{4}-\d\d-\d\d\.json$/.test(x.name)).sort((a,b)=>a.name<b.name?1:-1).slice(0,30),seen=g('nsha',{});for(const x of f.reverse()){const id=x.name.slice(0,10);if(seen[id]===x.sha&&H.M.issues[id])continue;const r=await api('press/'+x.name,{headers:{Accept:'application/vnd.github.raw+json'}});if(r.ok)try{const v=JSON.parse(await r.text());if(Array.isArray(v.items)){H.M.issues={...H.M.issues,[id]:v};seen[id]=x.sha}}catch{}}s('nsha',seen);H.changed()}
  const q=await api('inbox');if(q.ok)for(const x of(await q.json()).filter(x=>x.name.endsWith('.json'))){if(H.applied(x.name))continue;const r=await api('inbox/'+x.name,{headers:{Accept:'application/vnd.github.raw+json'}});if(r.ok)try{H.apply(x.name,JSON.parse(await r.text()))}catch{H.note('Файл от GPT не прочитался: '+x.name)}}}
 async function run(dirty,full){if(!cfg)return;if(busy){again=again||dirty||true;return}busy=true;try{const up=await pull();if(dirty||up){await push2()}if(full)await news();H.note('')}catch(e){H.note(e.status===401?'Ключ GitHub больше не действует. Подключи новый во вкладке «Слава».':e.status===403||e.status===404?'GitHub не пускает: проверь имя репозитория и права ключа.':'Нет связи. Записи сохранены здесь и уйдут позже.');if(dirty)timer=timer||setTimeout(()=>{timer=0;run(true)},30000)}busy=false;if(again){again=false;setTimeout(()=>run(true),500)}}
 return{on:()=>!!cfg,repo:()=>cfg?.repo,key:()=>cfg?.tok,
  start(h){H=h;run(false,true);let n=0;setInterval(()=>{if(!document.hidden)run(false,++n%5===0)},60000);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(timer){clearTimeout(timer);timer=0;run(true)}}else run(false,true)})},
  save(){if(!cfg)return;clearTimeout(timer);timer=setTimeout(()=>{timer=0;run(true)},5000)},
  async connect(repo,tok,h){H=h||H;cfg={repo:repo.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\/$/,''),tok:tok.trim()};etag=sha=null;const r=await fetch('https://api.github.com/repos/'+cfg.repo,{cache:'no-store',headers:{Authorization:'Bearer '+cfg.tok}}).catch(()=>null);if(!r||!r.ok){const st=r?.status;cfg=g('cfg',null);throw Object.assign(new Error(),{status:st})}const j=await r.json();if(!j.private){cfg=g('cfg',null);throw Object.assign(new Error(),{pub:1})}s('cfg',cfg);await run(true,true)},
  off(){cfg=null;s('cfg',null)},
  async putImg(id,blob){const b=new Uint8Array(await blob.arrayBuffer());let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));const r=await api(`photos/${id}.jpg`,{method:'PUT',body:JSON.stringify({message:'круг: картинка',content:btoa(o)})});if(!r.ok)throw fail(r)},
  async getImg(id){const r=await api(`photos/${id}.jpg`,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw fail(r);return URL.createObjectURL(new Blob([await r.arrayBuffer()],{type:'image/jpeg'}))},
  merge}})();
