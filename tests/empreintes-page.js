// Lot 44 : injecté dans la page avant le jeu, pour les empreintes. Il rend le jeu parfaitement reproductible :
// hasard rejoué à partir d'une graine, horloge et minuteries virtuelles, aucune image dessinée en dehors de celles qu'on demande.
// Il ne modifie pas le code du jeu : il remplace seulement ce que le navigateur lui fournit (hasard, heure, minuteries).
(()=>{
  let a=1;const alea=()=>{a=(Math.imul(a,1664525)+1013904223)>>>0;return a/4294967296};
  Math.random=alea;window.__graine=g=>{a=g>>>0};
  // horloge virtuelle : avance seulement quand le test la fait avancer
  const pnVrai=performance.now.bind(performance);window.__vrai=()=>pnVrai();   // la vraie heure, pour mesurer la durée du test lui-même
  let t=0;const T0=1765700000000;
  performance.now=()=>t;Date.now=()=>T0+t;
  const D0=Date;window.Date=class extends D0{constructor(...x){if(x.length)super(...x);else super(T0+t)}static now(){return T0+t}};
  // minuteries : réelles pendant le démarrage, virtuelles ensuite (__virtuel)
  const st0=window.setTimeout.bind(window),ct0=window.clearTimeout.bind(window),si0=window.setInterval.bind(window),ci0=window.clearInterval.bind(window);
  let virt=false,file=[],nid=1e6;
  window.setTimeout=function(f,d,...x){if(!virt)return st0(f,d,...x);const id=nid++;file.push({id,at:t+(+d||0),f,x,rep:0});return id};
  window.setInterval=function(f,d,...x){if(!virt)return si0(f,d,...x);const id=nid++;file.push({id,at:t+Math.max(1,+d||0),f,x,rep:Math.max(1,+d||0)});return id};
  window.clearTimeout=function(id){if(id>=1e6)file=file.filter(q=>q.id!==id);else ct0(id)};
  window.clearInterval=function(id){if(id>=1e6)file=file.filter(q=>q.id!==id);else ci0(id)};
  window.__virtuel=()=>{virt=true};
  window.__avance=ms=>{const fin=t+ms;for(let k=0;k<1e4;k++){file.sort((p,q)=>p.at-q.at||p.id-q.id);const q=file[0];if(!q||q.at>fin)break;t=Math.max(t,q.at);
      if(q.rep)q.at+=q.rep;else file.shift();try{typeof q.f==='function'?q.f(...q.x):0}catch(e){}}t=fin};
  window.__horloge=()=>t;
  // aucune image dessinée par le navigateur : c'est le test qui appelle step() et render()
  window.requestAnimationFrame=()=>0;

  // ---------- empreintes ----------
  // FNV-1a 32 bits sur des octets, et sur du texte
  const fnv=(h,u8)=>{for(let i=0;i<u8.length;i++){h^=u8[i];h=Math.imul(h,16777619)}return h>>>0};
  const fnvT=(h,s)=>{for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
  const hex=h=>('0000000'+h.toString(16)).slice(-8);
  window.__imageCanvas=(c)=>{c=c||document.getElementById('cv');const g=c.getContext('2d');const d=g.getImageData(0,0,c.width,c.height).data;
    // deux empreintes : une exacte, une « grossière » (cases de 8×8, couleurs à 16 niveaux) qui ne bouge pas pour un écart d'un pixel
    const ex=fnv(2166136261,d);let gr=2166136261;const W=c.width,H=c.height,cw=8;
    for(let y=0;y<H;y+=cw)for(let x=0;x<W;x+=cw){let r=0,v=0,b=0,n=0;for(let yy=y;yy<Math.min(H,y+cw);yy+=2)for(let xx=x;xx<Math.min(W,x+cw);xx+=2){const i=(yy*W+xx)*4;r+=d[i];v+=d[i+1];b+=d[i+2];n++}
      gr^=(r/n)>>4;gr=Math.imul(gr,16777619);gr^=(v/n)>>4;gr=Math.imul(gr,16777619);gr^=(b/n)>>4;gr=Math.imul(gr,16777619)}
    return{exact:hex(ex),gros:hex(gr>>>0)}};
  window.__vignette=(w=400)=>{const c=document.getElementById('cv'),h=Math.round(w*c.height/c.width),v=document.createElement('canvas');v.width=w;v.height=h;
    const g=v.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,w,h);return v.toDataURL('image/jpeg',.72)};
  // empreinte d'un état de jeu : on parcourt l'objet (sans les fonctions, toiles, nœuds de page), nombres arrondis à 1e-6
  // prof et max : profondeur et nombre de valeurs parcourues (complet pour les captures, léger pour la chaîne de chaque seconde)
  window.__etat=(o,prof=9,max=400000)=>{let h=2166136261,n=0;const vu=new Set();
    const go=(x,d)=>{if(n>max||d>prof)return;n++;
      if(x===null||x===undefined){h=fnvT(h,'_');return}
      const ty=typeof x;
      if(ty==='number'){h=fnvT(h,isFinite(x)?(Math.round(x*1e6)/1e6).toString():String(x));return}
      if(ty==='string'){h=fnvT(h,'"'+x);return}
      if(ty==='boolean'){h=fnvT(h,x?'T':'F');return}
      if(ty!=='object')return;
      if(vu.has(x)){h=fnvT(h,'@');return}vu.add(x);
      if(x instanceof HTMLCanvasElement||x instanceof CanvasRenderingContext2D||x instanceof Node||x instanceof ImageData||x instanceof AudioNode||(window.WebGLRenderingContext&&x instanceof WebGLRenderingContext)||x instanceof Image)return;
      if(ArrayBuffer.isView(x)){const u=new Uint8Array(x.buffer,x.byteOffset,x.byteLength);h=fnv(h,u);return}
      if(Array.isArray(x)){h=fnvT(h,'['+x.length);for(const e of x)go(e,d+1);return}
      if(x instanceof Map||x instanceof Set){h=fnvT(h,'M'+x.size);for(const e of x)go(e,d+1);return}
      for(const k of Object.keys(x)){if(k==='G')continue;h=fnvT(h,k);go(x[k],d+1)}};
    go(o,0);return hex(h)};
})();
