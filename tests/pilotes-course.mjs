// Deux tours complets, Comète, sans objet, sans départ canon ni figure.
// Le premier pilote reprend la commande de mesure-course.mjs. Le second
// laisse la croix et les deux boutons au repos, même après une sortie.
export function courses({niveau,immobile=false,graine=1000}){
  cfg.mute=true;cfg.cpu=niveau;
  const G=GAMES.race,I=inp[0],parCircuit=[];
  let victoires=0,nuls=0,derapages=0,turbo=0,temps=0,constant=true;
  for(let k=0;k<5;k++){
    parCircuit.push(0);
    for(let j=0;j<6;j++){
      Math.random=rng(graine+5*j+k);
      M={a:'p0',b:CPU,g:'race',S:{},score:[0,0],pv:[1,1],to:2,rd:0,G,tk0:k};
      G.reset(M);
      const s=M.S,[c,o]=s.c;
      for(const q of BT)I[q]=false;
      I.p={};
      const allure=o.k;
      for(let t=0;t<60*160&&!s.res;t++){
        if(!immobile){
          const g=s.T[Math.floor(c.z/200)],e=c.x+c.sv*.15-g.curve*.17;
          I.left=e>.12;I.right=e<-.12;I.b=Math.abs(g.curve)>2.6
        }
        const charge=o.dr,avant=o.bt;
        G.update(M,1/60);
        if(o.k!==allure)constant=false;
        if(charge>=.52&&o.dr===0&&o.bt>avant)derapages++;
        if(o.bt>0)turbo++;
        temps++
      }
      if(!s.res||!s.c.every(a=>Number.isFinite(a.pg)))throw Error('Course invalide sur '+s.T.th.name);
      if(!M.score.some(Boolean))nuls++;
      victoires+=M.score[0];parCircuit[k]+=M.score[0]
    }
  }
  return {niveau,immobile,victoires,nuls,parCircuit,constant,derapages,turbo:+(100*turbo/temps).toFixed(1)}
}

// Comparaison appariée de la zone de choix à la fin de la jonction.
// Sans trafic ni utilisation des caisses, en visant les flèches des deux voies.
// Six passages par voie, avec 0, 5 ou 10 pièces, sans puis avec figure.
export function embranchements(){
  cfg.mute=true;
  const G=GAMES.race,res=[];
  for(let k=0;k<5;k++)for(const b of G.trk(k).br){
    const temps=[[],[]];
    for(let i=0;i<2;i++)for(let j=0;j<6;j++){
      Math.random=rng(43+j);
      M={a:'p0',b:CPU,g:'race',S:{},score:[0,0],pv:[1,1],to:2,rd:0,G,tk0:k};
      G.reset(M);
      const s=M.S,c=s.c[0],I=inp[0],T=s.T,autre=i===+b.short;
      s.t=10;Object.assign(c,{lap:0,z:b.z0-100*200,sp:12000,x:0,coin:j%3*5});
      for(const a of s.c.slice(1)){a.z=b.z0-111*200;a.fall=60}
      let choix=null;
      for(let f=0;f<1200&&c.z<b.z1+64*200;f++){
        const secondaire=c.br>=0,voie=secondaire?b.s:T,h=Math.floor((secondaire?c.bz:c.z)/200),g=voie[h];
        let x=0;
        if(c.z<b.z0&&autre)x=b.sd*2.7;
        else if(c.z<b.z1){
          for(let q=h;q<Math.min(h+30,secondaire?b.n:b.i1);q++)if(voie[q].pad){x=voie[q].padx;break}
        }
        const e=c.x+c.sv*.15-g.curve*.17-x;
        I.left=e>.12;I.right=e<-.12;I.b=Math.abs(g.curve)>2.6&&Math.abs(c.x-x)<.9;
        I.p={b:j>=3&&c.hy>160&&c.ramped&&!c.trkd};
        G.update(M,1/60);
        if(c.z>=b.z0&&choix===null)choix=c.br===b.k
      }
      if(choix!==autre||c.z<b.z1+64*200)throw Error('Bras manqué sur '+T.th.name+' '+b.k);
      temps[i].push(s.t-10)
    }
    const [long,court]=temps.map(a=>a.reduce((s,n)=>s+n,0)/a.length);
    res.push({circuit:G.trk(k).th.name,choix:b.k+1,long:+long.toFixed(2),court:+court.toFixed(2),ecart:+(long-court).toFixed(2)})
  }
  return res
}
