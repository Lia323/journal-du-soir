// Ce que contient le journal, et les petites règles de l'appli (jour en cours, cycle, séances, paliers).
// Aucune donnée personnelle ici : tout se règle dans l'appli et reste dans le téléphone.
import type { Etape } from './questions.ts';
import { ZONES, type Theme, type Zone } from './textes.ts';

export type Energie = 1 | 2 | 3;
/** 0 : passer, 1 : jour de séance, 2 : lendemain de séance. */
export type Seance = 0 | 1 | 2;

export type Fiche = {
  energie?: Energie;
  humeur?: string;
  sommeil?: string;
  seance?: Seance;
  /** Un mot par zone suivie. */
  zones?: Record<string, string>;
  bien?: string;
  /** En centilitres. */
  eau?: number;
  pas?: number;
  theme?: Theme;
  question?: string;
  reponse?: string;
  /** « Voir mon récap » a été touché. */
  rangee?: boolean;
  /** Le verset lu ce soir-là, s'il y en a eu un : voir versets.ts. */
  verset?: string;
  /** Date de la dernière modification, en millisecondes. */
  maj: number;
};

export type Habitude = 'eau' | 'pas';
/** Un palier et le jour où il commence : on garde l'historique pour les graphiques. */
export type Palier = { le: string; v: number };

export type Reglages = {
  /** Les petites questions du premier lancement ont été vues. */
  prets: boolean;
  zones: Zone[];
  /** Zones ajoutées à la main que je ne suis plus, mais dont d'anciennes fiches parlent encore. */
  anciennes: Zone[];
  /** Jours de la semaine, 0 = dimanche. */
  seances: number[];
  cycle: boolean;
  /** Premiers jours de cycle, du plus ancien au plus récent. */
  debuts: string[];
  /** Dans l'ordre de priorité. */
  themes: Theme[];
  eau: Palier[];
  pas: Palier[];
  /** « Pas encore » : le palier suivant n'est pas reproposé avant ce jour. */
  attente: Partial<Record<Habitude, string>>;
  /** Où j'en suis dans l'écriture du soir, et à partir de combien de textes l'étape suivante se propose. */
  ecriture: { etape: Etape; prochain: number };
  /** Finir la journée par un verset, si la foi fait partie de mes thèmes. */
  verset: boolean;
  /** Minutes en arrière-plan avant de redemander le code. */
  verrou: number;
  /** Quand la dernière sauvegarde a été faite, en millisecondes. 0 : jamais. */
  sauvegarde: number;
  maj: number;
};

export type Journal = { v: 1; reglages: Reglages; fiches: Record<string, Fiche> };

export const PALIERS: Record<Habitude, number[]> = { eau: [50, 75, 100, 125, 150, 175, 200], pas: [6000, 7000, 8000, 9000, 10000] };

/** Une dizaine de textes pour être à l'aise avec une étape d'écriture. « Pas encore » en laisse cinq de plus. */
const ASSEZ = 10, ENCORE = 5;

export const journalNeuf = (jour = jourCourant()): Journal => ({
  v: 1,
  reglages: {
    prets: false, zones: [], anciennes: [], seances: [], cycle: false, debuts: [], themes: [],
    eau: [{ le: jour, v: PALIERS.eau[0] }], pas: [{ le: jour, v: PALIERS.pas[0] }], attente: {}, ecriture: { etape: 1, prochain: ASSEZ }, verset: true, verrou: 2, sauvegarde: 0, maj: 0,
  },
  fiches: {},
});

/** Remet au format actuel un journal enregistré par une ancienne version de l'appli. */
export function migrer(x: unknown): Journal {
  const j = x as Partial<Journal> | null;
  if (!j || typeof j !== 'object' || j.v !== 1 || typeof j.fiches !== 'object') throw new Error('Journal illisible');
  return { v: 1, fiches: j.fiches, reglages: { ...journalNeuf().reglages, ...j.reglages } };
}

