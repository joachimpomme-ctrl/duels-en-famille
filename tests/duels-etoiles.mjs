// Chasse aux étoiles. Vérifier la destination en inversant les deux joueurs,
// puis la fin de 24 matchs sans dessin. Les temps sont ceux de la simulation.
import {launch,open} from './lib.mjs';
const b=await launch();
try{
 const {pg,errs}=await open(b,{init:()=>{requestAnimationFrame=()=>1}});
 const o=await pg.evaluate(()=>{
   rafOff();
   cfg.players=[0,1].map(i=>({n:'Joueur '+(i+1),on:true,lvl:0,id:'p'+i}));cfg.mute=true;
   const rejet=[],maps=[];
   for(let k=0;k<4;k++){
     // Chaque point dégagé est testé sur trois axes, avec puis sans inversion.
     let nb=0;
     GAMES.stars.nx=k;startMatch({g:'stars',a:'p0',b:'p1'},true);M.cc=null;M.freeze=0;
     const s=M.S,mp=s.map;s.lk=[];s.gh=[];s.tn=[];s.itT=1e7;
     const libre=(x,y,n)=>mp.sol.every(q=>Math.hypot(x-q.x,y-q.y)>q.r+n)&&mp.wat.every(q=>((x-q.x)/(q.rx+n))**2+((y-q.y)/(q.ry+n))**2>1);
     for(let x=40;x<=920;x+=20)for(let y=90;y<=500;y+=20)for(let a of [0,Math.PI/2,Math.PI/4]){
       const dx=Math.cos(a)*15,dy=Math.sin(a)*15;
       if(!libre(x-dx,y-dy,16)||!libre(x+dx,y+dy,16)||!libre(x,y,16))continue;
       let cible;
       for(let q of [-1,1]){
         const t=s.star={x,y,cx:x,cy:y,mv:false,car:-1,land:true,t:3,ft:2,lock:0};
         Object.assign(s.p[0],{x:x-dx*q,y:y-dy*q});Object.assign(s.p[1],{x:x+dx*q,y:y+dy*q});
         M.G.update(M,0);
         if(t.car>=0||t.lock<=0||!libre(t.x,t.y,20)||t.x<40||t.x>920||t.y<90||t.y>500||cible&&Math.hypot(t.x-cible.x,t.y-cible.y)>1e-6)rejet.push([k,x,y,a,q,t.x,t.y]);
         cible=t
       }
       nb++
     }
     maps.push(nb);toSetup()
   }
   // Deux parties par terrain et par niveau d’ordinateur, plafonnées à cinq minutes.
   const parties=[];
   for(let cpu=0;cpu<3;cpu++)for(let k=0;k<4;k++)for(let j=0;j<2;j++){
     let seed=7500+cpu*8+k*2+j;
     Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
     cfg.cpu=cpu;GAMES.stars.nx=k;CLK=0;
     const q=botsRun('stars',1,0,18000);
     parties.push([cpu,k,j,q.done,q.steps,q.err,q.journal]);toSetup()
   }
   return {maps,cas:maps.reduce((a,b)=>a+b),erreurs:rejet.length,exemples:rejet.slice(0,4),parties,err:ERRS.list()}
 });
 const echecs=o.parties.filter(q=>!q[3]||q[5]||q[6]);
 const durees=o.parties.map(q=>q[4]/60).sort((a,b)=>a-b);
 const m=durees.length/2;
 console.log(o.cas,'configurations sur quatre cartes',o.maps,'et',o.erreurs,'erreur(s) de rebond');
 console.log(o.parties.length-echecs.length,'matchs terminés sur',o.parties.length);
 if(!echecs.length)console.log('Durée médiane simulée en secondes',((durees[m-1]+durees[m])/2).toFixed(1));
 if(o.erreurs||o.maps.some(n=>n===0)||echecs.length||o.err.length||errs.length){
   console.error({exemples:o.exemples,echecs,journal:o.err,errs});process.exitCode=1
 }
}finally{await b.close()}
