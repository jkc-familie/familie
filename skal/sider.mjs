// Laver udgaven til én side af familien. Den anden sides personer, billeder og tekster kommer slet ikke med i filen.
// Hvad der hører til hvor, regnes ud fra personernes numre. Ord, der ikke må stå der, og tekster, der skal være anderledes, står i ulaast/sider.json.
import vm from 'node:vm';import {stop} from './faelles.mjs';


/* r = kun fars side, b = kun mors side, '' = begge (Jens, hans søskende og forældre, partnere og børn) */
export function sideAf(P){
  const S={},find=(i,set)=>{if(/^[aq]\d+$/.test(i)){let n=BigInt(i.slice(1));if(n<4n)return'';while(n>3n)n/=2n;return n===2n?'r':'b'}
    if(i[0]!=='x')return'';const o=P[i]?.of;if(o==='a2')return'r';if(o==='a3')return'b';if(!o||set.includes(o))stop(`${i}: kan ikke se, hvilken side af familien personen hører til. Feltet of mangler.`);return find(o,[...set,i])};
  for(const i in P)S[i]=find(i,[]);return S}

/* finder "const NAVN=" i koden, læser værdien og sætter den nye ind i stedet */
function skift(kode,navn,ret,fil){
  const m=new RegExp('(?:\\bconst |[,;]\\s*)'+navn+'=(?=[\\[{])').exec(kode);if(!m)stop(`${navn} findes ikke længere i app/${fil}. Ret skal/sider.mjs, så udgaverne til hver side stadig bliver rigtige.`);
  const a=m.index+m[0].length;let i=a,d=0,q='';
  for(;;i++){const c=kode[i];if(c===undefined)stop('Kan ikke læse '+navn);if(q){if(c==='\\')i++;else if(c===q)q='';continue}if(c==='/'&&kode[i+1]==='*'){i=kode.indexOf('*/',i)+1;continue}
    if('"\'`'.includes(c))q=c;else if('[{('.includes(c))d++;else if(']})'.includes(c)&&!--d)break}
  const v=vm.runInNewContext('('+kode.slice(a,i+1)+')');return kode.slice(0,a)+JSON.stringify(ret(v))+kode.slice(i+1)}
const kommentarer=s=>s.replace(/^[ \t]*\/\*[\s\S]*?\*\/[ \t]*\n/gm,'').replace(/[ \t]*\/\*(?:(?!\*\/).)*\*\/[ \t]*$/gm,'');

