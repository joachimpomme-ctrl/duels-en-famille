// Tests rapides, à lancer avant chaque mise en ligne (quelques minutes).
// Ils vérifient que tout démarre, que le filet de sécurité joue son rôle et que des données abîmées ne cassent rien.
import {launch,open,variante,bilan,vivant} from './lib.mjs';
const b=await launch();
const JEUX='pong,race,plane,fight,tron,stars,reflex,sumo,boum,golf,volley,artil,raid'.split(',');
const P2=[{id:'p0',n:'Papa',on:true,lvl:0},{id:'p1',n:'Baptiste',on:true,lvl:0}];
const seuls=(...g)=>Object.fromEntries(JEUX.map(k=>[k,g.includes(k)]));
const reglages=(extra={})=>JSON.stringify(Object.assign({cfg:{players:P2,games:seuls('pong','tron'),mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}},extra));
const attendJeu=async(pg,max=14000)=>{for(let t=0;t<max;t+=250){await pg.evaluate(()=>passe());if(await pg.evaluate(()=>enJeu()))return true;await pg.waitForTimeout(250)}return false};
const attendArret=async(pg,max=20000)=>{for(let t=0;t<max;t+=250){if(await pg.evaluate(()=>{passe();return phase!=='play'}))return true;await pg.waitForTimeout(250)}return false};
const journal=pg=>pg.evaluate(()=>ERRS.list());
// PARTIES=2,4 ne lance que ces parties du test
const P=n=>!process.env.PARTIES||process.env.PARTIES.split(',').includes(String(n));

// ---------- 1. les 13 jeux se lancent, dans les deux affichages de la course ----------
if(P(1)){
bilan.titre('1. Lancement des 13 jeux');
for(const gl of['1','0']){
  const {pg,errs,close}=await open(b,{store:{duels_gl:gl}});
  bilan.check('démarrage ('+(gl==='1'?'carte graphique':'classique')+')',await pg.evaluate(()=>ERRS.boot&&phase==='setup')&&await vivant(pg));
  bilan.check('les 13 jeux sont là',(await pg.evaluate(()=>Object.keys(GAMES).join(',')))===JEUX.join(','));
  bilan.check('version affichée à l\'accueil',/Version du /.test(await pg.evaluate(()=>document.querySelector('#ver').textContent)));
  for(const g of gl==='1'?JEUX:['race','boum']){
    await pg.evaluate(g=>partie(g,true),g);const pret=await attendJeu(pg);await pg.waitForTimeout(400);
    const t=await pg.evaluate(()=>M&&M.S&&M.S.t);
    bilan.check(g+' tourne',pret&&await vivant(pg,300)&&await pg.evaluate(()=>phase)==='play',JSON.stringify({pret,t}))}
  bilan.check('aucune erreur de page',errs.length===0,errs[0]);
  bilan.check('journal des erreurs vide',(await journal(pg)).length===0,JSON.stringify((await journal(pg))[0]));
  await close()}
}

