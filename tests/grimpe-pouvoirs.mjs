// Exécuté dans le navigateur, avec les commandes du jeu et les prises de chaque mur.
export function pouvoirs(){
  const g=GAMES.grimpe,r={};
  cfg.mute=true;
  const vide=()=>{for(const I of inp)for(const k of BT)I[k]=I.p[k]=false};
  const depart=(site=1,contact=true,n=3)=>{
    vide();
    g.opts.find(o=>o.id==='mur').set(site);
    g.opts.find(o=>o.id==='contact').set(+contact);
    startMatch({g:'grimpe',a:'p0',b:'p1',c:n===3?'p2':null},true);
    M.cc=null;M.freeze=0;M.msg='';
    return M.S
  };
  function pas(dt){
    CLK+=dt;PDT=dt;g.update(M,dt);vide();render()
  }
  function grimpe(i,dir,bond=false){
    inp[i][dir]=true;inp[i].p[bond?'b':'x']=true;pas(.01)
  }
  for(const site of [1,2,3]){
    const s=depart(site),l=s.lignes;
    pas(45);
    r[s.plan.nom+' · sans purée']=!('puree' in s)&&s.p.every(p=>!p.vol&&!p.q.n&&!p.fissure&&!p.protege);
    r[s.plan.nom+' · prises mobiles du pied au sommet']=l.slice(1,-1).every(a=>!a.length||a.some(q=>q.dx||q.dy||q.type==='rail'));
    r[s.plan.nom+' · choix et pièges évitables']=['turbo','bulle','onde','casse'].every(k=>l.flat().some(q=>q.effet===k))&&
      l.every((a,n)=>!a.some(q=>q.effet==='casse')||a.length>1&&l[n-1].length&&l[n+1].length)
  }
  for(const n of [2,3]){
    const s=depart(1,true,n),[p,q]=s.p;
    p.q=s.lignes[30][1];q.q=s.lignes[33][6];pas(7);
    grimpe(0,'right',true);pas(.80);
    const part=q.vol?.genre==='chute'&&s.split;
    for(let i=0;i<30;i++)pas(1/30);
    r['chute du rang 33 à '+n]=part&&!q.q.n&&!q.vol&&q.protege>s.t+2.8&&q.cam===0&&!M.done;
    grimpe(1,'up');pas(.62);
    r['reprise immédiate à '+n]=q.q.n===1
  }
  let s=depart(),[p,q,z]=s.p;
  p.q=s.lignes[1][1];grimpe(0,'right');pas(.62);
  r.bouclier=p.q.effet==='bulle'&&p.protege>s.t+4.9;
  s=depart();[p]=s.p;
  p.q=s.lignes[4].at(-1);grimpe(0,'up');pas(.62);
  const lance=p.turbo>s.t+2.9;
  grimpe(0,'left');r.turbo=lance&&p.vol?.d<.5;
  s=depart();[p]=s.p;
  p.q=s.lignes[3][2];grimpe(0,'right');pas(.62);
  const alarme=p.fissure>s.t+1;
  pas(1.16);pas(.36);
  r['piège annoncé puis glissade']=alarme&&p.q.n===2&&!p.vol;
  s=depart();[p]=s.p;
  p.q=s.lignes[3][2];grimpe(0,'right');pas(.62);grimpe(0,'up');pas(1.3);
  r['piège évité']=p.q.n===5&&!p.fissure;
  s=depart();[p,q,z]=s.p;
  p.q=s.lignes[6][1];q.q=s.lignes[6][1];z.q=s.lignes[6][1];pas(1);
  grimpe(0,'up');pas(.62);
  const onde=s.ondes.length===1&&!s.ondes[0].tire&&!q.vol;
  pas(.48);grimpe(2,'up');pas(.31);
  r['onde annoncée, immobile touché, bond en sécurité']=onde&&q.vol?.genre==='chute'&&z.vol?.genre==='main'&&!p.vol;
  pas(1);r['pas de chute en chaîne']=q.q.n===0&&q.protege>s.t&&!q.vol;
  s=depart();[p,q,z]=s.p;
  p.q=s.lignes[6][1];q.q=s.lignes[6][1];q.protege=4;z.q=s.lignes[1][0];
  grimpe(0,'up');pas(1.5);
  r['bouclier et portée de l’onde']=!q.vol&&q.q.n===6&&!z.vol&&z.q.n===1;
  p.q=s.lignes[6][1];grimpe(0,'up');pas(.62);
  r['pouvoir déjà pris']=p.q.effet==='onde'&&!s.ondes.length;
  s=depart(1,false);
  r['sans contact, aucune onde']=s.lignes.flat().every(q=>q.effet!=='onde');
  return r
}
