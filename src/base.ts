// Le rangement dans le téléphone (IndexedDB). Il ne contient que des boîtes chiffrées, jamais de texte lisible.
import type { Boite, Cles } from './coffre.ts';

/** rev augmente à chaque enregistrement : il évite qu'une vieille fenêtre écrase des fiches plus récentes. */
export type Range = Boite & { rev: number };
type Contenu = { cles: Cles; journal: Range; 'journal-avant': Range; essais: { n: number; jusque: number } };

const NOM = 'lueur';
const RAYON = 'coffre';
let base: Promise<IDBDatabase> | null = null;

function ouvrirBase(): Promise<IDBDatabase> {
  return (base ??= new Promise<IDBDatabase>((ok, non) => {
    const r = indexedDB.open(NOM, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(RAYON);
    r.onsuccess = () => {
      r.result.onclose = () => { base = null; };
      r.result.onversionchange = () => { r.result.close(); base = null; };
      ok(r.result);
    };
    r.onerror = () => non(r.error);
  }).catch((e) => { base = null; throw e; }));
}

async function operation<T>(mode: IDBTransactionMode, agir: (rayon: IDBObjectStore, rendre: (v: T) => void) => void): Promise<T> {
  const essai = async () => {
    const db = await ouvrirBase();
    return new Promise<T>((ok, non) => {
      let resultat: T;
      const t = db.transaction(RAYON, mode, { durability: 'strict' });
      t.oncomplete = () => ok(resultat);
      t.onerror = t.onabort = () => non(t.error ?? new Error('Enregistrement interrompu'));
      agir(t.objectStore(RAYON), (v) => { resultat = v; });
    });
  };
  try {
    return await essai();
  } catch (e) {
    // L'iPhone coupe parfois la base quand l'appli est restée en arrière-plan : on la rouvre une fois.
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw e;
    base = null;
    return essai();
  }
}

export const lire = <C extends keyof Contenu>(cle: C) =>
  operation<Contenu[C] | undefined>('readonly', (rayon, rendre) => {
    const r = rayon.get(cle);
    r.onsuccess = () => rendre(r.result);
  });

export const ecrire = (valeurs: Partial<Contenu>) =>
  operation<void>('readwrite', (rayon) => { for (const [c, v] of Object.entries(valeurs)) rayon.put(v, c); });

/**
 * Remplace le journal, seulement s'il n'a pas changé entre-temps (renvoie alors false).
 * garder : met d'abord de côté la version actuelle, en secours.
 */
export const remplacerJournal = (boite: Boite, rev: number, garder: boolean) =>
  operation<boolean>('readwrite', (rayon, rendre) => {
    const r = rayon.get('journal');
    r.onsuccess = () => {
      const actuel = r.result as Range | undefined;
      if ((actuel?.rev ?? 0) !== rev) return rendre(false);
      if (actuel && garder) rayon.put(actuel, 'journal-avant');
      rayon.put({ ...boite, rev: rev + 1 } satisfies Range, 'journal');
      rendre(true);
    };
  });
