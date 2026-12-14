// Lot 44 : le filet du grand ménage. Il prend les « empreintes » du jeu et vérifie qu'elles ne bougent pas.
//
//   node empreintes.mjs --ref       enregistre les empreintes de référence (à faire sur main, avant de toucher au code)
//   node empreintes.mjs             rejoue tout et compare à la référence
//   SCENES=race,sumo node empreintes.mjs   ne rejoue que les scènes dont le nom contient un de ces mots
//
// Une scène = une partie jouée en accéléré, hasard rejoué à l'identique (graine), horloge virtuelle, 1 200 images (20 s).
// À trois instants, on relève : l'image exacte de l'écran, une image « grossière » (cases de 8 px, 16 niveaux de couleur)
// et l'état complet de la partie (positions, scores, objets...). On relève aussi l'état toutes les secondes (« chaîne »).
// Les écrans de menus (accueil, réglages, écran de chaque jeu, pause, résultat) sont photographiés et comparés aussi.
//
// Lecture du résultat : « identique » partout = rien n'a changé, ni dans le calcul ni dans le dessin.
// Une différence d'état veut dire que le jeu ne se comporte plus pareil : à expliquer ou à corriger avant fusion.
// Attention : un changement qui consomme le hasard dans un autre ordre fait diverger toute la suite de la partie.
// C'est voulu : le ménage ne doit pas changer l'ordre des calculs.
import {launch,ADRESSE as ADR0} from './lib.mjs';
import {pathToFileURL} from 'node:url';
// JEU=chemin/vers/un/index.html : tester une autre copie du jeu (sert à vérifier le filet lui-même)
const ADRESSE=process.env.JEU?pathToFileURL(resolve(process.env.JEU)).href:ADR0;
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {existsSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PNG} from 'pngjs';
const here=dirname(fileURLToPath(import.meta.url));
const DOS=resolve(here,'empreintes'),REF=resolve(DOS,'ref.json'),VREF=resolve(DOS,'ref'),SORTIE=resolve(DOS,'sortie');
const MODE_REF=process.argv.includes('--ref');
// COUVERTURE=1 : relève aussi le code exécuté, et écrit dans tests/empreintes/sortie la liste du code jamais exécuté pendant le filet
const COUV=!!process.env.COUVERTURE,COUVS=[];
const FILTRE=process.env.SCENES?process.env.SCENES.split(','):null;
const garde=nom=>!FILTRE||FILTRE.some(f=>nom.includes(f));
const PAS=1200,CAPT=[120,600,1200];   // par défaut ; Tours de garde joue plus longtemps (voir scenes)
const sha=b=>createHash('sha1').update(b).digest('hex').slice(0,12);

const JOUEURS=[{id:'p0',n:'Papa',on:true,lvl:0},{id:'p1',n:'Baptiste',on:true,lvl:0},{id:'p2',n:'Claire',on:true,lvl:0}];
const STORE={'duels-famille-v2':JSON.stringify({cfg:{players:JOUEURS,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:true,v:2}})};

// le chargement d'une page neuve reste parfois bloqué quand le navigateur est très occupé : on réessaie deux fois
async function ouvrir(b,essai=0){
  try{return await ouvrir1(b)}catch(e){if(essai>=2)throw e;return ouvrir(b,essai+1)}}
async function ouvrir1(b){
  const errs=[],ctx=await b.newContext({viewport:{width:1280,height:760},deviceScaleFactor:1}),pg=await ctx.newPage();
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push('console : '+m.text())});
  if(COUV)await pg.coverage.startJSCoverage({resetOnNavigation:false,reportAnonymousScripts:false});
  await pg.addInitScript({path:resolve(here,'empreintes-page.js')});
  await pg.addInitScript({path:resolve(here,'harness.js')});
  await pg.addInitScript(d=>{for(const k in d)localStorage.setItem(k,d[k])},STORE);
  try{await pg.goto(ADRESSE,{waitUntil:'domcontentloaded',timeout:60000})}catch(e){await ctx.close();throw e}for(let k=0;k<300&&!await pg.evaluate(()=>typeof ERRS!=='undefined'&&!!ERRS.boot);k++)await pg.waitForTimeout(100);await pg.waitForTimeout(300);
  await pg.evaluate(()=>{__virtuel();__avance(1000);poll=function(){}});
  return{pg,errs,close:async()=>{if(COUV)try{COUVS.push(await pg.coverage.stopJSCoverage())}catch(e){}await ctx.close()}}}

