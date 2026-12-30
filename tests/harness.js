// Outils injectés dans la page pendant les tests. Ils ne modifient pas le jeu : ils comptent les surfaces de dessin et pilotent des parties en accéléré.
(()=>{
  const all=[];let made=0;const ce=Document.prototype.createElement;
  Document.prototype.createElement=function(t){const e=ce.apply(this,arguments);if(String(t).toLowerCase()==='canvas'){made++;all.push(new WeakRef(e))}return e};
  window.canv=()=>{let n=0,px=0;for(const r of all){const c=r.deref();if(!c)continue;n++;px+=c.width*c.height}return{vivantes:n,creees:made,mo:+(px*4/1048576).toFixed(1)}};
  window.heap=()=>performance.memory?+(performance.memory.usedJSHeapSize/1048576).toFixed(1):-1;
  window.rafOff=()=>{window.requestAnimationFrame=()=>0};
  // lancer une partie libre, comme le ferait l'écran de choix
  window.partie=(g,cpu)=>{F={a:cfg.players[0].id,b:cpu||cfg.players.length<2?CPU:cfg.players[1].id,g,t:{}};cfg.cpuOn=true;startMatch({a:F.a,b:F.b,g},true);passe()};
  // sauter l'écran de choix (voiture, avion, combattant) et le rappel des commandes
  window.passe=()=>{if(!M)return;if(M.sel)M.sel.ok=[true,true];if(M.cc&&!M.cc.done){M.cc.ok.fill(true);M.cc.t=2}};
  window.enJeu=()=>!!M&&phase==='play'&&!M.sel&&M.freeze<=0&&(!M.cc||M.cc.done);
  window.gagne=()=>{M.score[0]=M.to-1;M.freeze=0;M.pending=false;point(0)};
  const scan=(o,path,d,seen,out,mx)=>{if(d>7||out.length>6)return;if(typeof o==='number'){if(!isFinite(o))out.push(path+'='+o);return}
    if(!o||typeof o!=='object'||seen.has(o))return;seen.add(o);
    if(ArrayBuffer.isView(o)||o instanceof HTMLCanvasElement||o instanceof CanvasRenderingContext2D||o instanceof ImageData||o instanceof Node)return;
    if(Array.isArray(o)){if(o.length>mx.n){mx.n=o.length;mx.p=path}for(let i=0;i<Math.min(o.length,400);i++)scan(o[i],path+'['+i+']',d+1,seen,out,mx);return}
    for(const k in o){if(k==='G')continue;scan(o[k],path+'.'+k,d+1,seen,out,mx)}};
  const libre=()=>{for(let i=0;i<2;i++)for(const q of BT){inp[i][q]=false;inp[i].p[q]=false}};
  // entrées au hasard, pas de temps variables (dont zéro). mode : 'pvp' deux joueurs au hasard, 'cpu' hasard contre ordi, 'bots' ordi contre ordi.
  // Les erreurs du jeu passent par son filet : on les lit dans le journal des erreurs.
  window.fuzz=(g,steps,seed,mode,dr)=>{const r=rng(seed),res={g,mode,pas:0,err:null,nan:[],matchs:0,tabMax:0,tabOu:'',journal:0},mx={n:0,p:''},held=[{},{}],realPoll=poll,e0=ERRS.list().reduce((a,e)=>a+(e.n||1),0);
    poll=function(){const vs=!!M&&phase==='play'&&M.b===CPU;for(let i=0;i<2;i++){const s=inp[i];let n;
      if(mode==='bots'&&M&&phase==='play'){n=(!paused&&M.freeze<=0)?(M.G.bot(M,i)||{}):{};n.a=n.a||n.x||n.b}
      else if(vs&&i===1){n=(!paused&&M.freeze<=0)?(M.G.bot(M,1)||{}):{};n.a=n.a||n.x||n.b}
      else{const h=held[i];for(const q of['up','down','left','right','x','b'])if(r()<(h[q]?.08:.04))h[q]=!h[q];n=Object.assign({},h);n.a=n.x||n.b}
      for(const q of BT){const v=!!n[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};
    const start=()=>{F={a:cfg.players[0].id,b:mode==='cpu'||g==='grimpe'&&mode==='bots'?CPU:cfg.players[1].id,g,t:{}};cfg.cpuOn=true;cfg.cpu=seed%3;startMatch({a:F.a,b:F.b,g},true);res.matchs++},dts=[1/60,1/60,1/60,1/30,1/144,.033,0];
    try{start();for(let n=0;n<steps;n++){res.pas=n+1;if(phase!=='play')start();if(!M)break;
        if(M.cc&&!M.cc.done)M.cc.ok=[true,true];if(M.sel&&mode==='bots')M.sel.ok=[true,true];
        const dt=dts[(r()*dts.length)|0];PDT=dt;CLK+=dt;ptUpdate(dt);step(dt);
        if(n%dr===0){render();if(window.ccTick)ccTick()}
        if(n%200===0&&M&&M.S){const out=[];scan(M.S,'S',0,new Set(),out,mx);scan(M.score,'score',0,new Set(),out,mx);if(out.length){res.nan=out;break}}}
    }catch(e){res.err=String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}
    res.tabMax=mx.n;res.tabOu=mx.p;res.journal=ERRS.list().reduce((a,e)=>a+(e.n||1),0)-e0;poll=realPoll;libre();if(paused)togglePause();return res};
  // parties ordi contre ordi en accéléré
  window.botsRun=(g,matches,dr,maxSteps)=>{const realPoll=poll,e0=ERRS.list().reduce((a,e)=>a+(e.n||1),0);let steps=0,done=0,err=null;
    poll=function(){for(let i=0;i<2;i++){const s=inp[i];let n=(M&&phase==='play'&&!paused&&M.freeze<=0)?(M.G.bot(M,i)||{}):{};n.a=n.a||n.x||n.b;for(const q of BT){const v=!!n[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};
    // En escalade, le pilote du jeu ne prend que la deuxième manette, en duel contre l’ordi.
    const start=()=>{F={a:cfg.players[0].id,b:g==='grimpe'?CPU:cfg.players[1].id,g,t:{}};startMatch({a:F.a,b:F.b,g},true)};
    try{start();while(done<matches&&steps<maxSteps){steps++;if(phase!=='play'){done++;if(done>=matches)break;start()}if(!M)break;
      if(M.cc&&!M.cc.done)M.cc.ok=[true,true];if(M.sel)M.sel.ok=[true,true];
      PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60);if(dr&&steps%dr===0){render();if(window.ccTick)ccTick()}}}catch(e){err=String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}
    poll=realPoll;libre();return{g,done,steps,err,journal:ERRS.list().reduce((a,e)=>a+(e.n||1),0)-e0}};
  // changer de jeu brutalement, mettre en pause, recommencer, revenir au menu, n'importe quand
  window.zap=(n,seed)=>{const r=rng(seed),ids=Object.keys(GAMES),realPoll=poll,held=[{},{}],e0=ERRS.list().reduce((a,e)=>a+(e.n||1),0);let k=0,err=null;
    poll=function(){const vs=!!M&&phase==='play'&&M.b===CPU;for(let i=0;i<2;i++){const s=inp[i];let nn;
      if(vs&&i===1){nn=(!paused&&M.freeze<=0)?(M.G.bot(M,1)||{}):{};nn.a=nn.a||nn.x||nn.b}else{const h=held[i];for(const q of['up','down','left','right','x','b'])if(r()<.06)h[q]=!h[q];nn=Object.assign({},h);nn.a=nn.x||nn.b}
      for(const q of BT){const v=!!nn[q]&&q!=='start';s.p[q]=v&&!s[q];s[q]=v}}};
    try{for(k=0;k<n;k++){const g=ids[(r()*ids.length)|0],cpu=r()<.5;F={a:cfg.players[0].id,b:cpu?CPU:cfg.players[1].id,g,t:{}};cfg.cpuOn=true;startMatch({a:F.a,b:F.b,g},true);
      if(r()<.8&&M&&M.cc)M.cc.ok=[true,true];if(r()<.8&&M&&M.sel)M.sel.ok=[true,true];
      const len=(r()*320)|0;for(let i=0;i<len;i++){if(phase!=='play'||!M)break;if(M.cc&&!M.cc.done&&i>20)M.cc.ok=[true,true];if(M.sel&&i>20)M.sel.ok=[true,true];
        PDT=1/60;CLK+=PDT;ptUpdate(PDT);step(1/60);if(i%12===0){render();if(window.ccTick)ccTick()}
        if(r()<.004&&phase==='play'){togglePause();step(1/60);render();if(r()<.5)togglePause();else{const bt=document.querySelector('#restart');if(bt&&r()<.5)bt.click();else if(paused)togglePause()}}}
      if(paused)togglePause();if(r()<.5)toSetup()}}catch(e){err=String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')}
    poll=realPoll;libre();return{n:k,err,journal:ERRS.list().reduce((a,e)=>a+(e.n||1),0)-e0}};
})();