export function udgave({side,personer:P,filer,saml,tekst,valg}){
  const V=valg[side],ord=V.ord.map(x=>new RegExp(x)),ramt=s=>ord.some(r=>r.test(s)),hvor=sideAf(P),ind=i=>!hvor[i]||hvor[i]===side,min=i=>i in P?ind(i):!/^a\d/.test(i)||BigInt(i.slice(1))<4n||sideAf({[i]:{}})[i]===side;
  /* en sætning, der nævner den anden side, går ud. Forkortelser og datoer (ca. 1800, 7. januar) deler ikke en sætning */
  const saetninger=s=>s.split(/(?<=[^\s\d.][.!?][”)]?)(?<!\b(?:ca|nr|f|d|s|bl|kgl|St|Sr|Hr|jf|fol)\.)[ ](?=[A-ZÆØÅ”0-9])/),rens=(s,ud=[])=>ramt(s)||ud.length?s.split('\n\n').filter(a=>!ud.some(u=>a.includes(u))).map(a=>saetninger(a).filter(q=>!ramt(q)).join(' ')).filter(Boolean).join('\n\n'):s;
  const noegler=o=>Object.fromEntries(Object.entries(o).filter(([i])=>min(i))),liste=s=>s.split(' ').filter(t=>min(t.split(':')[0])).join(' ');

  /* svigerforældrene er med på træet, ligesom de andre partneres forældre, men deres egen slægt er ikke. Deres kort har sin egen liste over ord */
  const gaest=V.med||[],med=i=>ind(i)||gaest.includes(i),ord2=(V.medOrd||[]).map(x=>new RegExp(x)),byt=(i,s)=>(V.byt?.[i]||[]).reduce((s,[a,b])=>s.replace(a,()=>b),s);
  /* ---------- personerne ---------- */
  const folk={};
  for(const i of gaest){if(!P[i])stop(`${i} står under med i ulaast/sider.json, men findes ikke.`);
    const p=structuredClone(P[i]),nej=s=>ord2.some(r=>r.test(s)),uden=x=>JSON.stringify({...x,by:'',lic:''});
    for(const f in p)if(f==='note')p.note=byt(i,p.note).split('\n\n').map(a=>saetninger(a).filter(q=>!nej(q)).join(' ')).filter(Boolean).join('\n\n');
      else if(Array.isArray(p[f]))p[f]=p[f].map(x=>x&&x.t&&f==='pics'?{...x,t:byt(i,x.t),...(x.mk?{mk:x.mk.filter(m=>!m.i||med(m.i))}:{})}:x).filter(x=>!nej(uden(x)));else if(f==='led')p.led={};
    folk[i]=p}
  for(const i in P)if(ind(i)){const p=structuredClone(P[i]);for(const f in p){
      if(typeof p[f]==='string'&&f!=='name')p[f]=byt(i,p[f]);else if(f==='pics')p.pics=p.pics.map(x=>x.t?{...x,t:byt(i,x.t),...(x.mk?{mk:x.mk.filter(m=>!m.i||med(m.i))}:{})}:x);
      if(f==='name')continue;if(typeof p[f]==='string')p[f]=rens(p[f],f==='note'?V.udelad?.[i]:[]);
      else if(Array.isArray(p[f]))p[f]=p[f].filter(x=>!ramt(JSON.stringify(x)));
      else if(f==='led')p.led=Object.fromEntries(Object.entries(p.led).filter(([q])=>med(q)).map(([q,l])=>[q,{...l,...(l.w?{w:rens(l.w)}:{}),...(l.src&&ramt(JSON.stringify(l.src))?{src:undefined}:{})}]))}
    folk[i]=p}

  /* ---------- fortællingen, historierne og arbejdet ---------- */
  const F=JSON.parse(tekst('app/fortaelling.json')),kun=l=>l.every(min);delete F.om;
  F.historier=F.historier.filter(h=>kun(h.hvem)&&!ramt(h.t+' '+h.x));
  if(side!=='r')F.kapitler=F.kapitler.map(k=>({id:'ingen',nr:'',titel:'',under:'',dele:[]}));
  F.kapitler=JSON.parse(JSON.stringify(F.kapitler).replace(/\[\[([\w-]+)\|([^\]]+)\]\]/g,(m,i,t)=>min(i)?m:t));F.historier.forEach(h=>h.x=h.x.replace(/\[\[([\w-]+)\|([^\]]+)\]\]/g,(m,i,t)=>min(i)?m:t));
  {const brugt=JSON.stringify([F.historier,F.kapitler]);F.noter=Object.fromEntries(Object.entries(F.noter).filter(([n])=>brugt.includes('[^'+n+']')).map(([n,x])=>[n,{...x,t:rens(x.t)}]))}
  const json={'fortaelling.json':JSON.stringify(F),'arbejde.json':JSON.stringify(noegler(JSON.parse(tekst('app/arbejde.json'))))};

  /* ---------- koden ---------- */
  const kort=o=>Object.fromEntries(Object.entries(o).filter(([i])=>min(i)||gaest.includes(i)));
  const stopsteder=l=>l.map(s=>[s[0],s[1],rens(s[2]),s[3].filter(min)]).filter(s=>s[2]&&s[3].length);
  const ret=(fil,s)=>{
    /* kode mellem {r og r} kommer kun med på fars side, og med b kun på mors */
    s=s.replace(/\/\*\{([rb])\*\/([\s\S]*?)\/\*\1\}\*\//g,(m,a,x)=>a===side?x:'');
    if(fil.endsWith('.css'))return s.replace(/\/\*[\s\S]*?\*\//g,'');
    if(fil==='index.html'){
      const ejere={};s=skift(s,'IMG',o=>{for(const i of gaest)if(o[i])o[i]=o[i].filter(k=>!V.udenAlbum?.includes(k));for(const i in o)for(const k of o[i])(ejere[k]??=[]).push(i);return kort(o)},fil);
      const album=o=>Object.fromEntries(Object.entries(o).filter(([k])=>ejere[k]?.some(i=>min(i)||gaest.includes(i))));
      s=skift(s,'PIC',kort,fil);for(const n of['RES','STAR'])s=skift(s,n,noegler,fil);s=skift(s,'ALBUM',o=>Object.fromEntries(Object.entries(album(o)).map(([k,t])=>[k,byt('album',t)])),fil);s=skift(s,'SHORT',album,fil);
      s=skift(s,'BOOKLETS',o=>side==='b'?o:{},fil);s=skift(s,'EVENTS',l=>l.filter(e=>e[2]||new RegExp(V.begivenheder).test(e[1])),fil);
      s=skift(s,'ROUTES',l=>l.map(r=>({...r,s:stopsteder(r.s)})).filter(r=>r.s.some(x=>x[3].some(i=>hvor[i]===side))&&!V.rejser?.includes(r.k)),fil);
      {const g=s;s=s.replace(/const evs=\(\)=>\{.*\};/,'const evs=()=>EVENTS;');if(s===g)stop('evs findes ikke længere i app/index.html. Ret skal/sider.mjs.')}
      /* et afsnit, der kun handler om den anden side, bliver stående tomt, for koden regner med, at pladsen er der */
      for(const [k,ny] of Object.entries(V.afsnit)){let n=0;s=s.replace(new RegExp(`(<section class="${k}[^>]*>)([\\s\\S]*?)(</section>)`),(m,a,b,c)=>{n++;return a+(ny??b.replace(/<style>[\s\S]*?<\/style>/g,'').replace(/\s(src|href|data-id|aria-label|data-jens|data-kin)="[^"]*"/g,'').replace(/>[^<]+/g,'>'))+c});if(!n)stop(`Afsnittet ${k} findes ikke længere i app/index.html. Ret ulaast/sider.json.`)}
      s=s.replace(side==='r'?/<p class="kunK">[\s\S]*?<\/p>/g:/<p class="kunC">[\s\S]*?<\/p>/g,'');
      return kommentarer(s).replace(/<!--[\s\S]*?-->/g,'').replace('<body>',()=>`<body>\n<script>window.SLAEGT_SIDE='${side}'</script>`)}
    if(fil==='hvem.js'){s=skift(s,'TOLD',noegler,fil);s=skift(s,'HOMES',l=>l.filter(x=>min(x[0])),fil)}
    if(fil==='bevaegelse.js'){s=skift(s,'HOMES',o=>Object.fromEntries(Object.entries(o).map(([n,l])=>[n,liste(l)]).filter(x=>x[1])),fil);s=skift(s,'SEEN',noegler,fil);
      s=skift(s,'TUR',l=>l.map(([y,n,t,...h])=>[y,n,rens(t),...h.map(liste)]).filter(x=>x[2]&&x.at(-1)),fil)}
    return kommentarer(s)};
  const html=saml(ret);

  /* ---------- kun de billeder, der bliver nævnt ---------- */
  const alt=html+JSON.stringify(folk)+json['fortaelling.json'],F2={};
  for(const n in filer){if(n in json)continue;const b=/^img\/(.*)\.jpg$/.exec(n)?.[1];if(b?alt.includes(`"${b}"`)||alt.includes(`img/${b}.jpg`):/^[\da-f]{32}$/.test(n)?alt.includes(n):true)F2[n]=filer[n]}

  /* ---------- sidste kontrol: et nummer eller et ord fra den anden side stopper det hele ---------- */
  const ude=new Set(Object.keys(P).filter(i=>!ind(i)&&i!=='a14303995656'&&(i[0]!=='a'||BigInt(i.slice(1))>31n))),helt=html+'\n'+JSON.stringify(folk)+'\n'+Object.values(json).join('\n'),fejl=new Set;
  for(const m of helt.matchAll(/(?<=["'`| ])[aqx]\d+(?=["'`| :])/g))if(ude.has(m[0])&&!(m[0].length<4&&!/["'`]/.test(helt[m.index-1])))fejl.add('nummeret '+m[0]+': '+helt.slice(Math.max(0,m.index-50),m.index+50));
  for(const r of ord)for(const m of helt.matchAll(new RegExp(r,'g')))fejl.add(helt.slice(Math.max(0,m.index-60),m.index+60).replace(/\n/g,' '));
  if(fejl.size)stop(`Udgaven til ${side==='r'?'fars':'mors'} side nævner den anden side ${fejl.size} steder. Ret teksten, eller tilføj den til ulaast/sider.json:\n`+[...fejl].slice(0,12).join('\n'));
  return{html,data:{people:folk,story:{},leads:{}},filer:F2,tekst:json}}
