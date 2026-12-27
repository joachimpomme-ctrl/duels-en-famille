// Lot 66 : scènes déterministes, captures et contrôles ciblés du rendu Cuisine.
// node cuisine-revue.mjs /tmp/cuisine-revue ; comparer les etats.json avant/après.
import {launch,open} from './lib.mjs';
import {writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const ref=process.argv.includes('--reference');
const dir=process.argv.slice(2).find(a=>a!=='--reference')||mkdtempSync(resolve(tmpdir(),'cuisine-revue-'));
const url=process.env.JEU?pathToFileURL(resolve(process.env.JEU)).href:undefined;
mkdirSync(dir,{recursive:true});
const b=await launch(),results=[];
let checks=0;
function check(condition,label){assert.ok(condition,label);checks++}
const players=Array.from({length:3},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
const store={'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',cpuOn:true,cpu:1,mute:true,v:2}})};
async function page(){const p=await open(b,{store,url});
  await p.pg.addScriptTag({path:resolve('empreintes-page.js')});return p}
try{
 for(const [name,n,g,lieu] of [['solo',1,'cuisine',0],['duo',2,'cuisine',1],['trio',3,'cuisine',3],['duel',2,'cuisined',0]]){
  const {pg,errs,close}=await page();
  try{
   const out=await pg.evaluate(({n,g,lieu})=>{
    rafOff();__virtuel();__graine(501);poll=function(){};toSetup();
    Object.assign(GAMES.cuisine.cur,{lieu,niv:null,solo:n===1,trio:n===3?'p2':null});
    const d={a:'p0',b:n===1?CPU:'p1',g};if(n===3)d.c='p2';F={...d,t:{}};
    startMatch(d,true);
    poll=function(){for(let i=0;i<n;i++){const s=inp[i],q=M.G.bot(M,i)||{};q.a=q.a||q.x||q.b;for(const k of BT){const v=!!q[k]&&k!=='start';s.p[k]=v&&!s[k];s[k]=v}}};
    const capt=[],chain=[];
    for(let i=1;i<=2400;i++){
      if(M.cc&&!M.cc.done){M.cc.ok=[true,true,true];M.cc.t=2}
      PDT=1/60;CLK+=PDT;__avance(1000/60);ptUpdate(PDT);step(PDT);
      if(i%10===0)render();
      if(i%60===0)chain.push(__etat({S:M.S,score:M.score,freeze:M.freeze,msg:M.msg},9,400000));
      if([600,1200,2400].includes(i))capt.push({i,im:document.getElementById('cv').toDataURL('image/png')});
      if(phase!=='play')break;
    }
    const states=g==='cuisined'?M.S.k:[M.S],avant=__etat(M.S);
    // Le tremblement d'écran commun tire déjà le hasard : on l'isole ici.
    SHK=0;__graine(73);const attendu=Math.random();__graine(73);
    M.G.draw(M);M.G.draw(M);
    const pur=avant===__etat(M.S),hasard=Math.random()===attendu;
    return {chain,capt,n:states.reduce((a,s)=>a+s.ck.length,0),served:states.map(s=>s.served),err:ERRS.list(),phase,pur,hasard};
   },{n,g,lieu});
   check(out.n===n,name+' : nombre de cuisiniers');check(out.capt.length===3&&out.chain.length===40,name+' : 40 secondes, trois captures');
   check(!out.err.length&&!errs.length,name+' : journal vide');check(out.pur,name+' : dessin sans mutation');check(out.hasard,name+' : dessin sans hasard');
   for(const c of out.capt)writeFileSync(resolve(dir,name+'-'+c.i+'.png'),Buffer.from(c.im.split(',')[1],'base64'));
   delete out.capt;delete out.pur;delete out.hasard;results.push({name,...out});
   console.log(name,'joueurs',out.n,'plats',out.served,'captures 3');
  }finally{await close()}
 }
 if(!ref){
 // Surcharge volontaire : 4 commandes en cours, un client parti et un servi, en carrière.
 const {pg,errs,close}=await page();
 try{
  const out=await pg.evaluate(()=>{
   rafOff();__virtuel();__graine(84);poll=function(){};toSetup();
   Object.assign(GAMES.cuisine.cur,{lieu:0,niv:{m:0,k:0},solo:false,trio:'p2'});
   const d={a:'p0',b:'p1',c:'p2',g:'cuisine'};F={...d,t:{}};startMatch(d,true);
   const s=M.S,plat=s.L.plats[0][0];
   s.od=Array.from({length:6},(_,i)=>({d:plat,t:i===0?2:24,T:30,a:1,id:i+1,...(i===4?{out:1.04,ok:1}:i===5?{out:1.04}:{})}));
   const trace=[],old=ctx.fillText;
   ctx.fillText=function(t,x,y,w){trace.push({t:String(t),x,y,w});return old.apply(this,arguments)};
   try{SHK=0;M.G.draw(M)}finally{ctx.fillText=old}
   const noms=trace.filter(v=>v.t==='Hot-dog'&&v.w!=null);
   const badges=[1,2,3].every(i=>trace.some(v=>v.t===String(i)&&v.w==null));
   return {image:document.getElementById('cv').toDataURL('image/png'),badges,urgent:trace.some(v=>v.t==='2 s'),servi:trace.some(v=>v.t==='SERVI !'),parti:trace.some(v=>v.t==='PARTI'),bornes:noms.length===6&&noms.every(v=>v.w>0&&v.x+v.w<=W-306),journal:ERRS.list()};
  });
  for(const k of ['badges','urgent','servi','parti','bornes'])check(out[k],'Carrière à trois : '+k);
  check(!errs.length&&!out.journal.length,'Carrière à trois : journal vide');
  writeFileSync(resolve(dir,'carriere-six-tickets.png'),Buffer.from(out.image.split(',')[1],'base64'));
 }finally{await close()}
 // Contrôle de la création des sons, avec puis sans le mode muet.
 const audio=await open(b,{store,url});
 try{
  const r=await audio.pg.evaluate(()=>{
   rafOff();poll=function(){};Object.assign(GAMES.cuisine.cur,{lieu:0,niv:null,solo:true,trio:null});
   F={a:'p0',b:CPU,g:'cuisine',t:{}};startMatch({a:F.a,b:F.b,g:F.g},true);audioInit();
   if(!AC)throw Error('AudioContext indisponible');
   const s=M.S,t=s.T.find(t=>t.k==='G'),counts={tone:0,noise:0};
   const o=AC.createOscillator,z=AC.createBufferSource;
   AC.createOscillator=function(){counts.tone++;return o.call(this)};
   AC.createBufferSource=function(){counts.noise++;return z.call(this)};
   function essai(mute){cfg.mute=mute;s.nx=0;s.od=[];s.siz=0;t.it='sauc';t.p=0;t.rd=0;M.G.update(M,1/60)}
   try{essai(false);const actif={...counts};essai(true);return{actif,muet:counts.tone===actif.tone&&counts.noise===actif.noise}}finally{AC.createOscillator=o;AC.createBufferSource=z;cfg.mute=true}
  });
  check(r.actif.tone>=2&&r.actif.noise>=1,'Audio : sons de commande et cuisson créés');
  check(r.muet,'Audio : aucune création de son en mode muet');
  check(!audio.errs.length,'Audio : aucune erreur de page');
 }finally{await audio.close()}
 }
 writeFileSync(resolve(dir,'etats.json'),JSON.stringify(results));
 console.log('Tout passe : '+checks+' vérifications ; captures : '+dir);
}finally{await b.close()}

