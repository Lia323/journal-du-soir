// Les mots proposés. Les listes sont générales : chacun choisit les siennes dans l'appli. Les questions du soir sont dans questions.ts.

export const HUMEURS = ['calme', 'fatiguée', 'joyeuse', 'tendue', 'légère'];
export const SOMMEILS = ['profond', 'correct', 'court', 'haché', 'agité'];

/* ---- zones du corps ---- */
type Accord = 'ms' | 'fs' | 'mp' | 'fp';
/** muscle : on propose aussi « courbaturé ». */
export type Zone = { id: string; nom: string; accord: Accord; muscle?: boolean };

export const ZONES: Zone[] = [
  { id: 'nuque', nom: 'Nuque', accord: 'fs' },
  { id: 'epaules', nom: 'Épaules', accord: 'fp', muscle: true },
  { id: 'coude', nom: 'Coude', accord: 'ms' },
  { id: 'poignet', nom: 'Poignet', accord: 'ms' },
  { id: 'dos', nom: 'Dos', accord: 'ms' },
  { id: 'hanches', nom: 'Hanches', accord: 'fp' },
  { id: 'fessiers', nom: 'Fessiers', accord: 'mp', muscle: true },
  { id: 'quadriceps', nom: 'Quadriceps', accord: 'mp', muscle: true },
  { id: 'ischios', nom: 'Ischios', accord: 'mp', muscle: true },
  { id: 'genoux', nom: 'Genoux', accord: 'mp' },
  { id: 'mollets', nom: 'Mollets', accord: 'mp', muscle: true },
  { id: 'cheville', nom: 'Cheville', accord: 'fs' },
  { id: 'pieds', nom: 'Pieds', accord: 'mp' },
];

const accorder = (mot: string, a: Accord) =>
  mot + (a[0] === 'f' && !mot.endsWith('e') ? 'e' : '') + (a[1] === 'p' ? 's' : '');
export const motsDeZone = (z: Zone) =>
  (z.muscle ? ['calme', 'tendu', 'sensible', 'courbaturé'] : ['calme', 'raide', 'sensible']).map((m) => accorder(m, z.accord));

/* ---- écriture ---- */
export type Theme = 'corps' | 'emotions' | 'envies' | 'foi';
export const THEMES: Record<Theme, string> = { corps: 'Corps', emotions: 'Émotions', envies: 'Envies et projets', foi: 'Foi' };
