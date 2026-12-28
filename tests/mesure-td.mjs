// Un passage par carte, à pas fixe, sans dessin. La partie est jouée par les héros de l'ordi.
import {launch,open} from './lib.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const limite=Number(process.env.TOURS)||0;
const b=await launch(),players=[0,1,2].map(i=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
try{
  const {pg,errs}=await open(b,{url:process.env.JEU?pathToFileURL(resolve(process.env.JEU)).href:undefined,
    store:{'duels-famille-v2':JSON.stringify({cfg:{players,games:{},mode:'rapide',cpuOn:false,cpu:1,mute:true,v:2}})}});
  await pg.evaluate(()=>{rafOff();poll=()=>{}});
  console.log('defi,heros,monde,niveau,victoire,vies,secondes,or,vague,tours,specialites,legendaires');
  for(const defi of (process.env.DEFIS||'0,1,2').split(',').map(Number))
    for(const nh of [1,2,3])for(let m=0;m<5;m++)for(let k=0;k<5;k++){
      const ligne=await pg.evaluate(({defi,nh,m,k,limite})=>{
        const G=GAMES.td;
        let seed=71000+nh*100+m*10+k;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
        Object.assign(G.TDC,{m,k,b:nh===1?'__seul':'p1',lg:1,defi});
        startMatch({a:'p0',b:nh===1?CPU:'p1',c:nh===3?'p2':null,g:'td'},true);
        const s=M.S;M.cc=null;M.freeze=0;
        if(!s.lg||s.nh!==nh||('defi' in s&&s.defi!==defi))throw Error('Configuration incorrecte');
        for(let n=0;!M.done&&n<60*1200;n++){
          PDT=1/60;CLK+=PDT;
          // Variante facultative. Limiter les emplacements proposés à l’ordi
          // dans les mondes libres sans modifier la carte ni donner d’or.
          if(limite&&!s.mz&&s.n.construit>=limite&&s.P.L.pads.length)
            s.P={...s.P,L:{...s.P.L,pads:[]}};
          for(const h of s.h){
            const I=inp[h.i],a=G.bot(M,h.i)||{};
            for(const q of BT){I.p[q]=!!a[q]&&!I[q];I[q]=!!a[q]}
          }
          G.update(M,PDT);
        }
        if(!s.fin)throw Error('Délai dépassé');
        const ligne=[defi,nh,m+1,k+1,+s.fin.win,s.vies,Math.round(s.t),s.or,s.wi+1,s.n.construit,s.n.spec,s.n.leg||0];
        toSetup();return ligne;
      },{defi,nh,m,k,limite});
      console.log(ligne.join(','));
    }
  if(errs.length)throw Error(errs.join('\n'));
}finally{await b.close()}
