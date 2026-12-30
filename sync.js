/* Хранилище в личном репозитории GitHub. Ключ лежит только в этом браузере.
   krug.json пишет приложение; press/ и inbox/ пишет GPT. */
const GH=(()=>{
 const g=(k,d)=>{try{return JSON.parse(localStorage.getItem('krug.gh.'+k))??d}catch{return d}},s=(k,v)=>{try{localStorage.setItem('krug.gh.'+k,JSON.stringify(v))}catch{}};
 let cfg=g('cfg',null),sha=null,etag=null,busy=false,again=false,timer=0,H=null;
 const enc=p=>p.split('/').map(encodeURIComponent).join('/');
 const b64=t=>{const b=new TextEncoder().encode(t);let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(o)};
 const un=t=>new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g,'')),c=>c.charCodeAt(0)));
 /* телефон может усыпить страницу посреди запроса: без предела ожидания синхронизация зависла бы */
 async function api(p,o={}){const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),25000);try{return await api0(p,{...o,signal:ac.signal})}finally{clearTimeout(tm)}}
 async function api0(p,o={}){const r=await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${enc(p)}`,{...o,cache:'no-store',headers:{Authorization:'Bearer '+cfg.tok,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...o.headers}});return r}
 const fail=r=>Object.assign(new Error('gh '+r.status),{status:r.status});
 /* эти разделы живут только на устройстве: в krug.json их нет, и это не повод для записи */
 const LOCAL=['issues'];
 /* слияние: у каждой записи свое время, побеждает свежая. День сливается по полям:
    вода с телефона не должна стирать сон, вписанный на маке */
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function mergeDay(a,b){const f=(x,k)=>x._f?(x._f[k]??(k in x?1:0)):(k in x?x._t||1:0),nw=(a._t||0)>(b._t||0)?a:b,o={},F={};for(const k of new Set([...Object.keys(b),...Object.keys(a),...Object.keys(b._f||{}),...Object.keys(a._f||{})])){if(k==='_t'||k==='_f')continue;const p=f(a,k),q=f(b,k),z=p===q?nw:p>q?a:b;if(k in z)o[k]=z[k];F[k]=Math.max(p,q)}o._f=F;o._t=Math.max(a._t||0,b._t||0);return same(o,b)?b:o}
 function merge(M,R){let up=false;for(const c in R)if(M[c]){const o={...M[c]};for(const id in R[c]){const a=o[id],b=R[c][id];if(!a)o[id]=b;else if(same(a,b))continue;else if(c==='days'){o[id]=mergeDay(a,b);if(o[id]!==b)up=true}else if((b._t||0)>(a._t||0))o[id]=b;else if((a._t||0)>(b._t||0))up=true}for(const id in o)if(!R[c][id])up=true;M[c]=o}for(const c in M)if(!LOCAL.includes(c)&&!R[c]&&Object.keys(M[c]).length)up=true;return up}
 async function pull(){const r=await api('krug.json',{headers:etag?{'If-None-Match':etag}:{}});if(r.status===304)return false;if(r.status===404){sha=null;return true}if(!r.ok)throw fail(r);etag=r.headers.get('etag');const j=await r.json();sha=j.sha;let t=j.content?un(j.content):null;if(!t){const q=await api('krug.json',{headers:{Accept:'application/vnd.github.raw+json'}});if(!q.ok)throw fail(q);t=await q.text()}const up=merge(H.M,JSON.parse(t));H.changed();return up}
 async function push(){const keep={};for(const c in H.M)if(!LOCAL.includes(c))keep[c]=H.M[c];const r=await api('krug.json',{method:'PUT',body:JSON.stringify({message:'круг: запись',content:b64(JSON.stringify(keep)),...(sha?{sha}:{})})});if(r.status===409||r.status===422){etag=null;await pull();return push2()}if(!r.ok)throw fail(r);sha=(await r.json()).content.sha;etag=null}
 let tries=0;async function push2(){if(tries++>3){tries=0;throw new Error('gh conflict')}await push();tries=0}
 async function news(){const l=await api('press');if(l.ok){const f=(await l.json()).filter(x=>/^\d{4}-\d\d-\d\d\.json$/.test(x.name)).sort((a,b)=>a.name<b.name?1:-1).slice(0,30),seen=g('nsha',{});for(const x of f.reverse()){const id=x.name.slice(0,10);if(seen[id]===x.sha&&H.M.issues[id])continue;const r=await api('press/'+x.name,{headers:{Accept:'application/vnd.github.raw+json'}});if(r.ok)try{const v=JSON.parse(await r.text());if(Array.isArray(v.items)){H.M.issues={...H.M.issues,[id]:v};seen[id]=x.sha}}catch{}}s('nsha',seen);H.changed()}
  const q=await api('inbox');if(q.ok)for(const x of(await q.json()).filter(x=>x.name.endsWith('.json'))){if(H.applied(x.name))continue;const r=await api('inbox/'+x.name,{headers:{Accept:'application/vnd.github.raw+json'}});if(r.ok)try{H.apply(x.name,JSON.parse(await r.text()))}catch{H.note('Файл от GPT не прочитался: '+x.name)}}}
 /* «есть неотправленное» переживает закрытие приложения */
 let ver=0,at=g('at',0),err='';const st=()=>H?.status?.();
 async function run(dirty,full){if(!cfg)return;if(dirty)s('dirty',1);if(busy){again=true;return}busy=true;const v=ver;st();
  try{const up=await pull();if(up||g('dirty',0)){await push2();if(v===ver)s('dirty',0)}if(full)await news();err='';at=Date.now();s('at',at)}
  catch(e){err=e.status===401?'Ключ GitHub больше не действует. Подключи новый.':e.status===403||e.status===404?'GitHub не пускает: проверь имя репозитория и права ключа.':'Нет связи. Записи сохранены здесь и уйдут, как только она появится.';if(g('dirty',0)&&!timer)timer=setTimeout(()=>{timer=0;run(false)},15000)}
  busy=false;st();if(again){again=false;setTimeout(()=>run(false),500)}}
 return{on:()=>!!cfg,repo:()=>cfg?.repo,key:()=>cfg?.tok,
  status:()=>({busy,at,err,dirty:!!g('dirty',0)}),now:()=>run(false,true),
  start(h){H=h;run(false,true);let n=0;setInterval(()=>{if(!document.hidden)run(false,++n%8===0)},20000);const wake=()=>{if(!document.hidden)run(false,true)};document.addEventListener('visibilitychange',()=>{if(document.hidden){if(timer){clearTimeout(timer);timer=0;run(false)}}else wake()});addEventListener('pageshow',e=>{if(e.persisted)wake()});addEventListener('online',wake)},
  save(){if(!cfg)return;ver++;s('dirty',1);st();clearTimeout(timer);timer=setTimeout(()=>{timer=0;run(false)},1500)},
  async connect(repo,tok,h){H=h||H;cfg={repo:repo.trim().replace(/^https?:\/\/github\.com\//,'').replace(/\/$/,''),tok:tok.trim()};etag=sha=null;const r=await fetch('https://api.github.com/repos/'+cfg.repo,{cache:'no-store',headers:{Authorization:'Bearer '+cfg.tok}}).catch(()=>null);if(!r||!r.ok){const st=r?.status;cfg=g('cfg',null);throw Object.assign(new Error(),{status:st})}const j=await r.json();if(!j.private){cfg=g('cfg',null);throw Object.assign(new Error(),{pub:1})}const q=await api('krug.json',{headers:{Accept:'application/vnd.github.raw+json'}}).catch(()=>null);if(q&&q.ok){const R=JSON.parse(await q.text());for(const c of['me','habits','goals'])for(const id in R[c]||{})if(H.M[c]?.[id])H.M[c]={...H.M[c],[id]:R[c][id]};for(const d in R.days||{}){const a=H.M.days[d],b=R.days[d];if(a){const o={...a,...b};delete o._f;if(b._f)o._f=b._f;o._t=Math.max(a._t||0,b._t||0);H.M.days={...H.M.days,[d]:o}}}}
   s('cfg',cfg);s('dirty',1);await run(true,true);if(err){const m=err;throw Object.assign(new Error(m),{msg:m})}},
  off(){cfg=null;s('cfg',null)},
  async putFile(p,blob){const b=new Uint8Array(await blob.arrayBuffer());let o='';for(let i=0;i<b.length;i+=8192)o+=String.fromCharCode(...b.subarray(i,i+8192));const r=await api0(p,{method:'PUT',body:JSON.stringify({message:'круг: файл',content:btoa(o)})});if(r.status===422)return;if(r.status===409){await new Promise(z=>setTimeout(z,1500));return this.putFile(p,blob)}if(!r.ok)throw fail(r)},
  async getFile(p){if(!cfg)throw new Error('off');const r=await api(p,{headers:{Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw fail(r);const x=p.split('.').pop();return new Blob([await r.arrayBuffer()],{type:{jpg:'image/jpeg',m4a:'audio/mp4',webm:'audio/webm',mp3:'audio/mpeg',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',wav:'audio/wav'}[x]||''})},
  async delFile(p){const r=await api(p);if(r.status===404)return;if(!r.ok)throw fail(r);const j=await r.json(),d=await api(p,{method:'DELETE',body:JSON.stringify({message:'круг: выброшено',sha:j.sha})});if(!d.ok&&d.status!==404)throw fail(d)},
  merge}})();
