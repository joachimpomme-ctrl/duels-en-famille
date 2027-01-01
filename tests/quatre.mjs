// Passage par la fiche, puis quatre manettes indépendantes, y compris sur les deux jeux coopératifs.
export async function quatre(g){
  const r={},clic=s=>{guard=0;document.querySelector(s).click()};
  const pads=[0,2,5,7].map(index=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
  cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  cfg.cpuOn=false;cfg.ph=[];cfg.vm=0;cfg.mute=true;Math.random=rng(85);PDT=1/60;
  const duo=g==='duos';if(duo)g='artil';
  toSetup();poll();padUI();clic('#grille [data-g='+g+']');
  clic('[data-q=trois]');clic('[data-q=quatre]');
  if(duo)clic('[data-v="duos:1"]');
  clic('[data-act='+({td:'dplay',cuisine:'tplay'}[g]||'play')+']');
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
  function tous(k){for(const I of inp)I.p[k]=true;avance()}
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
  if(g==='boum'||g==='artil'){
    endMatch();await 0;
    const pal=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
    r['palmarès et cumul']=cfg.players.every(({id},i)=>pal[id]?.mj===1&&pal[id].mv===+(i===3||duo&&i===1)&&(F.t[id]||0)===pal[id].mv);
    clic('[data-act=rematch]');r.revanche=M.d==='p3'&&!!M.duos===duo&&M.score.every(v=>!v)
  }
  if(g==='td'){
    for(let m=0;m<5;m++)for(let k=0;k<5;k++){
      Object.assign(G.TDC,{m,k,assaut:false});G.reset(M);const s=M.S;
      r['25 départs']=(r['25 départs']??true)&&s.nh===4&&new Set(s.h.map(h=>h.x+','+h.y)).size===4
    }
    Object.assign(G.TDC,{m:0,k:0});G.reset(M);
    let s=M.S;s.or=2000;
    for(const h of s.h){
      h.x=100+h.i*200;
      for(h.y=156;h.y<480&&G.okSite(s,h.x,h.y);h.y+=8){}
    }
    tous('b');render();r['menus simultanés']=s.h.every(h=>h.menu&&h.menu.mx>=100&&h.menu.mx<860)&&new Set(s.h.map(h=>h.menu.mx+','+h.menu.my)).size===4;
    tous('up');r['quatre constructions']=s.pads.length===4;
    Object.assign(G.TDC,{m:0,k:4,assaut:true,defi:1});G.reset(M);
    s=M.S;s.wi=s.L.v.length-2;s.cd=.01;avance(181);
    const b=s.duel;s.q=[];s.e=[b.e];b.e.d=340;
    for(let j=0;j<4;j++){
      const x=220+j*150,y=250,t={k:'arc',x,y,lv:0,a:0,feu:0,tir:0,neuf:0,pan:0,cd:200};
      s.pads.push({x,y,t,j})
    }
    avance();G.blesse(s,b.e,1e8,0);avance(145);render();r['dragon à quatre']=b.cibles.length===4;
    G.blesse(s,b.e,1e8,0);avance(100);s.t=220;endMatch();
    r.record=G.SAV().records['dra-1-4']===22000
  }
  if(g==='cuisine'){
    for(let m=0;m<5;m++)for(let k=0;k<5;k++){
      G.cur.niv={m,k};G.reset(M);const s=M.S;
      r['25 services']=(r['25 services']??true)&&s.quatre&&s.ck.length===4&&!!s.car
    }
    G.cur.niv=null;
    for(let lieu=0;lieu<G.lieux.length;lieu++){
      G.cur.lieu=lieu;G.reset(M);const s=M.S;
      r['deux passages '+lieu]=s.T.filter(q=>q.c===7&&q.k==='.').length>=2&&s.cf.et[0]>s.L.duo.et[0]
    }
    const s=M.S,x=s.ck.map(c=>c.x);inp[3].right=true;avance(8);render();
    r['J4 autonome']=s.ck[3].x>x[3]&&s.ck.slice(0,3).every((c,i)=>c.x===x[i]);
    s.sc=123;s.t=.001;avance();endMatch();
    r.record=JSON.parse(localStorage.duels_cuisine)[s.L.id]?.quatre?.s===123
  }
  return r
}

// Exécuter le dessin à chaque pas. La trappe s'allume avant que le méchant ne sorte.
export function mancheBoum(n){
  cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  cfg.mute=true;cfg.cpuOn=false;Math.random=rng(85+n);
  F={a:'p0',b:'p1',c:n===4?'p2':null,d:n===4?'p3':null,g:'boum',t:{}};
  startMatch({...F},true);
  M.cc=null;M.freeze=0;M.msg='';PDT=1/30;
  const s=M.S,r={joueurs:s.p.length,images:0,trappe:false,sorti:false};
  for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
  try{
    for(let i=0;i<450;i++){
      CLK+=PDT;M.G.update(M,PDT);ptUpdate(PDT);
      ctx.save();
      try{M.G.draw(M)}finally{ctx.restore()}
      r.images++;r.trappe||=!!s.tw;r.sorti||=s.mo.some(o=>o.st===1)
    }
  }catch(e){r.erreur=String(e)}
  r.temps=s.t;r.mechants=s.n.mob;
  r.ok=r.joueurs===n&&r.images===450&&Math.abs(s.t-15)<.001&&r.trappe&&r.sorti&&r.mechants>0&&!s.fin&&!M.done;
  return r
}
