// Les mots proposés et les questions du soir. Les listes sont générales : chacun choisit les siennes dans l'appli.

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

/** Étape 1 : des phrases à compléter. */
export const QUESTIONS: Record<Theme, string[]> = {
  corps: [
    'Aujourd\'hui, mon corps m\'a permis de…',
    'Ce soir, mon corps me demande…',
    'Un geste qui m\'a fait du bien aujourd\'hui :',
    'Je me suis sentie bien dans mon corps quand…',
    'La partie de moi qui a besoin de douceur, c\'est…',
    'Pour mieux dormir ce soir, je pourrais…',
    'Aujourd\'hui, j\'ai vraiment respiré quand…',
    'Ce que j\'aimerais dire à mon corps ce soir, c\'est…',
  ],
  emotions: [
    'Ce soir, je me sens… parce que…',
    'Si mon humeur était une météo, ce serait…',
    'Aujourd\'hui, j\'ai eu besoin de…',
    'Aujourd\'hui, j\'ai souri quand…',
    'Ce qui m\'a touchée aujourd\'hui, c\'est…',
    'Ce qui m\'a pesé un peu, c\'est…',
    'Un moment où je me suis sentie moi-même :',
    'Ce que je peux laisser à la porte ce soir, c\'est…',
    'Ce soir, j\'ai envie de me dire…',
    'À une amie qui aurait vécu ma journée, je dirais…',
  ],
  envies: [
    'Une petite chose que j\'ai hâte de vivre :',
    'Si demain était tout doux, il ressemblerait à…',
    'En ce moment, j\'ai envie d\'apprendre…',
    'Un endroit où j\'aimerais aller :',
    'Un projet qui me trotte dans la tête :',
    'Ce que j\'aimerais faire plus souvent, c\'est…',
    'Une soirée rien que pour moi, ce serait…',
    'Une idée que je veux garder pour plus tard :',
  ],
  foi: [
    'Ce soir, je dis merci à Dieu pour…',
    'Ce que je dépose ce soir dans la prière, c\'est…',
    'Une personne que je confie à Dieu ce soir :',
    'Aujourd\'hui, j\'ai senti Dieu proche quand…',
    'Un verset ou une parole qui m\'accompagne en ce moment :',
    'Aujourd\'hui, la paix est venue de…',
    'Ce que j\'aimerais demander à Dieu pour demain, c\'est…',
    'Une belle chose de la création que j\'ai remarquée :',
    'Ce que je ne peux pas porter seule et que je lui remets :',
    'Si ma prière tenait en une phrase ce soir, ce serait…',
  ],
};
export const QUESTION_LIBRE = 'Ce soir, j\'ai envie d\'écrire…';

/** Sur 7 soirs : le premier thème revient 3 fois, le deuxième 2 fois, puis 1 fois chacun. */
const SEMAINE = [0, 1, 0, 2, 0, 1, 3];

/**
 * Les questions d'un soir, dans l'ordre : d'abord le thème du jour, puis les autres.
 * Une question à laquelle j'ai déjà répondu ne revient que quand tout le thème a été vu.
 */
export function questionsDuSoir(themes: Theme[], rangDuJour: number, faites: ReadonlyMap<string, number>): { theme: Theme; texte: string }[] {
  if (!themes.length) return [];
  const duJour = themes[SEMAINE[((rangDuJour % 7) + 7) % 7] % themes.length];
  const ordre = [duJour, ...themes.filter((t) => t !== duJour)];
  const listes = ordre.map((t) => QUESTIONS[t]
    .map((texte, i) => ({ theme: t, texte, i, vues: faites.get(texte) ?? 0 }))
    .sort((a, b) => a.vues - b.vues || a.i - b.i));
  const suite: { theme: Theme; texte: string }[] = [];
  for (let k = 0; k < Math.max(...listes.map((l) => l.length)); k++)
    for (const l of listes) if (l[k]) suite.push({ theme: l[k].theme, texte: l[k].texte });
  return suite;
}
