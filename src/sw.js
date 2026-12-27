// Lueur sans internet : ce « service worker » garde une copie de l'appli dans le téléphone, et la donne à chaque ouverture.
// Il ne range que le code. Les fiches sont ailleurs, chiffrées (voir base.ts) : il ne les lit pas et n'y touche pas.
// Les deux premières valeurs sont remplies à la construction (voir outils/hors-ligne.ts).
const VERSION = '__VERSION__';
const FICHIERS = __FICHIERS__; // nom → empreinte. « ./ » est la page elle-même.

const PREFIXE = 'lueur-', RANGEMENT = PREFIXE + VERSION; // une autre appli peut partager cette adresse : on ne touche qu'à ce qui est à nous
const ICI = new URL('./', location).pathname;

/** Range la version entière. S'il manque un fichier, ou si un seul n'a pas la bonne empreinte, rien n'est rangé. */
const ranger = async () => (await caches.open(RANGEMENT)).addAll(
  Object.entries(FICHIERS).map(([nom, integrity]) => new Request(nom, { cache: 'reload', integrity })));

// Une nouvelle version se range en entier à côté de l'ancienne, qui sert encore. C'est elle qui s'ouvre la fois d'après.
addEventListener('install', (e) => e.waitUntil(ranger().then(() => skipWaiting()).catch(async (raison) => {
  for (const page of await clients.matchAll({ includeUncontrolled: true })) page.postMessage(String(raison)); // les réglages le diront
  throw raison;
})));
addEventListener('activate', (e) => e.waitUntil(clients.claim()));

addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request, { origin, pathname } = new URL(url);
  if (method !== 'GET' || origin !== location.origin || !pathname.startsWith(ICI)) return;
  const nom = pathname.slice(ICI.length);
  e.respondWith(repondre(e, nom === '' || nom === 'index.html' ? './' : nom));
  if (mode === 'navigate') e.waitUntil(menage());
});

async function repondre(e, nom) {
  const tel = { ignoreVary: true };
  // Le deuxième essai sert à une page de l'ancienne version qui finit de s'ouvrir pendant que la nouvelle arrive.
  const range = await (await caches.open(RANGEMENT)).match(nom, tel) ?? await caches.match(e.request, tel);
  if (range) return range;
  if (Object.hasOwn(FICHIERS, nom)) e.waitUntil(ranger().catch(() => {})); // le téléphone a fait de la place : on range de nouveau
  return fetch(e.request);
}

/** Une page de cette version s'ouvre : les versions d'avant ne servent plus. */
async function menage() {
  for (const nom of await caches.keys()) if (nom.startsWith(PREFIXE) && nom < RANGEMENT) await caches.delete(nom);
}
