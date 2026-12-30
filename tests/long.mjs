// Tests longs (15 à 30 minutes) : à lancer après un gros changement dans un mini-jeu.
// Entrées au hasard sur de longues durées, changements de jeu brutaux, et recherche d'une fuite de mémoire.
import {launch,open,bilan} from './lib.mjs';
const PAS=+(process.env.PAS||9000),GRAINES=+(process.env.GRAINES||2);
const b=await launch(['--js-flags=--expose-gc','--enable-precise-memory-info']);
const TOUS='pong,race,plane,fight,tron,stars,grimpe,sumo,boum,golf,volley,artil,raid,cuisine,cuisined,ride,td,barb'.split(',');
// JEUX=golf,race limite les tests à quelques jeux. PARTIES=1,3 choisit les parties du test.
const JEUX=process.env.JEUX?TOUS.filter(g=>process.env.JEUX.split(',').includes(g)):TOUS,PARTIES=(process.env.PARTIES||'1,2,3').split(',');

if(PARTIES.includes('1')){bilan.titre('1. Entrées au hasard, '+PAS+' pas par série');
for(const gl of['1','0']){
  const {pg,errs,close}=await open(b,{store:{duels_gl:gl}});await pg.evaluate(()=>rafOff());
  for(const g of gl==='1'?JEUX:JEUX.filter(g=>g==='race'))for(const mode of['pvp','cpu','bots'])for(let s=1;s<=GRAINES;s++){
    const r=await pg.evaluate(([g,n,seed,mode])=>fuzz(g,n,seed,mode,9),[g,PAS,s*7919+TOUS.indexOf(g)*13,mode]);
    bilan.check(g+' '+mode+' graine '+s+(gl==='0'?' (affichage classique)':''),!r.err&&!r.nan.length&&r.journal===0&&r.pas===PAS&&r.tabMax<4000,JSON.stringify(r).slice(0,300))}
  bilan.check('aucune erreur de page',errs.length===0,errs[0]);await close()}}

if(PARTIES.includes('2')){bilan.titre('2. Changements de jeu brutaux');
for(const gl of['1','0']){
  const {pg,errs,close}=await open(b,{store:{duels_gl:gl}});await pg.evaluate(()=>rafOff());
  const z=await pg.evaluate(()=>zap(160,4242));
  bilan.check('160 changements'+(gl==='0'?' (affichage classique)':''),!z.err&&z.journal===0&&z.n===160&&errs.length===0,JSON.stringify(z)+(errs[0]||''));
  /* après ces 160 changements, la page reste occupée 25 à 30 s (constaté aussi sans la cuisine) : on attend qu'elle réponde avant de la fermer,
     sinon la page suivante peut dépasser le délai de chargement */
  await pg.evaluate(()=>0);await close()}}

if(PARTIES.includes('3')){bilan.titre('3. Mémoire au fil des parties');
{const {pg,errs,close}=await open(b);await pg.evaluate(()=>rafOff());
  const gc=async()=>{await pg.evaluate(()=>{gc();gc()});await pg.waitForTimeout(120);await pg.evaluate(()=>gc())};
  const photo=async()=>{await gc();return{c:await pg.evaluate(()=>canv()),h:await pg.evaluate(()=>heap())}};
  for(const g of JEUX){const n=g==='race'?1:g==='cuisine'?2:5;   // un service de cuisine dure deux minutes et demie
    await pg.evaluate(([g,n])=>botsRun(g,n,60,120000),[g,n]);const a=await photo();   // première série : les décors se créent
    const r=await pg.evaluate(([g,n])=>botsRun(g,n,60,120000),[g,n]);const z=await photo();
    // le mini-golf crée un décor par trou, 22 au plus : sa hausse est bornée, on la tolère
    const dSurf=z.c.vivantes-a.c.vivantes,dJs=z.h-a.h;
    bilan.check(g+' : pas de fuite ('+a.c.mo+' Mo puis '+z.c.mo+' Mo de surfaces)',!r.err&&r.journal===0&&(g!=='grimpe'||r.done===n)&&(g==='golf'?dSurf<=22:dSurf<=2)&&dJs<8,JSON.stringify({dSurf,dJs,r}).slice(0,300))}
  const fin=await photo();console.log('   surfaces en fin de test : '+fin.c.vivantes+', '+fin.c.mo+' Mo ; mémoire JS : '+fin.h+' Mo');
  bilan.check('aucune erreur de page',errs.length===0,errs[0]);await close()}}

await b.close();bilan.fin();
