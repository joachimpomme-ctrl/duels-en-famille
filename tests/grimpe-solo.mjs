// Passage du trio au solo et courses reproductibles avec le véritable ordi.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  const url=ADRESSE+'?grimpe=1&solo=1',init=()=>{requestAnimationFrame=()=>1};
  const {pg,errs}=await open(b,{url,init});
  const etat=()=>pg.evaluate(()=>[F.a,F.b,F.c,document.querySelector('[data-v^="adversaire:"].sel').textContent]);
  const choix=k=>pg.locator('[data-v="adversaire:'+k+'"]').click({timeout:4000});
  assert.deepEqual(await etat(),['p0','cpu',null,'Ordi moyen']);
  await choix(0);
  await pg.locator('[data-q="trois"]').click();
  assert.equal((await etat())[2],'p2');
  await choix(1);
  assert.deepEqual(await etat(),['p0','cpu',null,'Ordi facile']);
  assert.equal(await pg.locator('[data-q="trois"]').count(),0);
  await choix(3);
  await pg.locator('[data-act="play"]').click();
  assert.ok(await pg.evaluate(()=>M.b===CPU&&!M.c&&M.S.ordi.niveau===2&&M.cc.ok[1]&&!M.cc.ok[0]));
  for(const mains of [0,1]){
    console.log(mains?'Deux mains':'Arcade');
    const stats=await pg.evaluate(mains=>{
      cfg.mute=true;
      const G=GAMES.grimpe,op=G.opts.find(x=>x.id==='adversaire'),resultats=[];
      G.opts.find(x=>x.id==='geste').set(mains);
      for(let k=0;k<3;k++){
        op.set(k+1);
        for(const hz of [30,60,120]){
          const durees=[];
          for(let graine=1;graine<=6;graine++){
            startMatch({g:'grimpe',a:'p0',b:CPU},true);
            M.cc=null;M.freeze=0;M.msg='';
            const s=M.S,p=s.p[1];
            s.ordi.hasard=rng(307*graine);
            let sauts=0;
            while(!s.fin&&s.t<90){
              const avant=p.vol,q=p.q;
              PDT=1/hz;CLK+=PDT;poll();
              if(p.vol!==avant||p.q!==q)throw Error('Déplacement avant la résolution des commandes');
              G.update(M,PDT);
              if(p.vol!==avant&&p.vol?.genre==='bond')sauts++
            }
            if(!s.fin||M.score[1]!==1||p.q.n!==35)throw Error('Mur inachevé '+JSON.stringify([mains,k,hz,graine,p.q,p.main,p.elan,p.court,p.long,s.ordi.plan]));
            durees.push({temps:s.t,sauts})
          }
          const moyenne=cle=>+(durees.reduce((a,d)=>a+d[cle],0)/durees.length).toFixed(2);
          resultats.push({niveau:CPUL[k],hz,manches:durees.length,secondes:moyenne('temps'),sauts:moyenne('sauts')})
        }
      }
      return {resultats,erreurs:ERRS.list()}
    },mains);
    assert.deepEqual([...stats.erreurs,...errs],[]);
    console.table(stats.resultats);
    for(const hz of [30,60,120]){
      const [facile,moyen,fort]=stats.resultats.filter(x=>x.hz===hz);
      assert.ok(facile.secondes>moyen.secondes+4&&moyen.secondes>fort.secondes+4);
      assert.ok(facile.sauts<moyen.sauts&&moyen.sauts<fort.sauts)
    }
  }
  const store={'duels-famille-v2':JSON.stringify({cfg:{players:[{n:'Joueur 1',id:'p0',on:true,lvl:0}]}})};
  const seul=await open(b,{url:ADRESSE+'?grimpe=1',init,store});
  assert.ok(await seul.pg.evaluate(()=>F.b===CPU&&!F.c&&GAMES.grimpe.opts.find(o=>o.id==='adversaire').choix.length===3));
  assert.deepEqual(seul.errs,[]);
  console.log('Solo, trio et 108 arrivées au sommet vérifiés.')
}finally{await b.close()}
