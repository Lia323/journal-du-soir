// L'écriture du soir, en trois étapes : une phrase à compléter, quelques lignes, puis une question ouverte.
// Rien n'est imposé : l'étape suivante se propose, et on revient en arrière quand on veut.
import type { Theme } from './textes.ts';

export type Etape = 1 | 2 | 3;
/** piste : de quoi démarrer quand la page blanche fait peur. */
export type Question = { etape: Etape; theme: Theme; texte: string; piste?: string };

export const ETAPES: Record<Etape, { nom: string; aide: string; place: string; lignes: number }> = {
  1: { nom: 'Une phrase à compléter', aide: 'Une phrase à compléter, c\'est déjà bien.', place: 'Quelques mots suffisent', lignes: 3 },
  2: { nom: 'Quelques lignes', aide: 'Deux ou trois phrases, c\'est déjà bien.', place: 'Sans chercher à bien écrire', lignes: 5 },
  3: { nom: 'Une question ouverte', aide: 'J\'écris comme ça vient.', place: 'Personne d\'autre ne me lira', lignes: 5 },
};
export const QUESTION_LIBRE = 'Ce soir, j\'ai envie d\'écrire…';

/** La phrase est elle-même le point de départ. */
const PHRASES: Record<Theme, string[]> = {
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
/** Une consigne, et de quoi remplir deux ou trois phrases. */
const LIGNES: Record<Theme, [string, string][]> = {
  corps: [
    ['Je remercie mon corps pour trois choses.', 'Ce qu\'il a porté, ce qu\'il a senti, ce qu\'il m\'a permis de faire.'],
    ['Je raconte un moment où je me suis sentie bien dans mon corps.', 'Où j\'étais, ce que je faisais, ce que je sentais.'],
    ['Je fais le tour de mon corps, de la tête aux pieds.', 'Là où c\'est léger, là où c\'est tendu, sans rien vouloir corriger.'],
    ['Je raconte mon meilleur moment de repos de la journée.', 'Où j\'étais, ce qu\'il y avait autour de moi, ce qui s\'est relâché.'],
    ['Je décris un goût, une odeur ou un son que j\'ai aimé aujourd\'hui.', 'Ce que c\'était, et le souvenir que ça réveille.'],
    ['J\'écris ce qui ferait du bien à mon corps demain.', 'Bouger, dormir, m\'étirer, ne rien faire : je l\'écoute.'],
    ['Je raconte comment je m\'endors en ce moment.', 'Ce qui m\'aide, ce qui me retient, ce que j\'aimerais essayer.'],
    ['J\'écris un mot doux à la partie de moi qui a le plus travaillé.', 'Ce qu\'elle a fait aujourd\'hui, et ce que je lui souhaite.'],
  ],
  emotions: [
    ['Je raconte un moment de ma journée en trois phrases.', 'Ce qui s\'est passé, ce que j\'ai ressenti, ce que j\'en garde.'],
    ['Je choisis une émotion d\'aujourd\'hui et je la décris.', 'Quand elle est venue, où je l\'ai sentie, ce qu\'elle voulait me dire.'],
    ['Je raconte ce qui m\'a fait sourire aujourd\'hui.', 'Où j\'étais, avec qui, et pourquoi ça m\'a touchée.'],
    ['Je fais deux petites listes : ce qui m\'a pesé, ce qui m\'a portée.', 'Une ou deux choses de chaque côté, c\'est assez.'],
    ['Je raconte ma journée comme une météo, du matin au soir.', 'Ce matin… Puis… Et maintenant…'],
    ['J\'écris ce que je n\'ai pas pu dire aujourd\'hui.', 'À qui, quoi, et ce que ça me fait de l\'écrire.'],
    ['Je décris un endroit où je me sens en paix.', 'Ce que je vois, ce que j\'entends, ce que j\'y respire.'],
    ['J\'écris un petit mot à celle que j\'étais ce matin.', 'Ce qu\'elle ne savait pas encore, ce que j\'aimerais lui dire.'],
    ['Je raconte un moment où j\'ai été douce avec moi.', 'Un repos, un non, une pause : tout compte.'],
    ['J\'écris ce que je veux poser avant de dormir.', 'Une phrase pour le nommer, une phrase pour le laisser là.'],
  ],
  envies: [
    ['Je décris une journée qui me ressemble, du réveil au soir.', 'Pas la plus extraordinaire : celle où je me sens bien.'],
    ['Je raconte une envie qui revient souvent.', 'Depuis quand elle est là, et le plus petit pas pour m\'en approcher.'],
    ['Je fais la liste de cinq petites choses à vivre bientôt.', 'Des choses simples : un goûter, une balade, un film.'],
    ['Je parle d\'une personne qui m\'inspire.', 'Ce qu\'elle fait, ce que j\'admire, ce que j\'aimerais lui emprunter.'],
    ['Je décris un projet comme s\'il existait déjà.', 'Où je suis, ce que je vois, ce que je ressens.'],
    ['Je raconte quelque chose que j\'adorais faire enfant.', 'Ce que j\'aimais là-dedans, et ce qu\'il m\'en reste.'],
    ['Je raconte ce que j\'ai découvert ou appris cette semaine.', 'Un mot, une recette, une idée : tout compte.'],
    ['J\'écris un mot à celle que je serai dans un an.', 'Ce que je lui souhaite, ce que j\'aimerais qu\'elle n\'oublie pas.'],
  ],
  foi: [
    ['J\'écris trois mercis à Dieu, et pourquoi.', 'Un petit, un grand, et un que j\'oublie souvent de dire.'],
    ['Je raconte un moment d\'aujourd\'hui où j\'ai vu la bonté de Dieu.', 'Même tout petit : une parole, une rencontre, un calme soudain.'],
    ['J\'écris ma prière de ce soir, comme elle vient.', 'Merci pour… Je te remets… Aide-moi à…'],
    ['Je confie trois personnes à Dieu, avec un mot pour chacune.', 'Ce qu\'elles vivent en ce moment, ou ce que je leur souhaite.'],
    ['J\'écris une inquiétude, puis je la remets à Dieu.', 'Ce qui me pèse, ce que je crains, ce que je lui demande.'],
    ['Je recopie un verset que j\'aime, et je dis pourquoi.', 'Le mot qui me touche, et ce qu\'il change dans ma journée.'],
    ['Je raconte une prière qui a trouvé sa réponse.', 'Ce que j\'avais demandé, ce qui est venu, comment je l\'ai reçu.'],
    ['Je décris une belle chose de la création vue cette semaine.', 'Où c\'était, ce que j\'ai regardé, ce que ça m\'a fait.'],
    ['Je raconte un geste de bonté, donné ou reçu.', 'Qui, quoi, et ce que ça a changé.'],
    ['Je remets à Dieu ma journée de demain.', 'Ce qui m\'attend, ce qui m\'impressionne, ce que j\'espère.'],
  ],
};
/** Une question, et des premiers mots pour se lancer. */
const OUVERTES: Record<Theme, [string, string][]> = {
  corps: [
    ['Qu\'est-ce que mon corps essaie de me dire en ce moment ?', 'Ces jours-ci, je remarque que…'],
    ['Qu\'est-ce que mon corps sait faire, et que j\'oublie souvent ?', 'Sans même que j\'y pense, il…'],
    ['Quand est-ce que je bouge avec plaisir ?', 'La dernière fois, c\'était…'],
    ['Qu\'est-ce qui m\'aide vraiment à me reposer ?', 'Je me repose pour de vrai quand…'],
    ['À quoi est-ce que je reconnais que j\'ai besoin de ralentir ?', 'Le premier signe, c\'est…'],
    ['Qu\'est-ce que la patience change dans ma façon de prendre soin de moi ?', 'Petit à petit, j\'apprends à…'],
    ['Quelles sensations m\'apaisent ?', 'Ce qui me calme tout de suite, c\'est…'],
    ['Qu\'est-ce qui me donne de l\'énergie, en dehors du sommeil ?', 'Je me sens plus vivante après…'],
    ['Qu\'est-ce que j\'aimerais offrir à mon corps cette semaine ?', 'J\'aimerais lui donner un peu plus de…'],
    ['Comment est-ce que j\'aimerais me sentir au réveil ?', 'Demain matin, j\'aimerais…'],
  ],
  emotions: [
    ['Qu\'est-ce que cette journée m\'a appris ?', 'Aujourd\'hui, j\'ai compris que…'],
    ['Qu\'est-ce qui a changé mon humeur aujourd\'hui ?', 'Mon humeur a tourné quand…'],
    ['De quoi ai-je eu besoin sans oser le demander ?', 'J\'aurais aimé que…'],
    ['Avec qui est-ce que je peux être tout à fait moi ?', 'Avec cette personne, je…'],
    ['Quelle émotion revient souvent ces temps-ci, et que me dit-elle ?', 'Elle arrive surtout quand…'],
    ['Qu\'est-ce que j\'aime chez moi en ce moment ?', 'J\'aime ma façon de…'],
    ['Comment est-ce que je prends soin de moi quand ça ne va pas ?', 'Ce qui m\'aide le plus, c\'est…'],
    ['Qu\'est-ce qui me donne de l\'élan, et qu\'est-ce qui me vide ?', 'Je me sens portée quand…'],
    ['Est-ce que je dirais à une amie ce que je me dis dans ma tête ?', 'À elle, je dirais plutôt…'],
    ['Quel souvenir me réchauffe encore aujourd\'hui ?', 'Je me revois…'],
    ['Qu\'est-ce qui me touche chez les autres ?', 'Je fonds quand quelqu\'un…'],
    ['Où est-ce que je me sens vraiment en sécurité ?', 'C\'est un endroit où…'],
    ['De quoi ai-je envie de me libérer, petit à petit ?', 'Je respirerais mieux sans…'],
    ['Qu\'est-ce que j\'ai envie de garder de cette semaine ?', 'Si je ne gardais qu\'un moment, ce serait…'],
  ],
  envies: [
    ['À quoi ressemble une vie qui me va bien ?', 'Dans cette vie-là, le matin, je…'],
    ['Qu\'est-ce que j\'aimerais oser si je n\'avais pas peur ?', 'Je commencerais par…'],
    ['Qu\'est-ce qui me fait oublier l\'heure ?', 'Je ne vois pas le temps passer quand…'],
    ['Quel petit pas me rapprocherait d\'un projet qui compte pour moi ?', 'Le plus simple serait de…'],
    ['De quoi ai-je envie de remplir les prochains mois ?', 'J\'aimerais plus de…'],
    ['Qu\'est-ce que je veux apprendre, et pourquoi maintenant ?', 'Ça m\'attire parce que…'],
    ['Que ferais-je d\'une journée entière sans rien de prévu ?', 'D\'abord, je…'],
    ['Quelle place a la créativité dans ma vie ?', 'Je me sens créative quand…'],
    ['À quoi ai-je envie de dire non, pour dire oui à autre chose ?', 'J\'aimerais dire non à…'],
    ['Qu\'est-ce que j\'aimerais raconter de cette année, plus tard ?', 'C\'était l\'année où…'],
  ],
  foi: [
    ['De quoi ai-je envie de parler à Dieu ce soir ?', 'Seigneur, ce soir…'],
    ['Où ai-je vu la bonté de Dieu ces jours-ci ?', 'J\'ai remarqué que…'],
    ['Qu\'est-ce que Dieu m\'apprend dans cette période ?', 'Petit à petit, je découvre que…'],
    ['Quelle parole de la Bible me porte en ce moment ?', 'Elle me parle parce que…'],
    ['Qu\'est-ce que je n\'ose pas encore remettre à Dieu ?', 'Je garde encore pour moi…'],
    ['Qu\'est-ce que la prière change dans mes journées ?', 'Quand je prends le temps de prier…'],
    ['Quelle personne me rapproche de Dieu, et comment ?', 'À son contact, je…'],
    ['Comment ai-je vu Dieu prendre soin de moi cette année ?', 'Je repense à…'],
    ['Qu\'est-ce qui m\'aide à garder confiance quand je doute ?', 'Je me rappelle que…'],
    ['Quel chant m\'accompagne ces jours-ci, et pourquoi ?', 'Les mots qui me restent, ce sont…'],
    ['Quelle place est-ce que je laisse au silence ?', 'Quand tout se tait, je…'],
    ['Si Dieu me répondait ce soir, qu\'est-ce que j\'aimerais entendre ?', 'J\'aimerais qu\'il me dise…'],
    ['À quoi ressemble le repos en Dieu, pour moi ?', 'Je me repose en lui quand…'],
    ['Qu\'est-ce que la foi m\'aide à traverser en ce moment ?', 'Elle m\'aide à…'],
    ['Comment est-ce que je peux être une lumière pour quelqu\'un ?', 'Cette semaine, je pense à…'],
    ['Qu\'est-ce que j\'aimerais vivre avec Dieu demain ?', 'Demain, j\'aimerais…'],
  ],
};

const ranger = (etape: Etape, liste: Record<Theme, (string | [string, string])[]>) => Object.fromEntries(Object.entries(liste).map(([theme, l]) =>
  [theme, l.map((q): Question => (typeof q === 'string' ? { etape, theme: theme as Theme, texte: q } : { etape, theme: theme as Theme, texte: q[0], piste: q[1] }))])) as Record<Theme, Question[]>;
export const QUESTIONS: Record<Etape, Record<Theme, Question[]>> = { 1: ranger(1, PHRASES), 2: ranger(2, LIGNES), 3: ranger(3, OUVERTES) };

const connues = new Map(Object.values(QUESTIONS).flatMap((x) => Object.values(x).flat()).map((q) => [q.texte, q]));
/** Une fiche garde seulement le texte de sa question : voici d'où elle vient. */
export const retrouver = (texte?: string) => connues.get(texte ?? '');

/** Sur 7 soirs : le premier thème revient 3 fois, le deuxième 2 fois, puis 1 fois chacun. */
const SEMAINE = [0, 1, 0, 2, 0, 1, 3];
const modulo = (n: number, m: number) => ((n % m) + m) % m;
const themeDu = (themes: Theme[], rang: number) => themes[SEMAINE[modulo(rang, 7)] % themes.length];
/** Combien de soirs un thème a déjà eus avant celui-ci. */
function passages(themes: Theme[], theme: Theme, rang: number): number {
  const soirs = SEMAINE.map((_, k) => Number(themeDu(themes, k) === theme)), total = (l: number[]) => l.reduce((a, b) => a + b, 0);
  return Math.floor(rang / 7) * total(soirs) + total(soirs.slice(0, modulo(rang, 7)));
}

/**
 * Les questions d'un soir, dans l'ordre : d'abord le thème du jour, puis les autres.
 * Une question à laquelle j'ai déjà répondu ne revient que quand tout le thème a été vu.
 * Sans réponse, elle laisse quand même sa place à la suivante : une nouvelle question chaque soir.
 */
export function questionsDuSoir(themes: Theme[], rangDuJour: number, faites: ReadonlyMap<string, number>, etape: Etape = 1): Question[] {
  if (!themes.length) return [];
  const duJour = themeDu(themes, rangDuJour);
  const listes = [duJour, ...themes.filter((t) => t !== duJour)].map((t) => {
    const vues = (q: Question) => faites.get(q.texte) ?? 0, liste = QUESTIONS[etape][t], moins = Math.min(...liste.map(vues));
    const neuves = liste.filter((q) => vues(q) === moins), k = modulo(passages(themes, t, rangDuJour), neuves.length);
    return [...neuves.slice(k), ...neuves.slice(0, k), ...liste.filter((q) => vues(q) > moins).sort((a, b) => vues(a) - vues(b))];
  });
  const suite: Question[] = [];
  for (let k = 0; k < Math.max(...listes.map((l) => l.length)); k++)
    for (const l of listes) if (l[k]) suite.push(l[k]);
  return suite;
}
