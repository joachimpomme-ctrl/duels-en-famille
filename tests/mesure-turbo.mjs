// Un premier tour par essai. Même trajectoire visée, mêmes graines et mêmes karts
// pour chaque profil. Le pourcentage compte le turbo actif, sans la traînée visuelle.
import {pathToFileURL} from 'node:url';
import {launch,open,INDEX} from './lib.mjs';
const b=await launch();
try{
  for(const fichier of process.argv.length>2?process.argv.slice(2):[INDEX]){
    const {pg,errs,close}=await open(b,{url:pathToFileURL(fichier).href,init:()=>{window.requestAnimationFrame=()=>0}});
    console.log(fichier);
    for(const profil of ['simple','virage','attaque','chaîne']){
      const lignes=await pg.evaluate(profil=>{
        cfg.mute=true;
        const G=GAMES.race,essais=[],actif=profil==='attaque'||profil==='chaîne';
        for(let k=0;k<5;k++)for(let j=0;j<9;j++){
          Math.random=rng(43+j);
          M={a:'p0',b:CPU,g:'race',S:{},score:[0,0],pv:[j%3,1],to:2,rd:0,G,tk0:k};
          G.reset(M);
          const s=M.S,c=s.c[0],I=inp[0],boucle=s.T.boucle;
          let pas=0,turbo=0,serie=0,max=0;
          for(let t=0;t<60*90&&c.lap<1;t++){
            const g=s.T[Math.floor(c.z/200)],e=c.x+c.sv*.15-g.curve*.17;
            I.left=e>.12;I.right=e<-.12;
            I.b=profil==='chaîne'?c.dr<.54:profil!=='simple'&&Math.abs(g.curve)>2.6;
            I.p={};
            if(actif){
              const u=boucle?(c.z-boucle.z)/boucle.l:-1;
              I.p.b=t===0||c.hy>160&&c.ramped&&!c.trkd||u>.47&&u<.51&&!c.figure;
              I.p.x=!!c.it&&t%40===0
            }
            G.update(M,1/60);
            if(c.lap===0){
              pas++;
              if(c.bt>0){turbo++;serie++;max=Math.max(max,serie)}else serie=0
            }
          }
          if(c.lap!==1)throw Error('Tour inachevé sur '+s.T.th.name);
          essais.push({circuit:s.T.th.name,pas,turbo,max,duree:s.t})
        }
        return essais
      },profil);
      if(errs.length)throw Error(errs.join(' / '));
      console.table([...new Set(lignes.map(q=>q.circuit)),null].map(circuit=>{
        const groupe=lignes.filter(q=>!circuit||q.circuit===circuit);
        const somme=k=>groupe.reduce((n,q)=>n+q[k],0);
        return {profil,circuit:circuit||'Ensemble',tours:groupe.length,
          'turbo (%)':(100*somme('turbo')/somme('pas')).toFixed(1),
          'plus longue poussée (s)':(Math.max(...groupe.map(q=>q.max))/60).toFixed(2),
          'départ et tour (s)':(somme('duree')/groupe.length).toFixed(2)}
      }))
    }
    await close()
  }
}finally{await b.close()}
