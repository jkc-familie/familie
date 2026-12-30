// Kontrollerer, låser og lægger dine rettelser i ulaast/ op. Se AGENTS.md.
//   node laas.mjs "Kort besked"               låser, laver et commit og sender det. Beskeden kan læses af alle
//   node laas.mjs "Kort besked" --send-ikke   det samme uden at sende
//   node laas.mjs "Kort besked" --slet        når filer med vilje er fjernet fra ulaast/
//   KODEORD='…' node laas.mjs "Nyt kodeord" --nyt-kodeord   kun Claude, på main. Med --udgave=1 eller --udgave=2 er det kodeordet til én side af familien
import fs from 'node:fs';import path from 'node:path';import {gzipSync} from 'node:zlib';import {execFileSync} from 'node:child_process';
import {R,stop,sha,git,gitt,proev,pak,pakFil,harEgen,hentes,filNoegle,bundtNoegle,SIDER,pakUd,navn,lokal,kildefiler,personer,tilstand,gemTilstand,flet,uafklaret,tjekFiler,tjekTekst,hentBlobs,forside,skrivForside,nytKodeord} from './skal/faelles.mjs';import {udgave} from './skal/sider.mjs';import {tjek} from './skal/tjek.mjs';
const arg=process.argv.slice(2),t=tilstand(),k=t&&Buffer.from(t.noegle,'base64');

/* ---------- git spørger her, før noget bliver gemt eller sendt ---------- */
if(arg[0]==='--tjek'){
  if(arg[1]==='commit-msg'){tjekTekst(fs.readFileSync(arg[2],'utf8'),'beskeden');process.exit(0)}
  let l=[];
  if(arg[1]==='pre-commit')l=git('ls-files','-s','-z').toString().split('\0').filter(Boolean).map(x=>{const [m,p]=x.split('\t');return[p,m.split(' ')[1]]});
  else{let ind='';try{ind=fs.readFileSync(0,'utf8')}catch(e){if(e.code!=='EOF')throw e}const s=ind.split('\n').filter(Boolean).map(x=>x.split(' ')).filter(x=>!/^0+$/.test(x[1]));for(const x of s)tjekTekst(x[2],'grennavnet');
    if(s.length)l=git('rev-list','--objects',...s.map(x=>x[1]),'--not','--remotes=origin').toString().split('\n').map(x=>[x.slice(41),x.slice(0,40)]).filter(x=>x[0])}
  tjekFiler(hentBlobs(l),k);process.exit(0)}

/* ---------- før der låses ---------- */
const besked=arg.find(a=>!a.startsWith('--')),gren=proev(()=>gitt('symbolic-ref','--short','HEAD')),send=!arg.includes('--send-ikke');
if(!besked)stop('Skriv en kort besked: node laas.mjs "Større skrift på kortet"');if(!t)stop('Lås først op: node laas-op.mjs');if(!gren)stop('Du er ikke på en gren.');
tjekTekst(besked+'\n'+gren,'beskeden eller grennavnet');
const ajour=()=>{const h=gitt('rev-parse','HEAD');if(h!==t.commit){const r=flet(k,t.commit,h);t.commit=h;gemTilstand(t);if(r.uenige.length)stop('Rettet begge steder: '+r.uenige.map(p=>'ulaast/'+p).join(', ')+'. Den anden udgave ligger ved siden af som .deres. Saml dem, slet .deres-filen, og kør igen.')}
  if(uafklaret().length)stop('Saml først disse i hånden, og slet .deres-filerne: '+uafklaret().join(', '))};
