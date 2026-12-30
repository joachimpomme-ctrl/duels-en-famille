// Passage du trio au solo et courses reproductibles avec le véritable ordi.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  const url=ADRESSE+'?grimpe=1&solo=1',init=()=>{requestAnimationFrame=()=>1};
  const {pg,errs}=await open(b,{url,init});
  const etat=()=>pg.evaluate(()=>[F.a,F.b,F.c,cfg.cpu]);
  const clic=s=>pg.locator(s).click({timeout:6000});
  const changer=()=>clic('[data-q="det"]');
  const droite=v=>clic('[data-act="R"][data-v="'+v+'"]');
  assert.deepEqual(await etat(),['p0','cpu',null,1]);
  await changer();await droite('p1');await changer();
  await clic('[data-q="trois"]');
  assert.equal((await etat())[2],'p2');
  await changer();await droite('cpu');
  assert.deepEqual(await etat(),['p0','cpu',null,1]);
  assert.equal(await pg.locator('[data-q="trois"]').count(),0);
  await clic('[data-act="lvl"]');await changer();
  await pg.locator('[data-act="play"]').click();
  assert.ok(await pg.evaluate(()=>M.b===CPU&&!M.c&&M.S.ordi.niveau===2&&M.cc.ok[1]&&!M.cc.ok[0]));
  for(const mur of [1,2,3]){
    console.log('Mur '+mur);
    const stats=await pg.evaluate(mur=>{
      cfg.mute=true;
      const G=GAMES.grimpe,resultats=[];
      G.opts.find(x=>x.id==='mur').set(mur);
      for(let k=0;k<3;k++){
        cfg.cpu=k;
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
            if(!s.fin||M.score[1]!==1||p.q.n!==35)throw Error('Mur inachevé '+JSON.stringify([mur,k,hz,graine,p.q,p.court,p.long,s.ordi.plan]));
            durees.push({temps:s.t,sauts})
          }
          const moyenne=cle=>+(durees.reduce((a,d)=>a+d[cle],0)/durees.length).toFixed(2);
          resultats.push({niveau:CPUL[k],hz,manches:durees.length,secondes:moyenne('temps'),sauts:moyenne('sauts')})
        }
      }
      return {resultats,erreurs:ERRS.list()}
    },mur);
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
  assert.ok(await seul.pg.evaluate(()=>F.b===CPU&&!F.c&&!!document.querySelector('[data-act=lvl]')));
  assert.deepEqual(seul.errs,[]);
  console.log('Solo, trio et 162 arrivées au sommet vérifiés.')
}finally{await b.close()}
