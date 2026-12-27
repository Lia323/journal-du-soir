// Lueur sans internet, côté page : sw.js garde une copie de l'appli dans le téléphone, et la donne à chaque ouverture.
// Une nouvelle version se range à côté, en entier, pendant qu'on se sert de l'ancienne. Elle s'ouvre la fois d'après.
declare const __MAJ__: string; // posé à la construction, voir vite.config.ts

/** La version ouverte en ce moment : l'heure de sa construction. */
export const VERSION = __MAJ__;
let service: ServiceWorkerRegistration | undefined;
let prete = false;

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
  try { service = await navigator.serviceWorker.register('./sw.js'); } catch (e) { console.warn(e); }
  await regarder(); // elle a pu arriver pendant que la page s'ouvrait
}

/**
 * Demande au site s'il y a une nouvelle version. Le navigateur le fait de lui-même à chaque ouverture : ceci sert aux retours dans l'appli.
 * Ne jamais l'appeler quand la page se ferme : Safari resterait bloqué, et ne verrait plus aucune mise à jour jusqu'à ce qu'on quitte l'appli.
 */
export const chercherNouvelle = () => { if (!prete) service?.update().catch(() => {}); };

/** Attend le service worker, puis dit si Lueur peut s'ouvrir sans internet. */
export const sansInternet = async () => { await navigator.serviceWorker?.ready; return (await rangees()).length > 0; };

/** Les versions rangées dans ce téléphone. Chacune arrive d'un coup : si la page est là, tout y est. */
async function rangees(): Promise<string[]> {
  const entieres: string[] = [];
  try {
    for (const nom of await caches.keys()) if (nom.startsWith('lueur-') && await caches.match('./', { cacheName: nom })) entieres.push(nom);
  } catch { /* ce navigateur ne veut rien ranger */ }
  return entieres;
}
