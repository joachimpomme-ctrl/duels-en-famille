// Les mêmes graines sur deux versions, avec visée latérale sur le mur à traversées.
// Aucune simulation ne remplace un essai à la manette.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {launch,open,ADRESSE} from './lib.mjs';
const b=await launch();
try{
  const pages=process.argv[2]?[pathToFileURL(process.argv[2]).href,ADRESSE]:[ADRESSE];
  for(const url of pages){
    const {pg,errs,close}=await open(b,{url:url+'?grimpe=1',init:()=>{requestAnimationFrame=()=>1}});
    const stats=await pg.evaluate(()=>{
      cfg.mute=true;
      const resultats=[];
      for(const n of [2,3]){
        let contacts=0,chocs=0,images=0,separees=0,egalites=0,glissades=0,secondes=0;
        for(let graine=1;graine<=36;graine++){
          let e=graine;
          const hasard=()=>((e=(Math.imul(e,1664525)+1013904223)>>>0)/4294967296);
          GAMES.grimpe.opts?.find(o=>o.id==='mur')?.set(1+(graine-1)%3);
          startMatch({g:'grimpe',a:'p0',b:'p1',c:n===3?'p2':null},true);
          M.cc=null;M.freeze=0;M.msg='';
          const s=M.S,prochain=s.p.map(()=>Math.floor(hasard()*20));
          let choc=false;
          for(let f=0;f<3600&&!s.fin;f++){
            for(const p of s.p){
              const I=inp[p.i];
              for(const k of BT)I[k]=I.p[k]=false;
              I.up=true;
              // Sur le nouveau mur, choisir une direction praticable
              // avant l'appui et la conserver en attendant le rail.
              if(s.plan?.voies||s.mains!==undefined){
                const q=p.vol?.q||p.q;
                if(q.n===s.lignes.length-1)continue;
                if(p.depart!==q){
                  const l=s.lignes[q.n+1],rails=s.lignes[q.n+3]?.filter(c=>c.type!=='fixe');
                  p.saut=!l.length||rails?.length&&s.lignes[q.n+2].length&&hasard()<.88;
                  const ligne=!l.length?s.lignes[q.n+2]:p.saut?rails:l;
                  const d=Math.min(...ligne.map(c=>Math.abs(c.x-q.x)));
                  const choix=ligne.filter(c=>Math.abs(c.x-q.x)===d);
                  p.depart=q;p.dx=choix[Math.floor(hasard()*choix.length)].x-q.x
                }
                if(p.dx)I[p.dx<0?'left':'right']=true;
                if(f>=prochain[p.i]&&(p.saut?p.long:p.court)){
                  I.p[p.saut?'b':'x']=true;
                  prochain[p.i]=f+38+Math.floor(hasard()*10)
                }
              }else if(f>=prochain[p.i]){
                I.p[p.long&&hasard()<.88?'b':'x']=true;
                if(hasard()<.45)I[hasard()<.5?'left':'right']=true;
                prochain[p.i]+=38+Math.floor(hasard()*10)
              }
            }
            const avant=s.p.map(p=>p.vol);
            PDT=1/60;CLK+=PDT;M.G.update(M,PDT);
            images++;if(s.split)separees++;
            for(const p of s.p)if(p.vol&&p.vol!==avant[p.i]){
              if(p.vol.genre==='chute'){chocs++;choc=true}
              if(p.vol.genre==='recul')glissades++
            }
          }
          if(!s.fin)throw Error('Manche inachevée à '+n+', graine '+graine);
          secondes+=s.t;if(choc)contacts++;
          if(M.score.every(a=>a===0))egalites++
        }
        resultats.push({version:VERSION,joueurs:n,manches:36,avecChute:contacts,chutes:chocs,glissades,egalites,moyenne:+(secondes/36).toFixed(2),
          'temps séparé':(100*separees/images).toFixed(2)+' %'})
      }
      return {resultats,erreurs:ERRS.list()}
    });
    assert.deepEqual([...stats.erreurs,...errs],[]);
    console.table(stats.resultats);
    await close()
  }
}finally{await b.close()}