// ---------- la liste des scènes, tirée du jeu lui-même ----------
async function scenes(pg){
  const info=await pg.evaluate(()=>Object.keys(GAMES).map(k=>{const G=GAMES[k];return{g:k,circ:G.circuits?G.circuits.length:0,trois:!!G.trois||!!G.team,team:!!G.team,coop:!!G.coop,
    lieux:G.lieux?G.lieux.length:0,mondes:G.MONDES?G.MONDES.length:0}}));
  const L=[];let s=100;
  for(const j of info){
    L.push({nom:j.g+' · ordi contre ordi',g:j.g,n:2,mode:'ordi',graine:s++});
    L.push({nom:j.g+' · manette au hasard',g:j.g,n:2,mode:'hasard',graine:s++});
    for(let k=0;k<j.circ;k++)L.push({nom:j.g+' · variante '+(k+1),g:j.g,n:2,mode:'ordi',ck:k,graine:s++});
    if(j.trois)L.push({nom:j.g+' · à trois',g:j.g,n:3,mode:'ordi',graine:s++});
    if(j.g==='cuisine')for(let m=0;m<j.lieux;m++)for(const k of m===j.lieux-1?[0,4]:[0])L.push({nom:'cuisine · monde '+(m+1)+' niveau '+(k+1),g:j.g,n:2,mode:'ordi',niv:{m,k},graine:s++});
    if(j.g==='td')for(let m=0;m<j.mondes;m++)for(const k of[0,4])L.push({nom:'td · monde '+(m+1)+' niveau '+(k+1),g:j.g,n:2,mode:'ordi',niv:{m,k},graine:s++});
  }
  // Tours de garde : la première vague arrive vers 40 s, on joue 80 s pour voir les ennemis
  for(const x of L)if(x.g==='td'){x.pas=4800;x.capt=[1200,2400,4800]}
  return L.filter(x=>garde(x.nom))}

// ---------- une scène, jouée dans la page ----------
const joue=(pg,sc)=>pg.evaluate(({sc,PAS,CAPT,vig})=>{if(sc.pas)PAS=sc.pas;if(sc.capt)CAPT=sc.capt;
  const out={capt:[],chaine:[],fin:null,err:null,journal:0},e0=ERRS.list().reduce((a,e)=>a+(e.n||1),0);
  try{
    if(paused)togglePause();toSetup();__avance(500);
    __graine(sc.graine);
    const G=GAMES[sc.g];
    if(sc.niv&&G.cur)G.cur.niv={m:sc.niv.m,k:sc.niv.k};
    if(sc.niv&&G.TDC){G.TDC.m=sc.niv.m;G.TDC.k=sc.niv.k}
    cfg.cpuOn=true;cfg.cpu=1;
    F={a:'p0',b:'p1',g:sc.g,t:{},ck:sc.ck==null?null:sc.ck};if(sc.n===3)F.c='p2';
    const d={a:'p0',b:'p1',g:sc.g};if(sc.n===3)d.c='p2';
    startMatch(d,true);
    // entrées : l'ordi joue les deux premières places, sauf la première en mode « hasard » (une manette tenue au hasard, rejouée à l'identique).
    // La troisième place est toujours tenue au hasard : le jeu ne prévoit jamais l'ordi en troisième.
    let r=sc.graine*7919>>>0;const al=()=>{r=(Math.imul(r,1664525)+1013904223)>>>0;return r/4294967296};const tenu={};
    poll=function(){for(let i=0;i<sc.n;i++){const s=inp[i];if(!s)continue;let q;
      if((sc.mode==='hasard'&&i===0)||i===2){const h=tenu[i]||(tenu[i]={});for(const k of['up','down','left','right','x','b'])if(al()<(h[k]?.08:.04))h[k]=!h[k];q=Object.assign({},h);q.a=q.x||q.b}
      else{q=(M&&phase==='play'&&!paused&&M.freeze<=0&&M.G.bot)?(M.G.bot(M,i)||{}):{};q.a=q.a||q.x||q.b}
      for(const k of BT){const v=!!q[k]&&k!=='start';s.p[k]=v&&!s[k];s[k]=v}}};
    for(let n=1;n<=PAS;n++){
      if(!M||phase!=='play'){out.fin={n,phase,score:M?M.score.slice():null};break}
      if(M.sel&&M.sel.ok)M.sel.ok=M.sel.ok.map(()=>true);
      if(M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2}
      PDT=1/60;CLK+=PDT;__avance(1000/60);ptUpdate(PDT);step(1/60);
      if(n%10===0){render();if(window.ccTick)ccTick()}
      if(n%60===0)out.chaine.push(M?__etat({S:M.S,score:M.score,freeze:M.freeze,msg:M.msg},4,20000):'-');
      if(CAPT.includes(n)&&M){const im=__imageCanvas();out.capt.push({n,exact:im.exact,gros:im.gros,etat:__etat({S:M.S,score:M.score,freeze:M.freeze,msg:M.msg}),vig:vig?__vignette():null})}
    }
    if(!out.fin&&M)out.fin={n:PAS,phase,score:M.score.slice()};
  }catch(e){out.err=String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}
  out.journal=ERRS.list().reduce((a,e)=>a+(e.n||1),0)-e0;
  poll=function(){};
  return out},{sc,PAS,CAPT,vig:true});

