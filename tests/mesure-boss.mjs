// Défis ou niveaux complets, ordi moyen, horloge à 60 Hz. Aucun achat injecté.
import {launch,open} from './lib.mjs';
const mondes=(process.env.MONDES||'0,1,2,3,4').split(',').map(Number);
const direct=process.env.CAMPAGNE!=='1',sans=process.env.SANS_RIPOSTE==='1';
const b=await launch(),players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
try{
  const {pg,errs}=await open(b,{store:{'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:true,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=()=>{}});
  console.log('boss,defi,heros,essai,victoire,vies,combat_s,total_s,phase,attaques,issue,or,tours');
  for(let essai=1;essai<=Number(process.env.ESSAIS||5);essai++)
    for(const m of mondes)for(const defi of (sans?[1]:[0,1,2]))for(const nh of [1,2,3]){
      const ligne=await pg.evaluate(({essai,m,defi,nh,direct,sans})=>{
        let seed=720000+essai*1000+m*100+nh;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
        const G=GAMES.td;
        Object.assign(G.TDC,{m,k:4,b:nh===1?'__seul':'p1',assaut:direct,lg:1,defi});
        startMatch({a:'p0',b:nh===1?CPU:'p1',c:nh===3?'p2':null,g:'td'},true);
        const s=M.S;M.cc=null;M.freeze=0;
        if(s.assaut!==direct||s.nh!==nh||s.defi!==defi)throw Error('Configuration incorrecte');
        let n=0;
        while(!M.done&&n++<60*900){
          PDT=1/60;CLK+=PDT;
          for(const h of s.h){
            const I=inp[h.i],a=G.bot(M,h.i)||{};
            // Contre-épreuve en Costaud. Garder les déplacements mais retirer
            // le bouton 1 au héros chargé de répondre pendant l’alerte.
            if(sans&&s.duel?.cibles.some(q=>q.i===h.i))a.x=false;
            for(const q of BT){I.p[q]=!!a[q]&&!I[q];I[q]=!!a[q]}
          }
          G.update(M,PDT)
        }
        if(!s.fin)throw Error('Délai dépassé');
        const d=s.duel;
        const ligne=[['Dragon','Reine','Vaisseau','Capitaine','Roi'][m],G.DEFIS[defi].n,nh,essai,+s.fin.win,s.vies,
          d?.e?d.chrono.toFixed(1):'',(n/60).toFixed(1),d?.e?.phase||0,d?.cycle||0,
          !d?'vagues':d.vaincu?'vaincu':d.e?.fuite?'fuite':'base perdue',s.or,s.n.construit];
        toSetup();return ligne
      },{essai,m,defi,nh,direct,sans});
      console.log(ligne.join(','))
    }
  if(errs.length)throw Error(errs.join('\n'))
}finally{await b.close()}
