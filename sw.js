/* Gør, at siden kan åbnes uden net. Den gemmer kun de låste filer, som de ligger på GitHub, og aldrig kodeordet eller noget, der er låst op.
   Forsiden og app.laast, 1.laast og 2.laast hentes altid friske, når der er net. Filerne i d/ skifter adresse, når indholdet skifter, og kan bruges igen. */
const NAVN='slaegten-1',FAST=['./','f/f.css','f/fg.woff2','f/gg.woff2','app.webmanifest','i/ikon-180.png','i/ikon-192.png'],VENT=5000;
const her=u=>new URL(u,registration.scope).href,rod=her('./');
self.addEventListener('install',e=>e.waitUntil(caches.open(NAVN).then(c=>c.addAll(FAST.map(u=>new Request(her(u),{cache:'no-cache'})))).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(l=>Promise.all(l.filter(n=>n.startsWith('slaegten-')&&n!==NAVN).map(n=>caches.delete(n)))).then(()=>clients.claim())));
/* en ny udgave af en fil afløser den gamle, så telefonen ikke bliver fyldt */
async function gem(url,r){const c=await caches.open(NAVN);if(url.includes('?'))await c.delete(url,{ignoreSearch:true});await c.put(url,r)}
const nyt=async(q,url)=>{const r=await fetch(q);if(r.ok&&r.status===200)await gem(url,r.clone()).catch(()=>{});return r};
/* frisk, hvis nettet svarer i tide. Ellers den, der er gemt */
async function frisk(q,url){const c=await caches.match(url),net=nyt(q,url);if(!c)return net;net.catch(()=>{});
  const r=await Promise.race([net.catch(()=>null),new Promise(y=>setTimeout(y,VENT))]);return r?.ok?r:c}
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url);if(q.method!=='GET'||!q.url.startsWith(rod))return;const sti=q.url.slice(rod.length);
  if(q.mode==='navigate'){if(/^(index\.html)?(\?.*)?$/.test(sti.split('#')[0]))e.respondWith(frisk(q,rod));return}
  if(/^(app|\d)\.laast$/.test(sti))e.respondWith(frisk(q,q.url));
  else if(/^d\/[\da-f]{32}\?/.test(sti))e.respondWith(caches.match(q.url).then(r=>r||nyt(q,q.url)));
  else if(/^(f|i)\//.test(sti)||sti==='app.webmanifest')e.respondWith(frisk(q,q.url))});
/* det, siden nåede at hente, før denne fil var klar, bliver også gemt */
self.addEventListener('message',e=>{if(!Array.isArray(e.data?.gem))return;e.waitUntil((async()=>{const c=await caches.open(NAVN);
  for(const u of e.data.gem)if(typeof u==='string'&&u.startsWith(rod)&&/^(d\/[\da-f]{32}\?[\da-f]+|(app|\d)\.laast)$/.test(u.slice(rod.length))&&!await c.match(u))try{const r=await fetch(u,{cache:'force-cache'});if(r.ok)await gem(u,r)}catch(x){}})())});
