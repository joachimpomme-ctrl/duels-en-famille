// Du choix de la destination à la revanche, avec quatre manettes indépendantes.
export async function mission89(){
  const r={},clic=s=>{guard=0;document.querySelector(s).click()};
  const pads=[0,2,5,7].map(index=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
  cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  cfg.cpuOn=false;cfg.ph=[];cfg.vm=0;cfg.mute=true;Math.random=rng(85);PDT=1/60;
  const g='raid';
  cfg.players[3].aid=1;
  toSetup();poll();padUI();clic('#grille [data-g=raid]');
  clic('[data-q=trois]');clic('[data-q=quatre]');
  clic('[data-act=CK][data-v="2"]');
  r['quatre destinations illustrées']=document.querySelectorAll('#panelBody [data-act=CK] img').length===4&&F.ck===2;
  clic('[data-act=play]');
  const tic=n=>{for(let j=0;j<n;j++)step(PDT)};
  const appui=(i,k)=>{const b=pads[i].buttons[k];b.pressed=true;tic(1);b.pressed=false;tic(1)};
  tic(35);render();const choix=M.sel.c[3];appui(3,15);
  for(let i=0;i<3;i++)appui(i,0);
  tic(45);r['choix attend J4']=M.sel?.ok.join()==='true,true,true,false';
  appui(3,0);tic(45);r['choix individuel']=M.pv?.length===4&&M.pv[3]!==choix&&M.pv[3]===cfg.players[3].av;
  const G=M.G,c=M.cc;c.t=1;
  for(let i=0;i<4;i++){
    const b=pads[i].buttons[0];b.pressed=true;poll();ccTick();b.pressed=false;poll();
    for(let j=0;j<36;j++)ccTick();
    if(i===2)r['attend J4']=!c.done&&c.ok.join()==='true,true,true,false'
  }
  r['quatre prêts']=c.done&&M.d==='p3'&&PMAP.join()==='0,1,2,3';
  M.cc=null;M.freeze=0;M.msg='';
  function calme(){for(const I of inp)for(const k of BT)I[k]=I.p[k]=false}
  function pas(n=1,dt=PDT){
    for(let i=0;i<n&&!M.done&&!M.pending;i++){CLK+=dt;ptUpdate(dt);G.update(M,dt)}
    render();calme()
  }
  const s=M.S,p=s.p[3];
  r['départs et bouclier de J4']=s.zone===2&&new Set(s.p.map(o=>o.x)).size===4&&p.sh&&s.p.slice(0,3).every(o=>!o.sh);
  pas(34);const depart=p.x;inp[3].x=inp[3].left=inp[3].b=true;pas(8);
  r['virage, tir et accélération indépendants']=p.x<depart&&p.bz&&s.bl.some(b=>b.o===3)&&s.p[0].fuel===1;
  p.sh=false;p.hp=1;p.inv=0;p.sc=500;
  s.eb.push({x:p.x,y:p.y,vx:0,vy:0,l:1});pas();
  r['J4 abattu']=p.dead===3&&p.sc===300;
  s.boss=true;s.en=[];s.q=[];s.prochain=300;pas(137);
  r['balise de retour']=p.dead>0&&p.dead<1;pas(45);
  r['retour de J4']=p.x===590&&p.inv>1.9&&p.hp===p.T.hp;
  s.sites=[{x:p.x,y:p.y,t:0}];pas(4);
  r['SOS crédité une fois']=p.sc===450&&!s.sites.length;
  M.score[3]=M.to-1;s.end=.01;pas();
  r['meilleur score']=s.gagnant===3&&M.done&&M.score[3]===M.to;
  endMatch();await 0;
  const pal=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
  r['palmarès et cumul']=cfg.players.every(({id},i)=>pal[id]?.mj===1&&pal[id].mv===+(i===3)&&(F.t[id]||0)===pal[id].mv);
  clic('[data-act=rematch]');
  r['revanche à quatre']=M.sel.c.length===4&&M.d==='p3'&&M.score.every(v=>!v);
  function departVol(k,n=4,libre=true){
    F.ck=k;
    startMatch({g,a:'p0',b:'p1',c:n>=3?'p2':null,d:n===4?'p3':null},libre);
    M.sel=M.cc=null;M.freeze=0;M.pv=Array(n).fill(0);G.reset(M);return M.S
  }
  const liste=Array.from({length:8},()=>departVol(null).zone);
  r['deux rotations sans répétition']=new Set(liste.slice(0,4)).size===4&&new Set(liste.slice(4)).size===4&&liste[3]!==liste[4];
  const tournoi=departVol(2,4,false);
  r['tournoi classique']=!M.d&&tournoi.p.length===3&&tournoi.zone===0;
  for(let k=0;k<4;k++){
    let ok=true;
    for(const n of [2,3,4]){
      const v=departVol(k,n);pas(181);
      ok&&=v.zone===k&&v.p.length===n&&v.p.every(q=>Number.isFinite(q.x+q.y))&&v.en.length>0&&(k===0?!v.sites.length:v.sites.length>0);
      const t=v.sites[0]?.t;pas(4,0);ok&&=t===v.sites[0]?.t;
      v.en=[];v.q=[];v.wv=3;pas();
      const boss=v.en[0];ok&&=boss.k==='B'&&boss.mh===(n===4?85:55);
      v.sites=[];v.eb=[];v.prochain=999;
      Object.assign(boss,{cd:.3,y:176});
      pas();ok&&=boss.annonce===0&&!v.eb.length;
      pas(19);
      ok&&=boss.pat===1&&(k===1?v.sites.length>0:v.eb.length===[7,0,11,20][k]);
      v.eb=[];v.sites=[];boss.hp=1;
      v.ms.push({x:boss.x,y:boss.y,a:0,o:n-1,l:1});
      pas(160);ok&&=v.kb===n-1&&v.epave?.n===7&&v.gagnant===n-1&&M.score[n-1]===1;
      G.reset(M);ok&&=v.zone===k&&!v.sites.length&&!v.epave&&!v.boss
    }
    r[G.circuits[k]+' à 2, 3 et 4, vagues, pause, attaque et fin']=ok
  }
  const lave=departVol(1),a=lave.p[3];a.inv=0;a.sh=false;
  lave.sites=[{x:a.x,y:a.y,t:1.47}];pas();
  r['pas de dégât avant le signal']=a.hp===a.T.hp;pas(3);
  r['une éruption, une seule vie']=a.hp===a.T.hp-1&&lave.p[2].hp===a.T.hp;
  const espace=departVol(3),b=espace.p[3];espace.sites=[{x:b.x,y:b.y,t:0}];b.cd=0;pas();
  inp[3].x=true;pas();
  r['anneau puis trois tirs de J4']=b.tri>4&&espace.bl.filter(t=>t.o===3).length===3&&!espace.sites.length;
  return r
}
