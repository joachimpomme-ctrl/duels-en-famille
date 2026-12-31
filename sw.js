// Mash Potes : service worker (lot 46). Il sert à une seule chose : pouvoir jouer sans réseau.
// Règle : pour la page, toujours la version en ligne d'abord ; la copie gardée sur l'appareil seulement sans réseau.
// Ainsi une mise en ligne arrive dès le lancement suivant, sans rester bloqué sur une vieille version.
const CACHE = 'mash-potes-1';
const SONS = 'mash-potes-musiques-1';
const BASE = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-masquable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('mash-potes-') && k !== CACHE && k !== SONS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Les noms des pistes portent l'empreinte du contenu. Garder la première lecture
   sur l'appareil et remplacer seulement la piste qui a changé. */
async function musique(r){
  const copie=await caches.open(SONS).catch(()=>null);
  const deja=copie&&await copie.match(r).catch(()=>null);
  if(deja)return deja;
  const rep=await fetch(r);
  if(copie&&rep.status===200&&/^(audio\/|application\/ogg)/i.test(rep.headers.get('Content-Type')||'')){
    try{
      await copie.put(r,rep.clone());
      const famille=url=>url.replace(/-[a-f0-9]{12}\.ogg$/,'');
      for(const ancre of await copie.keys()){
        if(ancre.url!==r.url&&famille(ancre.url)===famille(r.url))await copie.delete(ancre)
      }
    }catch(e){/* Quota atteint : la lecture en ligne reste possible. */}
  }
  return rep
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if(r.url.startsWith(new URL('musiques/',self.registration.scope).href)){
    e.respondWith(musique(r).catch(()=>new Response(null,{status:503})));
    return
  }
  const page = r.mode === 'navigate';
  e.respondWith(
    fetch(r, {cache: 'no-cache'}).then(rep => {
      if (rep && rep.ok) {
        const copie = rep.clone();
        caches.open(CACHE).then(c => c.put(page ? './' : r, copie));
      }
      return rep;
    }).catch(() => caches.match(page ? './' : r, {ignoreSearch: page}).then(m => m || caches.match('./')))
  );
});
