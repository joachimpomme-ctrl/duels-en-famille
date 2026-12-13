// Outils communs aux tests : lancer Chrome sans écran, ouvrir le jeu, compter les réussites et les échecs.
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,resolve} from 'node:path';
import {existsSync,readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
const here=dirname(fileURLToPath(import.meta.url));
export const INDEX=resolve(here,'..','index.html');
export const ADRESSE=pathToFileURL(INDEX).href;
// PLAYWRIGHT_PATH : chemin vers playwright s'il n'est pas installé dans ce dossier. CHROME : chemin vers Chrome.
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||'playwright');
export async function launch(extra=[]){
  const exe=process.env.CHROME||(existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined);
  return chromium.launch({executablePath:exe,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required',...extra]})}
// store : données placées dans le stockage du navigateur avant le chargement. init : fonction exécutée dans la page avant le jeu.
// appareil : réglages Playwright d'un téléphone (lot 39), sinon un écran d'ordinateur
export async function open(b,{init,store,url,arg,appareil}={}){
  const errs=[],ctx=await b.newContext(appareil||{viewport:{width:1280,height:760}}),pg=await ctx.newPage();
  pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error')errs.push('console : '+m.text())});
  await pg.addInitScript({path:resolve(here,'harness.js')});
  if(store)await pg.addInitScript(d=>{for(const k in d)localStorage.setItem(k,d[k])},store);
  if(init)await pg.addInitScript(init,arg);
  await pg.goto(url||ADRESSE);await pg.waitForTimeout(500);
  return{pg,errs,close:()=>ctx.close()}}
// copie modifiée du jeu, pour simuler un module qui casse au chargement
export function variante(edit){
  const src=readFileSync(INDEX,'utf8'),out=edit(src);if(out===src)throw new Error('variante : rien n\'a été modifié, l\'ancre a changé');
  const f=resolve(mkdtempSync(resolve(tmpdir(),'duels-')),'index.html');writeFileSync(f,out);return pathToFileURL(f).href}
export const bilan={ok:0,ko:[],
  check(nom,cond,detail=''){if(cond){this.ok++;if(process.env.VERBEUX)console.log('   ok    '+nom)}else{this.ko.push(nom);console.log('   ÉCHEC '+nom+(detail?' : '+String(detail).slice(0,900):''))}},
  t0:Date.now(),
  titre(t){console.log('\n'+t+'   ['+Math.round((Date.now()-this.t0)/1000)+' s]')},
  fin(){console.log('\nDurée : '+Math.round((Date.now()-this.t0)/1000)+' s');console.log((this.ko.length?this.ko.length+' échec(s) sur '+(this.ok+this.ko.length)+' vérifications':'Tout passe : '+this.ok+' vérifications'));process.exitCode=this.ko.length?1:0}};
export const vivant=async(pg,ms=500)=>{const a=await pg.evaluate(()=>CLK);await pg.waitForTimeout(ms);return(await pg.evaluate(()=>CLK))>a};