/* ---- jours ---- */
const deux = (n: number) => String(n).padStart(2, '0');
export const cleJour = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
/** À midi, pour ne jamais tomber sur un changement d'heure. */
export const versDate = (jour: string) => { const [a, m, j] = jour.split('-').map(Number); return new Date(a, m - 1, j, 12); };
export const decaler = (jour: string, n: number) => { const d = versDate(jour); d.setDate(d.getDate() + n); return cleJour(d); };
const rang = (jour: string) => { const [a, m, j] = jour.split('-').map(Number); return Date.UTC(a, m - 1, j) / 864e5; };
export const ecart = (de: string, a: string) => rang(a) - rang(de);
/** Après minuit, c'est encore la fiche de la veille, jusqu'à 4 h du matin. */
export function jourCourant(maintenant = new Date()): string {
  const d = new Date(maintenant);
  d.setHours(d.getHours() - 4);
  return cleJour(d);
}
/** La date affichée par le téléphone : entre minuit et 4 h, c'est déjà le lendemain de la fiche en cours. */
export const jourReel = (maintenant = new Date()) => cleJour(maintenant);
const lundiDe = (jour: string) => decaler(jour, -((versDate(jour).getDay() + 6) % 7));

/* ---- mois (« 2027-01 ») ---- */
export const moisDe = (jour: string) => jour.slice(0, 7);
export const decalerMois = (mois: string, n: number) => { const [a, m] = mois.split('-').map(Number); return moisDe(cleJour(new Date(a, m - 1 + n, 1, 12))); };
/** Les semaines d'un mois, du lundi au dimanche : la première et la dernière débordent sur les mois voisins. */
export function semaines(mois: string): string[][] {
  const L: string[][] = [];
  for (let lundi = lundiDe(`${mois}-01`); moisDe(lundi) <= mois; lundi = decaler(lundi, 7))
    L.push(Array.from({ length: 7 }, (_, k) => decaler(lundi, k)));
  return L;
}

/* ---- cycle et séances ---- */
/** Jour du cycle (1 = premier jour), ou null si rien n'est noté ou si c'est trop ancien pour être utile. */
export function jourCycle(debuts: string[], jour: string): number | null {
  const dernier = debuts.filter((d) => d <= jour).sort().at(-1);
  const n = dernier ? ecart(dernier, jour) + 1 : 0;
  return n > 0 && n <= 90 ? n : null;
}

/** Coché d'avance selon la semaine ; la veille compte telle qu'elle a vraiment été notée. */
export function seanceProbable(j: Journal, jour: string): Seance {
  const prevue = (d: string) => j.reglages.seances.includes(versDate(d).getDay());
  if (prevue(jour)) return 1;
  const veille = decaler(jour, -1);
  const notee = j.fiches[veille]?.seance;
  return (notee === undefined ? prevue(veille) : notee === 1) ? 2 : 0;
}

/* ---- habitudes : l'eau et les pas, un palier à la fois ---- */
const enCours = (liste: Palier[], jour: string) => liste.filter((p) => p.le <= jour).at(-1) ?? liste[0];
/** Le palier en cours à une date donnée. */
export const palier = (liste: Palier[], jour: string) => enCours(liste, jour).v;
/** Un changement déjà décidé, qui commence demain. */
export const palierPrevu = (liste: Palier[], jour: string) => liste.find((p, i) => i > 0 && p.le > jour)?.v;
/** Un nouveau palier commence le lendemain : ce qui est fait aujourd'hui reste fait. Choisir le palier en cours annule le changement prévu. */
export function changerPalier(liste: Palier[], jour: string, v: number): Palier[] {
  const passes = liste.filter((p, i) => !i || p.le <= jour);
  return v === palier(passes, jour) ? passes : [...passes, { le: decaler(jour, 1), v }];
}

/** Les 7 derniers jours, celui-ci compris. */
export const septJours = (jour: string) => Array.from({ length: 7 }, (_, k) => decaler(jour, k - 6));
/** Les dernières semaines, du lundi au dimanche. Celle en cours s'arrête à ce jour. */
export const dernieresSemaines = (jour: string, n = 4) => Array.from({ length: n }, (_, s) =>
  Array.from({ length: 7 }, (_, k) => decaler(lundiDe(jour), 7 * (s - n + 1) + k)).filter((d) => d <= jour));
/** Seuls les jours notés comptent : un jour vide n'est pas un zéro. */
export function moyenne(valeurs: (number | undefined)[]): number {
  const notees = valeurs.filter((v) => !!v) as number[];
  return notees.length ? notees.reduce((a, b) => a + b, 0) / notees.length : 0;
}

