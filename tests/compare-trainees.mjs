// Rejouer les mêmes matchs dans deux versions. Le dessin fait fondre la
// traînée des motos éliminées, donc les deux pages dessinent aux mêmes pas.
import {pathToFileURL} from 'node:url';
import {launch,open} from './lib.mjs';
if(!process.argv[2])throw Error('Usage : node compare-trainees.mjs /chemin/avant.html');
const navigateur=await launch();
try{
  const init=()=>{window.requestAnimationFrame=()=>1};
  const avant=await open(navigateur,{url:pathToFileURL(process.argv[2]).href,init});
  const apres=await open(navigateur,{init});
  function partie({n,cpu,serie}){
    let graine=7600+n*100+cpu*10+serie;
    Math.random=()=>((graine=(Math.imul(graine,1664525)+1013904223)>>>0)/4294967296);
    cfg.players=[0,1,2].map(i=>({n:'Joueur '+(i+1),on:true,lvl:0,id:'p'+i}));
    cfg.cpu=cpu;cfg.mute=true;
    CLK=0;SHK=0;PT.length=0;
    for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
    F={a:'p0',b:'p1',c:n===3?'p2':null,g:'tron',t:{}};
    startMatch({...F},true);M.cc=null;
    const donnees=[],terrains=new Set();
    let sauts=0,turbos=0,chocs=0;
    poll=()=>{
      if(M.freeze>0)return;
      for(let i=0;i<n;i++){
        const I=inp[i],o=M.G.bot(M,i)||{};
        for(const k of BT){I.p[k]=!!o[k]&&!I[k];I[k]=!!o[k]}
      }
    };
    for(let j=0;j<28800&&!M.done;j++){
      const s=M.S,ns=s.n.jump,nt=s.n.turbo,nd=s.dead?.filter(Boolean).length||0;
      terrains.add(s.ly);
      PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(PDT);
      const morts=s.dead?.filter(Boolean).length||0;
      const choc=morts>nd;
      // Échantillon du rendu et chaque choc. Contrôle du déplacement à chaque pas.
      if(j%120===0||choc){render();ccTick()}
      chocs+=Math.max(0,morts-nd);
      sauts+=Math.max(0,s.n.jump-ns);turbos+=Math.max(0,s.n.turbo-nt);
      donnees.push([s.tick,s.ly,...s.p.flatMap(p=>[p.x,p.y,p.dx,p.dy,p.j,p.shd]),...(s.dead||[]),...M.score].join(','))
    }
    const resultat={fin:M.done,score:M.score.join('-'),pas:donnees.length,terrains:[...terrains],sauts,turbos,chocs};
    toSetup();return{donnees,resultat,erreurs:ERRS.list()}
  }
  for(const n of [2,3]){
    let pas=0,sauts=0,turbos=0,chocs=0,matchs=0;
    for(const cpu of [0,1,2])for(const serie of [0,1]){
      const cas={n,cpu,serie};
      const a=await avant.pg.evaluate(partie,cas),b=await apres.pg.evaluate(partie,cas);
      const j=a.donnees.findIndex((v,i)=>v!==b.donnees[i]);
      if(j!==-1||!a.resultat.fin||JSON.stringify(a.resultat)!==JSON.stringify(b.resultat)||a.erreurs.length||b.erreurs.length)
        throw Error(JSON.stringify({cas,j,avant:a.resultat,apres:b.resultat,erreurs:[...a.erreurs,...b.erreurs]}));
      pas+=a.resultat.pas;sauts+=a.resultat.sauts;turbos+=a.resultat.turbos;chocs+=a.resultat.chocs;matchs++
    }
    console.log({joueurs:n,matchs,pas,sauts,turbos,chocs})
  }
  if(avant.errs.length||apres.errs.length)throw Error(JSON.stringify([...avant.errs,...apres.errs]))
}finally{await navigateur.close()}
