// Un premier tour sans tir, à 60 pas par seconde. Le robot tient le bouton en courbe.
// Les cinq autres karts jouent normalement. Les chiffres ne mesurent pas le plaisir.
import {pathToFileURL} from 'node:url';
import {launch,open,INDEX} from './lib.mjs';
const b=await launch();
try{
  for(const fichier of process.argv.length>2?process.argv.slice(2):[INDEX]){
    const {pg,errs,close}=await open(b,{url:pathToFileURL(fichier).href,init:()=>{window.requestAnimationFrame=()=>0}});
    const stats=await pg.evaluate(()=>{
      cfg.mute=true;
      const G=GAMES.race,essais=[];
      for(let k=0;k<5;k++)for(let j=0;j<9;j++){
        Math.random=rng(43+j);
        M={a:'p0',b:CPU,g:'race',S:{},score:[0,0],pv:[j%3,1],to:2,rd:0,G,tk0:k};
        G.reset(M);
        const s=M.S,c=s.c[0],I=inp[0];
        let lent=0,tours=0;
        for(let t=0;t<60*90&&c.lap<1;t++){
          const g=s.T[Math.floor(c.z/200)],e=c.x+c.sv*.15-g.curve*.17;
          I.left=e>.12;I.right=e<-.12;I.b=Math.abs(g.curve)>2.6;I.p={};
          const avant=c.spin;
          G.update(M,1/60);
          if(c.lap===0){lent+=+(c.sp<6000);tours+=+(c.spin>avant)}
        }
        if(c.lap!==1)throw Error('Tour inachevé sur '+s.T.th.name);
        essais.push({circuit:s.T.th.name,duree:s.t,lent:lent/60,tours})
      }
      return essais
    });
    if(errs.length)throw Error(errs.join(' / '));
    console.log(fichier);
    console.table([...new Set(stats.map(q=>q.circuit)),null].map(circuit=>{
      const lignes=stats.filter(q=>!circuit||q.circuit===circuit);
      const moyenne=k=>(lignes.reduce((n,q)=>n+q[k],0)/lignes.length).toFixed(2);
      return {circuit:circuit||'Ensemble',essais:lignes.length,'départ et tour (s)':moyenne('duree'),
        'sous 50 % en piste (s)':moyenne('lent'),'têtes-à-queue':moyenne('tours')}
    }));
    await close()
  }
}finally{await b.close()}