function tjekPersoner(){
  const fejl=[],P={},B=new Set(fs.readdirSync(lokal('blob')));
  for(const f of fs.readdirSync(lokal('personer')).filter(f=>!f.startsWith('.'))){const id=/^([a-z]\d+)\.json$/.exec(f)?.[1];if(!id){fejl.push(f+': filen skal hedde som a123.json');continue}try{P[id]=JSON.parse(fs.readFileSync(lokal('personer/'+f),'utf8'))}catch(e){fejl.push(f+': er ikke gyldig JSON')}}
  for(const [id,p] of Object.entries(P)){if(typeof p.name!=='string')fejl.push(id+': mangler name');for(const h of new Set(JSON.stringify(p).match(/\b[\da-f]{32}\b/g)||[]))if(!B.has(h+'.jpg'))fejl.push(`${id}: blob/${h}.jpg findes ikke`);
    for(const q of Object.keys(p.led||{}).concat(p.of||[]))if(typeof q==='string'&&!P[q])fejl.push(`${id}: peger på ${q}, som ikke findes`)}
  if(fejl.length)stop(fejl.slice(0,10).join('\n')+`\n${fejl.length} fejl i personerne. Intet er lagt op.`)
  const g=lokal('godkendt.json'),r=tjek(P,fs.existsSync(g)?JSON.parse(fs.readFileSync(g,'utf8')):{});
  if(r.overfloedige.length)console.log('Kan slettes i ulaast/godkendt.json: '+r.overfloedige.join(', '));
  if(r.fejl.length)stop(r.fejl.slice(0,15).join('\n')+`\n${r.fejl.length} ting ser forkerte ud for en gæst. Ret dem. Er en af dem rigtig alligevel, så skriv den med en begrundelse i ulaast/godkendt.json, for eksempel {"${r.fejl[0].split(':')[0]}": "hvorfor"}. Intet er lagt op.`)}

/* ---------- siden, som familien åbner: app.laast. Den bygges kun på main, så grene ikke støder sammen ---------- */
function stoerrelse(b){let i=2;while(i<b.length){if(b[i]!==255){i++;continue}const m=b[i+1];if(m>=0xc0&&m<=0xcf&&![0xc4,0xc8,0xcc].includes(m))return[b.readUInt16BE(i+7),b.readUInt16BE(i+5)];if(m===255||m>=0xd0&&m<=0xd9){i+=m===255?1:2;continue}i+=2+b.readUInt16BE(i+2)}return[4,3]}
function byg(c){
  const filer={},les=p=>fs.readFileSync(lokal(p)),tekst=p=>les(p).toString('utf8');
  for(const p of kildefiler()){const m=hentes(p);if(!m)continue;
    const n=navn(k,p);filer[m]=[n,...(p.endsWith('.jpg')?stoerrelse(les(p)):[0,0]),sha(fs.readFileSync(path.join(R,'d',n))).slice(0,8),filNoegle(k,n).toString('base64')]}
  /* ret kan ændre hver fil, før den sættes ind i siden */
  const saml=ret=>{const html=ret('index.html',tekst('app/index.html')).replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g,(m,f)=>`<style>\n${ret(f,tekst('app/'+f))}\n</style>`)
    .replace(/<script src="([\w-]+\.js)"(?: defer)?><\/script>/g,(m,f)=>`<script>\n${ret(f,tekst('app/'+f)).replace(/<\/script/gi,'<\\/script')}\n</script>`);
    for(const m of html.matchAll(/<(?:script|link)[^>]*(?:src|href)="(?!f\/f\.css|data:)([^"]+)"/g))stop('Filen kan ikke komme med på siden: '+m[1]+'. Læg css- og js-filer direkte i ulaast/app/, og hent intet udefra.');return html};
  const gem=(f,indhold)=>{const n=bundtNoegle(k,f),F=path.join(R,f),z=gzipSync(JSON.stringify(indhold),{level:9});if(fs.existsSync(F)&&proev(()=>pakUd(n,fs.readFileSync(F)).b.equals(z)))return;fs.writeFileSync(F,pak(n,f,z))};
  /* skal være der fra begyndelsen, ellers kommer knapperne på kortene først senere */
  const med=u=>({...u,tekst:{...u.tekst,'postkasse.json':tekst('app/postkasse.json')}});
  gem('app.laast',med({html:saml((f,t)=>t),data:{people:personer(),story:{},leads:{}},filer}));
  for(const [nr,side] of Object.entries(SIDER)){const f=nr+'.laast';if(c.sider?.[f])gem(f,med(udgave({side,personer:personer(),filer,saml,tekst,valg:JSON.parse(tekst('sider.json'))})));else fs.rmSync(path.join(R,f),{force:true})}}