// ---------- 2. une erreur en pleine partie ne fige plus le jeu ----------
if(P(2)){
bilan.titre('2. Filet de sécurité en partie');
for(const [quoi,pose] of[
  ['dessin',()=>{const d=GAMES.pong.draw;let n=0;GAMES.pong.draw=function(m){if(n++===0)throw new Error('panne de test');return d.call(this,m)}}],
  ['calcul',()=>{const u=GAMES.pong.update;let n=0;GAMES.pong.update=function(m,dt){if(n++===0)throw new Error('panne de test');return u.call(this,m,dt)}}],
  ['ordi',()=>{const u=GAMES.pong.bot;let n=0;GAMES.pong.bot=function(m,i){if(n++===0)throw new Error('panne de test');return u.call(this,m,i)}}]]){
  const {pg,close}=await open(b);
  await pg.evaluate(()=>partie('pong',true));await attendJeu(pg);
  await pg.evaluate(pose);await pg.waitForTimeout(500);
  const st=await pg.evaluate(()=>({phase,M:!!M,txt:document.querySelector('#panelBody').textContent,vis:document.querySelector('#panel').classList.contains('on')})),j=await journal(pg);
  bilan.check('erreur dans le '+quoi+' : la boucle continue',await vivant(pg));
  bilan.check('erreur dans le '+quoi+' : message et retour au joueur',st.phase==='result'&&!st.M&&st.vis&&/Souci technique/.test(st.txt),JSON.stringify(st).slice(0,200));
  bilan.check('erreur dans le '+quoi+' : notée dans le journal',j.length===1&&j[0].w==='partie'&&j[0].g==='pong'&&/panne de test/.test(j[0].m),JSON.stringify(j));
  await pg.click('#panelBody [data-act="rematch"]');await attendJeu(pg);await pg.waitForTimeout(600);
  bilan.check('erreur dans le '+quoi+' : la partie relancée tourne',await pg.evaluate(()=>phase==='play'&&M.S.t>0)&&await vivant(pg));
  await close()}
{ // erreur à la préparation du match, puis erreur qui revient à chaque fois
  const {pg,close}=await open(b);
  await pg.evaluate(()=>{const r=GAMES.tron.reset;let n=0;GAMES.tron.reset=function(m){if(n++===0)throw new Error('panne à la préparation');return r.call(this,m)};partie('tron',true)});await pg.waitForTimeout(400);
  bilan.check('erreur à la préparation : message, pas de blocage',await pg.evaluate(()=>phase==='result'&&/Souci technique/.test(document.querySelector('#panelBody').textContent))&&await vivant(pg));
  await pg.evaluate(()=>{GAMES.pong.update=function(){throw new Error('panne permanente')};partie('pong',true)});await attendArret(pg);await pg.waitForTimeout(300);
  bilan.check('erreur permanente : message',await pg.evaluate(()=>phase==='result'));
  await pg.click('#panelBody [data-act="rematch"]');await attendArret(pg);await pg.waitForTimeout(300);
  bilan.check('erreur permanente : relance, de nouveau le message, toujours vivant',await pg.evaluate(()=>phase==='result')&&await vivant(pg));
  await pg.click('#panelBody [data-act="menu"]');await pg.waitForTimeout(300);
  bilan.check('retour au menu possible',await pg.evaluate(()=>phase==='setup'));
  await pg.evaluate(()=>partie('golf',true));await attendJeu(pg);
  bilan.check('un autre jeu se lance ensuite',await pg.evaluate(()=>phase==='play')&&await vivant(pg));
  bilan.check('le lien vers le journal apparaît à l\'accueil',await pg.evaluate(()=>{toSetup();return !!document.querySelector('#errlink')}));
  await pg.click('#errlink');await pg.waitForTimeout(200);
  bilan.check('le journal s\'ouvre et se lit',/panne permanente/.test(await pg.evaluate(()=>document.querySelector('#errlog pre').textContent)));
  await close()}
{ // tournoi : le match est rejoué, puis change de jeu à la deuxième panne
  const {pg,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.click('#start');await pg.waitForTimeout(1000);
  const g0=await pg.evaluate(()=>T.sched[0].g),autre=g0==='pong'?'tron':'pong';
  await pg.evaluate(g=>{GAMES[g].update=function(){throw new Error('panne en tournoi')}},g0);
  await pg.click('#panelBody [data-act="adv"]');await attendArret(pg);await pg.waitForTimeout(300);
  let st=await pg.evaluate(()=>({phase,i:T.i,g:T.sched[0].g,txt:document.querySelector('#panelBody').textContent}));
  bilan.check('tournoi : première panne, match à rejouer',st.phase==='intro'&&st.i===0&&st.g===g0&&/à rejouer/.test(st.txt),JSON.stringify(st).slice(0,240));
  await pg.waitForTimeout(900);await pg.click('#panelBody [data-act="adv"]');await attendArret(pg);await pg.waitForTimeout(300);
  st=await pg.evaluate(()=>({phase,i:T.i,g:T.sched[0].g,txt:document.querySelector('#panelBody').textContent}));
  bilan.check('tournoi : deuxième panne, le match passe sur un autre jeu',st.phase==='intro'&&st.i===0&&st.g===autre&&/autre jeu/.test(st.txt),JSON.stringify(st).slice(0,240));
  await pg.waitForTimeout(900);await pg.click('#panelBody [data-act="adv"]');const pret=await attendJeu(pg);
  await pg.evaluate(()=>gagne());await attendArret(pg,40000);await pg.waitForTimeout(200);
  st=await pg.evaluate(()=>({phase,i:T&&T.i,j:T&&T.stats.p0.j}));
  bilan.check('tournoi : le match de remplacement va au bout et compte',pret&&st.phase==='result'&&st.i===1&&st.j===1,JSON.stringify(st));
  await close()}
{ // tâche annexe en panne (musique), et erreur à l'accueil
  const {pg,close}=await open(b);
  await pg.evaluate(()=>{musicTick=function(){throw new Error('panne musique')};partie('pong',true)});await attendJeu(pg);await pg.waitForTimeout(800);
  const j=await journal(pg);
  bilan.check('musique en panne : le jeu tourne quand même',await pg.evaluate(()=>phase==='play')&&await vivant(pg));
  bilan.check('musique en panne : notée sans inonder le journal',j.length===1&&/musique/.test(j[0].w)&&j[0].n<=4,JSON.stringify(j));
  await close()}
}

// ---------- 3. un module qui casse au chargement n'emporte plus le reste ----------
if(P(3)){
bilan.titre('3. Module en panne au chargement');
const casse=(ancre)=>s=>s.replace(ancre,ancre+'throw new Error("module en panne (test)");');
for(const [nom,ancre,manque,essai] of[
  ['mini-golf','(function(){\n  const FX=','golf','boum'],
  ['journal des manettes','const PADLOG=(function(){\n',null,'pong'],
  ['palmarès',"(function(){\n  const AL=['Aide : non'",null,'tron'],
  ['affichage carte graphique','const GX=(function(){\n',null,'boum'],
  ['son nouvelle génération',null,null,'pong']]){
  let url;
  if(ancre)url=variante(casse(ancre));
  else url=variante(s=>{const k=s.lastIndexOf('<script>\n"use strict";\n(function(){',s.indexOf('/* ================= démarrage'));const a='<script>\n"use strict";\n(function(){';return s.slice(0,k)+a+'throw new Error("module en panne (test)");'+s.slice(k+a.length)});
  const {pg,close}=await open(b,{url});
  const st=await pg.evaluate(()=>({boot:ERRS.boot,phase,init:ERRS.init,jeux:Object.keys(GAMES).join(','),ver:document.querySelector('#ver').textContent,secours:!!document.querySelector('#rescue')}));
  bilan.check(nom+' en panne : le jeu démarre',st.boot&&st.phase==='setup'&&await vivant(pg),JSON.stringify(st).slice(0,200));
  bilan.check(nom+' en panne : signalé à l\'accueil et dans le journal',st.init>=1&&/ne s'est pas chargé/.test(st.ver)&&(await journal(pg)).some(e=>e.w==='chargement'),st.ver);
  if(manque)bilan.check(nom+' en panne : seul ce jeu manque',st.jeux===JEUX.filter(g=>g!==manque).join(','),st.jeux);
  await pg.evaluate(g=>partie(g,true),essai);const pret=await attendJeu(pg);
  bilan.check(nom+' en panne : on peut jouer à '+essai,pret&&await vivant(pg)&&await pg.evaluate(()=>phase==='play'));
  await pg.evaluate(()=>gagne());await attendArret(pg,40000);await pg.waitForTimeout(200);
  bilan.check(nom+' en panne : la fin de match passe',await pg.evaluate(()=>phase)==='result');
  if(nom==='affichage carte graphique'){await pg.evaluate(()=>partie('race',true));await pg.waitForTimeout(6000);
    bilan.check('course sans son module d\'affichage : pas de blocage',await vivant(pg)&&['play','result','setup'].includes(await pg.evaluate(()=>phase)),await pg.evaluate(()=>phase))}
  await close()}
{ // le cœur lui-même casse : écran de secours
  const {pg,close}=await open(b,{url:variante(s=>s.replace('const $=s=>document.querySelector(s);','throw new Error("cœur en panne (test)");const $=s=>document.querySelector(s);'))});
  await pg.waitForTimeout(2200);
  bilan.check('cœur en panne : écran de secours avec le détail',await pg.evaluate(()=>{const r=document.querySelector('#rescue');return !!r&&/n'a pas pu démarrer/.test(r.textContent)&&/cœur en panne/.test(r.textContent)}));
  await close()}
}

// ---------- 4. données enregistrées abîmées ----------
if(P(4)){
bilan.titre('4. Données enregistrées abîmées');
const K='duels-famille-v2',sain=reglages();
const cas={
  'texte illisible':{[K]:'{{{pas du json'},'null':{[K]:'null'},'tableau':{[K]:'[1,2,3]'},
  'joueurs = texte':{[K]:JSON.stringify({cfg:{players:'x'}})},'joueurs vides':{[K]:JSON.stringify({cfg:{players:[]}})},
  'joueurs abîmés':{[K]:JSON.stringify({cfg:{players:[null,{n:5},{n:'<img src=x onerror=window.XSS=1>',on:1,kt:'x',av:-3,ch:1e9,sb:{},aid:'z'},{n:'Ok',on:true,av:'oups'}],games:'oui',mode:42,cpu:'fort',ph:'zz',vm:99,vs:'x',cn:5,cf:[1]}})},
  'aucun jeu coché':{[K]:JSON.stringify({cfg:{players:P2,games:seuls(),v:2}})},
  '40 joueurs':{[K]:JSON.stringify({cfg:{players:Array.from({length:40},(_,i)=>({id:'p'+i,n:'Joueur au très long nom '+i,on:true,lvl:0})),v:2}})},
  'tournoi sans scores':{[K]:reglages({T:{sched:[{a:'p0',b:'p1',g:'pong'}],names:{p0:'Papa',p1:'Baptiste'},i:0}})},
  'tournoi avec un jeu disparu':{[K]:reglages({T:{sched:[{a:'p0',b:'p1',g:'ancienjeu'}],names:{p0:'Papa',p1:'Baptiste'},i:0,stats:{p0:{j:0,v:0,pf:0,pc:0},p1:{j:0,v:0,pf:0,pc:0}}}})},
  'tournoi avec un joueur sans scores':{[K]:reglages({T:{sched:[{a:'p0',b:'p9',g:'pong'}],names:{p0:'Papa'},i:0,stats:{p0:{j:0,v:0,pf:0,pc:0}}}})},
  'tournoi au numéro de match faux':{[K]:reglages({T:{sched:[{a:'p0',b:'p1',g:'pong'}],names:{},i:'2',stats:{p0:{j:0,v:0,pf:0,pc:0},p1:{j:0,v:0,pf:0,pc:0}}}})},
  'gagnant reste abîmé':{[K]:reglages({T:{sched:[{a:'p0',b:'p1',g:'pong',to:3}],names:{},i:0,stats:{p0:{j:0,v:0,pf:0,pc:0},p1:{j:0,v:0,pf:0,pc:0}},roi:{q:'x'}}})},
  'palmarès au mauvais format':{[K]:sain,'duels-famille-palmares-v1':JSON.stringify({pl:'x'})},
  'palmarès avec fiches abîmées':{[K]:sain,'duels-famille-palmares-v1':JSON.stringify({pl:{p0:null,p1:{n:5,t:'x'},p2:{n:'Z',t:1,tp:1,mj:2,mv:1,bs:1,cs:0,g:{pong:1}}}})},
  'palmarès illisible':{[K]:sain,'duels-famille-palmares-v1':'{{'},
  'visages abîmés':{[K]:sain,'duels_visages':JSON.stringify({c:{p0:{P:'x'}},x:1})},
  'journal des manettes abîmé':{[K]:sain,'duels_padlog':JSON.stringify([null,5,{t:'x'},{k:'c'},'z'])},
  'journal des erreurs abîmé':{[K]:sain,'duels_erreurs':JSON.stringify([null,5,{m:3},'z'])},
  'journal des erreurs illisible':{[K]:sain,'duels_erreurs':'{{'},
  'affichage course abîmé':{[K]:sain,'duels_gl':'{{'},
};
for(const [nom,store] of Object.entries(cas)){
  const {pg,errs,close}=await open(b,{store});
  const st=await pg.evaluate(()=>({boot:ERRS.boot,phase,jeux:Object.keys(GAMES).filter(k=>cfg.games[k]).length,T:!!T,xss:!!window.XSS,reprise:getComputedStyle(document.querySelector('#resume')).display!=='none'}));
  let ok=st.boot&&st.phase==='setup'&&!st.xss&&await vivant(pg),fin='';
  if(/^tournoi|gagnant/.test(nom))ok=ok&&!st.T&&!st.reprise&&(await journal(pg)).some(e=>e.w==='données enregistrées');
  if(ok&&st.jeux){   // un tournoi complet d'un match : lancement, fin de match, écran de résultat
    await pg.click('#start');await pg.waitForTimeout(1000);
    if(await pg.evaluate(()=>phase)==='intro'){await pg.click('#panelBody [data-act="adv"]');const pret=await attendJeu(pg);await pg.evaluate(()=>gagne());await attendArret(pg,40000);await pg.waitForTimeout(200);fin=await pg.evaluate(()=>phase);ok=ok&&pret&&fin==='result'&&await vivant(pg)}
    else{fin='pas lancé';ok=false}}
  bilan.check(nom,ok&&errs.length===0,JSON.stringify(st)+' fin='+fin+' '+(errs[0]||''));
  await close()}
for(const [nom,init] of[['stockage interdit',()=>{Object.defineProperty(window,'localStorage',{get(){throw new DOMException('refusé','SecurityError')}})}],
  ['stockage plein',()=>{Storage.prototype.setItem=function(){throw new DOMException('plein','QuotaExceededError')}}]]){
  const {pg,errs,close}=await open(b,{init});
  await pg.evaluate(()=>partie('pong',false));const pret=await attendJeu(pg);await pg.evaluate(()=>gagne());await attendArret(pg,40000);await pg.waitForTimeout(200);
  bilan.check(nom,pret&&await pg.evaluate(()=>ERRS.boot&&phase==='result')&&await vivant(pg)&&errs.length===0,errs[0]);
  await close()}
}

// ---------- 5. navigateur incomplet ----------
if(P(5)){
bilan.titre('5. Navigateur incomplet');
const envs={
  'sans WebGL':()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(t))return null;return g.apply(this,arguments)}},
  'WebGL qui refuse':()=>{const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t){if(/webgl/.test(t))throw new Error('refus');return g.apply(this,arguments)}},
  'sans son':()=>{window.AudioContext=undefined;window.webkitAudioContext=undefined},
  'son qui refuse':()=>{window.AudioContext=function(){throw new Error('refus')}},
  'sans manettes':()=>{Object.defineProperty(Navigator.prototype,'getGamepads',{value:undefined,configurable:true})},
  'manettes qui refusent':()=>{Object.defineProperty(Navigator.prototype,'getGamepads',{value(){throw new Error('refus')},configurable:true})},
  'sans anti-veille':()=>{Object.defineProperty(Navigator.prototype,'wakeLock',{value:undefined,configurable:true})},
  'sans matchMedia':()=>{window.matchMedia=undefined},
  'sans plein écran':()=>{Element.prototype.requestFullscreen=undefined},
  'peu de mémoire':()=>{Object.defineProperty(Navigator.prototype,'deviceMemory',{value:2,configurable:true})},
  'écran tactile':()=>{Object.defineProperty(Navigator.prototype,'maxTouchPoints',{value:5,configurable:true});const mm=window.matchMedia;window.matchMedia=q=>/coarse/.test(q)?{matches:true,addEventListener(){},addListener(){}}:mm.call(window,q)},
};
for(const [nom,init] of Object.entries(envs)){
  const {pg,errs,close}=await open(b,{init});const res=[];
  for(const g of['race','golf']){await pg.evaluate(g=>{audioInit();partie(g,true)},g);const pret=await attendJeu(pg);res.push(pret&&await vivant(pg,300))}
  bilan.check(nom,await pg.evaluate(()=>ERRS.boot)&&res.every(Boolean)&&errs.length===0&&(await journal(pg)).length===0,JSON.stringify(res)+' '+(errs[0]||'')+JSON.stringify((await journal(pg))[0]||''));
  await close()}
}

// ---------- 6. entrées au hasard, version courte ----------
if(P(6)){
bilan.titre('6. Entrées au hasard (court)');
{const {pg,errs,close}=await open(b);await pg.evaluate(()=>rafOff());
  for(const g of JEUX)for(const mode of['pvp','cpu']){
    const r=await pg.evaluate(([g,m,s])=>fuzz(g,1200,s,m,20),[g,mode,JEUX.indexOf(g)*13+(mode==='cpu'?7:3)]);
    bilan.check(g+' '+mode,!r.err&&!r.nan.length&&r.journal===0&&r.pas===1200,JSON.stringify(r).slice(0,300))}
  const z=await pg.evaluate(()=>zap(40,99));
  bilan.check('40 changements de jeu brutaux',!z.err&&z.journal===0&&z.n===40,JSON.stringify(z));
  bilan.check('aucune erreur de page',errs.length===0,errs[0]);await close()}
}

await b.close();bilan.fin();
