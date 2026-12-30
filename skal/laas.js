/* Låser siden op. Alt indhold ligger krypteret (AES-GCM) i mappen d/. Kodeordet laver en nøgle (PBKDF2), som åbner den egentlige nøgle.
   Når siden er låst op, skrives appen ind i dokumentet, og herfra får den sine data og billeder: /_blob/<id>, img/<navn>.jpg og de filer, den henter med fetch. */
(()=>{
const $=i=>document.getElementById(i),C=JSON.parse($('c').textContent),KEY='familie.noegle',SKIFT='familie.skift',un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),net=window.fetch.bind(window);
const say=(t,e)=>{$('s').textContent=t;$('s').className=e?'e':''},stop=t=>{$('k').hidden=true;$('i').textContent=t};
const mem={get(){try{return localStorage.getItem(KEY)}catch(e){return null}},set(v){try{v?localStorage.setItem(KEY,v):localStorage.removeItem(KEY)}catch(e){}}};
if(!window.isSecureContext||!window.crypto?.subtle||!window.DecompressionStream||!window.CSS?.supports('color','light-dark(#000,#fff)'))return stop('Din browser er for gammel til at vise siden. Opdater telefonen eller computeren, eller prøv en anden enhed.');

const aes=(raw,u)=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,u),open=(k,b)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12)},k,b.subarray(12));
/* store og små bogstaver og ekstra mellemrum er lige meget. faelles.mjs gør det samme */
const plain=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
async function fromWord(w){
  const b=await crypto.subtle.importKey('raw',new TextEncoder().encode(plain(w)),'PBKDF2',false,['deriveKey']);
  const k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:un(C.salt),iterations:C.n},b,{name:'AES-GCM',length:256},false,['decrypt']);
  /* et kodeord åbner enten hele appen eller udgaven til én side af familien */
  let no;for(const [f,l] of Object.entries({'app.laast':C.laas,...C.sider}))try{return[f,new Uint8Array(await open(k,un(l)))]}catch(e){no=e}throw no}

const later=ms=>new Promise(y=>setTimeout(y,ms));
/* bag ? står en version, der skifter med indholdet, så en fil, browseren har i forvejen, er altid den rigtige */
async function file(u,key,cache='force-cache',set){
  for(let i=0;;i++){let r;try{r=await net(u,{cache})}catch(e){if(i>2)throw Error('net');await later(600*(i+1));continue}
    if(r.ok){const l=new Uint8Array(await r.arrayBuffer());set?.(l);const b=new Uint8Array(await open(key,l));return b.subarray(2+b[0]*256+b[1])} /* først står filens sti */
    if(r.status===404)throw Error('404');if(i>2)throw Error('net');await later(600*(i+1))}}
const unzip=async b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

/* filens første 12 byte er nye, hver gang den bliver låst igen. Appen (telefon.js) bruger dem til at se, om der er kommet en nyere udgave */
const maerkeAf=b=>btoa(String.fromCharCode(...b.subarray(0,12)));
async function enter(f,raw){const b=await file(f,await aes(raw,['decrypt']),'no-cache',l=>window.slaegtUdgave={mit:maerkeAf(l),
  nu:async()=>{const r=await net(f,{cache:'no-store',headers:{Range:'bytes=0-11'}});return r.ok?maerkeAf(new Uint8Array(await r.arrayBuffer())):''},husket:()=>!!mem.get()});run(JSON.parse(await unzip(b)))}

/* ---------- som app på telefonen ---------- */
/* Android spørger her, om siden må installeres. Appen bruger svaret i sin egen knap (telefon.js) */
addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.slaegtInstal=e});
/* sw.js gemmer de låste filer, så siden også kan åbnes uden net */
const sw=navigator.serviceWorker;
function gemmer(){sw?.ready.then(r=>later(4000).then(()=>r.active?.postMessage({gem:performance.getEntriesByType('resource').map(e=>e.name)}))).catch(()=>{})}
sw?.register('sw.js').catch(()=>{});

