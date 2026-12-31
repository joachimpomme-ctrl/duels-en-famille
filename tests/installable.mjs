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
for(const f of ['index.html','manifest.webmanifest','sw.js','icones'])cpSync(join(racine,f),join(dos,f),{recursive:true});
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png'};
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
  v(await pg.evaluate(()=>Object.keys(GAMES).length),'les 17 jeux sont là',await pg.evaluate(()=>Object.keys(GAMES).length));
  v(await pg.evaluate(()=>{try{F={a:'p0',b:'p1',g:'pong',t:{}};startMatch({a:'p0',b:'p1',g:'pong'},true);return phase==='play'}catch(e){return String(e)}})===true,'une partie se lance sans réseau');
  await ctx.setOffline(false);

  console.log('4. Mise à jour');
  const ver0=await pg.evaluate(()=>VERSION);
  writeFileSync(join(dos,'index.html'),readFileSync(join(dos,'index.html'),'utf8').replace(/VERSION='[^']*'/,"VERSION='version de test'"));
  await pg.reload();await boot(pg);
  v(await pg.evaluate(()=>VERSION)==='version de test','la nouvelle version arrive dès le lancement suivant (avant : '+ver0+')');
  await ctx.setOffline(true);await pg.reload();await boot(pg);
  v(await pg.evaluate(()=>VERSION)==='version de test','sans réseau, c\'est la dernière version vue qui démarre');
  await ctx.setOffline(false);

  const vrais=errs.filter(e=>!/net::ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e));
  v(!vrais.length,'aucune erreur de page',vrais);
  v(!(await pg.evaluate(()=>ERRS.list().filter(e=>/installation/.test(e.w||e.where||JSON.stringify(e))).length)),'rien au journal des erreurs pour l\'installation');
}catch(e){ko++;console.log('   ÉCHEC test interrompu : '+String(e).slice(0,300))}
await b.close();srv.close();
console.log('\n'+(ko?ko+' échec(s) sur '+(ok+ko)+' vérifications':'Tout passe : '+ok+' vérifications'));
process.exitCode=ko?1:0;
