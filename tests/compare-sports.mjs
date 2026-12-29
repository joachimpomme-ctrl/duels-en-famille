// Rejouer chaque échange sur deux versions du jeu, à 60 images par seconde.
// Depuis tests, passer en argument le chemin du fichier index.html de référence.
import {pathToFileURL} from 'node:url';
import {launch,open} from './lib.mjs';
if(!process.argv[2])throw Error('Usage : node compare-sports.mjs /chemin/avant.html');
const navigateur=await launch();
try{
  const init=()=>{window.requestAnimationFrame=()=>1};
  const avant=await open(navigateur,{url:pathToFileURL(process.argv[2]).href,init});
  const apres=await open(navigateur,{init});
  function echange({g,k,v,tr,cpu}){
    cfg.players=[0,1].map(i=>({n:'Joueur '+(i+1),on:true,lvl:0,id:'p'+i}));
    cfg.cpu=cpu;cfg.mute=true;
    let graine=74+cpu+3*(k+4*v);
    Math.random=()=>((graine=(Math.imul(graine,1664525)+1013904223)>>>0)/4294967296);
    CLK=1;SHK=0;F={a:'p0',b:'p1',g,t:{}};
    window.VOLV=v;window.VOLT=tr;startMatch({...F},true);
    M.pn=g==='volley'?-1:k-1;M.v0=k;M.G.reset(M);M.cc=null;M.freeze=0;M.msg='';
    for(const I of inp)for(const q of BT)I[q]=I.p[q]=false;
    const s=M.S,images=[];
    if(g==='volley'?s.vn!==k||s.vr!==v||(v===3&&s.tr!==tr):s.ct!==k)throw Error('Mauvais terrain');
    for(let j=0;j<1800&&!M.pending&&!M.done;j++){
      PDT=1/60;CLK+=PDT;
      for(let i=0;i<2;i++){
        const a=M.G.bot(M,i),I=inp[i];
        for(const q of BT){I.p[q]=!!a[q]&&!I[q];I[q]=!!a[q]}
      }
      M.G.update(M,PDT);ptUpdate(PDT);
      const b=s.b;
      images.push(JSON.stringify([b.x,b.y,b.vx,b.vy,b.spin,b.fire,s.heat,s.fu,s.hs,s.n,M.score,
        ...s.p.map(p=>[p.x,p.y,p.vx,p.vy,p.en,p.bcd,p.dcd,p.st,p.dv])]))
    }
    const point=!!(M.pending||M.done);
    toSetup();return{images,point}
  }
  for(const g of ['volley','pong']){
    let essais=0,total=0,points=0;
    for(let cpu=0;cpu<3;cpu++)for(let k=0;k<4;k++)for(let mode=0;mode<(g==='volley'?6:1);mode++){
      const cas={g,k,v:Math.min(mode,3),tr:Math.max(mode-3,0),cpu};
      const [a,b]=await Promise.all([avant,apres].map(page=>page.pg.evaluate(echange,cas)));
      const j=a.images.findIndex((ligne,i)=>ligne!==b.images[i]);
      if(j>=0||a.images.length!==b.images.length||a.point!==b.point)
        throw Error(JSON.stringify({cas,j,avant:a.images[j],apres:b.images[j]}));
      essais++;total+=a.images.length;if(a.point)points++
    }
    console.log(g,essais,'échanges dont',points,'terminés,',total,'images identiques pour les données de jeu')
  }
  if(avant.errs.length||apres.errs.length)throw Error(JSON.stringify([...avant.errs,...apres.errs]))
}finally{await navigateur.close()}
