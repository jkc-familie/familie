// Fejl, som en gæst ville lægge mærke til. laas.mjs kører tjekket før hver udgave og stopper, hvis der er noget.
// Er en ting rigtig, selv om den ser forkert ud, så skriv den i ulaast/godkendt.json: {"regel id": "hvorfor den er rigtig"}.
const M=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'],DAGE=[31,29,31,30,31,30,31,31,30,31,30,31];
const num=i=>+i.slice(1),aar=s=>+(/\b(9\d\d|1\d{3}|20\d\d)\b/.exec(s||'')||[])[0]||0,cirka=s=>/ca\.|omkring|før|erne|efter|senest|mellem|eller|måske/i.test(s||'');
const dag=s=>{const m=/(\d{1,2})\.?\s*([a-zæøå]+)\.?\s+(\d{4})/i.exec(s||''),k=m?M.indexOf(m[2].slice(0,3).toLowerCase()):-1;return k<0||cirka(s)?null:{d:+m[1],m:k,y:+m[3],t:Date.UTC(+m[3],k,+m[1])}};
const alder=(f,s)=>{if(!aar(f)||!aar(s))return null;const a=dag(f),b=dag(s);return aar(s)-aar(f)-(a&&b&&(b.m<a.m||b.m===a.m&&b.d<a.d)?1:0)};
/* de ord, der gør to punkter på tidslinjen til det samme */
const ord=s=>new Set((s.toLowerCase().match(/[a-zæøå]{4,}/g)||[]).filter(w=>!['bliver','kirke','sognet','sogn'].includes(w))),slags=t=>/^(Bliver gift|Gifter sig)/.test(t)?'gift':/^(Bliver (?:døbt|begravet|konfirmeret)|Døbt)/.exec(t)?.[1]||'';
const EFTER=/begrav|bisat|bisæt|skifte|jord|sten|arv|\bboe?t?\b|enke|mindes|dødsfald|død/i;