// ---------- les écrans de menus ----------
async function ecrans(pg){
  const L=[],photo=async nom=>{if(!garde(nom))return;await pg.evaluate(()=>__avance(2000));
    const png=await pg.screenshot({animations:'disabled',caret:'hide'});L.push({nom,png:sha(png),buf:png})};
  const ev=async(f,x)=>{try{return await pg.evaluate(f,x)}catch(e){throw new Error('écrans, étape « '+String(f).slice(0,80)+' » : '+String(e.message).split('\n')[0])}};
  await ev(()=>{__graine(5);toSetup();ACCUEIL.vue('home')});await photo('écran · accueil');
  await ev(()=>ACCUEIL.vue('file'));await photo('écran · la file');
  await ev(()=>ACCUEIL.vue('tour'));await photo('écran · tournoi');
  await ev(()=>ACCUEIL.vue('regl'));const onglets=await ev(()=>[...document.querySelectorAll('.rt')].map(b=>b.textContent));
  for(const t of onglets){const ok=await ev(t=>{const b=[...document.querySelectorAll('.rt')].find(x=>x.textContent===t);if(b)b.click();return !!b},t);if(ok)await photo('écran · réglages · '+t)}
  await ev(()=>ACCUEIL.vue('home'));
  const jeux=await ev(()=>Object.keys(GAMES));
  for(const g of jeux){await ev(g=>{__graine(9);toSetup();F=null;showPick(g)},g);await photo('écran · jeu · '+g)}
  // pause et résultat, sur une partie de Raquettes
  await ev(()=>{__graine(11);toSetup();F={a:'p0',b:'p1',g:'pong',t:{}};startMatch({a:'p0',b:'p1',g:'pong'},true);passe();
    for(let n=0;n<240;n++){if(M.cc&&!M.cc.done){M.cc.ok=[true,true];M.cc.t=2}PDT=1/60;CLK+=PDT;__avance(1000/60);ptUpdate(PDT);step(1/60)}render();togglePause()});
  await photo('écran · pause');
  await ev(()=>{togglePause();gagne();for(let n=0;n<400&&phase==='play';n++){PDT=1/60;CLK+=PDT;__avance(1000/60);ptUpdate(PDT);step(1/60)}render()});
  await photo('écran · résultat');
  await ev(()=>{toSetup();ACCUEIL.vue('home')});
  return L}

// ---------- déroulé ----------
const t0=Date.now();
// chaque scène dans une page neuve (rien ne passe d'une partie à l'autre), deux pages à la fois
const b=await launch();
const P0=await ouvrir(b);
const L=await scenes(P0.pg);
console.log((MODE_REF?'Référence : ':'Comparaison : ')+L.length+' scènes de jeu, plus les écrans de menus');
const res={version:await P0.pg.evaluate(()=>typeof VERSION!=='undefined'?VERSION:document.querySelector('#ver').textContent),scenes:{},ecrans:{}};
const vigs={},errs=[],durees={};
for(const e of await ecrans(P0.pg)){res.ecrans[e.nom]={png:e.png};vigs[e.nom]=e.buf}
errs.push(...P0.errs);await P0.close();
let k=0;const ouvrier=async()=>{while(k<L.length){const sc=L[k++],t=Date.now(),P=await ouvrir(b);const o=await joue(P.pg,sc);
    for(const c of o.capt){vigs[sc.nom+' @'+c.n]=c.vig;delete c.vig}
    res.scenes[sc.nom]=o;durees[sc.nom]=Date.now()-t;if(P.errs.length)errs.push(sc.nom+' : '+P.errs[0]);await P.close();process.stdout.write('.')}};
await Promise.all([ouvrier(),ouvrier()]);
console.log('');
res.scenes=Object.fromEntries(L.filter(sc=>res.scenes[sc.nom]).map(sc=>[sc.nom,res.scenes[sc.nom]]));
res.erreurs=errs.slice(0,10);
if(process.env.DUREES)console.log(Object.entries(durees).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([n,d])=>n+' '+Math.round(d/100)/10+' s').join('\n'));
await b.close();

