// La session ouverte : le journal lisible n'existe qu'ici, en mémoire, et disparaît au verrouillage.
import { ecrire, lire, remplacerJournal } from './base.ts';
import { chiffrer, cleDonnees, creerCles, dechiffrer, type Cles, type Octets } from './coffre.ts';
import { journalNeuf, migrer, reunir, type Fiche, type Journal, type Reglages } from './journal.ts';

type Session = { cles: Cles; brute: Octets; cle: CryptoKey; journal: Journal; rev: number };
let s: Session | null = null;
let gardee = false; // la version du début de session a-t-elle été mise de côté ?
let sale = false;
let minuterie: ReturnType<typeof setTimeout> | undefined;
let file: Promise<void> = Promise.resolve();
let signaler: (erreur: unknown) => void = () => {};

export const surErreur = (f: typeof signaler) => { signaler = f; };
export const estOuverte = () => s !== null;
export const session = () => { if (!s) throw new Error('Journal verrouillé'); return s; };
export const journal = () => session().journal;

/** Crée le journal d'un téléphone vide : une clé neuve, enfermée par ce code, et les fiches d'une sauvegarde s'il y en a une. */
export async function creer(code: string, repris?: Journal): Promise<{ cles: Cles; brute: Octets }> {
  const { cles, brute } = await creerCles(code);
  if (await lire('cles')) throw new Error('Un journal existe déjà');
  await ecrire({ cles, ...(repris && { journal: { ...await chiffrer(await cleDonnees(brute), repris), rev: 1 } }) });
  // Demande à l'iPhone de ne pas faire le ménage dans nos données (ça ne remplace pas une sauvegarde).
  navigator.storage?.persist?.().catch(() => {});
  return { cles, brute };
}

/** Ouvre le journal. Renvoie true s'il a fallu reprendre la copie de secours. */
export async function ouvrirSession(cles: Cles, brute: Octets): Promise<boolean> {
  const cle = await cleDonnees(brute);
  const range = await lire('journal');
  let contenu = range ? null : journalNeuf();
  let secours = false;
  if (range) {
    try {
      contenu = migrer(await dechiffrer(cle, range));
    } catch {
      const avant = await lire('journal-avant');
      contenu = migrer(avant && await dechiffrer(cle, avant)); // sinon on s'arrête là, sans rien écraser
      secours = true;
    }
  }
  s = { cles, brute, cle, journal: contenu!, rev: range?.rev ?? 0 };
  gardee = secours; // on ne remplace jamais la bonne copie par la version abîmée
  sale = false;
  return secours;
}

export async function garderCles(cles: Cles) {
  await ecrire({ cles });
  session().cles = cles;
}

/** À appeler après chaque changement : l'enregistrement suit tout seul. */
export function modifie() {
  sale = true;
  clearTimeout(minuterie);
  minuterie = setTimeout(enregistrer, 400);
}

/** L'heure d'un changement : elle dit quelle version est la plus récente. Toujours après la précédente, même si l'horloge du téléphone a reculé. */
const apres = (maj = 0) => Math.max(Date.now(), maj + 1);

/** Garde un changement dans la fiche d'un jour, sans toucher au reste. */
export function noter(jour: string, p: Partial<Fiche>): Fiche {
  const { fiches } = journal();
  fiches[jour] = { ...fiches[jour], ...p, maj: apres(fiches[jour]?.maj) };
  modifie();
  return fiches[jour];
}
/**
 * Supprime la fiche d'un jour. Il en reste une case vide et datée : sans elle, une autre fenêtre encore ouverte ferait revenir l'ancienne.
 * garder : ce qui ne doit pas partir avec elle.
 */
export function supprimerFiche(jour: string, garder: Partial<Fiche> = {}) {
  const { fiches } = journal();
  fiches[jour] = { ...garder, maj: apres(fiches[jour]?.maj) };
  modifie();
}
/** Garde un changement dans mes réglages. */
export function regler(p: Partial<Reglages>) {
  const { reglages } = journal();
  Object.assign(reglages, p, { maj: apres(reglages.maj) });
  modifie();
}

/** Met un journal repris à la place de celui-ci, qui reste de côté en secours. Renvoie false si rien n'a pu être enregistré. */
export async function remplacer(j: Journal): Promise<boolean> {
  await enregistrer();
  session().journal = { ...j, reglages: { ...j.reglages, maj: apres(j.reglages.maj) } };
  gardee = false;
  sale = true;
  await enregistrer();
  return !sale;
}

/** Enregistre tout de suite s'il reste quelque chose à garder. */
export function enregistrer(): Promise<void> {
  clearTimeout(minuterie);
  return (file = file.then(async () => {
    if (!sale || !s) return;
    sale = false;
    try {
      if (!(await remplacerJournal(await chiffrer(s.cle, s.journal), s.rev, !gardee))) {
        // Une autre fenêtre a enregistré entre-temps : on réunit les deux versions, puis on recommence.
        const autre = (await lire('journal'))!;
        s.journal = reunir(migrer(await dechiffrer(s.cle, autre)), s.journal);
        s.rev = autre.rev;
        if (!(await remplacerJournal(await chiffrer(s.cle, s.journal), s.rev, false))) throw new Error('Deux fenêtres écrivent en même temps');
      }
      s.rev++;
      gardee = true;
      signaler(null);
    } catch (e) {
      sale = true;
      signaler(e);
    }
  }));
}

/** Oublie la clé et le journal. Renvoie false si la dernière saisie n'a pas pu être enregistrée : on ne jette rien. */
export async function verrouiller(): Promise<boolean> {
  await enregistrer();
  if (sale) return false;
  s?.brute.fill(0);
  s = null;
  return true;
}
