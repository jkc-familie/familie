// Viser appen lokalt med personer og billeder: node vis.mjs, og åbn http://localhost:8123/
// Med --aabn åbner browseren selv, og er porten optaget, bruges den næste ledige.
// Kan kun læse. Alt kommer fra ulaast/, så lås først op med node laas-op.mjs. Genindlæs siden for at se en rettelse.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const H=path.dirname(fileURLToPath(import.meta.url)),R=path.join(H,'ulaast'),T={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',js:'text/javascript; charset=utf-8',json:'application/json',jpg:'image/jpeg',ttf:'font/ttf',png:'image/png',webmanifest:'application/manifest+json'};
const claude=`<script>window.claude={use:async n=>n==='db'?{collection:c=>({onSnapshot(f){fetch('/_data').then(r=>r.json()).then(d=>f({docs:Object.entries(d[c]||{}).map(([id,o])=>({id,data:()=>o})),metadata:{fromCache:false}}));return()=>{}}}),doc:()=>({set:()=>Promise.reject(Error('Kan kun læse')),delete:()=>Promise.reject(Error('Kan kun læse'))})}:n==='downloads'?{async save({filename,data}){const a=document.createElement('a');a.href=URL.createObjectURL(data);a.download=filename;a.click()}}:null}</script>`;
const aabn=process.argv.includes('--aabn');let port=8123;
const server=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname),b=/^\/_blob\/([\da-f]{32})$/.exec(u);
  if(u==='/_data'){try{const people={};for(const n of fs.readdirSync(path.join(R,'personer')))if(n.endsWith('.json'))try{people[n.slice(0,-5)]=JSON.parse(fs.readFileSync(path.join(R,'personer',n),'utf8'))}catch(e){console.error('personer/'+n+': '+e.message)}
    s.writeHead(200,{'content-type':T.json,'cache-control':'no-store'});return s.end(JSON.stringify({people}))}catch(e){s.writeHead(500);return s.end()}}
  const f=b?path.join(R,'blob',b[1]+'.jpg'):/^\/(f|i)\//.test(u)?path.join(H,...u.slice(1).split('/')):path.join(R,'app',...(u==='/'?'index.html':u.slice(1)).split('/'));
  if(!f.startsWith(H+path.sep)||u.includes('..')||!fs.existsSync(f)||!fs.statSync(f).isFile()){s.writeHead(404);return s.end()}
  s.writeHead(200,{'content-type':T[f.split('.').pop()]||'application/octet-stream','cache-control':'no-store'});
  s.end(u==='/'?fs.readFileSync(f,'utf8').replace('<head>',()=>'<head>'+claude):fs.readFileSync(f))});
server.on('error',e=>{if(e.code==='EADDRINUSE'&&aabn&&port<8140)server.listen(++port,'127.0.0.1');else{console.error(e.code==='EADDRINUSE'?`Port ${port} er optaget. Appen kører måske allerede.`:e.message);process.exit(1)}});
server.on('listening',()=>{const u=`http://localhost:${port}/`;console.log(`Appen kører på ${u} (Ctrl+C stopper)`);
  if(aabn){const [c,...a]=process.platform==='win32'?['cmd','/c','start','""',u]:[process.platform==='darwin'?'open':'xdg-open',u];spawn(c,a,{stdio:'ignore',windowsVerbatimArguments:true}).on('error',()=>{})}});
server.listen(port,'127.0.0.1');