function laas(){
  const findes=new Set();let n=0;
  for(const p of kildefiler()){const f=navn(k,p),q=path.join(R,'d',f),b=fs.readFileSync(lokal(p));findes.add(f);const g=fs.existsSync(q)&&fs.readFileSync(q);if(g&&pakUd(k,g,f).b.equals(b)&&(!hentes(p)||harEgen(k,g,f)))continue;fs.writeFileSync(q,pakFil(k,p,b));n++}
  for(const f of fs.readdirSync(path.join(R,'d')))if(!findes.has(f)){fs.unlinkSync(path.join(R,'d',f));n++}return n}

/* ---------- lås, gem og send ---------- */
const udg=/^--udgave=(.*)$/.exec(arg.find(a=>a.startsWith('--udgave='))||'')?.[1];if(udg!==undefined&&!SIDER[udg])stop('Udgaven er 1 eller 2.');
if(arg.includes('--nyt-kodeord')&&!process.env.KODEORD)stop('Kodeordet skal stå i KODEORD.');
const fjern=()=>send&&proev(()=>gitt('remote','get-url','origin'));
for(let i=0;;i++){
  if(fjern()){git('fetch','-q','origin');const o=proev(()=>gitt('rev-parse','--verify','-q','refs/remotes/origin/'+gren));
    if(o&&gitt('rev-list','--count','HEAD..'+o)!=='0'){if(gitt('status','--porcelain','--untracked-files=no'))stop('Der er åbne filer, som ikke er gemt, og nyt på GitHub. Kør git stash, git pull og git stash pop, og prøv igen.');
      if(proev(()=>git('merge','-q','--ff-only',o))===null)stop('Grenen her og på GitHub er løbet hver sin vej. Spørg Claude.')}}
  ajour();tjekPersoner();const foer=gitt('rev-parse','HEAD'),flettes=t.flet;
  /* en fil, der er forsvundet ved et uheld, må ikke slette en person for alle */
  const her=new Set(kildefiler().map(p=>navn(k,p))),vaek=fs.readdirSync(path.join(R,'d')).filter(f=>!her.has(f)).map(f=>pakUd(k,fs.readFileSync(path.join(R,'d',f)),f).p);
  if(vaek.some(p=>!p.startsWith('fund/'))&&!arg.includes('--slet'))stop(`${vaek.length} filer mangler i ulaast/: ${vaek.slice(0,8).join(', ')}. Skal de slettes, så kør igen med --slet. Ellers hent dem med node laas-op.mjs --hent.`);
  if(flettes)git('merge','-q','-s','ours','--no-commit','--no-ff',flettes);
  const n=laas(),c=arg.includes('--nyt-kodeord')?await nytKodeord(k,process.env.KODEORD,udg?udg+'.laast':'app.laast',forside()):forside();
  if(gren==='main'){byg(c);skrivForside(c)}
  git('add','-A');
  if(!flettes&&proev(()=>git('diff','--cached','--quiet'))!==null){console.log('Der er intet nyt at gemme.')}
  else{try{execFileSync('git',['commit','-q','-m',besked],{cwd:R,stdio:['ignore','inherit','inherit']})}catch(e){stop('Git ville ikke gemme. Se beskeden ovenfor.')}t.commit=gitt('rev-parse','HEAD');delete t.flet;gemTilstand(t);console.log(`Låst og gemt på ${gren}: ${n} filer ændret.`)}
  if(!fjern())break;
  try{execFileSync('git',['push','-u','origin',gren],{cwd:R,stdio:['ignore','ignore','pipe']});console.log('Sendt til GitHub.');break}
  catch(e){const f=String(e.stderr);if(i>=4||!/rejected|fetch first|non-fast-forward/.test(f))stop('Rettelserne er gemt her, men kunne ikke sendes: '+f.trim());
    /* en anden nåede at sende først: tag vores commit af igen, hent deres ind i ulaast/, og prøv igen */
    git('reset','-q','--hard',foer);t.commit=foer;if(flettes)t.flet=flettes;gemTilstand(t)}}
