// Det, laas-op.mjs, laas.mjs og git-tjekket er fælles om.
// Hver kildefil ligger krypteret for sig i d/. Navnet er en HMAC af stien, og stien står først i det krypterede.
import fs from 'node:fs';import path from 'node:path';import {webcrypto as W,createHash,createHmac,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
export const R=path.dirname(path.dirname(fileURLToPath(import.meta.url))),U=path.join(R,'ulaast'),TILSTAND=path.join(U,'.laas.json'),RUNDER=1_000_000;
export const stop=t=>{console.error('STOP: '+t);process.exit(1)},sha=b=>createHash('sha256').update(b).digest('hex');
export const git=(...a)=>execFileSync('git',a,{cwd:R,maxBuffer:2**30,stdio:['pipe','pipe','pipe']}),gitt=(...a)=>git(...a).toString('utf8').trim(),proev=f=>{try{return f()}catch(e){return null}};
export const lokal=p=>path.join(U,...p.split('/'));

/* ---------- lås ---------- */
export const seal=(k,b)=>{const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',k,iv);return Buffer.concat([iv,c.update(b),c.final(),c.getAuthTag()])};
export const aabn=(k,b)=>{const c=createDecipheriv('aes-256-gcm',k,b.subarray(0,12));c.setAuthTag(b.subarray(-16));return Buffer.concat([c.update(b.subarray(12,-16)),c.final()])};
export const navn=(k,p)=>createHmac('sha256',createHmac('sha256',k).update('navne').digest()).update(p).digest('hex').slice(0,32);
export const pak=(k,p,b)=>{const s=Buffer.from(p),n=Buffer.alloc(2);n.writeUInt16BE(s.length);return seal(k,Buffer.concat([n,s,b]))};
/* Billeder, skrifter og andre filer, som siden henter én for én, har hver sin nøgle. Så kan en side få nøglen til netop dem, den må vise. Resten er låst med hovednøglen */
export const hentes=p=>/^blob\/([\da-f]{32})\.jpg$/.exec(p)?.[1]||/^app\/((?:img|fonts)\/[\w.-]+|[\w.-]+\.json|pdfmake\.min\.js)$/.exec(p)?.[1];
export const under=(k,t)=>createHmac('sha256',k).update(t).digest(),filNoegle=(k,f)=>under(k,'fil:'+f);
export const pakFil=(k,p,b)=>pak(hentes(p)?filNoegle(k,navn(k,p)):k,p,b),harEgen=(k,b,f)=>proev(()=>aabn(filNoegle(k,f),b))!==null;
/* f er filens navn i d/ */
export function pakUd(k,b,f){const x=(f&&proev(()=>aabn(filNoegle(k,f),b)))||aabn(k,b),n=x.readUInt16BE(0),p=x.subarray(2,2+n).toString('utf8');if(!stiOk(p))stop('Mærkelig sti: '+p);return{p,b:x.subarray(2+n)}}
export const stiOk=p=>/^[\wæøåÆØÅ-][\wæøåÆØÅ.-]*(\/[\wæøåÆØÅ-][\wæøåÆØÅ.-]*)*$/.test(p);
export const plain=s=>s.replace(/\uFEFF/g,'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export async function ordNoegle(ord,salt,n){const b=await W.subtle.importKey('raw',new TextEncoder().encode(plain(ord)),'PBKDF2',false,['deriveBits']);return Buffer.from(await W.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:n},b,256))}
export const forside=()=>JSON.parse(/<script type="application\/json" id="c">(.*?)<\/script>/s.exec(fs.readFileSync(path.join(R,'index.html'),'utf8'))[1]);
export function skrivForside(c){const l=f=>fs.readFileSync(path.join(R,'skal',f),'utf8');fs.writeFileSync(path.join(R,'index.html'),l('index.html').replace('/*INDSTILLINGER*/',()=>JSON.stringify(c)).replace('/*LAAS*/',()=>l('laas.js')))}
/* c er indstillingerne på forsiden: samme salt til alle kodeord, laas til hele appen og sider til udgaverne. Hver lås indeholder den nøgle, kodeordet giver adgang til */
export async function nytKodeord(k,ord,f='app.laast',c=null){
  if(plain(ord).length<8)stop('Kodeordet er for kort.');c=c?{...c,sider:{...c.sider}}:{n:RUNDER,salt:randomBytes(16).toString('base64')};
  const o=await ordNoegle(ord,Buffer.from(c.salt,'base64'),c.n),laas=seal(o,bundtNoegle(k,f)).toString('base64');
  for(const [g,l] of Object.entries({'app.laast':c.laas,...c.sider}))if(g!==f&&l&&proev(()=>aabn(o,Buffer.from(l,'base64'))))stop('Det kodeord bruges allerede til en anden udgave.');
  if(f==='app.laast')c.laas=laas;else c.sider[f]=laas;return c}

/* ---------- den ulåste mappe ---------- */
export const tilstand=()=>fs.existsSync(TILSTAND)?JSON.parse(fs.readFileSync(TILSTAND,'utf8')):null;
export const gemTilstand=t=>fs.writeFileSync(TILSTAND,JSON.stringify(t));
export function kildefiler(){const ud=[];(function gaa(d,p){for(const e of fs.readdirSync(d,{withFileTypes:true})){if(/^(\.|~\$|thumbs\.db$|desktop\.ini$)/i.test(e.name))continue;const q=p+e.name;
  if(e.isDirectory())gaa(path.join(d,e.name),q+'/');else{if(!stiOk(q))stop('Brug kun bogstaver, tal, bindestreg, understregning og punktum i filnavne: ulaast/'+q);ud.push(q)}}})(U,'');return ud.sort()}
export const personer=()=>{const P={};for(const f of fs.readdirSync(lokal('personer')))if(f.endsWith('.json'))P[f.slice(0,-5)]=JSON.parse(fs.readFileSync(lokal('personer/'+f),'utf8'));return P};

/* Fører ændringerne fra base til deres ind i ulaast/. Er en fil rettet begge steder, flettes den linje for linje. Går det ikke, ligger deres udgave ved siden af som .deres */
export function flet(k,base,deres){
  const uenige=[],vis=(c,f)=>proev(()=>pakUd(k,git('show',c+':'+f),f.slice(2)));let n=0;
  for(const f of git('diff','--no-renames','--name-only','-z',base,deres,'--','d/').toString().split('\0').filter(Boolean)){
    const a=vis(base,f),c=vis(deres,f),p=(a||c)?.p;if(!p)stop(f+' kan ikke låses op.');
    const q=lokal(p),b=fs.existsSync(q)?fs.readFileSync(q):null,ens=(x,y)=>x===null||y===null?x===y:x.equals(y),A=a&&a.b,C=c&&c.b;
    if(ens(b,C)||ens(A,C))continue;
    if(ens(b,A)){if(C){fs.mkdirSync(path.dirname(q),{recursive:true});fs.writeFileSync(q,C)}else fs.unlinkSync(q);n++;continue}
    let samlet=null;
    if(b&&C&&!p.endsWith('.jpg')){const t=['a','c'].map(x=>path.join(U,'.flet-'+x));fs.writeFileSync(t[0],A||'');fs.writeFileSync(t[1],C);
      samlet=proev(()=>git('merge-file','-p',q,t[0],t[1]));t.forEach(x=>fs.unlinkSync(x));if(samlet&&p.endsWith('.json')&&!proev(()=>JSON.parse(samlet.toString())))samlet=null}
    if(samlet){fs.writeFileSync(q,samlet);n++}else{fs.writeFileSync(q+'.deres',C||'(slettet)');uenige.push(p)}}
  return{n,uenige}}
export const uafklaret=()=>kildefiler().filter(p=>p.endsWith('.deres'));

/* ---------- tjek: intet ulåst må komme med ---------- */
const AABNE=/^(index\.html|README\.md|AGENTS\.md|laas\.mjs|laas-op\.mjs|vis\.mjs|\.nojekyll|\.gitignore|\.gitattributes|skal\/(index\.html|laas\.js|faelles\.mjs|sider\.mjs|tjek\.mjs)|f\/(f\.css|[\w-]+\.woff2)|sw\.js|app\.webmanifest|i\/(ikon|maske)-\d+\.png)$/;
const BUNDT=/^(app|[12])\.laast$/;
/* siderne: hele appen, og en udgave til hver side af familien (1 = fars, 2 = mors) med sin egen nøgle. Hver af dem har sit eget kodeord */
export const SIDER={1:'r',2:'b'},bundtNoegle=(k,f)=>f==='app.laast'?k:under(k,'side:'+f);
export function tjekFiler(filer,k){
  if(!k)stop('Lås først op med node laas-op.mjs, så det kan kontrolleres, at alt er låst.');
  const ukendt=filer.map(f=>f[0]).filter(p=>!AABNE.test(p)&&!BUNDT.test(p)&&!/^d\/[\da-f]{32}$/.test(p));if(ukendt.length)stop('Kun låste filer må på GitHub. Disse må ikke komme med: '+ukendt.slice(0,5).join(', ')+'. Indhold hører til i ulaast/.');
  const N=navne(),hem=[k.toString('base64'),k.toString('hex')];
  for(const [p,b] of filer){
    if(BUNDT.test(p)||p.startsWith('d/')){let x;const d=p.startsWith('d/');try{x=d?pakUd(k,b,p.slice(2)):pakUd(bundtNoegle(k,p),b)}catch(e){stop(p+' er ikke låst med sidens nøgle.')}if(d&&navn(k,x.p)!==p.slice(2))stop(p+' har et forkert navn.')}
    else if(!/\.(woff2|png)$/.test(p)){const t=b.toString('utf8');if(hem.some(h=>t.includes(h)))stop('Nøglen står læsbart i '+p);tjekTekst(t,p,N)}}}
export const navne=()=>fs.existsSync(lokal('personer'))?[...new Set(Object.values(personer()).map(p=>p.name).filter(n=>n?.includes(' ')&&n.length>9))]:[];
export function tjekTekst(t,hvor,N=navne()){if(N.some(n=>t.includes(n)))stop('Et navn fra slægten står læsbart i '+hvor+'. Alt uden for ulaast/, også beskeder og grennavne, kan læses af alle.')}
/* oid'er fra git til [sti, indhold] */
export function hentBlobs(l){if(!l.length)return[];const ud=execFileSync('git',['cat-file','--batch'],{cwd:R,input:l.map(x=>x[1]).join('\n')+'\n',maxBuffer:2**31-1}),r=[];let i=0;
  for(const [p] of l){const e=ud.indexOf(10,i),h=ud.subarray(i,e).toString().split(' '),n=+h[2];if(h[1]==='blob')r.push([p,ud.subarray(e+1,e+1+n)]);i=e+1+n+1}return r}
