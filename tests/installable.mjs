// Lot 46 : vérifie que le jeu s'installe comme une application et marche sans réseau.
//   node installable.mjs
// Le jeu est copié dans un dossier temporaire et servi par un petit serveur web local (http://localhost),
// car un service worker ne fonctionne pas en fichier local. Ce test ne remplace pas l'essai sur le Pixel.
import {launch} from './lib.mjs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve,join,extname} from 'node:path';
import {mkdtempSync,cpSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
const here=dirname(fileURLToPath(import.meta.url)),racine=resolve(here,'..');
const dos=mkdtempSync(join(tmpdir(),'mash-'));
for(const f of ['index.html','manifest.webmanifest','sw.js','icones','musiques'])cpSync(join(racine,f),join(dos,f),{recursive:true});
const TYPES={'.ogg':'audio/ogg','.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
const srv=createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=join(dos,p);
  if(!f.startsWith(dos)||!existsSync(f)){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':TYPES[extname(f)]||'application/octet-stream','cache-control':'public, max-age=0, must-revalidate'});r.end(readFileSync(f))});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const URL0='http://localhost:'+srv.address().port+'/';
let ok=0,ko=0;const v=(c,m,x)=>{if(c){ok++;console.log('   ok   '+m)}else{ko++;console.log('   ÉCHEC '+m+(x!==undefined?' : '+JSON.stringify(x).slice(0,300):''))}};
const boot=async pg=>{for(let k=0;k<200;k++){if(await pg.evaluate(()=>typeof ERRS!=='undefined'&&!!ERRS.boot).catch(()=>false))return true;await pg.waitForTimeout(100)}return false};

const b=await launch();const ctx=await b.newContext({viewport:{width:915,height:412},isMobile:true,hasTouch:true}),pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
try{
  console.log('1. Manifeste et icônes');
  await pg.goto(URL0);v(await boot(pg),'le jeu démarre servi en http');
  const man=await pg.evaluate(async()=>{const m=await (await fetch('manifest.webmanifest')).json();const ic=[];
    for(const i of m.icons){const r=await fetch(i.src);const bm=r.ok?await createImageBitmap(await r.blob()):null;ic.push({src:i.src,sizes:i.sizes,ok:r.ok,w:bm&&bm.width,h:bm&&bm.height,purpose:i.purpose})}return{m,ic}});
  v(man.m.name==='Mash Potes'&&man.m.short_name,'nom et nom court',man.m.name);
  v(man.m.display==='fullscreen'&&man.m.orientation==='landscape','plein écran et paysage');
  for(const i of man.ic)v(i.ok&&i.sizes===i.w+'x'+i.h,'icône '+i.src+' ('+i.purpose+') à la bonne taille',i);
  const cdp=await ctx.newCDPSession(pg);
  const am=await cdp.send('Page.getAppManifest');v(!am.errors||!am.errors.length,'Chrome lit le manifeste sans erreur',am.errors);
  // les fenêtres de test sont en navigation privée, où Chrome n'installe jamais rien : on vérifie avec un vrai profil
  {const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
    const exe=process.env.CHROME||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined);
    const pc=await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(),'mash-profil-')),{executablePath:exe,args:['--no-sandbox'],viewport:{width:915,height:412}});
    const p2=pc.pages()[0]||await pc.newPage();await p2.goto(URL0);await boot(p2);
    await p2.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(r,10000))]));
    const c2=await pc.newCDPSession(p2);let inst;try{inst=await c2.send('Page.getInstallabilityErrors')}catch(e){inst={err:String(e)}}
    v(inst.installabilityErrors&&inst.installabilityErrors.length===0,'Chrome juge le jeu installable (profil normal)',inst);
    await pc.close()}

  console.log('2. Service worker');
  const pret=await pg.evaluate(()=>Promise.race([navigator.serviceWorker.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),15000))]));
  v(pret,'le service worker est actif');
  await pg.reload();await boot(pg);
  v(await pg.evaluate(()=>!!navigator.serviceWorker.controller),'il gère la page après rechargement');
  v(await pg.evaluate(async()=>!!(await caches.match('./'))),'une copie du jeu est gardée');

  console.log('2 bis. Musiques à la demande');
  const debut=await pg.evaluate(async()=>{
    window.lues=[];
    const original=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer.duration>1)lues.push(this);
      return original.apply(this,args)
    };
    window.choisir=k=>{document.querySelector('[data-piste="'+k+'"]').click();musicTick()};
    window.attendrePiste=async n=>{
      const fin=performance.now()+12000;
      while(performance.now()<fin&&lues.length<n){await new Promise(r=>setTimeout(r,40));musicTick()}
      return lues.length===n
    };
    const aucune=!(await caches.keys()).some(k=>k.includes('musiques'));
    cfg.vm=0;choisir('race');await new Promise(r=>setTimeout(r,150));
    const coupe=!(await caches.keys()).some(k=>k.includes('musiques'));
    cfg.vm=2;choisir('sumo');choisir('pong');
    const lu=await attendrePiste(1),p=lues[0];
    const urls=await (await caches.open('mash-potes-musiques-1')).keys();
    return {aucune,coupe,lu:lu&&p.loop&&p.buffer.duration>30,
      cache:urls.some(r=>r.url.includes('/pong-'))&&!urls.some(r=>r.url.includes('/race-'))}
  });
  v(debut.aucune,'aucune musique de partie téléchargée à l’installation');
  v(debut.coupe,'aucun chargement avec la musique coupée');
  v(debut.lu&&debut.cache,'changement rapide, la dernière piste sélectionnée démarre et reste en cache',debut);
  const jeu=await pg.evaluate(async()=>{
    const attends=ms=>new Promise(r=>setTimeout(r,ms));
    if(!lues.length)return {};
    F={a:'p0',b:'cpu',g:'pong',t:{}};startMatch({a:'p0',b:'cpu',g:'pong'},true);
    musicTick();const p=lues.at(-1),nb=lues.length;paused=true;musicTick();await attends(350);
    const pause=p.playbackRate.value===0;
    paused=false;musicTick();await attends(150);
    const reprise=p.playbackRate.value===1&&lues.length===nb;
    M.score[1]=M.to-1;musicTick();await attends(750);
    const chaud=p.playbackRate.value>1;
    point(1);musicTick();const defaite=lues.some(s=>!s.loop&&Math.abs(s.buffer.duration-1.6)<.01);
    return {pause,reprise,chaud,defaite}
  });
  v(jeu.pause&&jeu.reprise,'la pause fige puis reprend la même piste',jeu);
  v(jeu.chaud,'la musique accélère à la balle de match');
  v(jeu.defaite,'signal de fin de match contre l’ordi');
  const remplacement=await pg.evaluate(async()=>{
    const cache=await caches.open('mash-potes-musiques-1');
    await cache.put('./musiques/race-000000000000.ogg',new Response('ancien'));
    const req=(await cache.keys()).find(r=>r.url.includes('/pong-'));
    toSetup();choisir('race');
    const fin=performance.now()+15000;
    while(performance.now()<fin&&!(await cache.keys()).some(r=>/race-(?!000000000000)/.test(r.url)))await new Promise(r=>setTimeout(r,50));
    await new Promise(r=>setTimeout(r,250));
    const urls=(await cache.keys()).map(r=>r.url);
    return req&&urls.includes(req.url)&&urls.some(x=>x.includes('/race-'))&&!urls.some(x=>x.includes('000000000000'))
  });
  v(remplacement,'un nouveau fichier remplace seulement son ancienne version');
  console.log('3. Sans réseau');
  await ctx.setOffline(true);
  await pg.reload();const b2=await boot(pg);
  v(b2,'le jeu démarre sans réseau');
  const musique=await pg.evaluate(async()=>{
    const depart=AudioBufferSourceNode.prototype.start;
    const sons=[];
    AudioBufferSourceNode.prototype.start=function(...args){
      sons.push([this.buffer.duration,this.loop]);return depart.apply(this,args)
    };
    try{
      audioInit();musicTick();
      const limite=performance.now()+20000;
      while(performance.now()<limite&&!sons.some(([d,b])=>b&&d>150)){
        await new Promise(fin=>setTimeout(fin,50));musicTick()
      }
      return sons.some(([d,b])=>!b&&d===3)&&sons.some(([d,b])=>b&&d>150)
    }finally{AudioBufferSourceNode.prototype.start=depart}
  });
  v(musique,'la signature et Funk Velours démarrent sans réseau');
  const bruits=await pg.evaluate(async()=>{
    const r=await audioRender(null,.45,false,()=>{SFX.pock(650);SFX.punch(1)});
    return r.peak>.01&&r.peak<.85&&SFX.bruit('applaudis')
  });
  v(bruits,'impacts et public disponibles après rechargement sans réseau');
  v(await pg.evaluate(()=>Object.keys(GAMES).length===18),'les 18 jeux sont là',await pg.evaluate(()=>Object.keys(GAMES).length));
  v(await pg.evaluate(()=>{try{F={a:'p0',b:'p1',g:'pong',t:{}};startMatch({a:'p0',b:'p1',g:'pong'},true);return phase==='play'}catch(e){return String(e)}})===true,'une partie se lance sans réseau');
  const horsLigne=await pg.evaluate(async()=>{
    let lu=false;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop&&this.buffer.duration>30&&this.buffer.duration<100)lu=true;
      return start.apply(this,args)
    };
    try{
      const fin=performance.now()+12000;
      while(!lu&&performance.now()<fin){musicTick();await new Promise(r=>setTimeout(r,40))}
      const rep=await fetch('musiques/inconnu-000000000000.ogg');
      return {lu,absent:!rep.ok&&!rep.headers.get('content-type')?.includes('html')}
    }finally{AudioBufferSourceNode.prototype.start=start}
  });
  v(horsLigne.lu,'le morceau déjà entendu redémarre sans réseau');
  v(horsLigne.absent,'une piste absente ne renvoie jamais la page du jeu');
  await ctx.setOffline(false);

  console.log('4. Mise à jour');
  const ver0=await pg.evaluate(()=>VERSION);
  writeFileSync(join(dos,'index.html'),readFileSync(join(dos,'index.html'),'utf8').replace(/VERSION='[^']*'/,"VERSION='version de test'"));
  await pg.reload();await boot(pg);
  v(await pg.evaluate(()=>VERSION)==='version de test','la nouvelle version arrive dès le lancement suivant (avant : '+ver0+')');
  await ctx.setOffline(true);await pg.reload();await boot(pg);
  v(await pg.evaluate(()=>VERSION)==='version de test','sans réseau, c\'est la dernière version vue qui démarre');
  await ctx.setOffline(false);

  // Seul le sélecteur de musique est sollicité. Les moteurs et le dessin ne dépendent pas de ces matchs de test.
  console.log('5. Les 18 jeux, les cinq mondes et les cinq boss');
  const studio=await b.newContext({serviceWorkers:'block'}),lecteur=await studio.newPage();
  const erreurSon=[];
  lecteur.on('pageerror',e=>erreurSon.push(e.message));
  await lecteur.addInitScript(()=>{window.requestAnimationFrame=()=>0});
  await lecteur.goto(URL0);
  const titres=await lecteur.evaluate(async()=>{
    audioInit();
    const depart=AudioBufferSourceNode.prototype.start,charge=window.fetch,cles=[],lus=[];
    window.fetch=function(url,...args){
      if(typeof url==='string'&&url.startsWith('musiques/'))cles.push(url.split('/')[1].split('-')[0]);
      return charge.call(window,url,...args)
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop&&this.buffer.duration>30)lus.push(this);
      return depart.apply(this,args)
    };
    phase='play';paused=false;
    const defis={chateau:'dra',jardin:'rei',espace:'vai',pirates:'cap',chambre:'roi'};
    const attend=ms=>new Promise(fin=>setTimeout(fin,ms));
    const r={};
    async function essai(g,s,nom){
      const debut=lus.length;
      M={g,S:s,score:[0,0,0],to:3,done:false,freeze:1};
      const fin=performance.now()+12000;
      do{musicTick();await attend(35)}while(lus.length===debut&&performance.now()<fin);
      const src=lus.at(-1);
      r[nom]=cles.at(-1)===nom&&lus.length===debut+1&&src.buffer.numberOfChannels===2;
      if(s.duel&&src){
        s.duel.e.phase=2;musicTick();await attend(400);
        r[nom]&&=src.playbackRate.value>1&&lus.at(-1)===src
      }
      if(src)lus.length=0
    }
    for(const g of Object.keys(GAMES))if(g!=='td')await essai(g,{},g);
    for(const [st,k] of Object.entries(defis)){
      await essai('td',{th:{st}},st);
      await essai('td',{th:{st},duel:{k,e:{phase:1}}},k==='dra'?'boss':k)
    }
    // Une réponse HTML ne doit pas être décodée comme une piste ni figer le jeu.
    window.fetch=async()=>new Response('<html></html>',{headers:{'Content-Type':'text/html'}});
    M.g='race';musicTick();await attend(70);musicTick();
    r.secours=!!SONGS.race._p&&!lus.length;
    return r
  });
  const total=Object.keys(titres).length;
  v(total===28&&Object.values(titres).every(Boolean)&&!erreurSon.length,'27 lectures stéréo, phases des boss et repli sur réponse HTML',{titres,erreurSon});
  await studio.close();

  const vrais=errs.filter(e=>!/net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
  v(!vrais.length,'aucune erreur de page',vrais);
  v(!(await pg.evaluate(()=>ERRS.list().filter(e=>/installation/.test(e.w||e.where||JSON.stringify(e))).length)),'rien au journal des erreurs pour l\'installation');
}catch(e){ko++;console.log('   ÉCHEC test interrompu : '+String(e).slice(0,300))}
await b.close();srv.close();
console.log('\n'+(ko?ko+' échec(s) sur '+(ok+ko)+' vérifications':'Tout passe : '+ok+' vérifications'));
process.exitCode=ko?1:0;
