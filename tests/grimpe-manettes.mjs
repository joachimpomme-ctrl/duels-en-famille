// Deux et trois manettes simulées, avec les mêmes boutons que sur le mur.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  for(const n of [2,3]){
    const {pg,errs}=await open(b,{url:ADRESSE+'?grimpe=1',arg:n,init:n=>{
      requestAnimationFrame=()=>1;
      window.pads=Array.from({length:n},(_,index)=>({index,connected:true,id:'USB Gamepad '+index,mapping:'',
        axes:[0,0],buttons:Array.from({length:10},()=>({pressed:false}))}));
      Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
    }});
    if(n===3)await pg.locator('[data-q="trois"]').click();
    await pg.locator('[data-v="mur:1"]').click();
    assert.equal(await pg.locator('[data-v="mur:1"].sel').count(),1);
    await pg.locator('[data-act="play"]').click();
    const res=await pg.evaluate(n=>{
      const s=M.S,ps=s.p;
      let nb=0;
      function ok(v,t){if(!v)throw Error(t+' à '+s.t);nb++}
      ok(s.site===0&&ps.length===n&&M.G.keys.x==='Grimper'&&M.G.keys.b.includes('2'),'fiche');
      M.cc=null;M.freeze=0;M.msg='';cfg.mute=true;
      function geste(t,x,b,dx=0){
        for(const g of pads){
          g.buttons[0].pressed=x;g.buttons[2].pressed=b;
          g.axes[0]=g.index===1?-dx:dx
        }
        for(let i=0;i<t;i++){PDT=1/60;CLK+=PDT;poll();M.G.update(M,PDT)}
      }
      geste(50,true,false);
      ok(ps.every(p=>p.q.n===1&&!p.vol),'appui maintenu');
      geste(8,false,false,1);
      const cibles=ps.map(p=>p.court.q);
      geste(1,true,false,1);geste(40,false,false);
      ok(ps.every((p,i)=>p.q===cibles[i]&&p.q.n===2),'visée de chaque manette');
      for(const [k,site] of [0,1,2].entries()){
        M.G.opts.find(o=>o.id==='mur').set(site+1);M.G.reset(M);
        const S=M.S,trou=S.lignes.findIndex(l=>!l.length);
        ok(S.site===k&&trou>0,'mur choisi');
        for(const p of S.p){
          const l=S.lignes[trou-1];
          p.q=l[[0,l.length-1,0][p.i]]
        }
        geste(10,true,false,1);
        ok(S.p.every(p=>!p.court&&!p.vol),'le vide demande le second bouton');
        for(let f=0;f<210&&!S.p[0].long;f++)geste(1,false,false,1);
        const rail=S.p[0].long?.q;
        ok(rail&&rail.n===trou+1,'rail à portée');
        geste(3,false,false);geste(1,false,true);geste(52,false,false);
        ok(S.p[0].q===rail,'saut après relâchement de la croix')
      }
      render();ccTick();
      return {nb,erreurs:ERRS.list()}
    },n);
    assert.deepEqual([...res.erreurs,...errs],[]);
    console.log(n+' manettes, '+res.nb+' vérifications réussies')
  }
}finally{await b.close()}
