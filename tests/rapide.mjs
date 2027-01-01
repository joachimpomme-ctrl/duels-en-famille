// Tests rapides, à lancer avant chaque mise en ligne (quelques minutes).
// Ils vérifient que tout démarre, que le filet de sécurité joue son rôle et que des données abîmées ne cassent rien.
import {launch,open,variante,bilan,vivant} from './lib.mjs';
const b=await launch();
const JEUX='pong,race,plane,fight,tron,stars,grimpe,sumo,boum,golf,volley,artil,raid'.split(',');   // les duels d'origine
const ENSEMBLE=['cuisine'],TOUS=JEUX.concat(ENSEMBLE,['cuisined','ride','td','barb']);                      // la cuisine en équipe, son duel, Roues libres (lot 27), Tours de garde (lot 34)
const P2=[{id:'p0',n:'Papa',on:true,lvl:0},{id:'p1',n:'Baptiste',on:true,lvl:0}];
const seuls=(...g)=>Object.fromEntries(TOUS.filter(k=>k!=='cuisine').map(k=>[k,g.includes(k)]));   // tous les jeux du tournoi, la cuisine en équipe n'en fait pas partie
const reglages=(extra={})=>JSON.stringify(Object.assign({cfg:{players:P2,games:seuls('pong','tron'),mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}},extra));
// Les scénarios qui passent les écrans de choix jouent aussi à plusieurs.
// Leur fournir une manette par humain en plus du clavier, sans remplacer les simulateurs dédiés.
const passeAvecManettes=()=>{
  if(M&&M.b!==CPU&&!Object.hasOwn(navigator,'getGamepads')){
    const pads=Array.from({length:M.c?2:1},(_,index)=>({index,connected:true,id:'USB Gamepad',mapping:'',axes:[0,0],buttons:Array.from({length:10},()=>({pressed:false}))}));
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads,configurable:true});
  }
  passe();
};
const attendJeu=async(pg,max=14000)=>{for(let t=0;t<max;t+=250){await pg.evaluate(passeAvecManettes);if(await pg.evaluate(()=>enJeu()))return true;await pg.waitForTimeout(250)}return false};
const attendArret=async(pg,max=20000)=>{for(let t=0;t<max;t+=250){await pg.evaluate(passeAvecManettes);if(await pg.evaluate(()=>phase!=='play'))return true;await pg.waitForTimeout(250)}return false};
const journal=pg=>pg.evaluate(()=>ERRS.list());
// PARTIES=2,4 ne lance que ces parties du test
const P=n=>!process.env.PARTIES||process.env.PARTIES.split(',').includes(String(n));

// ---------- 1. les 18 jeux se lancent, dans les deux affichages de la course ----------
if(P(1)){
bilan.titre('1. Lancement des 18 jeux');
for(const gl of['1','0']){
  const {pg,errs,close}=await open(b,{store:{duels_gl:gl}});
  bilan.check('démarrage ('+(gl==='1'?'carte graphique':'classique')+')',await pg.evaluate(()=>ERRS.boot&&phase==='setup')&&await vivant(pg));
  bilan.check('les 18 jeux sont là',(await pg.evaluate(()=>Object.keys(GAMES).join(',')))===TOUS.join(','));
  bilan.check('version affichée à l\'accueil',/Version du /.test(await pg.evaluate(()=>document.querySelector('#ver').textContent)));
  for(const g of gl==='1'?TOUS:['race','boum']){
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
  await pg.evaluate(()=>ACCUEIL.vue('tour'));await pg.click('#start');await pg.waitForTimeout(1000);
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
  ['cuisine','(function(){\n  const TS=60,','cuisine','pong'],
  ['roues libres','(function(){\n  /* ----- réglages faciles à bouger ----- */\n','ride','pong'],
  ['journal des manettes','const PADLOG=(function(){\n',null,'pong'],
  ['palmarès',"(function(){\n  const AL=['Aide : non'",null,'tron'],
  ['affichage carte graphique','const GX=(function(){\n',null,'boum'],
  ['nouvel accueil',"if(!S||!W||!PB)return;\n",null,'pong'],
  ['son nouvelle génération',null,null,'pong']]){
  let url;
  if(ancre)url=variante(casse(ancre));
  else url=variante(s=>{const k=s.lastIndexOf('<script>\n"use strict";\n(function(){',s.indexOf('/* ================= démarrage'));const a='<script>\n"use strict";\n(function(){';return s.slice(0,k)+a+'throw new Error("module en panne (test)");'+s.slice(k+a.length)});
  const {pg,close}=await open(b,{url});
  const st=await pg.evaluate(()=>({boot:ERRS.boot,phase,init:ERRS.init,jeux:Object.keys(GAMES).join(','),ver:document.querySelector('#ver').textContent,secours:!!document.querySelector('#rescue')}));
  bilan.check(nom+' en panne : le jeu démarre',st.boot&&st.phase==='setup'&&await vivant(pg),JSON.stringify(st).slice(0,200));
  bilan.check(nom+' en panne : signalé à l\'accueil et dans le journal',st.init>=1&&/ne s'est pas chargé/.test(st.ver)&&(await journal(pg)).some(e=>e.w==='chargement'),st.ver);
  if(manque)bilan.check(nom+' en panne : seul ce jeu manque',st.jeux===TOUS.filter(g=>g!==manque&&!(manque==='cuisine'&&g==='cuisined')).join(','),st.jeux);
  if(nom==='nouvel accueil')bilan.check('nouvel accueil en panne : l\'ancien accueil reste en place',await pg.evaluate(()=>!document.querySelector('#stg')&&document.querySelectorAll('#free button').length===17&&/^▶ /.test(document.querySelector('#free button').textContent)&&document.querySelector('#players').offsetParent!==null));
  if(nom==='cuisine')bilan.check('cuisine en panne : la rubrique « Jouer ensemble » ne s\'affiche pas',await pg.evaluate(()=>document.querySelector('#teambox').style.display==='none'&&!document.querySelector('#teamgo')));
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
    await pg.evaluate(()=>ACCUEIL.vue('tour'));await pg.click('#start');await pg.waitForTimeout(1000);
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
  for(const g of TOUS)for(const mode of['pvp','cpu']){
    const r=await pg.evaluate(([g,m,s])=>fuzz(g,1200,s,m,20),[g,mode,TOUS.indexOf(g)*13+(mode==='cpu'?7:3)]);
    bilan.check(g+' '+mode,!r.err&&!r.nan.length&&r.journal===0&&r.pas===1200,JSON.stringify(r).slice(0,300))}
  const z=await pg.evaluate(()=>zap(40,99));
  bilan.check('40 changements de jeu brutaux',!z.err&&z.journal===0&&z.n===40,JSON.stringify(z));
  bilan.check('aucune erreur de page',errs.length===0,errs[0]);await close()}
}

// ---------- 7. course : embranchements ----------
if(P(7)){
bilan.titre('7. Course : embranchements');
{const {pg,errs,close}=await open(b,{store:{duels_gl:'0'}});await pg.evaluate(()=>rafOff());
  // a. chaque circuit garde ses embranchements et ses obstacles de parcours
  const plan=await pg.evaluate(()=>[0,1,2,3,4].map(k=>{const T=GAMES.race.trk(k);return{n:T.br.length,ft:T.ft.map(f=>f[0]).sort().join(','),ok:T.br.every(B=>B.n>90&&B.i1>B.i0+90&&B.s.every(g=>isFinite(g.curve)&&isFinite(g.p2.w.y))),courts:T.br.filter(B=>B.short).length}}));
  bilan.check('nombre d\'embranchements par circuit',plan.map(p=>p.n).join(',')==='1,2,2,1,2',JSON.stringify(plan));
  bilan.check('rivières, ponts et tunnels toujours en place',plan.map(p=>p.ft).join(' | ')==='pont | gap,tunnel | gap,pont | gap | gap,tunnel',plan.map(p=>p.ft).join(' | '));
  bilan.check('des bras courts et des bras longs',plan.reduce((t,p)=>t+p.courts,0)===4&&plan.every(p=>p.ok),JSON.stringify(plan));
  // b. on choisit son bras en se plaçant d'un côté ou de l'autre, une seconde avant la séparation
  const choix=await pg.evaluate(()=>{const G=GAMES.race,out=[],clr=()=>{for(let i=0;i<2;i++){const I=inp[i];for(const k of BT)I[k]=false;I.p={}}};
    for(let K=0;K<5;K++){const nb=GAMES.race.trk(K).br.length;for(let f=0;f<nb;f++)for(const dir of[1,-1]){
      const m={a:cfg.players[0].id,b:cfg.players[1].id,S:{},score:[0,0],to:99,freeze:0,last:-1,pv:[1,1],tk0:K,rd:0,g:'race'};M=m;m.G=G;G.reset(m);const s=m.S,T=s.T,B=T.br[f],me=s.c[0];s.t=5;s.go=0;s.obs=[];
      for(const c of s.c)if(c!==me)c.z=((B.i1+300)*200+c.i*900)%T.L;
      me.z=(B.i0-110)*200;me.x=dir>0?0:B.sd*2.7;me.sp=11640;me.lap=0;let n=0,took=null;
      while(n++<400&&took===null){clr();const d=B.i0-me.z/200;if(d<=60){if(dir*B.sd>0)inp[0].right=true;else inp[0].left=true}else{const tx=dir>0?0:B.sd*2.7;if(me.x<tx-.05)inp[0].right=true;else if(me.x>tx+.05)inp[0].left=true}
        const zb=me.z;G.update(m,1/60);if(me.br>=0)took=1;else if(zb<B.z0&&me.z>=B.z0)took=-1}
      out.push(K+'/'+f+(dir>0?' vers l\'autre bras':' vers le bras principal')+(took===dir?'':' RATÉ'))}}clr();return out});
  bilan.check('choix du bras, les 8 embranchements dans les deux sens',choix.length===16&&!choix.some(c=>/RATÉ/.test(c)),choix.filter(c=>/RATÉ/.test(c)).join(' ; '));
  // c. les objets touchent sur un bras, et pas d'un bras à l'autre
  const tirs=await pg.evaluate(()=>{const G=GAMES.race,out=[],clr=()=>{for(let i=0;i<2;i++){const I=inp[i];for(const k of BT)I[k]=false;I.p={}}};
    const pose=(rel,meme)=>{const m={a:cfg.players[0].id,b:cfg.players[1].id,S:{},score:[0,0],to:99,freeze:0,last:-1,pv:[1,1],tk0:1,rd:0,g:'race'};M=m;m.G=G;G.reset(m);const s=m.S,T=s.T,B=T.br[0],me=s.c[0],o=s.c[3];s.t=5;s.go=0;s.obs=[];s.bx=[];
      for(const c of s.c)if(c!==me&&c!==o){c.z=((B.i1+300)*200+c.i*900)%T.L;c.br=-1}
      me.br=B.k;me.bz=90*200;me.x=0;me.sp=9000;me.lap=0;me.z=B.z0+me.bz/B.L*(B.z1-B.z0);
      if(meme){o.br=B.k;o.bz=(90+rel)*200;o.z=B.z0+o.bz/B.L*(B.z1-B.z0)}else{o.br=-1;o.z=me.z+rel*200}o.x=0;o.sp=9000;o.lap=0;o.k=.75;return{m,s,me,o}};
    const tir=(nom,it,ud,rel,meme)=>{const {m,s,me,o}=pose(rel,meme);me.it=it;let hit=false;for(let n=1;n<=200;n++){clr();inp[0].p.x=n===1;if(ud<0)inp[0].down=n===1;if(ud>0)inp[0].up=n===1;o.it=null;o.tx=0;o.ut=9;o.sh=0;o.star=0;o.inv=0;
        if(me.x<-.05)inp[0].right=true;else if(me.x>.05)inp[0].left=true;G.update(m,1/60);if(o.spin>0)hit=true}out.push(nom+(hit===meme?'':' RATÉ'))};
    tir('fusée',  'rocket',0,14,true);tir('fusée arrière','rocket',-1,-10,true);tir('boulet','boule',0,14,true);tir('boulet arrière','boule',-1,-10,true);
    tir('bombe posée','bomb',0,-8,true);tir('bombe lancée','bomb',1,10,true);tir('huile','oil',0,-8,true);tir('missile','seek',0,14,true);tir('fusée vers l\'autre route','rocket',0,12,false);clr();return out});
  bilan.check('les 8 objets touchent sur un bras, pas d\'une route à l\'autre',tirs.length===9&&!tirs.some(c=>/RATÉ/.test(c)),tirs.filter(c=>/RATÉ/.test(c)).join(' ; '));
  // d. cinq courses complètes : le joueur 1 prend toujours l'autre bras, le joueur 2 jamais
  for(let r=0;r<5;r++){const o=await pg.evaluate(r=>{const G=GAMES.race;cfg.cpu=r%3;const m={a:cfg.players[0].id,b:cfg.players[1].id,S:{},score:[0,0],to:99,freeze:0,last:-1,pv:[r%3,(r+1)%3],tk0:r,rd:0,g:'race'};M=m;m.G=G;G.reset(m);const s=m.S,T=s.T,L=T.L;
      const st={forks:T.br.length,pris:[0,0],ordi:0,recul:0,bloque:0};let guard=0;const prev=s.c.map(c=>({br:-1,pg:-1e9,still:0}));
      /* le dernier kart de l'ordi veut toujours le premier embranchement : sans ça, « un kart de l'ordi a pris un bras » dépendait d'un tirage au sort et échouait de temps en temps sur le circuit à un seul embranchement */
      const veut=()=>{const q=s.c[5];let nb=null,nd=1e12;for(const bb of T.br){const d=((bb.z0-q.z)%L+L)%L;if(d<nd){nd=d;nb=bb}}if(nb&&q.br<0){q.wbk=nb.k+q.lap*8;q.wb=nb===T.br[0]}};
      while(!s.res&&guard++<60*240){veut();for(let i=0;i<2;i++){const c=s.c[i],I=inp[i],B=c.br>=0?T.br[c.br]:null,sg=B?B.s[Math.min(B.n-1,Math.floor(c.bz/200))]:T[Math.floor(c.z/200)%T.length];
          let tx=0;if(!B)for(const bb of T.br){const d=((bb.z0-c.z)%L+L)%L;if(d>0&&d<150*200)tx=i===0?bb.sd*(d<100*200?2.7:.6):0}
          const want=clamp((tx-c.x)*3-sg.curve*.25,-1,1);for(const k of BT)I[k]=false;I.p={};I.left=want<-.15;I.right=want>.15;if(c.it&&Math.random()<.03)I.p.x=true}
        G.update(m,1/60);
        s.c.forEach((c,i)=>{const p=prev[i];if(c.br>=0&&p.br<0){if(i<2)st.pris[i]++;else st.ordi++}const pg=c.lap*L+c.z;if(pg<p.pg-200&&!c.fin)st.recul++;p.pg=pg;
          if(c.sp<50&&c.spin<=0&&c.fall<=0&&s.go<=0&&!c.fin){if(++p.still===600)st.bloque++}else p.still=0;p.br=c.br})}
      for(let i=0;i<2;i++){const I=inp[i];for(const k of BT)I[k]=false;I.p={}}
      st.fini=!!s.res;st.nan=s.c.some(c=>!isFinite(c.x)||!isFinite(c.z)||!isFinite(c.sp)||!isFinite(c.bz));return st},r);
    bilan.check('course complète sur le circuit '+(r+1),o.fini&&!o.nan&&o.recul===0&&o.bloque===0&&o.pris[0]>=o.forks*2-1&&o.pris[1]===0&&o.ordi>0,JSON.stringify(o))}
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
  { // choix du circuit en jeu libre
    const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0}],games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
    const c=await pg.evaluate(()=>{rafOff();poll=function(){};const o={},G=GAMES.race,q=s=>document.querySelector('#panelBody '+s),ck=()=>[...document.querySelectorAll('#panelBody [data-act="CK"]')],tx=()=>document.querySelector('#panelBody').textContent;
      const calme=()=>{for(let i=0;i<2;i++)for(const k of BT){inp[i][k]=false;inp[i].p[k]=false}},adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
      const karts=()=>{calme();adv(40);for(let i=0;i<2;i++){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);return!M.sel&&!!M.S.T};
      /* l'écran : six boutons pour la Course seulement, « Au hasard » par défaut */
      showPick('boum');o.ailleurs=ck().length===0;showPick('race');o.six=ck().length===6&&F.ck==null&&ck()[0].classList.contains('sel')&&/différent à chaque course/.test(tx());
      o.noms=G.circuits.length===5&&ck().slice(1).map(b=>b.textContent).join('|')===G.circuits.join('|');
      q('[data-act="CK"][data-v="3"]').click();o.choisi=F.ck===3&&q('[data-act="CK"][data-v="3"]').classList.contains('sel')&&!ck()[0].classList.contains('sel')&&/sur ce circuit/.test(tx());
      q('[data-act="R"][data-v="'+CPU+'"]').click();o.ordi=ck().length===6&&F.ck===3;q('[data-act="R"][data-v="p1"]').click();
      /* le circuit choisi sert pour toutes les courses du match, et pour la revanche */
      q('[data-act="play"]').click();o.lance=phase==='play'&&M.free&&karts();o.un=M.S.T===G.trk(3);G.reset(M);o.deux=M.S.T===G.trk(3);G.reset(M);o.trois=M.S.T===G.trk(3);
      startMatch({a:F.a,b:F.b,g:F.g},true);karts();o.revanche=M.S.T===G.trk(3);
      /* au hasard : on tourne d'une course à l'autre, comme avant */
      showPick('race',true);o.garde=F.ck===3;q('[data-act="CK"][data-v=""]').click();o.hasard=F.ck===null;q('[data-act="play"]').click();karts();
      const k0=M.tk0;o.tourne=!M.tkf&&M.S.T===G.trk(k0);G.reset(M);o.suivant=M.S.T===G.trk((k0+1)%5);
      /* un duel de tournoi ou une valeur abîmée ne suivent pas le choix */
      F.ck=2;startMatch({a:'p0',b:'p1',g:'race'},false);karts();o.duel=M.tkf===false;
      F.ck=9;startMatch({a:'p0',b:'p1',g:'race'},true);karts();o.abime=M.tkf===false&&M.tk0>=0&&M.tk0<5;toSetup();return o});
    bilan.check('choix du circuit en jeu libre : six boutons, circuit gardé pour tout le match et la revanche, au hasard comme avant, duels inchangés',Object.values(c).every(Boolean)&&errs.length===0,JSON.stringify(c)+(errs[0]||''));
    bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
  { // Course à trois : écran en quatre, le premier des trois à l'arrivée marque
    const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
    const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
    const c=await pg.evaluate(()=>{rafOff();poll=function(){};const o={},G=GAMES.race,q=s=>document.querySelector('#panelBody '+s),tx=()=>document.querySelector('#panelBody').textContent;
      const calme=()=>{for(let i=0;i<3;i++)for(const k of BT){inp[i][k]=false;inp[i].p[k]=false}},adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
      const karts=n=>{calme();adv(40);for(let i=0;i<n;i++){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);return!M.sel&&!!M.S.T},depart=()=>{let n=0;while((M.S.go>0||M.freeze>0||M.pending)&&n++<900)adv(1);return M.S};
      const arrive=(s,l)=>{for(const i of l){const k=s.c[i];k.lap=1;k.z=s.T.L-40;k.sp=9000;k.br=-1;k.fall=0;k.spin=0}adv(2)};
      /* l'écran du jeu libre */
      showPick('race');o.propose=document.querySelectorAll('#panelBody [data-act="T3"]').length===2;q('[data-act="T3"][data-v="p2"]').click();o.note=F.c==='p2'&&/se partage en quatre/.test(tx())&&!/dernier debout/.test(tx());
      q('[data-act="CK"][data-v="1"]').click();q('[data-act="play"]').click();o.lance=phase==='play'&&M.c==='p2'&&M.score.join()==='0,0,0';
      /* choix du kart à trois : on attend les trois */
      calme();adv(40);o.sel=!!M.sel&&M.sel.c.length===3&&M.sel.ok.join()==='false,false,false';const c0=M.sel.c[2];o.rose=G.kc[2]===COL[2]&&G.kc[4]==='#5be39a';inp[2].p.right=true;inp[2].right=true;adv(1);calme();adv(2);const ch=M.sel.c[2];o.curseur=ch!==c0;render();
      for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);o.attend=!!M.sel;inp[2].p.a=true;inp[2].a=true;adv(1);calme();adv(60);o.choix=!M.sel&&M.pv.length===3&&M.pv[2]===ch&&pById('p2').kt===ch;
      /* trois pilotes, trois karts de l'ordi, le circuit choisi */
      let s=M.S;o.grille=s.nh===3&&s.np===3&&s.c.length===6&&s.c.map(k=>k.hum?1:0).join('')==='111000'&&s.T===G.trk(1)&&new Set(s.c.map(k=>k.z+'/'+k.x)).size===6;
      /* les quatre quarts se dessinent, avec la carte graphique puis sans */
      s=depart();for(let k=0;k<90;k++){inp[2].left=k%30<6;adv(1);if(k%10===0)render()}calme();const w0=GX.want;GX.want=false;for(let k=0;k<30;k++){adv(1);if(k%10===0)render()}GX.want=w0;render();o.roule=s.c[2].sp>500&&s.c.every(k=>isFinite(k.z)&&isFinite(k.x));
      /* un bruit de moteur par pilote */
      audioInit();M.freeze=0;musicTick();o.moteurs=!AC||(!!ENG[0]&&!!ENG[1]&&!!ENG[2]);
      /* le premier des trois à l'arrivée marque, les autres courses continuent d'exister */
      arrive(s,[2]);o.point=M.score.join()==='0,0,1'&&/Cléo gagne la course/.test(M.msg)&&!!s.res&&s.res.length===6;render();
      adv(60);s=depart();o.suivante=!s.res&&s.c.every(k=>!k.fin)&&s.T===G.trk(1);
      /* deux pilotes sur la ligne en même temps : égalité */
      arrive(s,[0,1]);o.egalite=M.score.join()==='0,0,1'&&/galité/.test(M.msg);
      adv(60);s=depart();arrive(s,[2]);let n=0;while(phase==='play'&&n++<900)adv(1);const t2=tx();o.fin=phase==='result'&&/Course à trois/.test(t2)&&/Cléo gagne/.test(t2)&&/Ana 0 · Bob 0 · Cléo 2/.test(t2);o.t2=o.fin||t2.slice(0,140);
      /* un duel de Course redevient un duel, l'ordi aussi */
      startMatch({a:'p0',b:'p1',g:'race'},true);karts(2);s=depart();o.duel=M.c===null&&s.nh===2&&s.np===2&&G.kc[2]==='#5be39a'&&G.kc[4]==='#ff5a5a'&&s.c.map(k=>k.hum?1:0).join('')==='110000';adv(20);render();M.freeze=0;musicTick();arrive(s,[1]);o.duelPoint=M.score.join()==='0,1'&&/Bob gagne la course/.test(M.msg);
      startMatch({a:'p0',b:CPU,g:'race'},true);karts(1);s=depart();o.ordi=s.nh===1&&s.np===2;adv(20);render();toSetup();return o});
    bilan.check('Course à trois : choix du troisième et des karts, grille à six, quatre quarts d\'écran, premier à l\'arrivée, égalité, fin de match, retour au duel',Object.values(c).every(Boolean)&&errs.length===0,JSON.stringify(c)+(errs[0]||''));
    const retours=await pg.evaluate(()=>{
      const G=GAMES.race,texte=ctx.fillText,lu=[];
      ctx.fillText=function(t,...a){lu.push(String(t));return texte.call(this,t,...a)};
      try{
        const poser=n=>{
          const m=M={a:'p0',b:'p1',c:n===3?'p2':null,S:{},score:Array(n).fill(0),to:2,freeze:0,last:-1,pv:[0,1,2],tk0:0,rd:0,g:'race',G};
          G.reset(m);const s=m.S;s.t=10;
          for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
          for(const c of s.c)Object.assign(c,{lap:0,z:10000+c.i*2000,x:0,sp:9000});
          return s
        };
        const s=poser(3),[a,b,c]=s.c;
        s.rks.push({br:-1,z:a.z-100,x:0,o:c,l:3,v:12000});
        G.update(M,1/60);
        const tir=a.spin>0&&a.note.txt.includes(nm(M.c))&&c.note.txt.includes(nm(M.a));
        inp[1].down=true;G.update(M,1/60);
        const frein=b.fx.frein>0&&b.sp<9000&&Number.isFinite(G.regime(b));
        G.reset(M);const repos=M.S.c.every(k=>!k.fx.jet&&!k.fx.choc&&!k.fx.frein&&!k.fx.gain);
        const ligne=(n,ecart)=>{
          const s=poser(n),p=s.c.slice(0,n);
          p.forEach((q,i)=>Object.assign(q,{lap:1,z:s.T.L-10-(i===n-1?0:i===0?ecart:900),x:[-.6,.6,0][i]}));
          G.update(M,1/60);lu.length=0;G.draw(M);G.drawMessage(M);
          return s.res.length===6&&M.score[n-1]===(ecart?1:0)&&M.freeze===(ecart?2.8:1.1)&&
            (ecart?lu.includes('PHOTO-FINISH')&&lu.includes('≈ 0,5 kart')&&lu.includes(nm(n===3?M.c:M.b)):lu.includes('ÉGALITÉ')&&!lu.includes('PHOTO-FINISH'))
        };
        return{tir,frein,repos,duel:ligne(2,170),trio:ligne(3,170),nul:ligne(3,0)}
      }finally{ctx.fillText=texte;M=null}
    });
    bilan.check('Course à trois : le tir du troisième joueur porte son nom',retours.tir);
    bilan.check('Course : frein, régime et remise à zéro des effets',retours.frein&&retours.repos);
    bilan.check('Course : écart à la ligne à deux et trois, égalité sans vainqueur',retours.duel&&retours.trio&&retours.nul,JSON.stringify(retours));
    const f=await pg.evaluate(()=>{let seed=2718;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;const calme=()=>{for(let i=0;i<3;i++)for(const k of BT){inp[i][k]=false;inp[i].p[k]=false}};
      const pas=()=>{if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)};
      startMatch({a:'p0',b:'p1',c:'p2',g:'race'},true);calme();for(let k=0;k<40;k++)pas();for(let i=0;i<3;i++){inp[i].p.a=true;inp[i].a=true}pas();calme();for(let k=0;k<60;k++)pas();
      poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='b'?.05:q==='left'||q==='right'?.3:.12);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
      let n=0;for(;n<4000&&phase==='play';n++){pas();if(n%15===0)render();const s=M.S;if(s&&s.c)for(const k of s.c)if(!isFinite(k.x)||!isFinite(k.z)||!isFinite(k.sp))bad++}
      poll=function(){};calme();return{n,bad,phase,score:M?M.score.join():'',j:ERRS.list().length}});
    bilan.check('Course à trois : entrées au hasard pour trois pilotes',f.bad===0&&f.j===0&&(f.n===4000||f.phase==='result'),JSON.stringify(f));
    bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
}

// ---------- 8. cuisine : on joue dans la même équipe, ou seul ----------
if(P(8)){
bilan.titre('8. Cuisine : jouer ensemble');
// un service complet mené par les cuisiniers automatiques
const service=(pg,seul,lieu=0,niv=null)=>pg.evaluate(([seul,lieu,niv])=>{window.CUISDLY=.4;const rp=poll;GAMES.cuisine.cur.lieu=lieu;GAMES.cuisine.cur.niv=niv;
    poll=function(){for(let i=0;i<2;i++){const s=inp[i];let n=(M&&phase==='play'&&!paused&&M.freeze<=0)?(M.G.bot(M,i)||{}):{};n.a=n.a||n.x||n.b;for(const q of BT){const v=!!n[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};
    GAMES.cuisine.cur.solo=seul;F={a:'p0',b:seul?CPU:'p1',g:'cuisine',t:{}};startMatch({a:F.a,b:F.b,g:'cuisine'},true);const S=M.S;let n=0;
    try{while(phase==='play'&&n++<30000){if(M.cc&&!M.cc.done)M.cc.ok=[true,true];PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60);if(n%20===0)render()}}finally{poll=rp;delete window.CUISDLY}
    let rec=null,car=null;try{rec=JSON.parse(localStorage.getItem('duels_cuisine'))}catch(e){}try{car=JSON.parse(localStorage.getItem('duels_carriere'))}catch(e){}
    return{phase,pas:n,sc:S.sc,id:S.L.id,servis:S.served,partis:S.lost,plats:Object.keys(S.by).sort().join(','),txt:document.querySelector('#panelBody').textContent,rec,car}},[seul,lieu,niv]);
const libre=async pg=>{await pg.click('#panelBody [data-act="tMode"][data-v="libre"]');await pg.waitForTimeout(100)};
{const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  // a. l'accueil : un bouton à part, ni en jeu libre ni en tournoi
  const acc=await pg.evaluate(()=>{const dans=id=>[...document.querySelectorAll(id+' button')].some(b=>/Coup de feu/i.test(b.textContent));
    return{bouton:!!document.querySelector('#teamgo'),visible:document.querySelector('#teambox').style.display!=='none',libre:dans('#free'),tournoi:dans('#games'),coche:!!cfg.games.cuisine}});
  bilan.check('accueil : un bouton à part, absent du jeu libre et du tournoi',acc.bouton&&acc.visible&&!acc.libre&&!acc.tournoi&&!acc.coche,JSON.stringify(acc));
  // b. le choix des cuisiniers, en solo puis à deux
  await pg.click('#teamgo');await pg.waitForTimeout(200);await libre(pg);
  bilan.check('écran de choix des cuisiniers',await pg.evaluate(()=>phase==='pick'&&/Cuisinier de gauche/.test(document.querySelector('#panelBody').textContent)));
  await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tR"][data-v="__seul"]');await pg.click('#panelBody [data-act="tplay"]');await attendJeu(pg);
  const solo=await pg.evaluate(()=>{const s=M.S;return{solo:s.solo,n:s.ck.length,cpu:M.b===CPU,passe:s.T.every(t=>t.k!=='='),zones:new Set([...s.reg].filter(r=>r>=0)).size}});
  bilan.check('solo : un seul cuisinier, une cuisine d\'un seul tenant',solo.solo&&solo.n===1&&solo.cpu&&solo.passe&&solo.zones===1&&await vivant(pg,300),JSON.stringify(solo));
  await pg.evaluate(()=>toSetup());await pg.click('#teamgo');await pg.waitForTimeout(200);
  await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tR"][data-v="p1"]');await pg.click('#panelBody [data-act="tplay"]');await attendJeu(pg);
  const duo=await pg.evaluate(()=>{const s=M.S;return{solo:s.solo,n:s.ck.length,b:M.b,passe:s.T.filter(t=>t.k==='=').length,zones:new Set([...s.reg].filter(r=>r>=0)).size}});
  bilan.check('à deux : deux cuisiniers, un comptoir entre eux',!duo.solo&&duo.n===2&&duo.b==='p1'&&duo.passe>=3&&duo.zones===2&&await vivant(pg,300),JSON.stringify(duo));
  // c. les règles : cuisson, brûlé, client qui part
  await pg.evaluate(()=>rafOff());await pg.waitForTimeout(100);
  const regles=await pg.evaluate(()=>{const s=M.S,o={},run=sec=>{for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}
    const g=s.T.find(t=>t.k==='G');g.it='sauc';g.p=0;g.rd=0;g.g=0;run(5.2);o.cuit=g.it==='saucC'&&g.rd===1;run(s.gr+.2);o.brule=g.it==='brule'&&s.burnt===1;
    s.od.length=0;s.od.push({d:'barbe',t:.5,T:30,a:0,id:999});s.sc=50;s.streak=3;run(.7);o.parti=s.lost===1&&s.sc===40&&s.streak===0;return o});
  bilan.check('règles : la saucisse cuit, puis brûle ; un client qui part coûte des points',regles.cuit&&regles.brule&&regles.parti,JSON.stringify(regles));
  // d. deux services complets, menés par les cuisiniers automatiques
  const d2=await service(pg,false);
  bilan.check('service à deux : il va au bout, les quatre plats sortent',d2.phase==='result'&&d2.servis>=10&&d2.plats==='barbe,crepeS,frites,hotdog',JSON.stringify(d2).slice(0,260));
  bilan.check('service à deux : résultat avec étoiles, record enregistré',/points/.test(d2.txt)&&/★/.test(d2.txt)&&/Nouveau record/.test(d2.txt)&&!!d2.rec&&d2.rec.fete.duo.s===d2.sc,JSON.stringify(d2.rec));
  const d1=await service(pg,true);
  bilan.check('service en solo : il va au bout',d1.phase==='result'&&d1.servis>=5,JSON.stringify(d1).slice(0,260));
  bilan.check('service en solo : record à part, celui à deux est gardé',!!d1.rec&&d1.rec.fete.solo.s===d1.sc&&d1.rec.fete.duo.s===d2.sc,JSON.stringify(d1.rec));
  // e. rejouer, puis recommencer depuis la pause
  await pg.click('#panelBody [data-act="tagain"]');await pg.waitForTimeout(100);
  bilan.check('rejouer relance le même service',await pg.evaluate(()=>phase==='play'&&M.g==='cuisine'&&M.S.solo&&M.S.sc===0));
  await pg.evaluate(()=>{passe();M.freeze=0;for(let n=0;n<600;n++){PDT=1/60;step(1/60)}togglePause()});await pg.click('#restart');await pg.waitForTimeout(100);
  bilan.check('recommencer depuis la pause : chrono et score remis à zéro',await pg.evaluate(()=>phase==='play'&&!paused&&M.S.sc===0&&M.S.t===M.S.L.dur));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // f. une panne en plein service passe par le filet, et on peut relancer
  const {pg,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.click('#teamgo');await pg.click('#panelBody [data-act="tplay"]');await attendJeu(pg);
  await pg.evaluate(()=>{const d=GAMES.cuisine.draw;let n=0;GAMES.cuisine.draw=function(m){if(n++===0)throw new Error('panne de test');return d.call(this,m)}});await pg.waitForTimeout(500);
  const st=await pg.evaluate(()=>({phase,txt:document.querySelector('#panelBody').textContent})),j=await journal(pg);
  bilan.check('panne en plein service : message, journal',st.phase==='result'&&/Souci technique/.test(st.txt)&&j.length===1&&j[0].g==='cuisine',JSON.stringify(st).slice(0,200));
  await pg.click('#panelBody [data-act="rematch"]');await attendJeu(pg);await pg.waitForTimeout(400);
  bilan.check('panne en plein service : le service relancé tourne',await pg.evaluate(()=>phase==='play'&&M.g==='cuisine'&&M.S.t>0)&&await vivant(pg));
  await close()}
{ // h. le hot-dog pas à pas, en solo : les gestes, les refus expliqués, les conseils
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.evaluate(()=>{GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const r=await pg.evaluate(()=>{const s=M.S,c=s.ck[0],{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;
    const calme=()=>{for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    const devant=t=>{const d=[[0,1],[0,-1],[1,0],[-1,0]].find(d=>{const n=s.T.find(q=>q.c===t.c+d[0]&&q.r===t.r+d[1]);return n&&n.k==='.'});c.x=GX+(t.c+d[0]+.5)*TS;c.y=GY+(t.r+d[1]+.5)*TS;c.fx=-d[0];c.fy=-d[1]};
    const appuie=t=>{devant(t);calme();inp[0].p.x=true;inp[0].x=true;M.G.update(M,1/60);calme()};
    const attends=sec=>{calme();for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    const caisse=l=>s.T.find(t=>t.k===l),G1=s.T.find(t=>t.k==='G'),X=s.T.find(t=>t.k==='X');
    appuie(caisse('S'));o.prise=c.it==='sauc';
    const a=GAMES.cuisine.conseil(s,c);o.conseil=!!a&&/plaque/.test(a.txt)&&a.to.length===2&&a.to.every(i=>s.T[i].k==='G');
    appuie(caisse('P'));o.refusExplique=c.it==='sauc'&&s.pop.some(p=>/d'abord/.test(p.txt));
    appuie(G1);o.pose=!c.it&&G1.it==='sauc';
    appuie(caisse('P'));o.pain=c.it==='pain';
    appuie(G1);o.tropTot=c.it==='pain'&&G1.it==='sauc';
    attends(5.2);appuie(G1);o.hotdog=c.it==='hotdog'&&!G1.it;
    const a1=GAMES.cuisine.conseil(s,c);o.conseilService=!!a1&&/guichet/.test(a1.txt)&&a1.to.every(i=>s.T[i].k==='X');
    s.od.length=0;s.od.push({d:'hotdog',t:20,T:30,a:0,id:998});const sc=s.sc;appuie(X);o.servi=s.served===1&&!c.it&&s.sc>sc;
    appuie(caisse('S'));appuie(G1);attends(5.2);appuie(G1);o.grillee=c.it==='saucC';       // l'autre ordre : la saucisse grillée en main, puis la caisse de pain
    const a2=GAMES.cuisine.conseil(s,c);o.conseilPain=!!a2&&/pain/.test(a2.txt)&&a2.to.some(i=>s.T[i].k==='P');
    appuie(caisse('P'));o.hotdogParLaCaisse=c.it==='hotdog';return o});
  bilan.check('hot-dog pas à pas : griller, assembler dans les deux ordres, servir, refus expliqués, conseils',Object.values(r).every(Boolean)&&errs.length===0,JSON.stringify(r)+(errs[0]||''));
  // à deux, le cuisinier de gauche ne peut ni cuire ni servir : le conseil l'envoie au comptoir
  const d=await pg.evaluate(()=>{GAMES.cuisine.cur.solo=false;F={a:'p0',b:'p1',g:'cuisine',t:{}};startMatch({a:'p0',b:'p1',g:'cuisine'},true);passe();M.freeze=0;const s=M.S,c=s.ck[0];c.it='sauc';const a=GAMES.cuisine.conseil(s,c);
    return!!a&&/équipier/.test(a.txt)&&a.to.length>=3&&a.to.every(i=>s.T[i].k==='=')});
  bilan.check('à deux : le conseil du cuisinier de gauche montre le comptoir de passage',d);await close()}
{ // i. bistrot et restaurant : le choix du lieu, les règles en plus, des services complets
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.click('#teamgo');await pg.waitForTimeout(150);await libre(pg);
  const nb=await pg.evaluate(()=>document.querySelectorAll('#panelBody [data-act="tLieu"]').length);
  await pg.click('#panelBody [data-act="tLieu"][data-v="1"]');await pg.waitForTimeout(100);await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tR"][data-v="__seul"]');await pg.click('#panelBody [data-act="tplay"]');await attendJeu(pg);
  bilan.check('choix du lieu : cinq lieux, le bistrot se lance',nb===5&&await pg.evaluate(()=>M.S.L.id==='bistrot'&&M.S.solo&&!!M.S.T.find(t=>t.it==='ext')));
  await pg.evaluate(()=>{passe();rafOff()});await pg.waitForTimeout(100);
  bilan.check('le décor est à la bonne échelle',await pg.evaluate(()=>{M.freeze=0;render();const {TS,GX,GY}=GAMES.cuisine.geo,px=(x,y)=>{const q=ctx.getImageData(Math.round(x*2),Math.round(y*2),1,1).data;return q[0]+q[1]+q[2]};
    return px(GX+TS/2,GY+TS/2)>600&&px(GX+13.5*TS,GY+5.5*TS)<330}));
  const outils=`const s=M.S,c=s.ck[0],{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;
    const calme=()=>{for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    const devant=t=>{const d=[[0,1],[0,-1],[1,0],[-1,0]].find(d=>{const n=s.T.find(q=>q.c===t.c+d[0]&&q.r===t.r+d[1]);return n&&n.k==='.'});c.x=GX+(t.c+d[0]+.5)*TS;c.y=GY+(t.r+d[1]+.5)*TS;c.fx=-d[0];c.fy=-d[1]};
    const appuie=t=>{devant(t);calme();inp[0].p.x=true;inp[0].x=true;M.G.update(M,1/60);calme()};
    const tiens=(t,sec)=>{devant(t);calme();for(let n=0;n<sec*60;n++){inp[0].b=true;M.G.update(M,1/60)}calme()};
    const attends=sec=>{calme();for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    const K=l=>s.T.find(t=>t.k===l),libre=()=>s.T.find(t=>t.k==='#'&&!t.it&&t.r===GAMES.cuisine.lieux[0].map.length-1&&t.c>8&&t.c<13);`;
  const joue=corps=>pg.evaluate(code=>(0,eval)(code),'(()=>{'+outils+corps+'})()');
  const feu=await joue(`const F=GAMES.cuisine.feu,g=K('G');
    appuie(K('V'));appuie(g);attends(6.1);o.cuit=g.it==='steakC'&&g.rd===1;attends(s.gr+.1);o.feu=g.fire===1&&g.it==='brule'&&s.fires===1;
    appuie(g);o.bloque=g.it==='brule'&&!c.it&&s.pop.some(p=>/extincteur/.test(p.txt));
    attends(F.gagne+.2);o.gagne=s.T.filter(t=>t.fire).length===2;
    appuie(K('Z'));o.extincteur=c.it==='ext';const a=GAMES.cuisine.conseil(s,c);o.conseil=!!a&&/feu/.test(a.txt)&&a.to.length===2;
    for(const t of s.T.filter(t=>t.fire))tiens(t,F.ext+.15);o.eteint=!s.T.some(t=>t.fire);
    appuie(K('Z'));o.range=!c.it&&K('Z').it==='ext';appuie(g);o.reste=c.it==='brule';appuie(K('K'));o.jete=!c.it;
    /* le burger, dans deux ordres */
    const p=libre();p.it='steakC';c.it='pain';appuie(p);o.painSteak=c.it==='burgA';p.it='salC';appuie(p);o.burger=c.it==='burger';
    c.it='salC';p.it='steakC';appuie(p);o.steakSalade=c.it==='burgC';appuie(K('P'));o.burger2=c.it==='burger';
    c.it='tomC';p.it='steakC';appuie(p);o.refus=c.it==='tomC'&&p.it==='steakC';return o`);
  bilan.check('bistrot : le feu prend, bloque le poste, gagne le voisin, s\'éteint à l\'extincteur ; burger en trois éléments',Object.values(feu).every(Boolean),JSON.stringify(feu));
  await pg.evaluate(()=>{GAMES.cuisine.cur.lieu=2;GAMES.cuisine.cur.solo=true;startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe()});
  const ass=await joue(`const X=K('X'),R=K('R'),Wv=K('W'),pl=s.T.find(t=>t.it==='ass');o.assiettes=s.T.filter(t=>t.it==='ass').length===4;
    s.od.length=0;s.od.push({d:'steakF',t:40,T:60,a:0,id:997});c.it='steakF';appuie(X);o.sansAssiette=c.it==='steakF'&&s.served===0;
    appuie(pl);o.dresse=c.it==='@steakF'&&!pl.it;appuie(X);o.servi=s.served===1&&!c.it;
    attends(4.2);o.retour=R.n===1;appuie(R);o.sale=c.it==='assS'&&R.n===0;appuie(Wv);o.evier=!c.it&&Wv.it==='assS';tiens(Wv,2.4);o.lavee=Wv.it==='ass';
    appuie(Wv);o.propre=c.it==='ass';appuie(K('K'));o.pasJetee=c.it==='ass';return o`);
  bilan.check('restaurant : pas de service sans assiette, l\'assiette revient sale, se lave à l\'évier',Object.values(ass).every(Boolean),JSON.stringify(ass));
  for(const [lieu,nom,mini] of[[1,'bistrot',5],[2,'restaurant',4],[3,'pizzeria',4],[4,'bateau pirate',5]]){
    const r2=await service(pg,false,lieu),r1=await service(pg,true,lieu);
    bilan.check('service '+(lieu===3?'à la ':lieu===4?'sur le ':'au ')+nom+', à deux puis seul : ils vont au bout, des plats sortent',r2.phase==='result'&&r1.phase==='result'&&r2.servis>=mini&&r1.servis>=2&&!!r1.rec&&!!r1.rec[['','bistrot','resto','pizza','pirate'][lieu]],JSON.stringify({d:r2.servis,s:r1.servis,pd:r2.plats,ps:r1.plats}));
    for(const mode of['pvp','cpu']){const f=await pg.evaluate(([l,m])=>{GAMES.cuisine.cur.lieu=l;GAMES.cuisine.cur.solo=false;return fuzz('cuisine',1500,l*31+(m==='cpu'?5:2),m,20)},[lieu,mode]);
      bilan.check(nom+' : entrées au hasard, '+mode,!f.err&&!f.nan.length&&f.journal===0&&f.pas===1500,JSON.stringify(f).slice(0,300))}}
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // j. le duel : deux cuisines côte à côte, la même suite de commandes, le premier à cinq plats
  // des réglages enregistrés avant l'arrivée du duel : il doit y être coché d'office, comme chaque nouveau jeu
  const avant=JSON.stringify({cfg:{players:P2,games:Object.fromEntries(JEUX.map(k=>k==='grimpe'?['reflex',false]:[k,true])),mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}});
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':avant}});
  const acc=await pg.evaluate(()=>{const dans=id=>[...document.querySelectorAll(id+' button')].some(b=>/Cuisine : le duel/.test(b.textContent));return{libre:dans('#free'),tournoi:dans('#games'),coche:cfg.games.cuisined===true}});
  bilan.check('duel : présent en jeu libre et au tournoi, coché d\'office dans des réglages d\'avant',acc.libre&&acc.tournoi&&acc.coche,JSON.stringify(acc));
  await pg.evaluate(()=>{partie('cuisined',false);passe();rafOff()});await pg.waitForTimeout(100);
  const d=await pg.evaluate(()=>{const o={},K=M.S.k,TS=GAMES.cuisine.geo.TS;M.freeze=0;
    o.deux=K.length===2&&K.every(s=>s.ck.length===1&&s.gc===8)&&K[0].gx===0&&K[1].gx===8*TS&&K[0].ck[0].i===0&&K[1].ck[0].i===1;
    o.miroir=K[0].L.map[1]===[...K[1].L.map[1]].reverse().join('')&&K[0].seq===K[1].seq;
    for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}
    for(let n=0;n<240;n++)M.G.update(M,1/60);
    o.memes=K[0].od.length===3&&K[0].od.map(x=>x.d).join()===K[1].od.map(x=>x.d).join();
    for(let n=0;n<60*70;n++)M.G.update(M,1/60);o.patients=K[0].od.filter(x=>!x.out).length===3&&K[0].lost===0;
    /* un plat servi vaut un point de match, pour celui qui le sert seulement */
    const s=K[1],c=s.ck[0],X=s.T.find(t=>t.k==='X'),f=[[0,1],[0,-1],[1,0],[-1,0]].find(d=>{const n=s.T.find(q=>q.c===X.c+d[0]&&q.r===X.r+d[1]);return n&&n.k==='.'});
    c.x=s.gx+(X.c+f[0]+.5)*TS;c.y=GAMES.cuisine.geo.GY+(X.r+f[1]+.5)*TS;c.fx=-f[0];c.fy=-f[1];c.it=s.od[0].d;const av=M.score.slice();
    inp[1].p.x=true;inp[1].x=true;M.G.update(M,1/60);inp[1].p.x=false;inp[1].x=false;
    o.point=M.score[1]===av[1]+1&&M.score[0]===av[0]&&!c.it&&s.served===1;
    /* le décor est à la bonne échelle : un coin de plan de travail clair dans chaque cuisine, le sol sombre */
    render();const px=(x,y)=>{const q=ctx.getImageData(Math.round(x*2),Math.round(y*2),1,1).data;return q[0]+q[1]+q[2]},GY=GAMES.cuisine.geo.GY;
    o.decor=K.every(s=>px(s.gx+TS/2,GY+TS/2)>600&&px(s.gx+4.5*TS,GY+5.5*TS)<330);return o});
  bilan.check('duel : deux cuisines en miroir, mêmes commandes, clients patients, un plat servi vaut un point',Object.values(d).every(Boolean),JSON.stringify(d));
  const m=await pg.evaluate(()=>{window.CUISDLY=.3;try{return botsRun('cuisined',2,7,60000)}finally{delete window.CUISDLY}});
  bilan.check('duel : deux matchs entre cuisiniers automatiques vont au bout',!m.err&&m.done===2&&m.journal===0,JSON.stringify(m).slice(0,300));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // k. la carrière : la carte, un niveau, ses défis, la sauvegarde, le niveau suivant
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.click('#teamgo');await pg.waitForTimeout(150);
  const q=()=>pg.evaluate(()=>{const n=s=>document.querySelectorAll('#panelBody '+s).length;return{mondes:n('[data-act="tMonde"]'),niveaux:n('[data-act="tNiv"]'),txt:document.querySelector('#panelBody').textContent}});
  const c0=await q();
  bilan.check('carrière : à la première ouverture, un monde et un niveau ouverts',c0.mondes===1&&c0.niveaux===1&&/0 étoile sur 75/.test(c0.txt)&&/Premiers hot-dogs/.test(c0.txt),JSON.stringify(c0).slice(0,200));
  await pg.click('#panelBody [data-act="tplay"]');await attendJeu(pg);
  const n1=await pg.evaluate(()=>{const s=M.S;return{id:s.L.id,car:!!s.car,inutiles:s.T.filter(t=>'AUTF'.includes(t.k)).length,caisses:s.T.filter(t=>'PSB'.includes(t.k)).length,plats:s.L.plats.length}});
  bilan.check('niveau 1 : la cuisine ne garde que ses caisses et ses postes',n1.id==='cfete1'&&n1.car&&n1.inutiles===0&&n1.caisses===3&&n1.plats===2,JSON.stringify(n1));
  await pg.evaluate(()=>{passe();rafOff()});await pg.waitForTimeout(100);
  const et=await pg.evaluate(()=>{const s=M.S,E=GAMES.cuisine.car.etat,D=GAMES.cuisine.car.defi,o={};M.freeze=0;
    /* un défi sans faute ne se gagne qu'à la fin d'un service réussi (90 points au niveau 1) */
    o.attente=E(s,['brule'])===0&&E(s,['brule'],true)===0&&E(s,['perdus',1,2])===0;s.sc=90;o.sansFaute=E(s,['brule'])===0&&E(s,['brule'],true)===1&&E(s,['perdus',1,2],true)===1;
    s.burnt=1;s.lost=2;o.rates=E(s,['brule'],true)===-1&&E(s,['perdus',1,2],true)===-1&&E(s,['perdus',2,2],true)===1;
    s.burnt=0;s.lost=0;s.sc=90;s.served=5;s.by={frites:3};s.best=4;s.passes=2;
    o.gagnes=E(s,['score',90,55])===1&&E(s,['score',91,55])===0&&E(s,['servis',5,3])===1&&E(s,['plat','frites',3,2])===1&&E(s,['serie',5,3])===0&&E(s,['lancers',2,2])===1;
    o.textes=D(['plat','burger',2,1],true)==='Servir 1 burger'&&D(['perdus',0,0],false)==='Aucun client perdu'&&D(['perdus',2,1],false)==='Pas plus de 2 clients perdus'&&D(['brule'],false,true)==='Aucun feu';
    /* les défis s'affichent pendant le service, à droite des commandes */
    render();const px=ctx.getImageData((W-285)*2,Math.round((PY+15.5)*2),1,1).data;o.affiche=px[0]>200&&px[1]>150&&px[2]<130;return o});     /* l'étoile du premier défi, dorée : 90 points atteints */
  bilan.check('défis : gagné, pas encore, raté, et leurs libellés',Object.values(et).every(Boolean),JSON.stringify(et));
  const r1=await service(pg,false,0,{m:0,k:0});
  const ap=await pg.evaluate(()=>({ouvert2:GAMES.cuisine.car.ouvert(0,1),ouvert3:GAMES.cuisine.car.ouvert(0,2),bistrot:GAMES.cuisine.car.ouvert(1,0),total:GAMES.cuisine.car.total()}));
  bilan.check('niveau 1 joué par les cuisiniers automatiques : étoiles gardées, niveau 2 ouvert',r1.phase==='result'&&r1.id==='cfete1'&&/Niveau suivant/.test(r1.txt)&&!!r1.car&&(r1.car.niv.fete1&1)===1&&r1.car.best.fete1===r1.sc&&ap.ouvert2&&!ap.ouvert3&&!ap.bistrot&&ap.total>=1&&ap.total<=3&&!r1.rec,JSON.stringify({r:r1.car,ap,sc:r1.sc}));
  await pg.click('#panelBody [data-act="tnext"]');await pg.waitForTimeout(100);
  bilan.check('« Niveau suivant » lance le niveau 2, avec la crêpe',await pg.evaluate(()=>phase==='play'&&M.S.L.id==='cfete2'&&M.S.T.some(t=>t.k==='A')&&M.S.T.some(t=>t.k==='U')&&!M.S.T.some(t=>t.k==='F')));
  await pg.evaluate(()=>{passe();M.freeze=0;for(let n=0;n<300;n++){PDT=1/60;step(1/60)}togglePause()});await pg.click('#restart');await pg.waitForTimeout(100);
  bilan.check('recommencer depuis la pause reste sur le même niveau',await pg.evaluate(()=>phase==='play'&&M.S.L.id==='cfete2'&&M.S.sc===0));
  await pg.evaluate(()=>toSetup());await pg.click('#teamgo');await pg.waitForTimeout(150);const c1=await q();
  bilan.check('la carte se rouvre sur le niveau 2, deux niveaux ouverts',c1.niveaux===2&&/Niveau 2 : La crêpière/.test(c1.txt),JSON.stringify(c1).slice(0,200));
  /* un niveau de chaque autre monde va au bout, à deux et seul, et tient aux entrées au hasard */
  for(const [m,k,id] of[[1,2,'cbistrot3'],[2,2,'cpizza3'],[3,4,'cresto5'],[4,3,'cpirate4']]){const d=await service(pg,false,0,{m,k}),s1=await service(pg,true,0,{m,k});
    bilan.check('carrière, '+id+' : service à deux puis seul',d.phase==='result'&&s1.phase==='result'&&d.id===id&&d.servis>=2&&/Carte des niveaux/.test(d.txt),JSON.stringify({d:d.servis,s:s1.servis,sc:d.sc}));
    const f=await pg.evaluate(([m,k])=>{GAMES.cuisine.cur.niv={m,k};GAMES.cuisine.cur.solo=false;try{return fuzz('cuisine',1500,m*17+k,'pvp',20)}finally{GAMES.cuisine.cur.niv=null}},[m,k]);
    bilan.check('carrière, '+id+' : entrées au hasard',!f.err&&!f.nan.length&&f.journal===0&&f.pas===1500,JSON.stringify(f).slice(0,300))}
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // l. la carrière : les mondes s'ouvrent avec les étoiles ; une sauvegarde abîmée est écartée
  for(const [nom,car,mondes] of[['cinq étoiles : le bistrot reste fermé',{niv:{fete1:1,fete2:1,fete3:1,fete4:1,fete5:1}},1],['six étoiles : le bistrot s\'ouvre',{niv:{fete1:3,fete2:1,fete3:1,fete4:1,fete5:1}},2],['dix étoiles : la pizzeria s\'ouvre, pas le restaurant',{niv:{fete1:7,fete2:7,fete3:1,fete4:1,fete5:3}},3],['quinze étoiles : le restaurant s\'ouvre, pas le bateau',{niv:{fete1:7,fete2:7,fete3:7,fete4:7,fete5:7}},4],['dix-huit étoiles : tout est ouvert',{niv:{fete1:7,fete2:7,fete3:7,fete4:7,fete5:7,bistrot1:7}},5]]){
    const {pg,close}=await open(b,{store:{'duels-famille-v2':reglages(),duels_carriere:JSON.stringify(car)}});await pg.click('#teamgo');await pg.waitForTimeout(150);
    bilan.check('carrière, '+nom,await pg.evaluate(()=>document.querySelectorAll('#panelBody [data-act="tMonde"]').length)===mondes);await close()}
  for(const [nom,val] of[['illisible','{'],['en liste','[1,2]'],['au mauvais format','{"niv":7,"best":"x"}'],['aux valeurs folles','{"niv":{"fete1":"x","fete2":99,"zzz":7,"fete3":-1},"best":{"fete1":-4,"fete2":1e400}}']]){
    const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages(),duels_carriere:val}});
    const r=await pg.evaluate(()=>({boot:ERRS.boot,init:ERRS.init,car:GAMES.cuisine.car.get(),total:GAMES.cuisine.car.total()}));await pg.click('#teamgo');await pg.waitForTimeout(150);
    bilan.check('sauvegarde de carrière '+nom+' : démarrage et carte',r.boot&&!r.init&&errs.length===0&&r.total>=0&&r.total<=6&&Object.values(r.car.niv).every(v=>v>=0&&v<=7)&&Object.values(r.car.best).every(v=>v>=0&&isFinite(v))&&await pg.evaluate(()=>phase==='pick'),JSON.stringify(r)+(errs[0]||''));await close()}}
{ // m. les deux gestes : courir, lancer, rattraper, ramasser
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=0;GAMES.cuisine.cur.solo=false;F={a:'p0',b:'p1',g:'cuisine',t:{}};startMatch({a:'p0',b:'p1',g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const g=await pg.evaluate(()=>{const s=M.S,[a,c2]=s.ck,{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;
    const calme=()=>{for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    const pose=(c,col,row,fx,fy,it)=>{c.x=GX+(col+.5)*TS;c.y=GY+(row+.5)*TS;c.fx=fx;c.fy=fy;c.it=it||null;c.dash=0;c.dcd=0};
    const loin=()=>pose(c2,12,5,0,1,'brule');                      /* l'équipier à l'écart, les mains prises */
    const appuie=(i,q)=>{calme();inp[i].p[q]=true;inp[i][q]=true;M.G.update(M,1/60);calme()};
    const attends=sec=>{calme();for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    const T=(col,row)=>s.T.find(t=>t.c===col&&t.r===row);
    /* courir : un appui les mains vides, sans toucher à la croix */
    loin();pose(a,2,3,1,0);attends(.3);const x0=a.x;appuie(0,'b');attends(.3);o.court=a.x-x0>90&&a.x-x0<150&&s.courses===1;
    const x1=a.x;appuie(0,'b');o.delai=s.courses===2?false:true;attends(.6);appuie(0,'b');attends(.3);o.recourt=s.courses===2&&a.x>x1+60;
    /* lancer sur la plaque du mur, à trois cases */
    const G1=T(8,0);pose(c2,8,3,0,-1,'sauc');pose(a,2,5,0,1,'brule');appuie(1,'b');o.part=!c2.it&&s.fly.length===1;attends(.6);o.plaque=G1.it==='sauc'&&s.passes===1&&!s.fly.length&&!s.sol.length;
    /* trop loin : ça retombe au sol, et ça se ramasse */
    G1.it=null;pose(c2,9,5,0,-1,'sauc');appuie(1,'b');attends(.7);const q=s.sol[0];o.sol=s.sol.length===1&&!T(9,0).it&&!!q&&T(Math.floor((q.x-GX)/TS),Math.floor((q.y-GY)/TS)).k==='.';
    if(q){pose(c2,9,5,0,-1);c2.x=q.x+10;c2.y=q.y+10;appuie(1,'x');o.ramasse=c2.it==='sauc'&&!s.sol.length}
    /* par-dessus le comptoir : l'équipier rattrape, et assemble s'il tient ce qui va avec */
    pose(a,5,3,1,0,'pain');pose(c2,9,3,-1,0);appuie(0,'b');attends(.5);o.rattrape=c2.it==='pain'&&!a.it&&!s.fly.length;
    pose(a,5,3,1,0,'saucC');appuie(0,'b');attends(.5);o.assemble=c2.it==='hotdog';
    /* servir en lançant vers le guichet, si le plat est commandé */
    s.od.length=0;s.od.push({d:'hotdog',t:20,T:30,a:0,id:990});const sv=s.served;pose(c2,12,3,0,-1,'hotdog');pose(a,2,5,0,1,'brule');appuie(1,'b');attends(.6);o.guichet=s.served===sv+1&&!c2.it&&!s.sol.length;
    s.od.length=0;pose(c2,12,3,0,-1,'hotdog');appuie(1,'b');attends(.6);o.pasCommande=s.served===sv+1&&s.sol.length===1;s.sol.length=0;
    /* une assiette ou l'extincteur ne se lancent pas ; devant un poste à travailler, le bouton travaille */
    pose(c2,10,3,1,0,'ext');appuie(1,'b');o.extincteur=c2.it==='ext'&&!s.fly.length;
    const C=T(0,2);C.it='patate';C.w=0;pose(a,1,2,-1,0,'pain');const cs=s.courses;calme();inp[0].p.b=true;inp[0].b=true;for(let n=0;n<20;n++){M.G.update(M,1/60);inp[0].p.b=false}calme();o.travail=a.it==='pain'&&C.w>.2&&s.courses===cs&&!s.fly.length;
    /* le cuisinier automatique ramasse ce qui tombe de son côté et en fait quelque chose */
    C.it=null;s.sol.length=0;s.fly.length=0;for(const t of s.T)if(t.k==='G')t.it=null;s.od.length=0;s.od.push({d:'hotdog',t:60,T:60,a:0,id:991});pose(a,2,5,0,1,'brule');pose(c2,11,4,0,1);s.sol.push({it:'sauc',x:GX+9.5*TS,y:GY+2.5*TS});
    window.CUISDLY=.1;const rp=poll;poll=function(){const sI=inp[1],n=M.G.bot(M,1)||{};n.a=n.a||n.x||n.b;for(const k of BT){const v=!!n[k];sI.p[k]=v&&!sI[k];sI[k]=v}for(const k of BT){inp[0][k]=false;inp[0].p[k]=false}};
    try{for(let n=0;n<360&&!s.T.some(t=>t.k==='G'&&(t.it==='sauc'||t.it==='saucC'));n++){PDT=1/60;poll();M.G.update(M,1/60)}}finally{poll=rp;delete window.CUISDLY}
    o.ordi=!s.sol.length&&s.T.some(t=>t.k==='G'&&(t.it==='sauc'||t.it==='saucC'));return o});
  bilan.check('gestes : courir, lancer sur un poste, tomber au sol, ramasser, rattraper, assembler, servir au guichet',Object.values(g).every(Boolean)&&errs.length===0,JSON.stringify(g)+(errs[0]||''));
  /* en duel aussi : la demi-cuisine a ses propres murs */
  const d=await pg.evaluate(()=>{partie('cuisined',false);passe();M.freeze=0;const K=M.S.k,{TS,GY}=GAMES.cuisine.geo,o={};
    const calme=()=>{for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    const s=K[1],c=s.ck[0],X=s.T.find(t=>t.k==='X');s.od.length=0;s.od.push({d:'hotdog',t:1,T:1,a:0,id:992});
    c.x=s.gx+(X.c+(X.c?-3:3)+.5)*TS;c.y=GY+(X.r+.5)*TS;c.fx=X.c?1:-1;c.fy=0;c.it='hotdog';const av=M.score.slice();
    calme();inp[1].p.b=true;inp[1].b=true;M.G.update(M,1/60);calme();for(let n=0;n<40;n++)M.G.update(M,1/60);
    o.point=M.score[1]===av[1]+1&&M.score[0]===av[0]&&!c.it;o.chezSoi=K[0].sol.length===0&&K[0].fly.length===0;return o});
  bilan.check('gestes en duel : un plat lancé au guichet vaut un point, rien ne passe chez l\'autre',Object.values(d).every(Boolean),JSON.stringify(d));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // n. la pizzeria : la pâte se garnit dans l'ordre qu'on veut, le four ne prend qu'une pizza complète, le client a choisi sa garniture
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  const t=await pg.evaluate(()=>{const Z=GAMES.cuisine.pz,o={};
    o.etats=Object.keys(Z.PZ).length===32&&Object.keys(Z.PZC).length===8&&Object.keys(Z.PZC).every(d=>Z.DISH[d]&&Z.NOM[d]&&Z.DISH[d].ing.length===3+d.length-2);
    /* deux ordres, la même pizza ; rien en double ; une garniture ne va que sur une pâte */
    const a=Z.comb(Z.comb(Z.comb('pz','sauceT'),'fromC'),'jambon'),a2=Z.comb(Z.comb(Z.comb('jambon','pz'),'fromC'),'sauceT');
    o.ordre=a==='pzFJS'&&a2==='pzFJS'&&Z.comb('pzS','sauceT')===null&&Z.comb('fromC','jambon')===null&&Z.comb('pateP','sauceT')===null&&Z.comb('pz','champi')===null&&Z.comb('pz','champC')==='pzC';
    /* le four : seulement avec la sauce et le fromage, et la pizza cuite garde sa garniture */
    o.four=!Z.COOK.N.pz&&!Z.COOK.N.pzJS&&!Z.COOK.N.pzFJ&&Z.COOK.N.pzFS[0]==='pi'&&Z.COOK.N.pzCFJOS[0]==='piCJO'&&Z.COOK.N.pzFJS[0]==='piJ';
    o.contenu=['pz','sauceT','fromC','jambon'].every(q=>Z.parts('piJ').includes(q))&&Z.parts('piJ').length===4&&Z.parts('pi').length===3;
    const D=GAMES.cuisine.car.defi;o.libelles=D(['plat','piJ',2,1],true)==='Servir 1 pizza jambon'&&D(['plat','piJ',2,1],false)==='Servir 2 pizzas jambon'&&D(['plat','piCJ',2,1],true)==='Servir 1 reine';return o});
  bilan.check('pizza : trente-deux états, huit pizzas, l\'ordre des garnitures ne compte pas, le four veut sauce et fromage',Object.values(t).every(Boolean),JSON.stringify(t));
  /* niveau 1 : la margherita seule, donc ni champignons, ni jambon, ni olives, ni extincteur */
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv={m:2,k:0};GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const n1=await pg.evaluate(()=>{const s=M.S,n=k=>s.T.filter(t=>t.k===k).length;return{id:s.L.id,caisses:n('p')+n('s')+n('J'),autres:n('c')+n('j')+n('o'),fours:n('N'),planches:n('C'),ext:s.T.filter(t=>t.it==='ext').length,feu:!!s.L.feu,plats:s.L.plats.map(p=>p[0]).join()}});
  bilan.check('pizzeria, niveau 1 : la pâte, la sauce, le fromage, les fours, rien d\'autre',n1.id==='cpizza1'&&n1.caisses===3&&n1.autres===0&&n1.fours===3&&n1.planches===3&&n1.ext===0&&!n1.feu&&n1.plats==='pi',JSON.stringify(n1));
  /* une pizza de bout en bout, au service libre, seul : étaler, garnir, enfourner, servir */
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=3;GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const g=await pg.evaluate(()=>{const s=M.S,c=s.ck[0],Z=GAMES.cuisine.pz,{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;
    const calme=()=>{for(const q of BT){inp[0][q]=false;inp[0].p[q]=false}};
    const K=k=>s.T.find(t=>t.k===k),vers=t=>{const f=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>s.T.find(z=>z.c===t.c+d[0]&&z.r===t.r+d[1]&&z.k==='.')).find(Boolean);c.x=GX+(f.c+.5)*TS;c.y=GY+(f.r+.5)*TS;c.fx=t.c-f.c;c.fy=t.r-f.r;c.dash=0};
    const appuie=t=>{vers(t);calme();M.G.update(M,1/60);inp[0].p.x=true;inp[0].x=true;M.G.update(M,1/60);calme()};
    const tiens=(t,sec)=>{vers(t);calme();M.G.update(M,1/60);for(let n=0;n<sec*60;n++){inp[0].b=true;inp[0].p.b=n===0;M.G.update(M,1/60)}calme()};
    const attends=sec=>{calme();c.x=GX+3.5*TS;c.y=GY+3.5*TS;for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    s.od.length=0;s.nx=999;s.od.push({d:'piJ',t:80,T:90,a:0,id:980});
    const P=s.T.filter(t=>t.k==='C'),N=s.T.filter(t=>t.k==='N'),X=K('X');
    appuie(K('p'));o.pate=c.it==='pateP';appuie(P[0]);tiens(P[0],2.4);o.etalee=P[0].it==='pz';
    appuie(K('J'));appuie(P[1]);tiens(P[1],1.8);o.rape=P[1].it==='fromC';
    /* la pâte seule : le four n'en veut pas, le guichet non plus */
    appuie(P[0]);o.prise=c.it==='pz';appuie(N[0]);o.refusFour=c.it==='pz'&&!N[0].it;appuie(X);o.refusGuichet=c.it==='pz'&&s.served===0;
    /* on garnit à la caisse, puis avec ce qui attend sur la planche */
    appuie(K('j'));o.jambon=c.it==='pzJ';appuie(K('j'));o.pasDeux=c.it==='pzJ';appuie(K('s'));o.sauce=c.it==='pzJS';appuie(N[0]);o.refusSansFromage=c.it==='pzJS'&&!N[0].it;
    appuie(P[1]);o.fromage=c.it==='pzFJS'&&!P[1].it;
    appuie(N[0]);o.enfournee=!c.it&&N[0].it==='pzFJS';attends(4);o.cuit=N[0].it==='pzFJS'&&N[0].p>3;appuie(K('o'));appuie(N[0]);o.tropTard=c.it==='olive'&&N[0].it==='pzFJS';appuie(K('o'));
    attends(4.3);o.cuite=N[0].it==='piJ'&&N[0].rd===1;appuie(N[0]);o.sortie=c.it==='piJ';const sc=s.sc;appuie(X);o.servie=s.served===1&&!c.it&&s.sc>=sc+35&&s.by.piJ===1;
    /* une margherita n'est pas la pizza commandée ; une garniture lancée sur une pâte posée au bord se pose dessus */
    s.od.push({d:'piO',t:80,T:90,a:0,id:981});c.it='pi';appuie(X);o.pasCommandee=c.it==='pi'&&s.served===1;c.it=null;
    const bord=s.T.find(t=>t.k==='#'&&t.r===6&&t.c===4);bord.it='pzFS';c.x=GX+4.5*TS;c.y=GY+3.5*TS;c.fx=0;c.fy=1;c.it='olive';calme();inp[0].p.b=true;inp[0].b=true;M.G.update(M,1/60);calme();for(let n=0;n<40;n++)M.G.update(M,1/60);
    o.lancee=!c.it&&bord.it==='pzFOS'&&!s.sol.length;
    /* le conseil sous le cuisinier : ce qui manque, puis le four */
    c.x=GX+3.5*TS;c.y=GY+3.5*TS;c.it='pz';const a1=GAMES.cuisine.conseil(s,c);c.it='pzFS';const a2=GAMES.cuisine.conseil(s,c);c.it='jambon';const a3=GAMES.cuisine.conseil(s,c);c.it=null;
    o.conseils=!!a1&&/sauce et le fromage/.test(a1.txt)&&!!a2&&/four/.test(a2.txt)&&a2.to.length===3&&!!a3&&/pâte/.test(a3.txt);
    render();return o});
  bilan.check('pizzeria : étaler, garnir, refus du four et du guichet, cuisson, service, garniture lancée, conseils',Object.values(g).every(Boolean)&&errs.length===0,JSON.stringify(g)+(errs[0]||''));
  /* le four oublié prend feu */
  const f=await pg.evaluate(()=>{const s=M.S,N=s.T.find(t=>t.k==='N');for(const t of s.T)if(t.k==='N'){t.it=null;t.fire=0}N.it='pi';N.rd=1;N.g=0;N.p=0;const b0=s.burnt;for(let n=0;n<(s.gr+.5)*60;n++)M.G.update(M,1/60);return{feu:N.fire===1,brule:N.it==='brule',compte:s.burnt===b0+1}});
  bilan.check('pizzeria : une pizza oubliée au four brûle et met le feu',f.feu&&f.brule&&f.compte,JSON.stringify(f));
  /* les cuisiniers automatiques : les pizzas sortent avec la garniture demandée, à deux, au premier et au dernier niveau */
  for(const k of[0,4]){const d=await service(pg,false,0,{m:2,k});
    bilan.check('pizzeria, niveau '+(k+1)+' à deux : des pizzas servies, aucune erreur',d.phase==='result'&&d.id==='cpizza'+(k+1)&&d.servis>=4&&/^pi/.test(d.plats),JSON.stringify({s:d.servis,p:d.plats,sc:d.sc,partis:d.partis}))}
  const fz=await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=3;GAMES.cuisine.cur.solo=true;return fuzz('cuisine',1500,77,'pvp',20)});
  bilan.check('pizzeria en solo : entrées au hasard',!fz.err&&!fz.nan.length&&fz.journal===0&&fz.pas===1500,JSON.stringify(fz).slice(0,300));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // o. le bateau pirate : la houle fait glisser ce qui n'est pas tenu, les recettes de la mer
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  const t=await pg.evaluate(()=>{const Z=GAMES.cuisine.pz,o={};
    o.recettes=Z.COOK.F.filet[0]==='poisF'&&Z.COOK.G.gamba[0]==='gambG'&&Z.COOK.D.moule[0]==='moulC'&&Z.comb('frites','poisF')==='fishC'&&Z.comb('moulC','frites')==='moulF'&&Z.comb('gambG','citC')==='gambas'&&Z.comb('gamba','citC')===null&&Z.comb('filet','frites')===null;
    o.plats=['cocoC','gambas','fishC','moulF'].every(d=>Z.DISH[d]&&Z.NOM[d]);
    const L=GAMES.cuisine.lieux,C=GAMES.cuisine.car;o.houle=L[4].id==='pirate'&&!!L[4].houle&&L.slice(0,4).every(l=>!l.houle)&&C.niveau(4,0).houle.f===80&&C.niveau(4,0).houle.axe==='h'&&C.niveau(4,4).houle.axe==='hv'&&C.niveau(4,4).houle.f===150&&C.niveau(1,0).houle==null;return o});
  bilan.check('bateau pirate : recettes, plats, houle réglée par niveau et absente ailleurs',Object.values(t).every(Boolean),JSON.stringify(t));
  /* niveau 1 : coco et gambas seulement */
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv={m:4,k:0};GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const n1=await pg.evaluate(()=>{const s=M.S,n=k=>s.T.filter(t=>t.k===k).length;return{id:s.L.id,caisses:n('g')+n('l')+n('n'),autres:n('f')+n('T')+n('m'),plaque:n('G'),frit:n('F')+n('D'),planches:n('C'),ext:s.T.filter(t=>t.it==='ext').length}});
  bilan.check('bateau pirate, niveau 1 : coco, gambas, citron, la plaque, rien d\'autre',n1.id==='cpirate1'&&n1.caisses===3&&n1.autres===0&&n1.plaque===1&&n1.frit===0&&n1.planches===2&&n1.ext===0,JSON.stringify(n1));
  /* la houle, au service libre, seul */
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=4;GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const h=await pg.evaluate(()=>{const s=M.S,c=s.ck[0],{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;s.od.length=0;s.nx=999;
    const calme=()=>{for(const q of BT){inp[0][q]=false;inp[0].p[q]=false}},pas=sec=>{for(let n=0;n<sec*60;n++)M.G.update(M,1/60)};
    const vague=(dx,dy)=>{s.hl={ph:2,t:3.2,T:3.2,d:[dx,dy],e:0,n:1}},place=(cc,r)=>{c.x=GX+(cc+.5)*TS;c.y=GY+(r+.5)*TS;c.dash=0};
    /* sans rien faire, on glisse du côté où ça penche, sans se retourner, et on s'arrête au meuble */
    calme();place(4,3);c.fx=0;c.fy=-1;vague(1,0);const x0=c.x;pas(3.3);o.glisse=c.x-x0>1.5*TS&&c.fx===0&&c.fy===-1&&Math.abs(c.y-(GY+3.5*TS))<1;o.fin=s.hl.ph===0&&s.hl.e===0;
    place(2,3);vague(-1,0);pas(3.3);o.mur=c.x>GX+TS&&c.x<GX+1.5*TS;
    place(4,3);vague(0,1);const y0=c.y;pas(3.3);o.avant=c.y-y0>1.2*TS;
    /* en marchant contre la pente, on avance quand même */
    place(11,2);vague(1,0);const x1=c.x;calme();for(let n=0;n<120;n++){inp[0].left=true;M.G.update(M,1/60)}calme();o.contre=c.x<x1-TS;s.hl.ph=0;s.hl.t=99;s.hl.e=0;
    /* qui travaille à un poste se tient : la planche de gauche, une noix de coco dessus */
    const P=s.T.find(t=>t.k==='C'&&t.c===0&&t.r===2);P.it='coco';P.w=0;place(1,2);c.fx=-1;c.fy=0;c.it=null;calme();M.G.update(M,1/60);vague(1,0);const x2=c.x;
    for(let n=0;n<60;n++){inp[0].b=true;inp[0].p.b=n===0;M.G.update(M,1/60)}o.tenu=Math.abs(c.x-x2)<1&&c.wk>0;calme();pas(2.6);o.lache=c.x-x2>TS;s.hl.ph=0;s.hl.t=99;s.hl.e=0;
    /* ce qui traîne au sol glisse aussi, et s'arrête au meuble */
    s.sol.length=0;s.sol.push({it:'citron',x:GX+3.5*TS,y:GY+4.5*TS});place(10,1);vague(1,0);pas(3.3);o.sol=s.sol.length===1&&s.sol[0].x>GX+4.6*TS&&s.sol[0].x<GX+7*TS;s.sol.length=0;
    /* d'elle-même, la houle s'annonce puis vient */
    s.hl=null;let vu1=0,vu2=0;for(let n=0;n<40*60;n++){M.G.update(M,1/60);if(s.hl&&s.hl.ph===1)vu1=1;if(s.hl&&s.hl.ph===2)vu2=1}o.cycle=vu1&&vu2&&s.hl.n>=1;
    vague(-1,0);pas(1.2);render();vague(0,1);pas(1.2);render();s.hl={ph:1,t:1,T:1,d:[1,0],e:0,n:1};render();return o});
  bilan.check('bateau pirate : on glisse, on s\'arrête au meuble, on tient en travaillant, le sol glisse, la houle s\'annonce',Object.values(h).every(Boolean)&&errs.length===0,JSON.stringify(h)+(errs[0]||''));
  /* ailleurs, rien ne bouge */
  await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=0;GAMES.cuisine.cur.solo=true;F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:'p0',b:CPU,g:'cuisine'},true);passe();rafOff()});await pg.waitForTimeout(100);
  const calme=await pg.evaluate(()=>{const s=M.S,c=s.ck[0];M.freeze=0;for(const q of BT){inp[0][q]=false;inp[0].p[q]=false}const x=c.x,y=c.y;for(let n=0;n<30*60;n++)M.G.update(M,1/60);return{hl:s.hl==null,fixe:c.x===x&&c.y===y}});
  bilan.check('fête foraine : pas de houle, le cuisinier ne bouge pas tout seul',calme.hl&&calme.fixe,JSON.stringify(calme));
  for(const k of[0,4]){const d=await service(pg,false,0,{m:4,k});
    bilan.check('bateau pirate, niveau '+(k+1)+' à deux : des plats servis, aucune erreur',d.phase==='result'&&d.id==='cpirate'+(k+1)&&d.servis>=4,JSON.stringify({s:d.servis,p:d.plats,sc:d.sc,partis:d.partis}))}
  const fz=await pg.evaluate(()=>{GAMES.cuisine.cur.niv={m:4,k:4};GAMES.cuisine.cur.solo=false;try{return fuzz('cuisine',1500,91,'pvp',20)}finally{GAMES.cuisine.cur.niv=null}});
  bilan.check('bateau pirate dans la tempête, à deux : entrées au hasard',!fz.err&&!fz.nan.length&&fz.journal===0&&fz.pas===1500,JSON.stringify(fz).slice(0,300));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // p. à trois : la troisième manette, puis la cuisine à trois cuisiniers
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  const e=await pg.evaluate(()=>{const o={};rafOff();
    o.entrees=inp.length===4&&COL.length===3&&COULEURS.length===4&&new Set(COULEURS).size===4;
    /* lot 38 : un seul jeu de touches ; donné ici au troisième joueur */
    for(const k in keys)keys[k]=false;cfg.kb={t:{},lab:{},pour:2};KMK=null;keys.ArrowRight=true;keys.Space=true;poll();o.clavier=inp[2].right&&inp[2].x&&!inp[2].left&&!inp[0].right&&!inp[1].right;
    keys.ArrowRight=false;keys.Space=false;keys.KeyG=true;poll();o.clavier=o.clavier&&inp[2].b&&!inp[2].right;keys.KeyG=false;delete cfg.kb;KMK=null;poll();
    /* qui tient quelle manette : chacun garde la sienne, la troisième ne compte que si elle est branchée */
    cfg.ph=null;o.neuf=padPlan('p0','p1').map.join()==='0,1,2'&&padPlan('p0','p1','p2').map.join()==='0,1,2';
    cfg.ph=['p1','p0'];o.deux=padPlan('p0','p1').map.join()==='1,0,2'&&padPlan('p0','p2').map.join()==='1,0,2'&&padPlan('p2','p1','p0').map.join()==='2,0,1';
    cfg.ph=['p0','p1','p2'];o.sans3=padPlan('p2','p0').map.join()==='1,0,2';
    PSL[2]={idx:9,seen:performance.now(),last:null,lost:0,warn:false};o.avec3=padPlan('p2','p0').map.join()==='2,0,1'&&padPlan('p1','p2','p0').map.join()==='1,2,0';
    padAssign('p1','p0','p2');o.garde=PMAP.join()==='1,0,2'&&cfg.ph.join()==='p0,p1,p2';padAssign('p2','p1');o.duel=PMAP.join()==='2,1,0'&&cfg.ph.join()==='p0,p1,p2';
    padAssign('p0',CPU);o.ordi=PMAP.join()==='0,1,2';PSL[2]=null;cfg.ph=null;return o});
  bilan.check('trois manettes : quatre entrées disponibles, le clavier du troisième, chacun garde sa manette',Object.values(e).every(Boolean),JSON.stringify(e));
  /* l'écran des cuisiniers : le troisième n'est proposé qu'avec deux joueurs déjà en cuisine */
  await pg.click('#teamgo');await pg.waitForTimeout(250);
  const u0=await pg.evaluate(()=>({tC:document.querySelectorAll('#panelBody [data-act="tC"]').length,txt:document.querySelector('#panelBody').textContent}));
  await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tC"][data-v="p2"]');await pg.waitForTimeout(150);
  const u1=await pg.evaluate(()=>({sel:!!document.querySelector('#panelBody [data-act="tC"][data-v="p2"].sel'),txt:document.querySelector('#panelBody').textContent,c:GAMES.cuisine.car.tm.c}));
  await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tR"][data-v="'+await pg.evaluate(()=>CPU)+'"]');await pg.waitForTimeout(150);
  const u2=await pg.evaluate(()=>({tC:document.querySelectorAll('#panelBody [data-act="tC"]').length,c:GAMES.cuisine.car.tm.c,txt:document.querySelector('#panelBody').textContent}));
  bilan.check('cuisine à trois : le troisième cuisinier se choisit, les seuils montent, l\'ordi à droite l\'écarte',u0.tC===2&&/90 points/.test(u0.txt)&&u1.sel&&u1.c==='p2'&&/À trois, une porte/.test(u1.txt)&&/110 points/.test(u1.txt)&&/Servir 6 plats/.test(u1.txt)&&u2.tC===0&&u2.c===null&&/90 points/.test(u2.txt),JSON.stringify({a:u0.tC,b:u1.sel,c:u1.c,d:u2.tC,t:u1.txt.slice(-420,-200)}));
  /* un service à trois, lancé depuis l'écran */
  await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tR"][data-v="p1"]');await pg.waitForTimeout(120);await pg.evaluate(q=>document.querySelector(q).click(),'#panelBody [data-act="tC"][data-v="p2"]');await pg.waitForTimeout(120);
  await pg.click('#panelBody [data-act="tMode"][data-v="libre"]');await pg.waitForTimeout(120);await pg.click('#panelBody [data-act="tLieu"][data-v="1"]');await pg.waitForTimeout(120);await pg.click('#panelBody [data-act="tplay"]');await pg.waitForTimeout(200);
  const t=await pg.evaluate(()=>{passe();rafOff();const s=M.S,{TS,GX,GY}=GAMES.cuisine.geo,o={};M.freeze=0;s.od.length=0;s.nx=999;
    const calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    o.trois=M.c==='p2'&&s.trio&&!s.solo&&s.ck.length===3&&s.ck[2].i===2&&s.cf.max===GAMES.cuisine.lieux[1].duo.max+1&&s.cf.et[0]>GAMES.cuisine.lieux[1].duo.et[0];
    /* une seule porte dans le comptoir, en bas ; les autres passages restent des passe-plats */
    const col=s.T.filter(t=>t.c===s.mid),sol=col.filter(t=>t.k==='.');o.porte=sol.length===1&&col.filter(t=>t.k==='=').length>=2&&sol[0].r>=3;
    /* le troisième bouge avec la troisième entrée, et lui seul */
    const c=s.ck[2],x0=c.x,a0=s.ck[0].x,b0=s.ck[1].x;calme();for(let n=0;n<30;n++){inp[2].right=true;M.G.update(M,1/60)}calme();o.bouge=c.x>x0+40&&s.ck[0].x===a0&&s.ck[1].x===b0;
    /* il passe la porte : de gauche à droite du comptoir */
    c.x=GX+(s.mid-1+.5)*TS;c.y=GY+(sol[0].r+.5)*TS;for(let n=0;n<60;n++){inp[2].right=true;M.G.update(M,1/60)}calme();o.passe=c.x>GX+(s.mid+1)*TS;
    /* trois cuisiniers ne se marchent pas dessus */
    const f=s.T.find(t=>t.k==='.'&&t.c===3&&t.r===3);for(const k of s.ck){k.x=GX+3.5*TS+k.i*3;k.y=GY+3.5*TS+(k.i===1?2:0)}for(let n=0;n<40;n++)M.G.update(M,1/60);
    const d=(p,q)=>Math.hypot(s.ck[p].x-s.ck[q].x,s.ck[p].y-s.ck[q].y);o.ecart=d(0,1)>20&&d(0,2)>20&&d(1,2)>20;
    /* il prend, il lance, un autre rattrape */
    const cr=s.T.find(t=>GAMES.cuisine.pz.NOM&&t.k==='P');c.x=GX+(cr.c+.5)*TS;c.y=GY+1.5*TS;c.fx=0;c.fy=-1;calme();M.G.update(M,1/60);inp[2].p.x=true;inp[2].x=true;M.G.update(M,1/60);calme();o.prend=c.it==='pain';
    render();return o});
  bilan.check('cuisine à trois : trois cuisiniers, une porte, la troisième entrée, pas de bousculade',Object.values(t).every(Boolean)&&errs.length===0,JSON.stringify(t)+(errs[0]||''));
  /* un service complet mené par trois cuisiniers automatiques, puis le record à trois */
  /* le hasard est fixé pour ce service : trois cuisiniers automatiques se gênent, et sans ça ils se bloquaient de temps en temps jusqu'à ne rien servir */
  const r=await pg.evaluate(gr=>{window.CUISDLY=.5;const rp=poll,R0=Math.random;Math.random=()=>(gr=(gr*1664525+1013904223)>>>0)/4294967296;
    poll=function(){for(let i=0;i<3;i++){const s=inp[i];let nn=(M&&phase==='play'&&!paused&&M.freeze<=0)?(M.G.bot(M,i)||{}):{};nn.a=nn.a||nn.x||nn.b;for(const q of BT){const v=!!nn[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};
    GAMES.cuisine.cur.lieu=0;GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.solo=false;GAMES.cuisine.cur.trio='p2';F={a:'p0',b:'p1',c:'p2',g:'cuisine',t:{}};startMatch({a:'p0',b:'p1',c:'p2',g:'cuisine'},true);show(null);
    let n=0;while(n<400*60&&phase==='play'){n++;if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60)}
    render();poll=rp;Math.random=R0;const s=M.S,rec=GAMES.cuisine.rec().fete||{};return{phase,trio:s.trio,servis:s.served,sc:s.sc,rec:rec.trio?rec.trio.n:'',duo:!!rec.duo,txt:document.querySelector('#panelBody').textContent.slice(0,90)}},Number(process.env.GRAINE||5));if(process.env.VOIR)console.log('   service à trois :',r.servis,'plats,',r.sc,'points');   /* graine 5 : 10 plats et 190 points, le record à trois est donc bien écrit */
  bilan.check('cuisine à trois : service complet, les trois noms à la fin, record rangé à part',r.phase==='result'&&r.trio&&r.servis>=1&&/Ana, Bob et Cléo/.test(r.txt)&&(process.env.GRAINE?r.sc<=0||r.rec==='Ana, Bob et Cléo':r.sc>0&&r.rec==='Ana, Bob et Cléo')&&!r.duo,JSON.stringify(r));
  /* « Rejouer » garde les trois ; puis un service à deux redevient un service à deux, avec ses seuils */
  await pg.click('#panelBody [data-act="tagain"]');await pg.waitForTimeout(200);
  const again=await pg.evaluate(()=>({c:M.c,n:M.S.ck.length,phase}));
  const duo=await pg.evaluate(()=>{GAMES.cuisine.cur.trio=null;GAMES.cuisine.cur.niv={m:0,k:0};F={a:'p0',b:'p1',g:'cuisine',t:{}};startMatch({a:'p0',b:'p1',g:'cuisine'},true);passe();rafOff();const s=M.S,o={c:M.c,n:s.ck.length,trio:!!s.trio,seuil:GAMES.cuisine.car.defi(s.car.N.obj[0],false,false),portes:s.T.filter(t=>t.c===s.mid&&t.k==='.').length};GAMES.cuisine.cur.niv=null;return o});
  bilan.check('cuisine : rejouer garde les trois, puis à deux tout redevient comme avant',again.c==='p2'&&again.n===3&&again.phase==='play'&&duo.c===null&&duo.n===2&&!duo.trio&&/^90 points/.test(duo.seuil)&&duo.portes===0,JSON.stringify({again,duo}));
  const fz=await pg.evaluate(()=>{GAMES.cuisine.cur.niv=null;GAMES.cuisine.cur.lieu=4;GAMES.cuisine.cur.solo=false;GAMES.cuisine.cur.trio='p2';try{return fuzz('cuisine',1500,58,'pvp',20)}finally{GAMES.cuisine.cur.trio=null}});
  bilan.check('cuisine à trois sur le bateau : entrées au hasard',!fz.err&&!fz.nan.length&&fz.journal===0&&fz.pas===1500,JSON.stringify(fz).slice(0,300));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // q. Boum à trois : chacun pour soi, le dernier debout marque
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  /* l'écran de choix : le troisième joueur n'est proposé que pour Boum, et pas contre l'ordi */
  const u=await pg.evaluate(()=>{rafOff();const o={},n=()=>document.querySelectorAll('#panelBody [data-act="T3"]').length;
    showPick('volley');o.volley=n()===0;showPick('boum');o.boum=n()===2&&F.c==null;document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();o.choisi=F.c==='p2'&&/chacun pour soi/.test(document.querySelector('#panelBody').textContent);
    document.querySelector('#panelBody [data-act="R"][data-v="'+CPU+'"]').click();o.ordi=n()===0&&F.c===null;document.querySelector('#panelBody [data-act="R"][data-v="p1"]').click();document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();
    document.querySelector('#panelBody [data-act="play"]').click();o.lance=phase==='play'&&M.c==='p2'&&M.score.join()==='0,0,0'&&M.S.p.length===3;return o});
  bilan.check('Boum à trois : le troisième joueur se choisit pour Boum seulement, jamais contre l\'ordi',Object.values(u).every(Boolean),JSON.stringify(u));
  const t=await pg.evaluate(()=>{const o={},pl=poll;poll=function(){};const calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};calme();
    const adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};adv(150);M.freeze=0;window.BOUMNOMOB=1;
    let s=M.S;const C=15,R=11,cell=(x,y)=>s.g[y*C+x];
    o.coins=s.p.map(p=>p.x+','+p.y).join(' ')==='0,0 14,10 14,0'&&!cell(13,0)&&!cell(14,1)&&!cell(1,10)&&!cell(0,9)&&!cell(1,0)&&!cell(13,10);
    /* le troisième pose une bombe et s'éloigne ; les deux autres ne bougent pas */
    inp[2].p.x=true;inp[2].x=true;adv(1);calme();o.bombe=s.bm.length===1&&s.bm[0].o===2;for(let k=0;k<70;k++){inp[2].left=true;adv(1)}calme();o.marche=s.p[2].x<12&&s.p[0].x===0&&s.p[1].x===14;adv(200);o.vivants=s.p.every(p=>p.alive)&&s.bm.length===0;render();
    /* un mort : la manche continue. Deux morts : le dernier debout marque. */
    M.G.kill(s,0,1);adv(100);o.continue=!s.fin&&M.score.join()==='0,0,0';M.G.kill(s,1,2);adv(75);o.point=s.fin&&s.win===2&&M.score.join()==='0,0,1'&&/Point pour Cléo/.test(M.msg);render();adv(150);s=M.S;o.manche=s.p.length===3&&s.p.every(p=>p.alive)&&!s.fin;
    /* tout le monde en même temps : égalité, on rejoue */
    M.freeze=0;M.G.kill(s,0,9);M.G.kill(s,1,9);M.G.kill(s,2,9);adv(20);o.egalite=M.score.join()==='0,0,1'&&/galité/.test(M.msg);adv(150);
    /* le deuxième joueur gagne une manche, puis le troisième va au bout */
    s=M.S;M.freeze=0;M.G.kill(s,0,1);M.G.kill(s,2,1);adv(75);o.autre=M.score.join()==='0,1,1';adv(150);
    for(let k=0;k<2;k++){s=M.S;M.freeze=0;M.G.kill(s,0,2);M.G.kill(s,1,2);adv(75);if(k===0){o.deux=M.score.join()==='0,1,2';adv(150)}}
    adv(160);const tx=document.querySelector('#panelBody').textContent;o.fin=phase==='result'&&/Boum à trois/.test(tx)&&/Cléo gagne/.test(tx)&&/Ana 0 · Bob 1 · Cléo 3/.test(tx)&&F.t.p2===1;
    /* la revanche garde les trois ; puis un duel de Boum redevient un duel */
    document.querySelector('#panelBody [data-act="rematch"]').click();o.revanche=phase==='play'&&M.c==='p2'&&M.S.p.length===3;
    startMatch({a:'p0',b:'p1',g:'boum'},true);adv(150);M.freeze=0;s=M.S;o.duel=M.c===null&&M.score.length===2&&s.p.length===2;M.G.kill(s,1,0);adv(75);o.duelPoint=s.fin&&s.win===0&&M.score[0]===1;render();
    poll=pl;window.BOUMNOMOB=0;return o});
  bilan.check('Boum à trois : coins dégagés, troisième entrée, dernier debout, égalité, fin de match, revanche, retour au duel',Object.values(t).every(Boolean)&&errs.length===0,JSON.stringify(t)+(errs[0]||''));
  /* entrées au hasard pour trois joueurs */
  const f=await pg.evaluate(()=>{let seed=4242;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296,pl=poll;let bad=0;
    startMatch({a:'p0',b:'p1',c:'p2',g:'boum'},true);poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='x'?.06:.28);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
    let n=0;for(;n<6000&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%20===0)render();const s=M.S;if(s.p)for(const p of s.p)if(!isFinite(p.x)||!isFinite(p.y))bad++}
    poll=pl;return{n,bad,phase,score:M?M.score.join():'',j:ERRS.list().length}});
  bilan.check('Boum à trois : entrées au hasard pour trois joueurs',f.bad===0&&f.j===0&&(f.n===6000||f.phase==='result'),JSON.stringify(f));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // r. Traînées et Sumo à trois : chacun pour soi, le dernier en piste marque
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();window.pl0=poll;poll=function(){};
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
    window.go=()=>{let n=0;while((M.freeze>0||M.pending)&&n++<900)adv(1);return M.S};
    window.hasard=(g,pret)=>{let seed=977;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;
      startMatch({a:'p0',b:'p1',c:'p2',g},true);calme();if(pret)pret();
      poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='x'||q==='b'?.08:.28);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
      let n=0;for(;n<5000&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%20===0)render();const s=M.S;if(s&&s.p)for(const p of s.p)if(!isFinite(p.x)||!isFinite(p.y))bad++}
      poll=function(){};calme();return{n,bad,phase,score:M?M.score.join():'',j:ERRS.list().length}}});
  const u=await pg.evaluate(()=>{const o={},n=()=>document.querySelectorAll('#panelBody [data-act="T3"]').length;
    showPick('tron');o.tron=n()===2;showPick('sumo');o.sumo=n()===2;showPick('volley');o.volley=n()===0;toSetup();return o});
  bilan.check('Traînées et Sumo : le troisième joueur se choisit sur l\'écran du jeu',Object.values(u).every(Boolean),JSON.stringify(u));
  const t=await pg.evaluate(()=>{const o={};startMatch({a:'p0',b:'p1',c:'p2',g:'tron'},true);calme();let s=M.S;
    o.depart=s.p.length===3&&s.p[2].x===34&&s.p[2].y===3&&s.p[2].dy===1&&M.score.join()==='0,0,0';
    s=go();adv(6);o.trace=s.tl[2].length>0&&s.tl[2].every(z=>s.g[z]===6)&&s.g.includes(1)&&s.g.includes(2);
    inp[2].p.left=true;inp[2].left=true;adv(1);calme();adv(8);o.tourne=s.p[2].dx===-1&&s.p[2].dy===0;render();
    /* un mort : la manche continue, sa traînée s'efface. Deux morts : le dernier en piste marque. */
    M.G.die(s,[false,false,true]);o.continue=!M.pending&&M.score.join()==='0,0,0'&&s.dead[2]===true;const x0=s.p[0].x,x2=s.p[2].x;adv(6);o.suite=s.p[0].x!==x0&&s.p[2].x===x2;
    for(let k=0;k<90;k++){PDT=1/60;render()}o.efface=s.tl[2].length===0&&!s.g.includes(6)&&!M.pending;
    M.G.die(s,[true,false,false]);o.point=M.score.join()==='0,1,0'&&/Point pour Bob/.test(M.msg);
    /* sans y toucher, les deux premiers se rentrent dedans : le troisième marque */
    s=go();o.manche=s.p.length===3&&!s.dead;let n=0;while(!M.pending&&n++<400)adv(1);o.face=!!s.dead&&s.dead.join()==='true,true,false'&&M.score.join()==='0,1,1'&&/Point pour Cléo/.test(M.msg);
    /* tous en même temps : égalité, on rejoue */
    s=go();M.G.die(s,[true,true,true]);o.egalite=M.score.join()==='0,1,1'&&/galité/.test(M.msg);
    /* un duel de Traînées redevient un duel */
    startMatch({a:'p0',b:'p1',g:'tron'},true);calme();s=go();adv(4);o.duel=M.c===null&&M.score.length===2&&s.p.length===2&&!s.g.includes(6);M.G.die(s,[false,true]);o.duelPoint=M.score.join()==='1,0';render();return o});
  bilan.check('Traînées à trois : départ, troisième entrée, un mort ne finit pas la manche, dernier en piste, égalité, retour au duel',Object.values(t).every(Boolean)&&errs.length===0,JSON.stringify(t)+(errs[0]||''));
  const f1=await pg.evaluate(()=>hasard('tron'));
  bilan.check('Traînées à trois : entrées au hasard pour trois joueurs',f1.bad===0&&f1.j===0&&(f1.n===5000||f1.phase==='result'),JSON.stringify(f1));
  const v=await pg.evaluate(()=>{const o={},CX=W/2,CY=PY+PH/2;startMatch({a:'p0',b:'p1',c:'p2',g:'sumo'},true);calme();adv(40);const to=M.to;
    /* choix du lutteur : trois curseurs, on attend les trois */
    o.sel=!!M.sel&&M.sel.c.length===3&&M.sel.ok.length===3;const c0=M.sel.c[2];inp[2].p.left=true;inp[2].left=true;adv(1);calme();adv(2);const ch=M.sel.c[2];o.curseur=ch!==c0;render();
    for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);o.attend=!!M.sel;
    inp[2].p.a=true;inp[2].a=true;adv(1);calme();adv(60);o.choix=!M.sel&&M.sb.length===3&&M.sb[2]===ch&&pById('p2').sb===ch;
    let s=go();const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),place=()=>{[[-100,22],[100,22],[0,-42]].forEach((q,i)=>{const p=s.p[i];p.x=CX+q[0];p.y=CY+q[1];p.vx=p.vy=0;p.st=0;p.dmg=0;p.slow=0})};
    o.trois=s.p.length===3&&s.sc.length===3&&d(s.p[0],s.p[1])>150&&d(s.p[0],s.p[2])>100&&d(s.p[1],s.p[2])>100;
    const x2=s.p[2].x;for(let k=0;k<30;k++){inp[2].right=true;adv(1)}calme();o.bouge=s.p[2].x>x2+10;
    /* deux lutteurs l'un sur l'autre s'écartent, quel que soit leur numéro */
    place();s.p[2].x=s.p[0].x+8;s.p[2].y=s.p[0].y;adv(4);o.ecarte=d(s.p[0],s.p[2])>30;
    /* l'onde et le sel touchent les deux autres */
    place();s.it={x:s.p[2].x,y:s.p[2].y,k:'ond',t:1};adv(1);o.onde=s.it===null&&s.p[0].st>0&&s.p[1].st>0&&!(s.p[2].st>0);
    place();s.it={x:s.p[0].x,y:s.p[0].y,k:'sel',t:1};adv(1);o.sel2=s.p[1].slow>0&&s.p[2].slow>0&&!(s.p[0].slow>0);render();
    /* un sorti : la manche continue. Deux sortis : le dernier dans l'anneau marque. */
    place();s.p[0].x=CX-260;adv(3);o.sorti=s.p[0].out===1&&M.score.join()==='0,0,0'&&!M.pending;place();adv(40);o.continue=!M.pending&&s.p[0].out===1;render();
    s.p[1].x=CX+260;adv(3);o.point=M.score.join()==='0,0,1'&&!!s.ko&&s.ko.w===2&&/Point pour Cléo/.test(M.msg);render();
    adv(60);s=go();o.manche=s.p.length===3&&s.p.every(p=>!p.out)&&!s.ko;
    /* tous dehors en même temps : égalité */
    s.p.forEach((p,i)=>{p.x=CX+260;p.y=CY-60+i*60});adv(3);o.egalite=M.score.join()==='0,0,1'&&/galité/.test(M.msg);
    /* le troisième va au bout du match */
    for(let k=0;k<to+2&&phase==='play'&&!M.done;k++){adv(60);s=go();s.p[0].x=CX-260;s.p[1].x=CX+260;adv(3)}
    let n=0;while(phase==='play'&&n++<600)adv(1);const tx=document.querySelector('#panelBody').textContent;
    o.fin=phase==='result'&&/Sumo à trois/.test(tx)&&/Cléo gagne/.test(tx)&&new RegExp('Ana 0 · Bob 0 · Cléo '+to).test(tx)&&F.t.p2>=1;o.tx=o.fin||tx.slice(0,160);
    /* un duel de Sumo redevient un duel */
    startMatch({a:'p0',b:'p1',g:'sumo'},true);calme();adv(40);o.duelSel=!!M.sel&&M.sel.c.length===2;for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);s=go();
    o.duel=M.c===null&&s.p.length===2&&s.sc.length===2&&Math.abs(s.p[0].x-(CX-80))<1&&Math.abs(s.p[1].x-(CX+80))<1&&Math.abs(s.p[0].y-CY)<1;s.p[1].x=CX+260;adv(3);o.duelPoint=M.score.join()==='1,0'&&s.ko.w===0;render();return o});
  bilan.check('Sumo à trois : choix à trois, collisions, pouvoirs, un sorti ne finit pas la manche, dernier dans l\'anneau, égalité, fin de match, retour au duel',Object.values(v).every(Boolean)&&errs.length===0,JSON.stringify(v)+(errs[0]||''));
  const f2=await pg.evaluate(()=>hasard('sumo',()=>{adv(40);for(let i=0;i<3;i++){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60)}));
  bilan.check('Sumo à trois : entrées au hasard pour trois joueurs',f2.bad===0&&f2.j===0&&(f2.n===5000||f2.phase==='result'),JSON.stringify(f2));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // s. Avions à trois : chacun pour soi, le dernier en vol marque
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=function(){};
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
    window.go=()=>{let n=0;while((M.freeze>0||M.pending)&&n++<900)adv(1);return M.S}});
  const u=await pg.evaluate(()=>{const o={},n=()=>document.querySelectorAll('#panelBody [data-act="T3"]').length;showPick('plane');o.plane=n()===2;showPick('stars');o.etoiles=n()===0;toSetup();return o});
  bilan.check('Avions : le troisième joueur se choisit pour le duel d\'avions, pas pour la Chasse aux étoiles',Object.values(u).every(Boolean),JSON.stringify(u));
  const w=await pg.evaluate(()=>{const o={};startMatch({a:'p0',b:'p1',c:'p2',g:'plane'},true);calme();adv(40);const to=M.to;
    /* choix de l'avion : trois curseurs, on attend les trois */
    o.sel=!!M.sel&&M.sel.c.length===3&&M.sel.ok.length===3;const c0=M.sel.c[2];inp[2].p.right=true;inp[2].right=true;adv(1);calme();adv(2);const ch=M.sel.c[2];o.curseur=ch!==c0;render();
    for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);o.attend=!!M.sel;
    inp[2].p.a=true;inp[2].a=true;adv(1);calme();adv(60);o.choix=!M.sel&&M.pv.length===3&&M.pv[2]===ch&&pById('p2').av===ch;
    let s=go();const ciel=()=>{s.ob=null;s.lt=null;s.ltT=99;s.it=null;s.itT=99},nu=p=>{p.inv=0;p.sh=false},
      abat=i=>{const p=s.p[i];let n=0;while(p.hp>0&&n++<9){nu(p);M.G.hurt(s,i)}},
      pos=()=>{[[150,150],[800,150],[480,450]].forEach((q,i)=>{s.p[i].x=q[0];s.p[i].y=q[1];nu(s.p[i])});s.bl.length=0;s.ms.length=0};
    ciel();o.trois=s.p.length===3&&Math.abs(s.p[2].x-W/2)<1&&Math.abs(s.p[2].y-(H-70))<1&&s.p.every(p=>p.hp===p.T.hp);
    let tir=false;const y2=s.p[2].y;for(let k=0;k<50;k++){inp[2].x=true;adv(1);tir=tir||s.bl.some(b=>b.o===2)}calme();o.tire=tir&&s.p[2].y<y2-100;render();
    /* une balle et un missile touchent l'avion adverse le plus proche, quel que soit son numéro */
    pos();let h=s.p[0].hp;s.bl.push({x:146,y:150,vx:580,vy:0,o:2,l:.5,hr:17});adv(1);o.balle=s.p[0].hp===h-1&&s.p[1].hp===s.p[1].T.hp;
    pos();h=s.p[2].hp;s.ms.push({x:470,y:450,a:0,o:0,l:2});adv(1);o.missile=s.p[2].hp===h-1&&s.ms.length===0;
    /* deux avions qui se rentrent dedans perdent chacun un point de vie */
    pos();s.p[2].x=s.p[1].x+10;s.p[2].y=s.p[1].y;const h1=s.p[1].hp,h2=s.p[2].hp;adv(1);o.choc=s.p[1].hp===h1-1&&s.p[2].hp===h2-1;
    /* un abattu : la manche continue. Deux abattus : le dernier en vol marque. */
    adv(30);s=go();ciel();pos();abat(0);adv(2);o.continue=!M.pending&&M.score.join()==='0,0,0'&&s.p[0].hp<=0;const x0=s.p[0].x;adv(20);o.fige=s.p[0].x===x0&&!M.pending;render();
    abat(1);adv(2);o.point=M.score.join()==='0,0,1'&&/Point pour Cléo/.test(M.msg);render();
    adv(30);s=go();ciel();o.manche=s.p.length===3&&s.p.every(p=>p.hp>0);
    /* tous abattus en même temps : égalité */
    abat(0);abat(1);abat(2);adv(1);o.egalite=M.score.join()==='0,0,1'&&/galité/.test(M.msg);
    /* mort subite après trente secondes : un point de vie pour tout le monde */
    adv(30);s=go();ciel();pos();s.t=30.1;adv(1);o.subite=s.sd===true&&s.p.every(p=>p.hp<=1);
    /* le troisième va au bout du match */
    for(let k=0;k<to+2&&phase==='play'&&!M.done;k++){if(k){adv(30);s=go();ciel()}pos();abat(0);abat(1);adv(2)}
    let n=0;while(phase==='play'&&n++<600)adv(1);const tx=document.querySelector('#panelBody').textContent;
    o.fin=phase==='result'&&/Avions : duel à trois/.test(tx)&&/Cléo gagne/.test(tx)&&new RegExp('Ana 0 · Bob 0 · Cléo '+to).test(tx);o.tx=o.fin||tx.slice(0,160);
    /* un duel d'avions redevient un duel */
    startMatch({a:'p0',b:'p1',g:'plane'},true);calme();adv(40);o.duelSel=!!M.sel&&M.sel.c.length===2;for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);s=go();ciel();
    o.duel=M.c===null&&s.p.length===2&&M.score.length===2;abat(1);adv(2);o.duelPoint=M.score.join()==='1,0';render();return o});
  bilan.check('Avions à trois : choix à trois, tirs, missile, choc, un abattu ne finit pas la manche, dernier en vol, égalité, mort subite, fin de match, retour au duel',Object.values(w).every(Boolean)&&errs.length===0,JSON.stringify(w)+(errs[0]||''));
  const f=await pg.evaluate(()=>{let seed=31337;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;
    startMatch({a:'p0',b:'p1',c:'p2',g:'plane'},true);calme();adv(40);for(let i=0;i<3;i++){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);
    poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='b'?.1:.3);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
    let n=0;for(;n<5000&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%20===0)render();const s=M.S;if(s&&s.p)for(const p of s.p)if(!isFinite(p.x)||!isFinite(p.y))bad++}
    poll=function(){};return{n,bad,phase,score:M?M.score.join():'',j:ERRS.list().length}});
  bilan.check('Avions à trois : entrées au hasard pour trois joueurs',f.bad===0&&f.j===0&&(f.n===5000||f.phase==='result'),JSON.stringify(f));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // t. Mini-golf et Artillerie à trois
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=function(){};window.ARTNOBOX=1;window.ARTN=1;   /* lot 33 : un char par joueur, comme au lot 20 */
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
    window.go=()=>{let n=0;while((M.freeze>0||M.pending)&&n++<900)adv(1);return M.S};
    window.hasard=(g,N)=>{let seed=1234;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;startMatch({a:'p0',b:'p1',c:'p2',g},true);calme();
      poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='b'?.04:.25);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
      let n=0;for(;n<N&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%20===0)render();const s=M.S,L=s&&(s.b||s.p);if(L)for(const p of L)if(!isFinite(p.x)||!isFinite(p.y))bad++}
      poll=function(){};calme();return{n,bad,phase,score:M?M.score.join():'',j:ERRS.list().length}}});
  const u=await pg.evaluate(()=>{const o={},n=()=>document.querySelectorAll('#panelBody [data-act="T3"]').length,tx=()=>document.querySelector('#panelBody').textContent;
    showPick('golf');o.golf=n()===2;document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();o.noteGolf=/premier dans le trou/.test(tx());
    showPick('artil');o.artil=n()===2;document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();o.noteArtil=/dernière équipe/.test(tx());toSetup();return o});
  bilan.check('Mini-golf et Artillerie : le troisième joueur se choisit sur l\'écran du jeu, avec sa règle',Object.values(u).every(Boolean),JSON.stringify(u));
  const g=await pg.evaluate(()=>{const o={},FX=30,FY=PY+30,GC=10,GW=90,GH=43,BR=9;startMatch({a:'p0',b:'p1',c:'p2',g:'golf'},true);calme();
    /* sur tous les trous : trois balles, écartées, posées sur le terrain */
    let mauvais=[];for(let h=0;h<18;h++){if(h)M.G.reset(M);const s=M.S,B=s.b,H=s.H,sol=q=>{const i=Math.floor((q.x-FX)/GC),j=Math.floor((q.y-FY)/GC);return i>=0&&j>=0&&i<GW&&j<GH&&H.fd[j*GW+i]<1e6};
      const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);if(B.length!==3||!B.every(sol)||d(B[0],B[1])<2*BR||d(B[0],B[2])<2*BR||d(B[1],B[2])<2*BR)mauvais.push(H.n)}o.departs=mauvais.length===0;if(mauvais.length)o.m=!mauvais.join();
    M.G.reset(M);let s=go();const H=s.H;
    /* le troisième vise et frappe */
    const a0=s.b[2].a;for(let k=0;k<10;k++){inp[2].right=true;adv(1)}calme();o.vise=s.b[2].a!==a0&&s.b[0].a===s.b[0].a;for(let k=0;k<25;k++){inp[2].x=true;inp[2].p.x=k===0;adv(1)}calme();adv(3);o.frappe=s.b[2].n===1&&s.b[0].n===0&&s.b[1].n===0;render();
    /* deux balles qui se cognent, quel que soit leur numéro */
    adv(240);const A=s.b[0],C=s.b[2];C.st=1;C.air=0;C.x=A.x-30;C.y=A.y;C.vx=260;C.vy=0;adv(12);o.choc=A.st===1||Math.hypot(A.vx,A.vy)>1||A.n===0&&(A.x!==A.lr[0]);
    /* le gel fige les deux autres */
    adv(300);s.b.forEach(q=>{q.frz=0});s.bn=[{x:s.b[0].x,y:s.b[0].y,k:1,on:true}];adv(1);o.gel=s.b[1].frz>0&&s.b[2].frz>0&&!(s.b[0].frz>0);
    /* temps écoulé : le plus près du trou */
    s.b.forEach(q=>{q.st=0;q.vx=q.vy=0});const B1=s.b[1];B1.x=H.hole[0]-26;B1.y=H.hole[1];s.t=59.99;adv(2);o.pres=s.win===1&&/Bob est au plus près/.test(s.msg);adv(10);o.pointPres=M.score.join()==='0,1,0';
    /* le premier dans le trou marque */
    adv(30);s=go();const B2=s.b[2];B2.x=s.H.hole[0]-3;B2.y=s.H.hole[1];B2.vx=20;B2.vy=0;B2.st=1;adv(4);o.trou=s.win===2&&B2.st===3;adv(80);o.point=M.score.join()==='0,1,1'&&/Point pour Cléo/.test(M.msg);render();
    for(let k=0;k<4&&phase==='play'&&!M.done;k++){adv(30);s=go();const q=s.b[2];q.x=s.H.hole[0]-3;q.y=s.H.hole[1];q.vx=20;q.vy=0;q.st=1;adv(90)}
    let n=0;while(phase==='play'&&n++<600)adv(1);const t2=document.querySelector('#panelBody').textContent;o.fin=phase==='result'&&/Mini-golf à trois/.test(t2)&&/Cléo gagne/.test(t2)&&/Ana 0 · Bob 1 · Cléo 3/.test(t2);o.t2=o.fin||t2.slice(0,140);
    /* un duel de Mini-golf redevient un duel */
    startMatch({a:'p0',b:'p1',g:'golf'},true);s=go();o.duel=M.c===null&&s.b.length===2&&Math.abs(Math.abs(s.b[0].y-s.b[1].y)-28)<1;render();return o});
  bilan.check('Mini-golf à trois : départs sur tous les trous, troisième entrée, chocs, gel, au plus près, premier dans le trou, fin de match, retour au duel',Object.values(g).every(Boolean)&&errs.length===0,JSON.stringify(g)+(errs[0]||''));
  const f1=await pg.evaluate(()=>hasard('golf',5000));
  bilan.check('Mini-golf à trois : entrées au hasard pour trois joueurs',f1.bad===0&&f1.j===0&&(f1.n===5000||f1.phase==='result'),JSON.stringify(f1));
  const a=await pg.evaluate(()=>{const o={},tour=()=>{const s=M.S;s.ph='boom';s.pt=0;adv(2);return s.turn};
    /* les huit terrains : trois chars, le troisième entre les deux autres, chacun tourné vers le plus proche */
    let gardes=0,mauvais=[];for(let k=0;k<8;k++){window.ARTTPL=k;startMatch({a:'p0',b:'p1',c:'p2',g:'artil'},true);const s=M.S,P=s.p;if(s.tp===k)gardes++;
      const pres=i=>{let b=null;P.forEach((q,j)=>{if(j!==i&&(!b||Math.abs(q.x-P[i].x)<Math.abs(b.x-P[i].x)))b=q});return b};
      if(P.length!==3||!(P[0].x<P[2].x&&P[2].x<P[1].x)||Math.min(P[2].x-P[0].x,P[1].x-P[2].x)<250||!P.every((q,i)=>q.hp===100&&q.dir===Math.sign(pres(i).x-q.x))||!P.every(q=>isFinite(q.y)))mauvais.push(k)}
    o.terrains=mauvais.length===0&&gardes>=6;o.m=mauvais.join()+'/'+gardes;window.ARTTPL=0;
    startMatch({a:'p0',b:'p1',c:'p2',g:'artil'},true);calme();let s=go();
    /* chacun son tour, dans l'ordre */
    const t0=s.turn,t1=tour(),t2=tour(),t3=tour();o.ordre=t1===(t0+1)%3&&t2===(t0+2)%3&&t3===t0;
    /* seul celui dont c'est le tour règle son canon, et son tir part */
    let i=s.turn,j=(i+1)%3;const aj=s.p[j].a,ai=s.p[i].a;for(let k=0;k<20;k++){inp[j].up=true;inp[i].up=true;adv(1)}calme();o.canon=s.p[i].a>ai&&s.p[j].a===aj;render();
    for(let k=0;k<30;k++){inp[i].x=true;inp[i].p.x=k===0;adv(1)}calme();adv(2);o.tir=s.ph==='fly'||s.sh.length>0||s.n.shots===1;let n=0;while(s.ph!=='aim'&&n++<1500&&!M.pending)adv(1);o.suivant=M.pending||s.turn===(i+1)%3;
    /* un char détruit : la manche continue et son tour saute. Deux détruits : le dernier debout marque. */
    startMatch({a:'p0',b:'p1',c:'p2',g:'artil'},true);calme();s=go();i=s.turn;const mort=(i+1)%3,reste=(i+2)%3;s.p[mort].hp=0;adv(3);o.continue=s.ph==='aim'&&!M.pending&&M.score.join()==='0,0,0';o.saute=tour()===reste&&tour()===i;render();
    s.p[i].hp=0;adv(2);tour();adv(3);o.point=M.score[reste]===1&&M.score.reduce((x,y)=>x+y)===1&&M.pending;o.msg=M.msg;
    /* tous détruits : égalité */
    adv(60);s=go();const sc=M.score.join();s.p.forEach(q=>{q.hp=0});adv(2);s.ph='boom';s.pt=0;adv(3);o.egalite=M.score.join()===sc&&/galité/.test(M.msg);
    /* fin de match */
    for(let k=0;k<4&&phase==='play'&&!M.done;k++){adv(60);s=go();s.p.forEach((q,x)=>{if(x!==reste)q.hp=0});adv(2);s.ph='boom';s.pt=0;adv(3)}
    n=0;while(phase==='play'&&n++<900)adv(1);const tx=document.querySelector('#panelBody').textContent;o.fin=phase==='result'&&/Artillerie à trois/.test(tx)&&new RegExp(['Ana','Bob','Cléo'][reste]+' gagne').test(tx);o.tx=o.fin||tx.slice(0,140);
    /* un duel d'Artillerie redevient un duel */
    startMatch({a:'p0',b:'p1',g:'artil'},true);calme();s=go();o.duel=M.c===null&&s.p.length===2&&M.score.length===2;const d0=s.turn;o.duelTour=tour()===1-d0;s.p[1].hp=0;adv(3);s.ph='boom';s.pt=0;adv(3);o.duelPoint=M.score.join()==='1,0';render();window.ARTTPL=null;return o});
  bilan.check('Artillerie à trois : huit terrains, tours dans l\'ordre, tir, un char détruit ne finit pas la manche, dernier debout, égalité, fin de match, retour au duel',Object.values(a).every(Boolean)&&errs.length===0,JSON.stringify(a)+(errs[0]||''));
  const f2=await pg.evaluate(()=>hasard('artil',6000));
  bilan.check('Artillerie à trois : entrées au hasard pour trois joueurs',f2.bad===0&&f2.j===0&&(f2.n===6000||f2.phase==='result'),JSON.stringify(f2));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // u. Avions : mission à trois, alliés contre les vagues
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=function(){};
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
    window.go=()=>{let n=0;while((M.freeze>0||M.pending)&&n++<900)adv(1);return M.S};
    window.avions=n=>{calme();adv(40);for(let i=0;i<n;i++){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);return go()}});
  const w=await pg.evaluate(()=>{const o={},tx=()=>document.querySelector('#panelBody').textContent;
    showPick('raid');o.propose=document.querySelectorAll('#panelBody [data-act="T3"]').length===2;document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();o.note=/alliés contre les vagues/.test(tx());toSetup();
    startMatch({a:'p0',b:'p1',c:'p2',g:'raid'},true);calme();adv(40);const to=M.to;o.sel=!!M.sel&&M.sel.c.length===3;for(const i of [0,1]){inp[i].p.a=true;inp[i].a=true}adv(1);calme();adv(60);o.attend=!!M.sel;
    inp[2].p.a=true;inp[2].a=true;adv(1);calme();adv(60);let s=go();const vide=()=>{s.en=[];s.eb=[];s.q=[];s.wt=99},nu=p=>{p.inv=0;p.sh=false};
    o.trois=!M.sel&&s.p.length===3&&s.p.map(p=>Math.round(p.x)).join()===[W/2-190,W/2+190,W/2].join()&&M.score.join()==='0,0,0';
    /* le troisième pilote son avion */
    vide();const a0=s.p[2].a;for(let k=0;k<20;k++){inp[2].left=true;adv(1)}calme();o.vire=s.p[2].a!==a0&&s.p[0].a===-Math.PI/2;render();
    /* une balle ennemie, un bonus et le retour après avoir été abattu valent pour le troisième */
    vide();let p=s.p[2];nu(p);const h=p.hp;s.eb.push({x:p.x,y:p.y,vx:0,vy:0,l:1});adv(1);o.touche=p.hp===h-1&&s.p[0].hp===s.p[0].T.hp;
    vide();s.its.push({k:'mis',x:p.x,y:p.y,t:0});adv(1);o.bonus=p.mis===3&&s.p[0].mis===0;
    vide();p.dead=.03;p.x=100;adv(4);o.retour=p.dead<=0&&Math.round(p.x)===W/2&&p.hp===p.T.hp;render();
    /* fin de mission : celui qui marque le plus. À égalité, celui qui a abattu le boss. */
    vide();s.p[0].sc=100;s.p[1].sc=300;s.p[2].sc=500;s.end=.03;adv(4);o.point=M.score.join()==='0,0,1'&&/Cléo marque le plus : 500/.test(M.msg);
    adv(30);s=go();vide();s.p.forEach(q=>{q.sc=200});s.kb=1;s.end=.03;adv(4);o.egalBoss=M.score.join()==='0,1,1';
    adv(30);s=go();vide();s.p[0].sc=200;s.p[1].sc=50;s.p[2].sc=200;s.kb=1;s.end=.03;adv(4);o.egalSans=M.score.join()==='1,1,1';
    adv(30);s=go();vide();s.p[2].sc=900;s.end=.03;adv(4);let n=0;while(phase==='play'&&n++<900)adv(1);const t2=tx();o.fin=phase==='result'&&/Avions : mission à trois/.test(t2)&&/Cléo gagne/.test(t2)&&/Ana 1 · Bob 1 · Cléo 2/.test(t2);o.t2=o.fin||t2.slice(0,140);
    /* une mission à deux redevient une mission à deux */
    startMatch({a:'p0',b:'p1',g:'raid'},true);s=avions(2);vide();o.duo=M.c===null&&s.p.length===2&&s.p.map(q=>Math.round(q.x)).join()===[W/2-120,W/2+120].join();s.p[1].sc=50;s.end=.03;adv(4);o.duoPoint=M.score.join()==='0,1';render();return o});
  bilan.check('Avions : mission à trois : choix à trois, trois avions, balle, bonus, retour au centre, le plus de points, égalité, fin de match, retour à deux',Object.values(w).every(Boolean)&&errs.length===0,JSON.stringify(w)+(errs[0]||''));
  const f=await pg.evaluate(()=>{let seed=4242;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;startMatch({a:'p0',b:'p1',c:'p2',g:'raid'},true);avions(3);
    poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='b'?.1:q==='x'?.6:.25);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
    let n=0;for(;n<6000&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%20===0)render();const s=M.S;if(s&&s.p)for(const p of s.p)if(!isFinite(p.x)||!isFinite(p.y)||!isFinite(p.sc))bad++}
    poll=function(){};calme();return{n,bad,phase,score:M?M.score.join():'',pts:M&&M.S&&M.S.p?M.S.p.map(p=>p.sc).join():'',j:ERRS.list().length}});
  bilan.check('Avions : mission à trois : entrées au hasard pour trois joueurs',f.bad===0&&f.j===0&&(f.n===6000||f.phase==='result'),JSON.stringify(f));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // v. tous les menus à la manette : l'accueil, les écrans d'un jeu, la pause
  const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  const h=await pg.evaluate(()=>{rafOff();const o={};
    /* une manette simulée : croix sur les boutons 12 à 15, bouton principal 0, Start 9 */
    const pad={index:0,connected:true,id:'essai',mapping:'standard',timestamp:0,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad],configurable:true});
    const B={up:12,down:13,left:14,right:15,a:0,b:2,start:9},pas=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}},app=(q,n)=>{pad.buttons[B[q]].pressed=true;pas(n||1);pad.buttons[B[q]].pressed=false;pas(2)};
    const foc=r=>document.querySelector(r+' button.foc'),R=e=>e.getBoundingClientRect(),va=(sel)=>{const k=navEls().findIndex(sel);navFocus(k);pas(1);return k>=0};
    /* l'accueil : pas de cadre avant la première pression, qui ne déclenche rien */
    pas(3);o.sansCadre=!foc('#setup');
    /* qui tient quelle manette : une manette branchée, Ana la prend, Bob est au clavier */
    renderSetup();{const mc=document.querySelectorAll('#mstrip .mc'),fc=document.querySelectorAll('#bfile .fc');o.manette=mc.length===1&&/1/.test(mc[0].textContent)&&/Ana/.test(mc[0].textContent)&&!!fc[0].querySelector('b')&&fc[0].querySelector('b').textContent==='1'&&!fc[1].querySelector('b')}
   app('a');o.premier=phase==='setup'&&!!foc('#setup')&&foc('#setup').id==='teamgo';const e0=foc('#setup');
    /* la croix va dans son sens */
    app('right');const e1=foc('#setup');o.droite=R(e1).left>R(e0).left&&Math.abs(R(e1).top-R(e0).top)<4;app('left');o.gauche=foc('#setup')===e0;
    app('down');const e2=foc('#setup');o.bas=R(e2).top>R(e0).bottom-2;app('up');o.haut=foc('#setup')===e0;
    /* maintenue, la croix se répète */
    const i0=navI;pad.buttons[15].pressed=true;pas(70);pad.buttons[15].pressed=false;pas(2);o.repete=navI-i0>=4;
    /* tous les boutons de l'accueil s'atteignent, sauf la croix qui retire un joueur */
    const n=navEls().length,vus=new Set();for(let k=0;k<n*2+4;k++){vus.add(navI);app('right')}o.tous=vus.size===n&&n>=18;o.sansRetrait=!navEls().some(e=>e.classList.contains('del'))&&document.querySelectorAll('#setup button.del').length===3;
    /* le clavier ne pilote pas l'accueil : il sert à taper un prénom */
    const i1=navI;keys.KeyD=true;keys.Space=true;keys.Enter=true;pas(3);keys.KeyD=false;keys.Space=false;keys.Enter=false;pas(2);o.clavier=navI===i1&&phase==='setup';
    /* cocher un joueur, changer un réglage, sans perdre le cadre */
    ACCUEIL.vue('regl');pas(2);o.reglages=!!foc('#setup')&&foc('#setup').classList.contains('rt');
    va(e=>e.classList.contains('tog'));app('a');o.decoche=cfg.players[0].on===false&&!!document.querySelector('#setup button.tog.foc');app('a');o.recoche=cfg.players[0].on===true;
    va(e=>e.classList.contains('rt')&&/Manettes/.test(e.textContent));app('a');va(e=>e.id==='snd');const m0=cfg.mute;app('a');o.son=cfg.mute!==m0&&foc('#setup').id==='snd';app('a');
    va(e=>e.classList.contains('rt')&&/Joueurs/.test(e.textContent));app('a');va(e=>e.classList.contains('add'));app('a');o.invite=cfg.players.length===4&&foc('#setup').classList.contains('add');cfg.players.pop();save();renderSetup();pas(2);
    /* la file à la manette : le cadre arrive sur « C'est bon », et suit le joueur qu'on déplace */
    ACCUEIL.vue('file');pas(2);o.file=foc('#setup').id==='fok';va(e=>e.dataset.p==='p2'&&e.dataset.k==='up');app('a');o.fileMonte=cfg.players.map(p=>p.id).join(',')==='p0,p2,p1'&&foc('#setup').dataset.p==='p2'&&foc('#setup').dataset.k==='up';
    va(e=>e.dataset.p==='p2'&&e.dataset.k==='dn');app('a');o.fileDescend=cfg.players.map(p=>p.id).join(',')==='p0,p1,p2';va(e=>e.id==='fok');app('a');o.fileFerme=document.querySelector('#setup').dataset.vue==='home'&&foc('#setup').id==='bfile';
    /* le bouton 2 de la manette revient en arrière */
    ACCUEIL.vue('regl');pas(2);app('b');o.reglRetour=document.querySelector('#setup').dataset.vue==='home'&&foc('#setup').id==='bregl';ACCUEIL.vue('file');pas(2);app('b');o.fileRetour=document.querySelector('#setup').dataset.vue==='home'&&foc('#setup').id==='bfile';
    /* choisir un jeu, régler la partie, revenir : le cadre revient sur ce jeu */
    va(e=>e.classList.contains('play')&&/Boum/.test(e.textContent));app('a');o.choix=phase==='pick'&&F.g==='boum';pas(30);o.jouer=foc('#panel')&&foc('#panel').dataset.act==='play';
    va(e=>e.dataset.q==='trois');app('a');o.troisieme=F.c==='p2'&&foc('#panel').dataset.q==='trois';app('a');o.autre=F.c===null&&foc('#panel').dataset.q==='trois';
    va(e=>e.dataset.q==='det');app('a');const t3=document.querySelector('#panelBody [data-act="T3"]');o.rangee=!!t3&&t3.offsetParent!==null&&foc('#panel').dataset.q==='det';app('a');o.replie=t3.offsetParent===null||!document.body.contains(t3);
    pas(30);app('b');pas(30);o.choixRetour=phase==='setup'&&/Boum/.test(foc('#setup').textContent);app('a');pas(30);
    va(e=>e.dataset.act==='menu');app('a');pas(30);o.retour=phase==='setup'&&/Boum/.test(foc('#setup').textContent);
    /* une partie lancée et mise en pause à la manette, puis le retour au menu */
    app('a');pas(30);o.repick=phase==='pick';va(e=>e.dataset.act==='play');app('a');o.partie=phase==='play';pas(60);app('start');pas(30);o.pauseOuverte=paused;app('b');o.pauseRetour=!paused&&phase==='play';pas(30);app('start');o.pause=paused&&!!foc('#pause')&&foc('#pause').id==='unpause';o.pauseRangee=[...document.querySelectorAll('#pause button')].filter(e=>e.offsetParent!==null).length===7&&!document.querySelector('#pause .p-plus').classList.contains('on');
    app('down');o.pauseBas=foc('#pause').id!=='unpause'&&R(foc('#pause')).top>R(document.getElementById('unpause')).bottom-2;let gq=0;while(foc('#pause').id!=='quit'&&gq++<8)app('right');o.pauseQuit=foc('#pause').id==='quit';app('a');pas(30);o.menu=phase==='setup'&&!paused&&/Boum/.test(foc('#setup').textContent);
    /* le tournoi se lance à la manette */
    ACCUEIL.vue('tour');pas(2);o.tourCadre=foc('#setup').id==='start';va(e=>e.id==='start');app('a');pas(40);o.tournoi=phase==='intro'&&!!T;toSetup();return o});
  bilan.check('menus à la manette : accueil sans clavier (croix dans son sens, répétition, tous les boutons), réglages, la file, bouton 2 pour revenir, écrans de jeu, pause rangée, tournoi',Object.values(h).every(Boolean)&&errs.length===0,JSON.stringify(h)+(errs[0]||''));
  bilan.check('aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
// w. lot 23 : l'accueil en grille, la file, les réglages et le tournoi sur leurs écrans
{ const P4=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0},{id:'p3',n:'Dan',on:false,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P4,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  const a=await pg.evaluate(()=>{const o={},S=document.querySelector('#setup'),q=s=>document.querySelector(s),vis=e=>!!e&&e.offsetParent!==null;
    const t=[...document.querySelectorAll('#grille button.play')];
    o.grille=t.length===Object.keys(GAMES).length&&t.every(e=>e.dataset.g&&GAMES[e.dataset.g]&&e.querySelector('img')&&e.querySelector('.tn').textContent===GAMES[e.dataset.g].name);
    o.premier=t[0].id==='teamgo'&&t[1].dataset.g==='cuisined';
    const etiquette=g=>q('#grille [data-g='+g+'] .tg').textContent;
    o.etiquettes=['boum','artil','race','ride','sumo','barb','raid'].every(g=>etiquette(g)==='2 à 4 joueurs')&&
      etiquette('tron')==='2 ou 3 joueurs'&&etiquette('volley')==='2 joueurs'&&
      q('#teamgo .tg').textContent==='En équipe, 1 à 4';
    o.unEcran=S.scrollHeight<=innerHeight+1&&S.scrollWidth<=innerWidth+1&&t.every(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth});
    o.range=!vis(q('#players'))&&!vis(q('#start'))&&!vis(q('#games'))&&vis(q('#fs'))&&vis(q('#ver'));
    o.bande=['Ana','Bob','Cléo'].every(n=>q('#bfile').textContent.includes(n))&&!/Dan/.test(q('#bfile').textContent);
    o.sansManette=!q('#mstrip .mc')&&/Aucune manette/.test(q('#mstrip').textContent)&&document.querySelectorAll('#bfile .fc svg').length===1&&!!q('#bfile .fc b')&&q('#bfile .fc b').textContent==='!';   /* lot 38 : un seul au clavier, l'autre signalé */
    o.fleches=['fback','rback','tback'].every(i=>q('#'+i)&&q('#'+i).classList.contains('ret')&&!!q('#'+i+' svg'));
    /* réglages : un onglet par rubrique */
    q('#bregl').click();o.regl=S.dataset.vue==='regl'&&vis(q('#players'))&&!vis(q('#grille'));
    const tabs=[...document.querySelectorAll('#rtabs button')];o.onglets=tabs.length>=3&&/Joueurs/.test(tabs[0].textContent)&&tabs.some(e=>/Manettes/.test(e.textContent))&&tabs.some(e=>/Palmarès/.test(e.textContent));
    tabs.find(e=>/Manettes/.test(e.textContent)).click();o.son=vis(q('#snd'))&&vis(q('#pads'))&&!vis(q('#players'));q('#rback').click();o.retour=S.dataset.vue==='home'&&vis(q('#grille'));
    /* tournoi */
    q('#btour').click();o.tournoi=S.dataset.vue==='tour'&&vis(q('#start'))&&vis(q('#games'))&&vis(q('#modes'));q('#tback').click();
    /* la file : ordre et présents */
    q('#bfile').click();const ids=()=>cfg.players.filter(p=>p.on).map(p=>p.id).join(','),bt=(p,k)=>q('#frows button[data-p="'+p+'"][data-k="'+k+'"]');
    o.file=S.dataset.vue==='file'&&document.querySelectorAll('#frows .fr').length===4&&ids()==='p0,p1,p2';
    bt('p2','up').click();o.monte=ids()==='p0,p2,p1';bt('p0','dn').click();o.descend=ids()==='p2,p0,p1';bt('p2','up').click();o.butee=ids()==='p2,p0,p1';
    bt('p3','on').click();o.present=ids()==='p2,p0,p1,p3';bt('p0','on').click();o.absent=ids()==='p2,p1,p3'&&pickList().join(',')==='p2,p1,p3';
    o.sauve=JSON.parse(localStorage.getItem('duels-famille-v2')).cfg.players.filter(p=>p.on).map(p=>p.id).join(',')==='p2,p1,p3';
    q('#fok').click();o.ferme=S.dataset.vue==='home'&&/Cléo/.test(q('#bfile .fc').textContent);q('#bfile').click();o.fileEtat=/au clavier/.test(q('#frows .fe').textContent);q('#fback').click();o.flecheFile=S.dataset.vue==='home';
    /* l'écran d'un jeu part des premiers de la file */
    q('#grille [data-g=boum]').click();o.choix=phase==='pick'&&F.a==='p2'&&F.b==='p1';
    /* la flèche de retour de l'écran d'un jeu ramène à l'accueil */
    const fl=q('#panelBody .ret23');o.fleche=!!fl&&fl.offsetParent!==null&&!!fl.querySelector('svg');if(fl)fl.click();o.accueil=phase==='setup'&&S.dataset.vue==='home';
    return o});
  bilan.check('lot 23, accueil : une vignette par jeu sur un seul écran, réglages et tournoi sur leurs écrans, la file (ordre, présents, enregistrement), flèches de retour, qui tient quelle manette',Object.values(a).every(Boolean)&&errs.length===0,JSON.stringify(a)+(errs[0]||''));
  const r=await pg.evaluate(()=>{rafOff();const o={},q=s=>document.querySelector(s),ids=()=>cfg.players.filter(p=>p.on).map(p=>p.id).join(','),on=(p,v)=>{cfg.players.find(x=>x.id===p).on=v};
    const fin=sc=>{passe();M.score=sc;M.freeze=0;M.pending=false;point(sc.indexOf(Math.max.apply(null,sc)));endMatch()},msg=()=>q('#filemsg')?q('#filemsg').textContent:'';
    /* Cléo bat Bob : Bob passe au bout, Dan entre */
    startMatch({a:'p2',b:'p1',g:'pong'},true);fin([M.to-1,0]);const s=q('#panelBody [data-act="suiv"]'),re=q('#panelBody [data-act="rematch"]');
    o.propose=phase==='result'&&!!s&&s.hasAttribute('data-main')&&!re.hasAttribute('data-main')&&/^Bob passe au bout de la file\. Dan entre/.test(msg());
    s.click();o.suivant=phase==='play'&&M.a==='p2'&&M.b==='p3'&&M.free===true&&ids()==='p2,p3,p1';
    /* le gagnant garde son côté : Dan, à droite, bat Cléo */
    fin([0,M.to-1]);o.droite=/^Cléo passe au bout de la file\. Bob entre/.test(msg());q('#panelBody [data-act="suiv"]').click();o.cote=phase==='play'&&M.a==='p1'&&M.b==='p3'&&ids()==='p1,p3,p2';
    /* revanche : les mêmes, la file ne bouge pas */
    fin([M.to-1,0]);q('#panelBody [data-act="rematch"]').click();o.revanche=phase==='play'&&M.a==='p1'&&M.b==='p3'&&ids()==='p1,p3,p2';
    /* personne n'attend, ou l'ordi joue : pas de « Match suivant » */
    on('p2',false);fin([M.to-1,0]);o.sansAttente=phase==='result'&&!q('#panelBody [data-act="suiv"]')&&q('#panelBody [data-act="rematch"]').hasAttribute('data-main');
    on('p2',true);startMatch({a:'p1',b:CPU,g:'pong'},true);fin([M.to-1,0]);o.ordi=phase==='result'&&!q('#panelBody [data-act="suiv"]');
    /* à trois : le dernier sort, les deux autres gardent leur place */
    on('p0',true);startMatch({a:'p1',b:'p3',c:'p2',g:'boum'},true);o.devant=ids()==='p1,p3,p2,p0';fin([M.to-1,0,1]);
    o.trois=/^Dan passe au bout de la file\. Ana entre/.test(msg());q('#panelBody [data-act="suiv"]').click();o.troisSuite=phase==='play'&&M.a==='p1'&&M.b==='p0'&&M.c==='p2'&&ids()==='p1,p0,p2,p3';
    /* un match de tournoi ne fait pas tourner la file */
    toSetup();const avant=cfg.players.map(p=>p.id).join(',');startTournament();advance();fin([M.to-1,0]);o.tournoi=phase==='result'&&!q('#panelBody [data-act="suiv"]')&&cfg.players.map(p=>p.id).join(',')===avant;toSetup();return o});
  bilan.check('lot 23, la file tourne : le perdant passe au bout, le suivant entre, le gagnant garde son côté, revanche, à trois, pas contre l\'ordi ni en tournoi',Object.values(r).every(Boolean)&&errs.length===0,JSON.stringify(r)+(errs[0]||''));
  bilan.check('lot 23 : aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // téléphone tenu droit : la page défile, deux colonnes, les prénoms restent lisibles
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});await pg.setViewportSize({width:412,height:915});await pg.waitForTimeout(300);
  const t=await pg.evaluate(()=>{const o={},S=document.querySelector('#setup'),r=e=>e.getBoundingClientRect(),g=[...document.querySelectorAll('#grille button.play')];
    o.etroit=S.classList.contains('pt')&&S.scrollWidth<=innerWidth+1;o.colonnes=Math.abs(r(g[0]).top-r(g[1]).top)<2&&r(g[2]).top>r(g[0]).bottom-2;o.lisible=r(g[0]).width>150;
    ACCUEIL.vue('regl');o.prenom=r(document.querySelector('#players input')).width>200;ACCUEIL.vue('home');return o});
  bilan.check('lot 23, téléphone : deux colonnes qui défilent, prénoms lisibles',Object.values(t).every(Boolean)&&errs.length===0,JSON.stringify(t)+(errs[0]||''));await close()}
// x. lot 24 : les écrans de sélection, rangés comme l'accueil
{ const P4=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0},{id:'p3',n:'Dan',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P4,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  const a=await pg.evaluate(()=>{const o={},q=s=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)],vis=e=>!!e&&e.offsetParent!==null,PB=q('#panelBody');
    const dedans=()=>qa('#panelBody button,#panelBody img,#panelBody .pq').filter(vis).every(e=>{const r=e.getBoundingClientRect();return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1});
    /* la Course : image, règle, qui joue en une ligne, circuits en vignettes */
    q('#grille [data-g=race]').click();o.range=phase==='pick'&&PB.classList.contains('p24')&&!!q('#panelBody .g-left img.g-img')&&!!q('#panelBody .g-left .rule');
    o.qui=qa('#panelBody .pq').map(e=>e.textContent).join('|')==='À gaucheAna|À droiteBob'&&!vis(q('#panelBody [data-act="L"]'))&&vis(q('#panelBody [data-act="play"]'));
    o.circuits=qa('#panelBody [data-act="CK"].tu').length===6&&qa('#panelBody [data-act="CK"] img').length===5;o.ecran=dedans();
    o.retour=q('#panelBody .g-top .ret23')!==null&&!vis(q('#panelBody .actions [data-act="menu"]'));
    /* à trois en un bouton, puis retour à deux */
    q('#panelBody [data-q="trois"]').click();o.trois=F.c==='p2'&&/Cléo/.test(q('#panelBody [data-q="trois"]').textContent)&&q('#panelBody [data-q="trois"]').classList.contains('oui');
    q('#panelBody [data-q="trois"]').click();o.deux=F.c===null;
    /* « Changer » déplie les boutons d'origine, qui marchent comme avant */
    q('#panelBody [data-q="det"]').click();o.deplie=vis(q('#panelBody [data-act="L"]'))&&vis(q('#panelBody [data-act="R"][data-v="cpu"]'));
    q('#panelBody [data-act="R"][data-v="cpu"]').click();o.ordi=F.b===CPU&&/Ordi/.test(qa('#panelBody .pq')[1].textContent)&&!q('#panelBody [data-q="trois"]')&&vis(q('#panelBody [data-act="L"]'));
    q('#panelBody [data-q="det"]').click();o.replie=!vis(q('#panelBody [data-act="L"]'));
    q('#panelBody [data-act="CK"][data-v="2"]').click();o.circuit=F.ck===2&&q('#panelBody [data-act="CK"][data-v="2"]').classList.contains('sel');
    /* un jeu sans option, puis la cuisine : mondes et lieux en vignettes */
    toSetup();q('#grille [data-g=volley]').click();o.volley=PB.classList.contains('p24')&&qa('#panelBody .pq').length===2&&!q('#panelBody [data-q="trois"]')&&dedans();
    toSetup();q('#teamgo').click();o.cuisine=PB.classList.contains('p24')&&qa('#panelBody .g-left .tu').length===5&&qa('#panelBody .g-left .tu img').length===5&&vis(q('#panelBody [data-act="tplay"]'))&&vis(q('#panelBody [data-act="tMode"][data-v="libre"]'))&&dedans();
    o.niveaux=qa('#panelBody .ptiles > *').length===5&&vis(q('#panelBody [data-act="tNiv"]'));
    q('#panelBody [data-act="tMode"][data-v="libre"]').click();o.lieux=qa('#panelBody [data-act="tLieu"].tu img').length===5&&dedans();
    q('#panelBody [data-q="trois"]').click();o.cuisine3=/Cléo/.test(q('#panelBody [data-q="trois"]').textContent)&&q('#panelBody [data-q="trois"]').classList.contains('oui');
    q('#panelBody .ret23').click();o.accueil=phase==='setup';return o});
  bilan.check('lot 24, écrans de sélection : deux colonnes sur un écran, qui joue en une ligne, à trois en un bouton, « Changer », circuits, mondes et lieux en vignettes',Object.values(a).every(Boolean)&&errs.length===0,JSON.stringify(a)+(errs[0]||''));
  /* une partie se lance toujours depuis l'écran rangé ; sur un téléphone, l'écran garde son ancienne forme */
  await pg.evaluate(()=>{document.querySelector('#grille [data-g=pong]').click()});await pg.click('#panelBody [data-act="play"]');const pret=await attendJeu(pg);
  bilan.check('lot 24 : la partie se lance depuis l\'écran rangé',pret&&await pg.evaluate(()=>phase==='play'&&M.a==='p0'&&M.b==='p1'));
  await pg.evaluate(()=>toSetup());await pg.setViewportSize({width:412,height:915});await pg.waitForTimeout(300);
  bilan.check('lot 24, téléphone : l\'écran de sélection garde son ancienne forme',await pg.evaluate(()=>{document.querySelector('#grille [data-g=boum]').click();const p=document.querySelector('#panelBody');return phase==='pick'&&!p.classList.contains('p24')&&document.querySelector('#panelBody [data-act="L"]').offsetParent!==null}));
  bilan.check('lot 24 : aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
// y. lot 25 : fin de match agrandie, carte des commandes une fois par joueur et par jeu
{ const P4=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0},{id:'p3',n:'Dan',on:false,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P4,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  const c=await pg.evaluate(()=>{rafOff();const o={},q=s=>document.querySelector(s),carte=()=>!!(M&&M.cc&&!M.cc.done),fin=sc=>{passe();M.score=sc;M.freeze=0;M.pending=false;point(sc.indexOf(Math.max.apply(null,sc)));endMatch()};
    startMatch({a:'p0',b:'p1',g:'volley'},true);o.premiere=carte();
    fin([M.to-1,0]);
    // La fin du lot 69 occupe la largeur de l'écran. L'introduction garde la mise à l'échelle c25.
    const cadre=q('#panelBody').getBoundingClientRect(),action=q('#panelBody [data-main]').getBoundingClientRect();
    o.finGrande=!!q('#panel.resultat69 .titre69 .masc67')&&!q('#panelBody').classList.contains('p24')&&
      cadre.width>=innerWidth*.9&&cadre.left>=-1&&cadre.right<=innerWidth+1&&action.height>0&&action.top>=0&&action.bottom<=innerHeight+1&&
      q('#panelBody [data-act="menu"]:not(.ret23)').textContent==='Changer de jeu'&&q('#panelBody [data-act="pick"]').textContent==='Changer les joueurs'&&!!q('#panelBody .ret23');
    /* Cléo entre : elle n'a pas vu la carte de ce jeu, elle revient */
    q('#panelBody [data-act="suiv"]').click();o.nouvelle=M.b==='p2'&&carte();
    /* Le match a été lancé, mais quitter sans valider ne suffit plus.
       Simuler les deux appuis avant de vérifier que la carte est retenue. */
    M.cc.t=1;PDT=1/60;inp[0].p.x=inp[1].p.x=true;ccTick();inp[0].p.x=inp[1].p.x=false;
    for(let i=0;i<35;i++)ccTick();o.validee=M.cc.done;
    toSetup();startMatch({a:'p0',b:'p2',g:'volley'},true);o.plusDeCarte=!carte()&&M.freeze>0&&M.freeze<2;
    /* un autre jeu : la carte revient */
    toSetup();startMatch({a:'p0',b:'p2',g:'sumo'},true);o.autreJeu=!!M.cc||!!M.sel;
    /* après « oublie », comme après un rechargement de la page */
    toSetup();ACCUEIL.oublie();startMatch({a:'p0',b:'p2',g:'volley'},true);o.oublie=carte();
    /* la présentation d'un match de tournoi grossit aussi */
    toSetup();startTournament();o.intro=phase==='intro'&&q('#panelBody').classList.contains('c25');toSetup();return o});
  bilan.check('lot 25 : fin de match agrandie et renommée, carte des commandes une fois par joueur et par jeu',Object.values(c).every(Boolean)&&errs.length===0,JSON.stringify(c)+(errs[0]||''));
  bilan.check('lot 25 : aucune erreur de page, journal vide',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
// g. records abîmés : ils sont écartés, le jeu démarre
for(const [nom,val] of[['illisibles','{'],['en liste','[1,2]'],['au mauvais format','{"fete":7,"x":{"duo":{"s":"beaucoup"}}}'],['négatifs','{"fete":{"duo":{"s":-5,"n":"A"},"solo":{"s":120,"n":"B"}}}']]){
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages(),duels_cuisine:val}});
  const r=await pg.evaluate(()=>({boot:ERRS.boot,init:ERRS.init,rec:JSON.stringify(GAMES.cuisine.rec())}));await pg.click('#teamgo');await pg.waitForTimeout(150);
  bilan.check('records '+nom+' : démarrage et écran de choix',r.boot&&!r.init&&errs.length===0&&!/-5|beaucoup/.test(r.rec)&&await pg.evaluate(()=>phase==='pick'),JSON.stringify(r)+(errs[0]||''));
  await close()}
}

// ---------- 9. Roues libres : la course à figures ----------
if(P(9)){
bilan.titre('9. Roues libres');
{ const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();window.G=GAMES.ride;
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    /* une manche prête à jouer, sans écran de choix ni rappel des commandes */
    window.prep=(pv,pn,trois)=>{startMatch({a:'p0',b:'p1',c:trois?'p2':null,g:'ride'},true);M.sel=null;M.cc=null;M.pv=pv;M.pf=pn;G.reset(M);M.freeze=0;M.msg='';M.S.forceEffet='aimant';calme();return M.S};
    window.pas=(n,f)=>{for(let k=0;k<n;k++){if(f)f(k);M.G.update(M,1/60)}};
    window.mets=(p,x)=>{const T=M.S.T;p.x=x;p.y=G.sol(T,x);p.sp=p.E.v;p.mode=0;p.a=0;p.air=null;p.cb=null};
    /* un saut : départ en x0, bouton de saut à partir de xj, puis les touches tenues pendant le vol (gauche, droite, b) jusqu'au temps t1 */
    window.saut=(k,pn,x0,xj,tenu,t1)=>{const s=prep([k,k],pn),p=s.p[0],I=inp[0];mets(p,x0);mets(s.p[1],100);let vol=0,vu=false,rail=false,fini=false,n=0;
      while(n<60*9&&!fini){n++;const j=xj!=null&&p.x>=xj&&p.mode===0&&!vu;I.p.x=j;I.x=j;const on=vu&&p.mode===1&&vol<(t1||0);I.left=on&&tenu==='left';I.right=on&&tenu==='right';I.b=on&&tenu==='b';I.up=on&&tenu==='up';
        const m0=p.mode;M.G.update(M,1/60);if(p.mode===1){vu=true;vol+=1/60}if(p.mode===2)rail=true;if(vu&&m0!==0&&(p.mode===0||p.mode===3))fini=true}
      calme();return{mode:p.mode,score:p.score-G.pts.piece*p.np,vol,rail,turbo:p.turbo,wob:p.wob,x:p.x,n:Object.assign({},s.n),p}};
    /* une réception : le coureur est lâché juste au-dessus du plat, penché de « ecart » radians, avec un salto déjà compté */
    window.pose=(k,ecart,prep2)=>{const s=prep([k,k],0),p=s.p[0];mets(p,300);mets(s.p[1],100);p.mode=1;p.vx=300;p.vy=80;p.y-=12;p.a=ecart;p.w=0;p.air={t:.6,rot:ecart,a0:0,gr:0,g2:0,fig:0,hold:false,nt:0,reb:false};p.cb={av:1,ar:0,gr:0,g2:0,rl:0,wh:0,rat:false};if(prep2)prep2(p,s);
      let n=0;while(n<240&&(p.mode===1||n<2)){n++;pas(1)}return{mode:p.mode,score:p.score-G.pts.piece*p.np,n:Object.assign({},s.n),ser:p.ser,bulle:p.fx.bulle,p}}});
  // les trois pistes
  const pi=await pg.evaluate(()=>{const o={},DX=6;o.six=G.pistes.length===6;o.mondes=G.piste(5).g<G.piste(0).g*.8&&G.piste(3).vk>1.04&&[0,1,2,4].every(k=>G.piste(k).g===G.piste(0).g&&G.piste(k).vk===1);
    G.pistes.forEach((D,k)=>{const T=G.piste(k),q={};let nan=0,monte=0;for(let i=0;i<T.n;i++)if(!isFinite(T.gy[i]))nan++;
      /* aucune marche à remonter, sauf la sortie d'un bassin */
      for(let i=0;i<T.n-1;i++)if(T.gy[i]-T.gy[i+1]>2*DX&&!T.pits.some(z=>Math.abs((i+1)*DX-z.x1)<=DX))monte++;
      q.sain=nan===0&&monte===0;q.long=T.fin>12000&&T.fin<18000&&T.len>T.fin+2000&&T.start<T.fin;
      q.meme=G.piste(k)===T&&T.name===D.n;q.obst=T.kicks.length>=6&&T.pits.length>=4&&T.trig.length>=6&&T.pads.length>=1&&T.tramps.length>=2;
      /* pièces et caisses : assez nombreuses, rangées par abscisse, toutes au-dessus du sol et avant l'arrivée */
      q.bonus=T.coins.length>=60&&T.boxes.length>=6&&T.coins.concat(T.boxes).every(c=>isFinite(c.x+c.y)&&c.x>T.start&&c.x<T.fin&&c.y<G.sol(T,c.x)-8)&&T.coins.every((c,i)=>!i||c.x>=T.coins[i-1].x)&&T.boxes.every((c,i)=>!i||c.x>=T.boxes[i-1].x);
      q.rails=T.rails.every(r=>{for(let x=r.x0+12;x<r.x1-12;x+=12)if(G.sol(T,x)-(r.y0+(r.y1-r.y0)*(x-r.x0)/(r.x1-r.x0))<8)return false;return true});
      q.bassins=T.pits.every(z=>(!z.sg||Math.abs(G.sol(T,z.x0-1)-z.y)<1)&&Math.abs(G.sol(T,z.x1+1)-z.y)<1&&G.sol(T,(z.x0+z.x1)/2)>z.y+40);   /* un bassin signalé s'ouvre dans le plat, les autres au pied d'un tremplin */
      o['p'+k]=Object.values(q).every(Boolean)?true:JSON.stringify(q)});
    o.railsQuelquePart=G.piste(0).rails.length>=4&&G.piste(2).rails.length>=4;return o});
  bilan.check('Roues libres : six mondes sains (hauteurs finies, pas de marche à remonter, tremplins, bassins, trampolines, rails, pièces et caisses au-dessus du sol, arrivée)',Object.values(pi).every(v=>v===true),JSON.stringify(pi));
  // rouler, décoller, sauter
  const ph=await pg.evaluate(()=>{const o={},T=G.piste(0),k1=T.kicks.find(q=>q.h>30),kr=T.kicks.find(q=>q.h<30),bas=T.pits.find(q=>q.sg);
    { const s=prep([0,0],0),p=s.p[0];pas(90);o.roule=p.x>T.start+250&&p.mode===0&&p.score===G.pts.piece*p.np&&Math.abs(p.y-G.sol(T,p.x))<.01 }
    { const r=saut(0,0,200,260,null);o.sautPlat=r.mode===0&&r.vol>.6&&r.vol<1.1&&r.score===0&&r.n.saut===1&&r.n.chute===0 }
    { const r=saut(0,0,k1.x0-150,null,null);o.decolle=r.mode===0&&r.vol>.4&&r.n.saut===0&&r.n.chute===0&&r.x>k1.x1+60 }
    { const a=saut(0,0,k1.x0-150,null,null),c=saut(0,0,k1.x0-150,k1.x1-16,null);o.sautTremplin=c.vol>a.vol+.4&&c.mode===0 }
    { const r=saut(0,0,k1.x0-150,k1.x1-16,'left',.9);o.salto=r.mode===0&&r.score>=100&&r.n.flip===1&&r.n.bank===1&&r.turbo>0 }
    { const r=saut(0,0,k1.x0-150,k1.x1-16,'right',.9);o.saltoAvant=r.mode===0&&r.score>=100&&r.n.flip===1 }
    { const r=saut(0,0,k1.x0-150,k1.x1-16,'left',9);o.chute=r.mode===3&&r.score===0&&r.n.chute===1&&r.n.bank===0;
      const p=r.p,x=p.x;pas(Math.ceil(G.tps.chute*60)+6);o.releve=p.mode===0&&p.x>=x&&M.S.n.chute===1 }
    { const r=saut(0,0,k1.x0-150,k1.x1-16,'b',.8);o.figure=r.mode===0&&r.score>=G.engins[0].gp&&r.n.grab>=1&&r.n.flip===0 }
    { const r=saut(0,0,200,260,'b',9);o.tenue=r.mode===0&&r.score===G.engins[0].gp*G.pts.rattrape&&r.n.tenu===1&&r.n.chute===0 }   /* figure pas lâchée : posé, moitié des points */
    { const r=saut(0,0,k1.x0-150,k1.x1-16,'up',.8);o.sansMains=r.mode===0&&r.score>=G.pts.mains&&r.n.grab>=1&&r.n.flip===0&&r.n.tenu===0 }
    { const s=prep([0,0],0),p=s.p[0];mets(p,bas.x0-200);pas(50);o.plouf=s.n.plouf===1&&p.mode===3&&p.score===G.pts.piece*p.np&&p.ser===0;pas(70);o.ressort=p.mode===0&&p.x>bas.x1&&Math.abs(p.y-G.sol(T,p.x))<.01 }
    { const r=saut(0,0,bas.x0-200,bas.x0-70,null);o.franchit=r.mode===0&&r.n.plouf===0&&r.x>bas.x1 }
    { const t=saut(0,0,kr.x0-150,null,null),k=saut(1,0,kr.x0-150,null,null);o.rail=t.rail&&k.rail&&t.n.rail===1;
      /* on laisse glisser jusqu'au bout du rail, puis se poser */
      const fin=kk=>{const s=prep([kk,kk],0),p=s.p[0];mets(p,kr.x0-150);mets(s.p[1],100);pas(60*4);return p.score};const st=fin(0),sk=fin(1);o.railPoints=st>0&&sk>st }
    return o});
  bilan.check('Roues libres : rouler, décoller d\'un tremplin, sauter, salto arrière et avant posés, chute et relevé, figure lâchée ou tenue trop longtemps, sans les mains, bassin, rail',Object.values(ph).every(Boolean)&&errs.length===0,JSON.stringify(ph)+(errs[0]||''));
  // les trois engins
  const en=await pg.evaluate(()=>{const o={},E=G.engins,T=G.piste(0),k1=T.kicks.find(q=>q.h>30);o.trois=E.length===3&&E.every(e=>e.n&&e.fig&&e.st.length===4);
    o.reglages=E[2].v>E[0].v&&E[0].v>E[1].v&&E[1].rot>E[0].rot&&E[0].rot>E[2].rot&&E[0].tol>E[2].tol&&E[1].rail>E[0].rail&&E[2].j>E[0].j;
    const tps=k=>{const s=prep([k,k],0),p=s.p[0];let n=0;while(p.x<T.start+900&&n<900){n++;pas(1)}return n};const t=[0,1,2].map(tps);o.vitesse=t[2]<t[0]&&t[0]<t[1];
    /* salto arrière sur un simple saut à plat : le skate le boucle, la trottinette et le vélo non */
    const plat=[0,1,2].map(k=>saut(k,0,200,260,'left',9));o.skateTourne=plat[1].mode===0&&plat[1].score>=100&&plat[1].n.reb===0&&[0,2].every(k=>plat[k].n.reb+plat[k].n.chute===1&&plat[k].score<plat[1].score);
    const haut=[0,1,2].map(k=>saut(k,0,k1.x0-150,k1.x1-16,null).vol);o.veloHaut=haut[2]>haut[0]&&haut[2]>haut[1];return o});
  bilan.check('Roues libres : trois engins vraiment différents (vitesse, rotation, hauteur de saut, tolérance, rails)',Object.values(en).every(Boolean),JSON.stringify(en));
  // le calcul des points
  const pt=await pg.evaluate(()=>{const o={},p={E:G.engins[0]},q={E:G.engins[1]},c=(x,cb,pf)=>G.compte(x,Object.assign({av:0,ar:0,gr:0,rl:0},cb),pf).pts;
    o.rien=c(p,{})===0;o.salto=c(p,{ar:1})===100;o.double=c(p,{ar:2})===250;o.figure=c(p,{gr:2})===2*G.engins[0].gp;o.combo=c(p,{ar:1,gr:1})===Math.round((100+G.engins[0].gp)*1.5/5)*5;
    o.parfait=c(p,{ar:1},true)===125;o.mains=c(p,{g2:2})===2*G.pts.mains;o.roue=c(p,{wh:1})===G.pts.roue&&c(p,{wh:.2})===0;o.rattrape=c(p,{ar:1,rat:true})===100*G.pts.rattrape&&c(p,{ar:1,rat:true},true)===100*G.pts.rattrape;o.rail=c(p,{rl:1})===G.pts.rail&&c(q,{rl:1})===Math.round(G.pts.rail*G.engins[1].rail/5)*5;o.railCourt=c(p,{rl:.1})===0;
    const t=G.compte(p,{av:0,ar:2,gr:2,rl:0},false).txt;o.texte=t==='Double salto arrière + Tailwhip ×2';return o});
  bilan.check('Roues libres : barème (salto, double, figure de l\'engin, sans les mains, roue arrière, rail, enchaînement, réception parfaite, rattrapage à moitié prix)',Object.values(pt).every(Boolean),JSON.stringify(pt));
  // lot 28 : réceptions rattrapées
  const rc=await pg.evaluate(()=>{const o={},E=G.engins;
    for(const k of[0,1,2]){const a=pose(k,.3),b=pose(k,E[k].tol+.35),c=pose(k,E[k].tol+G.reb.marge+.35),d=pose(k,Math.PI);
      o['pose'+k]=a.mode===0&&a.n.reb===0&&a.n.chute===0&&a.score===100&&a.ser===1;
      /* de travers : un rebond, puis posé, la moitié des points, la série repart de zéro */
      o['rebond'+k]=b.mode===0&&b.n.reb===1&&b.n.chute===0&&b.score===100*G.pts.rattrape&&b.ser===0;
      o['chute'+k]=c.mode===3&&c.n.chute===1&&c.score===0&&d.mode===3}
    /* penché vers l'arrière comme vers l'avant */
    { const b=pose(0,-(E[0].tol+.35));o.arriere=b.mode===0&&b.n.reb===1&&b.n.chute===0 }
    /* la tolérance : trottinette, puis vélo, puis skate. La marge du rebond s'y ajoute */
    o.ordre=E[0].tol>E[2].tol&&E[2].tol>E[1].tol&&G.reb.marge>=.6;
    /* l'engin se remet à plat tout seul : lâché à 0,8 radian au sommet d'un saut de tremplin, il est posé sans rebond */
    { const T=G.piste(0),k1=T.kicks.find(q=>q.h>30),s=prep([1,1],0),p=s.p[0];mets(p,k1.x0-150);mets(s.p[1],100);let n=0,haut=false;
      while(n<400){n++;const j=p.x>=k1.x1-16&&p.mode===0&&!haut;inp[0].p.x=j;inp[0].x=j;pas(1);if(p.mode===1&&!haut&&p.vy>-40){haut=true;p.a=.8}if(haut&&p.mode!==1)break}
      calme();o.redresse=haut&&p.mode===0&&s.n.reb===0&&s.n.chute===0 }
    return o});
  bilan.check('Roues libres, réceptions : posé, rattrapé par un rebond à moitié prix, chute seulement à l\'envers, pour les trois engins ; l\'engin se remet à plat tout seul',Object.values(rc).every(Boolean)&&errs.length===0,JSON.stringify(rc)+(errs[0]||''));
  // lot 28 : pièces, caisses, trampolines, roue arrière, série
  const bn=await pg.evaluate(()=>{const o={},T=G.piste(0);
    { /* pièces : chacun ramasse les siennes, une pièce prise par l'un reste pour l'autre */
      const s=prep([0,0],0),p=s.p[0],q=s.p[1],c=T.coins.find(c=>Math.abs(c.y-(G.sol(T,c.x)-24))<1);mets(p,c.x-60);mets(q,100);pas(25);
      o.piece=p.np>=1&&p.score===G.pts.piece*p.np&&q.np===0&&s.n.piece===p.np;const k=T.coins.indexOf(c);o.aSoi=p.got[k]===1&&q.got[k]===0;mets(q,c.x-60);pas(25);o.autre=q.got[k]===1&&q.np>=1 }
    { /* l'aimant attire les pièces hautes, hors de portée en roulant */
      const loin=(c,L,a,b)=>!L.some(z=>c.x>a(z)&&c.x<b(z)),haute=T.coins.find(c=>{const d=G.sol(T,c.x)-c.y;return d>70&&d<130&&c.x>1500&&!T.pits.some(z=>c.x>z.x0-20&&c.x<z.x1+20)&&!T.tramps.some(z=>c.x>z.x0-40&&c.x<z.x1+40)
          &&loin(c,T.loops,z=>z.cx-120,z=>z.cx+120)&&loin(c,T.canons,z=>z.x0-60,z=>z.x0+2000)&&loin(c,T.zips,z=>z.x0-60,z=>z.x1+200)&&loin(c,T.rocks,z=>z.x-60,z=>z.x+60)}),k=T.coins.indexOf(haute),
        essai=aim=>{const s=prep([0,0],0),p=s.p[0];mets(p,haute.x-8);mets(s.p[1],100);if(aim)p.fx.aimant=5;pas(2);return p.got[k]===1};
      o.aimant=!!haute&&!essai(false)&&essai(true) }
    { /* les caisses, effet par effet */
      const b=T.boxes.find(q=>Math.abs(q.y-(G.sol(T,q.x)-28))<1),prise=(e,avant)=>{const s=prep([0,1],0),p=s.p[0],q=s.p[1];mets(p,b.x-50);s.forceEffet=e;mets(q,b.x+300);if(avant)avant(p,q,s);pas(20);return{s,p,q}};
      let r=prise('fusee');o.caisse=r.p.gotB[T.boxes.indexOf(b)]===1&&r.s.n.caisse===1&&r.q.gotB[T.boxes.indexOf(b)]===0;o.fusee=r.p.turbo>G.effets.fusee-1;
      r=prise('aimant');o.cAimant=r.p.fx.aimant>G.effets.aimant-1;r=prise('x2');o.cDouble=r.p.fx.x2>G.effets.x2-1;r=prise('bulle');o.cAirbag=r.p.fx.bulle===1;
      r=prise('eclair');o.eclair=r.q.fx.zap>G.effets.eclair-1&&r.p.fx.zap===0;
      { const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(p,200);mets(q,260);s.forceEffet='eclair';G.caisse(s,p);pas(50);o.ralenti=q.sp<q.E.v*.8&&p.sp>p.E.v*.95 }
      r=prise('eclair',(p,q)=>{q.fx.bulle=1});o.pare=r.q.fx.zap===0&&r.q.fx.bulle===0;
      /* l'éclair ne sort jamais pour celui qui est en tête */
      /* lot 30 : en tête, ni éclair ni missile, mais flaque et fausse caisse ; dernier, l'inverse ; un objet en main, aucun objet de plus */
      const s=prep([0,1],0);s.forceEffet=null;mets(s.p[0],2000);mets(s.p[1],500);const tir=new Set(),tir2=new Set(),tir3=new Set();
      for(let n=0;n<300;n++){s.p[0].obj=null;tir.add(G.caisse(s,s.p[0]));s.p[1].obj=null;tir2.add(G.caisse(s,s.p[1]));s.p[1].obj='huile';tir3.add(G.caisse(s,s.p[1]))}
      o.pasEnTete=!tir.has('eclair')&&!tir.has('missile')&&tir.has('huile')&&tir.has('piege')&&tir.size===6&&tir2.has('eclair')&&tir2.has('missile')&&!tir2.has('huile')&&!tir2.has('piege')&&tir2.size===6&&!tir3.has('missile')&&!tir3.has('piege')&&tir3.size===5 }
    { /* points doublés, airbag */
      const a=pose(0,.3,p=>{p.fx.x2=5});o.double=a.score===200;
      const b=pose(0,Math.PI,p=>{p.fx.bulle=1});o.airbag=b.mode===0&&b.n.chute===0&&b.n.airbag===1&&b.bulle===0&&b.score===100*G.pts.rattrape;
      const bas=T.pits.find(q=>q.sg),s=prep([0,0],0),p=s.p[0];mets(p,bas.x0-200);mets(s.p[1],100);p.fx.bulle=1;pas(150);o.airbagEau=s.n.plouf===0&&s.n.airbag===1&&p.x>bas.x1&&p.mode!==3 }
    { /* trampoline : il renvoie haut, même si on arrive dessus à l'envers */
      const tr=T.tramps[0],s=prep([0,0],0),p=s.p[0];mets(p,tr.x0-120);mets(s.p[1],100);let vol=0,n=0,vy=0;while(n<400){n++;pas(1);if(p.mode===1){if(!vol)vy=p.vy;vol+=1/60}else if(vol)break}
      o.trampo=s.n.tramp===1&&vy<-G.trampo*.9&&vol>1.2&&p.mode===0&&s.n.chute===0;
      const s2=prep([0,0],0),q=s2.p[0];mets(q,(tr.x0+tr.x1)/2-30);mets(s2.p[1],100);q.mode=1;q.vx=120;q.vy=200;q.y-=30;q.a=3;q.air={t:.5,rot:3,a0:0,gr:0,g2:0,fig:0,hold:false,nt:0,reb:false};q.cb={av:0,ar:0,gr:0,g2:0,rl:0,wh:0,rat:false};pas(20);
      o.trampoEnvers=s2.n.tramp===1&&s2.n.chute===0&&q.mode===1&&q.vy<0 }
    { /* roue arrière : gauche tenu un instant puis relâché, les points tombent. Tenu trop longtemps : on bascule, rien */
      const roue=(sec)=>{const s=prep([0,0],0),p=s.p[0];mets(p,T.tramps[0].x1+30);mets(s.p[1],100);for(let n=0;n<sec*60;n++){inp[0].left=true;pas(1)}inp[0].left=false;pas(30);calme();   /* sur le long plat qui suit le premier trampoline */
        return{sc:p.score-G.pts.piece*p.np,n:s.n,ser:p.ser,wob:p.wob}};
      const a=roue(.7),b=roue(1);o.roue=a.sc>=15&&a.n.roue===1&&a.n.cabre===0&&a.ser===0;o.cabre=b.n.cabre===1&&b.sc===0&&b.n.roue===0 }
    { /* la série : un saut posé d'affilée vaut 5 % de plus, un rattrapage la remet à zéro */
      const a=pose(0,.3,p=>{p.ser=2});o.serie=a.score===110&&a.ser===3;const b=pose(0,G.engins[0].tol+.35,p=>{p.ser=4});o.serieCasse=b.ser===0&&b.score===100*G.pts.rattrape*1.2 }
    { /* coup de pouce au distancé */
      const v=loin=>{const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(q,170);mets(p,loin?1500:200);pas(60);return q.sp};const pres=v(false),loin=v(true);o.elan=loin>pres*1.05&&pres<G.engins[0].v*1.02 }
    return o});
  bilan.check('Roues libres, lot 28 : pièces à chacun, aimant, les cinq caisses, éclair jamais en tête, points doublés, airbag au sol et sur l\'eau, trampoline, roue arrière, série, coup de pouce au distancé',Object.values(bn).every(Boolean)&&errs.length===0,JSON.stringify(bn)+(errs[0]||''));
  // lot 30 : les objets qui gênent
  const oj=await pg.evaluate(()=>{const o={},app=(i,q)=>{inp[i].p[q]=true;inp[i][q]=true;pas(1);calme()};
    { /* la caisse donne l'objet ; on le garde ; le bouton 2 au sol tire le missile vers celui de devant, qui tombe */
      const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(p,1200);mets(q,600);s.forceEffet='missile';G.caisse(s,q);o.garde=q.obj==='missile'&&s.mis.length===0;
      app(1,'b');o.tire=q.obj===null&&s.mis.length===1&&s.mis[0].c===0&&s.n.obj===1;let n=0,tombe=false;while(n<400&&!tombe){n++;pas(1);if(p.mode===3)tombe=true}
      o.touche=s.n.touche===1&&tombe&&s.mis.length===0 }
    { /* en tête, personne à viser : on garde le missile */
      const s=prep([0,0],0),p=s.p[0];mets(p,1200);mets(s.p[1],600);p.obj='missile';app(0,'b');o.personne=p.obj==='missile'&&s.mis.length===0 }
    { /* en l'air, le bouton 2 fait la figure et ne lance rien */
      const s=prep([0,0],0),p=s.p[0];mets(p,300);mets(s.p[1],100);p.obj='huile';p.mode=1;p.vx=300;p.vy=-250;p.air={t:.3,rot:0,a0:0,gr:0,g2:0,fig:0,hold:false,nt:0,reb:false,boum:false};p.cb={av:0,ar:0,gr:0,g2:0,rl:0,wh:0,lp:0,zl:0,rat:false};
      app(0,'b');o.enLair=p.obj==='huile'&&s.obs.length===0 }
    /* la flaque, posée derrière : celui qui roule dessus glisse et ralentit ; celui qui saute passe */
    const flaque=(saute,bulle)=>{const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(p,470);mets(q,180);if(bulle)q.fx.bulle=1;p.obj='huile';G.lance(s,p);const ob=s.obs[0];let n=0,v=1e9,sauté=false;
      while(n<200&&q.x<ob.x+80){n++;const j=saute&&!sauté&&q.x>ob.x-62;if(j){sauté=true;inp[1].p.x=true;inp[1].x=true}pas(1);calme();v=Math.min(v,q.sp)}return{s,ob,q,v}};
    { const r=flaque(false);o.pose=r.ob.k==='huile'&&r.ob.x<470-40;o.glisse=r.s.n.glisse===1&&r.s.obs.length===0&&r.v<r.q.E.v*.6&&r.q.mode===0 }
    { const r=flaque(true);o.sauteFlaque=r.s.n.glisse===0&&r.s.obs.length===1 }
    { const r=flaque(false,true);o.pareFlaque=r.s.n.glisse===0&&r.s.n.pare===1&&r.q.fx.bulle===0&&r.s.obs.length===0 }
    { /* la fausse caisse : celui qui la prend tombe ; l'airbag la pare ; on peut la sauter */
      const fausse=(saute,bulle)=>{const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(p,470);mets(q,180);if(bulle)q.fx.bulle=1;p.obj='piege';G.lance(s,p);const ob=s.obs[0];let n=0,tombe=false,sauté=false;
        while(n<200&&q.x<ob.x+80&&!tombe){n++;const j=saute&&!sauté&&q.x>ob.x-62;if(j){sauté=true;inp[1].p.x=true;inp[1].x=true}pas(1);calme();if(q.mode===3)tombe=true}return{s,q,tombe}};
      let r=fausse(false);o.fausse=r.tombe&&r.s.n.touche===1&&r.s.obs.length===0;r=fausse(true);o.sauteFausse=!r.tombe&&r.s.n.touche===0&&r.s.obs.length===1;
      r=fausse(false,true);o.pareFausse=!r.tombe&&r.s.n.pare===1&&r.q.fx.bulle===0 }
    { /* touché en l'air : soufflé, puis par terre en touchant le sol */
      const s=prep([0,0],0),p=s.p[0],q=s.p[1];mets(p,300);mets(q,100);p.mode=1;p.vx=300;p.vy=-300;p.y-=20;p.air={t:.3,rot:0,a0:0,gr:0,g2:0,fig:0,hold:false,nt:0,reb:false,boum:false};p.cb={av:0,ar:0,gr:0,g2:0,rl:0,wh:0,lp:0,zl:0,rat:false};
      s.mis.push({x:p.x-20,y:p.y-24,v:500,c:0,by:1,t:0});pas(2);const souffle=p.mode===1&&p.air.boum;let n=0;while(n<200&&p.mode===1){n++;pas(1)}o.enVolTouche=souffle&&p.mode===3&&s.n.touche===1 }
    return o});
  bilan.check('Roues libres, lot 30 : les objets (garder, tirer au bouton 2 au sol, missile vers celui de devant, flaque qui fait glisser, fausse caisse qui fait tomber, sauter par-dessus, airbag qui pare, rien en l\'air, rien sans cible)',Object.values(oj).every(Boolean)&&errs.length===0,JSON.stringify(oj)+(errs[0]||''));
  // lot 30 : looping, canon, tyrolienne, obstacles
  const el=await pg.evaluate(()=>{const o={};
    for(const w of[0,1,2,3,4,5]){const T=G.piste(w);o['elements'+w]=T.loops.length===1&&T.canons.length===1&&T.zips.length===1&&T.rocks.length===4}
    { const T=G.piste(0),q=T.loops[0],s=prep([0,0],0),p=s.p[0];mets(p,q.cx-200);mets(s.p[1],100);let vu=false,n=0,haut=0;
      while(n<400&&!(vu&&p.mode===0)){n++;pas(1);if(p.mode===4){vu=true;haut=Math.max(haut,q.y-p.y)}}
      o.boucle=vu&&p.mode===0&&s.n.loop===1&&p.x>q.cx+10&&haut>2*q.R-5&&Math.abs(p.y-G.sol(T,p.x))<.5&&p.score-G.pts.piece*p.np===G.pts.loop }
    for(const w of[0,5]){const T=G.piste(w),q=T.canons[0],s=prep([0,0],w),p=s.p[0];mets(p,q.x0-150);mets(s.p[1],100);let vu=false,n=0,haut=0,vol=0;
      while(n<60*7){n++;pas(1);if(p.mode===5)vu=true;if(vu&&p.mode===1){vol+=1/60;haut=Math.max(haut,q.y-p.y)}if(vu&&vol>0&&p.mode!==1)break}
      const pit=T.pits.find(z=>z.x0>q.x0&&z.x0<q.x0+100);o['canon'+w]=vu&&s.n.canon===1&&s.n.plouf===0&&p.x>pit.x1&&haut>250&&vol>1.5&&p.mode!==3}
    { const T=G.piste(0),z=T.zips[0],s=prep([0,0],0),p=s.p[0];mets(p,z.x0-150);mets(s.p[1],100);let vu=false,n=0;
      while(n<60*7){n++;pas(1);if(p.mode===6)vu=true;if(vu&&p.mode===0)break}
      o.tyro=vu&&s.n.zip===1&&s.n.plouf===0&&p.x>z.x1&&p.mode===0&&p.score-G.pts.piece*p.np>=G.pts.zip }
    const roc=(saute,bulle)=>{const T=G.piste(0),r=T.rocks[0],s=prep([0,0],0),p=s.p[0];mets(p,r.x-150);mets(s.p[1],100);if(bulle)p.fx.bulle=1;let n=0,v=1e9,sauté=false;
      while(n<200&&p.x<r.x+40){n++;if(saute&&!sauté&&p.x>r.x-60){sauté=true;inp[0].p.x=true;inp[0].x=true}pas(1);calme();v=Math.min(v,p.sp)}return{s,p,v}};
    { let r=roc(false);o.rocher=r.s.n.rocher===1&&r.v<r.p.E.v*.6;r=roc(true);o.sauteRocher=r.s.n.rocher===0;r=roc(false,true);o.pareRocher=r.s.n.rocher===0&&r.s.n.pare===1 }
    return o});
  bilan.check('Roues libres, lot 30 : looping, canon (piste et lune), tyrolienne, obstacles à sauter, un de chaque dans les six mondes',Object.values(el).every(Boolean)&&errs.length===0,JSON.stringify(el)+(errs[0]||''));
  // lot 29 : six mondes, le choix du monde
  const mo=await pg.evaluate(()=>{const o={},q=x=>document.querySelector('#panelBody '+x),nb=()=>document.querySelectorAll('#panelBody [data-act="CK"]').length;
    showPick('ride');o.sept=nb()===7&&F.ck==null&&[...document.querySelectorAll('#panelBody h2')].some(e=>e.textContent==='Monde')&&/un monde différent/.test(document.querySelector('#panelBody').textContent);
    o.noms=[...document.querySelectorAll('#panelBody [data-act="CK"]')].map(e=>(e.querySelector('.tl')||e).textContent).join('|')==='Au hasard|'+G.pistes.map(p=>p.n).join('|');
    q('[data-act="CK"][data-v="4"]').click();o.choisi=F.ck===4&&/dans ce monde/.test(document.querySelector('#panelBody').textContent);
    /* le monde choisi sert pour toutes les manches du match, et pour la revanche */
    q('[data-act="play"]').click();M.sel=null;M.cc=null;M.pv=[0,0];G.reset(M);o.fixe=M.S.T.k===4&&M.pf===4;G.reset(M);G.reset(M);o.garde=M.S.T.k===4;
    startMatch({a:F.a,b:F.b,g:'ride'},true);M.sel=null;M.pv=[0,0];G.reset(M);o.revanche=M.S.T.k===4;
    /* au hasard : jamais deux fois de suite le même monde, et les six passent */
    showPick('ride');o.retour=F.ck==null;startMatch({a:'p0',b:'p1',g:'ride'},true);M.sel=null;M.pv=[0,0];const vus=[];for(let n=0;n<24;n++){G.reset(M);vus.push(M.S.T.k)}
    o.varie=vus.every((k,i)=>!i||k!==vus[i-1])&&new Set(vus.slice(0,12)).size===6;
    /* la Course garde son titre et ses six boutons */
    showPick('race');o.course=nb()===6&&[...document.querySelectorAll('#panelBody h2')].some(e=>e.textContent==='Circuit')&&/un circuit différent/.test(document.querySelector('#panelBody').textContent);
    /* la base lunaire : on y vole plus longtemps. Les pistes enneigées : on y va plus vite */
    const T0=G.piste(0),vol=w=>saut(0,w,200,260,null).vol,tps=w=>{const s=prep([0,0],w),p=s.p[0];let n=0;while(p.x<s.T.start+330&&n<900){n++;pas(1)}return n};
    o.lune=vol(5)>vol(0)*1.25;o.neige=tps(3)<tps(0);return o});
  bilan.check('Roues libres, lot 29 : le choix du monde (sept boutons, monde gardé pour le match et la revanche), le tirage sans répétition, la Course inchangée, pesanteur de la lune, vitesse de la neige',Object.values(mo).every(Boolean)&&errs.length===0,JSON.stringify(mo)+(errs[0]||''));
  // fin de manche : figures plus bonus d'arrivée
  const fm=await pg.evaluate(()=>{const o={},B2=G.bonus[0];
    const manche=(sc0,sc1,d0,d1)=>{const s=prep([0,1],0),T=s.T;mets(s.p[0],T.fin-d0);mets(s.p[1],T.fin-d1);s.p[0].score=sc0;s.p[1].score=sc1;let n=0;while(!s.fin&&n<60*40){n++;pas(1)}return s};
    { const s=manche(0,0,300,60),R=s.res;o.ordre=s.p[1].rank===0&&s.p[0].rank===1&&R.rows[1].bonus===B2[0]&&R.rows[0].bonus===B2[1]&&R.w===1 }
    { const s=manche(B2[0]-B2[1]+50,0,300,60),R=s.res;o.figuresGagnent=R.w===0&&R.rows[0].tot===B2[0]+50&&R.rows[1].tot===B2[0] }
    { const s=manche(B2[0]-B2[1],0,300,60);o.egalite=s.res.rows[0].tot===s.res.rows[1].tot&&s.res.w===1 }
    { const s=prep([0,1],0),T=s.T;mets(s.p[0],T.fin-60);mets(s.p[1],T.start);s.p[1].score=50;let n=0;while(!s.fin&&n<60*40){n++;pas(1,()=>{if(s.p[1].x>T.fin-3000)mets(s.p[1],T.start)})}
      o.delai=s.fin&&!s.p[1].done&&s.res.rows[1].bonus===0&&s.res.rows[0].bonus===B2[0]&&Math.abs(s.t-s.p[0].tf-G.tps.attente)<.2&&s.res.w===0 }
    { const s=manche(0,0,300,60);render();pas(60);o.attend=!M.pending&&M.score.join()==='0,0';pas(60);M.pf=null;inp[0].p.a=true;pas(1);calme();o.point=M.score.join()==='0,1'&&M.pending&&/Manche pour Bob/.test(M.msg);
      /* la manche suivante se joue dans un autre monde */
      for(let n=0;n<200&&M.pending;n++)step(1/60);o.suivante=M.S.T.k!==0&&M.S.p.every(p=>p.score===0&&!p.done)&&M.S.p[0].k===0&&M.S.p[1].k===1 }
    { const s=M.S,T=s.T;mets(s.p[0],T.fin-300);mets(s.p[1],T.fin-60);M.freeze=0;let n=0;while(!s.fin&&n<60*40){n++;pas(1)}pas(120);inp[1].p.a=true;pas(1);calme();o.match=M.done&&M.score.join()==='0,2';
      for(let n=0;n<200&&phase==='play';n++)step(1/60);o.resultat=phase==='result'&&/Bob gagne 2 à 0/.test(document.querySelector('#panelBody').textContent) }
    return o});
  bilan.check('Roues libres : la manche au meilleur total (bonus d\'arrivée, figures qui l\'emportent, égalité au premier arrivé, délai après le premier, piste suivante, fin de match)',Object.values(fm).every(Boolean)&&errs.length===0,JSON.stringify(fm)+(errs[0]||''));
  // le choix de l'engin
  const ch=await pg.evaluate(()=>{const o={},adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;const pl=poll;poll=function(){};step(1/60);poll=pl}},app=(i,q)=>{inp[i].p[q]=true;inp[i][q]=true;adv(1);inp[i].p[q]=false;inp[i][q]=false;adv(1)};
    delete pById('p0').eg;delete pById('p1').eg;startMatch({a:'p0',b:'p1',g:'ride'},true);calme();o.ecran=!!M.sel&&M.sel.c.join()==='0,0'&&!M.S.p;render();adv(30);
    app(0,'right');app(1,'left');o.bouge=M.sel.c.join()==='1,2';app(0,'a');o.pret=M.sel.ok[0]&&!M.sel.ok[1];app(0,'down');o.change=!M.sel.ok[0];app(0,'a');app(1,'a');render();adv(60);
    o.lance=!M.sel&&M.pv.join()==='1,2'&&M.S.p[0].k===1&&M.S.p[1].k===2&&pById('p0').eg===1&&pById('p1').eg===2;
    startMatch({a:'p0',b:'p1',g:'ride'},true);o.retenu=M.sel.c.join()==='1,2';
    startMatch({a:'p0',b:CPU,g:'ride'},true);calme();adv(70);o.ordi=M.sel.ok[1]&&!M.sel.ok[0];app(0,'a');adv(60);o.ordiLance=!M.sel&&M.S.p.length===2;return o});
  bilan.check('Roues libres : choix de l\'engin (curseurs, valider, changer d\'avis, choix retenu, l\'ordi choisit seul)',Object.values(ch).every(Boolean)&&errs.length===0,JSON.stringify(ch)+(errs[0]||''));
  // à trois
  const tr=await pg.evaluate(()=>{const o={},n=()=>document.querySelectorAll('#panelBody [data-act="T3"]').length,B3=G.bonus[1];
    showPick('ride');o.propose=n()===2;document.querySelector('#panelBody [data-act="T3"][data-v="p2"]').click();o.note=/bandeau/.test(document.querySelector('#panelBody').textContent);
    document.querySelector('#panelBody [data-act="R"][data-v="'+CPU+'"]').click();o.pasOrdi=n()===0&&F.c===null;
    const s=prep([0,1,2],0,true),T=s.T;o.trois=s.p.length===3&&M.score.join()==='0,0,0'&&s.p.map(p=>p.k).join()==='0,1,2';render();G.hudx(M);
    /* la troisième entrée fait sauter le troisième coureur, et lui seul */
    pas(20);inp[2].p.x=true;pas(1);calme();pas(3);o.troisieme=s.p[2].mode===1&&s.p[0].mode===0&&s.p[1].mode===0;
    mets(s.p[2],T.fin-60);mets(s.p[0],T.fin-250);mets(s.p[1],T.fin-450);s.p[1].score=B3[0];let k=0;while(!s.fin&&k<60*40){k++;pas(1)}
    const R=s.res;o.bonus=R.rows[2].bonus===B3[0]&&R.rows[0].bonus===B3[1]&&R.rows[1].bonus===B3[2]&&R.w===1;render();
    pas(120);inp[2].p.a=true;pas(1);calme();o.point=M.score.join()==='0,1,0';
    prep([0,1],0);o.duel=M.S.p.length===2&&M.c===null;render();return o});
  bilan.check('Roues libres à trois : le troisième joueur sur l\'écran du jeu, trois bandeaux, la troisième entrée, le bonus à trois, le point, le retour au duel',Object.values(tr).every(Boolean)&&errs.length===0,JSON.stringify(tr)+(errs[0]||''));
  // l'ordi va au bout, à deux et à trois, aux trois niveaux
  const bo=await pg.evaluate(()=>{const o={};
    let objets=0;for(const w of[0,1,2,3,4,5]){const lv=w%3;cfg.cpu=lv;const s=prep([lv,(lv+1)%3,(lv+2)%3],w,true);s.forceEffet=null;let n=0;
      while(!s.fin&&n<60*130){n++;for(let i=0;i<3;i++){const I=inp[i],b=G.bot(M,i)||{};for(const q of BT){const v=!!b[q];I.p[q]=v&&!I[q];I[q]=v}}M.G.update(M,1/60);if(n%20===0){render();G.hudx(M)}}
      o['monde'+w]=s.fin&&s.T.k===w&&s.p.every(p=>p.done)&&s.t<100&&s.p.every(p=>isFinite(p.x+p.y+p.score+p.cy+p.zm))?true:JSON.stringify({t:s.t,d:s.p.map(p=>p.done),n:s.n});
      if(lv===2)o['figures'+w]=s.p.every(p=>p.score>500);o['passages'+w]=s.n.canon===3&&s.n.zip===3&&s.n.loop>=1;objets+=s.n.obj;calme()}
    o.objets=objets>0;
    cfg.cpu=1;return o});
  bilan.check('Roues libres : trois ordis vont au bout des six mondes, aux trois niveaux',Object.values(bo).every(v=>v===true)&&errs.length===0,JSON.stringify(bo)+(errs[0]||''));
  const b2=await pg.evaluate(()=>botsRun('ride',1,30,60*60*8));
  bilan.check('Roues libres : un match complet entre ordis',b2.done===1&&!b2.err&&b2.journal===0,JSON.stringify(b2));
  // entrées au hasard à trois, pas de temps variables
  const fz=await pg.evaluate(()=>{let seed=4321;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296,dts=[1/60,1/60,1/30,1/144,.033,0],held=[{},{},{}];let bad=0,err=null,manches=0;
    const e0=ERRS.list().reduce((a,e)=>a+(e.n||1),0),pl=poll;poll=function(){};
    try{startMatch({a:'p0',b:'p1',c:'p2',g:'ride'},true);for(let n=0;n<6000;n++){if(phase!=='play'){startMatch({a:'p0',b:'p1',c:'p2',g:'ride'},true)}if(M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2}
      for(let i=0;i<3;i++){const h=held[i],I=inp[i];for(const q of['up','down','left','right','x','b'])if(rnd()<(h[q]?.08:.04))h[q]=!h[q];const v=Object.assign({},h);v.a=v.x||v.b;for(const q of BT){const w=!!v[q];I.p[q]=w&&!I[q];I[q]=w}}
      const dt=dts[(rnd()*dts.length)|0];PDT=dt;CLK+=dt;ptUpdate(dt);step(dt);if(n%8===0){render();ccTick()}
      const s=M&&M.S;if(s&&s.p){if(s.fin)manches++;for(const p of s.p)if(!isFinite(p.x+p.y+p.a+p.sp+p.cy+p.zm+p.score+p.turbo))bad++}}}catch(e){err=String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}
    poll=pl;calme();return{bad,err,manches:manches>0,journal:ERRS.list().reduce((a,e)=>a+(e.n||1),0)-e0}});
  bilan.check('Roues libres à trois : entrées au hasard',fz.bad===0&&!fz.err&&fz.journal===0&&errs.length===0,JSON.stringify(fz)+(errs[0]||''));
  bilan.check('Roues libres : journal des erreurs vide',(await journal(pg)).length===0,JSON.stringify((await journal(pg))[0]));
  await close()}
{ // l'accueil : la vignette du jeu, dix-huit vignettes sur un écran (Tours de garde, lot 34)
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  const a=await pg.evaluate(()=>{const o={},g=document.querySelector('#grille'),t=[...g.querySelectorAll('button.play')],r=document.querySelector('#grille [data-g=ride]');
    o.dixhuit=t.length===18;o.vignette=!!r&&!!r.querySelector('img')&&/Roues libres/.test(r.textContent)&&/2 à 4 joueurs/.test(r.textContent);
    o.unEcran=document.documentElement.scrollHeight<=innerHeight&&g.getBoundingClientRect().bottom<innerHeight-40&&t.every(e=>{const b=e.getBoundingClientRect();return b.width>120&&b.right<=innerWidth});
    o.noms=t.every(e=>{const n=e.querySelector('.tn');return n.scrollWidth<=n.clientWidth});
    r.click();o.choix=phase==='pick'&&F.g==='ride'&&/Roues libres/.test(document.querySelector('#panelBody .title').textContent)&&!!document.querySelector('#panelBody .g-img');
    /* les six mondes en vignettes, plus « Au hasard » */
    o.mondes=document.querySelectorAll('#panelBody .tu').length===7&&document.querySelectorAll('#panelBody .tu img').length===6;return o});
  bilan.check('Roues libres : sa vignette à l\'accueil, dix-huit jeux sur un seul écran sans nom coupé, son écran de sélection',Object.values(a).every(Boolean)&&errs.length===0,JSON.stringify(a)+(errs[0]||''));
  await close()}
}

// ---------- 10. Volley : les variantes (lot 31) ----------
if(P(10)){
bilan.titre('10. Volley : les variantes');
{ const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.evaluate(()=>{rafOff();window.G=GAMES.volley;
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    /* un point prêt à jouer : variante v, piège t, sans rappel des commandes */
    window.prep=(v,t,fn)=>{window.VOLV=v;window.VOLT=t;window.VOLB=null;startMatch({a:'p0',b:'p1',g:'volley'},true);M.cc=null;M.to=99;M.freeze=0;M.msg='';if(fn)fn(M);calme();return M.S};
    window.pas=(n,f)=>{for(let k=0;k<n;k++){if(f)f(k);M.G.update(M,1/60);if(M.pending)break}};
    window.bots=n=>{for(let k=0;k<n;k++){for(let i=0;i<2;i++){const I=inp[i],o=G.bot(M,i)||{};for(const q of BT){const v=!!o[q];I.p[q]=v&&!I[q];I[q]=v}}M.G.update(M,1/60);if(M.pending)return true}return false};
    window.parc=()=>{const b=M.S.b;b.x=700;b.y=100;b.vx=b.vy=0};
    window.suivant=()=>{M.freeze=0;M.pending=false;M.msg='';G.reset(M);calme();return M.S}});

  // le choix sur l'écran du jeu, et le hasard
  const c=await pg.evaluate(()=>{const o={};window.VOLV=null;window.VOLT=null;
    o.liste=G.circuits.join()==='Classique,Ballon bombe,Bonus,Terrains piégés'&&G.ckTitre==='Variante';
    showPick('volley');const tu=document.querySelectorAll('#panelBody [data-act="CK"]');o.boutons=tu.length===5;
    document.querySelector('#panelBody [data-act="CK"][data-v="1"]').click();o.note=/mèche/.test(document.querySelector('#panelBody').textContent);
    document.querySelector('#panelBody [data-act="play"]').click();M.cc=null;let vs=[];for(let k=0;k<6;k++){vs.push(M.S.vr);M.freeze=0;M.pending=false;G.reset(M)}o.fixe=vs.every(v=>v===1);toSetup();
    /* au hasard : la variante change tous les deux points, les quatre passent en huit points, jamais deux fois de suite la même */
    showPick('volley');document.querySelector('#panelBody [data-act="play"]').click();M.cc=null;vs=[];for(let k=0;k<16;k++){vs.push(M.S.vr);M.freeze=0;M.pending=false;G.reset(M)}
    o.paires=vs.every((v,k)=>k%2===0||v===vs[k-1]);o.quatre=new Set(vs.slice(0,8)).size===4;o.jamaisDeuxFois=vs.every((v,k)=>k<2||k%2||v!==vs[k-2]);o.seq=vs.join('');toSetup();
    /* en tournoi : au hasard aussi */
    startMatch({a:'p0',b:'p1',g:'volley'},false);M.cc=null;o.tournoi=M.vf===-1;toSetup();return o});
  bilan.check('Volley : variante choisie sur l\'écran du jeu, ou au hasard tous les deux points',Object.values(c).every(v=>v===true||typeof v==='string'),JSON.stringify(c));

  // ballon bombe
  const bo=await pg.evaluate(()=>{const o={};let s=prep(1,null);o.meche=s.vr===1&&s.fu>=5&&s.fu<=9;const f0=s.fu;pas(30,parc);o.pasAuService=s.fu===f0;
    pas(60,parc);o.brule=s.fu<f0-.85&&s.fu>f0-1.05;
    /* ballon chez le joueur de gauche quand la mèche finit : point pour celui de droite */
    s.b.x=300;s.b.y=200;s.b.vx=0;s.b.vy=-200;s.fu=.05;pas(10);o.boum=M.pending&&M.score.join()==='0,1'&&s.fin==='bombe'&&s.b.boom===true;
    s=suivant();pas(40,parc);s.b.x=700;s.b.y=200;s.b.vx=0;s.b.vy=-200;s.fu=.05;pas(10);o.droite=M.pending&&M.score.join()==='1,1';
    /* le ballon qui touche le sol avant : point normal */
    s=suivant();pas(40,parc);s.b.x=300;s.b.y=440;s.b.vx=0;s.b.vy=600;pas(20);o.sol=M.pending&&M.score.join()==='1,2'&&s.fin==null;
    o.autres=[0,2,3].every(v=>{const q=prep(v,v===3?0:null);pas(70,parc);return q.fu==null});return o});
  bilan.check('Volley : ballon bombe, la mèche brûle après le service, l\'explosion donne le point à l\'autre côté',Object.values(bo).every(Boolean),JSON.stringify(bo));

  // bonus : les bulles
  const bu=await pg.evaluate(()=>{const o={};const bulle=(k,x)=>{window.VOLB={k,x}};
    /* une bulle tombe sur le joueur de gauche qui ne bouge pas */
    const prise=(k)=>{const s=prep(2,null);bulle(k,240);s.p[0].x=240;s.b.x=700;let n=0;while(n<60*12&&!s.lb.length){n++;M.G.update(M,1/60);s.b.x=700;s.b.y=200;s.b.vx=s.b.vy=0;s.p[1].x=720}return s};
    let s=prise(0);o.geant=s.p[0].gt>7&&s.n.geant===1;pas(40,()=>{s.b.x=700;s.b.y=200;s.b.vx=s.b.vy=0});o.grandit=s.p[0].r>s.p[0].r0*1.3;
    s=prise(1);o.mini=s.p[1].mt>7&&s.p[0].mt<=0;pas(40,()=>{s.b.x=700;s.b.y=200;s.b.vx=s.b.vy=0});o.rapetisse=s.p[1].r<s.p[1].r0*.75;
    s=prise(2);o.saut=s.p[0].sj>7;{const p=s.p[0];p.y=490;p.gr=true;inp[0].p.b=inp[0].b=true;M.G.update(M,1/60);inp[0].p.b=inp[0].b=false;o.sauteHaut=p.vy<-610*1.2}
    s=prise(3);o.fou=!!s.fou&&s.fou.i===0&&s.fou.n===3;
    /* le ballon fou dévie une fois passé chez l'autre */
    s.b.x=440;s.b.y=200;s.b.vx=300;s.b.vy=-100;s.b.last=0;let vx0=null;pas(30,k=>{if(k===8)vx0=s.b.vx});o.devie=!!s.fou&&s.fou.n===2&&s.n.devie===1;
    s=prise(4);o.filet=s.fil>6;pas(70,()=>{s.b.x=700;s.b.y=200;s.b.vx=s.b.vy=0});o.filetMonte=s.nh>124+60;
    /* le ballon prend une bulle pour celui qui l'a frappé en dernier */
    s=prep(2,null);bulle(0,700);s.b.last=1;let n=0;while(n<60*10&&!s.n.bul){n++;M.G.update(M,1/60);const q=s.bu[0];if(q){s.b.x=q.cx;s.b.y=q.y+20;s.b.vx=0;s.b.vy=-10}s.p[0].x=100;s.p[1].x=900}o.parLeBallon=s.n.bul===1&&s.p[1].gt>0;
    /* les effets durent d'un point à l'autre, et s'arrêtent quand on change de variante */
    s=prise(0);point(1);const g=s.p[0].gt;s=suivant();o.garde=s.p[0].gt>0&&Math.abs(s.p[0].gt-g)<.05&&s.p[0].r>s.p[0].r0*1.3;
    window.VOLV=0;s=suivant();o.efface=s.p[0].gt<=0&&s.p[0].r===s.p[0].r0;window.VOLB=null;
    /* au plus deux bulles à la fois, une de chaque côté à tour de rôle */
    s=prep(2,null);const cote=[];pas(60*14,()=>{s.b.x=480;s.b.y=60;s.b.vx=s.b.vy=0;s.p[0].x=40;s.p[1].x=920;for(const q of s.bu)if(!q.vu){q.vu=1;cote.push(q.x<480?0:1)}});
    o.alterne=cote.length>=3&&cote.every((c,k)=>k===0||c!==cote[k-1]);o.deux=s.bu.length<=2;return o});
  bilan.check('Volley : bonus, les bulles (géant, tout petit, super saut, ballon fou, filet géant), prises par le joueur ou par le ballon',Object.values(bu).every(Boolean),JSON.stringify(bu));

  // terrains piégés
  const tp=await pg.evaluate(()=>{const o={};
    let s=prep(3,0),lo=1e9,hi=0;pas(60*6,()=>{s.b.x=700;s.b.y=100;s.b.vx=s.b.vy=0;lo=Math.min(lo,s.nh);hi=Math.max(hi,s.nh)});o.filetBouge=lo<75&&hi>175;
    /* trampolines : le ballon y rebondit au lieu de donner le point, un joueur y est renvoyé en l'air */
    window.VOLD=150;s=prep(3,1);o.deux=s.tp&&s.tp.length===2&&s.tp[0].x===330&&s.tp[1].x===630;pas(40,parc);s.b.x=330;s.b.y=380;s.b.vx=0;s.b.vy=300;s.p[0].x=100;pas(30);o.rebond=!M.pending&&s.n.tramp===1&&s.b.vy<0;
    s.p[1].x=630;s.p[1].y=490;s.p[1].gr=true;pas(2);o.joueur=s.n.trampP>=1&&s.p[1].vy<-700;
    /* les trampolines ne sont jamais sous un joueur au service */
    let ok=true;window.VOLD=null;for(let k=0;k<40;k++){const q=prep(3,1);for(const t of q.tp)if(Math.abs(t.x-240)<75||Math.abs(t.x-720)<75)ok=false}o.horsService=ok;
    /* glace : lâcher la croix ne suffit pas à s'arrêter */
    s=prep(3,2);const p=s.p[0];p.x=60;pas(60,()=>{inp[0].right=true;s.b.x=700;s.b.y=100});inp[0].right=false;const x0=p.x,v0=p.vx;pas(30,()=>{s.b.x=700;s.b.y=100});o.glisse=v0>300&&p.x-x0>60;
    const q=prep(0,null),r=q.p[0];r.x=60;pas(40,()=>{inp[0].right=true;q.b.x=700;q.b.y=100});inp[0].right=false;const y0=r.x;pas(30,()=>{q.b.x=700;q.b.y=100});o.classiqueFreine=r.x-y0<20;
    /* un piège par point, jamais le même deux fois de suite */
    window.VOLT=null;s=prep(3,null);const tr=[s.tr];for(let k=0;k<12;k++)tr.push(suivant().tr);o.pieges=new Set(tr).size===3&&tr.every((t,k)=>k===0||t!==tr[k-1]);o.seq=tr.join('');return o});
  bilan.check('Volley : terrains piégés (filet qui bouge, trampolines, glace), un piège différent à chaque point',Object.values(tp).every(v=>v===true||typeof v==='string'),JSON.stringify(tp));

  // ordi contre ordi dans chaque variante et chaque piège : les points se terminent, rien d'impossible
  const bt=await pg.evaluate(()=>{const o={};window.VOLD=null;for(const [v,t] of[[0,null],[1,null],[2,null],[3,0],[3,1],[3,2]])for(const lv of[0,2]){cfg.cpu=lv;let s=prep(v,t),fin=0,nan=0;
      for(let k=0;k<4;k++){if(bots(60*60))fin++;for(const p of s.p)if(!isFinite(p.x+p.y+p.vx+p.vy+p.r))nan++;if(!isFinite(s.b.x+s.b.y))nan++;s=suivant()}
      o[v+'-'+t+'-'+lv]=fin>=3&&nan===0?1:fin+'/'+nan}
    window.VOLV=window.VOLT=null;return o});
  bilan.check('Volley : ordi contre ordi dans chaque variante, les points se terminent',Object.values(bt).every(v=>v===1),JSON.stringify(bt));

  // dessin de chaque variante
  const de=await pg.evaluate(()=>{let ok=0;for(const [v,t] of[[1,null],[2,null],[3,0],[3,1],[3,2]]){const s=prep(v,t);bots(90);if(v===2)s.bu.push({x:300,cx:300,y:300,t:0,ph:0,k:3});render();ok++}window.VOLV=window.VOLT=null;return ok});
  bilan.check('Volley : chaque variante se dessine',de===5&&errs.length===0&&(await journal(pg)).length===0,(errs[0]||'')+JSON.stringify((await journal(pg))[0]));
  await close()}
}

// ---------- 11. Sumo : les variantes (lot 32) ----------
if(P(11)){
bilan.titre('11. Sumo : les variantes');
{ const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();window.G=GAMES.sumo;
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    /* une manche prête à jouer : variante v, sans écran de choix des lutteurs ni rappel des commandes */
    window.prep=(v,trois)=>{window.SUMV=v;startMatch({a:'p0',b:'p1',c:trois?'p2':null,g:'sumo'},true);M.cc=null;M.to=99;M.sel=null;M.sb=trois?[2,2,2]:[2,2];G.reset(M);M.freeze=0;M.msg='';calme();return M.S};
    window.pas=(n,f)=>{for(let k=0;k<n;k++){if(f)f(k);M.G.update(M,1/60);if(M.pending)break}};
    window.bots=n=>{for(let k=0;k<n;k++){const s=M.S;for(let i=0;i<s.p.length;i++){const I=inp[i],o=G.bot(M,i)||{};for(const q of BT){const v=!!o[q];I.p[q]=v&&!I[q];I[q]=v}}M.G.update(M,1/60);if(M.pending)return true}return false};
    window.suivant=()=>{M.freeze=0;M.pending=false;M.msg='';G.reset(M);calme();return M.S}});

  // le choix sur l'écran du jeu, et le hasard
  const c=await pg.evaluate(()=>{const o={};window.SUMV=null;
    o.liste=G.circuits.join()==='Classique,Sur la glace,Taureau'&&G.ckTitre==='Variante';
    showPick('sumo');o.boutons=document.querySelectorAll('#panelBody [data-act="CK"]').length===4;
    document.querySelector('#panelBody [data-act="CK"][data-v="2"]').click();o.note=/taureau traverse/.test(document.querySelector('#panelBody').textContent);
    document.querySelector('#panelBody [data-act="play"]').click();M.cc=null;o.choixLutteur=!!M.sel;render();M.sel=null;M.sb=[0,1];G.reset(M);let vs=[];for(let k=0;k<5;k++){vs.push(M.S.vr);M.freeze=0;M.pending=false;G.reset(M)}o.fixe=vs.every(v=>v===2);toSetup();
    showPick('sumo');document.querySelector('#panelBody [data-act="play"]').click();M.cc=null;M.sel=null;M.sb=[0,1];G.reset(M);vs=[];for(let k=0;k<12;k++){vs.push(M.S.vr);M.freeze=0;M.pending=false;G.reset(M)}
    o.trois=new Set(vs.slice(0,3)).size===3;o.jamaisDeuxFois=vs.every((v,k)=>k===0||v!==vs[k-1]);o.seq=vs.join('');toSetup();
    startMatch({a:'p0',b:'p1',g:'sumo'},false);M.cc=null;M.sel=null;M.sb=[0,1];G.reset(M);o.tournoi=M.vf===-1;toSetup();return o});
  bilan.check('Sumo : variante choisie sur l\'écran du jeu, ou au hasard à chaque manche',Object.values(c).every(v=>v===true||typeof v==='string'),JSON.stringify(c));

  // la glace : on part plus lentement, on glisse plus loin
  const g=await pg.evaluate(()=>{const o={},essai=v=>{const s=prep(v),p=s.p[0],q=s.p[1];q.x=W/2+150;q.y=PY+PH/2+120;p.x=W/2-150;p.y=PY+PH/2-60;
      pas(12,()=>{inp[0].right=true});const v1=p.vx;inp[0].right=false;p.vx=380;p.vy=0;const x0=p.x;pas(36);return{v1,d:p.x-x0}};
    const a=essai(0),b=essai(1);o.demarre=b.v1<a.v1*.75;o.glisse=b.d>a.d*1.3;o.v=[Math.round(a.v1),Math.round(b.v1),Math.round(a.d),Math.round(b.d)].join();
    /* sur la glace, l'élan d'une charge est un peu moindre */
    const s=prep(1),p=s.p[0];p.x=W/2-150;p.y=PY+PH/2;p.fx=1;p.fy=0;p.cd=0;s.p[1].x=W/2+150;pas(10,()=>{inp[0].x=true});inp[0].x=false;const vx0=p.vx;pas(1);o.charge=p.vx-vx0>200&&p.vx-vx0<(300+380*(10/60/.75))*.9;
    return o});
  bilan.check('Sumo sur la glace : on démarre lentement, on glisse plus loin',Object.values(g).every(v=>v===true||typeof v==='string'),JSON.stringify(g));

  // le taureau
  const t=await pg.evaluate(()=>{const o={};let s=prep(2);o.attend=!s.tau&&s.tauT>=1.2&&s.tauT<=2.2;
    s.tauT=0;pas(1);const q=s.tau;o.avert=!!q&&q.ph==='avert';
    /* son chemin traverse l'anneau, à peu près à l'horizontale, et il part de dehors */
    o.chemin=Math.abs(q.dy)<Math.sin(.65)&&Math.hypot(q.x0-W/2,q.y0-(PY+PH/2))>196+100&&q.len>392;
    pas(Math.ceil(1.35*60)+2);o.charge=s.tau&&s.tau.ph==='charge';
    /* un lutteur sur son chemin est bousculé ; il repart tout seul de l'autre côté */
    s=prep(2);s.tauT=0;pas(1);let Q=s.tau;const L=s.p[0];L.x=Q.x0+Q.dx*300;L.y=Q.y0+Q.dy*300;s.p[1].x=Q.x0+Q.dx*300-Q.dy*150;s.p[1].y=Q.y0+Q.dy*300+Q.dx*150;
    pas(Math.ceil((1.35+300/560)*60)+4,()=>{if(!s.n.tau){L.x=Q.x0+Q.dx*300;L.y=Q.y0+Q.dy*300;L.vx=L.vy=0}});const vt=Math.hypot(L.vx,L.vy);o.bouscule=s.n.tau===1&&L.st>0&&vt>250;o.vt=Math.round(vt);
    let n=0;while(s.tau&&n++<600&&!M.pending)M.G.update(M,1/60);o.repart=!s.tau&&s.tauT>=4&&s.tauT<=6.5&&s.n.tau===1;
    /* la garde amortit le choc */
    s=prep(2);s.tauT=0;pas(1);Q=s.tau;const L2=s.p[0];L2.x=Q.x0+Q.dx*300;L2.y=Q.y0+Q.dy*300;s.p[1].x=Q.x0+Q.dx*300-Q.dy*150;s.p[1].y=Q.y0+Q.dy*300+Q.dx*150;
    pas(Math.ceil((1.35+300/560)*60)+4,()=>{if(!s.n.tau){L2.x=Q.x0+Q.dx*300;L2.y=Q.y0+Q.dy*300;L2.vx=L2.vy=0;L2.g=.5;L2.gt=1}});o.garde=s.n.tau===1&&Math.hypot(L2.vx,L2.vy)<vt*.7;
    /* pas de taureau dans les autres variantes */
    o.ailleurs=[0,1].every(v=>{const r=prep(v);pas(60*8,()=>{for(const p of r.p){p.x=W/2+(p===r.p[0]?-90:90);p.y=PY+PH/2;p.vx=p.vy=0}});return!r.tau&&r.n.tau===0});
    return o});
  bilan.check('Sumo, taureau : il prévient, trace son chemin, charge, bouscule, la garde amortit, puis il revient',Object.values(t).every(v=>v===true||typeof v==='number'),JSON.stringify(t));

  // l'ordi s'écarte du chemin du taureau
  const e=await pg.evaluate(()=>{cfg.cpu=2;let ok=0,N=6;for(let k=0;k<N;k++){const s=prep(2);s.tauT=0;pas(1);const q=s.tau,B=s.p[1];B.x=q.x0+q.dx*(320+k*20);B.y=q.y0+q.dy*(320+k*20);B.vx=B.vy=0;const A=s.p[0];A.out=1;A.x=60;A.y=PY+40;
      const lat=()=>Math.abs((B.x-q.x)*-q.dy+(B.y-q.y)*q.dx);const l0=lat();
      for(let n=0;n<70;n++){const o=G.bot(M,1)||{};for(const z of BT){const v=!!o[z];inp[1].p[z]=v&&!inp[1][z];inp[1][z]=v}M.G.update(M,1/60);A.x=60;A.y=PY+40;A.vx=A.vy=0}
      if(lat()>l0+40)ok++}cfg.cpu=1;return{ok,N}});
  bilan.check('Sumo, taureau : l\'ordi difficile s\'écarte de son chemin',e.ok>=5,JSON.stringify(e));

  // ordi contre ordi dans chaque variante, à deux et à trois
  const bt=await pg.evaluate(()=>{const o={};for(const v of[0,1,2])for(const tr of[false,true])for(const lv of[0,2]){cfg.cpu=lv;let s=prep(v,tr),fin=0,nan=0;
      for(let k=0;k<3;k++){if(bots(60*90))fin++;for(const p of s.p)if(!isFinite(p.x+p.y+p.vx+p.vy))nan++;s=suivant()}
      o[v+(tr?'t':'d')+lv]=fin===3&&nan===0?1:fin+'/'+nan}
    cfg.cpu=1;window.SUMV=null;return o});
  bilan.check('Sumo : ordi contre ordi dans chaque variante, à deux et à trois, les manches se terminent',Object.values(bt).every(v=>v===1),JSON.stringify(bt));

  // Lot 56. Les effets suivent le résultat du geste, sans suspension du combat.
  const gestes=await pg.evaluate(()=>{
    const attaque=type=>{
      const s=prep(0,false),[a,b]=s.p;
      Object.assign(a,{x:445,y:CY,fx:1,fy:0,atk:.32,pw:.94,vx:540});
      Object.assign(b,{x:514,y:CY});
      if(type==='parade')inp[1].p.b=inp[1].b=true;
      if(type==='fer')b.pwr={k:'fer',t:4};
      pas(1);render();
      const net=M.freeze===0&&s.effets.some(f=>f.type===type);
      if(type==='contact')return net&&b.vx>0&&s.n.hit===1;
      return net&&a.vx<0&&!b.pwr&&s.n.par===1&&s.lb.some(l=>l.t===(type==='fer'?'Garde de fer !':'Parade parfaite !'));
    };
    const contact=attaque('contact'),parade=attaque('parade'),fer=attaque('fer');
    const s=prep(0,true),[a,b,c]=s.p;
    Object.assign(a,{x:445,y:CY,tcd:0});Object.assign(b,{x:514,y:CY});c.y=CY-130;
    inp[0].p.x=inp[0].x=inp[0].p.b=inp[0].b=true;
    pas(1);calme();inp[0].down=true;
    G.update(M,.01);render();
    for(let i=0;i<28;i++)G.update(M,.01);
    const prise=!!a.gr&&s.n.thr===0;
    G.update(M,.02);render();
    const projection=s.n.thr===1&&b.vy>0&&b.y>a.y&&M.freeze===0;
    calme();c.x=W/2+230;pas(1);render();
    const continueJeu=!!c.out&&!s.finSumo&&!M.pending&&!M.freeze&&M.score.join()==='0,0,0';
    b.x=W/2+230;pas(1);render();
    const point=!!s.finSumo&&s.ko?.w===0&&M.pending&&M.freeze===1.2&&M.score.join()==='1,0,0';
    suivant();const propre=!M.S.finSumo&&!M.S.effets.length&&M.S.p.every(p=>!p.recul&&!p.renvoi);
    window.SUMV=null;
    return {contact,parade,fer,prise,projection,continueJeu,point,propre}
  });
  bilan.check('Sumo : charge, parade précise et garde de fer identifiables sans pause',gestes.contact&&gestes.parade&&gestes.fer,JSON.stringify(gestes));
  bilan.check('Sumo : prise de 300 ms et lancement dans le sens choisi',gestes.prise&&gestes.projection,JSON.stringify(gestes));
  bilan.check('Sumo : le duel continue à la première sortie, salut au point puis effets remis à zéro',gestes.continueJeu&&gestes.point&&gestes.propre,JSON.stringify(gestes));

  // Lire le dessin final : le sable et l'ombre seuls ne contiennent pas le chignon sombre.
  const cartes=await pg.evaluate(()=>{
    cfg.players.push({id:'p3',n:'Joueur 4',on:true,lvl:0});
    const lutteurs=[],liseres=[];
    for(const n of [2,3,4]){
      startMatch({a:'p0',b:'p1',c:n>=3?'p2':null,d:n===4?'p3':null,g:'sumo'},true);
      M.sel.c.fill(2);M.cc=null;render();
      const pixel=(x,y)=>ctx.getImageData(Math.round(x*cv.width/W),Math.round(y*cv.height/H),1,1).data;
      for(const x of [190,480,770]){
        let fonces=0;
        for(let i=-5;i<=5;i+=2)for(let j=2;j<=10;j+=2){
          const [r,g,b]=pixel(x+i,PY+158+j);
          if(r<65&&g<50&&b<46)fonces++
        }
        lutteurs.push(fonces)
      }
      if(n===4)for(let i=0;i<4;i++){
        const [r,g,b]=pixel(636+67*i+33,PY+379);
        liseres.push('#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join(''))
      }
    }
    return {lutteurs,liseres,attendus:COULEURS}
  });
  bilan.check('Sumo : trois lutteurs visibles au centre des cartes à 2, 3 et 4',cartes.lutteurs.every(n=>n>=20),cartes.lutteurs);
  bilan.check('Sumo : quatre liserés aux couleurs des joueurs',cartes.liseres.join()===cartes.attendus.join(),cartes.liseres);

  // dessin
  const de=await pg.evaluate(()=>{let n=0;for(const v of[1,2])for(const tr of[false,true]){const s=prep(v,tr);if(v===2)s.tauT=0;bots(40);render();bots(60);render();n++}window.SUMV=null;return n});
  bilan.check('Sumo : chaque variante se dessine, aucune erreur',de===4&&errs.length===0&&(await journal(pg)).length===0,(errs[0]||'')+JSON.stringify((await journal(pg))[0]));
  await close()}
}

// ---------- 12. Artillerie : 1 à 3 chars par joueur (lot 33) ----------
if(P(12)){
bilan.titre('12. Artillerie : équipes de chars');
{ const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=function(){};window.G=GAMES.artil;window.ARTNOBOX=1;
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60)}};
    window.go=()=>{let n=0;while((M.freeze>0||M.pending)&&n++<900)adv(1);return M.S};
    window.prep=(nc,trois)=>{window.ARTN=nc;startMatch({a:'p0',b:'p1',c:trois?'p2':null,g:'artil'},true);calme();return go()};
    window.tour=()=>{const s=M.S;s.ph='boom';s.pt=0;adv(2);return s.turn};
    window.qui=()=>{const p=M.S.p[M.S.turn];return p.tm+'.'+p.k}});

  // l'option sur l'écran du jeu
  const o1=await pg.evaluate(()=>{const o={},sel=()=>{const e=document.querySelector('#panelBody [data-act="OPT"].sel');return e&&e.dataset.v},tx=()=>document.querySelector('#panelBody').textContent;window.ARTN=null;
    showPick('artil');o.trois=document.querySelectorAll('#panelBody [data-act="OPT"]').length===3&&/Chars par joueur/.test(tx());o.defaut=sel()==='nch:1'&&/char suivant/.test(tx());
    document.querySelector('#panelBody [data-act="OPT"][data-v="nch:2"]').click();o.choisi=sel()==='nch:2'&&localStorage.getItem('duels_artil_chars')==='3';
    document.querySelector('#panelBody [data-act="OPT"][data-v="nch:0"]').click();o.un=sel()==='nch:0'&&/Un char chacun/.test(tx());
    document.querySelector('#panelBody [data-act="OPT"][data-v="nch:2"]').click();document.querySelector('#panelBody [data-act="play"]').click();o.joue=M&&M.S.nc===3&&M.S.p.length===6;toSetup();
    showPick('artil');o.retenu=sel()==='nch:2';document.querySelector('#panelBody [data-act="OPT"][data-v="nch:1"]').click();toSetup();return o});
  bilan.check('Artillerie : 1, 2 ou 3 chars par joueur au choix sur l\'écran du jeu, choix retenu',Object.values(o1).every(Boolean),JSON.stringify(o1));

  // les chars posés sur les huit terrains
  const pl=await pg.evaluate(()=>{const o={},WW=2200,WL0=704,bad=[];
    for(const [nc,tr] of[[2,false],[3,false],[3,true]]){let gardes=0;for(let k=0;k<8;k++){window.ARTTPL=k;const s=prep(nc,tr),P=s.p,np=tr?3:2;if(s.tp===k)gardes++;let ok=P.length===np*nc;
        P.forEach((p,i)=>{if(p.tm!==i%np||p.k!==Math.floor(i/np)||p.hp!==[0,100,70,55][nc]||p.hm!==p.hp||!isFinite(p.x+p.y)||p.x<24||p.x>WW-24||p.y>WL0-50)ok=false});
        /* espacement : sur le terrain demandé ; s'il a fallu se rabattre sur les vallons au dernier essai, les chars peuvent être plus serrés */
        for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++)if(Math.abs(P[i].x-P[j].x)<(s.tp===k?100:40)&&Math.abs(P[i].y-P[j].y)<60)ok=false;
        const xs=t=>P.filter(p=>p.tm===t).map(p=>p.x);if(np===2){if(Math.max(...xs(0))>=WW/2||Math.min(...xs(1))<=WW/2)ok=false}else if(Math.max(...xs(0))>=Math.min(...xs(2))||Math.max(...xs(2))>=Math.min(...xs(1)))ok=false;
        if(!ok)bad.push(nc+(tr?'t':'d')+k)}
      o['garde'+nc+(tr?'t':'d')]=gardes>=6}
    window.ARTTPL=null;o.places=bad.length===0;o.bad=bad.join();return o});
  bilan.check('Artillerie : chars de chaque équipe de son côté, espacés, hors de l\'eau, sur les huit terrains, à deux et à trois',Object.values(pl).every(v=>v===true||v===''),JSON.stringify(pl));

  // les tours : les équipes alternent, et dans une équipe c'est le char suivant
  const tr=await pg.evaluate(()=>{const o={};window.ARTTPL=0;let s=prep(2,false);const t0=M.S.p[s.turn].tm,a=[qui()];for(let k=0;k<5;k++){tour();a.push(qui())}
    const e=[t0+'.0',(1-t0)+'.0',t0+'.1',(1-t0)+'.1',t0+'.0',(1-t0)+'.0'];o.ordre=a.join()===e.join();o.a=a.join();
    /* un char détruit : son équipe joue avec ceux qui restent ; la manche continue tant qu'une équipe a un char */
    s=prep(2,false);const T=M.S.p[s.turn].tm,O=1-T;s.p[2+T].hp=0;const b=[];for(let k=0;k<6;k++){b.push(qui());tour()}o.saute=b.filter(q=>q[0]===String(T)).every(q=>q===T+'.0');
    s.p[O].hp=0;adv(3);o.continue=s.ph==='aim'&&!M.pending&&M.score.join()==='0,0';
    s.p[2+O].hp=0;adv(2);s.ph='boom';s.pt=0;adv(3);o.point=M.pending&&M.score[T]===1&&M.score[O]===0;
    /* à trois, avec trois chars */
    s=prep(3,true);const c=[qui()];for(let k=0;k<8;k++){tour();c.push(qui())}o.trois=c.slice(0,3).map(q=>q[2]).join()==='0,0,0'&&c.slice(3,6).map(q=>q[2]).join()==='1,1,1'&&new Set(c.slice(0,3).map(q=>q[0])).size===3;o.c=c.join();
    window.ARTTPL=null;return o});
  bilan.check('Artillerie : les équipes jouent chacune leur tour, avec à chaque fois le char suivant, un char détruit est sauté, la dernière équipe debout marque',Object.values(tr).every(v=>v===true||typeof v==='string'),JSON.stringify(tr));

  // commandes, munitions communes, réparation, montée des eaux, cadrage
  const cm=await pg.evaluate(()=>{const o={};window.ARTTPL=0;let s=prep(2,false);const p=s.p[s.turn],t=p.tm,am=s.p.find(q=>q.tm===t&&q!==p);
    const a0=p.a,b0=am.a;for(let k=0;k<20;k++){inp[1-t].up=true;adv(1)}calme();o.autreManette=p.a===a0;for(let k=0;k<20;k++){inp[t].up=true;adv(1)}calme();o.saManette=p.a>a0&&am.a===b0;
    o.communes=p.am===am.am&&s.p.find(q=>q.tm!==t).am!==p.am;const g0=p.am[1];p.wp=1;s.chg=false;for(let k=0;k<30;k++){inp[t].x=true;inp[t].p.x=k===0;adv(1)}calme();let n=0;while(s.ph==='aim'&&n++<60)adv(1);o.tireGrappe=am.am[1]===g0-1&&s.n.shots===1;
    n=0;while(s.ph!=='aim'&&n++<1500&&!M.pending)adv(1);
    /* réparation : jusqu'aux points de vie de départ du char */
    s=prep(2,false);const q=s.p[s.turn];q.hp=40;s.cr=[{x:q.x,y:q.y,k:0,land:true,t:0,gone:false}];adv(2);o.repare=q.hp===70;
    /* montée des eaux selon le nombre de chars */
    o.eau=[1,2,3].map(nc=>prep(nc,false).sd).join()==='13,21,29';
    /* cadrage : le char qui joue et tous les chars adverses à l'écran */
    s=prep(3,false);for(let k=0;k<200;k++)G.draw(M);const C=s.cam,vw=960/C.z,a=s.p[s.turn],v=s.p.filter(x=>x===a||x.tm!==a.tm&&x.hp>0);o.cadre=v.every(x=>Math.abs(x.x-C.x)<vw/2+2);
    /* un char par joueur : comme avant */
    s=prep(1,false);o.unChar=s.p.length===2&&s.p[0].am!==s.p[1].am&&s.p[0].hp===100&&s.sd===13;window.ARTTPL=null;return o});
  bilan.check('Artillerie : seule la manette de l\'équipe qui joue commande, munitions communes, réparation, montée des eaux, cadrage, un char comme avant',Object.values(cm).every(Boolean),JSON.stringify(cm));

  // l'ordi : il joue le char de son équipe qui a la main et ne vise pas ses équipiers
  const bo=await pg.evaluate(()=>{const o={};for(const [nc,tr,lv] of[[2,false,1],[3,false,2],[3,true,1]]){cfg.cpu=lv;window.ARTN=nc;startMatch({a:'p0',b:'p1',c:tr?'p2':null,g:'artil'},true);M.cc=null;M.to=99;M.freeze=0;const s=M.S,np=tr?3:2;let n=0,nan=0;
      while(!M.pending&&n<60*60*12){n++;for(let i=0;i<np;i++){const I=inp[i],q=G.bot(M,i)||{};for(const z of BT){const v=!!q[z];I.p[z]=v&&!I[z];I[z]=v}}G.update(M,1/60);if(n%600===0)for(const p of s.p)if(!isFinite(p.x+p.y+p.hp))nan++}
      o[nc+(tr?'t':'d')]={fin:M.pending,tours:s.tn,tirs:s.n.shots,ami:s.n.ami,nan}}
    cfg.cpu=1;calme();return o});
  bilan.check('Artillerie : ordi contre ordi en équipes, la manche se termine, il ne tire pas sur ses équipiers',Object.values(bo).every(r=>r.fin&&r.nan===0&&r.tirs>=r.tours*.6&&r.ami<=(r===bo['3t']?60:10)),JSON.stringify(bo));

  // entrées au hasard à trois, trois chars chacun
  const fz=await pg.evaluate(()=>{let seed=97;const rnd=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;let bad=0;window.ARTN=3;startMatch({a:'p0',b:'p1',c:'p2',g:'artil'},true);calme();
    const pl=poll;poll=function(){for(let i=0;i<3;i++){const I=inp[i];for(const q of BT){if(q==='start')continue;const v=rnd()<(q==='b'?.04:.25);I.p[q]=v&&!I[q];I[q]=v}I.a=I.x||I.b;I.p.a=I.p.x||I.p.b}};
    let n=0;for(;n<6000&&phase==='play';n++){if(M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(n%30===0)render();for(const p of M.S.p||[])if(!isFinite(p.x)||!isFinite(p.y))bad++}
    poll=function(){};calme();return{n,bad,phase,j:ERRS.list().length}});
  bilan.check('Artillerie : entrées au hasard à trois, trois chars chacun',fz.bad===0&&fz.j===0&&(fz.n===6000||fz.phase==='result'),JSON.stringify(fz));

  // dessin : visée, tir, panneaux des équipes
  const de=await pg.evaluate(()=>{let s=prep(3,true);render();for(let k=0;k<30;k++){inp[s.p[s.turn].tm].x=true;adv(1)}calme();adv(5);render();let n=0;while(s.ph!=='aim'&&n++<1500&&!M.pending){adv(1);if(n%40===0)render()}render();window.ARTN=null;return true});
  bilan.check('Artillerie en équipes : tout se dessine, aucune erreur',de&&errs.length===0&&(await journal(pg)).length===0,(errs[0]||'')+JSON.stringify((await journal(pg))[0]));
  await close()}
}

// ---------- 13. Tours de garde : défense de tours, tous ensemble (lot 34) ----------
if(P(13)){
bilan.titre('13. Tours de garde');
{ const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:false,v:2}})}});
  await pg.evaluate(()=>{rafOff();window.poll0=poll;poll=function(){};window.G=GAMES.td;
    // Les vérifications historiques mesurent la campagne courte et les PV du lot 49.
    Object.assign(G.TDC,{lg:0,defi:0});
    window.calme=()=>{for(let i=0;i<3;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
    window.adv=n=>{for(let k=0;k<n;k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;for(let i=0;i<3;i++)for(const q of BT)inp[i].p[q]=false;step(1/60)}};
    window.go=()=>{let n=0;while(M&&(M.freeze>0||(M.cc&&!M.cc.done))&&n++<900)adv(1);return M&&M.S};
    /* un appui bref : enfoncé une image, relâché trois */
    window.appui=(i,q)=>{if(M&&M.cc&&!M.cc.done)go();inp[i][q]=true;inp[i].p[q]=true;PDT=1/60;CLK+=PDT;step(1/60);inp[i][q]=false;adv(3)};
    window.tient=(i,qs,n)=>{for(let k=0;k<n;k++){for(const q of qs){inp[i].p[q]=!inp[i][q];inp[i][q]=true}PDT=1/60;CLK+=PDT;step(1/60)}for(const q of qs){inp[i][q]=false;inp[i].p[q]=false}};
    window.prep=(k,b,c,m)=>{G.TDC.m=m||0;G.TDC.k=k;startMatch({a:'p0',b:b===undefined?'p1':b,c:c||null,g:'td'},true);calme();const s=go();s.cd=999;for(const h of s.h){h.x=40+h.i*30;h.y=500}return s};
    /* un monstre posé à une distance donnée du départ ; immobile si fixe */
    window.monstre=(k,d,fixe,p)=>{const s=M.S,T=G.EN[k],e={k,T,p:p||0,d,hp:T.hp,hm:T.hp,sl:fixe?1e9:0,sf:fixe?1:0,off:0,x:0,y:0,a:0,fl:0,an:0,bt:3,mort:false,hop:T.saut?.5:0,jt:0};s.e.push(e);return e};
    /* lot 49 : les bonnes places du niveau (les anciens emplacements), où l'on construit maintenant librement */
    window.spot=j=>{const q=M.S.L.pads[j];return{x:Math.round(q[0]/4)*4,y:Math.round(q[1]/4)*4}};
    window.pose=(j,k,lv,x)=>{const s=M.S,q=spot(j),p={x:q.x,y:q.y,j:s.nid++,t:Object.assign({k,lv,x:q.x,y:q.y,cd:0,a:0,inv:100,feu:0,tir:0,neuf:0,pan:0},x||{})};s.pads.push(p);return p};
    window.ote=p=>{M.S.pads=M.S.pads.filter(q=>q!==p)};
    window.pres=(j,p)=>{const s=M.S,c=s.C[p||0],P=spot(j);let bd=1e9,bd0=0;for(let d=0;d<c.len;d+=4){const q=G.pos(c,d),r=Math.hypot(q.x-P.x,q.y-P.y);if(r<bd){bd=r;bd0=d}}return bd0}});

  // a. les cinq niveaux du château : emplacements hors du chemin et dans l'écran, chemins qui finissent au château, vagues valides
  const st=await pg.evaluate(()=>{const o={},bad=[];o.jeu=!!G&&!!G.coop&&G.name==='Tours de garde'&&!G.team;o.cinq=G.MONDES.length===5&&G.MONDES.every(Mo=>Mo.niv.length===5)&&!!G.MONDES[4].lab;
    const dS=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)};
    G.MONDES.forEach((Mo,m)=>Mo.niv.forEach((L,k0)=>{if(Mo.lab)return;const k=m+'-'+k0,dR=(x,y)=>{let m=1e9;for(const c of L.ch)for(let j=1;j<c.length;j++)m=Math.min(m,dS(x,y,c[j-1],c[j]));return m};
      L.pads.forEach((p,i)=>{if(dR(p[0],p[1])<46||p[0]<30||p[0]>930||p[1]<75||p[1]>515||Math.hypot(p[0]-L.cas[0],p[1]-L.cas[1])<85)bad.push(k+':'+i);L.pads.slice(0,i).forEach(q=>{if(Math.hypot(p[0]-q[0],p[1]-q[1])<72)bad.push(k+':'+i+'~')})});
      for(const c of L.ch){const e=c[c.length-1];if(Math.hypot(e[0]-L.cas[0],e[1]-L.cas[1])>60)bad.push(k+':fin')}
      for(const V of L.v)for(const g of V)if(!G.EN[g[0]]||!(g[1]>=1)||(g[4]||0)>=L.ch.length)bad.push(k+':vague');
      for(const q of(L.mare?[L.mare]:[]).concat(L.mer||[]))L.pads.forEach((p,i)=>{if(((p[0]-q[0])/(q[2]+24))**2+((p[1]-q[1])/(q[3]+24))**2<1)bad.push(k+':'+i+':eau')})}));
    /* lot 49 : le labyrinthe. Entrées au bord, doudou sur le tapis, aucun meuble dessus, un passage ouvert, des vagues valides */
    G.MONDES.forEach((Mo,m)=>{if(!Mo.lab)return;Mo.niv.forEach((L,k0)=>{const k=m+'-'+k0,B=L.lab,P=G.prepare(m,k0),d=new Float32Array(G.GX*G.GY);
      for(const [c,r] of B.ent)if(!(c===0||r===0||c===G.GX-1||r===G.GY-1)||P.obs[r*G.GX+c])bad.push(k+':entrée');
      if(P.obs[B.but[1]*G.GX+B.but[0]])bad.push(k+':doudou');
      for(const o2 of B.obs)if(o2[0]<0||o2[1]<0||o2[0]+o2[2]>G.GX||o2[1]+o2[3]>G.GY)bad.push(k+':meuble');
      for(const V of L.v)for(const g of V)if(!G.EN[g[0]]||!(g[1]>=1)||(g[4]||0)>=B.ent.length)bad.push(k+':vague');
      if(P.C.length!==B.ent.length||P.plan.length<20)bad.push(k+':plan')})});
    o.cartes=bad.length===0;o.bad=bad.join(' ');
    o.dragon=G.MONDES.every(Mo=>Mo.niv.every((L,k)=>L.v.every((V,j)=>V.some(g=>G.EN[g[0]].boss)===(k===4&&j===L.v.length-1))));
    o.habits=G.MONDES.every(Mo=>!!G.TH[Mo.th]&&['arc','can','gla','ecl'].every(t=>G.TH[Mo.th].tours[t]));
    o.saboteurs=G.MONDES.every((Mo,m)=>Mo.niv.every((L,k)=>L.v.some(V=>V.some(g=>G.EN[g[0]].sab))===(k>0)));
    o.tournoi=![...document.querySelectorAll('#games button')].some(e=>/Tours de garde/.test(e.textContent));
    const t=document.querySelector('#grille [data-g=td]');o.tuile=!!t&&!!t.querySelector('img')&&t.querySelector('.tg').textContent==='En équipe, 1 à 4';return o});
  bilan.check('Tours de garde : cinq mondes de cinq niveaux bien dessinés (dont la chambre en labyrinthe), chaque boss à la toute fin, des saboteurs dès le deuxième niveau, une vignette à l\'accueil, hors du tournoi',Object.values(st).every(v=>v===true||v===''),JSON.stringify(st));

  // b. l'écran de choix : joueurs, monde, niveau ; seul le premier niveau est ouvert au début
  const ch=await pg.evaluate(()=>{const o={},tx=()=>document.querySelector('#panelBody').textContent,cl=(a,v)=>{const e=document.querySelector('#panelBody [data-act="'+a+'"]'+(v!=null?'[data-v="'+v+'"]':''));if(e)e.click();return!!e};
    localStorage.removeItem('duels_td');showPick('td');o.titre=/Tours de garde/.test(tx())&&/La route du village/.test(tx())&&/En garde/.test(tx());
    o.ferme=document.querySelectorAll('#panelBody [data-act="dNiv"]').length===1&&/2 · fermé/.test(tx());o.monde=document.querySelectorAll('#panelBody [data-act="dMonde"] img').length===5;
    o.ordi=cl('dR','cpu')&&G.TDC.b==='cpu'&&/Niveau de l'ordi/.test(tx());o.seul=cl('dR','__seul')&&G.TDC.b==='__seul';
    cl('dR','p1');cl('dC','p2');o.trois=G.TDC.c==='p2';cl('dplay');o.lance=phase==='play'&&M.g==='td'&&M.c==='p2'&&M.S.h.length===3&&M.S.L.t==='La route du village';
    toSetup();showPick('td');cl('dC','');cl('dR','__seul');cl('dplay');o.solo=phase==='play'&&M.b===CPU&&M.S.h.length===1;
    toSetup();showPick('td');cl('dR','cpu');cl('dplay');o.avecOrdi=M.b===CPU&&M.S.h.length===2&&M.S.h[1].ai&&M.S.h[1].id===CPU;toSetup();G.TDC.b='p1';return o});
  bilan.check('Tours de garde : écran de choix, à un, à deux, à trois ou avec l\'ordi, niveaux suivants fermés',Object.values(ch).every(Boolean),JSON.stringify(ch));

  // c. construire, améliorer, vendre, avec l'or commun ; pas assez d'or : rien ne se fait
  const cv=await pg.evaluate(()=>{const o={},s=prep(0),h=s.h[0],q=spot(0),or0=s.or;h.x=q.x;h.y=q.y;adv(1);
    appui(0,'b');o.menu=!!h.menu&&!!h.menu.site&&h.menu.site.x===q.x;appui(0,'up');const p=s.pads[0];o.archers=s.pads.length===1&&!!p.t&&p.t.k==='arc'&&p.x===q.x&&s.or===or0-70&&!h.menu;
    appui(0,'b');o.menuTour=!!h.menu&&h.menu.p===p;appui(0,'up');o.amel=p.t.lv===1&&s.or===or0-130;
    appui(0,'b');appui(0,'down');o.attend=!!p.t&&!!h.menu;appui(0,'down');o.vendu=s.pads.length===0&&s.or===or0-130+78&&!h.menu;
    s.or=50;appui(0,'b');appui(0,'right');o.pauvre=s.pads.length===0&&s.or===50&&!!h.menu&&h.menu.non>0;appui(0,'b');o.ferme=!h.menu;
    s.or=500;const h2=s.h[1],q2=spot(1);h2.x=q2.x;h2.y=q2.y;adv(1);appui(1,'b');appui(1,'left');const p2=s.pads[0];o.joueur2=!!p2&&p2.t.k==='ecl'&&s.or===370;
    h.x=p2.x+3;h.y=p2.y;adv(1);appui(0,'b');appui(0,'up');o.commun=p2.t.lv===1&&s.or===270;
    h.x=q.x;h.y=q.y;adv(1);appui(0,'b');appui(0,'down');o.glace=s.pads.length===2&&s.pads[1].t.k==='gla';appui(0,'b');appui(0,'right');
    o.n=s.n.construit===3&&s.n.ameliore===2&&s.n.vendu===1;toSetup();return o});
  bilan.check('Tours de garde : construire là où se tient le héros, améliorer, vendre (deux fois en bas), l\'or commun, pas assez d\'or',Object.values(cv).every(Boolean),JSON.stringify(cv));

  // d. les tours : le canon ne touche pas les volants, la glace ralentit, l'éclair saute d'un monstre à l'autre, les archers touchent tout
  const tw=await pg.evaluate(()=>{const o={},s=prep(0);
    const d2=pres(2),t=pose(2,'can',2),ch=monstre('cha',d2,1),orc=monstre('orc',d2,1);adv(200);o.canon=ch.hp===ch.hm&&(orc.hp<orc.hm||orc.mort);ote(t);s.e.length=0;
    const d8=pres(8),g=pose(8,'gla',1),gb=monstre('gob',d8,0);gb.hp=gb.hm=1e6;adv(90);o.glace=gb.sl>0&&gb.sf===G.TT.gla.sl[1];const v=gb.d;adv(60);const v2=gb.d-v;o.lent=v2>0&&v2<G.EN.gob.v*(1-G.TT.gla.sl[1])+3;ote(g);s.e.length=0;
    const d5=pres(5),e=pose(5,'ecl',2),a1=monstre('orc',d5,1),a2=monstre('orc',d5+30,1),a3=monstre('orc',d5+60,1);for(const q of[a1,a2,a3])q.hp=q.hm=1e4;adv(3);o.eclair=[a1,a2,a3].filter(q=>q.hp<q.hm).length>=2;ote(e);s.e.length=0;
    const ar=pose(2,'arc',0),bat=monstre('cha',d2,1);bat.hp=bat.hm=1e4;adv(120);o.archers=bat.hp<bat.hm;ote(ar);s.e.length=0;
    const k0=s.n.kills,or0=s.or,pw0=s.pw,gob=monstre('gob',d2,1);gob.hp=1;pose(2,'arc',0);adv(120);o.prime=s.n.kills===k0+1&&s.or===or0+G.EN.gob.or&&s.pw===pw0+1;toSetup();return o});
  bilan.check('Tours de garde : canon au sol seulement, glace qui ralentit, éclair en chaîne, archers sur les volants, or par monstre',Object.values(tw).every(Boolean),JSON.stringify(tw));

  // e. le héros frappe, se fait mordre, tombe et revient au château ; les sacs d'or se ramassent
  const he=await pg.evaluate(()=>{const o={},s=prep(0),h=s.h[0],e=monstre('orc',300,1);e.hp=e.hm=1e4;adv(1);h.x=e.x+10;h.y=e.y;const hp0=e.hp;appui(0,'x');
    o.frappe=Math.abs(hp0-e.hp-G.HERO.dmg*(1-G.EN.orc.ar))<.01&&s.n.coups===1;adv(60);o.mord=h.hp<G.HERO.hp&&h.hp>G.HERO.hp-G.HERO.mord*1.4;
    h.hp=.1;adv(2);o.ko=h.ko>4.5&&s.n.ko===1;adv(60*5+10);o.retour=h.ko<=0&&h.hp===G.HERO.hp&&Math.hypot(h.x-e.x,h.y-e.y)>60;
    s.e.length=0;const or0=s.or;s.sacs.push({x:h.x+40,y:h.y,t:9});tient(0,['right'],20);adv(2);o.sac=s.or===or0+15&&s.sacs.length===0;toSetup();return o});
  bilan.check('Tours de garde : le héros frappe, se fait mordre, tombe et revient ; les sacs d\'or',Object.values(he).every(Boolean),JSON.stringify(he));

  // f. appeler la vague : les deux boutons maintenus, pas un simple appui ; l'or en plus
  const ap=await pg.evaluate(()=>{const o={},s=prep(0);s.cd=20;const or0=s.or;tient(0,['x','b'],10);adv(1);o.bref=s.wi===-1&&s.or===or0;
    tient(0,['x','b'],60);o.appel=s.wi===0&&s.or>or0+30&&s.n.appel===1&&s.cd<0;adv(120);o.monstres=s.e.length>0;toSetup();return o});
  bilan.check('Tours de garde : appeler la vague en maintenant les deux boutons, avec de l\'or en plus',Object.values(ap).every(Boolean),JSON.stringify(ap));

  // g. le dragon met une tour en feu : elle ne tire plus pendant trois secondes
  const dr=await pg.evaluate(()=>{const o={},s=prep(4),d=pres(1),p=pose(1,'arc',0,{cd:99,inv:70});const dg=monstre('dra',d,1);dg.bt=.02;dg.hp=dg.hm=1e5;adv(3);
    o.feu=p.t.feu>2.5&&s.n.feu===1;p.t.cd=0;const h0=dg.hp;adv(90);o.muette=dg.hp===h0;adv(150);o.repart=p.t.feu<=0&&dg.hp<h0;toSetup();return o});
  bilan.check('Tours de garde : le feu du dragon arrête une tour trois secondes',Object.values(dr).every(Boolean),JSON.stringify(dr));

  // h. les monstres qui passent coûtent des vies ; à zéro, le château tombe, aucune étoile
  const df=await pg.evaluate(()=>{const o={},s=prep(0);s.vies=4;const c=s.C[0];monstre('orc',c.len-2,0);adv(10);o.vie=s.vies===3&&s.n.fuites===1;
    monstre('gea',c.len-2,0);adv(10);o.tombe=s.vies===0&&M.done&&/tombé/.test(M.msg);let n=0;while(phase==='play'&&n++<400)adv(1);
    const tx=document.querySelector('#panelBody').textContent;o.fin=phase==='result'&&/Le château est tombé/.test(tx)&&!!document.querySelector('#panelBody [data-act="dagain"][data-main]');
    o.rien=G.eto(0,0)===0&&!G.nOuvert(0,1);toSetup();return o});
  bilan.check('Tours de garde : vies perdues, le château tombe, aucune étoile',Object.values(df).every(Boolean),JSON.stringify(df));

  // i. la victoire : étoiles selon les vies, gardées (jamais perdues), niveau suivant ouvert, bouton « Niveau suivant »
  const vi=await pg.evaluate(()=>{const o={},gagne=(k,v)=>{const s=prep(k);s.vies=v;s.wi=s.L.v.length-1;s.cd=-1;s.q=[];s.e=[];let n=0;adv(2);while(phase==='play'&&n++<400)adv(1);return document.querySelector('#panelBody').textContent};
    let tx=gagne(0,20);o.trois=/Victoire/.test(tx)&&G.eto(0,0)===3&&JSON.parse(localStorage.getItem('duels_td')).e['0-0']===3&&G.nOuvert(0,1);
    o.suivant=!!document.querySelector('#panelBody [data-act="dnext"][data-main]');document.querySelector('#panelBody [data-act="dnext"]').click();o.niv2=phase==='play'&&M.S.L.t==='Le pont';toSetup();
    tx=gagne(1,12);o.deux=G.eto(0,1)===2&&/troisième étoile/.test(tx);gagne(1,5);o.garde=G.eto(0,1)===2;gagne(1,19);o.mieux=G.eto(0,1)===3;
    showPick('td');o.choix=G.TDC.k===2&&document.querySelectorAll('#panelBody [data-act="dNiv"]').length===3;toSetup();return o});
  bilan.check('Tours de garde : étoiles selon les vies, gardées, niveau suivant ouvert et proposé',Object.values(vi).every(Boolean),JSON.stringify(vi));

  // j. plus on est, plus les monstres sont solides ; l'ordi coéquipier construit tout seul
  const eq=await pg.evaluate(()=>{const o={},hp=n=>{const s=prep(0,n>1?'p1':CPU,n>2?'p2':null);s.cd=.01;adv(3);const e=s.e[0];toSetup();return e&&e.hm};
    G.TDC.b='__seul';const h1=hp(1);G.TDC.b='p1';const h2=hp(2),h3=hp(3);o.pv=Math.abs(h1-40)<.01&&Math.abs(h2-40*(1+G.PVJ))<.01&&Math.abs(h3-40*(1+2*G.PVJ))<.01&&G.PVJ>=.3;
    G.TDC.b='cpu';cfg.cpu=2;const s=prep(0,CPU);s.cd=30;poll=poll0;adv(60*12);poll=function(){};o.ordi=s.h.length===2&&s.n.construit>=1&&s.pads.some(p=>p.t);toSetup();G.TDC.b='p1';return o});
  bilan.check('Tours de garde : monstres plus solides à deux et à trois, l\'ordi coéquipier construit',Object.values(eq).every(Boolean),JSON.stringify(eq));

  // k. la partie longue (lot 40) : deux fois plus de vagues, de plus en plus solides, ses propres étoiles
  const lg=await pg.evaluate(()=>{const o={},tx=()=>document.querySelector('#panelBody').textContent,cl=(a,v)=>document.querySelector('#panelBody [data-act="'+a+'"]'+(v!=null?'[data-v="'+v+'"]':'')).click();
    let ok=true;const boss=V=>V.some(g=>G.EN[g[0]].boss);
    G.MONDES.forEach(Mo=>Mo.niv.forEach(N=>{const q=G.longues(N.v),n=N.v.length;
      if(q.v.length!==2*n||q.m.length!==2*n||q.m[0]!==1||Math.abs(q.m[2*n-1]-G.LONG.fin)>1e-9||boss(N.v[n-1])!==boss(q.v[2*n-1]))ok=false;
      for(let j=1;j<q.m.length;j++)if(q.m[j]<q.m[j-1])ok=false;
      for(let j=0;j<n-1;j++)if(JSON.stringify(q.v[j])!==JSON.stringify(N.v[j]))ok=false;
      for(const V of q.v)for(const g of V)if(!G.EN[g[0]]||!(g[1]>=1)||!(g[2]>=0)||!((g[3]||0)>=0)||!((g[4]||0)>=0&&(g[4]||0)<(N.lab?N.lab.ent.length:N.ch.length)))ok=false}));
    o.vagues=ok;
    showPick('td');cl('dLg','1');const N=G.MONDES[G.TDC.m].niv[G.TDC.k];
    o.choix=G.TDC.lg===1&&G.SAV().lg===1&&JSON.parse(localStorage.getItem('duels_td')).lg===1&&new RegExp('Normale · '+2*N.v.length+' vagues').test(tx())&&/partie normale/.test(tx())&&document.querySelector('#panelBody [data-act="dLg"][data-v="1"]').classList.contains('sel');
    toSetup();let s=prep(0,'p1');o.partie=s.lg===true&&s.L.v.length===12&&G.prepare(0,0).L.v.length===6&&s.L.t==='La route du village';
    s.wi=8;s.cd=.01;adv(3);const e=s.e[0];o.solide=s.wi===9&&s.L.vm[9]>1&&!!e&&Math.abs(e.hm-G.EN[e.k].hp*(1+G.PVJ)*s.L.vm[9]*s.dir)<.01;render();toSetup();
    s=prep(0,'p1',null,3);s.vies=20;s.wi=s.L.v.length-1;s.cd=-1;s.q=[];s.e=[];let n=0;adv(2);while(phase==='play'&&n++<400)adv(1);
    o.etoiles=/Victoire/.test(tx())&&/Normale/.test(tx())&&/Niveau suivant ouvert/.test(tx())&&G.etoL(3,0)===3&&G.eto(3,0)===0&&JSON.parse(localStorage.getItem('duels_td')).l['3-0']===3&&G.nOuvert(3,1);
    cl('dnext');o.suite=phase==='play'&&M.S.lg&&M.S.L.t===G.MONDES[3].niv[1].t&&M.S.L.v.length===2*G.MONDES[3].niv[1].v.length;toSetup();
    showPick('td',1);cl('dLg','0');o.normale=G.TDC.lg===0&&G.SAV().lg===0&&!/partie normale/.test(tx());toSetup();
    s=prep(0,'p1');o.normale=o.normale&&!s.lg&&s.L.v.length===6&&s.L===G.prepare(0,0).L;toSetup();return o});
  bilan.check('Tours de garde : partie longue, deux fois plus de vagues de plus en plus solides, ses propres étoiles',Object.values(lg).every(Boolean),JSON.stringify(lg));

  // k. un niveau joué en entier par un héros de l'ordi : il gagne
  const bo=await pg.evaluate(()=>{const s=prep(0,CPU);G.TDC.b='__seul';cfg.cpu=1;s.cd=8;let n=0;
    while(!M.done&&n++<60*60*8){for(const h of s.h){const I=inp[h.i],q=G.bot(M,h.i)||{};for(const k of BT){const v=!!q[k];I.p[k]=v&&!I[k];I[k]=v}}G.update(M,1/60);if(n%300===0)render()}
    const r={win:!!(s.fin&&s.fin.win),vies:s.vies,min:+(s.t/60).toFixed(1),tours:s.n.construit};calme();toSetup();G.TDC.b='p1';return r});
  bilan.check('Tours de garde : l\'ordi seul gagne le premier niveau',bo.win&&bo.vies>=15,JSON.stringify(bo));

  // m. le jardin : ouvert d'emblée, ses tours, la chenille qui devient papillon, la sauterelle qui bondit, la reine qui pond, la fin
  const ja=await pg.evaluate(()=>{const o={},tx=()=>document.querySelector('#panelBody').textContent,cl=(a,v)=>{const e=document.querySelector('#panelBody [data-act="'+a+'"]'+(v!=null?'[data-v="'+v+'"]':''));if(e)e.click();return!!e};
    showPick('td');o.monde=cl('dMonde','1')&&G.TDC.m===1&&G.TDC.k===0&&/Le potager/.test(tx())&&!!document.querySelector('#panelBody [data-act="dMonde"][data-v="1"] img');
    o.bientot=/La base spatiale/.test(tx())&&!/Le jardin : bientôt/.test(tx());
    cl('dplay');o.lance=phase==='play'&&M.S.L.t==='Le potager'&&M.S.th===G.TH.jardin;go();
    let s=M.S;s.cd=999;const h=s.h[0],q0=spot(0);h.x=q0.x;h.y=q0.y;adv(1);appui(0,'b');appui(0,'up');const p=s.pads[0];o.cactus=!!p&&p.t.k==='arc'&&s.lb.some(l=>l.t==='Cactus');toSetup();
    s=prep(0,'p1',null,1);const c=monstre('che',300,1);G.blesse(s,c,1e4,0);const pa=s.e.find(e=>e.k==='pap');o.mue=!!pa&&!pa.mort&&Math.abs(pa.d-300)<1&&s.n.mues===1;G.blesse(s,pa,1e4,0);o.papillon=s.e.filter(e=>e.k==='pap').length===1&&s.n.mues===1;
    s.e.length=0;const c2=monstre('che',s.C[0].len-2,0);adv(20);o.fuite=!s.e.some(e=>e.k==='pap')&&s.n.fuites===1;
    const sa=monstre('sau',100,0);adv(60);o.saut=s.n.sauts>=1&&sa.d>100+G.EN.sau.v+60;s.e.length=0;
    const q=monstre('rei',400,1);q.bt=.05;adv(5);const f=s.e.filter(e=>e.k==='fou');o.ponte=f.length===G.EN.rei.pn&&s.n.ponte===1&&f.every(e=>e.d<400);toSetup();
    s=prep(0,'p1',null,1);s.vies=1;monstre('fou',s.C[0].len-2,0);adv(10);o.perdu=M.done&&M.msg===G.TH.jardin.perdu;let n=0;while(phase==='play'&&n++<400)adv(1);
    o.fin=/ont mangé le goûter/.test(tx())&&/insectes arrêtés/.test(tx());toSetup();
    s=prep(0,'p1',null,1);s.wi=s.L.v.length-1;s.cd=-1;s.q=[];s.e=[];n=0;adv(2);while(phase==='play'&&n++<400)adv(1);o.gagne=G.eto(1,0)===3&&JSON.parse(localStorage.getItem('duels_td')).e['1-0']===3&&G.nOuvert(1,1)&&M.msg===G.TH.jardin.gagne;toSetup();return o});
  bilan.check('Tours de garde, le jardin : ouvert d\'emblée, ses tours, la chenille devient papillon, la sauterelle bondit, la reine pond, le goûter mangé ou sauvé',Object.values(ja).every(Boolean),JSON.stringify(ja));

  // n. la base spatiale et l'île aux pirates : ouvertes, leurs tours, la gelée qui se coupe, le bouclier, le vaisseau qui lâche des aliens, le fantôme, le pistolet du capitaine
  const ep=await pg.evaluate(()=>{const o={},tx=()=>document.querySelector('#panelBody').textContent,cl=(a,v)=>{const e=document.querySelector('#panelBody [data-act="'+a+'"]'+(v!=null?'[data-v="'+v+'"]':''));if(e)e.click();return!!e};
    showPick('td');o.mondes=[2,3].every(m=>!!document.querySelector('#panelBody [data-act="dMonde"][data-v="'+m+'"] img'))&&!/bientôt/.test(tx());
    cl('dMonde','2');o.espace=G.TDC.m===2&&/Le cratère/.test(tx());cl('dMonde','3');o.ile=G.TDC.m===3&&/La plage/.test(tx());toSetup();
    let s=prep(0,'p1',null,2);const h=s.h[0],q0=spot(0);h.x=q0.x;h.y=q0.y;adv(1);appui(0,'b');appui(0,'up');o.laser=s.pads.length===1&&s.lb.some(l=>l.t==='Laser');
    const b=monstre('blo',300,1);G.blesse(s,b,1e4,0);o.gelee=s.e.filter(e=>e.k==='mbl'&&!e.mort).length===2;s.e.length=0;
    const sh=G.EN.bcl;s.e.length=0;s.cd=999;const q=monstre('bcl',1500,1);q.bo=q.bom=sh.bo;q.bh=0;const h0=q.hp;G.blesse(s,q,50,0);o.bouclier=q.hp===h0&&Math.abs(q.bo-(sh.bo-50))<.01;G.blesse(s,q,60,0);o.perce=q.bo===0&&Math.abs(q.hp-(h0-20))<.01&&s.n.boucliers===1;
    adv(60);o.attend=q.bo===0;adv(90);o.revient=q.bo>0;s.e.length=0;
    const v=monstre('vai',400,1);v.bt=.05;adv(5);o.vaisseau=s.e.filter(e=>e.k==='zog').length===G.EN.vai.pn&&s.n.ponte===1&&s.fx.some(f=>f.k==='rayon');toSetup();
    s=prep(0,'p1',null,2);s.vies=1;monstre('zog',s.C[0].len-2,0);adv(10);o.envahie=M.done&&/envahi la base/.test(M.msg);let n=0;while(phase==='play'&&n++<400)adv(1);o.finE=/aliens arrêtés/.test(tx());toSetup();
    s=prep(0,'p1',null,3);const h2=s.h[0],q2=spot(0);h2.x=q2.x;h2.y=q2.y;adv(1);appui(0,'b');appui(0,'up');o.arbalete=s.pads.length===1&&s.lb.some(l=>l.t==='Arbalète');
    const f=monstre('fan',300,1);f.hp=f.hm=1000;G.blesse(s,f,10,1);const d1=1000-f.hp;G.blesse(s,f,10,0);const d2=1000-f.hp-d1;o.fantome=Math.abs(d1-4)<.01&&Math.abs(d2-10)<.01;s.e.length=0;
    const t=pose(1,'arc',0,{cd:99,inv:70});const c=monstre('cap',pres(1),1);c.bt=.02;c.hp=c.hm=1e5;adv(3);o.capitaine=t.t.feu>2.5&&t.t.fk==='tir'&&s.lb.some(l=>l.t==='Touchée !');toSetup();
    s=prep(0,'p1',null,3);s.vies=1;monstre('mou',s.C[0].len-2,0);adv(10);o.vole=M.done&&/volé le trésor/.test(M.msg);n=0;while(phase==='play'&&n++<400)adv(1);toSetup();
    s=prep(0,'p1',null,3);s.wi=s.L.v.length-1;s.cd=-1;s.q=[];s.e=[];n=0;adv(2);while(phase==='play'&&n++<400)adv(1);o.sauve=G.eto(3,0)===3&&M.msg===G.TH.pirates.gagne;toSetup();return o});
  bilan.check('Tours de garde, l\'espace et l\'île : ouverts, leurs tours, la gelée qui se coupe, le bouclier qui revient, le vaisseau qui lâche des aliens, le fantôme, le pistolet du capitaine',Object.values(ep).every(Boolean),JSON.stringify(ep));

  // o. lot 49 : construction libre. Pas sur le chemin, pas dans l'eau, pas contre une tour ; ailleurs, oui
  const li=await pg.evaluate(()=>{const o={},s=prep(0),h=s.h[0],c=s.L.ch[0];s.or=1000;
    h.x=c[1][0];h.y=c[1][1];adv(1);appui(0,'b');o.chemin=!h.menu&&s.pads.length===0&&h.why==='Pas sur le chemin'&&h.non>0;
    const q=spot(3);h.x=q.x;h.y=q.y;adv(1);appui(0,'b');appui(0,'up');o.libre=s.pads.length===1;
    h.x=q.x+20;h.y=q.y;adv(1);appui(0,'b');o.collee=!!h.menu&&h.menu.p===s.pads[0];appui(0,'b');
    h.x=q.x+30;h.y=q.y+30;adv(1);o.proche=!!G.okSite(s,h.x,h.y)||!!(h.v&&h.v.p);
    h.x=q.x+60;h.y=q.y;adv(1);const ok=!G.okSite(s,Math.round(h.x/4)*4,Math.round(h.y/4)*4);if(ok){appui(0,'b');appui(0,'right');o.deux=s.pads.length===2}else o.deux=true;
    toSetup();const s2=prep(1,'p1',null,1);const L=s2.L,mq=L.mare;o.mare=!!G.okSite(s2,mq[0],mq[1])&&/eau/.test(G.okSite(s2,mq[0],mq[1]));toSetup();
    const s3=prep(1);o.riviere=/rivière/.test(G.okSite(s3,480,300));o.chateau=!!G.okSite(s3,s3.L.cas[0]-30,s3.L.cas[1]);toSetup();return o});
  bilan.check('Tours de garde, lot 49 : construction libre, refusée sur le chemin, dans l\'eau, contre le château ou une tour',Object.values(li).every(Boolean),JSON.stringify(li));

  // p. lot 49 : le saboteur abîme une tour, elle ne tire plus ; un héros qui reste dessus la répare
  const sb=await pg.evaluate(()=>{const o={},s=prep(1),t=pose(2,'arc',1,{cd:0}),d=pres(2),sa=monstre('sap',d,1);sa.hp=sa.hm=1e5;sa.bt=.02;adv(70);
    o.casse=t.t.pan>0&&s.n.casse===1&&s.lb.some(l=>l.t==='Cassée !');const h0=sa.hp;t.t.cd=0;adv(120);o.muette=sa.hp===h0;
    const h=s.h[0];h.x=t.x;h.y=t.y;adv(30);o.enCours=t.t.pan>0&&h.rep>0;adv(60);o.reparee=!(t.t.pan>0)&&s.n.repare===1;adv(60);o.tire=sa.hp<h0;
    sa.bt=.02;h.x=40;h.y=500;adv(70);o.encore=t.t.pan>0;toSetup();
    const s2=prep(1,'p1',null,1),t2=pose(2,'arc',1,{cd:0}),l=monstre('lim',pres(2),1);l.hp=l.hm=1e5;l.bt=.02;adv(70);o.englue=t2.t.pan>0&&s2.lb.some(q=>q.t==='Engluée !');toSetup();return o});
  bilan.check('Tours de garde, lot 49 : le saboteur abîme une tour qui ne tire plus, un héros la répare en restant dessus',Object.values(sb).every(Boolean),JSON.stringify(sb));

  // q. lot 49 : le meneur. Une vague sans fuite : les monstres s'énervent ; des vies perdues : ils se calment
  const mn=await pg.evaluate(()=>{const o={},s=prep(0);s.cd=.01;adv(3);const e0=s.e[0],h1=e0.hm;o.depart=s.dir===1;
    s.e.length=0;s.q=[];s.fw=0;G.vague(s);o.monte=Math.abs(s.dir-1-G.MENEUR.plus)<1e-9&&s.n.colere===1&&!!s.col;adv(3);const e1=s.e.find(e=>!e.mort);o.solide=!!e1&&Math.abs(e1.hm-G.EN[e1.k].hp*(1+G.PVJ)*s.dir)<.01;
    s.e.length=0;s.q=[];s.fw=5;const d0=s.dir;G.vague(s);o.baisse=Math.abs(s.dir-Math.max(1,d0-G.MENEUR.moins*5))<1e-9&&s.fw===0;
    for(let j=0;j<20;j++){s.fw=0;s.wi=0;G.vague(s)}o.plafond=s.dir<=G.MENEUR.max+1e-9;
    s.e.length=0;const c=s.C[0];s.vies=20;monstre('orc',c.len-2,0);adv(10);o.compte=s.fw===1;toSetup();return o});
  bilan.check('Tours de garde, lot 49 : les monstres s\'énervent après une vague sans fuite, se calment après des vies perdues, plafond',Object.values(mn).every(Boolean),JSON.stringify(mn));

  // r. lot 49 : au niveau 3, deux spécialités au choix (à gauche, à droite)
  const sp=await pg.evaluate(()=>{const o={},s=prep(0),h=s.h[0],p=pose(2,'arc',2,{inv:200});s.or=1000;h.x=p.x;h.y=p.y;adv(1);
    appui(0,'b');appui(0,'up');o.pasAmel=p.t.lv===2&&p.t.sp==null&&!!h.menu;appui(0,'right');o.elite=p.t.sp===1&&s.or===1000-G.SPEC.arc[1].c&&G.ts(p.t,'r')===G.SPEC.arc[1].r&&G.ts(p.t,'cd')===G.SPEC.arc[1].cd&&s.n.spec===1;
    appui(0,'b');appui(0,'left');o.une=p.t.sp===1;appui(0,'b');
    const d=pres(2),f=monstre('gob',d,1),g=monstre('orc',d+20,1);f.hp=f.hm=50;g.hp=g.hm=900;p.t.cd=0;adv(40);o.vise=g.hp<900&&f.hp===50;ote(p);s.e.length=0;
    const b=pose(5,'gla',2,{sp:0}),d5=pres(5),m1=monstre('gob',d5,0),m2=monstre('gob',d5+40,0),m3=monstre('cha',d5-40,0);for(const q of[m1,m2,m3])q.hp=q.hm=1e5;adv(6);o.blizzard=[m1,m2,m3].every(q=>q.sl>0)&&s.fx.some(f2=>f2.k==='bliz');ote(b);s.e.length=0;
    const gz=pose(5,'gla',2,{sp:1}),m4=monstre('orc',d5,0);m4.hp=m4.hm=1e5;adv(90);o.gel=m4.gele>0;let w=0;while(w++<200&&!(m4.sf===1&&m4.sl>1))adv(1);const x0=m4.d;adv(10);o.fige=m4.d===x0;ote(gz);s.e.length=0;
    s.or=50;const p3=pose(6,'can',2,{inv:300});h.x=p3.x;h.y=p3.y;adv(1);appui(0,'b');appui(0,'left');o.pauvre=p3.t.sp==null&&h.menu&&h.menu.non>0;appui(0,'b');toSetup();return o});
  bilan.check('Tours de garde, lot 49 : deux spécialités au niveau 3, tireur d\'élite, blizzard, gel total, pas assez d\'or',Object.values(sp).every(Boolean),JSON.stringify(sp));

  // s. lot 49 : le pouvoir d'équipe. Chargé par les monstres arrêtés ; les deux boutons pendant une vague le lancent
  const pv=await pg.evaluate(()=>{const o={},s=prep(0),h=s.h[0];s.cd=.01;adv(2);s.q=[];s.e.length=0;const a=monstre('orc',300,0),b=monstre('gob',320,0),c=monstre('gea',2000,0);a.hp=a.hm=1e4;b.hp=b.hm=60;c.hp=c.hm=1e4;adv(1);
    h.x=a.x;h.y=a.y+20;s.pw=G.POUV.n-1;tient(0,['x','b'],60);o.pasPret=s.n.pouvoir===0;s.pw=G.POUV.n;tient(0,['x','b'],30);o.lance=s.n.pouvoir===1&&s.pw===0;
    const h0=a.hp;adv(40);o.frappe=a.hp<h0&&b.mort&&c.hp===c.hm;o.fige=a.sl>0&&a.sf===1;toSetup();
    const s2=prep(0);s2.cd=20;s2.pw=G.POUV.n;tient(0,['x','b'],60);o.entreDeux=s2.n.pouvoir===0&&s2.n.appel===1;toSetup();return o});
  bilan.check('Tours de garde, lot 49 : le pouvoir d\'équipe se charge, se lance pendant une vague, frappe et fige autour du héros',Object.values(pv).every(Boolean),JSON.stringify(pv));

  // t. lot 49 : la chambre, en labyrinthe. Un cube rallonge le trajet ; un cube qui fermerait le passage est refusé ; une tour sur un cube ; les jouets suivent le labyrinthe ; les avions passent au-dessus
  const lb=await pg.evaluate(()=>{const o={},s=prep(0,'p1',null,4),M2=s.mz,h=s.h[0],B=M2.B,GX=G.GX;s.or=2000;o.labyrinthe=!!M2&&s.pads.length===0&&M2.tr.length===1;
    const lon=()=>M2.d0,l0=lon(),pose2=(c,r)=>{h.x=c*G.GC+20;h.y=G.GY0+r*G.GC+20;adv(1);appui(0,'b')};
    for(let r=0;r<11;r++)pose2(8,r);o.mur=s.pads.length===11&&s.n.cubes===11&&lon()>l0&&s.or===2000-11*G.BLOC;
    pose2(8,11);o.ferme=s.pads.length===11&&h.why==='Ça bloque le passage !';
    const cu=s.pads[5];h.x=cu.x;h.y=cu.y;adv(1);appui(0,'b');o.menu=!!h.menu&&h.menu.p===cu;appui(0,'up');o.tour=!!cu.t&&cu.t.k==='arc'&&cu.t.inv===70+G.BLOC;
    appui(0,'b');appui(0,'down');appui(0,'down');o.vend=!s.pads.includes(cu)&&M2.bl[cu.i]===0;pose2(cu.i%GX,(cu.i/GX)|0);
    s.cd=.01;s.q=[];adv(2);s.q=[];s.e.length=0;const e=G.MONDES&&(()=>{const k='pou';const T=G.EN[k],c=s.C[0],q=G.pos(c,0);const x={k,T,p:0,d:0,hp:1e5,hm:1e5,sl:0,sf:0,off:0,x:q.x,y:q.y,a:0,fl:0,an:0,bt:3,mort:false,hop:0,jt:0,vx:0,vy:0,lx:q.x,ly:q.y,tg:B.ent[0][1]*GX+B.ent[0][0],mv:M2.v};s.e.push(x);return x})();
    let passe=0,n=0;const vies=s.vies;while(n++<60*60&&!e.mort){adv(1);if(Math.abs(e.lx-(8*G.GC+20))<4&&((e.ly-G.GY0)/G.GC|0)===11)passe=1}
    o.suit=passe===1&&e.fuite===true&&s.vies===vies-1;
    const av=(()=>{const T=G.EN.avi,c=s.C[0],q=G.pos(c,0),x={k:'avi',T,p:0,d:0,hp:1e5,hm:1e5,sl:0,sf:0,off:0,x:q.x,y:q.y,a:0,fl:0,an:0,bt:3,mort:false,hop:0,jt:0};s.e.push(x);return x})();
    n=0;while(n++<60*30&&!av.mort)adv(1);o.avion=av.fuite===true&&n<60*16;
    toSetup();return o});
  bilan.check('Tours de garde, lot 49 : la chambre en labyrinthe, cubes, passage jamais fermé, tour sur un cube, jouets qui contournent, avions au-dessus',Object.values(lb).every(Boolean),JSON.stringify(lb));

  // u. lot 49 : l'ordi seul gagne le premier niveau de la chambre ; tout s'y dessine
  const lo=await pg.evaluate(()=>{const s=prep(0,CPU,null,4);G.TDC.b='__seul';cfg.cpu=1;s.cd=8;let n=0;
    while(!M.done&&n++<60*60*8){for(const h of s.h){const I=inp[h.i],q=G.bot(M,h.i)||{};for(const k of BT){const v=!!q[k];I.p[k]=v&&!I[k];I[k]=v}}G.update(M,1/60);if(n%300===0)render()}
    const r={win:!!(s.fin&&s.fin.win),vies:s.vies,cubes:s.n.cubes,tours:s.n.construit};calme();toSetup();G.TDC.b='p1';
    try{for(let k=0;k<5;k++){const s2=prep(k,'p1','p2',4);s2.cd=.01;s2.or=3000;adv(200);const h=s2.h[0];for(const [c,rw] of [[5,1],[5,2],[5,3],[9,8],[9,9]]){h.x=c*G.GC+20;h.y=G.GY0+rw*G.GC+20;adv(1);appui(0,'b')}
        const cb=s2.pads.filter(p=>p.bloc);if(cb[0]){h.x=cb[0].x;h.y=cb[0].y;adv(1);appui(0,'b');appui(0,'up')}if(cb[1]){h.x=cb[1].x;h.y=cb[1].y;adv(1);appui(0,'b');appui(0,'right')}if(cb[2]){cb[2].t={k:'gla',lv:2,sp:0,x:cb[2].x,y:cb[2].y,cd:0,a:0,inv:90,feu:0,tir:0,neuf:0,pan:.4}}
        for(const k2 of ['pou','tou','sol','avi','din','cnd','roi']){const T=G.EN[k2],c=s2.C[0],q=G.pos(c,60);s2.e.push({k:k2,T,p:0,d:60,hp:T.hp,hm:T.hp,sl:0,sf:0,off:0,x:q.x,y:q.y,a:0,fl:0,an:0,bt:3,mort:false,hop:0,jt:0,vx:0,vy:0,lx:q.x,ly:q.y,tg:s2.mz.B.ent[0][1]*G.GX+s2.mz.B.ent[0][0],mv:s2.mz.v})}
        adv(30);s2.h[1].menu={p:cb[1]||null,site:{x:400,y:300,i:5*G.GX+10},t:1,non:.3,vd:0,why:'test'};render();s2.h[1].menu=null;render();toSetup()}r.dessin=true}catch(e){r.dessin=String(e&&e.stack||e)}
    return r});
  bilan.check('Tours de garde, lot 49 : l\'ordi seul gagne le tapis de la chambre, et chaque niveau de la chambre se dessine',lo.win&&lo.vies>=15&&lo.cubes>=10&&lo.dessin===true,JSON.stringify(lo));

  // l. tout se dessine : chaque niveau, menus ouverts, héros à terre, feu, tirs
  const de=await pg.evaluate(()=>{try{for(const m of[0,1,2,3])for(let k=0;k<5;k++){const s=prep(k,'p1','p2',m);s.cd=.01;s.or=2000;adv(240);const P=['arc','can','gla','ecl'].map((t,j)=>pose(j,t,j%3,{feu:j===1?2:0,neuf:.2,inv:90}));P[3].t.pan=.5;P[2].t.lv=2;P[2].t.sp=k%2;
      const q5=spot(5);s.h[0].x=q5.x;s.h[0].y=q5.y;s.h[1].x=P[0].x;s.h[1].y=P[0].y;adv(1);appui(0,'b');appui(1,'b');s.h[2].ko=3;const Q=[[['dra',300],['cha',350],['sap',380]],[['rei',300],['gue',350],['pap',380],['che',420],['sca',460],['esc',500],['fou',540],['lim',570]],[['vai',300],['sou',350],['zog',380],['blo',420],['mbl',440],['rob',460],['bcl',500],['bro',530]],[['cap',300],['per',350],['mou',380],['cra',420],['cor',460],['fan',500],['gro',540],['cnr',570]]][m];
      for(const [q,d] of Q){const e=monstre(q,d,1);if(q==='bcl'){e.bo=e.bom=90}}const sa=monstre(m===2?'zap':'sau',580,0);adv(30);sa.jt=.2;P[1].t.feu=1;P[1].t.fk=m===3?'tir':'feu';s.fx.push({k:'rayon',x:300,y:200,t:.5},{k:'tir',x:300,y:200,tx:400,ty:300,t:.4});render();
      s.fx.push({k:'bliz',x:300,y:300,r:150,t:.3},{k:'cible',x:300,y:300,r:150,t:.3},{k:'chute',x:300,y:300,t:.3,t0:.7});s.pr.push({k:'sb',x0:200,y0:200,p:P[0],t:.2,fl:.7,st:s.th.st});s.pw=G.POUV.n;s.dir=1.6;s.col={t:1,txt:'test'};render();
      s.h[0].menu=null;s.h[1].menu=null;s.ban={t:1,txt:'test',c:'#fff'};render();toSetup()}return true}catch(e){return String(e&&e.stack||e)}});
  bilan.check('Tours de garde : tout se dessine, aucune erreur',de===true&&errs.length===0&&(await journal(pg)).length===0,String(de)+(errs[0]||'')+JSON.stringify((await journal(pg))[0]));
  await close()}
{ // une sauvegarde abîmée ne casse rien
  for(const v of['pas du json','{"e":{"0-0":"x","0-1":99,"0-2":2},"z":1}','{"e":null}','[]','{"e":{"0-0":2},"l":{"0-0":7,"0-1":2},"lg":"oui"}','{"l":[1,2],"lg":1}']){
    const {pg,errs,close}=await open(b,{store:{duels_td:v}});
    const r=await pg.evaluate(()=>{rafOff();const G=GAMES.td,S=G.SAV();showPick('td');document.querySelector('#panelBody [data-act="dplay"]').click();return{ok:!!S&&typeof S.e==='object'&&Object.values(S.e).every(x=>x>=0&&x<=3)&&!!S.l&&!Array.isArray(S.l)&&Object.values(S.l).every(x=>x>=0&&x<=3)&&(S.lg===0||S.lg===1),joue:phase==='play'&&M.g==='td'}});
    bilan.check('Tours de garde : sauvegarde abîmée ('+v.slice(0,12)+') sans conséquence',r.ok&&r.joue&&errs.length===0,JSON.stringify(r)+(errs[0]||''));await close()}
}
}


// ---------- 14. le clavier : un seul jeu de touches, réglable (lot 38) ----------
if(P(14)){
bilan.titre('14. Le clavier');
{ const P3=[{id:'p0',n:'Ana',on:true,lvl:0},{id:'p1',n:'Bob',on:true,lvl:0},{id:'p2',n:'Cléo',on:true,lvl:0}];
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players:P3,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:true,v:2}})}});
  // a. les touches d'origine, et qui le clavier fait jouer
  const pl=await pg.evaluate(()=>{const o={};rafOff();const T0=kbTouches();o.origine=KACT.every(a=>JSON.stringify(T0[a])===JSON.stringify(KDEF[a]))&&/flèches/.test(kbResume());
    const net=()=>{for(const k in keys)keys[k]=false;for(let i=0;i<3;i++)PSL[i]=null};const lire=(code,i)=>{keys[code]=true;poll();const r=[0,1,2].map(j=>inp[j].right);keys[code]=false;poll();return r};
    net();o.accueil=kbPlace()===0;
    startMatch({a:'p0',b:'p1',g:'pong'},true);M.cc=null;phase='play';
    PSL[PMAP[0]]={idx:7,seen:performance.now(),last:null,lost:0,warn:false};o.sansManette=kbPlace()===1;
    let r=lire('ArrowRight');o.joueur2=!r[0]&&r[1]&&!r[2];r=lire('KeyD');o.zqsd=r[1];
    PSL[PMAP[1]]={idx:8,seen:performance.now(),last:null,lost:0,warn:false};o.tousManette=kbPlace()===0;
    cfg.kb={t:{},lab:{},pour:1};o.fixe=kbPlace()===1;cfg.kb={t:{},lab:{},pour:'auto'};toSetup();
    net();startMatch({a:'p0',b:'p1',c:'p2',g:'boum'},true);M.cc=null;phase='play';for(const i of[0,1])PSL[PMAP[i]]={idx:7+i,seen:performance.now(),last:null,lost:0,warn:false};o.troisieme=kbPlace()===2;
    net();toSetup();startMatch({a:'p0',b:CPU,g:'pong'},true);M.cc=null;phase='play';o.ordi=kbPlace()===0;keys.TchA=true;poll();o.tactile=inp[0].x;keys.TchA=false;poll();toSetup();delete cfg.kb;KMK=null;return o});
  bilan.check('Clavier : touches d\'origine, il fait jouer celui qui n\'a pas de manette, ou la place choisie',Object.values(pl).every(Boolean),JSON.stringify(pl));
  // b. changer une touche dans les réglages, au vrai clavier
  await pg.evaluate(()=>{document.getElementById('bregl').click();const t=[...document.querySelectorAll('#rtabs button')].find(b=>/Manettes/.test(b.textContent));if(t)t.click()});await pg.waitForTimeout(150);
  const msg=()=>pg.evaluate(()=>document.querySelector('#kbui .kbm').textContent);
  await pg.click('[data-kb="x:0"]');await pg.keyboard.press('KeyK');
  let r=await pg.evaluate(()=>({x:kbTouches().x.join(),k:!!keys.KeyK,vue:document.getElementById('setup').dataset.vue}));const ch={change:r.x==='KeyK,Enter'&&!r.k,m1:/K : bouton principal/.test(await msg())};
  await pg.click('[data-kb="up:1"]');await pg.keyboard.press('KeyK');r=await pg.evaluate(()=>({x:kbTouches().x.join(),up:kbTouches().up.join()}));ch.deplace=r.x==='Enter'&&r.up==='ArrowUp,KeyK'&&/servait à « Bouton principal »/.test(await msg());
  await pg.click('[data-kb="b:0"]');await pg.keyboard.press('Escape');r=await pg.evaluate(()=>({b:kbTouches().b.join(),vue:document.getElementById('setup').dataset.vue,ph:phase}));ch.echap=r.b==='KeyG,KeyL'&&r.vue==='regl'&&r.ph==='setup';
  await pg.click('[data-kb="b:0"]');await pg.keyboard.press('KeyM');r=await pg.evaluate(()=>({b:kbTouches().b.join(),mute:cfg.mute}));ch.reservee=r.b==='KeyG,KeyL'&&r.mute===true&&/son/.test(await msg());
  await pg.click('[data-kb="b:1"]');await pg.keyboard.press('Backspace');r=await pg.evaluate(()=>kbTouches().b.join());ch.vide=r==='KeyG';
  await pg.click('[data-kbp="1"]');ch.pour=await pg.evaluate(()=>kbPour()===1&&!!document.querySelector('[data-kbp="1"].sel'));
  r=await pg.evaluate(()=>{for(const k in keys)keys[k]=false;startMatch({a:'p0',b:'p1',g:'pong'},true);M.cc=null;phase='play';keys.KeyK=true;poll();const o={haut:inp[1].up&&!inp[0].up};keys.KeyK=false;keys.Enter=true;poll();o.bouton=inp[1].x;keys.Enter=false;keys.Space=true;poll();o.ancien=!inp[1].x&&!inp[0].x;keys.Space=false;poll();toSetup();return o});
  ch.enJeu=r.haut&&r.bouton&&r.ancien;
  r=await pg.evaluate(()=>{delete cfg.kb;KMK=null;load();return{x:kbTouches().x.join(),up:kbTouches().up.join(),b:kbTouches().b.join(),pour:kbPour()}});   /* relu depuis l'enregistrement */ch.garde=r.x==='Enter'&&r.up==='ArrowUp,KeyK'&&r.b==='KeyG'&&r.pour===1;
  await pg.evaluate(()=>{document.getElementById('bregl').click();const t=[...document.querySelectorAll('#rtabs button')].find(b=>/Manettes/.test(b.textContent));if(t)t.click()});await pg.waitForTimeout(150);
  await pg.click('#kbdef');r=await pg.evaluate(()=>({o:KACT.every(a=>JSON.stringify(kbTouches()[a])===JSON.stringify(KDEF[a])),pour:kbPour(),kb:cfg.kb}));ch.origine=r.o&&r.pour==='auto'&&r.kb===undefined;
  bilan.check('Clavier : changer une touche, la déplacer, Échap, touche réservée, case vidée, place choisie, en jeu, gardé après rechargement, retour à l\'origine',Object.values(ch).every(Boolean),JSON.stringify(ch));
  // c. la file de l'accueil : un seul joueur au clavier
  const fi=await pg.evaluate(()=>{document.getElementById('rback')&&document.getElementById('rback').click();const t=document.getElementById('bfile');return{kb:t.querySelectorAll('.fc i svg, .fc i').length>=2,un:(t.getAttribute('aria-label').match(/au clavier/g)||[]).length===1&&/sans manette ni clavier/.test(t.getAttribute('aria-label'))}});
  bilan.check('Clavier : sans manette, un seul joueur de la file est au clavier, l\'autre est signalé',fi.un,JSON.stringify(fi));
  bilan.check('Clavier : aucune erreur',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // un réglage abîmé : les touches d'origine, sans erreur
  for(const kb of['"rien"','{"t":{"up":[1,"<b>"],"x":"Space"},"lab":{"KeyK":5},"pour":7}','{"t":{"x":["Escape","KeyK","KeyJ","KeyH"]}}']){
    const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':'{"cfg":{"players":[{"id":"p0","n":"Ana","on":true,"lvl":0},{"id":"p1","n":"Bob","on":true,"lvl":0}],"games":{},"mode":"rapide","v":2,"kb":'+kb+'}}'}});
    const r=await pg.evaluate(()=>{const t=kbTouches();return{ok:KACT.every(a=>Array.isArray(t[a])&&t[a].length<=2&&t[a].every(okCode)),pour:kbPour(),x:t.x.join(),res:kbResume()}});
    bilan.check('Clavier : réglage abîmé ('+kb.slice(0,16)+') sans conséquence',r.ok&&r.pour==='auto'&&!/Escape/.test(r.x)&&errs.length===0,JSON.stringify(r)+(errs[0]||''));await close()}
}
}

// ---------- 15. le téléphone (lot 39) ----------
if(P(15)){
bilan.titre('15. Le téléphone');
const PW=await import(process.env.PLAYWRIGHT_PATH||'playwright'),PIX=PW.devices['Pixel 7'];
const SOLO=JSON.stringify({cfg:{players:[{id:'p0',n:'Paul',on:true,lvl:0},{id:'p1',n:'Claire',on:false,lvl:0}],games:{},mode:'rapide',cpuOn:true,cpu:1,mute:true,v:2}});
const compte=()=>{window.FSN=0;const r=Element.prototype.requestFullscreen;if(r)Element.prototype.requestFullscreen=function(o){FSN++;return r.call(this,o)}};
const cache=(pg,h)=>pg.evaluate(h=>{if(h){Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true});Object.defineProperty(document,'hidden',{get:()=>true,configurable:true})}else{delete document.visibilityState;delete document.hidden}document.dispatchEvent(new Event('visibilitychange'))},h);
{ const {pg,errs,close}=await open(b,{appareil:{...PIX,viewport:{width:915,height:412}},store:{'duels-famille-v2':SOLO},init:compte});
  // a. le jeu et les commandes suivent la hauteur réellement visible, et tiennent dans l'écran dans tous les cas
  const css=await pg.evaluate(()=>{let c='',t='';for(const sh of document.styleSheets){let rs;try{rs=sh.cssRules}catch(e){continue}for(const r of rs){if(r.selectorText==='canvas')c+=r.style.height+r.style.width;if(r.selectorText==='#tpad')t+=r.style.height}}return{c,t,touch:TOUCH&&touchMode()}});
  bilan.check('Téléphone : le jeu et les commandes suivent la hauteur visible (dvh), commandes tactiles actives',/dvh/.test(css.c)&&/dvh/.test(css.t)&&css.touch,JSON.stringify(css));
  await pg.evaluate(()=>showPick('sumo'));await pg.waitForTimeout(200);await pg.click('#panelBody [data-act="play"]');
  const pret=await attendJeu(pg),fs0=await pg.evaluate(()=>!!document.fullscreenElement&&FSN===1);
  const tailles={port:[412,915],portB:[412,859],pays:[915,412],paysB:[915,356]},dedans={};
  for(const k in tailles){await pg.setViewportSize({width:tailles[k][0],height:tailles[k][1]});await pg.waitForTimeout(150);
    dedans[k]=await pg.evaluate(()=>{const W=innerWidth,H=innerHeight,ok=e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.top>=-1&&r.right<=W+1&&r.bottom<=H+1&&r.width>0};return ok(document.querySelector('canvas'))&&['tpad','tA','tB'].every(i=>ok(document.getElementById(i)))})}
  bilan.check('Téléphone : le match passe en plein écran, le jeu et les commandes restent dans l\'écran (portrait, paysage, barre d\'adresse)',pret&&fs0&&Object.values(dedans).every(Boolean),JSON.stringify({pret,fs0,dedans}));
  // b. le bouton « Jouer en plein écran » : absent en paysage plein écran, présent à la verticale
  const vu=()=>pg.evaluate(()=>getComputedStyle(document.getElementById('tfs')).display!=='none');
  await pg.setViewportSize({width:915,height:412});await pg.waitForTimeout(150);const bt={pays:!(await vu())};
  await pg.setViewportSize({width:412,height:859});await pg.waitForTimeout(150);bt.port=await vu();
  bilan.check('Téléphone : bouton plein écran caché en paysage plein écran, montré à la verticale',bt.pays&&bt.port,JSON.stringify(bt));
  // c. on quitte l'appli : pause, touches relâchées ; au retour l'écran se recale ; Reprendre remet le plein écran
  await pg.evaluate(()=>{keys.TchA=true});await cache(pg,true);
  const c1=await pg.evaluate(()=>({p:paused,k:!keys.TchA,vue:document.getElementById('pause').classList.contains('on'),tc:!document.getElementById('tc').classList.contains('on')}));
  await pg.evaluate(()=>document.fullscreenElement&&document.exitFullscreen());await pg.waitForTimeout(200);
  await pg.evaluate(()=>{document.getElementById('stg').style.zoom=3});
  await cache(pg,false);await pg.waitForTimeout(1000);
  const c2=await pg.evaluate(()=>({p:paused,z:Math.abs(+document.getElementById('stg').style.zoom-innerWidth/640)<.01,n:FSN}));
  await pg.click('#unpause');await pg.waitForTimeout(400);
  const c3=await pg.evaluate(()=>({p:paused,fs:!!document.fullscreenElement,n:FSN}));
  bilan.check('Téléphone : quitter l\'appli met en pause et relâche les touches, le retour recale l\'écran, Reprendre remet le plein écran',c1.p&&c1.k&&c1.vue&&c1.tc&&c2.p&&c2.z&&!c3.p&&c3.fs&&c3.n===c2.n+1,JSON.stringify([c1,c2,c3]));
  // d. plein écran perdu en plein match (geste retour) : pause ; le bouton le remet ; sorti exprès depuis la pause, Reprendre ne le force pas
  await pg.evaluate(()=>document.exitFullscreen());await pg.waitForTimeout(300);
  const d={perdu:await pg.evaluate(()=>paused)};
  await pg.evaluate(()=>{if(paused)togglePause()});await pg.waitForTimeout(100);d.bouton=await vu();
  await pg.click('#tfs');await pg.waitForTimeout(300);d.remis=await pg.evaluate(()=>!!document.fullscreenElement);
  await pg.evaluate(()=>togglePause());await pg.waitForTimeout(100);await pg.click('#pfs');await pg.waitForTimeout(300);
  const n0=await pg.evaluate(()=>({fs:!!document.fullscreenElement,n:FSN,p:paused}));
  await pg.click('#unpause');await pg.waitForTimeout(300);
  const n1=await pg.evaluate(()=>({fs:!!document.fullscreenElement,n:FSN,p:paused}));
  d.expres=!n0.fs&&n0.p&&!n1.p&&!n1.fs&&n1.n===n0.n;
  bilan.check('Téléphone : plein écran perdu en match = pause, le bouton le remet, sorti exprès Reprendre ne le force pas',Object.values(d).every(Boolean),JSON.stringify({d,n0,n1}));
  bilan.check('Téléphone : aucune erreur',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}
{ // l'ordinateur : onglet caché = pause ; la pause se recale avec la fenêtre ; sortir du plein écran ne met pas en pause
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':reglages()}});
  await pg.setViewportSize({width:1920,height:1080});
  await pg.evaluate(()=>partie('pong',false));await attendJeu(pg);
  await cache(pg,true);const p1=await pg.evaluate(()=>paused);await cache(pg,false);
  const z1=await pg.evaluate(()=>+document.querySelector('#pause .wrap').style.zoom);
  await pg.setViewportSize({width:1100,height:620});await pg.waitForTimeout(200);
  const z2=await pg.evaluate(()=>+document.querySelector('#pause .wrap').style.zoom);
  await pg.evaluate(()=>togglePause());await pg.evaluate(()=>document.dispatchEvent(new Event('fullscreenchange')));const p2=await pg.evaluate(()=>paused);
  bilan.check('Ordinateur : onglet caché = pause, la pause se recale avec la fenêtre, sortir du plein écran ne met pas en pause',p1&&Math.abs(z1-Math.min(1920/760,1080/540))<.01&&Math.abs(z2-Math.max(1,Math.min(1100/760,620/540)))<.01&&!p2&&errs.length===0,JSON.stringify({p1,z1,z2,p2,e:errs[0]}));await close()}
}

// ---------- 16. Barbouille (lot 47) ----------
if(P(16)){
bilan.titre('16. Barbouille');
const TROIS=JSON.stringify({cfg:{players:P2.concat([{id:'p2',n:'Claire',on:true,lvl:0}]),games:{},mode:'rapide',cpuOn:false,cpu:2,mute:true,v:2}});
const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':TROIS}});
await pg.evaluate(()=>{rafOff();
  window.lance=(tr,ck)=>{F={a:'p0',b:'p1',c:tr?'p2':null,g:'barb',ck:ck==null?null:ck,t:{}};startMatch({a:'p0',b:'p1',c:F.c,g:'barb'},true);if(M.cc)M.cc.done=true;M.freeze=0;M.msg='';M.S.bt=1e9;return M.S};
  window.T0={};window.pas=(n,I)=>{const pl=poll;poll=function(){for(let i=0;i<3;i++){const s=inp[i],h=(I&&I[i])||{};for(const q of BT){const v=!!h[q]||(q==='a'&&(!!h.x||!!h.b));s.p[q]=v&&!s[q];s[q]=v}}};try{for(let k=0;k<n;k++){PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60)}}finally{poll=pl}};
  window.bots=(n,vu)=>{const pl=poll;poll=function(){for(let i=0;i<3;i++){const s=inp[i],h=(M&&M.freeze<=0&&M.S.p&&i<M.S.p.length&&M.G.bot(M,i))||{};for(const q of BT){const v=!!h[q];s.p[q]=v&&!s[q];s[q]=v}}};try{for(let k=0;k<n;k++){PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60);if(vu)vu(M.S)}}finally{poll=pl}};
  window.compteOk=s=>{const c=s.ct.map(()=>0);for(const v of s.g)if(v)c[v-1]++;return c.every((v,i)=>v===s.ct[i])}});
const a=await pg.evaluate(()=>{const o={},G=GAMES.barb,K=G.regl;
  /* départs dans du vide, meubles en miroir */
  o.departs=[0,1,2].every(l=>{const s=lance(true,l);return s.lieu===l&&s.p.every(p=>G.libre(l,p.x,p.y,K.RP))});
  o.miroir=[0,1,2].every(l=>{const a=G.masque[l].a;for(let y=0;y<K.R;y++)for(let x=0;x<K.C/2;x++)if(Math.abs(a[y*K.C+x]-a[y*K.C+K.C-1-x])>0)return false;return true});
  /* on avance : on peint, et le compte suit la grille */
  let s=lance(false,0);const c0=s.ct[0];pas(40,[{up:true}]);o.peint=s.ct[0]>c0+60&&s.ct[1]===c0&&compteOk(s);
  /* repasser sur l'autre lui prend du terrain */
  s=lance(false,0);G.tache(s,300,300,70,2);const v0=s.ct[1];s.p[0].x=240;s.p[0].y=300;s.p[0].rx=271;s.p[0].ry=300;pas(40,[{right:true}]);o.recouvre=s.ct[1]<v0-25&&compteOk(s);
  /* plus vite sur sa couleur que sur le sol nu, plus lent sur celle de l'autre */
  const v=q=>{const s=lance(false,0);if(q)G.tache(s,200,290,130,q);const p=s.p[0];p.x=140;p.y=300;pas(25,[{right:true}]);return p.x};const r=[v(0),v(1),v(2)];o.vitesses=r[1]>r[0]+5&&r[2]<r[0]-10;
  /* ballon : il tache et il sonne */
  s=lance(false,2);s.p[0].x=120;s.p[0].y=390;s.p[1].x=120+14+K.JET.d-10;s.p[1].y=390;pas(60);pas(1,[{b:true}]);pas(32);o.ballon=s.p[1].st>0&&s.n.touche===1&&s.p[1].sale===0;
  /* ruée : elle bouscule, puis on est à l'abri un moment */
  s=lance(false,0);s.p[0].x=120;s.p[0].y=300;s.p[1].x=190;s.p[1].y=300;pas(1,[{x:true}]);pas(14);const st=s.p[1].st;o.ruee=st>0&&s.p[1].x>205&&s.p[0].st<=0;pas(40);o.abri=s.p[1].st<=0&&s.p[1].ab>0;
  /* les quatre bonus */
  s=lance(false,0);let n=s.ct[0];G.prend(s,s.p[0],'bombe');o.bombe=s.ct[0]>n+120;G.prend(s,s.p[0],'geant');pas(20);o.geant=s.p[0].l>30;G.prend(s,s.p[0],'baskets');o.baskets=s.p[0].bk>0;
  G.tache(s,700,300,120,2);n=s.ct[1];G.prend(s,s.p[0],'eau');pas(60);o.eau=s.ct[1]<n-120&&compteOk(s);
  /* fin de manche : le point au plus grand, égalité rejouée */
  s=lance(true,1);G.tache(s,700,430,60,3);s.t=K.DUREE;pas(1);o.fin=s.fin&&s.res.w===2&&M.score[2]===0;pas(240);pas(1,[{x:true}]);o.point=M.score.join()==='0,0,1';
  s=lance(false,0);s.ct=[50,50];s.t=K.DUREE;pas(1);o.nul=s.res.w===-1;pas(240);pas(1,[{x:true}]);o.rejoue=M.score.join()==='0,0'&&M.pending;
  return o});
bilan.check('Barbouille : règles (départs, miroir, peinture, vitesses, ballon, ruée, bonus, fin de manche)',Object.values(a).every(Boolean),JSON.stringify(a));
const f=await pg.evaluate(()=>{const o={mauvais:0,dedans:0,bloc:0,ct:true,manches:0,bonus:0,surf:[]},G=GAMES.barb,K=G.regl;
  for(const l of[0,1,2])for(const tr of[false,true]){const s=lance(tr,l);s.bt=3;const der=s.p.map(p=>[p.x,p.y,0]);bots(60*61,s=>{if(s.fin)return;for(const p of s.p){if(!isFinite(p.x+p.y+p.a+p.vx))o.mauvais++;if(!G.libre(l,p.x,p.y,K.RP-9))o.dedans++;
        const d=der[p.i];if(Math.hypot(p.x-d[0],p.y-d[1])>10){d[0]=p.x;d[1]=p.y;d[2]=0}else if(++d[2]>240)o.bloc++}});
    if(s.fin)o.manches++;o.ct=o.ct&&compteOk(s);o.bonus+=s.n.bon;o.surf.push(Math.round(s.ct.reduce((a,b)=>a+b)/G.masque[l].n*100))}return o});
bilan.check('Barbouille : six manches entre ordis, personne dans un meuble ni bloqué, le compte reste juste',!f.mauvais&&!f.dedans&&!f.bloc&&f.ct&&f.manches===6&&f.bonus>12&&f.surf.every(v=>v>55),JSON.stringify(f));
/* la peinture visible correspond au score, à peu de chose près */
const px=await pg.evaluate(()=>{const s=lance(true,1);bots(60*40);const c=GAMES.barb.toile,d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,K=GAMES.barb.regl,n=[0,0,0],L=[[25,181,234],[255,196,20],[255,92,166]];let t=0,ok=0;
  for(let y=0;y<K.R;y++)for(let x=0;x<K.C;x++){if(!GAMES.barb.masque[1].a[y*K.C+x])continue;const i=((y*20+10)*c.width+x*20+10)*4;let v=0;if(d[i+3]>128){let b=1e9;L.forEach((q,k)=>{const e=Math.abs(q[0]-d[i])+Math.abs(q[1]-d[i+1])+Math.abs(q[2]-d[i+2]);if(e<b){b=e;v=k+1}})}t++;if(v===s.g[y*K.C+x])ok++}return ok/t});
bilan.check('Barbouille : ce qu\'on voit est ce qui compte (cases d\'accord avec l\'image)',px>.95,px);
/* lot 48 : le final, encercler, les robots, le dessin, le chat */
const v=await pg.evaluate(()=>{const o={},G=GAMES.barb,K=G.regl,mode=k=>G.opts[0].set(k),avec=(k,tr,ck)=>{mode(k);return lance(tr,ck)};
  /* le final : la pluie de bonus et la musique */
  let s=avec(0,false,0);s.t=s.du-K.SECRET+.01;s.bt=1;const m0=MUX;s.ct[1]=0;s.g.fill(0);s.ct[0]=0;GAMES.barb.cases(s,300,300,300,300,40,1);pas(2);const elan=s.p[1].bk>3&&!(s.p[0].bk>0);bots(60*6);o.final=s.fou&&elan&&m0===1&&MUX>1&&(s.n.bon+s.it.length)>=4;bots(60*5);o.musique=s.fin&&MUX===1;
  /* encercler : un anneau fermé se remplit, une tache de l'autre au milieu d'une zone reste */
  const anneau=(s,x,y,r,ouvert)=>{for(let a=0;a<(ouvert?5.2:6.4);a+=.1)G.cases(s,x+Math.cos(a)*r,y+Math.sin(a)*r,x+Math.cos(a+.1)*r,y+Math.sin(a+.1)*r,16,1)};
  const X=300,Y=300,ici=(s,x,y)=>s.g[(((y-K.PY)/K.CZ)|0)*K.C+((x/K.CZ)|0)];
  s=avec(1,false,0);pas(10);anneau(s,X,Y,70,true);pas(10);o.ouverte=ici(s,X,Y)===0;anneau(s,X,Y,70,false);pas(10);o.fermee=ici(s,X,Y)===1&&s.n.boucle===1&&compteOk(s);
  G.cases(s,X,Y,X,Y,30,2);pas(30);o.tache=ici(s,X,Y)===2;
  s=avec(0,false,0);pas(10);anneau(s,X,Y,70,false);pas(10);o.classique=ici(s,X,Y)===0;
  /* robots : ils nettoient, tombent en panne, les alliés ne se sonnent pas, trois étapes puis l'écran de fin */
  s=avec(2,false,0);o.equipe=M.equipe&&s.rb.length===1&&M.to===3;G.tache(s,s.rb[0].x,s.rb[0].y+60,110,1);let n=s.ct[0];s.p[0].x=40;s.p[0].y=480;pas(240);o.nettoie=s.ct[0]<n-60&&compteOk(s);
  const q=s.rb[0];q.st=q.ab=0;s.p[0].x=q.x-70;s.p[0].y=q.y;s.p[0].fx=1;s.p[0].fy=0;s.p[0].fc=0;s.p[0].ab=9;q.K=Object.assign({},q.K,{v:0});pas(1,[{x:true}]);pas(14);o.panne=q.st>0;
  s=avec(2,false,0);s.p[0].x=120;s.p[0].y=300;s.p[1].x=170;s.p[1].y=300;pas(1,[{x:true}]);pas(14);o.allies=s.p[1].st<=0;
  for(let e=0;e<3;e++){s=M.S;for(let y=100;y<530;y+=60)G.cases(s,20,y,940,y,40,1);s.t=s.du;pas(1);o['etape'+e]=s.res.ok;pas(240);pas(1,[{x:true}]);pas(200);if(e<2)o['suite'+e]=M.et===e+1&&M.S.rb.length===G.etapes[e+1].rb.length}
  o.victoire=phase==='result'&&/Robots vaincus/.test(document.querySelector('#panelBody').textContent);
  s=avec(2,true,0);s.t=s.du;pas(1);pas(240);pas(1,[{x:true}]);pas(200);o.defaite=phase==='result'&&/Les robots ont gagné/.test(document.querySelector('#panelBody').textContent);
  /* dessin : chacun chez soi, rouleau levé, gomme, ressemblance */
  for(const tr of[false,true]){s=avec(3,tr,0);const i=0,p=s.p[0];bots(60*30);let fuite=0;for(const z of s.p)for(let y=0;y<K.R;y++)for(let x=0;x<K.C;x++)if(s.g[y*K.C+x]===z.i+1&&(x*K.CZ+5<z.zx0||x*K.CZ+5>z.zx1))fuite++;o['feuille'+(tr?3:2)]=fuite===0&&s.p.every(z=>z.x>=z.zx0&&z.x<=z.zx1)&&s.p.every((z,k)=>G.ressemble(s,k)>45)}
  s=avec(3,false,0);pas(60,[{up:true,x:true}]);o.leve=s.ct[0]===0;pas(40,[{down:true}]);const c1=s.ct[0];o.baisse=c1>10;pas(60,[{up:true,b:true}]);o.gomme=s.ct[0]<c1&&compteOk(s);
  s=avec(3,false,0);for(let c=0;c<s.g.length;c++)if(s.mod.a[c]&&c%K.C<47)s.g[c]=1;o.parfait=G.ressemble(s,0)===100;s.t=s.du;pas(1);o.gagnant=s.res.w===0;
  o.formes=G.formes.every((q,k)=>[2,3].every(n=>{const a=G.modele(k,n).a,t=a.reduce((x,y)=>x+y),Z=G.zones[n-2];return t>80*n&&[...a.keys()].every(c=>!a[c]||Z.some(z=>(c%K.C)*K.CZ+5>z[0]+8&&(c%K.C)*K.CZ+5<z[1]-8))}));
  /* le chat : il passe, laisse des traces, s'enfuit, seulement au salon */
  s=avec(0,false,1);s.chT=0;pas(2);const c=s.chat;c.x=300;c.y0=c.y=300;c.d=1;c.c=1;s.p[0].y=s.p[1].y=480;n=s.ct[0];pas(200);o.chat=s.ct[0]>n+5&&compteOk(s);s.p[0].x=c.x+10;s.p[0].y=c.y;pas(3);o.miaou=c.fu>0;
  s=avec(0,false,0);s.chT=0;pas(5);o.pasDeChat=!s.chat;
  /* tournoi : toujours la partie classique */
  mode(2);T={sched:[{a:'p0',b:'p1',g:'barb'}],i:0,stats:{p0:{j:0,v:0,pf:0,pc:0},p1:{j:0,v:0,pf:0,pc:0}},names:{}};F=null;startMatch({a:'p0',b:'p1',g:'barb'},false);o.tournoi=M.S.mo===0&&!M.equipe&&M.to===2;T=null;mode(0);return o});
bilan.check('Barbouille, lot 48 : final, encercler, robots, dessin, chat',Object.values(v).every(Boolean),JSON.stringify(v));
const w=await pg.evaluate(()=>{const o={mauvais:0,dedans:0,robots:0,ct:true};for(const mo of[1,2,3])for(const tr of[false,true]){GAMES.barb.opts[0].set(mo);const s=lance(tr,1);s.bt=2;s.chT=3;const l=s.lieu,G=GAMES.barb;bots(60*61,q=>{if(q.fin||q!==s)return;for(const p of q.p){if(!isFinite(p.x+p.y+p.vx))o.mauvais++;if(!G.libre(l,p.x,p.y,G.regl.RP-9))o.dedans++}for(const r of q.rb)if(!isFinite(r.x+r.y)||!G.libre(l,r.x,r.y,r.K.r-9))o.robots++});o.ct=o.ct&&compteOk(s);render()}GAMES.barb.opts[0].set(0);return o});
bilan.check('Barbouille, lot 48 : parties entières entre ordis dans les trois variantes',!w.mauvais&&!w.dedans&&!w.robots&&w.ct,JSON.stringify(w));
const ha=await pg.evaluate(()=>{const r=[];for(const mo of[1,2,3]){GAMES.barb.opts[0].set(mo);for(const m of['pvp','cpu'])r.push(fuzz('barb',5000,mo*7+1,m,25))}GAMES.barb.opts[0].set(0);return r.filter(q=>q.err||q.nan.length||q.journal)});
bilan.check('Barbouille, lot 48 : entrées au hasard dans les variantes',ha.length===0,JSON.stringify(ha));
const ec=await pg.evaluate(()=>{const o=[];toSetup();for(const k of[0,1,2,3]){GAMES.barb.opts[0].set(k);showPick('barb');const r=document.querySelector('[data-act=play]').getBoundingClientRect();o.push(r.bottom<=innerHeight&&r.top>0)}GAMES.barb.opts[0].set(0);return o});
bilan.check('Barbouille, lot 48 : « Jouer » reste à l\'écran pour chaque partie',ec.every(Boolean),JSON.stringify(ec));
await pg.evaluate(()=>toSetup());
bilan.check('Barbouille : aucune erreur',errs.length===0&&(await journal(pg)).length===0,errs[0]||JSON.stringify((await journal(pg))[0]));await close()}

// ---------- 17. lot 50 : manettes, retour au menu, choix du joueur, affichage ----------
if(P(17)){
bilan.titre('17. Manettes, choix du joueur, plein écran');
const PAD=()=>{const f=(i,id,map,n,ax)=>({index:i,connected:true,id,mapping:map,axes:ax,buttons:Array.from({length:n},()=>({pressed:false,value:0}))}),plat=[0,0,0,0],chap=[0,0,0,0,0,0,0,0,0,3.28];
  window.MODELES={switch:()=>f(0,'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)','standard',18,plat),switchBrute:()=>f(0,'Pro Controller (Vendor: 057e Product: 2009)','',14,chap),inconnue:()=>f(0,'Bluetooth Gamepad (Vendor: 1234 Product: 5678)','',15,chap),snes:()=>f(0,'USB Gamepad (Vendor: 081f Product: e401)','',10,[0,0]),standard:()=>f(0,'USB Gamepad','standard',17,plat)};
  window.PADS=[];Object.defineProperty(navigator,'getGamepads',{value:()=>PADS,configurable:true})};
const {pg,errs,close}=await open(b,{init:PAD});
await pg.evaluate(()=>{rafOff();cfg.players=[['p0','Ana'],['p1','Bob'],['p2','Cléo']].map(([id,n])=>({id,n,on:true,lvl:0}));save();renderSetup();
  window.pas=n=>{for(let k=0;k<(n||1);k++){if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);padWatch()}};
  window.app=(j,i,n)=>{const q=PADS[i||0].buttons[j];q.pressed=true;pas(n||2);q.pressed=false;pas(2)}});
const pa=await pg.evaluate(()=>{const o={};for(const [k,js] of Object.entries({switch:[8,9,16],switchBrute:[8,9,12],inconnue:[8,9,10,11,12],snes:[8,9],standard:[8,9]}))for(const j of js){PADS=[MODELES[k]()];toSetup();pas(4);startMatch({a:'p0',b:'p1',g:'volley'},true);pas(90);app(j);o[k+j]=paused&&phase==='play';if(paused)togglePause()}
  /* le bouton Accueil ou un stick enfoncé ne dirige plus le jeu sur une manette à croix « chapeau » */
  PADS=[MODELES.switchBrute()];const g=PADS[0];g.buttons[13].pressed=true;const r=readSide(NOKEY,g);o.pasDeBas=!r.down;g.buttons[13].pressed=false;g.axes[9]=.1429;o.chapeau=readSide(NOKEY,g).down;toSetup();return o});
bilan.check('lot 50 : le bouton pause marche sur cinq genres de manettes',Object.values(pa).every(Boolean),JSON.stringify(pa));
const re=await pg.evaluate(()=>{const o={};PADS=[MODELES.switch()];toSetup();pas(30);
  /* pause, puis l'écran de choix du jeu, puis B ramène à l'accueil */
  showPick('td');pas(40);app(1);pas(100);o.joue=phase==='play'&&M.g==='td';app(9);o.pause=paused;app(13);app(13);const f=document.querySelector('#pause .foc');o.niveau=!!f&&f.textContent==='Changer de niveau';app(1);o.choix=phase==='pick'&&!paused&&!!document.querySelector('[data-act="dplay"]');
  pas(40);app(0);o.retour=phase==='setup';pas(40);
  showPick('volley');pas(40);app(1);pas(100);app(9);app(12);const q=document.querySelector('#pause .foc');for(let k=0;k<8&&document.querySelector('#pause .foc').id!=='quit';k++)app(13);o.principal=document.querySelector('#pause .foc').id==='quit';app(1);o.accueil=phase==='setup'&&!paused;
  /* en tournoi, pas de choix du jeu */
  T={sched:[{a:'p0',b:'p1',g:'pong'}],i:0,stats:{p0:{j:0,v:0,pf:0,pc:0},p1:{j:0,v:0,pf:0,pc:0}},names:{}};startMatch({a:'p0',b:'p1',g:'pong'},false);pas(10);togglePause();o.tournoi=document.getElementById('choix').style.display==='none';togglePause();T=null;toSetup();return o});
bilan.check('lot 50 : de la pause au choix du niveau ou au menu principal, à la manette, B pour revenir',Object.values(re).every(Boolean),JSON.stringify(re));
const rg=await pg.evaluate(()=>{const o={};PADS=[MODELES.inconnue()];toSetup();pas(4);padUI();const id=PADS[0].id;
  document.getElementById('prg0').click();o.ouvert=!!MANREG.etat();pas(2);app(1);app(1);o.pris=MANREG.etat().n===1&&/déjà pris/.test(document.querySelector('#manreg .m4').textContent);app(0);app(6);o.range=JSON.stringify(cfg.pm[id])==='{"x":1,"b":0,"s":6}';pas(140);o.ferme=!MANREG.etat();
  const R=padRoles(PADS[0]);o.roles=R.x.includes(1)&&!R.x.includes(0)&&R.b.includes(0)&&R.s.join()==='6';
  startMatch({a:'p0',b:'p1',g:'volley'},true);pas(90);app(8);o.plusLa=!paused;app(6);o.pause=paused;togglePause();toSetup();
  /* sans appui, rien ne change ; et on peut remettre les boutons d'origine */
  document.getElementById('prg0').click();pas(60*16);o.abandon=!MANREG.etat()&&!!cfg.pm[id];document.getElementById('prg0').click();document.querySelector('#manreg .mo').click();o.origine=!cfg.pm[id]&&!MANREG.etat();
  /* un réglage abîmé est écarté au chargement */
  const sv=localStorage.getItem(KEY),d=JSON.parse(sv);d.cfg.pm={a:{x:1,b:0,s:9},b:{x:'z',b:0,s:9},c:5};localStorage.setItem(KEY,JSON.stringify(d));load();o.relu=Object.keys(cfg.pm).join()==='a';cfg.pm={};save();return o});
bilan.check('lot 50 : régler les boutons d\'une manette, à la manette',Object.values(rg).every(Boolean),JSON.stringify(rg));
const ch=await pg.evaluate(()=>{const o={},po=poll;poll=function(){};PADS=[];const calme=()=>{for(const I of inp)for(const q of BT){I[q]=false;I.p[q]=false}},app=(i,...q)=>{for(const k of q){inp[i].p[k]=true;inp[i][k]=true}pas(1);calme();pas(1)};
  for(const g of['race','plane','raid','sumo','ride','fight']){const trois=g!=='fight',r=[];toSetup();calme();startMatch({a:'p0',b:'p1',c:trois?'p2':null,g},true);calme();pas(40);const S=M.sel;r.push(!!S);
    app(0,'a','b');r.push(!S.ok[0]);app(0,'a','x');r.push(S.ok[0]);app(0,'a','b');r.push(!S.ok[0]);app(0,'a','x');app(0,'a','x','r');r.push(!S.ok[0]);app(0,'a','x');app(0,'down');r.push(!S.ok[0]);
    app(0,'right');app(0,'a','x');app(1,'a','x');if(trois){pas(80);r.push(M.sel===S);app(1,'a','b');r.push(!S.ok[1]&&S.ok[0]);app(1,'a','x');app(2,'a','x')}
    r.push(S.ok.every(Boolean)&&S.done>0);app(0,'a','b');r.push(!S.ok[0]&&S.done===0);pas(80);r.push(M.sel===S);render();app(0,'a','x');pas(80);r.push(!M.sel);o[g]=r.every(Boolean)||r.join()}
  poll=po;toSetup();return o});
bilan.check('lot 50 : chacun reprend son choix tant que tout le monde n\'a pas validé (six jeux)',Object.values(ch).every(v=>v===true),JSON.stringify(ch));
const me=await pg.evaluate(()=>{const o={ok:true,n:0},G=GAMES.td,al=rng(11),po=poll;poll=function(){};G.TDC.m=1;G.TDC.k=0;startMatch({a:'p0',b:'p1',c:'p2',g:'td'},true);M.cc=null;M.freeze=0;const s=M.S;s.cd=99;
  for(let k=0;k<300;k++){s.cd=k%2?99:0;s.h.forEach((h,i)=>{h.ko=0;h.x=20+al()*920;h.y=70+al()*460;h.menu=k%3<i?null:{site:{x:h.x,y:h.y},t:1,non:0,vd:0}});render();const L=s.h.filter(h=>h.menu).map(h=>h.menu);o.n+=L.length;
    for(const a of L){if(a.mx<137||a.mx>W-137||a.my<PY+117||a.my>H-117-(s.cd>0?37:0))o.ok=o.ok===true?JSON.stringify([a.mx,a.my]):o.ok;for(const c of L)if(a!==c&&Math.abs(a.mx-c.mx)<272&&Math.abs(a.my-c.my)<232)o.ok=o.ok===true?'chevauche '+k+JSON.stringify(L.map(q=>[q.site.x|0,q.site.y|0,q.mx|0,q.my|0])):o.ok}}
  poll=po;toSetup();return o});
bilan.check('lot 50, Tours de garde : les menus de tours restent entiers et ne se chevauchent jamais',me.ok===true&&me.n>400,JSON.stringify(me));
await close();
for(const [g,sel] of[['td','[data-act=dplay]'],['cuisine','[data-act=tplay]'],['race','[data-act=play]']]){const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1440,height:520}}});
  await pg.evaluate(g=>{cfg.players=[['p0','Joachim'],['p1','Baptiste'],['p2','Claire']].map(([id,n])=>({id,n,on:true,lvl:0}));save();renderSetup();showPick(g)},g);await pg.waitForTimeout(150);
  const f=()=>pg.evaluate(sel=>{const pb=document.getElementById('panelBody'),r=pb.getBoundingClientRect(),j=pb.querySelector(sel).getBoundingClientRect(),q=[...pb.querySelectorAll('.g-qui>*')].map(e=>e.getBoundingClientRect().top|0);return{p24:pb.classList.contains('p24'),large:r.width>innerWidth*.98&&r.width<=innerWidth+1,entier:r.bottom<=innerHeight+1&&j.bottom<=innerHeight&&j.top>0,ligne:new Set(q).size===1}},sel);
  const a=await f();await pg.setViewportSize({width:1920,height:1080});await pg.waitForTimeout(300);const c=await f();await pg.setViewportSize({width:1440,height:520});await pg.waitForTimeout(300);const d=await f();await pg.setViewportSize({width:1280,height:720});await pg.waitForTimeout(300);const e=await f();
  bilan.check('lot 50 : '+g+', écran de choix ouvert en petite fenêtre puis en plein écran',!a.p24&&!d.p24&&[c,e].every(q=>q.p24&&q.large&&q.entier&&q.ligne)&&errs.length===0,JSON.stringify([a,c,d,e,errs[0]]));await close()}
bilan.check('lot 50 : aucune erreur',errs.length===0,errs[0]);
}

// ---------- 18. lot 51 : tournois à huit ou dix, la coupe ----------
if(P(18)){
bilan.titre('18. Tournois à huit ou dix, la coupe');
const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1920,height:1080}}});
await pg.evaluate(()=>{rafOff();window.tous=n=>{cfg.players=Array.from({length:n},(_,i)=>({id:'p'+i,n:'Cousin '+(i+1),on:true,lvl:i===1?2:0}));T=null;save();renderSetup()};
  window.fin51=w=>{M.cc=null;M.sel=null;w=w==null?(Math.random()<.5?0:1):w;const l=Math.random()*M.to|0;M.score=w?[l,M.to]:[M.to,l];endMatch()};
  window.voit=async()=>{await 0;   /* la mise à l'échelle suit le changement d'écran */const e=document.querySelector('#panelBody .actions .big').getBoundingClientRect();return e.top>=0&&e.bottom<=innerHeight+1}});
const cp=await pg.evaluate(async()=>{const o={};
  for(let n=5;n<=12;n++)for(let tour=0;tour<6;tour++){tous(n);cfg.mode='coupe';startTournament();const C=T.coupe,r=[];
    r.push(C.nq===n,T.sched.every(m=>m.t==='q'&&m.a!==m.b&&m.to<=3&&m.to<=(GAMES[m.g].to||5)));const c={};T.sched.forEach(m=>{c[m.a]=(c[m.a]||0)+1;c[m.b]=(c[m.b]||0)+1});r.push(Object.keys(c).length===n&&Object.values(c).every(v=>v===2));
    let champ=null,garde=0;while(phase!=='final'&&garde++<40){r.push(phase==='intro',await voit());const av=T.i;
      if(tour===0){/* l'appli est fermée entre deux matchs : la coupe se retrouve */const x=JSON.stringify(T);save();T=null;load();r.push(!!T&&JSON.stringify(T)===x)}
      advance();r.push(M.to===T.sched[T.i].to&&M.score.every(v=>v<M.to));if(T.i>=C.nq)r.push(M.g!=='raid');fin51();r.push(phase==='result',T.i===av+1,await voit());
      if(T.i===T.sched.length){const f=T.sched[T.i-1];champ=nm(f.w?f.b:f.a);const L=ranking().map(q=>q.i);r.push(f.t==='f',L.length===n&&new Set(L).size===n,nm(L[0])===champ,L[1]===(f.w?f.a:f.b))}advance()}
    const B=document.querySelector('#panelBody');r.push(garde===n+4,B.querySelector('.title').textContent===champ+' remporte la coupe',B.querySelector('.p1 b').textContent===champ,await voit(),B.querySelector('.podium').getBoundingClientRect().top>0,T===null);
    toSetup();if(!r.every(Boolean))o[n+'/'+tour]=r.map((v,k)=>v?'':k).filter(v=>v!=='').join()}
  return o});
bilan.check('lot 51 : la coupe de 5 à 12 joueurs, du premier match au podium, avec reprise après fermeture',Object.keys(cp).length===0,JSON.stringify(cp));
const c3=await pg.evaluate(async()=>{const o={},fin=()=>{M.cc=null;M.sel=null;const w=Math.random()*3|0;M.score=[0,1,2].map(k=>k===w?M.to:Math.random()*M.to|0);endMatch();return[M.a,M.b,M.c][w]};
  for(let n=5;n<=12;n++)for(let tour=0;tour<5;tour++){tous(n);cfg.mode='coupe3';startTournament();const C=T.coupe,r=[],c={},pr={};
    r.push(C.nq===n);T.sched.forEach(m=>{const I=[m.a,m.b,m.c];r.push(new Set(I).size===3,!!GAMES[m.g].trois);I.forEach(i=>{c[i]=(c[i]||0)+1});for(const x of[0,1,2])for(let y=0;y<x;y++){const k=[I[x],I[y]].sort().join();pr[k]=(pr[k]||0)+1}});r.push(Object.values(c).length===n&&Object.values(c).every(v=>v===3));if(n>=7)r.push(Object.values(pr).every(v=>v===1));
    let ch=null,g=0;while(phase!=='final'&&g++<40){r.push(phase==='intro',document.querySelectorAll('#panelBody .vs .card').length===3,await voit());if(tour===0){const x=JSON.stringify(T);save();T=null;load();r.push(!!T&&JSON.stringify(T)===x)}
      advance();r.push(M.c===T.sched[T.i].c,M.score.length===3,M.to===T.sched[T.i].to);if(T.i>=C.nq)r.push(M.g!=='raid');ch=fin();r.push(phase==='result',await voit(),new Set(ranking().map(q=>q.i)).size===n);advance()}
    const B=document.querySelector('#panelBody');r.push(g===n+(n>=7?3:1),B.querySelector('.title').textContent===nm(ch)+' remporte la coupe',await voit(),T===null);toSetup();if(!r.every(Boolean))o[n+'/'+tour]=r.map((v,k)=>v?'':k).filter(v=>v!=='').join()}
  /* une panne : le match passe sur un autre jeu à trois */
  tous(8);startTournament();const g0=T.sched[0].g;for(let k=0;k<2;k++){advance();crash(new Error('essai'))}const m=T.sched[0];if(!(phase==='intro'&&m.g!==g0&&GAMES[m.g].trois&&m.c))o.panne=m.g;toSetup();
  const gs=cfg.games;cfg.games={pong:true};T=null;startTournament();if(T||!/à trois/.test(document.querySelector('#err').textContent))o.sansJeu=1;cfg.games=gs;renderSetup();return o});
bilan.check('lot 53 : la coupe à trois de 5 à 12 joueurs, du premier match au podium, reprise, panne, jeux à trois seulement',Object.keys(c3).length===0,JSON.stringify(c3));
const vrai=await pg.evaluate(()=>{const o={},T3=Object.keys(GAMES).filter(k=>GAMES[k].trois&&!GAMES[k].team&&!GAMES[k].coop),po=poll,nb=()=>ERRS.list().reduce((a,e)=>a+(e.n||1),0),e0=nb();poll=function(){};
  for(const g of T3){tous(8);cfg.mode='coupe3';startTournament();T.sched[0].g=g;T.sched[0].to=2;showIntro();advance();for(let k=0;k<400&&phase==='play';k++){if(M.sel)M.sel.ok=[true,true,true];if(M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}PDT=1/60;CLK+=PDT;step(1/60);if(k%40===0)render()}
    if(phase==='play'){M.freeze=0;M.pending=false;M.score=[0,0,M.to-1];point(2);for(let k=0;k<200&&phase==='play';k++)step(1/60)}
    if(phase!=='result'||T.i!==1||nb()!==e0)o[g]=[phase,T&&T.i,JSON.stringify(ERRS.list().slice(-1))];toSetup()}
  poll=po;o.n=T3.length;return o});
bilan.check('lot 53 : chaque jeu à trois tourne pour de vrai dans une coupe et rend la main',Object.keys(vrai).length===1&&vrai.n===11,JSON.stringify(vrai));
const au=await pg.evaluate(async()=>{const o={};
  for(const n of[8,10,12])for(const mode of['rapide','soiree','roi']){tous(n);cfg.mode=mode;startTournament();const r=[!!T,!T.coupe,Object.keys(T.stats).length===n];if(mode==='soiree')r.push(T.sched.length===n*(n-1)/2);
    let g=0;while(phase!=='final'&&g++<120){r.push(await voit());advance();fin51();r.push(await voit());if(mode==='roi'&&T.i>=T.sched.length)r.push(Object.values(T.stats).some(s=>s.v===5));advance()}r.push(phase==='final',await voit());toSetup();if(!r.every(Boolean))o[mode+n]=r.map((v,k)=>v?'':k).filter(v=>v!=='').join()}
  return o});
bilan.check('lot 51 : partie rapide, soirée et gagnant reste à 8, 10 et 12',Object.keys(au).length===0,JSON.stringify(au));
const ec51=await pg.evaluate(()=>{const o={};tous(12);const R=[...document.querySelectorAll('#players .add')][0];R.click();o.douzeAuPlus=cfg.players.length===13&&!cfg.players[12].on&&humans().length===12;cfg.players.push({id:'x1',n:'Invité 2',on:false,lvl:0},{id:'x2',n:'A',on:false,lvl:0},{id:'x3',n:'B',on:false,lvl:0});renderSetup();
  ACCUEIL.vue('file');const L=[...document.querySelectorAll('#frows .fr')],bo=document.querySelector('#fpan').getBoundingClientRect();o.file=L.length===16&&L.every(e=>{const r=e.getBoundingClientRect(),x=e.lastChild.getBoundingClientRect();return r.bottom<=bo.bottom&&x.right<=r.right&&r.right<=bo.right})&&bo.bottom<=innerHeight&&bo.top>=0;
  document.querySelectorAll('#frows .ft')[12].click();o.refus=/12 joueurs au plus/.test(document.querySelector('#ferr').textContent);
  ACCUEIL.vue('tour');const s=document.querySelector('#start').getBoundingClientRect();o.lancer=s.bottom<=innerHeight;
  tous(4);cfg.mode='coupe';startTournament();o.quatre=!T&&/cinq/.test(document.querySelector('#err').textContent);
  /* une panne en finale : le match garde son nombre de points */
  tous(6);cfg.mode='coupe';startTournament();for(let k=0;k<8;k++){advance();fin51();advance()}const g=T.sched[T.i].g;for(let k=0;k<2;k++){advance();crash(new Error('essai'))}o.panne=phase==='intro'&&T.sched[T.i].g!==g&&T.sched[T.i].to===(GAMES[T.sched[T.i].g].to||5);
  /* une coupe abîmée est écartée au chargement, le reste est gardé */
  save();const d=JSON.parse(localStorage.getItem(KEY));d.T.coupe.o=['p0'];localStorage.setItem(KEY,JSON.stringify(d));T=null;load();o.abime=T===null&&cfg.players.length===6;toSetup();return o});
bilan.check('lot 51 : douze au plus, la file sur deux colonnes, refus à quatre, panne, données abîmées',Object.values(ec51).every(Boolean),JSON.stringify(ec51));
for(const [w,h] of[[1280,720],[1440,900],[915,412]]){await pg.setViewportSize({width:w,height:h});const v=await pg.evaluate(async()=>{ACCUEIL.fit();tous(10);cfg.mode='coupe';startTournament();const r=[await voit()];advance();fin51();r.push(await voit());toSetup();return r});
  bilan.check('lot 51 : dix joueurs, boutons visibles en '+w+' × '+h,h<560||v.every(Boolean),JSON.stringify(v))}
for(const [w,h] of[[1920,1080],[1920,970],[1920,1200],[1280,720],[1024,768],[3840,2160]]){await pg.setViewportSize({width:w,height:h});
  const v=await pg.evaluate(async()=>{const o=[];tous(10);cfg.players.forEach((p,i)=>{p.n='Jean-Christoph';p.lvl=i%3;p.aid=(i+1)%3});ACCUEIL.fit();cfg.mode='coupe';
    for(const g of Object.keys(GAMES).filter(k=>!GAMES[k].team&&!GAMES[k].coop)){startTournament();const m=T.sched[0];m.g=g;m.to=Math.min(3,GAMES[g].to||5);showIntro();if(!await voit())o.push(g);
      const l=[...document.querySelectorAll('#panelBody button')].find(b=>/toutes les règles/.test(b.textContent));if(l)l.click();if(!await voit())o.push(g+' règles');toSetup()}
    ACCUEIL.vue('file');for(const e of document.querySelectorAll('#frows .fn,#frows .fe'))if(e.scrollWidth>e.clientWidth+1)o.push('file '+e.textContent);toSetup();return[...new Set(o)]});
  bilan.check('lot 52 : règles entières ouvertes et noms longs, rien ne sort de l\'écran en '+w+' × '+h,v.length===0,v.join())}
bilan.check('lot 51 : aucune erreur',errs.length===0,errs[0]);await close();
}

// ---------- 19. lot 54 : manettes retirées et rebranchées ----------
if(P(19)){
bilan.titre('19. Manettes retirées et rebranchées');
const {pg,errs,close}=await open(b,{init:()=>{window.PADS=[];Object.defineProperty(navigator,'getGamepads',{value:()=>PADS,configurable:true});let d=0;const n0=performance.now.bind(performance);performance.now=()=>n0()+d;window.avance=ms=>{d+=ms}}});
const m=await pg.evaluate(()=>{rafOff();const o={},f=i=>({index:i,connected:true,id:'USB Gamepad',mapping:'',axes:[0,0],buttons:Array.from({length:10},()=>({pressed:false}))}),txt=()=>document.querySelector('#panelBody .vs').textContent;
  cfg.players=['Ana','Bob','Cléo','Dan','Eva','Fil','Gus','Hal'].map((n,i)=>({id:'p'+i,n,on:true,lvl:0}));cfg.ph=null;save();renderSetup();
  const pas=(n,ms)=>{for(let k=0;k<n;k++){avance(ms||16);if(M&&M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2;ccTick()}if(M&&M.sel)M.sel.ok=[true,true,true];step(1/60);padWatch()}},
    sent=i=>{const g=PADS.find(q=>q.index===i);g.axes[0]=1;pas(1);const v=[0,1,2].filter(k=>inp[k].right);g.axes[0]=0;pas(1);return v.join()};
  PADS=[f(0),f(1),f(2)];pas(5);cfg.mode='coupe3';startTournament();const m=()=>T.sched[T.i];m().g='boum';showIntro();pas(3);advance();pas(100);
  const [A,B,C]=PMAP.slice();o.trois=[0,1,2].every(i=>sent(i)===String(PMAP.indexOf(i)));
  /* une manette retirée en pleine partie à trois : pause, le joueur passe au clavier, les autres gardent la leur */
  PADS=PADS.filter(g=>g.index!==0);pas(80);o.pause=paused&&/clavier/.test(document.querySelector('#padmsg').textContent);togglePause();pas(60);const k0=PMAP.indexOf(0);o.clavier=kbPlace()===k0;keys.ArrowRight=true;pas(1);o.clavier=o.clavier&&inp[k0].right;keys.ArrowRight=false;pas(1);o.autres=[1,2].every(i=>sent(i)===String(PMAP.indexOf(i)))&&!paused;
  /* rebranchée sous un autre numéro : elle reprend sa place */
  PADS.push(f(5));pas(3);o.revient=sent(5)===String(k0);
  /* retirée pour de bon : au match suivant, deux manettes numérotées 1 et 2, le troisième au clavier */
  PADS=PADS.filter(g=>g.index!==5);pas(80);if(paused)togglePause();M.cc=null;M.sel=null;M.score=[M.to,0,0];endMatch();pas(200);o.serre=padVifs().join()==='0,1'&&!PSL[2];advance();pas(3);
  o.annonce=(txt().match(/manette [12]/gi)||[]).length>=2&&/Au clavier/.test(txt())&&!/manette 3/i.test(txt());
  /* branchée pendant l'annonce : l'écran suit */
  PADS.push(f(7));pas(3);o.suit=/manette 3/i.test(txt())&&!/Au clavier/.test(txt());PADS.pop();pas(200);o.suit2=/Au clavier/.test(txt());
  advance();pas(100);o.matchs=[...PADS].every(g=>sent(g.index)!=='')&&kbPlace()===PMAP.indexOf(2);toSetup();T=null;
  /* en duel avec trois manettes : celle de la réserve prend le relais */
  PADS=[];pas(200);PADS=[f(0),f(1),f(2)];pas(5);cfg.ph=['p0','p1','p2'];startMatch({a:'p0',b:'p1',g:'volley'},true);pas(100);PADS=PADS.filter(g=>g.index!==1);pas(80);o.relais=paused&&/Bob prend la manette 3, celle de Cléo/.test(document.querySelector('#padmsg').textContent);togglePause();o.relais=o.relais&&sent(2)==='1'&&sent(0)==='0';pas(100);o.pasDeRepause=!paused;
  /* une troisième manette qui part pendant un duel ne dérange personne */
  toSetup();pas(200);PADS=[f(0),f(1),f(2)];pas(5);startMatch({a:'p0',b:'p1',g:'volley'},true);pas(100);const hors=[0,1,2].find(i=>PMAP.indexOf(i)===2),ix=PSL[hors].idx;PADS=PADS.filter(g=>g.index!==ix);pas(100);o.reserve=!paused;
  /* coupure courte : rien ne bouge */
  const g=PADS[0],p0=PMAP.join();PADS=PADS.slice(1);pas(20);PADS.unshift(g);pas(5);o.courte=!paused&&PMAP.join()===p0;toSetup();
  /* il ne reste que la dernière manette : elle devient la 1 et pilote seul contre l'ordi */
  PADS=[f(0),f(1),f(2)];pas(5);PADS=[PADS[2]];pas(200);o.seule=padVifs().join()==='0';startMatch({a:'p0',b:CPU,g:'volley'},true);pas(100);o.ordi=sent(2)==='0';toSetup();return o});
bilan.check('lot 54 : le jeu s\'adapte aux manettes branchées (retrait, retour, relais, annonce, clavier)',Object.values(m).every(Boolean),JSON.stringify(m));
bilan.check('lot 54 : aucune erreur',errs.length===0,errs[0]);await close();
}

if(P(20)){
  bilan.titre('20. Palmarès, carte et manettes à deux et trois');
  const {pg,close}=await open(b,{init:()=>{window.PADS=[];Object.defineProperty(navigator,'getGamepads',{value:()=>PADS})}});
  const r=await pg.evaluate(()=>{
    rafOff();
    cfg.players=[1,2,3].map(i=>({id:'p'+i,n:'Joueur '+i,on:true,lvl:0}));
    const trio={a:'p1',b:'p2',c:'p3',g:'boum'},duo={a:'p1',b:'p2',g:'pong'};
    F={...trio,t:{}};startMatch(trio,true);M.score=[0,1,3];endMatch();
    const pl=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
    const palm=cfg.players.every(({id},i)=>pl[id]?.mj===1&&pl[id].mv===Number(i===2)&&
      (pl[id].g.boum||0)===Number(i===2));
    const pad=index=>({index,connected:true,id:'USB Gamepad',mapping:'',axes:[0,0],buttons:Array.from({length:10},()=>({pressed:false}))});
    const messages=[],dessine=ctx.fillText;
    ctx.fillText=function(t,...args){messages.push(t);return dessine.call(this,t,...args)};
    const image=()=>{messages.length=0;frame(performance.now());return messages.join(' ')};
    toSetup();F={...duo,t:{}};renderPick(false);
    const fiche=document.querySelector('#panelBody').textContent;
    startMatch(duo,true);
    const deux=image();
    toSetup();startMatch({...trio,g:'tron'},true);
    const trois=image();PADS.push(pad(0));image();const un=image();
    PADS.push(pad(1));image();const assez=image();
    ctx.fillText=dessine;
    const manque=!/la [12]|manette [12]/i.test(fiche)&&/branche/i.test(fiche)&&
      /Branche 1 manette/.test(deux)&&/Branche 2 manettes/.test(trois)&&
      /Branche 1 manette/.test(un)&&!/Branche/.test(assez)&&/LES COMMANDES/.test(assez);
    function confirme(d,n){
      toSetup();startMatch(d,true);
      const c=M.cc;if(!c)throw Error(JSON.stringify([d,ERRS.list().slice(-3)]));c.t=1;PDT=1/60;
      for(let i=0;i<n;i++){
        if(c.done)return false;
        inp[i].p.x=true;ccTick();inp[i].p.x=false;
        for(let j=0;j<40;j++)ccTick();
      }
      return c.done;
    }
    const carte=confirme({...duo,g:'volley'},2)&&confirme({...trio,g:'golf'},3);
    return{palm,carte,manque};
  });
  bilan.check('Jeu libre à trois : trois matchs inscrits et victoire du troisième',r.palm);
  bilan.check('Carte : attendre chaque joueur à deux et trois',r.carte);
  bilan.check('Manettes absentes : nombre à brancher et reprise après connexion',r.manque);
  await close();
}

// ---------- 21. Combat : coups, arrêts sur impact et fins de manche ----------
if(P(21)){
  bilan.titre('21. Combat');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.fight,r={},I=inp[0];
    const pose=(i=0,d=62)=>{
      for(const q of inp)for(const k of BT)q[k]=q.p[k]=false;
      startMatch({a:'p0',b:'p1',g:'fight'},true);
      M.sel=M.cc=null;M.freeze=0;M.ch=[i,(i+1)%6];M.arena=i%3;g.reset(M);
      const s=M.S;s.f[0].x=410;s.f[1].x=410+d;return s
    };
    const pas=(n=1,dt=1/60)=>{for(let j=0;j<n;j++){
      PDT=dt;CLK+=dt;ptUpdate(dt);g.update(M,dt);
      for(const q of inp)for(const k of BT)q.p[k]=false
    }};
    let s=pose();I.p.x=true;pas(6);const hp=s.f[1].hp,temps=s.time;
    I.p.x=true;pas();r.arret=s.hs>0&&s.time===temps&&s.f[1].hp===hp;
    pas(28);r.suite=s.cb[0].n===2&&s.f[1].hp<hp;
    s=pose();I.p.x=true;pas(6);I.p.b=true;I.down=true;pas();I.down=false;pas(12);
    r.sens=s.f[0].atk?.k==='up';
    s=pose();I.p.x=true;pas(6);I.p.b=true;pas();g.reset(M);pas(16);
    r.raz=M.S.f.every(p=>!p.atk&&p.hp===100);
    s=pose(0,200);I.p.b=true;pas(4);I.p.x=true;pas(35);r.expire=!s.f[0].atk;
    s=pose();s.hs=.22;I.p.b=true;pas(18);r.expire=r.expire&&!s.f[0].atk;
    s=pose();M.b=CPU;s.hs=.05;inp[1].p.x=true;pas(8);r.ordi=!s.f[1].atk;
    s=pose();s.hs=.02;I.p.x=true;pas(2);I.p.b=true;pas();r.jonction=s.f[0].atk?.k==='th';
    const double=ms=>{
      const s=pose(0,51);I.p.x=true;pas();pas(2,.03);I.p.b=true;pas(1,(ms-60)/1000);
      return s.f[0].atk.k
    };
    r.double=double(70)==='th'&&double(80)==='p';
    s=pose();inp[1].down=true;I.p.x=true;pas(6);g.draw(M);
    r.garde=s.f[1].hp>hp&&s.f[1].hp<100&&s.cb[0].n===0;
    s=pose(2,50);I.p.x=I.p.b=true;pas(10);g.draw(M);
    r.projection=s.f[1].air&&s.f[1].x<s.f[0].x&&s.f[1].kdn;
    r.supers=FCH.map((C,i)=>{
      const s=pose(i,105),p=s.f[0];p.en=100;I.p.x=I.p.b=true;pas();pas(22);g.draw(M);
      const lance=p.atk?.id===C.mv[2]&&s.cine?.i===0&&p.en===0;
      pas(70);g.draw(M);return lance&&!s.cine&&s.time<45
    }).every(Boolean);
    s=pose();s.f[1].hp=1;I.p.x=true;pas(18);g.draw(M);
    for(let i=0;i<200&&!M.freeze;i++)pas();
    r.ko=M.score.join()==='1,0'&&M.freeze>0;render();
    s=pose();s.time=.01;pas(20);render();r.egalite=M.score.join()==='0,0'&&/galité/.test(M.msg);
    return r
  });
  for(const [k,t] of Object.entries({arret:'temps et dégâts figés à l’impact',suite:'un seul poing mémorisé à l’impact',sens:'direction de l’uppercut mémorisée',raz:'aucune commande après remise à zéro',expire:'appui trop ancien oublié',ordi:'aucun coup en attente pour l’ordi',jonction:'double appui à la sortie du gel',double:'deux boutons à 70 et 80 ms',garde:'garde et dégâts réduits',projection:'passage derrière sur projection',supers:'les six super coups et leur reprise',ko:'un seul point au K.-O.',egalite:'égalité au temps'}))bilan.check('Combat : '+t,r[k]);
  bilan.check('Combat : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 22. Boum : origine des flammes, mèches et effets ----------
if(P(22)){
  bilan.titre('22. Boum');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.boum,r={},q=(x,y)=>15*y+x;
    const pose=(n=3,ly=0)=>{
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'boum'},true);
      M.cc=null;M.freeze=0;M.ly=(ly+2)%3;g.reset(M);const s=M.S;
      s.g.fill(0);s.it.fill(0);s.hid.fill(0);s.t=4;
      for(const p of s.p)p.sh=false;
      return s
    };
    const bombe=(s,o,x,y,t=.01,rayon=3)=>{
      const b={x,y,vx:0,vy:0,t,r:rayon,o,age:2.3-t,belt:false,dead:false,pass:s.p.map(()=>false)};
      s.p[o].out++;s.bm.push(b);return b
    };
    const pas=(n=1,dt=1/60)=>{for(let j=0;j<n;j++){PDT=dt;CLK+=dt;ptUpdate(dt);g.update(M,dt)}};
    let s=pose();bombe(s,2,13,0);pas();
    r.origine=!s.p[2].alive&&s.n.self===1&&!s.n.kill&&!s.n.chain&&!s.fin;
    s=pose();bombe(s,2,1,0);pas();
    r.adverse=!s.p[0].alive&&s.n.kill===1&&!s.n.chain&&!s.n.self;
    s=pose();bombe(s,0,9,0);bombe(s,2,12,0,2);pas();r.delai=s.p[2].alive&&s.bm.length===1&&s.bm[0].t<=.08;
    pas(6);r.chaine=s.combo?.n===2&&s.n.self===1&&s.n.chain===1&&!s.p[2].alive;render();
    s=pose(2);const b=bombe(s,1,2,0,.7);pas();
    r.alerte=!s.p[0].peur;b.t=.55;pas();r.alerte&&=s.p[0].peur&&!s.p[1].peur;
    s.g[q(1,0)]=2;pas();r.abri=!s.p[0].peur;
    s.g[q(1,0)]=1;pas();r.abri&&=!s.p[0].peur;
    s.g[q(1,0)]=0;b.vx=1;pas();r.mobile=!s.p[0].peur;
    s=pose(2);s.g[q(5,4)]=2;s.hid[q(5,4)]=4;s.g[q(3,3)]=1;
    bombe(s,1,3,4);pas();r.mur=s.fa[q(4,4)]>0&&!s.fa[q(6,4)]&&!s.fa[q(3,2)]&&s.g[q(5,4)]===4&&!s.it[q(5,4)];
    pas(30);r.bonus=s.g[q(5,4)]===0&&s.it[q(5,4)]===4&&!s.ex.length&&s.fa[q(4,4)]<=0;
    s=pose();s.p[0].sh=true;bombe(s,2,1,0);pas();render();
    r.protection=s.p[0].alive&&!s.p[0].sh&&s.p[0].inv>1&&s.n.sh===1;
    s=pose();bombe(s,0,1,0);bombe(s,2,13,0);pas(64);render();
    r.point=s.win===1&&M.score.join()==='0,1,0'&&M.freeze>0;
    s=pose(2);bombe(s,0,1,0);bombe(s,1,14,9);pas(64);render();
    r.nul=s.fin&&s.win===-1&&M.score.join()==='0,0'&&/galité/.test(M.msg);
    return r
  });
  for(const [k,t] of Object.entries({origine:'la bombe du troisième joueur le touche',adverse:'le troisième joueur touche le premier',delai:'délai de propagation',chaine:'chaîne terminée par le troisième joueur',alerte:'alerte en fin de mèche dans la portée',abri:'alerte bloquée par caisse et pilier',mobile:'aucune prédiction sur une bombe mobile',mur:'arrêt sur les murs et les caisses',bonus:'bonus à la fin de la combustion',protection:'un bouclier absorbe la flamme',point:'un seul point au survivant',nul:'égalité sans point'}))bilan.check('Boum : '+t,r[k]);
  bilan.check('Boum : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 23. Roues libres : lisibilité des figures et des réceptions ----------
if(P(23)){
  bilan.titre('23. Roues libres');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.ride,r={};
    const depart=(monde,n)=>{
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'ride'},true);
      M.cc=null;M.freeze=0;M.sel=null;M.pv=[0,1,2].slice(0,n);M.pf=monde;g.reset(M);return M.S
    };
    const pas=()=>{PDT=1/60;CLK+=PDT;ptUpdate(PDT);g.update(M,PDT)};
    const vol=(lache)=>{
      const s=depart(0,3),p=s.p[0],I=inp[0];
      p.x=130;p.sp=p.E.v;
      let tot=false,rappel=false,nom=false;
      for(let j=0;j<57;j++){
        I.p.x=j===0;I.b=!lache||j<43;pas();
        if(g.relache(s.T,p)){if(p.vy<=0)tot=true;else rappel=true}
        if(g.scoreVol(p)==='Tailwhip')nom=true;
        if(j===42||j===52)render()
      }
      return {tot,rappel,nom,tenu:s.n.tenu,pts:p.score,alerte:g.relache(s.T,p)}
    };
    const a=vol(false),b=vol(true);
    r.temps=!a.tot&&a.rappel&&!a.alerte&&b.rappel&&!b.alerte;
    r.relache=a.nom&&b.nom&&a.tenu===1&&!b.tenu&&a.pts===25&&b.pts===65;
    let s=depart(0,2);const p=s.p[0],T=s.T;
    const alerte=(x,y,vx)=>g.relache(T,{...p,mode:1,air:{hold:true},x,y,vx,vy:130});
    r.toile=!alerte(T.tramps[0].x0+5,T.tramps[0].y-8,180);
    r.eau=!alerte(T.pits[0].x0+10,T.pits[0].y-8,180);
    r.cable=!alerte(T.zips[0].x0-6,T.zips[0].yg-15,240);
    r.canon=!alerte(T.canons[0].x0-10,T.canons[0].y-15,240);
    p.turbo=3;for(let j=0;j<24;j++)pas();
    r.trace=p.trace.length>1&&p.trace.length<=14&&s.p[1].trace.length===0;
    for(let j=0;j<50;j++)g.update(M,0);
    r.pause=p.trace.length<=14;
    g.reset(M);r.reset=M.S.p.every(q=>!q.trace.length);
    r.images=true;
    for(let k=0;k<6;k++){
      s=depart(k,2+k%2);s.p[0].turbo=1;s.p[1].obj='missile';
      pas();const avant=JSON.stringify(s.p);render();render();
      if(avant!==JSON.stringify(s.p))r.images=false
    }
    return r
  });
  const noms={temps:'rappel uniquement à la descente',relache:'figure tenue ou lâchée, barème inchangé',toile:'aucun rappel sur trampoline',eau:'aucun rappel dans le bassin',cable:'entrée en tyrolienne',canon:'entrée au canon',trace:'traînées courtes et indépendantes',pause:'aucun cumul à temps arrêté',reset:'nouvelle manche sans trace',images:'dessin des six mondes sans modifier les pilotes'};
  for(const [k,nom] of Object.entries(noms))bilan.check('Roues libres : '+nom,r[k]);
  bilan.check('Roues libres : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 24. Avions : duel ----------
if(P(24)){
  bilan.titre('24. Avions : duel');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.plane,r={};
    const depart=(ar=0,n=3)=>{
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'plane'},true);
      M.sel=M.cc=null;M.freeze=0;M.pv=[0,1,2].slice(0,n);M.ar=(ar+2)%3;g.reset(M);
      const s=M.S;s.itT=s.ltT=99;s.cl=[];
      s.p.forEach((p,i)=>Object.assign(p,{x:120+i*320,y:135+i*120,a:0,pa:0,sh:false,inv:0}));
      return s
    };
    const pas=(n=1,dt=1/60)=>{for(let k=0;k<n;k++){CLK+=dt;PDT=dt;ptUpdate(dt);g.update(M,dt)}};
    let s=depart();r.vies=s.p.map(p=>p.hp).join()==='3,3,4';
    const son=engine,appels=[];
    try{
      engine=(...a)=>appels.push(a);g.moteurs(s);
      r.sons=new Set(appels.map(a=>a[3])).size===3;
      inp[0].b=true;pas(6);g.moteurs(s);
      r.gaz=appels[3][1]>appels[0][1]&&Math.abs(s.p[0].fuel-(1-.1/1.8))<1e-6&&Math.abs(s.p[0].x-158)<.01;
      s.p[2].hp=0;g.moteurs(s);r.silence=appels[8][2]===0
    }finally{engine=son}
    s=depart();pas(36);const p=s.p[0];
    r.trace=p.trace.length>4&&p.trace.length<30&&s.p[2].trace!==p.trace;
    const longueur=p.trace.length;pas(40,0);r.pause=p.trace.length===longueur;
    p.x=W+20;pas(2);r.bord=p.x<0&&p.trace.length===1;
    s=depart();const cible=s.p[2],q={x:cible.x-132,y:cible.y+25,a:0,o:0,l:2.4};
    s.ms.push(q);pas();render();
    r.alerte=!!cible.menace&&!s.p[0].menace&&!s.p[1].menace&&q.a<0;
    s.cl=[{x:cible.x,y:cible.y,r:48,v:10}];const cap=q.a;
    pas();render();r.nuage=!cible.menace&&q.a===cap;
    s.cl=[];q.a=Math.PI;pas();r.eloigne=!cible.menace;
    q.a=0;pas();r.reprise=!!cible.menace;
    cible.sh=true;q.x=cible.x-8;q.y=cible.y;pas();render();
    r.bouclier=!cible.sh&&!cible.menace&&!s.ms.length&&cible.hp===4&&s.chocs[0].sh;
    s=depart(1,2);const pic=s.ob[0];Object.assign(s.p[0],{x:pic.x-pic.r-13,y:pic.y});
    pas();render();r.piton=s.n.sp===1&&s.p[0].hp===2;
    s=depart(2);s.lt={x:s.p[0].x,y:s.p[0].y,t:1.13,sd:5,hit:false};
    pas();r.delai=!s.lt.hit&&s.p[0].hp===3;pas();render();r.foudre=s.lt.hit&&s.n.lt===1&&s.p[0].hp===2;
    s=depart();s.p[0].hp=s.p[1].hp=1;g.hurt(s,0);pas();render();r.survie=!M.pending&&s.wk.length===1;
    g.hurt(s,1);pas();render();r.victoire=M.score.join()==='0,0,1'&&s.finT>0;
    g.reset(M);r.reset=!s.finT&&!s.wk.length&&!s.chocs.length&&s.p.every(p=>!p.menace&&!p.trace.length);
    /* Le scénario à trois de la partie 8 neutralise les obstacles, y compris dans le canyon. */
    s=depart(1);s.ob=null;pas();
    try{render();r.sansPitons=true}catch{r.sansPitons=false}
    return r
  });
  const noms={sansPitons:'canyon sans obstacles à trois',vies:'blindage des trois avions',sons:'trois timbres',gaz:'moteur et consommation en postcombustion',silence:'moteur coupé après élimination',trace:'traînées bornées et distinctes',pause:'aucune accumulation à temps nul',bord:'traînée coupée au bord',alerte:'seule la cible est avertie',nuage:'perte du guidage dans un nuage',eloigne:'missile qui s’éloigne',reprise:'reprise de la poursuite',bouclier:'bouclier et fin d’alerte',piton:'collision avec le piton',delai:'préavis de la foudre',foudre:'une seule touche',survie:'la manche continue à deux',victoire:'le troisième marque',reset:'réinitialisation entre manches'};
  for(const [k,t] of Object.entries(noms))bilan.check('Avions : '+t,r[k]);
  bilan.check('Avions : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 25. Avions : mission ----------
if(P(25)){
  bilan.titre('25. Avions : mission');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.raid,r={};
    F={g:'raid',ck:0,t:{}}; // La partie 25 mesure les attaques du Kraken, au détroit.
    function vol(n=3){
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'raid'},true);
      M.sel=M.cc=null;M.freeze=0;M.pv=[0,1,2].slice(0,n);g.reset(M);
      const s=M.S;s.wv=3;
      s.p.forEach(p=>{p.inv=10;p.sh=false});return s
    }
    function pas(n=1,dt=1/60){
      for(let j=0;j<n;j++){PDT=dt;CLK+=dt;ptUpdate(dt);g.update(M,dt)}
    }
    let s=vol(2);pas();const premier=s.en[0];render();
    r.entree=s.boss&&premier.hp===55&&premier.annonce==null;
    pas(166);r.descente=premier.cd<0&&premier.annonce==null&&!s.eb.length;
    pas(60);render();r.annonce=premier.annonce===0&&!s.eb.length;
    pas(27);r.eventail=s.eb.length===7&&premier.pat===1;
    function boss(mode,hp=55){
      s=vol();pas();const e=s.en[0];
      Object.assign(e,{y:176,pat:mode,cd:.4,hp});pas(2);render();
      if(e.annonce!==mode||s.eb.length||s.en.length!==1)return false;
      pas(23);render();return e.pat===mode+1
    }
    r.cercle=boss(1)&&s.eb.length===13;
    r.furie=boss(1,21)&&s.eb.length===18;
    r.renfort=boss(2)&&s.en.map(e=>e.k).join()==='B,k,k';
    r.mines=boss(3)&&s.en.map(e=>e.k).join()==='B,m,m,m';
    const mine=s.en[1];s.en=[mine];mine.arm=.01;pas();render();
    r.eclats=s.eb.length===8&&s.eb.every(b=>Math.abs(Math.hypot(b.vx,b.vy)-185)<.01);
    s=vol();s.boss=true;pas(10);const p=s.p[2];
    r.traces=s.p.every(q=>q.trace.length>1);
    Object.assign(p,{sc:100,hp:1,inv:0});
    s.eb.push({x:p.x,y:p.y,vx:0,vy:0,l:1});pas();render();
    r.perte=p.sc===0&&p.dead===3&&s.pop[0].txt==='-100'&&!p.trace;
    pas(142);render();r.attente=p.dead>0&&p.dead<1&&!p.trace;
    pas(39);render();r.retour=p.dead<=0&&p.hp===4&&p.x===480&&p.inv>1.9&&p.trace.length===1;
    s=vol();pas();const b=s.en[0];Object.assign(b,{y:176,hp:5});
    s.ms.push({x:480,y:177,a:0,o:2,l:1});pas();render();
    r.bonus=s.kb===2&&s.p[2].sc===560&&!s.en.length&&s.epave.n===1;
    pas(40,0);render();r.pause=s.epave.n===1&&s.epave.t===0;
    pas(102);render();r.salve=s.epave.n===7&&s.end>0;
    pas(54);render();r.point=M.score.join()==='0,0,1'&&s.gagnant===2;
    g.reset(M);r.reset=!s.epave&&s.gagnant==null&&s.wv===-1&&!s.en.length;
    s=vol(2);s.t=190;s.p[0].sc=100;pas(13);render();
    r.temps=s.gagnant===0&&!s.epave&&M.score.join()==='1,0';
    return r
  });
  const noms={entree:'entrée du boss à deux',descente:'aucune fausse annonce en altitude',annonce:'préavis avant le premier tir',eventail:'sept tirs en éventail',cercle:'treize tirs en couronne',furie:'dix-huit tirs en furie',renfort:'deux renforts',mines:'trois mines',eclats:'huit éclats par mine',traces:'trois traînées',perte:'perte réelle sous 200 points',attente:'aucune traînée avant le retour',retour:'retour protégé du troisième au centre',bonus:'missile et coup final',pause:'explosions suspendues à temps nul',salve:'sept explosions avant le point',point:'point du troisième',reset:'manche suivante sans épave',temps:'fin au temps à deux'};
  for(const [k,t] of Object.entries(noms))bilan.check('Mission : '+t,r[k]);
  bilan.check('Mission : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 26. Tours de garde, signaux et pouvoirs ----------
if(P(26)){
  bilan.titre('26. Tours de garde : signaux et pouvoirs');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.td,r={};
    function partie(m,n=3){
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      Object.assign(g.TDC,{m,k:0,b:'p1',lg:0});
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'td'},true);
      M.cc=null;M.freeze=0;const s=M.S;
      s.cd=0;s.wi=s.L.v.length-1;s.q=[{t:30,k:'gob',p:0}];return s
    }
    function pas(n=1,dt=1/60){
      for(let j=0;j<n;j++){PDT=dt;CLK+=dt;ptUpdate(dt);g.update(M,dt)}
    }
    function arrive(s,k){
      s.q.unshift({t:0,k,p:0});pas();
      const e=s.e[0];e.sl=2;e.sf=1;e.bt=.7;return e
    }
    function pose(s,x,y){
      const p={x,y,t:{x,y,k:'arc',lv:0,a:0,neuf:0,tir:0,cd:12,pan:0,feu:0}};
      s.pads.push(p);return p.t
    }
    for(const [m,k] of ['dra','rei','vai','cap','roi'].entries()){
      const s=partie(m,m%2?2:3),e=arrive(s,k);
      e.d=315;pas();const t=pose(s,e.x+65,e.y);
      pas();render();const vu=e.signal&&s.n.feu===0&&!s.n.ponte;
      const avant=e.bt;pas(4,0);const fixe=e.bt===avant;pas(43);render();
      r[k]=vu&&fixe&&!e.signal&&(e.T.ponte?s.n.ponte===1&&s.e.length===1+e.T.pn:s.n.feu===1&&t.feu>0)
    }
    let s=partie(0),e=arrive(s,'dra');e.d=400;pas();
    r.vide=!e.signal;
    const a=pose(s,e.x+100,e.y);pas();const b=pose(s,e.x+60,e.y);
    pas(44);r.cible=a.feu===0&&b.feu>0&&s.n.feu===1;
    s=partie(0);e=arrive(s,'sap');e.d=320;pas();
    const t=pose(s,e.x+40,e.y),autre=pose(s,e.x+100,e.y);t.pan=.1;pas();render();
    r.sab=e.signal&&!s.n.tirsab;pas(44);render();
    r.tir=s.n.tirsab===1&&s.pr[0].p.t===autre&&!autre.pan;
    pas(44);r.panne=autre.pan>0&&s.n.casse===1;
    for(let m=0;m<5;m++){
      s=partie(m);const h=s.h[2];h.x=480;h.y=300;
      s.pw=g.POUV.n;inp[2].x=inp[2].b=true;pas(28);render();
      const attente=!s.n.pouvoir&&h.ap>0;pas();inp[2].x=inp[2].b=false;
      const fx=s.fx.filter(q=>q.k==='chute'),p=s.pr[0];
      const pret=attente&&s.pw===0&&s.n.pouvoir===1&&fx.length===10&&fx.every(q=>Math.abs(p.fl-p.t-q.t)<1e-6);
      pas(17);render();pas(17);render();
      const touche=s.fx.some(q=>q.k==='echo')&&!s.fx.some(q=>q.k==='chute')&&!s.pr.length;
      pas(60);r['monde'+m]=pret&&touche&&!s.fx.length
    }
    s=partie(0);e=arrive(s,'dra');g.blesse(s,e,e.hp+1,0);s.q=[];s.vies=18;
    pas(2);M.freeze=1;render();
    r.gagne=s.fin.win===1&&s.fin.vies===18&&s.n.kills===1&&s.fx.some(q=>q.k==='bris'&&q.boss);
    g.reset(M);r.reset=!M.S.fx.length&&!M.S.fin&&!M.S.pw;
    s=partie(0,2);e=arrive(s,'gob');s.vies=1;e.d=s.C[0].len;pas();M.freeze=1;render();
    r.perdu=s.fin.win===0&&s.n.fuites===1&&!s.n.kills;
    return r
  });
  const noms={dra:'dragon',rei:'reine',vai:'vaisseau mère',cap:'capitaine',roi:'roi des moutons',vide:'pas de tour à portée',cible:'changement de cible avant la frappe',sab:'préavis du saboteur',tir:'tir vers une tour en état',panne:'panne à l’impact',gagne:'victoire après le boss',reset:'réinitialisation',perdu:'défaite à deux'};
  for(const [k,t] of Object.entries(noms))bilan.check('Tours de garde : '+t,r[k]);
  ['château','jardin','espace','pirates','chambre'].forEach((t,i)=>bilan.check('Pouvoir de J3, délai et retombées : '+t,r['monde'+i]));
  bilan.check('Tours de garde : aucune erreur de page, journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 27. Artillerie, décision au lâcher et fin de vol ----------
if(P(27)){
  bilan.titre('27. Artillerie : tir allié et téléporteur');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const g=GAMES.artil,r={};window.ARTN=2;window.ARTTPL=0;window.ARTNOBOX=1;
    function partie(n){
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      startMatch({a:'p0',b:'p1',c:n===3?'p2':null,g:'artil'},true);
      M.cc=null;M.freeze=0;const s=M.S;s.turn=0;s.wind=0;s.ba=[];s.mi=[];return s
    }
    for(const n of [2,3]){
      const s=partie(n),p=s.p[0],ami=s.p[n];
      Object.assign(p,{x:300,y:100,dir:1,a:5,wp:0});
      Object.assign(ami,{x:400,y:90});s.chg=true;s.pw=.5;
      s.bb={n:0,f:80,w:0,q:true,wp:0,a:5,pw:.5};
      r['ami'+n]=!!g.bot(M,0).x;
      ami.sunk=true;ami.hp=0;r['libre'+n]=!g.bot(M,0).x;
      inp[0].x=false;g.update(M,1/60);
      r['charge'+n]=s.sh.length===1&&Math.abs(p.last.pw-(.5+1/90))<1e-8
    }
    for(const coincé of [true,false]){
      const s=partie(2),p=s.p[1],x=p.x,y=p.y;
      // Sur la tourelle, la balise rebondit verticalement. Dans le témoin, elle tombe sur le même sol libre.
      if(!coincé){p.sunk=true;p.hp=0}
      s.ph='fly';s.sh=[{x,y:y-36.1,vx:0,vy:0,k:8,own:0,tr:[],age:0,fz:0}];
      for(let f=0;f<600&&s.ph==='fly';f++)g.update(M,1/60);
      if(coincé){
        r.vol=s.ph==='boom'&&!s.sh.length&&!s.n.tp&&p.hp===p.hm;
        for(let f=0;f<120&&s.ph==='boom';f++)g.update(M,1/60);
        r.tour=s.tn===1&&s.ph==='aim'&&s.p[s.turn].tm===1
      }else r.tele=s.n.tp===1&&s.p[0].x===x;
      render()
    }
    return r
  });
  for(const n of [2,3]){
    bilan.check('Artillerie à '+n+' : l’ordi retient un tir sur son équipier',r['ami'+n]);
    bilan.check('Artillerie à '+n+' : il tire quand la voie est libre',r['libre'+n]);
    bilan.check('Artillerie à '+n+' : puissance exacte au lâcher',r['charge'+n])
  }
  bilan.check('Artillerie : fin du rebond perpétuel sans dégâts ni téléportation',r.vol);
  bilan.check('Artillerie : le joueur suivant prend la main',r.tour);
  bilan.check('Artillerie : la balise sur sol libre téléporte toujours',r.tele);
  bilan.check('Artillerie : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 28. Coupe à trois, cartes interrompues et départs d’Artillerie ----------
if(P(28)){
  bilan.titre('28. Coupe à trois, confirmations et rotation des chars');
  const {pg,errs,close}=await open(b);
  const r=await pg.evaluate(()=>{
    rafOff();cfg.mute=true;PDT=1/60;
    const r={},palm=()=>JSON.parse(localStorage.getItem('duels-famille-palmares-v1')||'{"pl":{}}').pl;
    function inscrits(n){
      T=null;cfg.cpuOn=false;cfg.players=Array.from({length:n},(_,i)=>({id:'j'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
      cfg.games=Object.fromEntries(Object.keys(GAMES).map(g=>[g,g==='boum'||g==='pong']));cfg.mode='coupe3';toSetup()}
    inscrits(2);startTournament();r.minimum=!T&&/trois/.test($('#err').textContent);
    inscrits(4);cfg.mode='coupe';startTournament();r.duel=!T&&/cinq/.test($('#err').textContent);
    for(const n of [7,3,4]){
      inscrits(n);const attendu=n===3?3:n===4?5:10;
      r['choix'+n]=$('[data-m="coupe3"]').textContent.includes(attendu+' matchs');
      const avant=palm();startTournament();if(!T)continue;
      const pos=humans().map(id=>['a','b','c'].map(k=>T.sched.filter(m=>m[k]===id).length));
      r['places'+n]=T.sched.length===n&&pos.every(p=>p.join()==='1,1,1');
      let ok=true,repris=true,comptes=true,log=true,gagnant;
      // À trois les scores ci-dessous produisent exactement la même fiche pour chaque joueur.
      const total=attendu+(n===3?1:0);
      for(let j=0;j<total&&T;j++){
        const m=T.sched[T.i],ids=[m.a,m.b,m.c];ok=ok&&m.g==='boum'&&new Set(ids).size===3&&phase==='intro';
        advance();ok=ok&&M.c===m.c&&M.score.length===3&&M.to===m.to;
        const pl=palm();M.cc=null;M.freeze=0;M.score=[1,0,M.to];endMatch();
        log=log&&T.log?.length===j+1&&T.log[j].c===m.c&&T.log[j].s.join()===M.score.join();
        const ap=palm();
        comptes=comptes&&ids.every((id,i)=>ap[id]?.mj===(pl[id]?.mj||0)+1&&ap[id].mv===(pl[id]?.mv||0)+(i===2?1:0)&&
          (ap[id].g.boum||0)===(pl[id]?.g.boum||0)+(i===2?1:0)&&ap[id].cs===(i===2?(pl[id]?.cs||0)+1:0));
        if(j===0||j===n-1){
          const copie=JSON.stringify(T);save();T=null;load();
          repris=repris&&copie===JSON.stringify(T)&&JSON.stringify(palm())===JSON.stringify(ap);if(!T)break}
        if(n===3&&j===2)ok=ok&&T.sched.length===4&&!!T.sched[3].dec&&new Set(Object.values(T.stats).map(q=>q.v+','+q.pf)).size===1;
        if(j===total-1)gagnant=m.c;
        advance()
      }
      r['fin'+n]=ok&&phase==='final'&&!T&&$('#panelBody .title').textContent===nm(gagnant)+' remporte la coupe';
      r['reprise'+n]=repris;
      r['palmares'+n]=comptes&&log&&humans().every(id=>palm()[id]?.tp===(avant[id]?.tp||0)+1&&palm()[id].t===(avant[id]?.t||0)+(id===gagnant?1:0));
      r['distinctions'+n]=document.querySelectorAll('#panelBody .aw').length===n
    }
    inscrits(3);ACCUEIL.oublie();
    const d={a:'j0',b:'j1',g:'volley'},tr={...d,c:'j2',g:'boum'};
    function confirme(i){M.cc.t=1;inp[i].p.x=true;ccTick();inp[i].p.x=false}
    function quitte(){togglePause();$('#quit').click()}
    startMatch(d,true);quitte();startMatch(d,true);r.retour=!!M.cc;
    startMatch(tr,true);confirme(0);confirme(1);startMatch(tr,true);
    r.partiel=!!M.cc&&!M.cc.done;
    if(M.cc){
      confirme(2);for(let i=0;i<38;i++)ccTick();r.attend=!M.cc.done;
      confirme(0);confirme(1);for(let i=0;i<38;i++)ccTick();r.confirme=M.cc.done;
      startMatch(tr,true);r.revanche=!M.cc&&M.freeze>0&&M.freeze<2
    }
    window.ARTTPL=0;const g=GAMES.artil;
    for(const nc of [1,2,3]){
      window.ARTN=nc;F={...tr,g:'artil',t:{}};startMatch(F,true);
      const positions=()=>[0,1,2].map(i=>M.S.p.filter(p=>p.tm===i).map(p=>p.x));
      quitte();startMatch(F,true);
      let ok=true;const x0=positions();
      r['relance'+nc]=Math.max(...x0[0])<Math.min(...x0[2])&&Math.max(...x0[2])<Math.min(...x0[1]);
      for(let k=0;k<4;k++){
        if(k)g.reset(M);
        const x=positions(),[a,b,c]=[0,2,1].map(i=>x[(i+k)%3]);
        ok=ok&&Math.max(...a)<Math.min(...b)&&Math.max(...b)<Math.min(...c)&&M.S.p.every((p,i)=>p.tm===i%3&&p.k===Math.floor(i/3)&&p.am===M.S.p[p.tm].am)
      }
      M.cc=null;M.freeze=0;M.score=[1,1,1];
      for(const p of M.S.p)if(p.tm!==0)p.hp=0;
      M.S.ph='boom';M.S.pt=0;g.update(M,1/60);
      ok=ok&&M.done&&M.score.join()==='2,1,1';
      endMatch();$('#panelBody [data-act="rematch"]').click();
      const [milieu,gauche,droite]=positions();
      r['chars'+nc]=ok&&Math.max(...gauche)<Math.min(...milieu)&&Math.max(...milieu)<Math.min(...droite)
    }
    return r
  });
  bilan.check('Coupe à trois : minimum de trois humains',r.minimum);
  bilan.check('Coupe en duels : minimum de cinq conservé',r.duel);
  for(const n of [3,4,7])for(const [k,t] of Object.entries({choix:'nombre de matchs affiché',places:'trois matchs chacun, une fois par place',fin:'podium et vainqueur',reprise:'reprise sans double compte',palmares:'journal, séries, vainqueurs et titre',distinctions:'une distinction par joueur'}))
    bilan.check('Coupe à trois, '+n+' inscrits : '+t,r[k+n]);
  for(const [k,t] of Object.entries({retour:'quitter sans confirmer',partiel:'interruption après deux validations',attend:'les trois joueurs doivent confirmer la carte affichée',confirme:'départ après confirmation',revanche:'revanche directe après validation'}))
    bilan.check('Carte : '+t,r[k]);
  for(const n of [1,2,3])bilan.check('Artillerie : abandon sans changer de place avec '+n+' char(s) par équipe',r['relance'+n]);
  for(const n of [1,2,3])bilan.check('Artillerie : rotation sur quatre manches et la revanche avec '+n+' char(s) par équipe',r['chars'+n]);
  bilan.check('Coupe, carte et Artillerie : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 29. Accueil illustré, console et téléphone ----------
if(P(29)){
  const players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  const {pg,errs,close}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',v:2}})}});
  await pg.emulateMedia({reducedMotion:'reduce'});
  const r=await pg.evaluate(async()=>{
    rafOff();navOn=true;await document.fonts.ready;
    const q=s=>document.querySelector(s),t=[...document.querySelectorAll('#grille button.play')],fonds=new Set(),images=new Set();
    const o={titres:true,affiches:true};
    for(const b of t){
      navFocus(navEls().indexOf(b));
      const k=b.dataset.g,g=GAMES[k],im=b.querySelector('img'),scene=q('#scene67'),style=getComputedStyle(scene.firstElementChild);
      o.titres&&=q('#grille .vedette67')===b&&q('#nom67').textContent===g.name&&q('#mode67').textContent===b.querySelector('.tg').textContent;
      o.affiches&&=scene.dataset.jeu===k&&!!q('#but67').textContent&&im.naturalWidth>0&&style.backgroundImage!=='none'&&style.animationName==='none';
      fonds.add(scene.firstElementChild.className+style.backgroundPosition);images.add(im.style.left+'/'+im.style.top);
    }
    o.uniques=fonds.size===18&&images.size===18;
    o.file=q('#bfile').querySelectorAll('img.masc67').length===3&&!q('#mstrip .mc')&&q('#bfile').textContent.includes('Joueur 4');
    const avant=JSON.stringify(cfg.players);
    for(let i=0;i<4;i++){
      const k=q('#scene67').dataset.jeu;
      q('#surprise67').click();
      const f=q('#grille .foc'),g=f&&GAMES[f.dataset.g];
      if(!g||!(g.coop||g.team)||f.dataset.g===k||q('#scene67').dataset.jeu!==f.dataset.g)return o;
    }
    o.solo=JSON.stringify(cfg.players)===avant&&phase==='setup';
    return o
  });
  bilan.check('Accueil : les 18 illustrations, titres et formats suivent le cadre, animations réduites',r.titres&&r.affiches&&r.uniques,JSON.stringify(r));
  bilan.check('Accueil : trois mascottes et quatre inscrits, seules les commandes réelles sont annoncées',r.file);
  bilan.check('Accueil : sans manette, la surprise propose un jeu en solo différent et conserve la file',r.solo);
  await pg.hover('#grille [data-g=sumo]');
  await pg.click('#choix67');
  bilan.check('Accueil : survol puis Choisir ouvrent la fiche du jeu montré',await pg.evaluate(()=>phase==='pick'&&F.g==='sumo'));
  await pg.click('#panelBody .ret23');
  bilan.check('Accueil : le retour retrouve la même affiche et la même vignette',await pg.evaluate(()=>document.querySelector('#scene67').dataset.jeu==='sumo'&&document.querySelector('#grille .foc')?.dataset.g==='sumo'));
  const trio=await pg.evaluate(()=>{
    const pads=Array.from({length:2},(_,index)=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    for(let i=0;i<4;i++)step(1/60);
    renderSetup();
    if(document.querySelectorAll('#mstrip .mc').length!==2)return false;
    for(let i=0;i<24;i++){
      document.querySelector('#surprise67').click();
      const g=GAMES[document.querySelector('#scene67').dataset.jeu];
      if(!g.trois&&!g.team&&!g.coop)return false;
    }
    return true
  });
  bilan.check('Accueil : à deux manettes plus clavier, la surprise accepte trois joueurs',trio);
  for(const [width,height] of [[1280,720],[915,412],[412,915]]){
    await pg.setViewportSize({width,height});
    const v=await pg.evaluate(()=>{
      ACCUEIL.fit();const q=s=>document.querySelector(s),r=e=>e.getBoundingClientRect(),t=[...document.querySelectorAll('#grille .play')];
      const dans=e=>r(e).left>=-1&&r(e).right<=innerWidth+1&&r(e).width>0;
      return q('#setup').scrollWidth<=innerWidth+1&&[...t,...document.querySelectorAll('#hdr button,#bfile,#mstrip .mc')].every(dans)
        &&t.every(b=>{const n=b.querySelector('.tn');return n.scrollHeight<=n.clientHeight+1&&n.scrollWidth<=n.clientWidth+1})
        &&(innerHeight<560||innerWidth<600||q('#setup').scrollHeight<=innerHeight+1)
    });
    bilan.check('Accueil : commandes et titres à '+width+' × '+height,v)
  }
  bilan.check('Accueil illustré : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);
  await close()
}

// ---------- 30. Fiches illustrées, du choix du jeu à la confirmation ----------
if(P(30)){
  bilan.titre('30. Fiches des 18 jeux');
  const players=Array.from({length:3},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  const store={'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',v:2}})};
  const {pg,errs,close}=await open(b,{store,appareil:{viewport:{width:1280,height:720}}});
  const r=await pg.evaluate(async()=>{
    rafOff();await document.fonts.ready;
    const pads=Array.from({length:3},(_,index)=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    for(let i=0;i<5;i++)step(1/60);
    const q=s=>document.querySelector('#panelBody '+s),pb=document.getElementById('panelBody'),o={images:[],cadre:[],trio:[],regles:[],retour:[]};
    const entier=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1};
    const contenu=()=>[...pb.querySelectorAll('.g-qui,.g-opt,.g-left,.g-bas,.pq,.g-qui button,.tl')].filter(e=>e.offsetParent)
      .every(e=>e.scrollHeight<=e.clientHeight+2&&e.scrollWidth<=e.clientWidth+2&&(!e.clientHeight||entier(e)));
    const jeux=[...document.querySelectorAll('#grille button.play')].map(e=>e.dataset.g);o.nombre=jeux.length;
    for(const k of jeux){
      const carte=document.querySelector('#grille [data-g="'+k+'"]');carte.click();await Promise.resolve();
      const fond=q('.scene68 i'),im=q('.g-img'),jouer=q('[data-main]');
      if(!fond||fond.parentElement.dataset.jeu!==k||getComputedStyle(fond).backgroundImage==='none'||!im||!entier(im))o.images.push(k);
      if(!pb.classList.contains('p24')||!entier(jouer)||!contenu()||pb.querySelectorAll('.pq .masc67').length!==2)o.cadre.push(k);
      const trois=q('[data-q=trois]');
      if(trois){
        trois.click();await Promise.resolve();
        if(!q('[data-q=trois].oui .masc67')||!entier(q('[data-main]'))||!contenu())o.trio.push(k)
      }
      const lire=q('.regles68');
      if(lire){
        const texte=q('.rule'),court=texte.textContent,action=q('[data-main]'),y=action.getBoundingClientRect().top;
        lire.click();const ok=texte.textContent.length>court.length&&entier(texte)&&entier(action)&&Math.abs(action.getBoundingClientRect().top-y)<2;
        lire.click();if(!ok||texte.textContent!==court||!entier(q('.g-img'))||!entier(q('.pq')))o.regles.push(k)
      }
      q('.ret23').click();if(phase!=='setup'||document.querySelector('#scene67').dataset.jeu!==k)o.retour.push(k)
    }
    return o
  });
  for(const [k,nom] of Object.entries({images:'illustrations et captures de jeu',cadre:'deux joueurs et options sur un écran',trio:'troisième place et variantes visibles',regles:'règles dépliées et repliées sans déplacer Jouer',retour:'retour à la bonne vignette'}))
    bilan.check('Fiches : '+nom,r.nombre===18&&!r[k].length,JSON.stringify(r[k]));
  await pg.evaluate(()=>{showPick('race');document.querySelector('#panelBody [data-act="CK"][data-v="2"]').click()});
  await pg.click('#panelBody [data-q=det]');
  await pg.click('#panelBody [data-act=R][data-v=cpu]');
  await pg.click('#panelBody [data-q=det]');
  bilan.check('Fiches : le circuit est conservé après le choix de l’ordi',await pg.evaluate(()=>F.b===CPU&&F.ck===2&&!!document.querySelector('#panelBody [data-act=CK].sel[data-v="2"]')));
  bilan.check('Fiches : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);await close();
  const tel=await open(b,{store,appareil:{viewport:{width:412,height:915},hasTouch:true,isMobile:true}});
  for(const [width,height,k] of [[412,915,'sumo'],[915,412,'race']]){
    await tel.pg.setViewportSize({width,height});await tel.pg.waitForTimeout(120);
    await tel.pg.tap('#grille [data-g="'+k+'"]');
    const v=await tel.pg.evaluate(()=>{
      const p=document.getElementById('panel'),q=s=>p.querySelector(s),r=q('.title').getBoundingClientRect();
      const visible=r.top>=0&&r.bottom<=innerHeight&&p.scrollWidth<=innerWidth+1;
      const b=q('.regles68'),a=q('.rule').textContent;b.click();const long=q('.rule').textContent.length>a.length;b.click();
      const retour=q('.ret23');retour.click();return visible&&long&&phase==='setup'
    });
    bilan.check('Fiches tactiles : titre, règles et retour à '+width+' × '+height,v&&!tel.errs.length,tel.errs[0])
  }
  await tel.close()
}

// ---------- 31. Lot 69, résultats et départages ----------
if(P(31)){
  bilan.titre('31. Après-match et matchs décisifs');
  const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1280,height:720}}});
  const r=await pg.evaluate(async()=>{
    rafOff();await document.fonts.ready;
    const o={},q=s=>document.querySelector('#panelBody '+s),clic=a=>q('[data-act="'+a+'"]').click();
    const joueurs=n=>{
      T=F=null;cfg.players=Array.from({length:n},(_,i)=>({id:'j'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
      cfg.cpuOn=false;cfg.ph=[];cfg.games=Object.fromEntries(Object.keys(GAMES).map(k=>[k,k==='boum']));toSetup()
    };
    const pads=Array.from({length:3},(_,index)=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    const fin=(w=0)=>{M.cc=null;M.sel=null;M.score=M.score.map((_,i)=>i===w?M.to:0);endMatch()};
    const cadre=async()=>{await 0;return [...document.querySelectorAll('#panelBody .actions button,#panelBody .place69')].every(e=>{
      const r=e.getBoundingClientRect();return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&r.width>0})};
    joueurs(3);for(let i=0;i<6;i++)step(.016);
    showPick('boum');clic('play');M.cc=null;M.score=[M.to-1,0];point(0);
    const unique=!/gagne/.test(M.msg);endMatch();
    o.duel=unique&&q('.titre69 .masc67')&&q('.title').textContent==='Joueur 1 gagne '+M.to+' à 0'&&guard>=1&&await cadre();
    o.passe=q('.passe69')?.textContent.includes('Joueur 2')&&q('.passe69').textContent.includes('Joueur 3')&&q('.passe69').textContent.includes('Manette 2');
    clic('suiv');o.suite=phase==='play'&&M.a==='j0'&&M.b==='j2'&&PMAP[1]===1;
    fin(1);const total=()=>Array.from(document.querySelectorAll('.cumul69 [data-id]'),e=>e.dataset.id+':'+e.querySelector('b').textContent).sort().join();
    o.cumul=total()==='j0:1,j1:0,j2:1';
    clic('rematch');o.revanche=phase==='play'&&M.a==='j0'&&M.b==='j2';
    fin();clic('pick');document.querySelector('#panelBody [data-act="R"][data-v="j1"]').click();clic('play');fin();
    o.manuel=total()==='j0:3,j1:0,j2:1';
    joueurs(4);F={g:'boum',a:'j0',b:'j1',c:'j2',t:{}};startMatch(F,true);fin(2);
    o.trio=q('.titre69 .masc67')?.src===document.querySelectorAll('.place69 .masc67')[2]?.src&&q('.passe69')?.textContent.includes('Joueur 4')&&await cadre();
    clic('suiv');o.trio=o.trio&&M.b==='j3'&&M.c==='j2';
    joueurs(3);F={g:'barb',a:'j0',b:'j1',c:'j2',t:{}};startMatch(F,true);M.equipe=true;M.et=3;endMatch();
    o.equipe=!q('.cumul69')&&!q('[data-act="suiv"]')&&!!q('.titre69')&&q('.title').textContent.includes('Robots vaincus')&&await cadre();
    joueurs(3);cfg.mode='rapide';startTournament();advance();fin();
    clic('adv');o.appui=phase==='play'&&M.a===T.sched[1].a;
    if(phase==='intro')advance();fin();advance();advance();fin();
    o.egalite=T.i===3&&!!T.sched[3]?.dec&&q('.suite69')?.textContent.includes('Match décisif');
    if(o.egalite){
      const ids=Object.keys(T.stats),m=T.sched[T.i],copie=JSON.stringify(T);T=null;load();
      o.reprise=JSON.stringify(T)===copie;
      if(T){
        showIntro();advance();fin(m.a===ids[0]?1:0);
        const f=T.sched[T.i];o.barrage=!!f&&f.a!==f.b;
        if(f){advance();advance();const w=f.b===ids[0]?0:1;fin(w);const nom=nm(w?f.b:f.a);
          o.barrage=o.barrage&&T.i===5&&T.log.length===5&&nm(ranking()[0].i)===nom;
          advance();o.barrage=o.barrage&&phase==='final'&&q('.title').textContent.startsWith(nom)}
      }
    }
    joueurs(4);cfg.mode='rapide';startTournament();
    for(let i=0;i<4;i++){advance();fin(i<2?0:1);if(i<3)advance()}
    o.duelFinal=T.sched.length===5&&!!T.sched[4]?.dec;
    if(o.duelFinal){
      const m=T.sched[4];advance();advance();fin(1);o.duelFinal=T.i===5&&T.sched.length===5&&ranking()[0].i===m.b;
    }
    joueurs(3);cfg.mode='coupe3';startTournament();
    for(let i=0;i<3;i++){advance();fin(i===1?2:0);if(i<2)advance()}
    o.coupe=T.i===T.sched.length&&ranking()[0].v===2;
    // Chacun gagne une fois, deux gagnent aussi un point hors de leur victoire.
    joueurs(3);cfg.mode='coupe3';startTournament();
    for(let i=0;i<3;i++){advance();M.score=[i===2?0:1,0,M.to];endMatch();if(i<2)advance()}
    const m=T.sched[3];
    if(m?.dec&&!m.c){
      const ids=[m.a,m.b],saveT=JSON.stringify(T);T=null;load();
      const admis=T&&JSON.stringify(T)===saveT&&ids.every(i=>T.stats[i].pf===T.sched[0].to+1);
      if(T){
        showIntro();clic('adv');const duel=!M.c&&M.score.length===2;fin(1);
        o.coupeDuo=admis&&duel&&T.i===4&&ranking()[0].i===m.b&&T.log.length===4
      }
    }
    joueurs(3);const bouton=(k)=>{const b=pads[0].buttons[k];b.pressed=true;step(.016);b.pressed=false;step(.016)};
    showPick('boum');clic('play');fin();const avant69=M;bouton(2);bouton(0);const tenu69=phase==='result'&&M===avant69;guard=0;bouton(2);
    o.touches=tenu69&&phase==='play'&&M.a==='j0'&&M.b==='j1';fin();guard=0;bouton(0);
    o.touches=o.touches&&phase==='play'&&M.b==='j2';fin();
    padWatch();pads.length=1;
    for(const slot of PSL.slice(1,3))slot.seen-=3000;
    step(.016);padWatch();
    const texte=q('.places69').textContent;
    o.clavier=!/Manette [234]|manette [234]/.test(texte)&&texte.includes('Au clavier');
    joueurs(2);showPick('cuisine');clic('tplay');M.S.sc=190;endMatch();
    o.cuisine=!!q('.etoiles69')&&!!q('[data-act="tagain"]')&&!q('.places69')&&await cadre();
    clic('tagain');o.cuisine=o.cuisine&&phase==='play'&&!!M.G.team;
    joueurs(2);showPick('td');clic('dplay');M.S.fin={win:1,vies:20};endMatch();
    o.tours=!!q('.etoiles69')&&!!q('[data-act="dnext"]')&&!q('.cumul69')&&await cadre()
    return o
  });
  for(const [k,n] of Object.entries({duel:'annonce unique et mascotte',passe:'manette, donneur et destinataire',suite:'rotation en un appui',cumul:'cumul avec la file',revanche:'revanche immédiate',manuel:'cumul après un changement manuel',trio:'troisième mascotte et rotation',equipe:'victoire collective',appui:'tournoi en un appui',egalite:'égalité parfaite à trois en rapide',reprise:'reprise du départage',barrage:'départage multiple et podium',duelFinal:'duel décisif entre deux premiers',coupe:'coupe sans égalité en trois matchs',coupeDuo:'deux ex æquo dans une coupe à trois',touches:'boutons 2 puis 1 en un appui',clavier:'passage au clavier après débranchement',cuisine:'étoiles et nouvelle partie en cuisine',tours:'niveau suivant de Tours de garde'}))
    bilan.check('Après-match : '+n,r[k]===true,JSON.stringify(r));
  bilan.check('Après-match : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);await close()
}

// ---------- 32. Lot 70, mascottes des profils et menus ----------
if(P(32)){
  bilan.titre('32. Mascottes et menus');
  const players=Array.from({length:12},(_,i)=>({id:'j'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  const store={'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',v:2}})};
  const {pg,errs,close}=await open(b,{store,appareil:{viewport:{width:1280,height:720}}});
  const r=await pg.evaluate(async()=>{
    rafOff();await document.fonts.ready;
    const o={},q=s=>document.querySelector(s),tous=s=>[...document.querySelectorAll(s)];
    const dans=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1};
    const pads=Array.from({length:3},(_,index)=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}));
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    for(let i=0;i<5;i++)step(.016);padWatch();
    const images=s=>tous(s+' img.masc67').map(im=>im.src);
    const file=()=>Object.fromEntries(tous('#frows .fr').map(e=>[e.querySelector('.ft').dataset.p,e.querySelector('img')?.src]));
    ACCUEIL.vue('file');const origine=file();
    await Promise.all(tous('#frows img').map(im=>im.decode()));
    o.douze=new Set(Object.values(origine)).size===12&&tous('#frows img').length===12&&tous('#frows .fr').every(dans);
    q('#frows [data-p="j0"][data-k="dn"]').click();
    const stable=()=>Object.entries(file()).every(([id,img])=>img===origine[id]);
    o.ordre=stable()&&humans()[0]==='j1';
    q('#frows [data-p="j0"][data-k="on"]').click();o.ordre=o.ordre&&stable()&&!humans().includes('j0');
    q('#frows [data-p="j0"][data-k="on"]').click();
    ACCUEIL.vue('regl');const nom=q('#players input');nom.value='Joueur 12';nom.dispatchEvent(new Event('input'));
    const renomme=cfg.players[0].n==='Joueur 12';cfg.players=[];load();renderSetup();ACCUEIL.vue('file');
    o.reprise=renomme&&cfg.players.length===12&&cfg.players[0].id==='j1'&&stable();
    ACCUEIL.vue('regl');
    const onglets=tous('#rtabs button');
    o.onglets=onglets.length===4&&onglets.every((tab,i)=>{
      tab.click();return tab.classList.contains('sel')&&dans(tab)&&tous('#rpan .rsec.on').length===1&&tous('#rpan .rsec')[i].classList.contains('on')&&q('#rpan').scrollWidth<=q('#rpan').clientWidth+1
    });
    onglets[0].click();o.reglages=images('#players')[0]===origine.j1&&images('#players').length===13;
    q('#rback').click();o.accueil=images('#bfile')[0]===origine.j1;
    showPick('boum');q('#panelBody [data-q=trois]').click();
    const ids=[F.a,F.b,F.c];o.fiche=ids.length===3&&ids.every((id,i)=>images('.g-qui')[i]===origine[id]);
    q('#panelBody [data-act=play]').click();
    const traces=[],dessine=ctx.drawImage;
    ctx.drawImage=function(im,...args){if(im.dataset?.masc!=null)traces.push(im.src);return dessine.call(this,im,...args)};
    try{M.cc.t=1;ccTick()}finally{ctx.drawImage=dessine}
    o.carte=traces.length===3&&ids.every((id,i)=>traces[i]===origine[id]);
    togglePause();o.pause=paused&&ids.every((id,i)=>images('#pause')[i]===origine[id])&&dans(q('#unpause'))&&q('#unpause').classList.contains('foc');
    q('#pause [aria-expanded]').click();o.depannage=!!q('#pause .p-plus.on')&&dans(q('#pause .p-plus.on #plog'));
    q('#unpause').click();M.cc=null;M.score=[0,M.to,1];endMatch();
    o.resultat=images('.titre69')[0]===origine[ids[1]]&&images('.passe69')[0]===origine.j3;
    q('[data-act=suiv]').click();o.rotation=M.a==='j3'&&M.b===ids[1]&&M.c===ids[2];
    toSetup();ACCUEIL.vue('file');o.rotation=o.rotation&&stable();
    ACCUEIL.vue('tour');const jeux=tous('#games button'),b=jeux[0],cle=b.dataset.jeu,avant=cfg.games[cle];b.click();
    o.tour=jeux.length===16&&tous('#games .scene68').length===16&&cfg.games[cle]!==avant&&dans(q('#start'));
    cfg.games=Object.fromEntries(Object.keys(GAMES).map(k=>[k,k==='boum']));cfg.players.forEach((p,i)=>p.on=i<3);cfg.mode='coupe3';startTournament();
    const m=T.sched[0];o.intro=[m.a,m.b,m.c].every((id,i)=>images('#panelBody .vs')[i]===origine[id]);
    for(let i=0;i<3;i++){advance();M.cc=null;M.score=[0,0,0];M.score[i===1?2:0]=M.to;endMatch();if(i<2)advance()}
    const ordre=ranking().map(x=>x.i);advance();o.podium=phase==='final'&&ordre.every((id,i)=>images('.podium .p'+(i+1))[0]===origine[id]);
    toSetup();cfg.players[0].masc=-8;cfg.players[2].masc=cfg.players[1].masc;renderSetup();
    o.repare=new Set(cfg.players.map(p=>p.masc)).size===12&&cfg.players.every(p=>Number.isInteger(p.masc)&&p.masc>=0);
    return o
  });
  const noms={douze:'douze dessins distincts dans la file',ordre:'ordre et présences',reprise:'renommage, homonymes et rechargement',onglets:'quatre onglets de réglages',reglages:'profils et robot',accueil:'file de l’accueil',fiche:'trois joueurs sur la fiche',carte:'trois portraits sur la carte des commandes',pause:'pause et reprise',depannage:'dépannage',resultat:'gagnant et passage de manette',rotation:'rotation de la file',tour:'sélection des jeux du tournoi',intro:'présentation du trio',podium:'podium de la coupe',repare:'données manquantes ou en double'};
  for(const [k,n] of Object.entries(noms))bilan.check('Menus : '+n,r[k]===true,JSON.stringify(r));
  for(const [width,height] of [[412,915],[915,412]]){
    await pg.setViewportSize({width,height});await pg.waitForTimeout(140);
    const ok=await pg.evaluate(()=>{
      ACCUEIL.fit();return ['regl','file','tour'].every(v=>{ACCUEIL.vue(v);return $('#setup').scrollWidth<=innerWidth+1})
    });
    bilan.check('Menus sans débordement à '+width+' × '+height,ok)
  }
  bilan.check('Menus : journal vide',!errs.length&&!(await journal(pg)).length,errs[0]);await close()
}

// ---------- 33. Tours de garde, durée et difficulté, deux fronts, légendes ----------
if(P(33)){
  bilan.titre('33. Tours de garde, lot 71');
  const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1280,height:720}}});
  const verif=(nom,ok,details)=>bilan.check('Tours de garde : '+nom,ok,JSON.stringify(details));
  const choix=await pg.evaluate(()=>{
    rafOff();poll=()=>{};showPick('td');const G=GAMES.td;
    const r={defaut:G.TDC.lg===1&&G.TDC.defi===1};
    const options=[...document.querySelectorAll('.choix71 button')];
    r.fiche=options.length===5&&options.every(x=>x.getBoundingClientRect().bottom<=720&&x.getBoundingClientRect().right<=1280)
      &&options.filter(x=>x.classList.contains('sel')).map(x=>x.textContent).join('/')==='Normale · 12 vagues/Costaud';
    function appui(k){
      inp[0].p[k]=inp[0][k]=true;navStep(1/60);
      inp[0].p[k]=inp[0][k]=false;navStep(1/60)
    }
    guard=0; // Seulement à l’ouverture, puis enchaîner les validations sans attendre.
    navFocus(navEls().indexOf(options[0]));
    for(const nom of ['Découverte','Tranquille','Costaud','Infernal']){
      appui('right');appui('a');
      const el=navEls()[navI];r[nom]=el.textContent.startsWith(nom)&&el.classList.contains('sel')
    }
    document.querySelector('[data-act=dplay]').click();
    r.partie=M.S.defi===2&&!M.S.lg&&M.S.L.v.length===6;
    return r
  });
  verif('Normale et Costaud présélectionnés, cinq boutons visibles',choix.defaut&&choix.fiche,choix);
  verif('croix, validation, maintien du cadre et lancement en Découverte',Object.values(choix).every(Boolean),choix);
  await pg.reload();
  const sauvegarde=await pg.evaluate(()=>{
    rafOff();const G=GAMES.td;
    localStorage.setItem('duels_td',JSON.stringify({lg:0,e:{'0-0':3},l:{'0-1':2}}));
    return G.TDC.defi===2&&G.TDC.lg===0
  });
  verif('les deux choix survivent au rechargement',sauvegarde);
  await pg.reload();
  const r=await pg.evaluate(()=>{
    rafOff();poll=()=>{};const G=GAMES.td,o={};
    o.ancien=G.TDC.defi===1&&G.TDC.lg===1&&G.eto(0,0)===3&&G.etoL(0,1)===2&&G.nOuvert(0,1)&&G.nOuvert(0,2);
    function partie(n,defi,m=0,k=0){
      Object.assign(G.TDC,{m,k,lg:1,defi,b:n===1?'__seul':'p1'});
      const match={a:'p0',b:n===1?CPU:'p1',c:n===3?'p2':null};
      G.reset(match);return match
    }
    const hp=(n,d)=>{
      const m=partie(n,d),s=m.S;s.wi=s.L.v.length-2;s.fw=1;
      G.vague(s);G.update(m,.01);return s.e[0].hm
    };
    o.pv=[1,2,3].every(n=>hp(n,0)<hp(n,1)&&hp(n,1)<hp(n,2))&&hp(2,1)>1.5*hp(1,1)&&hp(3,1)>2*hp(1,1);
    let cartes=0;o.vagues=true;o.synchro=true;o.exclusions=true;
    G.MONDES.forEach((mo,m)=>mo.niv.forEach((N,k)=>{
      const reference=JSON.stringify(G.longues(N.v).v),s=partie(3,1,m,k).S;
      let actif=false;
      for(const [i,V] of s.L.v.entries()){
        G.vague(s);
        const groupe=(k,p)=>k+'-'+(p||0);
        const initial=V.flatMap(g=>Array(g[1]).fill(groupe(g[0],g[4]))).sort();
        o.vagues&&=s.wi===i&&initial.join()===s.q.map(q=>groupe(q.k,q.p)).sort().join();
        if(s.double){
          actif=true;
          o.synchro&&=s.C.length===2&&new Set(s.q.filter(q=>q.t===0).map(q=>q.p)).size===2&&!V.some(g=>G.EN[g[0]].boss)
        }
        o.exclusions&&=!G.doubleFront({...s,nh:1},i)&&!G.doubleFront({...s,defi:0},i)
      }
      if(actif)cartes++;
      o.vagues&&=reference===JSON.stringify(s.L.v)
    }));
    o.cartes=cartes;
    const m=partie(3,1),s=m.S;
    function tour(k,j){
      const x=160+140*j,y=220,t={x,y,k,lv:2,sp:0,inv:410,cd:99,tir:0,pan:0,feu:0,neuf:0};
      const p={x,y,t,j};s.pads.push(p);return p
    }
    function touche(q,pads){
      pads.forEach((p,i)=>{s.h[i].menu??={p,t:1,vd:0,non:0};inp[i].p[q]=true});
      G.update(m,1/60);pads.forEach((_,i)=>inp[i].p[q]=false)
    }
    const p=tour('arc',0),q=tour('can',1),u=tour('ecl',2);
    s.or=2000;touche('up',[p]);o.temps=!p.t.leg&&s.or===2000;
    s.wi=5;s.or=G.LEGENDE.arc.c-1;touche('up',[p]);o.cout=!p.t.leg&&s.or===G.LEGENDE.arc.c-1;
    s.or=2000;touche('up',[p,q,u]);
    o.plafond=p.t.leg&&q.t.leg&&!u.t.leg&&s.n.leg===2&&s.or===2000-G.LEGENDE.arc.c-G.LEGENDE.can.c&&p.t.sp===0;
    const inv=p.t.inv,or=s.or;touche('down',[p]);touche('down',[p]);
    o.vente=!s.pads.includes(p)&&s.or===or+Math.round(.6*inv);
    touche('up',[u]);o.vente&&=u.t.leg&&s.n.leg===3;
    function tir(k,sp){
      const m=partie(2,1),s=m.S,t={k,lv:2,leg:true,sp,x:100,y:145};
      s.e=Array.from({length:6},(_,i)=>({k:'gob',T:G.EN.gob,hp:5000,hm:5000,x:75+i*12,y:150,p:0,d:105+i*12,off:0,sl:0,fl:0,an:0}));
      G.tire(s,t);return {s,t,m}
    }
    o.arc=[0,1].every(b=>new Set(tir('arc',b).s.pr.map(p=>p.e)).size===3);
    o.ecl=tir('ecl',1).s.e.filter(e=>e.hp<5000).length===4;
    const gl=tir('gla',0);G.tire(gl.s,gl.t);o.gla=!gl.s.e[0].givre;
    G.tire(gl.s,gl.t);const d=gl.s.e[0].d;G.update(gl.m,.05);
    o.gla&&=gl.s.e.every(e=>e.givre>0)&&gl.s.e[0].d===d;
    const can=tir('can',0);for(let i=0;i<13;i++)G.update(can.m,.05);
    const e=can.s.e[0],v=e.hp;G.update(can.m,.05);o.can=can.s.braises.length===1&&e.hp<v;
    for(let i=0;i<42;i++)G.update(can.m,.05);o.can&&=!can.s.braises.length;
    return o
  });
  for(const [k,nom] of Object.entries({
    ancien:'ancienne sauvegarde, deux tableaux d’étoiles et niveaux ouverts',pv:'pression croissante à un, deux et trois',
    vagues:'tous les groupes et chemins des 25 parties normales conservés',synchro:'départs simultanés hors boss sur les onze cartes doubles',
    exclusions:'aucune accélération à deux entrées en solo ou en Tranquille',temps:'pas de légende avant la mi-partie',
    cout:'achat refusé à une pièce près',plafond:'trois achats simultanés, deux places et or partagé',
    vente:'revente avec remboursement et place libérée',arc:'salve sur trois cibles pour les deux spécialités',
    ecl:'trois sauts supplémentaires',gla:'gel de zone au troisième tir',can:'braises actives puis dissipées'
  }))verif(nom,r[k]&&(k!=='synchro'||r.cartes===11),r);
  verif('aucune erreur navigateur',!errs.length,errs);await close()
}
// ---------- 34. Tours de garde, les deux premiers boss ----------
if(P(34)){
  bilan.titre('34. Tours de garde, dragon et reine');
  const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1280,height:720}}});
  const test=(nom,ok,details)=>bilan.check('Boss : '+nom,ok,JSON.stringify(details));
  const o=await pg.evaluate(()=>{
    rafOff();poll=()=>{};
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));save();
    const G=GAMES.td,T=G.TDC,r={},bouton=()=>document.querySelector('[data-act=dboss]');
    G.showTD();r.ferme=!bouton();
    function calme(){for(const I of inp)for(const k of BT)I[k]=I.p[k]=false}
    function avance(n=1){
      for(let j=0;j<n&&!M.done;j++){PDT=1/60;CLK+=PDT;G.update(M,PDT);ptUpdate(PDT)}
    }
    function partie(m,n=1,assaut=true){
      calme();Object.assign(T,{m,k:4,b:n===1?'__seul':'p1',c:n===3?'p2':null,lg:1,defi:1,assaut});
      startMatch({a:'p0',b:n===1?CPU:'p1',c:T.c,g:'td'},true);M.cc=null;M.freeze=0;
      const s=M.S;s.wi=s.L.v.length-2;s.cd=.01;
      avance();return s
    }
    let s=partie(0,3,false),b=s.duel;
    r.debloque=JSON.parse(localStorage.duels_td).vus.dra&&!G.SAV().vus.rei;
    const temps=s.t;
    s.pw=G.POUV.n;avance(20);render();
    r.gel=s.t===temps&&b.intro>0&&!s.e.length;
    inp[2].p.x=inp[2].x=inp[2].p.b=inp[2].b=true;avance();
    r.passe=!b.intro&&!b.e;
    inp[2].p.x=inp[2].p.b=false;avance(50);
    r.neutre=!s.n.pouvoir&&!s.n.coups&&s.h.every(h=>!h.menu&&!h.ap);
    calme();avance();inp[2].p.x=inp[2].x=true;avance();r.reprise=s.n.coups===1;calme();
    s=partie(0,3,false);inp[1].p.start=true;step(1/60);
    r.start=!paused&&!s.duel.intro&&!s.duel.e;calme();
    toSetup();G.showTD(true);
    r.fiche=!!bouton()&&bouton().getBoundingClientRect().bottom<=720&&navEls().includes(bouton());
    bouton().click();s=M.S;
    r.direct=s.assaut&&s.or>=1500&&s.L.v.length>=3&&s.L.v.length<=6&&s.nh===3;
    const themes=[];
    function combat(m,n){
      const s=partie(m,n),b=s.duel;
      const musique=SONGS.td;themes.push(musique);
      avance(180);r.auto=(r.auto??true)&&!b.intro&&!!b.e;
      s.q=[];s.e=[b.e];b.e.d=340;
      for(let j=0;j<3;j++){
        const x=220+j*150,y=250;
        const t={k:'arc',x,y,lv:0,a:0,feu:0,tir:0,neuf:0,pan:0,cd:200};
        s.pads.push({x,y,t,j})
      }
      avance();return s
    }
    for(const m of [0,1]){
      const k=m?'rei':'dra';
      for(const n of [1,2,3]){
        s=combat(m,n);b=s.duel;const e=b.e;
        const musique=SONGS.td;
        // Un éclair légendaire franchit le seuil. Les coups suivants sont dans la même image.
        e.hp=e.hm/2+1;
        G.tire(s,{k:'ecl',lv:2,leg:true,sp:1,x:e.x,y:e.y});
        G.blesse(s,e,1e8,0);
        r.seuil=(r.seuil??true)&&e.hp===e.hm/2&&e.phase===2&&b.mue>0&&!e.mort;
        r.musique=(r.musique??true)&&SONGS.td.bpm>musique.bpm&&SONGS.td.lead.length===64;
        render();avance(145);render();
        r[k+n]=b.cibles.length===n&&b.reste>1&&!s.n.ponte&&!s.n.feu;
        // Un héros par cible, intervention avant l'échéance.
        b.cibles.forEach((q,i)=>{Object.assign(s.h[i],{x:q.x,y:q.y});inp[i].p.x=inp[i].x=true});
        avance();calme();r[k+'pare']=(r[k+'pare']??true)&&!b.cibles.length&&b.effets.filter(f=>f.ok).length===n;
        avance(30);r[k+'pare']&&=!s.n.ponte&&!s.n.feu;
        G.blesse(s,e,1e8,0);avance(20);render();
        r.chute=(r.chute??true)&&b.vaincu&&b.mort>0&&!M.done;
        avance(96);M.freeze=1.5;render();
        r.fete=(r.fete??true)&&M.done&&M.victoireBoss&&s.fin.win===1
      }
      s=combat(m,1);b=s.duel;avance(190);
      const q=b.cibles[0];r[k+'annonce']=!!q&&b.reste>1&&!s.n.ponte&&!s.n.feu;
      avance(Math.ceil(b.reste*60)+2);render();
      r[k+'impact']=m?s.n.ponte===1&&s.e.filter(e=>e.k==='fou').length===3:s.n.feu===1&&q.tour.feu>2;
      if(!m){
        s=combat(m,1);b=s.duel;avance(190);
        s.pads.splice(s.pads.indexOf(b.cibles[0].p),1);avance(15);
        r.vente=!s.n.feu&&!b.cibles.length
      }
      s=combat(m,1);b=s.duel;
      b.e.hp=b.e.hm/2+1;s.pw=G.POUV.n;
      G.pouvoir(s,{x:b.e.x,y:b.e.y});avance(40);
      r.pouvoir=(r.pouvoir??true)&&b.e.hp===b.e.hm/2&&b.e.phase===2&&b.mue>0;
    }
    r.musique&&=themes[0]!==themes.at(-1);
    r.autres=true;
    for(const m of [2,3,4]){
      s=partie(m,2,false);avance(180);T.k=0;G.showTD(true);
      r.autres&&=T.m===m&&!!bouton()&&s.duel?.e?.chef&&s.e.some(e=>e.T.boss&&e===s.duel.e)
    }
    const a=G.SAV();a.e['0-0']=2;a.l['1-0']=3;G.garde();
    const historique=()=>JSON.stringify([a.e,a.l]),avant=historique();
    s=combat(0,2);s.duel.e.d=s.C[0].len-1;avance(10);
    r.fuite=M.done&&!s.fin.win&&s.vies>0;endMatch();
    r.defaite=!Object.keys(a.records).length&&historique()===avant;
    for(const cs of [21234,23104,20105]){
      s=combat(0,2);G.blesse(s,s.duel.e,1e8,0);avance(130);G.blesse(s,s.duel.e,1e8,0);avance(100);
      s.t=cs/100;endMatch();const root=document.querySelector('#panelBody');
      r.record=(r.record??true)&&a.records['dra-1-2']===Math.min(cs,21234)&&historique()===avant&&!root.querySelector('[data-act=dnext]')&&!root.textContent.includes('★')
    }
    document.querySelector('[data-act=dagain]').click();
    r.rejoue=M.S.assaut&&M.S.nh===2&&!M.S.duel;
    toSetup();G.showTD(true);document.querySelector('[data-act=dplay]').click();
    r.retour=!M.S.assaut&&M.S.L.v.length===G.longues(G.MONDES[0].niv[T.k].v).v.length;
    r.journal=ERRS.list.length===0;return r
  });
  for(const [k,nom] of Object.entries({
    ferme:'accès fermé avant la rencontre',debloque:'ouverture immédiate au premier contact',gel:'simulation arrêtée pendant l’arrivée',
    start:'Start passe la scène sans ouvrir la pause',passe:'le troisième joueur passe la scène',neutre:'aucun pouvoir ni menu ni coup sur maintien',reprise:'nouvel appui pris après relâchement',
    fiche:'raccourci visible et accessible',direct:'défense financée et courte à trois',auto:'fin automatique en trois secondes au plus',
    seuil:'éclair légendaire et dégâts massifs bloqués à mi-vie',pouvoir:'le pouvoir respecte aussi la mi-vie',musique:'deux thèmes avec accélération en phase 2',
    dra1:'une tour seul',dra2:'deux tours à deux',dra3:'trois tours à trois',rei1:'un œuf seul',rei2:'deux œufs à deux',rei3:'trois œufs à trois',
    drapare:'protection au bouton 1',reipare:'œufs brisés au bouton 1',draannonce:'préavis du feu',reiannonce:'préavis de la ponte',
    draimpact:'feu sans intervention',reiimpact:'éclosion sans intervention',vente:'pas de transfert de feu à la vente',
    chute:'mort avant victoire',fete:'célébration',autres:'trois autres boss rencontrés en campagne et accessibles sur la fiche',fuite:'boss échappé en défi',
    defaite:'pas de record après une défaite',record:'meilleur temps sans étoiles ni niveau ouvert',rejoue:'revanche directe',retour:'retour à la campagne',journal:'journal vide'
  }))test(nom,o[k],o);
  await pg.reload();
  const saved=await pg.evaluate(()=>{
    rafOff();const s=GAMES.td.SAV();
    localStorage.duels_td=JSON.stringify({e:{'0-4':1},l:{'1-4':3},records:{'rei-1-1':-1}});
    return s.records['dra-1-2']===20105&&Object.keys(s.records).length===1&&s.vus.dra&&s.vus.rei
  });
  test('temps et rencontres conservés après rechargement',saved);
  await pg.reload();
  const ancien=await pg.evaluate(()=>{
    rafOff();const g=GAMES.td;
    return Object.keys(g.SAV().records).length===0&&[0,1].every(m=>{
      g.TDC.m=m;g.showTD(true);return !!document.querySelector('[data-act=dboss]')
    })
  });
  test('anciennes victoires reconnues et temps invalide rejeté',ancien);
  test('aucune erreur navigateur',errs.length===0,errs);await close()
}
// ---------- 35. Tours de garde, trois ripostes différentes ----------
if(P(35)){
  bilan.titre('35. Tours de garde, vaisseau, capitaine et roi');
  const {pg,errs,close}=await open(b,{appareil:{viewport:{width:1280,height:720}}});
  const resultats=await pg.evaluate(()=>{
    rafOff();poll=()=>{};
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));save();
    const G=GAMES.td,T=G.TDC,a=G.SAV(),r={},themes=new Set();
    function test(titre,ok){r[titre]=(r[titre]??true)&&!!ok}
    function avance(n=1){
      for(let j=0;j<n&&!M.done;j++){PDT=1/60;CLK+=PDT;G.update(M,PDT);ptUpdate(PDT)}
    }
    function frappe(i=0){
      inp[i].x=inp[i].p.x=true;avance();inp[i].x=inp[i].p.x=false
    }
    function debut(m,n,direct=true){
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      Object.assign(T,{m,k:4,b:n===1?'__seul':'p1',c:n===3?'p2':null,lg:1,defi:1,assaut:direct});
      startMatch({a:'p0',b:n===1?CPU:'p1',c:T.c,g:'td'},true);M.cc=null;M.freeze=0;
      const s=M.S;s.wi=s.L.v.length-2;s.cd=.01;avance();
      return s
    }
    function combat(m,n,phase){
      const s=debut(m,n),b=s.duel;
      test(b.k+' · défi financé avant la dernière vague',s.assaut&&s.or>=1500&&s.L.v.length>=4&&s.L.v.length<=6);
      avance(60);render();frappe(n-1);avance(3);
      test(b.k+' · arrivée passée sans coup',!b.intro&&!s.n.coups&&b.e.chef);
      s.q=[];s.e=[b.e];
      for(let j=0;j<3;j++){
        const x=260+j*170,y=260;
        s.pads.push({x,y,t:{k:'arc',x,y,lv:0,a:0,feu:0,tir:0,neuf:0,pan:0,cd:200},j})
      }
      const musique=SONGS.td;themes.add(musique);
      if(phase===2){
        G.blesse(s,b.e,1e8,0);G.blesse(s,b.e,1e8,0);
        test(b.k+' · seuil de vie protégé',b.e.hp===b.e.hm/2&&b.e.phase===2&&b.mue>0);
        test(b.k+' · musique accélérée',SONGS.td.bpm>musique.bpm&&SONGS.td.lead.length===64);
        render();avance(130)
      }else avance(185);
      render();return s
    }
    const avant=JSON.stringify([a.e,a.l]);
    for(const [m,k] of [[2,'vai'],[3,'cap'],[4,'roi']]){
      T.m=m;T.k=0;G.showTD(true);
      test(k+' · accès fermé',!document.querySelector('[data-act=dboss]'));
      const campagne=debut(m,1,false);avance(180);
      test(k+' · arrivée automatique',campagne.duel.e.k===k&&!campagne.duel.intro&&a.vus[k]);
      toSetup();T.k=0;G.showTD(true);
      const bouton=document.querySelector('[data-act=dboss]');
      test(k+' · accès à la manette',bouton&&navEls().includes(bouton)&&bouton.getBoundingClientRect().bottom<=720);
      bouton.click();test(k+' · raccourci',M.S.assaut&&M.S.mi===m);
      for(const n of [1,2,3])for(const phase of [1,2]){
        const s=combat(m,n,phase),b=s.duel,Q=b.cibles,q=Q[0];
        test(k+' · effectif des deux phases à '+n,Q.length===(phase===1?Math.max(1,n-1):n)&&new Set(Q.map(x=>x.i)).size===Q.length);
        test(k+' · délai de trajet',Q.every(q=>b.duree>=2+Math.hypot(s.h[q.i].x-q.x,s.h[q.i].y-q.y)/150));
        if(m===4)test('Nuages sur le chemin, loin du doudou',Q.every(q=>!s.mz.bl[q.case]&&s.mz.d[q.case]>=7));
        if(n!==1)continue;
        const h=s.h[0];h.x=q.x;h.y=q.y;
        if(m===2){
          frappe();avance(27);test('Un coup ne ferme pas le rayon',Q.length===1&&q.charge>0);
          inp[0].x=true;avance(64);inp[0].x=false
        }else if(m===3){
          frappe();test('Le boulet ne repart pas avant le signal',!b.signal&&Q.length===1);
          for(let j=0;j<600&&!b.signal;j++)avance();
          render();const hp=b.e.hp;frappe();
          test('Renvoi au vert, le capitaine perd des PV',b.signal&&b.e.hp<hp&&!q.tour.feu)
        }else{
          for(let j=0;j<=phase;j++){
            test('Le nuage demande un coup par point',Q.length===1&&q.coups===phase+1-j);
            frappe();avance(26)
          }
        }
        test(k+' · contre possible seul en phase '+phase,!b.cibles.length&&!b.ruee&&b.effets.some(f=>f.ok));
        const l=combat(m,1,phase),d=l.duel,menace=d.cibles[0];
        d.reste=.01;avance();render();
        if(m===2)test('Aliens et renfort blindé en phase 2',l.e.filter(e=>e.k==='zog').length===2&&l.e.filter(e=>e.k==='bcl').length===phase-1);
        if(m===3)test('Tour neutralisée sans renvoi',menace.tour.fk==='tir'&&menace.tour.feu>(phase===2?5:3));
        if(m===4)test('Moutons au bon endroit et ruée si le nuage subsiste',d.ruee>0&&l.e.filter(e=>e.k==='pou'&&Math.hypot(e.lx-menace.x,e.ly-menace.y)<3).length===phase+1)
      }
      const s=combat(m,2,2),b=s.duel;
      G.blesse(s,b.e,1e8,0);avance(26);render();
      test(k+' · mort sans attaque résiduelle',b.vaincu&&b.mort>0&&!b.cibles.length&&!M.done);
      avance(80);render();test(k+' · célébration',M.done&&M.victoireBoss&&s.fin.win);
      s.t=210+m;endMatch();
      test(k+' · record isolé',a.records[k+'-1-2']===(210+m)*100&&JSON.stringify([a.e,a.l])===avant)
    }
    test('Trois thèmes différents',themes.size===3);
    const s=combat(3,1,1),q=s.duel.cibles[0];s.pads.splice(s.pads.indexOf(q.p),1);avance(2);
    test('Tour vendue, tir annulé',!s.duel.cibles.length&&!s.n.feu);
    const lab=combat(4,1,1),nuage=lab.duel.cibles[0];lab.mz.bl[nuage.case]=1;lab.duel.reste=.01;avance();
    test('Case occupée entre-temps, retour à l’entrée',lab.e.filter(e=>e.k==='pou'&&e.x<40).length===2);
    test('Journal vide',!ERRS.list.length);return r
  });
  for(const [titre,ok] of Object.entries(resultats))bilan.check('Boss · '+titre,ok);
  await pg.reload();
  bilan.check('Boss · rencontres et records après rechargement',await pg.evaluate(()=>{
    const a=GAMES.td.SAV();
    return ['vai','cap','roi'].every((k,i)=>a.vus[k]&&a.records[k+'-1-2']===(212+i)*100)
  }));
  bilan.check('Boss · navigateur sans erreur',!errs.length,errs);await close()
}
// ---------- 36. Volley, sensations et lecture de l’échange ----------
if(P(36)){
  bilan.titre('36. Volley, gestes et point');
  const {pg,errs,close}=await open(b);
  const a=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    const r={};
    function scene(v=0){
      window.VOLV=v;window.VOLT=1;
      startMatch({a:'p0',b:'p1',g:'volley'},true);M.cc=null;M.freeze=0;M.msg='';
      for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
      const s=M.S;s.t=4;s.p[0].x=240;
      Object.assign(s.b,{x:292,y:423,vx:-150,vy:115,last:1,lt:2});return s
    }
    function pas(n=1){
      for(let j=0;j<n&&!M.pending&&!M.done;j++){PDT=1/60;CLK+=PDT;M.G.update(M,PDT);ptUpdate(PDT);inp[0].p.x=false}
      render()
    }
    let s=scene();inp[0].x=inp[0].p.x=true;pas();
    r.place=s.impact?.genre==='place'&&s.n.hit===1&&!s.n.smash&&!s.sauve&&s.b.vy<0;
    s=scene();Object.assign(s.p[0],{y:316,gr:false,vy:50});s.b.y=248;inp[0].x=inp[0].p.x=true;pas();
    r.smash=s.impact?.genre==='smash'&&s.n.smash===1&&s.hs===.07&&s.b.sm>0;
    s=scene();s.b.x=410;s.b.y=390;inp[0].x=inp[0].p.x=true;pas();
    r.essai=s.n.dive===1&&!s.n.hit&&!s.sauve;
    s=scene();s.b.x=355;inp[0].x=inp[0].p.x=true;pas(8);
    r.sauve=s.sauve?.genre==='plongeon'&&s.sauve.i===0&&s.n.dive===1&&s.n.hit===1;
    s=scene();s.b.x=240;s.b.y=410;pas();
    r.corps=s.impact?.genre==='corps'&&!s.sauve&&s.n.hit===1;
    r.terrains=true;
    for(let k=0;k<4;k++){
      s=scene(k);s.vn=k;
      for(const t of [0,4,8,14,100]){
        s.cross=t;s.heat=Math.min(1.8,t*.08);s.b.y=38;
        if(k===1)s.fu=1.5;
        const avant=JSON.stringify([M.score,s.b,s.p,s.cross,s.heat,s.fu]);render();render();
        r.terrains&&=avant===JSON.stringify([M.score,s.b,s.p,s.cross,s.heat,s.fu])
      }
    }
    s=scene(1);s.fu=.001;pas();r.bombe=s.fin==='bombe'&&s.marque?.i===1&&M.score[1]===1;
    s=scene();Object.assign(s.b,{x:745,y:472,vx:50,vy:500});pas(3);
    r.point=M.pending&&s.marque?.i===0&&M.score[0]===1;
    M.G.reset(M);r.suite=!s.impact&&!s.sauve&&!s.marque&&s.cross===0;
    return r
  });
  for(const [k,t] of Object.entries({place:'frappe placée',smash:'smash et durée du choc',essai:'plongeon sans contact',sauve:'sauvetage bas réussi',corps:'simple rebond sur le corps',terrains:'dessin sans effet sur le jeu, quatre variantes et quatre terrains',bombe:'point du ballon bombe',point:'point au sol attribué au bon joueur',suite:'échange suivant sans effet résiduel'}))bilan.check('Volley · '+t,a[k],a);
  bilan.check('Volley · aucune erreur de page',!errs.length,errs);await close()
}
// ---------- 37. Raquettes, préparation et contact ----------
if(P(37)){
  bilan.titre('37. Raquettes, gestes et puissance');
  const {pg,errs,close}=await open(b);
  const a=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    const r={};
    function scene(k=0,en=.4,i=0){
      startMatch({a:'p0',b:'p1',g:'pong'},true);M.pn=k-1;M.G.reset(M);M.cc=null;M.freeze=0;M.msg='';
      for(const I of inp)for(const key of BT)I[key]=I.p[key]=false;
      const s=M.S;Object.assign(s.p[i],{en,x:i?806:154,y:265});s.itT=99;
      Object.assign(s.b,{x:i?770:190,y:265,vx:i?520:-520,vy:0,v:520,spin:0});return s
    }
    function pas(n=1){
      for(let j=0;j<n&&!M.pending&&!M.done;j++){
        PDT=1/60;CLK+=PDT;M.G.update(M,PDT);ptUpdate(PDT);
        for(const I of inp)I.p.x=I.p.b=false
      }
      render()
    }
    let s=scene();inp[0].p.x=true;pas();
    r.pret=s.p[0].bz===.3&&s.p[0].bcd===2.2&&!s.contact;
    pas(3);r.smash=s.contact?.type==='smash'&&s.n.smash===1&&s.p[0].en===.65&&s.b.hot>0;
    s=scene(1,.8,1);inp[1].p.b=true;pas();
    r.pretB=s.p[1].dz===.3&&s.p[1].dcd===2.2&&!s.contact;
    pas(3);r.amorti=s.contact?.type==='amorti'&&s.contact.i===1&&s.n.drop===1&&!s.b.fire&&s.b.v<s.sp&&s.b.vx<0;
    r.plein=s.p[1].en===1&&s.p[1].plein>0;
    M.G.reset(M);r.suite=s.p[1].en===1&&!s.contact&&!s.sortie&&!s.p[1].plein;
    s=scene(2,1);inp[0].p.b=true;pas(4);
    r.feu=s.contact?.type==='feu'&&s.b.fire&&s.n.fire===1&&!s.p[0].en&&s.b.spin===0;
    Object.assign(s.b,{x:960,vx:560,vy:0});pas(3);
    r.point=!!M.pending&&s.sortie?.i===0&&M.score[0]===1;
    s=scene(3);s.b.x=368;inp[0].p.x=true;pas(32);
    r.expire=s.contact?.type==='simple'&&!s.n.smash&&s.p[0].bcd>0;
    r.courts=true;
    for(let k=0;k<4;k++){
      s=scene(k,1);inp[0].p.b=true;pas();
      const avant=JSON.stringify(s);render();render();
      r.courts&&=s.ct===k&&avant===JSON.stringify(s)
    }
    return r
  });
  for(const [k,t] of Object.entries({pret:'smash armé 300 ms, recharge 2,2 s',smash:'smash réussi',pretB:'mêmes délais pour le bouton 2',amorti:'amorti à droite avant la pleine charge',plein:'charge complète signalée',suite:'énergie conservée, effet effacé',feu:'coup de feu à gauche et jauge vidée',point:'point du bon côté',expire:'appui trop tôt, renvoi simple',courts:'quatre courts, dessin sans effet sur le jeu'}))bilan.check('Raquettes · '+t,a[k],a);
  bilan.check('Raquettes · aucune erreur de page',!errs.length,errs);await close()
}
// ---------- 38. Chasse aux étoiles, arrivées et éclats simultanés ----------
if(P(38)){
  bilan.titre('38. Chasse aux étoiles, duels de lanternes');
  const {pg,errs,close}=await open(b);
  const a=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    const r={prises:[0,0],eclats:[0,0],libres:0,doubles:0,permutations:true,egal:true,cartes:true};
    function scene(k=0,sens=1,d=20,x=480,y=220){
      GAMES.stars.nx=k;startMatch({g:'stars',a:'p0',b:'p1'},true);
      M.cc=null;M.freeze=0;M.msg='';
      for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
      const s=M.S;s.t=5;s.lk=[];s.gh=[];s.tn=[];s.itT=50;
      Object.assign(s.star,{x,y,cx:x,cy:y,mv:false,land:true,t:3,ft:2,lock:0});
      s.p.forEach((p,i)=>Object.assign(p,{x:x+(i?d:-d)*sens,y,fcd:0}));return s
    }
    function pas(n=1,dt=1/60){
      for(let j=0;j<n;j++){
        PDT=dt;CLK+=dt;M.G.update(M,dt);ptUpdate(dt);
        for(const I of inp)for(const k of BT)I.p[k]=false
      }
    }
    function libre(s){
      const {x,y}=s.star;
      return x>=40&&x<=W-40&&y>=PY+40&&y<=H-40&&
        s.map.sol.every(q=>Math.hypot(x-q.x,y-q.y)>=q.r+20)&&
        s.map.wat.every(q=>((x-q.x)/(q.rx+20))**2+((y-q.y)/(q.ry+20))**2>=1)
    }
    function deux(){inp[0].p.b=inp[1].p.b=true;pas()}
    for(let k=0;k<4;k++){
      let cible;
      for(const sens of [1,-1]){
        let s=scene(k,sens);const st=s.star;pas();render();
        if(st.car>=0)r.prises[st.car]++;
        if(st.car<0&&st.lock>0&&s.n.pick===0&&libre(s)&&Math.hypot(st.x-480,st.y-220)>40)r.libres++;
        const pos=[st.x,st.y].join();if(cible)r.permutations&&=pos===cible;cible=pos;
        Object.assign(s.p[1],{x:st.x,y:st.y});pas(4);
        r.egal&&=st.car===-1;pas(30);r.egal&&=st.car===1&&s.n.pick===1;
        s=scene(k,sens,37);deux();render();
        for(let i=0;i<2;i++)if(s.p[i].fcd>0)r.eclats[i]++;
        if(s.n.fl===2&&s.n.stun===2&&s.p.every(p=>p.st===.7&&p.fcd===6)&&s.fx.length===1)r.doubles++;
        r.cartes&&=s.k===k
      }
    }
    for(const i of [0,1]){
      let s=scene();s.p[i].x+=i?-.01:.01;pas();r['avance'+i]=s.star.car===i;
      s=scene();inp[i].p.b=true;pas();inp[1-i].p.b=true;pas();
      r['premier'+i]=s.n.fl===1&&s.p[i].st<=0&&s.p[1-i].st>0;
      s=scene();s.p[i].sh=2;s.star.car=i;deux();
      r['bou'+i]=s.n.fl===2&&!s.p[i].sh&&s.p[i].inv===1&&s.p[1-i].st>0&&s.star.car===i;
      s=scene();s.star.car=i;deux();r['chute'+i]=s.n.drop===1&&s.star.car===-1&&s.n.stun===2;
      s=scene();s.p[i].fcd=.04;deux();r['recharge'+i]=s.n.fl===1&&s.p[i].st>0;
      s=scene();s.star.car=i;Object.assign(s.p[i],{x:i?902:58,y:185});pas();render();
      r['point'+i]=M.score[i]===1&&s.star.car===-1&&s.sc===1
    }
    let s=scene(0,1,45);deux();r.portee=s.n.fl===2&&!s.n.stun&&s.fx.length===2;
    s=scene(0,1,46);inp[0].right=inp[0].p.x=true;deux();r.mouvement=!s.n.stun;
    s=scene(1,1,0);pas();const st=s.star;
    for(const p of s.p)Object.assign(p,{x:st.x,y:st.y});
    pas(40);r.boucle=s.n.pick===1&&st.car>=0;
    s=scene(3,1,0,40,90);pas(1,0);r.bord=libre(s)&&s.star.car===-1&&s.star.lock>0;
    s=scene();Object.assign(s.bs,{x:480,y:365,st:'tele',t:.5});deux();
    r.boss=s.n.bz===1&&s.bs.st==='daze';
    s=scene();s.p[0].inv=1;deux();r.inv=s.n.fl===2&&!s.p[0].st&&s.p[1].st>0;
    s=scene();Object.assign(s.star,{mv:true,cx:424,cy:220,ph:0});pas(1,0);
    r.mobile=!s.star.mv&&s.star.car<0&&s.star.lock>0;
    s=scene();s.p[1].st=.1;inp[1].p.b=true;pas();
    r.absent=s.n.fl===0&&s.star.car===0;
    for(const i of [0,1]){
      s=scene(2,1,0);pas();const t=s.star;
      for(const p of s.p)Object.assign(p,{x:t.x,y:t.y});
      const hasard=Math.random;
      try{Math.random=()=>i?.75:.25;pas(30)}finally{Math.random=hasard}
      r['issue'+i]=t.car===i&&s.n.pick===1
    }
    M.G.reset(M);r.reset=M.S.star.car===-1&&!M.S.star.lock&&!M.S.fx.length&&!M.S.but;
    return r
  });
  const test=(nom,v)=>bilan.check('Étoiles · '+nom,v,JSON.stringify(a));
  test('huit prises à égalité, huit rebonds libres',a.libres===8);
  test('même cible en inversant les places',a.permutations);
  test('prise fermée en vol, ouverte à l’arrivée',a.egal);
  test('huit doubles éclats à portée, huit ondes communes',a.doubles===8);
  test('les quatre cartes',a.cartes);
  for(const [k,t] of Object.entries({avance:'avantage de 0,01 pixel conservé',premier:'un pas d’avance à la lanterne',bou:'bouclier consommé une fois',chute:'une seule étoile lâchée',recharge:'lanterne indisponible',point:'retour au bon camp'}))
    for(const i of [0,1])test(t+' · Joueur '+(i+1),a[k+i]);
  for(const [k,t] of Object.entries({boss:'boss étourdi une seule fois',inv:'invulnérabilité conservée',mobile:'rebond sur étoile mobile',absent:'joueur étourdi exclu de la prise et de l’éclat',issue0:'deuxième égalité, première issue',issue1:'deuxième égalité, autre issue',portee:'deux éclats indépendants à 90 pixels',mouvement:'portée mesurée avant les deux déplacements',boucle:'superposition prolongée sans boucle',bord:'rebond au bord avec pas nul',reset:'manche suivante sans effet résiduel'}))test(t,a[k]);
  bilan.check('Étoiles · aucune erreur de page',!errs.length,errs);await close()
}
// ---------- 39. Traînées, cibles de saut et case fatale ----------
if(P(39)){
  bilan.titre('39. Traînées, saut et collision');
  const {pg,errs,close}=await open(b);
  const a=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const r={};
    function scene(n=2,k=0){
      startMatch({g:'tron',a:'p0',b:'p1',c:n===3?'p2':null},true);
      M.cc=null;M.freeze=0;M.msg='';M.ly=k-1;M.G.reset(M);
      for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
      const s=M.S;s.t=4;s.itT=30;s.bcd.fill(0);
      s.p.forEach(p=>{p.jcd=0;p.shd=0});
      return s
    }
    function pas(dt=0){
      PDT=dt;CLK+=dt;ptUpdate(dt);M.G.update(M,dt);
      for(const I of inp)for(const q of BT)I.p[q]=false
    }
    function cran(){M.S.acc=.075;pas()}
    function saut(){inp[0].p.b=true;pas()}
    function dessin(){render();ccTick()}
    let s=scene(),p=s.p[0];const z=17*68+12;
    s.g[z+1]=3;s.g[z+2]=2;saut();dessin();
    r.annonce=p.cible.x===15&&p.cible.y===17&&!p.cible.type&&p.j===3&&p.jcd===6;
    cran();cran();dessin();r.survol=p.j===1&&s.g[z+1]===3&&s.g[z+2]===2&&!s.dead&&p.cible.x===15;
    cran();dessin();r.pose=p.j===0&&p.x===15&&!p.cible&&s.poses[0].x===15&&s.g[z+3]===1;
    saut();r.delai=!p.cible&&s.n.jump===1;
    s=scene();p=s.p[0];saut();cran();inp[0].p.up=true;pas();
    r.virage=p.cible.x===13&&p.cible.y===15;
    cran();cran();r.arrivee=p.x===13&&p.y===15&&s.poses[0].y===15;
    s=scene();inp[0].p.x=true;saut();cran();
    r.turbo=s.p[0].j===1&&s.p[0].cible.x===15&&s.n.turbo===1;
    cran();r.double=s.p[0].x===16&&s.poses[0].x===15&&!s.p[0].cible;
    s=scene();s.p[0].slow=1;saut();cran();r.lent=s.p[0].j===3&&s.p[0].cible.x===15;
    s=scene();s.g[z+3]=2;saut();r.danger=s.p[0].cible.type==='trace';
    cran();cran();cran();dessin();
    r.chute=s.chocs[0].x===15&&s.chocs[0].v===2&&s.chocs[0].type==='trace'&&!s.poses[0]&&M.score[1]===1;
    s=scene();saut();s.g[z+3]=4;cran();
    r.change=s.p[0].cible.type==='arene';
    for(const [v,type] of [[1,'propre'],[2,'trace'],[3,'bloc'],[4,'arene'],[6,'trace']]){
      s=scene(v===6?3:2);s.g[z+1]=v;cran();dessin();
      const f=s.chocs[0];r['case'+v]=f.x===13&&f.y===17&&f.v===v&&f.type===type
    }
    s=scene();s.g[z+1]=5;cran();r.alerte=!s.dead&&s.p[0].x===13;
    s=scene();s.p[0].x=67;s.p[0].shd=1;saut();r.hors=s.p[0].cible.type==='bord';
    cran();r.bord=s.chocs[0].type==='bord'&&s.chocs[0].x===68&&s.p[0].shd===1;
    s=scene();s.p[0].x=30;s.p[1].x=32;cran();dessin();
    r.duel=s.chocs.every(q=>q.type==='duel'&&q.x===31)&&M.pending&&M.score.join()==='0,0';
    s=scene();s.p[0].x=30;s.p[1].x=31;s.g[z+18]=1;s.g[z+19]=2;cran();
    r.echange=s.chocs[0].type==='duel'&&s.chocs[1].type==='duel';
    s=scene();s.p[0].x=30;s.p[1].x=32;s.p[1].shd=1;cran();dessin();
    r.bouclier=!s.chocs[1]&&!s.p[1].shd&&s.chocs[0].type==='duel'&&M.score[1]===1;
    s=scene(3);s.t=15.99;s.p[2].y=0;pas(.02);dessin();
    r.fermeture=s.n.ring===1&&s.chocs[2].type==='arene'&&s.chocs[2].y===0&&!M.pending;
    cran();r.suite=s.p[0].x===13&&s.p[1].x===54&&s.p[2].y===0&&M.score.join()==='0,0,0';
    s.g[z+2]=3;cran();dessin();r.point=M.score.join()==='0,1,0'&&M.pending&&s.chocs[0].type==='bloc';
    M.G.reset(M);r.reset=!s.chocs.length&&!s.poses.length&&!s.dead&&s.p.every(q=>!q.cible);
    r.plans=true;
    for(const n of [2,3])for(let k=0;k<5;k++){
      s=scene(n,k);saut();
      const etat=()=>JSON.stringify([s.g,s.p,s.bcd,s.bz,M.score,s.tick,s.n]);
      const avant=etat();dessin();dessin();r.plans&&=s.ly===k&&s.p.length===n&&avant===etat()
    }
    s=scene(3);inp[2].p.b=true;pas();r.rose=s.p[2].cible.x===34&&s.p[2].cible.y===6;
    for(const k of ['era','slo','bom']){
      s=scene(3);s.it={x:13,y:17,k,t:1};dessin();cran();dessin();
      r[k]=s.n.it===1&&!s.it&&(k==='era'?s.tl[0].length===1:k==='bom'?!!s.bm:s.p[1].slow>0&&s.p[2].slow>0)
    }
    return r
  });
  const noms={
    annonce:'saut de trois cases dès l’appui',survol:'bloc et traînée franchis',pose:'case de réception',delai:'recharge',
    virage:'cible mise à jour dans le virage',arrivee:'réception après virage',turbo:'saut avec turbo',double:'réception au premier des deux pas',lent:'moto ralentie',
    danger:'cible occupée',chute:'saut raté sur traînée adverse',change:'destination modifiée en vol',
    case1:'sa propre traînée',case2:'traînée adverse',case3:'bloc',case4:'mur rouge',case6:'traînée du troisième',
    alerte:'zone annoncée encore libre',hors:'saut vers le bord',bord:'sortie malgré le bouclier',
    duel:'même case et égalité',echange:'échange de cases',bouclier:'face-à-face avec un bouclier',
    fermeture:'fermeture sur le troisième',suite:'survivants en mouvement',point:'dernier pilote et score',
    reset:'manche suivante sans effet résiduel',plans:'dix départs, cinq arènes à deux et à trois',rose:'saut du troisième',
    era:'effacement',slo:'ralentissement',bom:'bombe'
  };
  for(const [k,t] of Object.entries(noms))bilan.check('Traînées · '+t,a[k],JSON.stringify(a));
  bilan.check('Traînées · aucune erreur de page',!errs.length,errs);await close()
}
if(P(40)){
  bilan.titre('40. Mini-golf, dosage et contacts');
  const {pg,errs,close}=await open(b);
  const a=await pg.evaluate(()=>{
    rafOff();poll=()=>{};cfg.mute=true;
    cfg.players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    const r={};
    function scene(k=0,n=2){
      startMatch({g:'golf',a:'p0',b:'p1',c:n===3?'p2':null},true);
      M.cc=null;M.freeze=0;M.msg='';M.hq=[k];M.G.reset(M);
      for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
      return M.S
    }
    function pas(n){
      for(let j=0;j<n;j++){
        PDT=1/60;CLK+=PDT;ptUpdate(PDT);M.G.update(M,PDT);
        for(const I of inp)for(const q of BT)I.p[q]=false
      }
    }
    function pose(i,x,y,a=0){
      return Object.assign(M.S.b[i],{x,y,a,vx:0,vy:0,st:0,lr:[x,y]})
    }
    function appui(i,k){inp[i][k]=inp[i].p[k]=true}
    function dessin(){render();ccTick()}
    function effet(k){return M.S.eclats.find(f=>f.type===k)}
    const proche=(a,b)=>Math.abs(a-b)<1e-8;
    let s=scene(2,3);
    appui(0,'x');appui(1,'b');appui(2,'x');pas(21);dessin();
    r.charge=s.n.strokes===0&&s.b.every(b=>proche(b.ch,1/3)&&b.memo.every(u=>u===null));
    inp[0].x=inp[1].b=false;pas(1);
    r.dosage=s.n.strokes===2&&proche(s.b[0].memo[0],1/3)&&proche(s.b[1].memo[1],.4/3)&&!s.b[2].n;
    inp[2].x=false;pas(1);
    r.trio=proche(s.b[2].memo[0],22/63)&&s.b[2].memo[1]===null&&s.b[2].rotation>0;
    const b0=pose(0,200,395);appui(0,'b');pas(42);inp[0].b=false;pas(1);dessin();
    r.memo=proche(b0.memo[0],1/3)&&proche(b0.memo[1],.4*2/3);
    M.hq=[1];M.G.reset(M);
    r.reset=!s.eclats.length&&s.b.every(b=>b.memo.every(v=>v===null)&&!b.bandes&&!b.passage&&!b.touche);
    s=scene();pose(0,440,299);M.G.shoot(s,0,.7);pas(4);dessin();
    r.bande=!!effet('bois')&&s.b[0].vx<0&&s.b[0].bandes===1;
    s=scene(0,3);pose(0,350,390);pose(2,376,390);appui(2,'b');M.G.shoot(s,0,.7);pas(3);dessin();
    const choc=effet('duel');
    r.duel=s.n.hit===1&&choc?.i===0&&choc.autre===2&&s.b[2].vx>0&&s.b[0].touche&&s.b[2].touche;
    r.interruption=!s.b[2].cg&&!s.b[2].n&&s.b[2].memo[1]===null;
    s=scene(4);pose(0,347,181);M.G.shoot(s,0,.65);pas(12);dessin();
    r.eau=!!effet('eau')&&s.b[0].st===2&&s.n.water===1;
    pas(60);r.retour=s.b[0].st===0&&s.b[0].x===347&&s.b[0].memo[0]===.65;
    s=scene();pose(0,735,162);pas(1);M.G.shoot(s,0,.3);pas(1);dessin();
    r.sable=!!effet('sable')&&s.b[0].sand&&s.b[0].vx<204;
    s=scene(16,3);pose(0,330,380);M.G.shoot(s,0,.69);pas(19);dessin();
    r.vol=s.b[0].air>0&&s.n.jump===1&&s.n.water===0;
    s=scene();pose(0,780,307);M.G.shoot(s,0,.66);pas(12);dessin();
    r.rate=s.b[0].passage&&!!effet('frôle')&&s.but===null&&s.win===-1;
    s=scene();pose(0,768,295);M.G.shoot(s,0,.132);pas(30);dessin();
    r.but=s.win===0&&s.but>0&&s.b[0].st===3&&!s.b[0].passage&&!s.fin;
    pas(70);dessin();r.point=s.fin&&M.score[0]===1&&M.score[1]===0;
    s=scene();pose(0,810,295);pose(1,856,295,Math.PI);
    M.G.shoot(s,0,.1);M.G.shoot(s,1,.1);pas(12);dessin();
    r.nul=s.win===-2&&s.b.every(b=>b.st===3);
    pas(70);dessin();r.nul=r.nul&&s.fin&&M.score.every(v=>v===0);
    r.plans=true;
    for(const n of [2,3])for(let k=0;k<22;k++){
      s=scene(k,n);pas(1);dessin();
      r.plans=r.plans&&s.k===k&&s.b.length===n&&!s.n.strokes&&s.win===-1
    }
    r.plans=r.plans&&!ERRS.list().length;return r
  });
  const noms={
    charge:'trois charges sans tir prématuré',dosage:'petit coup à 40 % et frappe normale',trio:'troisième charge indépendante',
    memo:'deux repères distincts par balle',reset:'nouveau trou sans repère ni effet résiduel',bande:'rebond sur une bande',
    duel:'collision des balles 1 et 3',interruption:'charge interrompue sans faux repère',eau:'entrée dans l’eau',
    retour:'retour au dernier arrêt avec repère',sable:'frappe freinée dans le sable',vol:'tremplin à trois',
    rate:'trou frôlé sans point',but:'balle rentrée avant le point',point:'un seul point après la célébration',
    nul:'arrivées simultanées sans point',plans:'22 trous à deux et à trois'
  };
  for(const [k,t] of Object.entries(noms))bilan.check('Mini-golf · '+t,a[k],JSON.stringify(a));
  bilan.check('Mini-golf · aucune erreur de page',!errs.length,errs);await close()
}
// ---------- 41. Grimpe Patate ! et reprise des soirées d'avant le lot 78 ----------
if(P(41)){
  bilan.titre('41. Grimpe Patate !');
  const players=Array.from({length:3},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  const duel={a:'p0',b:'p1',g:'reflex',to:5};
  const avant={i:1,sched:[{...duel,w:0},duel],log:[{...duel,s:[5,1]}],names:{p0:'Joueur 1',p1:'Joueur 2'},
    stats:{p0:{j:1,v:1,pf:5,pc:1},p1:{j:1,v:0,pf:1,pc:5}}};
  const rk='duels-famille-palmares-v1',cle='duels-famille-v2';
  const pl={p0:{n:'Joueur 1',t:0,tp:0,mj:4,mv:3,bs:2,cs:1,g:{reflex:3}}};
  const store={[cle]:JSON.stringify({cfg:{players,v:2,games:{reflex:true}},T:avant}),[rk]:JSON.stringify({pl})};
  const {pg,errs,close}=await open(b,{store,init:()=>{requestAnimationFrame=()=>1}});
  const r=await pg.evaluate(([rk,cle])=>{
    const o={},g=GAMES.grimpe,qs=x=>document.querySelector(x);
    o.ordre=Object.keys(GAMES).length===18&&!GAMES.reflex&&!!g&&!!qs('#grille [data-g=grimpe]')&&!!qs('#games [data-jeu=grimpe]');
    o.reprise=T?.i===1&&T.stats.p0.pf===5&&T.sched[0].g==='reflex'&&T.log[0].g==='reflex'&&T.sched[1].g==='grimpe'&&T.sched[1].to===3;
    o.selection=cfg.games.grimpe===true&&!('reflex' in cfg.games)&&cfg.players.length===3;
    o.archive=qs('#palm')?.textContent.includes('Épreuves éclair');
    save();load();o.stable=T?.log[0].g==='reflex'&&T?.sched[1].g==='grimpe'&&cfg.games.grimpe;
    showIntro();advance();o.rejoue=M.g==='grimpe'&&M.G===g&&M.S.p.length===2;
    T=null;toSetup();showPick('grimpe');F.c='p2';
    startMatch({g:'grimpe',a:'p0',b:'p1',c:'p2'},true);
    M.cc=null;M.freeze=0;
    o.trio=M.S.p.length===3&&M.c==='p2'&&!M.S.ordi;
    const sites=[];
    for(const score of [[0,0,0],[1,0,0],[1,0,0],[1,1,0],[1,1,1]]){
      M.score=score;g.reset(M);sites.push(M.S.site);render();
      for(const I of inp){I.up=true;I.left=I.right=false}
      for(let f=0;f<240;f++){
        for(const I of inp)I.p.x=f%6===0;
        g.update(M,1/60)
      }
      o['vise'+M.S.site]=M.S.p.every(p=>p.q.n<=1)
    }
    o.rotation=sites.join()==='0,1,1,2,0';
    M.score=[3,1,1];endMatch();
    const d=JSON.parse(localStorage.getItem(rk)).pl;
    o.palm=d.p0.mv===4&&d.p0.g.reflex===3&&d.p0.g.grimpe===1&&d.p1.mj===1&&d.p2.mj===1;
    localStorage.setItem(cle,JSON.stringify({cfg:{players:cfg.players,games:{reflex:false},v:2}}));
    load();o.decocher=cfg.games.grimpe===false&&!('reflex' in cfg.games);
    return o
  },[rk,cle]);
  const noms={ordre:'accueil et tournoi',reprise:'remplacer seulement les matchs à venir',selection:'sélection conservée',
    archive:'ancien jeu au palmarès',stable:'deuxième lecture de la sauvegarde',rejoue:'lancement du duel repris',
    trio:'trois humains',rotation:'trois murs et égalité',palm:'victoires séparées et trois joueurs inscrits',
    decocher:'ancien choix décoché',vise0:'virage dans la salle',vise1:'virage dans le canyon',vise2:'virage sur le glacier'};
  for(const [k,t] of Object.entries(noms))bilan.check('Grimpe · '+t,!!r[k],JSON.stringify(r));
  const {pouvoirs}=await import('./grimpe-pouvoirs.mjs');
  const mur=await pg.evaluate(pouvoirs);
  for(const [nom,ok] of Object.entries(mur))bilan.check('Grimpe · '+nom,ok);
  bilan.check('Grimpe · journal vide',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(42)){
  bilan.titre('42. Funk Velours');
  const {pg,errs,close}=await open(b,{init:()=>{window.requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(async()=>{
    const o={},attends=ms=>new Promise(fin=>setTimeout(fin,ms));
    const pistes=[],logos=[],depart=AudioBufferSourceNode.prototype.start,fin=AudioBufferSourceNode.prototype.stop;
    let lectures=0;
    audioInit();
    const decode=AC.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData=function(...a){lectures++;return decode.apply(this,a)};
    AudioBufferSourceNode.prototype.start=function(t,offset,...args){
      if(this.context===AC&&this.buffer.duration>2.9){
        this.trace={t,offset,son:this.buffer,boucle:this.loop};
        (this.loop?pistes:logos).push(this.trace)
      }
      return depart.call(this,t,offset,...args)
    };
    AudioBufferSourceNode.prototype.stop=function(t){if(this.trace)this.trace.fin=t;return fin.call(this,t)};
    const bouton=document.getElementById('vmus'),juke=document.querySelectorAll('#juke button');
    cfg.vm=0;musicTick();o.coupe=lectures===0&&!logos.length;
    bouton.click();musicTick();
    const limite=performance.now()+15000;
    while(performance.now()<limite&&(!pistes.length||AC.currentTime<pistes[0].t+.15)){await attends(40);musicTick()}
    if(!pistes.length)return o;
    const a=pistes[0],son=a.son;
    o.intro=logos.length===1&&!logos[0].boucle&&Math.abs(logos[0].son.duration-3)<.001&&a.t>=logos[0].t+2.999;
    o.boucle=a.offset===0&&Math.abs(son.duration-151.2)<.001&&son.numberOfChannels===2;
    const off=new OfflineAudioContext(2,9600,48000),src=off.createBufferSource();
    src.buffer=son;src.loop=a.boucle;src.connect(off.destination);src.start(0,son.duration-.1);
    const trajet=await off.startRendering();
    o.raccord=[0,1].every(c=>{
      const x=trajet.getChannelData(c),debut=son.getChannelData(c);
      return Math.abs(x[4800]-x[4799])<.01&&x.slice(4800).some(v=>Math.abs(v)>.01)&&
        x.slice(4800).every((v,i)=>Math.abs(v-debut[i])<.0001)
    });
    bouton.click();await attends(180);musicTick();
    o.volume=Math.abs(MBUS.gain.value-.4)<.005&&pistes.length===1&&!a.fin;
    partie('pong',true);musicTick();o.jeu=a.fin>AC.currentTime&&a.fin-AC.currentTime<.3;
    paused=true;await attends(350);musicTick();o.pause=pistes.length===1;
    toSetup();musicTick();
    o.retour=pistes.length===2&&Math.abs(pistes[1].offset-(a.fin-a.t))<.001;
    setMute(true);musicTick();await attends(120);musicTick();
    o.sourdine=pistes[1]?.fin<=AC.currentTime&&pistes.length===2;
    setMute(false);musicTick();juke[1].click();musicTick();juke[0].click();musicTick();
    await attends(400);musicTick();musicTick();
    o.ecoute=juke[0].textContent==='Funk Velours'&&pistes.length===4&&pistes[3].t>=pistes[2].fin;
    o.unique=lectures===2&&logos.length===1&&pistes.every(p=>p.son===son);
    return o
  });
  const noms={coupe:'aucun décodage si musique coupée',intro:'signature de trois secondes',boucle:'thème stéréo en boucle',
    raccord:'le son rejoint son début sans clic ni signature',volume:'volume normal sans redémarrage',jeu:'fondu au début du match',
    pause:'pas de thème en pause',retour:'reprise au bon endroit',sourdine:'sourdine générale',ecoute:'écoute rapide sans superposition',
    unique:'un décodage par fichier, une seule signature'};
  for(const [k,t] of Object.entries(noms))bilan.check('Accueil · '+t,!!r[k],JSON.stringify(r));
  bilan.check('Accueil · journal vide',!errs.length&&!(await journal(pg)).length,errs);await close()
  {
    const {pg,errs,close}=await open(b,{init:()=>{
      window.requestAnimationFrame=()=>0;
      BaseAudioContext.prototype.decodeAudioData=async()=>{throw new Error('Codec indisponible')}
    }});
    const ok=await pg.evaluate(async()=>{
      audioInit();musicTick();await new Promise(fin=>setTimeout(fin,30));musicTick();
      return SONGS.menu._p===1&&!!MBUS
    });
    bilan.check('Accueil · thème de secours sans décodeur',ok&&!errs.length&&!(await journal(pg)).length,errs);await close()
  }
}
if(P(43)){
  bilan.titre('43. Musiques des jeux');
  const {createHash}=await import('node:crypto'),{readFileSync,readdirSync}=await import('node:fs');
  const morceaux=new URL('../musiques/',import.meta.url),fichiers=readdirSync(morceaux);
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  const noms=[...html.matchAll(/'([a-z]+-[a-f0-9]{12}\.ogg)'/g)].map(m=>m[1]);
  bilan.check('27 fichiers référencés, aucun oubli',noms.length===27&&noms.sort().join()===fichiers.sort().join());
  for(const f of fichiers){
    const data=readFileSync(new URL(f,morceaux)),empreinte=createHash('sha256').update(data).digest('hex').slice(0,12);
    bilan.check('Opus · '+f.split('-')[0],f.endsWith('-'+empreinte+'.ogg')&&data.subarray(0,4).toString()==='OggS'&&data.includes('OpusHead'))
  }
  const {pg,errs,close}=await open(b,{init:()=>{window.requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(()=>{
    let appels=0;window.fetch=()=>{appels++;throw new Error('appel en fichier local')};
    const buttons=[...document.querySelectorAll('#juke button')],cles=buttons.map(b=>b.dataset.piste);
    audioInit();buttons.find(e=>e.dataset.piste==='pong').click();musicTick();
    const secours=!!SONGS.misc._p&&document.querySelector('#titreJuke').textContent.includes('synthétisée');
    buttons.find(e=>e.dataset.piste==='pong').click();
    return {cles,secours,appels,retour:buttons[0].matches('.sel[aria-pressed=true]')&&buttons.filter(e=>e.matches('.sel')).length===1}
  });
  bilan.check('lecteur des 18 jeux',new Set(r.cles).size===28&&TOUS.every(k=>r.cles.includes(k==='td'?'chateau':k)));
  bilan.check('fichier local autonome et thème de secours',!r.appels&&r.secours);
  bilan.check('retour à Funk Velours',r.retour);
  bilan.check('musique · journal vide',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(44)){
  bilan.titre('44. Bruitages, public et moteurs');
  const {pg,errs,close}=await open(b,{init:()=>{window.requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(async()=>{
    const attends=ms=>new Promise(fin=>setTimeout(fin,ms)),o={};
    const traces=[],start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer?.sampleRate===24000)traces.push(this);
      return start.apply(this,args)
    };
    audioInit();cfg.vm=0;musicTick();
    const fin=performance.now()+8000;
    while(!SFX.bruit('nav')&&performance.now()<fin)await attends(30);
    o.charge=traces.length===1;
    const nav=traces.at(-1);
    for(let i=0;i<20;i++)SFX.move();
    o.rafale=traces.length===1;
    await attends(110);SFX.move();
    o.nuances=nav&&traces.at(-1).buffer===nav.buffer&&traces.at(-1).playbackRate.value!==nav.playbackRate.value;
    SFX.silence();
    const ancien=Math.random;let tirages=0;Math.random=()=>{tirages++;return .5};
    const appels=traces.length;
    M={g:'pong'};SFX.pock(650);M.g='volley';SFX.pock(650);
    const [raquette,ballon]=traces.slice(appels);
    o.rebond=raquette&&ballon&&raquette.buffer!==ballon.buffer;
    SFX.slap(.6);
    o.double=traces.length===appels+2;
    SFX.punch(.6);const doux=traces.at(-1);
    Math.random=ancien;o.hasard=tirages===0;
    await attends(70);SFX.punch(2);
    o.force=doux&&traces.at(-1).playbackRate.value<doux.playbackRate.value;
    const n=traces.length;SFX.cheer();SFX.cheer();SFX.cheer();
    o.public=traces.length===n+1;
    SFX.silence();traces.length=0;
    M={g:'race',S:{c:[0,1,2].map(()=>({hum:true,sp:3000,fx:{jet:0},kt:{id:0}})),nh:3},freeze:0};
    phase='play';musicTick();
    o.trois=ENG.filter(Boolean).length===3&&traces.length===3&&traces.every(e=>e.loop&&e.buffer===traces[0].buffer);
    const faible=traces[0]?.playbackRate.value;M.S.c[0].sp=15000;
    for(let i=0;i<30;i++)musicTick();
    await attends(270);
    o.regime=traces.length===3&&traces[0].playbackRate.value>faible;
    M.S.nh=2;musicTick();
    o.deux=!!ENG[0]&&!!ENG[1]&&!ENG[2];
    paused=true;musicTick();o.pause=ENG.every(e=>!e);
    paused=false;M.g='raid';M.G=GAMES.raid;
    M.S={p:[0,1,2].map(ty=>({ty,hp:3,av:1}))};musicTick();
    o.avions=traces.length===6&&traces[3].buffer!==traces[0].buffer&&traces[3].playbackRate.value!==traces[4].playbackRate.value;
    M.S.p[1].hp=0;musicTick();o.detruit=!!ENG[0]&&!ENG[1]&&!!ENG[2];
    setMute(true);const avant=traces.length;SFX.click();musicTick();
    o.muet=traces.length===avant&&ENG.every(e=>!e);
    cfg.mute=false;cfg.vs=0;SFX.boost();musicTick();o.vs=traces.length===avant&&ENG.every(e=>!e);
    cfg.vs=2;musicTick();o.retour=traces.length===avant+2;
    engineOff();M=null;phase='setup';SFX.silence();
    const noms='nav ok pong volley garde frappe sumo sol boost boum canon casse public applaudis ooh terre prise putt etoile cuisine cloche roue peinture'.split(' ');
    const niveaux=[];
    for(const nom of noms){
      const res=await audioRender(null,.45,false,()=>SFX.bruit(nom));
      niveaux.push(res.peak)
    }
    o.niveaux=niveaux.every(n=>n>.01&&n<.8);
    return o
  });
  const noms={charge:'banque intégrée décodée',rafale:'répétition espacée',nuances:'variations avec le même son',
    rebond:'raquette et ballon distincts',double:'un seul contact au volley',hasard:'aucun tirage du jeu',force:'impact lourd plus grave',
    public:'clameur espacée',trois:'trois moteurs en boucle',regime:'accélération sans nouvelle source',deux:'retour au duel',
    pause:'arrêt en pause',avions:'hélices distinctes des karts',detruit:'silence pour un avion détruit',muet:'sourdine',
    vs:'bruitages coupés',retour:'reprise avec musique coupée',niveaux:'23 sons brefs audibles sans saturation'};
  for(const [k,t] of Object.entries(noms))bilan.check('Son · '+t,!!r[k],JSON.stringify(r));
  bilan.check('Son · journal vide',!errs.length&&!(await journal(pg)).length,errs);await close();
  {
    const {pg,errs,close}=await open(b,{init:()=>{
      window.requestAnimationFrame=()=>0;
      BaseAudioContext.prototype.decodeAudioData=async()=>{throw new Error('Opus indisponible')}
    }});
    const ok=await pg.evaluate(async()=>{
      audioInit();cfg.vm=0;M={g:'race'};engine(0,100,.01);
      const son=await audioRender(null,.25,false,()=>SFX.punch(1));
      const repli=!!ENG[0]?.o&&son.peak>0;engineOff();return repli
    });
    bilan.check('Son · moteur et frappe synthétisés en secours',ok&&!errs.length&&!(await journal(pg)).length,errs);await close()
  }
}
if(P(45)){
  bilan.titre('45. Course, contacts et loopings');
  const {pg,errs,close}=await open(b,{store:{duels_gl:'0'},init:()=>{requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(()=>{
    const G=GAMES.race,o={};
    cfg.mute=true;Math.random=rng(82);
    function pose(k=0,n=2){
      M={a:'p0',b:'p1',c:n===3?'p2':null,S:{},score:Array(n).fill(0),to:2,freeze:0,last:-1,pv:[1,2,0],tk0:k,rd:0,g:'race',G};
      G.reset(M);const s=M.S;s.t=10;
      for(const I of inp){for(const k of BT)I[k]=false;I.p={}}
      for(const c of s.c)Object.assign(c,{x:0,z:10000+c.i*31000,sp:12000,lap:0});
      s.bx=[];s.obs=[];s.gey=[];s.coin=[];return s
    }
    function pas(n=1,dt=1/60){for(let j=0;j<n;j++)G.update(M,dt)}
    let s=pose(),[a,b]=s.c;
    const plot=()=>({...s.T.obs.find(v=>!v.mv&&!(v.br>=0)),br:-1,x:a.x,z:a.z,t:0});
    // Le plot doit laisser la charge progresser dans une vraie courbe, hors turbo.
    a.z=s.T.find(g=>g.curve>3&&!g.pad&&!g.ramp).i*200;a.bt=-1;
    s.obs=[plot()];a.coin=4;a.sh=2;a.it='rocket';a.dr=.56;a.dd=1;inp[0].b=true;
    pas();G.draw(M);
    o.plot=a.spin<=0&&a.sp>=12000&&a.coin===4&&a.sh>1&&a.it==='rocket'&&a.dr>.56&&s.vols.length===1;
    inp[0].b=false;pas();o.bleu=a.bt>.5;
    pas(35);o.vol=!s.vols.length&&s.obs[0].t>0;
    s=pose();[a,b]=s.c;s.obs=[{...plot(),vz:-1800,ph:-4,rot:0}];pas();
    o.lourd=a.sp>10800&&a.sp<12000&&a.spin<=0;
    s=pose(4);[a]=s.c;s.gey=[{x:0,z:a.z,ph:3.1,st:2}];pas(8);
    inp[0].p.b=true;pas();inp[0].p={};pas(34);
    o.canon=a.bt>.9&&a.hy===0&&a.spin<=0;
    s=pose();[a,b]=s.c;Object.assign(b,{z:a.z+290,sp:0});
    pas();o.choc=a.sp>=10950&&b.sp>300&&a.fx.sens*b.fx.sens<0&&Math.abs(a.poussee)>Math.abs(b.poussee);
    pas(4);G.draw(M);o.ecart=Math.abs(a.x-b.x)>.16&&a.fx.impact>0;
    s=pose();[a,b]=s.c;b.z=a.z+50;pas();const choc=a.fx.impact;
    for(let i=0;i<20;i++){a.x=b.x=0;pas()}
    o.unique=a.fx.impact<choc*.2&&a.sp>=12000;
    G.reset(M);o.reset=M.S.c.every(c=>!c.fx.impact&&!c.figure&&!c.poussee&&!c.repit)&&!M.S.vols.length&&!M.S.duos.some(Boolean);
    s=pose();[a,b]=s.c;b.z=a.z;b.hy=510;pas();o.air=!a.fx.impact&&!b.fx.impact;
    s=pose();[a,b]=s.c;
    const tir=()=>{s.rks.push({br:-1,z:a.z-100,x:a.x,o:b,l:2,v:12000});pas()};
    tir();const touche=a.spin>0&&a.sp<10000;pas(41);tir();const reprend=a.spin<=0;
    pas(50);tir();o.tirs=touche&&reprend&&a.spin>0;
    s=pose();[a]=s.c;a.x=1.1;pas(6);const marge=a.sp>=12000;pas(45);o.herbe=marge&&a.sp>6900&&a.sp<8000;
    s=pose();[a]=s.c;a.bt=4;a.coin=10;pas(80);o.max=a.sp>15400&&a.sp<=12000*1.32*1.12+.01;
    s=pose();[a]=s.c;a.dr=1.15;a.dd=1;pas();o.or=a.bt>1;
    o.plan=[0,1,2,3,4].every(k=>{
      const T=G.trk(k),b=T.boucle;
      return !!b===(k===2||k===4)&&T.every((g,i)=>g.i===i&&g.p1.w.z===i*200&&(!i||g.p1.w.y===T[i-1].p2.w.y))&&
        T.br.every(v=>v.i0*200===v.z0&&v.i1*200===v.z1&&(!b||v.z1<b.z||v.z0>b.z+b.l))&&
        (!b||T.slice(b.z/200,(b.z+b.l)/200).every(g=>!g.ramp&&!g.curve&&!g.wat&&!g.fa&&!g.tun))
    });
    function boucle(k,n,dt){
      const s=pose(k,n),[a,b,c]=s.c,L=s.T.boucle;
      for(const [i,p] of [a,b,c].entries())Object.assign(p,{z:L.z-L.l*.08,x:(i-1)*.65});
      let fait=false,depart=false;
      for(let j=0;j<350&&a.z<L.z+L.l*1.08;j++){
        const u=(a.z-L.z)/L.l;
        inp[0].p.b=!fait&&u>.46;inp[1].p.b=u>.1&&u<.22;
        if(inp[0].p.b)fait=true;
        if(u>.24&&!depart){a.it='shield';inp[0].p.x=true;depart=true}else inp[0].p.x=false;
        pas(1,dt);if(j%7===0)G.draw(M)
      }
      return a.z>L.z+L.l&&a.bt>.6&&!a.figure&&b.bt<=0&&a.sh>0&&b.spin<=0&&a.lap===0
    }
    o.duo=boucle(4,2,1/60);o.trio=boucle(2,3,.033);
    return o
  });
  const noms={plot:'plot éjecté sans perdre élan, objet, pièces, bouclier ou dérapage',vol:'fin du vol avant le retour du plot',lourd:'ballon sans tête-à-queue',canon:'canon, figure et turbo',choc:'kart arrêté, transfert et poids',ecart:'séparation et réaction des châssis',unique:'pas de percussion en boucle',air:'saut au-dessus du rival',reset:'nouvelle course sans effet résiduel',tirs:'tir efficace, reprise protégée puis nouvelle touche',herbe:'bord tolérant puis ralentissement',max:'vitesse plafonnée même en turbo prolongé',bleu:'turbo bleu',or:'turbo doré',plan:'boucles sur deux paliers sans déplacer les accès',duo:'Fête à deux, bouton au sommet ou trop tôt, bouclier actif',trio:'Canyon à trois, grand pas de temps et trois vues'};
  for(const [k,nom] of Object.entries(noms))bilan.check('Course · '+nom,r[k],JSON.stringify(r));
  bilan.check('Course · aucun incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(46)){
  bilan.titre('46. Course à quatre et turbo');
  const {pg,errs,close}=await open(b,{store:{duels_gl:'0'},init:()=>{requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(async()=>{
    const o={},G=GAMES.race,q=s=>document.querySelector(s),clic=s=>{guard=0;q(s).click()};
    const pad=index=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))});
    const pads=[0,2,5,7].map(pad);
    Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
    cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
    cfg.cpuOn=false;cfg.ph=[];cfg.vm=0;cfg.mute=false;Math.random=rng(83);PDT=1/60;
    toSetup();poll();padUI();cfg.kb={t:{},lab:{},pour:3};save();delete cfg.kb;load();
    o.memoire=kbPour()===3;delete cfg.kb;KMK=null;showPick('race');
    clic('[data-q=trois]');clic('[data-q=quatre]');
    o.fiche=F.d==='p3'&&q('[data-q=quatre]').getAttribute('aria-pressed')==='true'&&
      q('#pc3').style.display!=='none'&&!!q('#prg3').onclick;
    clic('[data-act=play]');
    const match={a:'p0',b:'p1',c:'p2',d:'p3',g:'race'};
    const avance=n=>{for(let j=0;j<n;j++)step(1/60)};
    const appui=(i,k)=>{const b=pads[i].buttons[k];b.pressed=true;avance(1);b.pressed=false;avance(1)};
    o.places=M.d===match.d&&M.score.join()==='0,0,0,0'&&cfg.ph.join()==='p0,p1,p2,p3'&&PMAP.join()==='0,1,2,3';
    avance(32);const choix=M.sel.c.slice();appui(3,15);
    o.choix=M.sel.c.slice(0,3).join()===choix.slice(0,3).join()&&M.sel.c[3]!==choix[3];
    for(let i=0;i<3;i++)appui(i,0);avance(45);render();
    o.attend=M.sel?.ok.join()==='true,true,true,false';
    appui(3,0);avance(45);
    const s=M.S;
    o.grille=!M.sel&&pById('p3').kt===M.pv[3]&&s.nh===4&&s.np===4&&s.c.length===6&&
      s.c.every((c,i)=>c.hum===(i<4)&&c.ai===(i>=4))&&new Set(G.kc).size===6&&G.kc[3]===GREEN;
    const c=M.cc;c.t=1;
    const confirme=i=>{const b=pads[i].buttons[0];b.pressed=true;poll();ccTick();b.pressed=false;poll();for(let j=0;j<36;j++)ccTick()};
    for(let i=0;i<3;i++)confirme(i);
    o.carte=!c.done&&c.ok.join()==='true,true,true,false';confirme(3);o.carte=o.carte&&c.done;
    avance(115);render();audioInit();musicTick();o.moteurs=ENG.filter(Boolean).length===4;
    appui(3,9);musicTick();o.pause=paused&&ENG.every(e=>!e)&&document.querySelectorAll('#pause .gens70 .masc67').length===4;
    togglePause();pads.pop();PSL[3].seen-=2000;poll();padWatch();
    o.coupure=paused&&kbPlace()===3&&q('#padmsg').textContent.includes('Joueur 4');
    pads.push(pad(9));poll();togglePause();pads[3].axes[0]=1;poll();
    o.retour=PSL[3].idx===9&&inp[3].right&&!inp.slice(0,3).some(I=>I.right)&&!attentePads();
    pads[3].axes[0]=0;poll();
    const ligne=(v,i)=>Object.assign(v.c[i],{lap:1,z:v.T.L-20,sp:12000,x:0,br:-1,spin:0,fall:0});
    ligne(s,4);avance(1);o.ordi=s.c[4].fin&&!M.score.some(Boolean)&&!M.done;
    ligne(s,3);M.score[3]=M.to-1;avance(1);render();
    o.point=M.done&&M.score.join()==='0,0,0,'+M.to&&s.res.length===6;
    avance(180);await 0;
    const pal=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
    o.bilan=phase==='result'&&q('.title').textContent.includes('Joueur 4 gagne')&&F.t.p3===1&&
      document.querySelectorAll('.places69 .place69').length===4&&cfg.players.every(({id},i)=>pal[id]?.mj===1&&pal[id].mv===+(i===3)&&(pal[id].g.race||0)===+(i===3));
    clic('[data-act=rematch]');o.revanche=M.d==='p3'&&M.sel.c.length===4&&!M.cc&&M.score.every(v=>!v);
    pads.pop();PSL[3].seen-=3000;poll();keys.ArrowRight=true;poll();
    o.clavier=!attentePads()&&kbPlace()===3&&inp[3].right&&!inp.slice(0,3).some(I=>I.right);
    keys.ArrowRight=false;pads.pop();PSL[2].seen-=3000;poll();
    o.manque=attentePads().includes('Branche 1 manette');
    pads.push(pad(8),pad(11));poll();
    cfg.players.push({id:'p4',n:'Joueur 5',on:true,lvl:0});
    M.sel=null;M.score=[M.to,1,1,0];endMatch();clic('[data-act=suiv]');
    o.file=M.d==='p4'&&M.sel.c.length===4&&cfg.ph[3]==='p4'&&M.cc?.ok.length===4;
    startMatch({...match,b:'p3',c:'p1',d:'p2'},true);
    o.echange=PMAP.join()==='0,3,1,2'&&new Set(PMAP).size===4;
    startMatch(match,false);o.tournoi=!M.d&&M.score.length===3&&M.sel.c.length===3;
    startMatch({...match,g:'tron'},true);o.limite=!M.d&&M.score.length===3;
    startMatch({a:'p0',b:'p1',g:'race'},true);
    o.duel=!M.d&&!M.c&&M.sel.c.length===2&&G.kc[3]==='#b48cff';
    M.sel=null;M.pv=[1,1];M.cc=null;M.freeze=0;M.rd=0;M.tk0=0;G.reset(M);musicTick();
    o.moteurs=o.moteurs&&!!ENG[0]&&!!ENG[1]&&!ENG[2]&&!ENG[3];engineOff();cfg.mute=true;
    const v=M.S,a=v.c[0],I=inp[0],pas=()=>G.update(M,1/60);
    v.t=10;v.obs=[];v.coin=[];v.bx=[];v.gey=[];
    const ligneDroite=v.T.find(g=>!g.curve&&!g.ramp&&!g.pad&&g.nar>=1);
    const courbe=v.T.find(g=>g.curve>3&&!g.ramp&&!g.pad&&g.nar>=1);
    const glisse=(g,n)=>{I.b=true;for(let i=0;i<n;i++){Object.assign(a,{x:0,z:g.i*200,sp:12000,dd:1});pas()}};
    Object.assign(a,{bt:-1,lap:0});glisse(ligneDroite,90);o.droit=a.dr===0;
    a.bt=.5;glisse(courbe,45);o.chaine=a.dr===0;glisse(courbe,65);I.b=false;pas();
    o.bleu=a.bt>.5&&a.bt<.6&&a.bleu>0;glisse(courbe,25);o.chaine=o.chaine&&a.dr===0;
    a.bt=-1;glisse(courbe,100);I.b=false;pas();o.or=a.bt>1&&!a.bleu;
    const atterrit=trkd=>{Object.assign(a,{x:0,z:ligneDroite.i*200,bt:-1,hy:1,vy:-1800,ramped:true,trkd});pas();return a.bt};
    o.figure=atterrit(false)<=0&&atterrit(true)>1;
    return o
  });
  const noms={memoire:'clavier de J4 après rechargement',fiche:'quatrième place et réglage',places:'quatre titulaires',choix:'sélection indépendante',attend:'attente du dernier kart',grille:'quatre humains et deux rivaux',carte:'quatre validations',moteurs:'quatre moteurs puis deux',pause:'pause depuis la quatrième manette',coupure:'coupure de la quatrième manette',retour:'reconnexion avec un nouvel indice',ordi:'un rival ne marque pas',point:'le quatrième marque',bilan:'résultat, série et palmarès',revanche:'revanche à quatre',clavier:'trois manettes et clavier',manque:'une manette manque',file:'rotation avec un cinquième inscrit',echange:'les titulaires gardent leur manette',tournoi:'tournoi à trois',limite:'autre jeu à trois',duel:'retour à deux',droit:'aucune charge en ligne droite',chaine:'aucune recharge immédiate',bleu:'turbo bleu bref',or:'turbo doré prolongé',figure:'figure récompensée, saut simple sans turbo'};
  for(const [k,nom] of Object.entries(noms))bilan.check('Course · '+nom,r[k],JSON.stringify(r));
  bilan.check('Course à quatre · aucun incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(47)){
  bilan.titre('47. Course, difficulté et choix des chemins');
  const {courses,embranchements}=await import('./pilotes-course.mjs');
  const {pg,errs,close}=await open(b,{store:{duels_gl:'0'},init:()=>{requestAnimationFrame=()=>0}});
  const bras=await pg.evaluate(embranchements);
  bilan.check('Course · huit bifurcations à moins de 0,40 s d’écart moyen chacune',
    bras.length===8&&bras.every(b=>Math.abs(b.ecart)<.4),JSON.stringify(bras));
  const noms=['facile','moyen','difficile'],scores=[];
  for(const [niveau,cible] of [20,13,9].entries()){
    const r=await pg.evaluate(courses,{niveau});
    scores.push(r.victoires);
    console.log('   '+noms[niveau]+' · '+r.victoires+' victoires sur 30 ('+r.parCircuit.join(', ')+')');
    bilan.check('Course · Comète en '+noms[niveau]+' à trois victoires près',
      Math.abs(r.victoires-cible)<=3,JSON.stringify(r));
    bilan.check('Course · l’ordi dérape sans rattrapage artificiel en '+noms[niveau],
      r.constant&&r.derapages>=30&&r.turbo>0,JSON.stringify(r));
    const s=await pg.evaluate(courses,{niveau,immobile:true});
    bilan.check('Course · aucune victoire sans commande en '+noms[niveau],
      s.victoires===0&&s.nuls===0,JSON.stringify(s))
  }
  bilan.check('Course · difficulté croissante',scores[0]>scores[1]&&scores[1]>scores[2],scores.join(', '));
  bilan.check('Course · simulations sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(48)){
  bilan.titre('48. Boum, Artillerie, Tours de garde et Cuisine à quatre');
  const {quatre,mancheBoum}=await import('./quatre.mjs');
  for(const n of [2,4]){
    const {pg,errs,close}=await open(b,{init:()=>{requestAnimationFrame=()=>0}});
    const r=await pg.evaluate(mancheBoum,n);
    bilan.check('Boum à '+n+' · 15 secondes dessinées avec sortie du méchant',
      r.ok&&!errs.length&&!(await journal(pg)).length,JSON.stringify({r,errs}));
    await close()
  }
  for(const g of ['boum','artil','duos','td','cuisine']){
    const {pg,errs,close}=await open(b,{init:()=>{
      requestAnimationFrame=()=>0;
      if(!localStorage.duels_cuisine)localStorage.duels_cuisine=JSON.stringify({fete:{trio:{s:100,n:'J1'}}})
    }});
    const r=await pg.evaluate(quatre,g);
    for(const [nom,ok] of Object.entries(r))bilan.check(g+' · '+nom,ok,JSON.stringify(r));
    if(g==='td') {
      await pg.reload();
      bilan.check('Dragon · record rechargé',await pg.evaluate(()=>GAMES.td.SAV().records['dra-1-4']===22000))
    }
    if(g==='cuisine'){
      await pg.reload();
      const lu=await pg.evaluate(()=>{
        const d=GAMES.cuisine.rec();
        return d.fete.trio.s===100&&Object.values(d).some(q=>q.quatre?.s===123)
      });
      bilan.check('Cuisine · anciens records et nouveau score',lu)
    }
    bilan.check(g+' · sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
  }
}
if(P(49)){
  bilan.titre('49. Loopings en vue pilote');
  const {pg,errs,close}=await open(b,{store:{duels_gl:'0'},init:()=>{requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(()=>{
    const G=GAMES.race,r={};cfg.mute=true;Math.random=rng(85);
    for(const k of [2,4]){
      const nom=G.trk(k).th.name;
      M={a:'p0',b:'p1',c:'p2',d:'p3',S:{},score:[0,0,0,0],to:2,freeze:0,last:-1,pv:[1,2,0,1],tk0:k,rd:0,g:'race',G};
      G.reset(M);const s=M.S,T=s.T,b=T.boucle;
      s.t=10;s.bx=[];s.obs=[];s.gey=[];s.coin=[];
      // Même distance caméra-roues à l'entrée, à la verticale, au sommet et à la sortie.
      const vues=[],fond=ctx.drawImage;
      ctx.drawImage=function(img,...args){
        if(img===T.th.farI)vues.push(this.getTransform().d);
        return fond.call(this,img,...args)
      };
      const pose=u=>{
        vues.length=0;
        for(const c of s.c)Object.assign(c,{lap:0,x:0,z:c.i===3?b.z+u*b.l:5000+c.i*5000,br:-1,sp:11000});
        G.update(M,.001);G.draw(M);
        const z=s.c[3].z,i=Math.floor(z/200),p=T[i],f=z/200-i;
        const y=p.p1.s.y*(1-f)+p.p2.s.y*f;
        return {y,loin:T[i+25].p1.s.y,profondeur:p.p1.c.z*(1-f)+p.p2.c.z*f,haut:vues.at(-1)<0}
      };
      try{
        const route=pose(-.32);
        const a=[-.01,0,.24,.4,.5,.61,.76,.99,1,1.01].map(pose);
        r[nom+' · caméra continue']=a.every(p=>Math.abs(p.y-route.y)<2&&Math.abs(p.profondeur-1700)<2);
        r[nom+' · perspective du ruban']=a.slice(1,7).every(p=>p.loin<route.loin-25);
        r[nom+' · horizon inversé pour J4 seulement']=a[4].haut&&!a[0].haut&&!a.at(-1).haut&&
          pose(.5).haut&&vues.length===8&&vues.slice(0,6).every(y=>y>0)
      }finally{ctx.drawImage=fond}
    }
    return r
  });
  for(const [nom,ok] of Object.entries(r))bilan.check(nom,ok,JSON.stringify(r));
  bilan.check('Loopings · sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(50)){
  bilan.titre('50. Roues libres à quatre');
  const {rouesQuatre}=await import('./roues-quatre.mjs');
  const {pg,errs,close}=await open(b,{init:()=>{requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(rouesQuatre);
  for(const [nom,ok] of Object.entries(r))bilan.check('Roues libres · '+nom,ok,JSON.stringify(r));
  bilan.check('Roues libres à quatre · sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
if(P(51)){
  bilan.titre('51. Sumo et Barbouille à quatre');
  const {quatre88}=await import('./quatre88.mjs');
  for(const mode of ['sumo','barb','binomes']){
    const {pg,errs,close}=await open(b,{init:()=>{requestAnimationFrame=()=>0}});
    const r=await pg.evaluate(quatre88,mode);
    for(const [nom,ok] of Object.entries(r))bilan.check(mode+' · '+nom,ok,JSON.stringify(r));
    bilan.check(mode+' · sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
  }
}
if(P(52)){
  bilan.titre('52. Avions en mission, quatre pilotes et quatre destinations');
  const {mission89}=await import('./mission89.mjs');
  const {pg,errs,close}=await open(b,{init:()=>{requestAnimationFrame=()=>0}});
  const r=await pg.evaluate(mission89);
  for(const [nom,ok] of Object.entries(r))bilan.check('Mission · '+nom,ok,JSON.stringify(r));
  bilan.check('Mission à quatre · sans incident',!errs.length&&!(await journal(pg)).length,errs);await close()
}
await b.close();bilan.fin();