/**
 * Le bon moment pour parler du palier suivant, en ne regardant que les jours passés à celui-ci.
 * Eau : il est tenu 5 jours sur 7. Pas : il l'est en moyenne sur une semaine entière, dont au moins 5 jours notés.
 * Sans suivant, c'est que je tiens le dernier palier.
 */
export function palierPropose(j: Journal, quoi: Habitude, jour: string): { suivant?: number; tenus: number } | null {
  const liste = j.reglages[quoi], { v: ici, le } = enCours(liste, jour);
  const jours = septJours(jour).filter((d) => d >= le);
  const notes = jours.map((d) => j.fiches[d]?.[quoi] ?? 0).filter(Boolean), tenus = notes.filter((v) => v >= ici).length;
  if (quoi === 'eau' ? tenus < 5 : jours.length < 7 || notes.length < 5 || moyenne(notes) < ici) return null;
  const suivant = PALIERS[quoi].find((v) => v > ici);
  return palierPrevu(liste, jour) || (suivant && jour < (j.reglages.attente[quoi] ?? '')) ? null : { suivant, tenus };
}

/* ---- écriture : d'une phrase à compléter aux questions ouvertes ---- */
/** Combien de textes j'ai écrits. sauf : un jour à ne pas compter. */
export const textesEcrits = (j: Journal, sauf?: string) => Object.entries(j.fiches).filter(([d, f]) => d !== sauf && f.reponse).length;
/** L'étape suivante, quand il est temps d'en parler. On avance avec le nombre de textes, jamais avec les dates. */
export function etapeProposee(j: Journal, jour: string): Etape | null {
  const { etape, prochain } = j.reglages.ecriture;
  return etape < 3 && textesEcrits(j, jour) >= prochain ? (etape + 1) as Etape : null;
}
/** Change d'étape, dans un sens ou dans l'autre. Garder la même, c'est répondre « Pas encore ». */
export const changerEtape = (j: Journal, etape: Etape): Pick<Reglages, 'ecriture'> =>
  ({ ecriture: { etape, prochain: textesEcrits(j) + (etape === j.reglages.ecriture.etape ? ENCORE : ASSEZ) } });

/** La journée se finit par un verset si je le veux bien, et seulement si la foi fait partie de mes thèmes. */
export const finitParUnVerset = (r: Reglages) => r.verset && r.themes.includes('foi');

/** Ce que le paysage d'un jour raconte. */
export const pourLeDessin = (r: Reglages, jour: string, f?: Fiche) =>
  ({ energie: f?.energie, eau: f?.eau ?? 0, palierEau: palier(r.eau, jour), pas: f?.pas ?? 0, palierPas: palier(r.pas, jour) });

/* ---- fiches ---- */
/** Un seul mot suffit, ou juste l'énergie. L'eau et les pas seuls ne font pas une fiche, mais restent notés. */
export const compte = (f: Fiche | undefined) =>
  !!f && !!(f.energie || f.humeur || f.sommeil || f.bien || f.reponse || Object.values(f.zones ?? {}).some(Boolean));
/** Les jours qui ont une fiche, du plus ancien au plus récent. */
export const joursNotes = (j: Journal) => Object.keys(j.fiches).filter((d) => compte(j.fiches[d])).sort();

/** Les mots du corps d'une fiche, avec le nom de leur zone, même si je ne la suis plus. */
export function motsDuCorps(r: Reglages, f: Fiche): [string, string][] {
  const noms = new Map([...ZONES, ...r.anciennes, ...r.zones].map((z) => [z.id, z.nom]));
  const ordre = [...new Set([...r.zones.map((z) => z.id), ...noms.keys(), ...Object.keys(f.zones ?? {})])];
  return ordre.filter((id) => f.zones?.[id]).map((id) => [noms.get(id) ?? 'Autre zone', f.zones![id]]);
}
/** Suit une zone, ou arrête de la suivre sans oublier son nom si une fiche en parle. */
export function basculerZone(j: Journal, z: Zone): Pick<Reglages, 'zones' | 'anciennes'> {
  const { zones, anciennes } = j.reglages, suivie = zones.some((x) => x.id === z.id);
  const autres = anciennes.filter((x) => x.id !== z.id);
  const aGarder = suivie && !ZONES.some((x) => x.id === z.id) && Object.values(j.fiches).some((f) => f.zones?.[z.id]);
  return { zones: suivie ? zones.filter((x) => x.id !== z.id) : [...zones, z], anciennes: aGarder ? [...autres, z] : autres };
}

