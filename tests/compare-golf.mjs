// Rejouer les mêmes appuis sur les 22 trous. Le fichier du lot précédent
// est fourni en argument, les deux pages s'exécutent hors ligne.
import {pathToFileURL} from 'node:url';
import {launch,open} from './lib.mjs';
if(!process.argv[2])throw Error('Usage : node compare-golf.mjs /chemin/avant.html');
const navigateur=await launch();
try{
  const init=()=>{window.requestAnimationFrame=()=>1};
  const avant=await open(navigateur,{url:pathToFileURL(process.argv[2]).href,init});
  const apres=await open(navigateur,{init});
  function trou({n,k}){
    let graine=7700+k*10+n;
    Math.random=()=>((graine=(Math.imul(graine,1664525)+1013904223)>>>0)/4294967296);
    cfg.players=[0,1,2].map(i=>({n:'Joueur '+(i+1),on:true,lvl:0,id:'p'+i}));
    cfg.mute=true;CLK=0;SHK=0;PT.length=0;
    for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
    F={a:'p0',b:'p1',c:n===3?'p2':null,g:'golf',t:{}};
    startMatch({...F},true);M.cc=null;M.freeze=0;M.msg='';M.hq=[k];M.G.reset(M);
    const s=M.S,etapes=[],age=s.b.map(()=>0);
    for(let j=0;j<3720&&!s.fin;j++){
      s.b.forEach((b,i)=>{
        const I=inp[i],t=age[i]=b.st===0&&b.frz<=0?age[i]+1:0;
        const court=(b.n+i+k)%4===2,charge=14+((k*13+i*19+b.n*17)%49);
        const touche=court?'b':'x';
        I.p[touche]=t===8;I[touche]=t>=8&&t<8+charge;
        I.left=i===1&&t>0&&t<5;I.right=i===2&&t>0&&t<6
      });
      PDT=1/60;CLK+=PDT;ptUpdate(PDT);M.G.update(M,PDT);
      if(j%180===0){render();ccTick()}
      etapes.push(JSON.stringify([M.score,s.win,...s.b.map(b=>[b.x,b.y,b.vx,b.vy,b.a,b.st,b.air,b.ch,b.n,b.frz,b.hv,b.mag])]))
    }
    const bilan={trou:s.k,fin:s.fin,score:M.score,stats:s.n,pas:etapes.length};
    toSetup();return{etapes,bilan,erreurs:ERRS.list()}
  }
  for(const n of [2,3]){
    const total={joueurs:n,trous:0,pas:0,tirs:0,chocs:0,eau:0,temps:0};
    for(let k=0;k<22;k++){
      const a=await avant.pg.evaluate(trou,{n,k}),b=await apres.pg.evaluate(trou,{n,k});
      const j=a.etapes.findIndex((v,i)=>v!==b.etapes[i]);
      if(j!==-1||!a.bilan.fin||a.bilan.trou!==k||JSON.stringify(a.bilan)!==JSON.stringify(b.bilan)||a.erreurs.length||b.erreurs.length)
        throw Error(JSON.stringify({n,k,j,avant:a.bilan,apres:b.bilan,erreurs:[...a.erreurs,...b.erreurs]}));
      total.trous++;total.pas+=a.bilan.pas;
      const t=a.bilan.stats;total.tirs+=t.strokes;total.chocs+=t.hit;total.eau+=t.water;total.temps+=t.time
    }
    console.log(JSON.stringify(total))
  }
  if(avant.errs.length||apres.errs.length)throw Error(JSON.stringify([...avant.errs,...apres.errs]))
}finally{await navigateur.close()}
