// Passage par la fiche, puis quatre manettes indépendantes, puis résultats et revanche.
export async function quatre88(mode){
  const r={},clic=s=>{guard=0;document.querySelector(s).click()};
  const pads=[0,2,5,7].map(index=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
  cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  cfg.cpuOn=false;cfg.ph=[];cfg.vm=0;cfg.mute=true;Math.random=rng(85);PDT=1/60;
  const duo=mode==='binomes',g=duo?'barb':mode;
  cfg.players[3].aid=1;
  if(g==='barb')GAMES.barb.opts[0].set(+duo);
  toSetup();poll();padUI();clic('#grille [data-g='+g+']');
  clic('[data-q=trois]');clic('[data-q=quatre]');
  if(g==='barb')F.ck=0;
  if(duo)clic('[data-v="binomes:1"]');
  clic('[data-act=play]');
  if(g==='sumo'){
    const tic=n=>{for(let j=0;j<n;j++)step(PDT)};
    const appui=(i,k)=>{const b=pads[i].buttons[k];b.pressed=true;tic(1);b.pressed=false;tic(1)};
    tic(35);render();const choix=M.sel.c[3];appui(3,15);
    for(let i=0;i<3;i++)appui(i,0);
    tic(45);r['choix attend J4']=M.sel?.ok.join()==='true,true,true,false';
    appui(3,0);tic(45);r['choix individuel']=M.sb?.length===4&&M.sb[3]!==choix&&M.sb[3]===cfg.players[3].sb;
  }
  const G=M.G,c=M.cc;c.t=1;
  for(let i=0;i<4;i++){
    const b=pads[i].buttons[0];b.pressed=true;poll();ccTick();b.pressed=false;poll();
    for(let j=0;j<36;j++)ccTick();
    if(i===2)r['attend J4']=!c.done&&c.ok.join()==='true,true,true,false'
  }
  r['quatre prêts']=c.done&&M.d==='p3'&&PMAP.join()==='0,1,2,3';
  M.cc=null;M.freeze=0;M.msg='';
  function calme(){for(const I of inp)for(const k of BT)I[k]=I.p[k]=false}
  function avance(n=1){for(let j=0;j<n&&!M.done;j++){CLK+=PDT;G.update(M,PDT);ptUpdate(PDT)}calme()}

  calme();
  if(g==='boum'){
    for(let j=0;j<3;j++){
      if(j)G.reset(M);const s=M.S;
      const libre=s.p.every(p=>{const q=p.y*15+p.x;return s.tr[q]!==6&&!s.g[q+(p.x?-1:1)]&&!s.g[q+(p.y?-15:15)]});
      tous('x');render();
      r['deux issues et quatre bombes, terrain '+j]=libre&&s.bm.map(b=>b.o).join()==='0,1,2,3';
      if(j===2)r.portails=s.tp[60]===104&&s.tp[104]===60
    }
    G.reset(M);M.S.t=44;avance(180);
    r['fermeture symétrique']=M.S.p.every(p=>!p.alive)&&!M.score.some(Boolean);
    G.reset(M);M.score[3]=M.to-1;
    for(let i=0;i<3;i++)G.kill(M.S,i,3);
    avance(140);r['dernier debout']=M.done&&M.score[3]===M.to
  }
  if(g==='artil'){
    const zones=new Set(),premiers=new Set();
    for(let j=0;j<8;j++){
      window.ARTTPL=j;window.ARTN=3;G.reset(M);const s=M.S;
      const xs=s.p.map(p=>p.x).sort((a,b)=>a-b);
      zones.add(xs.indexOf(s.p[0].x));premiers.add(s.turn);
      r['douze chars espacés sur huit terrains']=(r['douze chars espacés sur huit terrains']??true)&&s.tp===j&&s.p.length===12&&xs.every((x,i)=>!i||x-xs[i-1]>=135)&&s.p.every(p=>p.y<s.wl);
      if(j===0)render()
    }
    r.rotation=zones.size===4&&premiers.size===4;
    window.ARTN=1;G.reset(M);const s=M.S;
    if(duo){
      s.p[0].hp=0;s.turn=1;
      const tours=[s.turn];
      for(let j=0;j<5;j++){G.next(s);tours.push(s.turn)}
      r.alternance=tours.join()==='1,2,3,2,1,2'
    }
    for(const p of s.p)if(p.tm!==3)p.hp=0;
    M.score=[0,duo?M.to-1:0,0,M.to-1];s.ph='boom';s.pt=0;avance(5);
    r.victoire=M.done&&M.score[3]===M.to&&M.score[1]===(duo?M.to:0)
  }
  const s=M.S;
  r['aide individuelle de J4']=[0,1,2,3].map(AID).join()==='0,0,0,1';
  if(g==='sumo'){
    M.sb=[2,2,2,2];
    let stable=true;
    for(let k=0;k<3;k++){
      M.vf=k;M.ar=null;G.reset(M);avance(160);render();
      stable&&=s.vr===k&&s.p.length===4&&s.p.every(p=>Number.isFinite(p.x+p.y)&&!p.out);
    }
    r['trois variantes jouées et dessinées']=stable;
    M.vf=0;M.ar=null;G.reset(M);
    const [a,b,c]=s.p;
    [[380,295],[449,295],[530,295],[470,427]].forEach(([x,y],i)=>Object.assign(s.p[i],{x,y,tcd:0}));
    inp[0].right=inp[0].x=inp[0].b=inp[0].p.x=true;avance();
    r['saisie du voisin']=a.gr?.cible===b;
    inp[0].right=true;avance(29);render();
    r['projection en chaîne']=s.n.thr===1&&s.n.chaine===1&&c.vx>0;
    M.ar=null;G.reset(M);
    M.score[3]=M.to-1;
    s.p[0].x=740;avance();render();
    r['première sortie sans finir']=!!s.p[0].out&&!M.done&&!M.pending;
    s.p[1].x=740;s.p[2].x=220;avance();
    r['dernier debout']=s.ko?.w===3&&M.done&&M.score[3]===M.to;
  }else{
    r['couleurs et équipes']=s.p.map(p=>p.camp).join()===(duo?'0,1,0,1':'0,1,2,3')&&s.ct.length===(duo?2:4);
    avance(55);const p=s.p[3],x=p.x;inp[3].left=true;inp[3].p.b=true;avance(8);render();
    r['J4 bouge et lance son ballon']=p.x<x&&s.vol[0]?.o===p.camp;
    if(duo){
      Object.assign(s.p[1],{x:310,y:240});Object.assign(p,{x:330,y:240,f:.15});
      avance();r['pas de choc allié']=!s.p[1].st&&!s.n.choc;
      G.cases(s,60,180,200,180,12,2);G.cases(s,200,180,200,320,12,2);
      G.cases(s,200,320,60,320,12,2);G.cases(s,60,320,60,180,12,2);
      const avant=s.ct[1];G.boucle(s,1);r['boucle jaune']=s.ct[1]>avant&&s.n.boucle>0;
      M.score[1]=M.to-1;
    }
    M.score[3]=M.to-1;G.tache(s,630,360,105,p.camp+1);
    G.cloture(s);s.over=4;render();inp[3].p.a=true;avance();
    r['victoire et points']=M.done&&M.score.join()===[0,duo?M.to:0,0,M.to].join();
  }
  if(M.done){
    endMatch();await 0;
    const pal=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
    r['palmarès et cumul']=cfg.players.every(({id},i)=>pal[id]?.mj===1&&pal[id].mv===+(i===3||duo&&i===1)&&(F.t[id]||0)===pal[id].mv);
    clic('[data-act=rematch]');r.revanche=M.d==='p3'&&!!M.duos===duo&&M.score.every(v=>!v);
  }else r.revanche=false;
  if(g==='barb'&&!duo){
    const relance=k=>{G.opts[0].set(k);startMatch(F,true);M.cc=null;M.freeze=0;return M.S};
    const t=relance(2),objectifs=[];
    for(let j=0;j<3;j++){
      if(j){M.pending=false;G.reset(M)}
      objectifs.push(t.ob);avance(60);render();
      G.tache(t,480,295,700,4);G.cloture(t);t.over=4;inp[3].p.a=true;avance()
    }
    r['trois étapes en coopération']=M.done&&objectifs.join()==='78,74,70'&&M.score.every(v=>v===3);
    const v=relance(3);avance(30);render();
    r['huit modèles équitables']=G.formes.length===8&&G.formes.every((_,k)=>{
      const a=G.modele(k,4).a,tailles=v.p.map(p=>a.reduce((n,q,i)=>n+(q&&i%96*10+5>=p.zx0&&i%96*10+5<=p.zx1?1:0),0));
      return tailles[0]>0&&new Set(tailles).size===1
    });
    for(let i=0;i<v.g.length;i++)if(i%96>=72&&v.mod.a[i])v.g[i]=4;
    G.cloture(v);v.over=4;render();r['dessin de J4']=v.res.w===3&&v.res.pc[3]===100;
  }
  return r
}
