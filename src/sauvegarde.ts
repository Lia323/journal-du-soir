// La sauvegarde : un seul fichier, avec tout le journal chiffré dedans. Seules sa date et la façon de l'ouvrir s'y lisent.
// Chaque fichier a sa propre clé, enfermée par le code : il s'ouvre sur n'importe quel téléphone, avec le code du jour où il a été fait.
import { chiffrer, cleDonnees, creerCles, dechiffrer, ouvrirAvecCode, TOURS, type Boite, type Cles, type Octets } from './coffre.ts';
import { migrer, type Journal } from './journal.ts';

export const ADRESSE = 'https://lia323.github.io/journal-du-soir/';
const FORMAT = 'lueur-sauvegarde', VERSION = 1;
const AUTRE = 'Ce fichier n\'est pas une sauvegarde de Lueur.';
const ABIME = 'Ce fichier est abîmé ou incomplet. Si j\'en ai un autre, je l\'essaie. Rien n\'a changé ici.';

/** Un fichier qui ne peut pas s'ouvrir. Le message est écrit pour être lu tel quel. */
export class FichierRefuse extends Error {}

/** Un fichier entier, bien lu, mais encore fermé. */
export type Fermee = { v: number; le: string; code: Cles['code']; journal: Boite };

/* ---- des octets en texte, et retour ---- */
const enTexte = (o: ArrayBuffer | Octets) => { let t = ''; for (const x of new Uint8Array(o)) t += String.fromCharCode(x); return btoa(t); };
const enOctets = (t: string): Octets => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
/** Elle ne protège pas (c'est le chiffrement qui s'en charge) : elle distingue un fichier abîmé d'un mauvais code. */
const somme = async (contenu: unknown) => enTexte(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(contenu))));
/** La version et la date sont liées au contenu : on ne peut pas les changer sans que le fichier refuse de s'ouvrir. */
const etiquette = (f: Pick<Fermee, 'v' | 'le'>) => `lueur/sauvegarde/${f.v}/${f.le}`;

/** Le texte du fichier. Il est relu et rouvert avant d'être donné : une sauvegarde qui ne s'ouvre pas ne sert à rien. */
export async function faireSauvegarde(j: Journal, code: string, date = new Date(), tours = TOURS): Promise<string> {
  const { cles, brute } = await creerCles(code, tours), { sel, iv, data } = cles.code;
  const tete = { v: VERSION, le: date.toISOString() };
  const boite = await chiffrer(await cleDonnees(brute), j, etiquette(tete));
  const contenu = {
    format: FORMAT, aide: `Sauvegarde chiffrée. Elle s'ouvre dans Lueur (${ADRESSE}), avec le code du jour où elle a été faite.`, ...tete,
    code: { sel: enTexte(sel), tours, iv: enTexte(iv), data: enTexte(data) },
    journal: { iv: enTexte(boite.iv), data: enTexte(boite.data) },
  };
  const texte = JSON.stringify({ ...contenu, somme: await somme(contenu) });
  if (!(await ouvrirSauvegarde(await lireSauvegarde(texte), code))) throw new Error('Sauvegarde illisible');
  return texte;
}

/** Vérifie le fichier entier, sans avoir besoin du code. */
export async function lireSauvegarde(texte: string): Promise<Fermee> {
  let x;
  try { x = JSON.parse(texte); } catch { throw new FichierRefuse(texte.includes(FORMAT) ? ABIME : AUTRE); }
  if (x?.format !== FORMAT) throw new FichierRefuse(AUTRE);
  if (x.v > VERSION) throw new FichierRefuse('Ce fichier vient d\'une version plus récente de Lueur. Je ferme l\'appli, je la rouvre, puis je réessaie.');
  const { somme: attendue, ...contenu } = x;
  try {
    if (attendue !== await somme(contenu)) throw new Error('Somme différente');
    const { v, le, code, journal } = contenu;
    if (!(code.tours <= 10_000_000) || Number.isNaN(Date.parse(le))) throw new Error('Contenu inattendu');
    return { v, le, code: { sel: enOctets(code.sel), tours: code.tours, iv: enOctets(code.iv), data: enOctets(code.data).buffer }, journal: { iv: enOctets(journal.iv), data: enOctets(journal.data).buffer } };
  } catch { throw new FichierRefuse(ABIME); }
}

/** Renvoie null si ce n'est pas le bon code. */
export async function ouvrirSauvegarde(f: Fermee, code: string): Promise<Journal | null> {
  const brute = await ouvrirAvecCode(f, code);
  if (!brute) return null;
  const contenu = await dechiffrer(await cleDonnees(brute), f.journal, etiquette(f));
  if (!contenu) throw new FichierRefuse(ABIME);
  return migrer(contenu);
}

/** « Sauvegarde Lueur 2027-01-24.lueur » : le nom range les fichiers par date. */
export const nomDuFichier = (jour: string) => `Sauvegarde Lueur ${jour}.lueur`;
