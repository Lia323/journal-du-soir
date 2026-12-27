// « Si j'ai envie d'écrire » : le dernier coin de la fiche. Une question par soir, à la mesure de l'étape où j'en suis.
import { h, typo, zoneTexte } from '../dom.ts';
import { changerEtape, ecart, etapeProposee, textesEcrits, type Fiche } from '../journal.ts';
import { ETAPES, QUESTION_LIBRE, questionsDuSoir, retrouver, type Etape } from '../questions.ts';
import { journal, regler } from '../session.ts';
import { THEMES } from '../textes.ts';

/** « une phrase à compléter », « quelques lignes »… au milieu d'une phrase. */
const dire = (e: Etape) => ETAPES[e].nom.toLowerCase();

/** suivreEnergie : à appeler quand mon énergie du jour change. */
export function coinEcriture(jour: string, o: { passe?: boolean; fiche: () => Fiche; change: (p: Partial<Fiche>) => void }): { elements: HTMLElement[]; suivreEnergie: () => void } {
  const j = journal(), { themes } = j.reglages, f = o.fiche;
  const faites = new Map<string, number>();
  for (const [autre, x] of Object.entries(j.fiches)) if (autre !== jour && x.reponse && x.question) faites.set(x.question, (faites.get(x.question) ?? 0) + 1);

  const etape = () => journal().reglages.ecriture.etape;
  /** Ce que j'ai demandé moi-même ce soir : ça passe avant le reste. */
  let voulue: Etape | undefined;
  /** L'étape de ce soir : la mienne, ou une phrase à compléter quand mon énergie est basse. */
  const duSoir = () => voulue ?? (f().energie === 1 ? 1 : etape());
  let niveau = Math.min((f().reponse && retrouver(f().question)?.etape) || duSoir(), etape()) as Etape;
  const lister = () => questionsDuSoir(themes, ecart('2026-01-05', jour), faites, niveau);
  let liste = lister(), rang = Math.max(0, liste.findIndex((q) => q.texte === f().question));
  const enCours = () => {
    const { reponse, question, theme } = f();
    return reponse && question ? { theme, texte: question } : liste[rang] ?? { theme: undefined, texte: QUESTION_LIBRE };
  };

  const aide = h('p', { class: 'aide' }), question = h('p', { class: 'question', id: 'question' }), piste = h('p', { class: 'aide piste', id: 'piste' }), theme = h('span', { class: 'etiquette' });
  const reponse = zoneTexte({ id: 'reponse', maxlength: 20_000, 'aria-labelledby': 'question', 'aria-describedby': 'piste' }, f().reponse, (t) => { const q = enCours(); o.change({ reponse: t, question: q.texte, theme: q.theme }); });
  const poser = (k: number) => {
    rang = k;
    if (f().reponse) o.change({ question: liste[rang].texte, theme: liste[rang].theme }); // ce que j'ai écrit reste, seule la question change
    peindre();
  };
  const passerA = (e: Etape) => { niveau = e; liste = lister(); poser(0); };
  const autre = h('button', { class: 'lien', type: 'button', onclick: () => poser((rang + 1) % liste.length) }, 'Une autre question');
  const plutot = h('button', { class: 'lien', type: 'button', onclick: () => { voulue = niveau === 1 ? etape() : 1; passerA(voulue); } });

  /* L'étape suivante se propose avant d'écrire, jamais pendant, et jamais un soir de fatigue. */
  const suivante = o.passe || f().reponse || !themes.length ? null : etapeProposee(j, jour);
  let repondu = false;
  const carte = h('div', { class: 'proposition', 'aria-live': 'polite' });

  function peindre() {
    const q = enCours(), sue = retrouver(q.texte), { place, lignes } = ETAPES[niveau];
    aide.textContent = typo(`Facultatif. ${!liste.length ? 'Quelques mots, c\'est déjà bien.' : niveau < etape() && f().energie === 1 ? 'Énergie basse : une phrase suffit.' : ETAPES[niveau].aide}`);
    question.textContent = typo(q.texte);
    piste.textContent = typo(sue?.piste ? (sue.etape === 3 ? `Pour commencer : « ${sue.piste} »` : sue.piste) : '');
    piste.hidden = !sue?.piste;
    theme.textContent = q.theme ? THEMES[q.theme] : '';
    theme.hidden = !q.theme;
    reponse.placeholder = place;
    reponse.rows = lignes;
    autre.hidden = liste.length < 2;
    plutot.hidden = etape() === 1 || !liste.length;
    plutot.textContent = `Plutôt ${dire(niveau === 1 ? etape() : 1)}`;
    carte.hidden = !suivante || (!repondu && f().energie === 1);
  }

  if (suivante) {
    const repondre = (e: Etape, constat: string, suite: string) => {
      repondu = true;
      regler(changerEtape(journal(), e));
      if (e !== niveau) { voulue = e; passerA(e); }
      carte.replaceChildren(h('p', {}, h('b', {}, constat), ` ${suite}`));
    };
    carte.append(
      h('p', {}, h('b', {}, `J'ai déjà écrit ${textesEcrits(j)} textes.`), ` J'essaie ${dire(suivante)} ?`),
      h('div', { class: 'ligne' },
        h('button', { class: 'petit', type: 'button', onclick: () => repondre(suivante, `C'est parti pour ${dire(suivante)}.`, 'Je peux revenir en arrière dans mes réglages.') }, 'J\'essaie'),
        h('button', { class: 'petit doux', type: 'button', onclick: () => repondre(etape(), 'Je continue comme ça.', 'La question reviendra plus tard, sans insister.') }, 'Pas encore')));
  }

  peindre();
  return {
    elements: [aide, carte, question, piste, reponse, h('div', { class: 'ligne entre' }, theme, autre, plutot)],
    suivreEnergie: () => { if (!f().reponse && duSoir() !== niveau) passerA(duSoir()); else peindre(); }, // ce que j'ai commencé à écrire garde sa question
  };
}
