// Prototype seulement. Aucun robot de ces essais ne fait partie du jeu.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  const {pg,errs}=await open(b,{url:ADRESSE+'?grimpe=1',init:()=>{requestAnimationFrame=()=>1}});
  assert.equal(await pg.evaluate(()=>phase),'pick');
  assert.equal(await pg.locator('[data-act="R"][data-v="cpu"]').count(),0);
  await pg.locator('[data-q="trois"]').click();
  await pg.locator('[data-v="contact:0"]').click();
  await pg.locator('[data-act="play"]').click();
  assert.ok(await pg.evaluate(()=>M.c&&M.cc&&!M.S.contact));
  const bilan=await pg.evaluate(()=>{
    let nb=0,s;
    const ok=(v,t)=>{if(!v)throw Error(t+' à '+s?.t);nb++};
    cfg.mute=true;
    function efface(){for(const I of inp)for(const k of BT)I[k]=I.p[k]=false}
    function debut(n=2,contact=true){
      efface();GAMES.grimpe.opts[0].set(+contact);
      startMatch({g:'grimpe',a:'p0',b:'p1',c:n===3?'p2':null},true);
      M.cc=null;M.freeze=0;M.msg='';s=M.S;return s.p
    }
    function pas(dt=1/60){
      PDT=dt;CLK+=dt;M.G.update(M,dt);efface()
    }
    function clic(i,b=false){const I=inp[i];I.up=true;I.p[b?'b':'x']=true}
    function place(p,n,j){p.q=s.lignes[n][j];p.vol=p.court=p.long=p.attente=null}
    function course(n,mode,hz,i){
      const ps=debut(n),p=ps[i];let gestes=0,sauts=0,tour=0,pret=0;
      while(!s.fin&&s.t<55){
        const libre=!p.vol,depart=p.vol?.fin??s.t;
        if(!libre)pret=depart;
        const raccourci=mode!=='haut'&&p.long;
        if(mode==='réaction'?libre&&s.t+1e-8>=pret+.08:tour%Math.round(hz/10)===0)clic(i,!!raccourci);
        inp[i].up=true;
        const avant=p.vol,cam=s.cam;
        pas(1/hz);tour++;
        if(avant!==p.vol&&p.vol){gestes++;if(p.vol.genre==='bond')sauts++}
        if(Math.abs(cam-s.cam)>4.7/hz+1e-6)throw Error('caméra trop rapide');
        if(tour%300===1){render();ccTick()}
      }
      ok(s.fin&&p.q.n===65&&M.score[i]===1,'arrivée '+mode);
      return {n,hz,mode,gestes,sauts,temps:+s.t.toFixed(3)}
    }
    const courses=[];
    for(const n of [2,3])for(const hz of [30,60,120]){
      const lent=course(n,'haut',hz,0),vite=course(n,'saut',hz,n-1),humain=course(n,'réaction',hz,1);
      ok(vite.temps<lent.temps*.8&&lent.gestes===65,'avantage des raccourcis '+JSON.stringify([lent,vite]));
      ok(humain.temps>=25&&humain.temps<=35,'cadence avec 80 ms de réflexion');
      courses.push(lent,vite,humain)
    }
    // Course côte à côte. Le dernier peut réellement profiter des ressorts.
    for(const n of [2,3]){
      const ps=debut(n),rapide=ps[n-1];let ressauts=0;
      for(let f=0;f<3000&&!s.fin;f++){
        if(f%6===0)for(const p of ps)clic(p.i,p===rapide&&!!p.long);
        const avant=ps[0].vol;
        pas();
        if(ps[0].vol!==avant&&ps[0].vol?.genre==='ressort')ressauts++
      }
      ok(M.score[rapide.i]===1&&ps[0].q.n<65&&ressauts>0,'duel et ressort '+JSON.stringify([n,ps.map(p=>p.q.n),ressauts,M.score]));
      courses.push({n,mode:'ensemble',temps:+s.t.toFixed(2),rangs:ps.map(p=>p.q.n),ressauts})
    }
    let [p,q,r]=debut(3);
    clic(0);pas(.2);clic(0);pas(.24);
    ok(!p.attente,'appui trop tôt ignoré');
    clic(0);pas(.03);const cible=p.attente.q;
    inp[0].right=true;inp[0].p.x=true;pas(.10);
    ok(p.attente.q===cible&&p.court.q===cible,'premier appui conservé');
    pas(.8);ok(!p.vol&&p.q===cible&&p.q.n===2,'un seul appui mémorisé');
    // La prise orange réellement désignée doit recevoir le grimpeur.
    for(const gauche of [true,false]){
      [p]=debut();inp[0][gauche?'left':'right']=true;inp[0].up=true;pas(.1);
      const vise=p.long.q;
      ok((vise.x<p.q.x)===gauche,'diagonale');
      inp[0][gauche?'left':'right']=true;clic(0,true);pas(.8);
      ok(p.q===vise&&!p.long,'réception sur rail et masquage du 2');
      render()
    }
    for(const choc of [true,false]){
      [p,q,r]=debut(3,choc);
      place(q,3,p.long.q.j+5);place(r,0,p.q.j);pas(0);
      clic(0,true);pas(.81);
      ok(choc?q.vol?.genre==='recul'&&q.protege>s.t+2.9:!q.vol&&q.q===p.q,'contact optionnel');
      pas(.36);ok(q.q.n===(choc?2:3),'un seul rang de recul');
      if(choc){
        place(q,3,r.long.q.j+5);const garde=q.protege;
        clic(2,true);pas(.81);ok(!q.vol&&q.q===r.q&&q.protege===garde,'protection contre le troisième');
        pas(2.3);ok(s.t>garde,'fin de protection')
      }
    }
    [p,q]=debut();place(q,1,1);clic(0);pas(.63);
    ok(p.q===q.q&&!q.vol&&!q.protege,'partage sans bousculade');
    [p,q]=debut();place(p,30,1);place(q,33,7);inp[0].right=true;inp[0].up=true;pas(0);
    inp[0].right=true;clic(0,true);pas(1.3);
    ok(p.q.type==='bascule'&&s.lev>.95&&q.court?.ressort,'bascule et impulsion de la jumelle');
    [p,q]=debut();place(q,20,3);place(p,5,1);
    const avant=p.q;pas(1.6);
    ok(s.split&&p.bain>s.t,'retard et bain');
    for(let i=0;i<80;i++){clic(0,true);pas();if(p.q!==avant||p.vol)throw Error('gain dans la purée')}
    pas(.3);ok(p.q===avant&&!p.vol&&s.t>=p.bain,'même prise après le bain');
    clic(0);pas(.63);ok(p.q.n===6,'reprise normale');
    place(q,7,3);pas(.2);ok(!s.split,'retour au mur partagé');
    [p,q]=debut();place(p,64,1);place(q,64,3);clic(0);clic(1);pas(.63);
    ok(s.fin&&M.score.every(v=>v===0)&&M.pending,'égalité');
    ok(!!GAMES.reflex&&!Object.keys(GAMES).includes('grimpe')&&!cfg.games.grimpe,'catalogue intact');
    ok(!ERRS.list().length,'journal propre');
    return {nb,courses}
  });
  assert.deepEqual(errs,[]);console.table(bilan.courses);console.log(bilan.nb+' vérifications en jeu et 4 contrôles de la fiche et de la page réussis')
}finally{await b.close()}