/** Les mots que j'utilise le plus, puis des idées pour compléter. */
export function motsProposes(j: Journal, lireMot: (f: Fiche) => string | undefined, idees: string[], n = 5): string[] {
  const vus = new Map<string, number>();
  for (const jour of Object.keys(j.fiches).sort().slice(-90)) {
    const mot = lireMot(j.fiches[jour])?.trim().toLowerCase();
    if (mot) vus.set(mot, (vus.get(mot) ?? 0) + 1);
  }
  const habituels = [...vus].filter(([, k]) => k > 1).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  return [...new Set([...habituels, ...idees])].slice(0, n);
}

/** Réunit deux versions du journal : pour chaque jour, la plus récente gagne. */
export function reunir(a: Journal, b: Journal): Journal {
  const fiches = { ...a.fiches };
  for (const [jour, f] of Object.entries(b.fiches)) if (!fiches[jour] || f.maj > fiches[jour].maj) fiches[jour] = f;
  return { v: 1, fiches, reglages: b.reglages.maj > a.reglages.maj ? b.reglages : a.reglages };
}

/* ---- sauvegarde ---- */
const remplie = (f: Fiche | undefined) => compte(f) || !!f?.eau || !!f?.pas;
/** Combien de fiches ont été écrites ou corrigées depuis une date. */
export const ecritesDepuis = (j: Journal, quand: number) => Object.values(j.fiches).filter((f) => remplie(f) && f.maj > quand).length;

/** Faut-il parler de la sauvegarde ? Dès la troisième fiche, puis une fois par mois, s'il y a du nouveau. */
export function sauvegardeAFaire(j: Journal, maintenant = Date.now()): 'premiere' | 'ancienne' | null {
  const { sauvegarde } = j.reglages;
  if (!sauvegarde) return joursNotes(j).length >= 3 ? 'premiere' : null;
  return maintenant - sauvegarde >= 30 * 864e5 && ecritesDepuis(j, sauvegarde) ? 'ancienne' : null;
}

const empreinte = (f: Fiche) => JSON.stringify([f.energie, f.humeur, f.sommeil, f.seance, Object.entries(f.zones ?? {}).sort(), f.bien, f.eau, f.pas, f.question, f.reponse, f.verset]);
/**
 * Ce qu'une sauvegarde contient, comparé à ce téléphone. manquants : rien d'écrit ici ce jour-là.
 * recents : la sauvegarde en sait plus. changes : c'est ici que le jour a été changé en dernier.
 */
export function comparer(ici: Journal, copie: Journal) {
  const jours = Object.keys(copie.fiches).filter((d) => remplie(copie.fiches[d])).sort();
  const autres = jours.filter((d) => remplie(ici.fiches[d]) && empreinte(ici.fiches[d]) !== empreinte(copie.fiches[d]));
  const recent = (d: string) => copie.fiches[d].maj > ici.fiches[d].maj;
  return { jours, manquants: jours.filter((d) => !remplie(ici.fiches[d])), recents: autres.filter(recent), changes: autres.filter((d) => !recent(d)) };
}

/** Reprend ces jours-là d'une sauvegarde. Le reste ne bouge pas : mes réglages gagnent seulement ce qu'il faut pour lire les anciennes fiches. */
export function reprendre(ici: Journal, copie: Journal, jours: string[]): Journal {
  const r = ici.reglages, c = copie.reglages, connues = new Set([...ZONES, ...r.zones, ...r.anciennes].map((z) => z.id));
  const plusTot = (a: Palier[], b: Palier[]) => [...b.filter((p) => p.le < a[0].le), ...a];
  return {
    v: 1,
    fiches: { ...ici.fiches, ...Object.fromEntries(jours.map((d) => [d, copie.fiches[d]])) },
    reglages: {
      ...r,
      anciennes: [...r.anciennes, ...[...c.zones, ...c.anciennes].filter((z) => !connues.has(z.id))],
      debuts: [...r.debuts, ...c.debuts.filter((d) => r.debuts.every((x) => Math.abs(ecart(x, d)) >= 10))].sort(),
      eau: plusTot(r.eau, c.eau), pas: plusTot(r.pas, c.pas),
    },
  };
}
