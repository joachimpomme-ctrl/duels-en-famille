// Mash Potes : service worker (lot 46). Il sert à une seule chose : pouvoir jouer sans réseau.
// Règle : toujours la version en ligne d'abord ; la copie gardée sur l'appareil seulement sans réseau.
// Ainsi une mise en ligne arrive dès le lancement suivant, sans rester bloqué sur une vieille version.
const CACHE = 'mash-potes-1';
const BASE = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'icones/icone-masquable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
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
