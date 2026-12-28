// Låser siden op i mappen ulaast/, eller henter det nyeste ind i den uden at overskrive dine rettelser. Se AGENTS.md.
//   node laas-op.mjs                 kodeordet tastes ind første gang, eller gives i KODEORD
//   node laas-op.mjs --flet <gren>   kun Claude: samler en gren ind i den, der er åben. Afslut med node laas.mjs "besked"
//   node laas-op.mjs --hent          henter filer igen, som er blevet væk fra ulaast/
//   node laas-op.mjs --forfra        kasserer ulaast/, og låser op igen
import fs from 'node:fs';import path from 'node:path';import {createInterface} from 'node:readline/promises';
import {R,U,stop,gitt,git,proev,aabn,pakUd,ordNoegle,forside,tilstand,gemTilstand,flet,uafklaret,lokal} from './skal/faelles.mjs';
const arg=process.argv.slice(2),head=gitt('rev-parse','HEAD');let t=tilstand();
if(gitt('status','--porcelain','--untracked-files=no','--','d','*.laast'))stop('De låste filer er ændret uden om scriptet. Kør git checkout -- d "*.laast", og prøv igen.');
if(arg.includes('--forfra')){fs.rmSync(U,{recursive:true,force:true});if(t)t={noegle:t.noegle}}
let k=t&&Buffer.from(t.noegle,'base64');
if(!k){
  if(fs.existsSync(U)&&fs.readdirSync(U).length)stop('Mappen ulaast/ findes, men mangler sin nøgle. Flyt den væk, og prøv igen.');
  if(process.env.NOEGLE)k=Buffer.from(JSON.parse(fs.readFileSync(process.env.NOEGLE,'utf8')).noegle,'base64');
  else{let ord=process.env.KODEORD;if(!ord){const q=createInterface({input:process.stdin,output:process.stdout});ord=await q.question('Kodeord: ');q.close()}
    const c=forside();try{k=aabn(await ordNoegle(ord,Buffer.from(c.salt,'base64'),c.n),Buffer.from(c.laas,'base64'))}catch(e){stop('Det kodeord passer ikke.')}}}
/* git spørger scriptet, før noget bliver gemt eller sendt */
const h=path.resolve(R,gitt('rev-parse','--git-path','hooks'));fs.mkdirSync(h,{recursive:true});
for(const n of['pre-commit','commit-msg','pre-push'])fs.writeFileSync(path.join(h,n),`#!/bin/sh\nexec node laas.mjs --tjek ${n} "$@"\n`,{mode:0o755});

const meld=(r,hvad)=>{if(r.uenige.length)stop(`${r.uenige.length} filer er rettet begge steder og kan ikke samles af sig selv: ${r.uenige.slice(0,8).map(p=>'ulaast/'+p).join(', ')}. Den anden udgave ligger ved siden af som .deres. Saml dem i hånden, og slet .deres-filen.`);console.log(`${hvad}: ${r.n} filer ændret i ulaast/.`)};
if(!t?.commit){
  let n=0;for(const f of fs.readdirSync(path.join(R,'d'))){const {p,b}=pakUd(k,fs.readFileSync(path.join(R,'d',f)),f);const q=lokal(p);fs.mkdirSync(path.dirname(q),{recursive:true});fs.writeFileSync(q,b);n++}
  gemTilstand({noegle:k.toString('base64'),commit:head});console.log(`Låst op: ${n} filer ligger i ulaast/. Se appen med node vis.mjs.`)}
else{
  if(uafklaret().length)stop('Saml først disse i hånden, og slet .deres-filerne: '+uafklaret().join(', '));
  if(t.commit!==head){if(!proev(()=>git('cat-file','-e',t.commit+'^{commit}')))stop('Repoets historik er skiftet ud. Gem dine rettelser et andet sted, og kør node laas-op.mjs --forfra.');
    const r=flet(k,t.commit,head);t.commit=head;gemTilstand(t);meld(r,'Hentet ind')}
  else if(!arg.includes('--flet'))console.log('ulaast/ er allerede ajour.')}
if(arg.includes('--hent')){let n=0;for(const f of fs.readdirSync(path.join(R,'d'))){const {p,b}=pakUd(k,fs.readFileSync(path.join(R,'d',f)),f);if(!fs.existsSync(lokal(p))){fs.mkdirSync(path.dirname(lokal(p)),{recursive:true});fs.writeFileSync(lokal(p),b);n++}}console.log(n+' manglende filer er hentet igen.')}
const i=arg.indexOf('--flet');
if(i>=0){t=tilstand();if(t.flet)stop('En anden gren er ved at blive samlet. Afslut den med node laas.mjs "besked".');
  const c=proev(()=>gitt('rev-parse','--verify',arg[i+1]+'^{commit}'));if(!c)stop('Grenen findes ikke: '+arg[i+1]);
  const aabne=git('diff','--no-renames','--name-only',gitt('merge-base',head,c),c).toString().split('\n').filter(f=>f&&!f.startsWith('d/')&&!f.endsWith('.laast'));
  if(aabne.length)console.log('OBS: grenen ændrer også åbne filer. De tages IKKE med, så se dem igennem, og ret dem selv: '+aabne.join(', '));
  const r=flet(k,gitt('merge-base',head,c),c);t.flet=c;gemTilstand(t);meld(r,'Samlet')}
