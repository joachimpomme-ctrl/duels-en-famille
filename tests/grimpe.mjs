// Aucun robot de ces essais ne fait partie du jeu.
import {launch,open,ADRESSE} from './lib.mjs';
import assert from 'node:assert/strict';
const b=await launch();
try{
  const {pg,errs}=await open(b,{url:ADRESSE+'?grimpe=1',init:()=>{requestAnimationFrame=()=>1}});
  assert.equal(await pg.evaluate(()=>phase),'pick');
  assert.equal(await pg.locator('[data-act="R"][data-v="cpu"]').count(),1);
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
      efface();GAMES.grimpe.opts.find(o=>o.id==='contact').set(+contact);
      startMatch({g:'grimpe',a:'p0',b:'p1',c:n===3?'p2':null},true);
      M.cc=null;M.freeze=0;M.msg='';s=M.S;return s.p
    }
    function pas(dt=1/60){
      PDT=dt;CLK+=dt;M.G.update(M,dt);efface()
    }
    function clic(i,b=false){const I=inp[i];I.up=true;I.p[b?'b':'x']=true}
    function place(p,n,j){p.q=s.lignes[n][j];p.vol=p.court=p.long=p.attente=null}
    // Choisir une prise réelle. Le trajet court vise les rails à trois
    // rangs. Les deux trajets attendent les trois traversées obligatoires.
    function orienter(p,vite){
      const base=p.vol?.q||p.q,I=inp[p.i];
      if(base.n===35)return;
      const libre=s.lignes[base.n+1],rails=s.lignes[base.n+3]?.filter(q=>q.type!=='fixe')||[];
      const bond=!libre.length||vite&&rails.length&&libre.length>0&&s.lignes[base.n+2].length;
      const options=!libre.length?s.lignes[base.n+2]:bond?rails:libre;
      const cout=q=>Math.abs(q.x-base.x)+.1*Math.abs(q.x-480);
      const q=options.reduce((a,b)=>cout(a)<cout(b)?a:b);
      I.up=true;
      if(q.x!==base.x)I[q.x<base.x?'left':'right']=true;
      return bond
    }
    function course(n,mode,hz,i){
      const ps=debut(n),p=ps[i];let gestes=0,sauts=0,tour=0,pret=0;
      while(!s.fin&&s.t<55){
        if(p.vol)pret=p.vol.fin;
        const bond=orienter(p,mode!=='normal');
        if(mode==='réaction'?!p.vol&&s.t>=pret+.35:tour%Math.round(hz/10)===0)clic(i,!!bond);
        const avant=p.vol,cam=s.cam;
        pas(1/hz);tour++;
        if(avant!==p.vol&&p.vol){gestes++;if(p.vol.genre==='bond')sauts++}
        if(Math.abs(cam-s.cam)>4.7/hz+1e-6)throw Error('caméra trop rapide');
        if(tour%300===1){render();ccTick()}
      }
      ok(s.fin&&p.q.n===35&&M.score[i]===1,'arrivée '+mode+' rang '+p.q.n);
      return {n,hz,mode,gestes,sauts,temps:+s.t.toFixed(3)}
    }
    const courses=[];
    for(const n of [2,3])for(const hz of [30,60,120]){
      const lent=course(n,'normal',hz,0),vite=course(n,'saut',hz,n-1),humain=course(n,'réaction',hz,1);
      ok(vite.temps+4<=lent.temps&&vite.sauts===7&&lent.gestes===32&&lent.sauts===3,'trajets '+JSON.stringify([lent,vite]));
      ok(humain.temps>=25&&humain.temps<=35,'cadence avec 350 ms de réflexion '+humain.temps);
      courses.push(lent,vite,humain)
    }
    for(const n of [2,3]){
      const ps=debut(n),rapide=ps[n-1];let ressauts=0;
      for(let f=0;f<3000&&!s.fin;f++){
        for(const p of ps){
          const bond=orienter(p,p===rapide);
          if(f%(p===rapide?6:30)===0)clic(p.i,!!bond)
        }
        const avant=ps[0].vol;
        pas();
        if(ps[0].vol!==avant&&ps[0].vol?.genre==='ressort')ressauts++
      }
      ok(M.score[rapide.i]===1&&ps[0].q.n<35&&ressauts>0,'duel et ressort '+JSON.stringify([n,ps.map(p=>p.q.n),ressauts,M.score]));
      courses.push({n,mode:'ensemble',temps:+s.t.toFixed(2),rangs:ps.map(p=>p.q.n),ressauts})
    }
    let [p,q,r]=debut(3);
    clic(0);pas(.2);clic(0);pas(.24);
    ok(!p.attente,'appui trop tôt ignoré');
    inp[0].left=true;clic(0);pas(.03);const cible=p.attente.q;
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
      inp[0].right=inp[2].left=true;pas(0);
      place(q,3,p.long.q.j+5);place(r,0,p.q.j);pas(0);
      inp[0].right=true;clic(0,true);pas(.81);
      ok(choc?q.vol?.genre==='recul'&&q.protege>s.t+2.9:!q.vol&&q.q===p.q,'contact optionnel');
      pas(.36);ok(q.q.n===(choc?2:3),'un seul rang de recul');
      if(choc){
        inp[2].left=true;pas(0);place(q,3,r.long.q.j+5);const garde=q.protege;
        inp[2].left=true;clic(2,true);pas(.81);ok(!q.vol&&q.q===r.q&&q.protege===garde,'protection contre le troisième');
        pas(2.3);ok(s.t>garde,'fin de protection')
      }
    }
    [p,q]=debut();place(q,1,1);clic(0);pas(.63);
    ok(p.q===q.q&&!q.vol&&!q.protege,'partage sans bousculade');
    [p,q]=debut();place(p,30,1);place(q,33,7);inp[0].right=true;inp[0].up=true;pas(0);
    inp[0].right=true;clic(0,true);pas(1.3);
    ok(p.q.type==='bascule'&&s.lev>.95&&q.court?.ressort,'bascule et impulsion de la jumelle');
    [p,q]=debut();place(q,20,2);place(p,5,1);
    const avant=p.q;pas(2.5);
    ok(s.split&&p.bain>s.t,'retard et bain');
    for(let i=0;i<80;i++){clic(0,true);pas();if(p.q!==avant||p.vol)throw Error('gain dans la purée')}
    pas(.3);ok(p.q===avant&&!p.vol&&s.t>=p.bain,'même prise après le bain');
    inp[0].right=true;clic(0);pas(.63);ok(p.q.n===6,'reprise normale');
    place(q,7,2);pas(.2);ok(!s.split,'retour au mur partagé');
    [p,q]=debut();place(p,34,1);place(q,34,3);inp[0].right=inp[1].left=true;clic(0);clic(1);pas(.63);
    ok(s.fin&&M.score.every(v=>v===0)&&M.pending,'égalité');
    ok(!GAMES.reflex&&Object.keys(GAMES).includes('grimpe')&&cfg.games.grimpe,'nouveau catalogue');
    ok(!ERRS.list().length,'journal propre');
    // Balayer toutes les prises, y compris les rails et les départs
    // excentrés. Vérifier les deux sens et la verticale sur tout le cycle.
    const mur=GAMES.grimpe.opts.find(o=>o.id==='mur');
    for(let site=1;site<=3;site++){
      mur.set(site);[p]=debut();
      let points=0,cibles=0,pertes=0,impasses=0;
      for(const ligne of s.lignes.slice(0,-1))for(const q of ligne)for(let t=0;t<48;t++){
        let passage=false;
        for(const dir of ['up','left','right']){
          s.t=t*s.plan.periode/48;s.puree=-3;
          Object.assign(p,{q,vol:null,attente:null,long:null,court:null,cap:null});
          inp[0][dir]=inp[0].up=true;pas(0);
          const court=p.court?.q,long=p.long?.q;
          if(court||long)passage=true;
          pas(.15);
          for(const [a,b] of [[court,p.court?.q],[long,p.long?.q]])if(a){
            cibles++;if(a!==b)pertes++
          }
        }
        points++;
        if(!passage&&s.lignes[q.n+1].length)impasses++;
        if(!s.lignes[q.n+1].length){
          if(!t)q.accessible=false;
          if(passage)q.accessible=true;
          if(t===47&&!q.accessible)impasses++
        }
      }
      ok(points>=3000&&!impasses,'chaque prise offre une sortie, chaque rail passe à portée');
      ok(cibles>=9000&&!pertes,'cibles stables après relâchement '+JSON.stringify({cibles,pertes}));
      courses.push({mode:s.plan.nom,points,cibles,pertes,impasses});
    }
    mur.set(0);
    [p]=debut();inp[0].up=inp[0].left=true;pas(.04);
    const gauche=p.long.q;
    inp[0].up=inp[0].right=true;pas(0);
    ok(p.long.q!==gauche,'une direction explicite prime sur la mémoire');
    const droite=p.long.q;pas(.12);inp[0].p.b=true;pas(.81);
    ok(p.q===droite,'saut après relâchement de la diagonale');
    [p]=debut();pas(2);ok(!p.bain,'temps pour viser la première prise');
    // La suite 2,1,1 gagnait presque sans regarder le premier mur.
    for(const n of [2,3])for(let i=0;i<n;i++){
      p=debut(n)[i];
      for(let f=0;f<4500&&!s.fin;f++){
        if(f%42===0)inp[i].p['bxx'[f/42%3]]=true;
        pas()
      }
      ok(!s.fin&&p.q.n<=1,'suite aveugle arrêtée au premier virage');
      courses.push({n,mode:'sans croix '+(i+1),temps:+s.t.toFixed(2),rangs:[p.q.n]})
      p=debut(n)[i];
      for(let f=0;f<900;f++){inp[i].up=true;if(f%6===0)clic(i);pas()}
      ok(!s.fin&&p.q.n===1,'marteler 1 et Haut ne passe plus');
    }
    [p,q]=debut();place(p,12,1);place(q,6,2);pas(1);
    ok(!s.split&&s.zoom<1,'dézoom avant séparation');
    ok(!ERRS.list().length,'journal propre après le balayage');
    return {nb,courses}
  });
  assert.deepEqual(errs,[]);console.table(bilan.courses);console.log(bilan.nb+' vérifications en jeu et 4 contrôles de la fiche et de la page réussis')
}finally{await b.close()}
