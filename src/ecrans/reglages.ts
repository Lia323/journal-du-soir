// Les réglages : les mêmes blocs servent aux petites questions du premier lancement et à l'écran « Mes réglages ».
import { dateHeure, h, majuscule } from '../dom.ts';
import { oublierFace, faceDisponible } from '../face.ts';
import { sansInternet, VERSION } from '../hors-ligne.ts';
import { basculerZone, changerEtape, decaler, ecart, jourReel } from '../journal.ts';
import { ETAPES, type Etape } from '../questions.ts';
import { garderCles, journal, regler, session } from '../session.ts';
import { THEMES, ZONES, type Theme, type Zone } from '../textes.ts';
import { MENTION, TRADUCTION } from '../versets.ts';
import { boutonFace, formulaireCode } from './entree.ts';
import { blocSauvegarde } from './sauvegarde.ts';

const r = () => journal().reglages;

/** Un groupe de boutons à cocher. */
function pastilles<T>(choix: { valeur: T; nom: string }[], coche: (v: T) => boolean, touche: (v: T) => void, options: { classe?: string; rang?: (v: T) => number } = {}) {
  const boutons = choix.map(({ valeur, nom }) => ({ valeur, nom, b: h('button', { type: 'button', onclick: () => { touche(valeur); peindre(); } }) }));
  const peindre = () => {
    for (const { valeur, nom, b } of boutons) {
      const oui = coche(valeur);
      b.setAttribute('aria-pressed', String(oui));
      b.textContent = oui && options.rang ? `${options.rang(valeur)}. ${nom}` : nom;
    }
  };
  peindre();
  return h('div', { class: options.classe ?? 'mots' }, boutons.map((x) => x.b));
}

const basculer = <T>(liste: T[], v: T) => (liste.includes(v) ? liste.filter((x) => x !== v) : [...liste, v]);

function blocZones() {
  const place = h('div', {});
  const peindre = () => {
    const toutes = [...ZONES, ...[...r().zones, ...r().anciennes].filter((z) => !ZONES.some((x) => x.id === z.id))];
    place.replaceChildren(pastilles<Zone>(toutes.map((z) => ({ valeur: z, nom: z.nom })),
      (z) => r().zones.some((x) => x.id === z.id), (z) => regler(basculerZone(journal(), z))));
  };
  const autre = h('input', { id: 'autre-zone', maxlength: 24, autocomplete: 'off', placeholder: 'Une autre zone', 'aria-label': 'Une autre zone', enterkeyhint: 'done' });
  const ajouter = (e: Event) => {
    e.preventDefault();
    const nom = majuscule(autre.value.trim());
    if (!nom) return;
    const connue = [...ZONES, ...r().zones, ...r().anciennes].find((z) => z.nom.toLowerCase() === nom.toLowerCase());
    const z: Zone = connue ?? { id: `z${Date.now().toString(36)}`, nom, accord: 'ms' };
    if (!r().zones.some((x) => x.id === z.id)) regler(basculerZone(journal(), z));
    autre.value = '';
    peindre();
  };
  peindre();
  return h('section', { class: 'bande creme' },
    h('h2', {}, 'Mon corps'),
    h('p', { class: 'aide' }, 'Les zones que je surveille : un mot pour chacune, les jours de séance et le lendemain. Je peux n\'en choisir aucune.'),
    place, h('form', { class: 'ligne', onsubmit: ajouter }, autre, h('button', { class: 'petit', type: 'submit' }, 'Ajouter')));
}

const SEMAINE: [number, string, string][] = [[1, 'L', 'lundi'], [2, 'M', 'mardi'], [3, 'M', 'mercredi'], [4, 'J', 'jeudi'], [5, 'V', 'vendredi'], [6, 'S', 'samedi'], [0, 'D', 'dimanche']];
function blocSeances() {
  const jours = pastilles(SEMAINE.map(([valeur, nom]) => ({ valeur, nom })), (v) => r().seances.includes(v), (v) => regler({ seances: basculer(r().seances, v) }), { classe: 'semaine' });
  [...jours.children].forEach((b, i) => b.setAttribute('aria-label', SEMAINE[i][2]));
  return h('section', { class: 'bande bleu' },
    h('h2', {}, 'Mes jours de séance'),
    h('p', { class: 'aide' }, 'Ils seront cochés d\'avance dans ma fiche, et le lendemain aussi.'), jours);
}

