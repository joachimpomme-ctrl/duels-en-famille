// Fabrique la vignette d'un jeu pour l'accueil : le jeu tourne tout seul quelques secondes, puis une image 640 x 360 est prise.
// Usage : node vignettes.mjs boum [secondes]     (PLAYWRIGHT_PATH et CHROME comme pour les tests)
// Écrit vignette-<jeu>.jpg et affiche la ligne à coller dans la table VIG du bloc « lot 23 » de index.html.
import {writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {launch,ADRESSE} from './lib.mjs';
const here=dirname(fileURLToPath(import.meta.url)),g=process.argv[2],sec=+(process.argv[3]||6);
if(!g){console.log('Usage : node vignettes.mjs <jeu> [secondes]');process.exit(1)}
const b=await launch(),ctx=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:640/1198}),pg=await ctx.newPage();
await pg.addInitScript({path:resolve(here,'harness.js')});await pg.goto(ADRESSE);await pg.waitForTimeout(500);
const ok=await pg.evaluate(g=>{if(!GAMES[g])return false;const L=pickList();F={a:L[0],b:L[1],g,t:{}};startMatch({a:L[0],b:L[1],g},true);
  // les deux joueurs sont menés par l'ordi, pour une image vivante
  const rp=poll;poll=function(){rp();if(!M||phase!=='play')return;if(M.sel)M.sel.ok=M.sel.ok.map(()=>true);if(M.cc&&!M.cc.done){M.cc.ok=M.cc.ok.map(()=>true);M.cc.t=2}
    for(let i=0;i<2;i++){const s=inp[i];let n={};try{n=(!paused&&M.freeze<=0)?(M.G.bot(M,i)||{}):{}}catch(e){}n.a=n.a||n.x||n.b;for(const q of BT){const v=!!n[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};return true},g);
if(!ok){console.log('Jeu inconnu : '+g);await b.close();process.exit(1)}
await pg.waitForTimeout(sec*1000);
// sans le bandeau des scores, en 16/9
const img=await pg.screenshot({type:'jpeg',quality:78,clip:{x:41,y:46,width:1198,height:674}});
writeFileSync(resolve(here,'vignette-'+g+'.jpg'),img);
console.log(g+":'data:image/jpeg;base64,"+img.toString('base64')+"',");
await b.close();