export function tjek(P,godkendt={}){
  const fejl=[],brugt=new Set(),f=(regel,i,s)=>{const n=regel+' '+i;if(godkendt[n])brugt.add(n);else fejl.push(`${n}: ${s}`)};
  const NU=Date.now()+864e5,findes=q=>!!P[q],par=q=>q[0]+(num(q)>>1);
  const partner=i=>Object.keys(P).filter(x=>P[x].of===i&&/^(partner|kæreste|mand|kone)$/i.test(P[x].rel||'')),memo={};
  const foraeldre=i=>memo[i]??=(()=>{const p=P[i];if(/^[abq]\d/.test(i))return[i[0]+2*num(i),i[0]+(2*num(i)+1)].filter(findes);
    if(i[0]!=='x'||!P[p.of])return[];if(/^(søn|datter|barn)$/i.test(p.rel||''))return[p.of,...partner(p.of)];
    if(/^halv/i.test(p.rel||''))return p.via&&P[p.via]?[p.via]:[];return/^(søster|bror)$/i.test(p.rel||'')?foraeldre(p.of):[]})();
  const mor=q=>/^[abq]\d/.test(q)&&q!=='a1'?num(q)%2===1:null;
  /* den samme ane på flere pladser: samme regel som twins() i appen */
  const tv={},navne={};for(const q of Object.keys(P).filter(q=>/^a\d+$/.test(q)).sort((a,b)=>num(a)-num(b))){const a=P[q],l=navne[a.name]??=[],g=l.find(([o])=>{const b=P[o];return b.born&&b.born===a.born&&(dag(a.born)||b.died&&b.died===a.died)||b.note===a.note&&(a.note||'').length>60||num(o)%2===num(q)%2&&tv[par(o)]&&tv[par(o)]===tv[par(q)]});if(g){g.push(q);tv[q]=g}else l.push(tv[q]=[q])}
  /* navnene på en kirkebogsside peger på hver sin plads */
  const en=i=>tv[i]?.[0]||i,som=x=>JSON.stringify(x??'').replace(/"i":"(a\d+)"/g,(m,q)=>en(q));
  for(const g of new Set(Object.values(tv)))for(const q of g.slice(1))for(const k of ['born','died','place','note','ev','pics','photo','sten','kb','src','bo'])if(som(P[g[0]][k])!==som(P[q][k]))f('ens-ane',q,`samme person som ${g[0]}, men feltet ${k} er forskelligt`);
  const ens={},portraet={};
  for(const [i,p] of Object.entries(P)){
    for(const s of [p.born,p.died,...(p.ev||[]).map(e=>e.y)]){const d=dag(s);if(d&&(d.d<1||d.d>DAGE[d.m]||d.m===1&&d.d===29&&(d.y%4||!(d.y%100)&&d.y%400)))f('dato',i,s+' findes ikke');if(d&&d.t>NU)f('fremtid',i,s)}
    const a=alder(p.born,p.died);if(a!==null&&(a<0||a>105))f('levetid',i,`${p.born} til ${p.died}`);
    for(const [k,t] of [['born','fødslen'],['died','døden']]){const e=(p.ev||[]).filter(e=>e.k===k);if(e.length>1)f('dobbelt',i,t+' står to gange i ev');for(const x of e)if(x.y!==p[k])f('ev-dato',i,`${t} er ${p[k]||'tom'} på kortet og ${x.y} i ev, så kilden vises ikke`)}
    const E=(p.ev||[]).filter(e=>!e.k&&e.t);
    for(const [n,e] of E.entries()){const A=alder(p.born,e.y),x=dag(e.y),d=dag(p.died);
      if(!aar(e.y)||!e.src?.u&&!e.src?.fam)f('ev-skjult',i,`”${e.t}” mangler år eller kilde og vises ikke`);
      if(A!==null&&A<0&&!cirka(p.born))f('før-fødsel',i,`”${e.t}” ${e.y}`);
      if(p.died&&!cirka(p.died)&&!EFTER.test(e.t)&&(aar(e.y)>aar(p.died)||x&&d&&x.t>d.t))f('efter-død',i,`”${e.t}” ${e.y}`);
      for(const o of E.slice(n+1))if(aar(o.y)===aar(e.y)){const u=ord(e.t),v=ord(o.t),fl=[...u].filter(w=>v.has(w)).length,to=dag(e.y)&&dag(o.y)&&e.y!==o.y;if(!to&&(slags(e.t)&&slags(e.t)===slags(o.t)||u.size&&v.size&&fl/Math.min(u.size,v.size)>=.6))f('dobbelt',i,`”${e.t}” (${e.y}) og ”${o.t}” (${o.y})`)}}
    for(const q of foraeldre(i)){const A=alder(P[q].born,p.born),m=mor(q),x=dag(P[q].died),b=dag(p.born);if(A!==null&&(A<15||A>(m?50:75)))f('forælder',i,`${q} var ${A} år ved fødslen`);
      if(x&&b?b.t>x.t+(m?0:300*864e5):aar(P[q].died)&&!cirka(P[q].died)&&aar(p.born)&&!cirka(p.born)&&aar(p.born)>aar(P[q].died)+(m?0:1))f('forælder',i,`født efter ${q} døde`)}
    for(const q in p.led||{})if(P[q]&&!foraeldre(i).includes(q))f('led',i,`${q} er ikke forælder på træet`);
    if(/^halv/i.test(p.rel||'')&&!(p.via&&foraeldre(p.of).includes(p.via)))f('halv',i,'feltet via skal pege på den fælles forælder');
    const set=new Set();for(const k of p.pics||[]){if(set.has(k.img)||k.img===p.photo)f('billede',i,`”${k.k||k.t}” er på kortet to gange`);set.add(k.img)}
    if(p.photo)(portraet[p.photo]??=new Set()).add(en(i));
    if(p.name&&(dag(p.born)||dag(p.died)))(ens[[p.name,p.born,p.died]]??=new Set()).add(en(i))}
  for(const s of Object.values(portraet))if(s.size>1)f('portræt',[...s][0],'samme portræt som '+[...s].slice(1).join(', '));
  for(const s of Object.values(ens))if(s.size>1)f('dublet',[...s][0],'samme navn og datoer som '+[...s].slice(1).join(', '));
  const fam={};for(const i in P){const k=foraeldre(i).map(en).sort().join();if(k.includes(',')&&dag(P[i].born))(fam[k]??=new Map()).set(en(i),i)}
  for(const m of Object.values(fam)){const l=[...m.values()].sort((a,b)=>dag(P[a].born).t-dag(P[b].born).t);for(let n=1;n<l.length;n++){const d=(dag(P[l[n]].born).t-dag(P[l[n-1]].born).t)/864e5;if(d>3&&d<240)f('søskende',l[n],`født ${d} dage efter ${l[n-1]}`)}}
  return{fejl,overfloedige:Object.keys(godkendt).filter(n=>!brugt.has(n))}}
