import {pathToFileURL} from 'node:url';
import {launch,open,INDEX} from './lib.mjs';
import {courses,embranchements} from './pilotes-course.mjs';
const b=await launch();
try{
  for(const fichier of process.argv.length>2?process.argv.slice(2):[INDEX]){
    const {pg,errs,close}=await open(b,{url:pathToFileURL(fichier).href,init:()=>{window.requestAnimationFrame=()=>0}});
    console.log(fichier);
    console.table(await pg.evaluate(embranchements));
    for(const immobile of [false,true])for(const niveau of [0,1,2]){
      const r=await pg.evaluate(courses,{niveau,immobile,graine:Number(process.env.GRAINE||1000)});
      console.log(JSON.stringify(r))
    }
    if(errs.length)throw Error(errs.join(' / '));
    await close()
  }
}finally{await b.close()}