/** Note un premier jour. À moins de 10 jours d'un autre, c'est une correction : il le remplace. */
export const noterDebut = (jour: string) =>
  regler({ debuts: [...r().debuts.filter((d) => Math.abs(ecart(d, jour)) >= 10), jour].sort() });
export const enleverDebut = (jour: string) => regler({ debuts: r().debuts.filter((d) => d !== jour) });

/**
 * Un champ de date. Sur iPhone, il peut annoncer « aujourd'hui » dès l'ouverture, puis chaque jour touché :
 * choisi doit donc pouvoir être appelé plusieurs fois. Il reçoit null si la date est effacée ou à venir.
 */
export function choixDate(id: string, etiquette: string, valeur: string | undefined, choisi: (jour: string | null) => void) {
  const max = jourReel();
  const dit = h('p', { class: 'aide', role: 'status' });
  const champ = h('input', { id, type: 'date', min: decaler(max, -90), max, onchange: () => {
    const aVenir = champ.value > max;
    dit.textContent = aVenir ? 'Ce jour n\'est pas encore arrivé.' : '';
    choisi(aVenir ? null : champ.value || null);
  } });
  if (valeur) champ.value = valeur;
  return h('div', {}, h('label', { class: 'champ' }, etiquette, champ), dit);
}

function blocCycle() {
  const place = h('div', {});
  const avant = r().debuts; // on repart toujours d'ici : changer d'avis dans le calendrier ne laisse pas de date en trop
  const derniers = (jour: string | null) => regler({ debuts: jour ? [...avant.filter((d) => ecart(d, jour) >= 10), jour] : avant });
  const peindre = () => place.replaceChildren(...(r().cycle
    ? [choixDate('cycle-debut', 'Premier jour de mes dernières règles', r().debuts.at(-1), derniers)] : []));
  peindre();
  return h('section', { class: 'bande lac-doux' },
    h('h2', {}, 'Mon cycle'),
    h('p', { class: 'aide' }, 'Je note le premier jour, une fois par mois. Il compte pour J1, et l\'appli compte le reste.'),
    pastilles([{ valeur: true, nom: 'Je le suis' }, { valeur: false, nom: 'Non merci' }], (v) => r().cycle === v, (v) => { regler({ cycle: v }); peindre(); }), place);
}

function blocThemes(premier: boolean) {
  const place = h('div', { class: 'option' });
  const etapes = () => [
    h('h3', {}, 'Ma question du soir'),
    pastilles(([1, 2, 3] as Etape[]).map((valeur) => ({ valeur, nom: ETAPES[valeur].nom })), (e) => r().ecriture.etape === e,
      (e) => { if (e !== r().ecriture.etape) regler(changerEtape(journal(), e)); }, { classe: 'segments' }),
    h('p', { class: 'aide' }, 'L\'appli me propose l\'étape suivante après une dizaine de textes. Je peux aussi choisir ici, et revenir en arrière.')];
  const verset = () => [
    h('h3', {}, 'Finir la journée par un verset'),
    h('p', { class: 'aide' }, `Après ma fiche : un verset d'encouragement, puis un moment pour prier. Traduction : ${TRADUCTION}.`),
    pastilles([{ valeur: true, nom: 'Oui' }, { valeur: false, nom: 'Non merci' }], (v) => r().verset === v, (v) => regler({ verset: v }))];
  // Au premier lancement, tout le monde commence par la première étape.
  const peindre = () => place.replaceChildren(...(r().themes.length && !premier ? etapes() : []), ...(r().themes.includes('foi') ? verset() : []));
  peindre();
  return h('section', { class: 'bande bleu' },
    h('h2', {}, 'Mes thèmes d\'écriture'),
    h('p', { class: 'aide' }, 'Je les touche dans l\'ordre : le premier reviendra le plus souvent.'),
    pastilles((Object.keys(THEMES) as Theme[]).map((t) => ({ valeur: t, nom: THEMES[t] })),
      (t) => r().themes.includes(t), (t) => { regler({ themes: basculer(r().themes, t) }); peindre(); }, { rang: (t) => r().themes.indexOf(t) + 1 }), place);
}

