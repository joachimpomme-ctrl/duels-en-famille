// Deux et trois manettes simulées, avec les mêmes boutons que sur le mur.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  for(const n of [2,3]){
    const {pg,errs}=await open(b,{url:ADRESSE+'?grimpe=1'+(n===3?'&mains=1':''),arg:n,init:n=>{
      requestAnimationFrame=()=>1;
      window.pads=Array.from({length:n},(_,index)=>({index,connected:true,id:'USB Gamepad '+index,mapping:'',
        axes:[0,0],buttons:Array.from({length:10},()=>({pressed:false}))}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
    }});
    if(n===3)await pg.locator('[data-q="trois"]').click();
    else await pg.locator('[data-v="geste:1"]').click();
    assert.equal(await pg.locator('[data-v="geste:1"].sel').count(),1);
    await pg.locator('[data-act="play"]').click();
    const res=await pg.evaluate(n=>{
      const s=M.S,ps=s.p;
      let nb=0;
      function ok(v,t){if(!v)throw Error(t+' à '+s.t);nb++}
      ok(s.mains&&ps.length===n&&M.G.keys.x.includes('gauche')&&M.G.keys.b.includes('droite'),'fiche');
      M.cc=null;M.freeze=0;M.msg='';cfg.mute=true;
      function geste(t,x,b,dx=0){
        for(const g of pads){
          g.buttons[0].pressed=x;g.buttons[2].pressed=b;
          g.axes[0]=g.index===1?-dx:dx
        }
        for(let i=0;i<t;i++){PDT=1/60;CLK+=PDT;poll();M.G.update(M,PDT)}
      }
      geste(6,true,false);
      ok(ps.every(p=>p.main===1&&p.court.q.n===1),'main gauche');
      geste(30,true,true);
      ok(ps.every(p=>p.main===2&&p.q.n===1&&!p.vol),'transfert');
      geste(6,false,true,1);
      const cibles=ps.map(p=>p.court.q);
      geste(1,true,true,1);geste(30,true,false);
      ok(ps.every((p,i)=>p.q===cibles[i]&&p.main===1&&p.q.n===2),'main droite et reprise');
      geste(8,false,false);geste(1,true,false);
      ok(ps.every(p=>p.q.n===2&&!p.vol),'tolérance');
      geste(40,false,false);
      ok(ps.every(p=>p.q.n===1&&!p.vol&&!p.main),'chute et rattrapage');
      geste(12,true,false,1);geste(12,false,false);
      ok(ps.every(p=>p.q.n===1&&!p.vol),'un seul bouton ne grimpe pas');
      M.G.reset(M);
      const S=M.S;
      for(const p of S.p)p.q=S.lignes[7][[0,2,1][p.i]];
      geste(10,true,false,1);
      ok(S.p.every(p=>!p.court&&!p.long),'le vide demande de l’élan');
      for(let f=0;f<210&&!S.p[0].long;f++)geste(1,true,false,1);
      const rail=S.p[0].long?.q;
      ok(rail&&rail.n===9,'rail à portée');
      geste(3,true,false);geste(1,true,true);geste(52,false,true);
      ok(S.p[0].q===rail,'élan et saisie après relâchement de la croix');
      render();ccTick();
      return {nb,erreurs:ERRS.list()}
    },n);
    assert.deepEqual([...res.erreurs,...errs],[]);
    console.log(n+' manettes, '+res.nb+' vérifications réussies')
  }
}finally{await b.close()}
