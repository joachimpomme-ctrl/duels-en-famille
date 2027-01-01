// Quatre manettes dès la fiche. Les six pistes sont parcourues avec le moteur du jeu.
export async function rouesQuatre(){
  const g=GAMES.ride,r={},clic=s=>{guard=0;document.querySelector(s).click()};
  const pads=[0,2,5,7].map(index=>({index,connected:true,id:'USB Gamepad',mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false}))}));
  Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
  cfg.players=Array.from({length:4},(_,i)=>({id:'p'+i,n:'Joueur '+(i+1),on:true,lvl:0}));
  cfg.cpuOn=false;cfg.ph=[];cfg.vm=0;cfg.mute=true;Math.random=rng(87);PDT=1/60;
  toSetup();poll();padUI();clic('#grille [data-g=ride]');clic('[data-q=trois]');clic('[data-q=quatre]');
  r.fiche=F.d==='p3'&&document.querySelector('#panelBody').textContent.includes('quart d’écran');
  clic('[data-act=play]');
  const avance=n=>{for(let j=0;j<n;j++)step(PDT)};
  const appui=(i,k)=>{const b=pads[i].buttons[k];b.pressed=true;avance(1);b.pressed=false;avance(1)};
  avance(32);render();
  r['choix commun']=M.sel.c.join()==='0,0,0,0'&&PMAP.join()==='0,1,2,3';
  appui(3,14);appui(1,15);appui(2,14);
  for(let i=0;i<3;i++)appui(i,0);
  avance(45);render();
  r['attente de J4']=M.sel?.ok.join()==='true,true,true,false';
  appui(3,0);appui(3,13);
  r['J4 change d’avis']=M.sel?.ok.join()==='true,true,true,false';
  appui(3,0);avance(45);
  r['engins mémorisés']=M.pv.join()==='0,1,2,2'&&cfg.players.every((p,i)=>p.eg===M.pv[i])&&M.S.p.length===4;
  const c=M.cc;c.t=1;
  for(let i=0;i<4;i++){
    const b=pads[i].buttons[0];b.pressed=true;poll();ccTick();b.pressed=false;poll();
    for(let j=0;j<36;j++)ccTick();
    if(i===2)r['carte des commandes']=!c.done&&c.ok.join()==='true,true,true,false'
  }
  r['carte des commandes']&&=c.done;
  avance(95);appui(3,0);render();
  r['seul J4 saute']=M.S.p.every(p=>p.mode===+(p.i===3));
  const init=k=>{M.pf=k;g.reset(M);return M.S};
  const image=()=>{render();g.hudx(M)};
  const pas=()=>{CLK+=PDT;ptUpdate(PDT);g.update(M,PDT)};
  let alignes=true;
  for(let k=0;k<6;k++){
    const s=init(k);
    alignes&&=s.p.every(p=>p.x===s.T.start);
    let cadre=true;
    for(let f=0;f<8200&&!s.fin;f++){
      for(const p of s.p){
        const I=inp[p.i];I.p.x=(f+17*p.i)%(92+p.i*22)===0;
        I.b=p.i===2&&p.vy<100;I.up=p.i===1&&p.vy<80
      }
      pas();
      if(f%120===0)image();
      for(const p of s.p){
        const y=(p.y-p.cy)*p.zm;
        if(!(y>=120&&y<=222&&p.zm<=.85))cadre=false
      }
    }
    image();
    r[s.T.name]=cadre&&s.T.k===k&&s.fin&&s.nf>0&&s.res.rows.length===4&&s.res.rows.every(q=>Number.isFinite(q.tot)&&q.tot===q.fig+q.bonus)
  }
  r['même départ']=alignes;
  for(const I of inp)for(const k of BT)I[k]=I.p[k]=false;
  const ligne=(ecarts,pts)=>{
    const s=init(0);
    for(const p of s.p){
      const x=s.T.fin-ecarts[p.i];
      Object.assign(p,{x,y:g.sol(s.T,x),sp:330,score:pts[p.i]})
    }
    for(let i=0;i<320&&!s.fin;i++)pas();
    for(let i=0;i<115;i++)pas();
    image();return s
  };
  let s=ligne([4,3,2,1],[0,0,0,0]);
  r['arrivées dans la même image']=s.p.map(p=>p.rank).join()==='3,2,1,0'&&s.res.w===3;
  // Engins identiques pour obtenir quatre passages exactement au même instant.
  const choix=M.pv;M.pv=[0,0,0,0];
  s=ligne([3,3,3,3],[0,0,0,0]);
  r['égalité exacte']=s.res.w===-1&&s.res.rows.every(q=>q.bonus===1000);
  M.pv=choix;
  inp[3].p.a=true;pas();inp[3].p.a=false;
  r['égalité rejouée']=M.pending&&!M.score.some(Boolean);
  avance(80);M.freeze=0;M.msg='';
  s=init(0);s.p[3].x-=50;s.p[2].x+=20;s.p[3].obj='missile';
  r['missile de J4']=g.lance(s,s.p[3])&&s.mis[0].by===3&&s.mis[0].c!==3;
  M.score[3]=M.to-1;
  s=ligne([10,70,130,200],[0,0,0,900]);
  r['figures et bonus']=s.res.rows.map(q=>q.bonus).join()==='1000,700,450,250'&&s.res.w===3&&s.res.rows[3].tot===1150;
  inp[3].p.a=true;pas();inp[3].p.a=false;
  r['victoire J4']=M.done&&M.score.join()==='0,0,0,2';
  endMatch();await 0;
  const pal=JSON.parse(localStorage.getItem('duels-famille-palmares-v1')).pl;
  r['palmarès et cumul']=cfg.players.every(({id},i)=>pal[id]?.mj===1&&pal[id].mv===+(i===3)&&(F.t[id]||0)===pal[id].mv);
  clic('[data-act=rematch]');
  r.revanche=M.d==='p3'&&M.sel.c.join()==='0,1,2,2'&&M.score.join()==='0,0,0,0';
  return r
}
