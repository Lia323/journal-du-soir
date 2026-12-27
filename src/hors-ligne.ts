// Lueur sans internet, côté page : sw.js garde une copie de l'appli dans le téléphone, et la donne à chaque ouverture.
// Une nouvelle version se range à côté, en entier, pendant qu'on se sert de l'ancienne. Elle s'ouvre la fois d'après.
declare const __MAJ__: string; // posé à la construction, voir vite.config.ts

/** La version ouverte en ce moment : l'heure de sa construction. */
export const VERSION = __MAJ__;
/** La page ouverte en ce moment vient-elle de la copie ? La toute première fois, elle vient d'internet. */
const deLaCopie = !!navigator.serviceWorker?.controller;
let service: ServiceWorkerRegistration | undefined;
let prete = false;
let direEchec: (raison: string) => void;
/** Pourquoi la copie n'a pas pu se ranger, si c'est arrivé. */
const echec = new Promise<string>((ok) => { direEchec = ok; });
let attente = 10_000, essai: ReturnType<typeof setTimeout>; // le prochain essai

/** Une version plus récente que celle-ci est-elle prête à s'ouvrir ? */
export const nouvellePrete = () => prete;

/** arrivee : appelé quand une nouvelle version est prête. Sans service worker, Lueur s'ouvre par internet, comme n'importe quelle page. */
export async function preparerSansInternet(arrivee: () => void) {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const regarder = async () => {
    if (prete || !(await rangees()).some((nom) => nom > `lueur-${VERSION}`)) return;
    prete = true;
    arrivee();
  };
  navigator.serviceWorker.addEventListener('controllerchange', regarder);
  navigator.serviceWorker.addEventListener('message', (e) => rate(String(e.data)));
  await inscrire();
  await regarder(); // elle a pu arriver pendant que la page s'ouvrait
}
/** Demande au téléphone de garder Lueur. Quand c'est déjà fait, le site n'est pas contacté. */
async function inscrire() {
  try { service = await navigator.serviceWorker.register('./sw.js'); } catch (e) { rate(String(e)); }
}
/** Juste après une mise en ligne, le site peut mélanger deux versions quelques minutes : rien n'est rangé, et on réessaie, de moins en moins souvent. */
function rate(raison: string) {
  direEchec(raison);
  clearTimeout(essai);
  essai = setTimeout(chercherNouvelle, attente);
  attente *= 2;
}

/**
 * Demande au site s'il y a une nouvelle version. Le navigateur le fait de lui-même à chaque ouverture : ceci sert aux retours dans l'appli.
 * Rien en mode avion : l'iPhone peut afficher une alerte à chaque demande.
 * Ne jamais l'appeler quand la page se ferme : Safari resterait bloqué, et ne verrait plus aucune mise à jour jusqu'à ce qu'on quitte l'appli.
 */
export async function chercherNouvelle() {
  if (prete || !navigator.onLine) return;
  await inscrire(); // la toute première copie a pu échouer
  service?.update().catch(() => {});
}

/** Où en est la copie, en une phrase. dire est rappelé quand ça change. */
export async function direSansInternet(dire: (phrase: string) => void) {
  if (!('serviceWorker' in navigator)) return dire('Ce navigateur ne sait pas garder Lueur : il faut du réseau pour l\'ouvrir.');
  dire('Pour s\'ouvrir sans internet, Lueur doit rester ouverte un instant avec du réseau.');
  void echec.then(async (raison) => {
    if (!(await rangees()).length) dire(`Lueur n'a pas encore réussi à se garder dans ce téléphone. Laisse-la ouverte avec du réseau : elle réessaie toute seule. (${raison})`);
  });
  await navigator.serviceWorker.ready;
  if ((await rangees()).length) dire(deLaCopie ? 'Lueur s\'ouvre aussi sans internet.' : 'Lueur est prête à s\'ouvrir sans internet, dès la prochaine fois.');
}

/** Les versions rangées dans ce téléphone. Chacune arrive d'un coup : si la page est là, tout y est. */
async function rangees(): Promise<string[]> {
  const entieres: string[] = [];
  try {
    for (const nom of await caches.keys()) if (nom.startsWith('lueur-') && await caches.match('./', { cacheName: nom })) entieres.push(nom);
  } catch { /* ce navigateur ne veut rien ranger */ }
  return entieres;
}