const COUVTXT=COUV?couverture(COUVS):null;
const ecrireCouv=()=>{if(COUVTXT){mkdirSync(SORTIE,{recursive:true});writeFileSync(resolve(SORTIE,'couverture.txt'),COUVTXT)}};
const fichier=nom=>nom.replace(/[^a-z0-9àâçéèêëîïôûùüÿ]+/gi,'_').replace(/_+$/,'');
// vignettes des parties en JPEG (légères), photos des menus en PNG (comparées pixel à pixel)
const ecrireVig=(dos,nom,v)=>{if(!v)return;const buf=typeof v==='string'?Buffer.from(v.split(',')[1],'base64'):v;writeFileSync(resolve(dos,fichier(nom)+(typeof v==='string'?'.jpg':'.png')),buf)};
// part des pixels nettement différents entre deux photos (écart de plus de 32 sur une couleur)
const ecart=(a,b)=>{const A=PNG.sync.read(a),B=PNG.sync.read(b);if(A.width!==B.width||A.height!==B.height)return 1;let n=0;
  for(let i=0;i<A.data.length;i+=4)if(Math.abs(A.data[i]-B.data[i])>32||Math.abs(A.data[i+1]-B.data[i+1])>32||Math.abs(A.data[i+2]-B.data[i+2])>32)n++;return n/(A.width*A.height)};

if(MODE_REF){
  if(FILTRE&&existsSync(REF)){const old=JSON.parse(readFileSync(REF,'utf8'));Object.assign(old.scenes,res.scenes);Object.assign(old.ecrans,res.ecrans);old.version=res.version;Object.assign(res,old)}
  mkdirSync(VREF,{recursive:true});
  ecrireCouv();
  writeFileSync(REF,JSON.stringify(res,null,1));
  for(const k in vigs)ecrireVig(VREF,k,vigs[k]);
  const pb=Object.entries(res.scenes).filter(([k,o])=>o.err||o.journal);
  console.log('Référence enregistrée ('+res.version+'), '+Object.keys(res.scenes).length+' scènes, '+Object.keys(res.ecrans).length+' écrans, en '+Math.round((Date.now()-t0)/1000)+' s');
  if(pb.length)console.log('ATTENTION, scènes avec erreur : '+pb.map(([k,o])=>k+' ('+(o.err||o.journal+' au journal')+')').join(' ; '));
  if(errs.length)console.log('ATTENTION, erreurs de page : '+errs.slice(0,3).join(' | '));
  process.exit(0)}

// ---------- comparaison ----------
if(!existsSync(REF)){console.log('Pas de référence : lancer d\'abord « node empreintes.mjs --ref » sur main.');process.exit(2)}
const ref=JSON.parse(readFileSync(REF,'utf8'));
rmSync(SORTIE,{recursive:true,force:true});mkdirSync(SORTIE,{recursive:true});ecrireCouv();
let ident=0,proche=0;const diff=[],manque=[];
for(const [nom,o] of Object.entries(res.scenes)){const r=ref.scenes[nom];if(!r){manque.push(nom+' (nouvelle scène, pas de référence)');continue}
  const pb=[];
  if(o.err)pb.push('erreur : '+o.err);
  if(o.journal!==r.journal)pb.push('journal des erreurs : '+r.journal+' → '+o.journal);
  const kc=o.chaine.findIndex((h,i)=>h!==r.chaine[i]);if(kc>=0||o.chaine.length!==r.chaine.length)pb.push('la partie diverge à '+(kc>=0?(kc+1)+' s':'la fin'));
  if(JSON.stringify(o.fin)!==JSON.stringify(r.fin))pb.push('fin : '+JSON.stringify(r.fin)+' → '+JSON.stringify(o.fin));
  let px=false;
  o.capt.forEach((c,i)=>{const q=r.capt[i];if(!q)return;if(c.etat!==q.etat)pb.push('état différent à l\'image '+c.n);
    if(c.gros!==q.gros)pb.push('dessin différent à l\'image '+c.n);else if(c.exact!==q.exact)px=true;
    if(c.gros!==q.gros||c.exact!==q.exact)ecrireVig(SORTIE,nom+' @'+c.n,vigs[nom+' @'+c.n])});
  if(pb.length)diff.push({nom,pb});else if(px)proche++;else ident++}
