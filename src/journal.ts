// Ce que contient le journal, et les petites règles de l'appli (jour en cours, cycle, séances, paliers).
// Aucune donnée personnelle ici : tout se règle dans l'appli et reste dans le téléphone.
import type { Theme, Zone } from './textes.ts';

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
  /** « C'est tout pour ce soir » a été touché. */
  rangee?: boolean;
  /** Date de la dernière modification, en millisecondes. */
  maj: number;
};

/** Un palier et le jour où il a commencé : on garde l'historique pour les graphiques. */
export type Palier = { le: string; v: number };

export type Reglages = {
  /** Les petites questions du premier lancement ont été vues. */
  prets: boolean;
  zones: Zone[];
  /** Jours de la semaine, 0 = dimanche. */
  seances: number[];
  cycle: boolean;
  /** Premiers jours de cycle, du plus ancien au plus récent. */
  debuts: string[];
  /** Dans l'ordre de priorité. */
  themes: Theme[];
  eau: Palier[];
  pas: Palier[];
  /** Minutes en arrière-plan avant de redemander le code. */
  verrou: number;
  maj: number;
};

export type Journal = { v: 1; reglages: Reglages; fiches: Record<string, Fiche> };

export const PALIERS_EAU = [50, 75, 100, 125, 150, 175, 200];
export const PALIERS_PAS = [6000, 7000, 8000, 9000, 10000];

export const journalNeuf = (jour = jourCourant()): Journal => ({
  v: 1,
  reglages: {
    prets: false, zones: [], seances: [], cycle: false, debuts: [], themes: [],
    eau: [{ le: jour, v: PALIERS_EAU[0] }], pas: [{ le: jour, v: PALIERS_PAS[0] }], verrou: 2, maj: 0,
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

/** Le palier en cours à une date donnée. */
export const palier = (liste: Palier[], jour: string) => (liste.filter((p) => p.le <= jour).at(-1) ?? liste[0]).v;

/* ---- fiches ---- */
/** Un seul mot suffit, ou juste l'énergie. L'eau et les pas seuls ne font pas une fiche, mais restent notés. */
export const compte = (f: Fiche | undefined) =>
  !!f && !!(f.energie || f.humeur || f.sommeil || f.bien || f.reponse || Object.values(f.zones ?? {}).some(Boolean));
export const nbFiches = (j: Journal) => Object.values(j.fiches).filter(compte).length;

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