function blocOuverture(verrouiller: () => void) {
  const place = h('div', { class: 'pile' });
  const dire = (texte: string) => h('p', { class: 'message', role: 'alert' }, texte);

  const accueil = (texte = '') => {
    const { cles } = session();
    const etatFace = h('div', { class: 'pile' });
    if (cles.face) etatFace.append(h('div', { class: 'ligne entre' }, h('p', {}, 'Face ID est activé.'), h('button', { class: 'lien', type: 'button', onclick: async () => {
      const { face, ...reste } = session().cles;
      await garderCles(reste);
      if (face) oublierFace(face.id);
      accueil('Face ID est désactivé. Mon code ouvre toujours le journal.');
    } }, 'Désactiver')));
    else void faceDisponible().then((oui) => {
      const dit = dire('');
      if (oui) etatFace.append(boutonFace(() => accueil('Face ID est activé.'), dit), dit);
      else etatFace.append(h('p', { class: 'aide' }, 'Face ID n\'est pas disponible sur cet appareil.'));
    });
    place.replaceChildren(etatFace, dire(texte), h('button', { class: 'gros doux', type: 'button', onclick: nouveau }, 'Changer mon code'));
  };
  const nouveau = () => place.replaceChildren(formulaireCode(() => accueil('C\'est fait : mon nouveau code est en place.'), () => accueil()));

  accueil();
  return h('section', { class: 'bande creme' },
    h('h2', {}, 'Ouvrir mon journal'), place,
    h('h3', {}, 'Le refermer tout seul après'),
    pastilles([0, 2, 5, 15].map((valeur) => ({ valeur, nom: valeur ? `${valeur} min` : 'Aussitôt' })),
      (v) => r().verrou === v, (v) => regler({ verrou: v }), { classe: 'segments' }),
    h('p', { class: 'aide' }, 'Le temps passé hors de l\'appli avant de redemander Face ID ou mon code.'),
    h('button', { class: 'gros doux', type: 'button', onclick: verrouiller }, 'Refermer maintenant'));
}


type Actions = { fini: () => void; verrouiller: () => void; sauvegarder: () => void; reprendre: () => void };
/** premier : les petites questions du premier lancement, sans le reste des réglages. */
/** Lueur s'ouvre-t-elle sans internet ? La réponse arrive un instant après l'écran. */
function ligneSansInternet() {
  const ligne = h('p', { class: 'aide centre' }, 'Pour s\'ouvrir sans internet, Lueur doit rester ouverte un instant avec du réseau.');
  void sansInternet().then((oui) => { if (oui) ligne.textContent = 'Lueur s\'ouvre aussi sans internet.'; });
  return ligne;
}

export function ecranReglages(premier: boolean, { fini, verrouiller, sauvegarder, reprendre }: Actions) {
  const terminer = () => { if (!r().prets) regler({ prets: true }); fini(); };
  return h('main', { class: 'page' },
    h('header', { class: 'titre' },
      h('h1', {}, premier ? 'Je règle Lueur' : 'Mes réglages'),
      h('p', {}, premier ? 'Quatre petites choses, une minute. Je pourrai tout changer plus tard.' : 'Tout s\'enregistre au fur et à mesure.')),
    blocZones(), blocSeances(), blocCycle(), blocThemes(premier),
    !premier && [blocOuverture(verrouiller), blocSauvegarde(sauvegarder, reprendre)],
    h('section', { class: 'bande nuit fin' },
      h('p', {}, premier ? 'Tout reste dans ce téléphone, chiffré. Rien n\'est envoyé, à personne.' : 'Tout reste dans ce téléphone, chiffré. Rien n\'en sort, sauf la sauvegarde que je fais moi-même.'),
      h('button', { class: 'gros peche', type: 'button', onclick: terminer }, premier ? 'C\'est prêt' : 'Revenir à ma fiche'),
      !premier && [h('p', { class: 'aide centre' }, `Dernière mise à jour de Lueur : ${dateHeure(new Date(VERSION))}.`), ligneSansInternet(), h('p', { class: 'aide centre droits' }, MENTION)]));
}