for(const [nom,o] of Object.entries(res.ecrans)){const r=ref.ecrans[nom];if(!r){manque.push(nom+' (nouvel écran)');continue}
  if(o.png===r.png){ident++;continue}
  const f=resolve(VREF,fichier(nom)+'.png'),e=existsSync(f)?ecart(readFileSync(f),vigs[nom]):1;
  if(e<0.0005)proche++;else{diff.push({nom,pb:['photo différente ('+(e*100).toFixed(2)+' % des pixels)']});ecrireVig(SORTIE,nom,vigs[nom])}}
for(const nom of Object.keys(ref.scenes))if(!res.scenes[nom]&&garde(nom))manque.push(nom+' (scène disparue)');
for(const nom of Object.keys(ref.ecrans))if(!res.ecrans[nom]&&garde(nom))manque.push(nom+' (écran disparu)');
console.log('\nRéférence : '+ref.version+'\nVersion testée : '+res.version);
console.log('Identiques : '+ident+(proche?'   ·   à un pixel près (même état et même image grossière, ou photo de menu presque identique) : '+proche:''));
for(const d of diff)console.log('DIFFÉRENT  '+d.nom+' : '+d.pb.slice(0,4).join(' ; '));
for(const m of manque)console.log('À VOIR     '+m);
if(errs.length)console.log('Erreurs de page : '+errs.slice(0,3).join(' | '));
if(diff.length)console.log('\nLes vignettes des différences sont dans tests/empreintes/sortie, à comparer avec tests/empreintes/ref.');
console.log('Durée : '+Math.round((Date.now()-t0)/1000)+' s');
console.log(diff.length||manque.length||errs.length?'\nDES DIFFÉRENCES : à expliquer avant de fusionner.':'\nRien n\'a bougé.');
process.exitCode=diff.length||errs.length?1:0;

// ---------- carte du code exécuté ----------
// Pour chaque bloc de script du jeu : on peint, caractère par caractère, ce qui a tourné dans au moins une page.
// Ce qui n'a jamais tourné n'est pas forcément mort (manette réelle, tactile, clavier, réglages...) : c'est une liste de suspects.
function couverture(pages){
  const html=readFileSync(process.env.JEU?resolve(process.env.JEU):resolve(here,'..','index.html'),'utf8'),blocs=new Map();
  for(const page of pages)for(const e of page){if(!e.source||!/index\.html/.test(e.url))continue;
    let B=blocs.get(e.source);if(!B){B={src:e.source,vu:new Uint8Array(e.source.length)};blocs.set(e.source,B)}
    const peint=new Uint8Array(e.source.length).fill(1);
    // V8 : la première plage d'une fonction la couvre entière, les suivantes sont imbriquées et prennent le dessus
    for(const f of e.functions)for(const r of f.ranges)peint.fill(r.count>0?1:0,r.startOffset,r.endOffset);
    for(let i=0;i<peint.length;i++)if(peint[i])B.vu[i]=1}
  const ligne=off=>{let n=1;for(let i=0;i<off;i++)if(html.charCodeAt(i)===10)n++;return n};
  let tot=0,mort=0;const trous=[];
  // les images (data:...;base64) écrites dans les scripts ne sont pas du code : on les retire du compte
  for(const B of blocs.values()){const base=html.indexOf(B.src);
    for(const m of B.src.matchAll(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]+/g))B.vu.fill(2,m.index,m.index+m[0].length);
    for(let i=0;i<B.src.length;){if(B.vu[i]){i++;continue}let j=i;while(j<B.src.length&&!B.vu[j])j++;
      const txt=B.src.slice(i,j),utile=txt.replace(/\s+/g,'').length;if(utile>=40)trous.push({off:base+i,n:utile,debut:txt.trim().slice(0,110).replace(/\s+/g,' ')});i=j}
    for(let i=0;i<B.src.length;i++){if(B.vu[i]===2||/\s/.test(B.src[i]))continue;tot++;if(!B.vu[i])mort++}}
  trous.sort((a,b)=>b.n-a.n);
  const L=['Code jamais exécuté pendant le filet (suspects, pas forcément du code mort)','',
    'Code des scripts (hors espaces et hors images) : '+tot+' caractères. Jamais exécuté : '+mort+' ('+(100*mort/tot).toFixed(1)+' %).','',
    'Les 150 plus gros morceaux (taille hors espaces, ligne dans index.html, début du texte) :'];
  for(const t of trous.slice(0,150))L.push(String(t.n).padStart(7)+'  l.'+String(ligne(t.off)).padEnd(6)+' '+t.debut);
  console.log('Couverture : '+(100*mort/tot).toFixed(1)+' % du code jamais exécuté pendant le filet (détail dans tests/empreintes/sortie/couverture.txt)');
  return L.join('\n')+'\n'}