/* ---------- appen ---------- */
function run(A){
  const F=A.filer,T=A.tekst||{},urls={},wait={},name=u=>{const m=/^\/_blob\/([\w-]+)$/.exec(u)||/^(?:\.\/)?((?:img|fonts)\/[\w.-]+|[\w.-]+\.(?:json|js))$/.exec(u);return m&&(Object.hasOwn(F,m[1])||Object.hasOwn(T,m[1]))?m[1]:null};
  let busy=0;const line=[],next=()=>{while(busy<10&&line.length){busy++;line.pop()()}};
  const slot=f=>new Promise((y,n)=>{line.push(()=>f().then(y,n).finally(()=>{busy--;next()}));next()});
  const type=n=>/\.json$/.test(n)?'application/json':/\.js$/.test(n)?'text/javascript':/\.ttf$/.test(n)?'font/ttf':'image/jpeg';
  const get=n=>Object.hasOwn(T,n)?Promise.resolve(new TextEncoder().encode(T[n])):slot(async()=>file(`d/${F[n][0]}?${F[n][3]}`,await aes(un(F[n][4]),['decrypt']))),url=n=>urls[n]?Promise.resolve(urls[n]):wait[n]??=get(n).then(b=>urls[n]=URL.createObjectURL(new Blob([b],{type:type(n)}))).finally(()=>delete wait[n]);
  /* en gennemsigtig plads i billedets rigtige størrelse, til billedet er hentet */
  const hold=n=>`data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${F[n][1]}' height='${F[n][2]}'/%3E`;
  const marks=h=>String(h).replace(/(\s)src="(\/_blob\/[^"]+|img\/[^"]+)"/g,(a,s,u)=>{const n=name(u);return n?urls[n]?`${s}src="${urls[n]}"`:`${s}src="${hold(n)}" data-fs="${n}"`:a});

  window.fetch=(u,o)=>{const n=typeof u==='string'&&name(u);return n?get(n).then(b=>new Response(b,{headers:{'content-type':type(n)}})):net(u,o)};
  const E=Element.prototype,ih=Object.getOwnPropertyDescriptor(E,'innerHTML'),ia=E.insertAdjacentHTML;
  Object.defineProperty(E,'innerHTML',{...ih,set(h){ih.set.call(this,marks(h))}});E.insertAdjacentHTML=function(p,h){return ia.call(this,p,marks(h))};
  const I=HTMLImageElement.prototype,is=Object.getOwnPropertyDescriptor(I,'src'),dec=I.decode,turn=new WeakMap(),due=new WeakMap(),fail=new Error('Billedet kunne ikke hentes');
  const put=(e,n)=>{const t={};turn.set(e,t);const p=url(n).then(u=>{if(turn.get(e)!==t)return;due.delete(e);is.set.call(e,u)},()=>{if(turn.get(e)===t)due.delete(e);e.dispatchEvent(new Event('error'));throw fail});p.catch(()=>{});due.set(e,p);return p};
  Object.defineProperty(I,'src',{...is,set(u){const n=name(String(u));this.removeAttribute('data-fs');turn.delete(this);due.delete(this);
    if(!n)is.set.call(this,u);else if(urls[n])is.set.call(this,urls[n]);else{if(this.isConnected)is.set.call(this,hold(n));put(this,n)}}});
  I.decode=function(){const p=due.get(this);return p?p.then(()=>dec.call(this)):dec.call(this)};
  const S=HTMLScriptElement.prototype,ss=Object.getOwnPropertyDescriptor(S,'src');
  Object.defineProperty(S,'src',{...ss,set(u){const n=name(String(u));n?url(n).then(v=>ss.set.call(this,v),()=>this.dispatchEvent(new Event('error'))):ss.set.call(this,u)}});

  const view=new IntersectionObserver(l=>{for(const x of l)if(x.isIntersecting){view.unobserve(x.target);const n=x.target.getAttribute('data-fs');if(n){x.target.removeAttribute('data-fs');put(x.target,n)}}},{rootMargin:'700px',scrollMargin:'700px'});
  const look=e=>{if(e.nodeType!==1)return;if(e.matches('img[data-fs]'))view.observe(e);e.querySelectorAll('img[data-fs]').forEach(x=>view.observe(x))};

  /* det, appen ellers får af Claude: personerne (kun til at læse) og at kunne hente en fil */
  const docs=o=>({docs:Object.keys(o||{}).map(id=>({id,data:()=>o[id]})),metadata:{fromCache:false}});
  const no=()=>Promise.reject(Error('Siden kan kun læses')),db={collection:c=>({onSnapshot(f){queueMicrotask(()=>f(docs(A.data[c])));return()=>{}}}),doc:()=>({set:no,delete:no})};
  const downloads={async save({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}};
  window.claude={use:async n=>({db,downloads})[n]??null};
  /* tilbage til kodeordet, for eksempel for at se den anden side af familien. Den gamle nøgle bliver liggende, til et nyt kodeord har virket */
  window.slaegtenLaas=()=>{try{sessionStorage.setItem(SKIFT,'1')}catch(e){mem.set(null)}location.reload()};

  /* ikonet og navnet til hjemmeskærmen skal også stå i appens hoved */
  const hoved=[...document.querySelectorAll('[data-app]')].map(e=>e.outerHTML).join('\n');
  document.open();new MutationObserver(l=>{for(const m of l)m.addedNodes.forEach(look)}).observe(document,{childList:true,subtree:true});
  document.write(marks(A.html).replace(/<link rel="icon"[^>]*>/,()=>hoved));document.close();gemmer()}

/* ---------- kodeordet ---------- */
const wrong=e=>e?.name==='OperationError',bad=e=>say(wrong(e)?'Det kodeord passer ikke. Prøv igen.':'Siden kunne ikke hentes. Tjek forbindelsen, og prøv igen.',true);
$('v').onclick=()=>{const s=$('p').type==='password';$('p').type=s?'text':'password';$('v').textContent=s?'Skjul':'Vis';$('v').setAttribute('aria-pressed',s);$('p').focus()};
$('k').onsubmit=async e=>{e.preventDefault();$('g').disabled=true;say('Åbner…');
  try{const [f,raw]=await fromWord($('p').value);$('h').checked?husk(f,raw):mem.set(null);await enter(f,raw)}
  catch(x){$('g').disabled=false;bad(x);$('p').select()}};
/* telefonen husker nøglen og et mærke fra låsen. Mærket skifter kun med kodeordet, så efter et skift bliver der spurgt igen */
const maerke=f=>(f==='app.laast'?C.laas:C.sider?.[f]||'').slice(0,12),husk=(f,raw)=>mem.set([f,btoa(String.fromCharCode(...raw)),maerke(f)].join(':'));
let skift=false;try{skift=!!sessionStorage.getItem(SKIFT);sessionStorage.removeItem(SKIFT)}catch(e){}
const old=mem.get();
if(old&&skift){$('i').textContent='Skriv kodeordet til den udgave, du vil se.';$('t').hidden=false;$('t').onclick=()=>location.reload()}
else if(old){const p=old.split(':'),[f,n,mk]=p.length>1?p:['app.laast',old],nyt=mk&&mk!==maerke(f),frem=()=>{$('k').hidden=false;$('i').textContent='Siden er kun til familien. Skriv kodeordet, som du har fået.'},skiftet=()=>{mem.set(null);say('Kodeordet er blevet skiftet. Skriv det nye.',true)};
  if(nyt)skiftet();else{$('k').hidden=true;$('i').textContent='Åbner…';const raw=un(n);enter(f,raw).then(()=>mk||husk(f,raw)).catch(e=>{frem();wrong(e)?skiftet():bad(e)})}}
})();
