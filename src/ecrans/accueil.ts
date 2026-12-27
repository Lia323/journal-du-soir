// L'accueil : trois sections côte à côte. Je glisse de l'une à l'autre, ou je touche leur nom en bas.
import { dessin, h, icone, teinter } from '../dom.ts';
import { compte, finitParUnVerset, joursNotes, sauvegardeAFaire } from '../journal.ts';
import { journal } from '../session.ts';
import { apresMinuit, remplirFiche, type OptionsFiche } from './fiche.ts';
import { ecranHabitudes } from './habitudes.ts';
import { ecranJours, type Place } from './jours.ts';
import { afficheMuette, ceSoir } from './recap.ts';

type Actions = {
  reglages: () => void;
  /** Ouvre un jour. place : d'où l'on vient dans « Mes jours », ou rien si c'est la fiche du jour qu'on vient de finir. */
  ouvrir: (jour: string, place?: Place) => void;
  /** Le verset d'un jour déjà rangé. */
  verset: (jour: string) => void;
  sauvegarder: () => void;
};

const estRangee = (jour: string) => { const f = journal().fiches[jour]; return !!f?.rangee && compte(f); };

/**
 * La fiche du jour : à remplir, ou rangée. relire : l'eau a changé dans « Habitudes ».
 * tourner : on vient de passer de la fiche rangée à la fiche à remplir.
 */
function pageDuJour(jour: string, a: Actions, change: () => void, tourner: () => void) {
  const page = h('section', { class: 'page', 'aria-label': 'Aujourd\'hui' });
  const reglages = () => h('button', { class: 'rond', type: 'button', 'aria-label': 'Mes réglages', onclick: a.reglages }, dessin(icone.reglages));
  const recap = () => a.ouvrir(jour);
  const remplir = () => remplirFiche(page, jour, fiche);
  const fiche: OptionsFiche = { coin: reglages, fini: recap, supprimee: remplir, change };
  // C'est souvent d'ici qu'on quitte l'appli, et l'iPhone garde une image du dernier écran : aucun mot de la fiche n'y figure.
  const rangee = () => {
    const n = joursNotes(journal()).length, f = journal().fiches[jour], nuit = ceSoir() || !!f.verset, copie = sauvegardeAFaire(journal());
    fiche.relire = rangee;
    page.replaceChildren(afficheMuette(jour, f, nuit), reglages(), apresMinuit(jour) || '', h('section', { class: `bande ${nuit ? 'nuit' : 'peche'} centre fin` },
      h('h2', {}, `Ma ${n === 1 ? '1re' : `${n}e`} fiche est rangée`),
      h('p', {}, ceSoir() ? 'C\'est tout pour ce soir. Bonne nuit.' : 'C\'est tout pour aujourd\'hui.'),
      h('button', { class: 'gros', type: 'button', onclick: recap }, 'Revoir mon récap'),
      finitParUnVerset(journal().reglages) && h('button', { class: 'gros doux', type: 'button', onclick: () => a.verset(jour) }, f.verset ? 'Relire mon verset' : 'Finir par un verset'),
      h('button', { class: 'lien', type: 'button', onclick: () => { remplir(); tourner(); } }, 'Modifier ma fiche'),
      copie && h('p', { class: 'rappel' }, copie === 'premiere' ? 'Mes fiches n\'existent que dans ce téléphone. ' : 'Ma dernière sauvegarde a plus d\'un mois. ',
        h('button', { class: 'lien', type: 'button', onclick: a.sauvegarder }, copie === 'premiere' ? 'Faire une sauvegarde' : 'En faire une nouvelle'))));
  };
  if (estRangee(jour)) rangee(); else remplir();
  return { page, relire: () => fiche.relire?.() };
}

/** place : revenir à « Mes jours », là où j'en étais. */
export function ecranAccueil(jour: string, place: Place | undefined, a: Actions): HTMLElement {
  const jours = ecranJours(jour, place, (d, p) => {
    if (d === jour && !estRangee(d)) aller(0); // la fiche du jour se remplit dans sa section
    else a.ouvrir(d, p);
  });
  const habitudes = ecranHabitudes(jour, () => { duJour.relire(); jours.rafraichir(); });
  const duJour = pageDuJour(jour, a, () => { jours.rafraichir(); habitudes.rafraichir(); }, () => peindre());
  const rail = h('main', { class: 'sections' }, duJour.page, jours.page, habitudes.page);
  const onglets = [['Aujourd\'hui', icone.aujourdhui], ['Mes jours', icone.calendrier], ['Habitudes', icone.habitudes]].map(([nom, image], k) =>
    h('button', { type: 'button', onclick: () => aller(k) }, dessin(image), nom));
  let ici = place ? 1 : 0;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const aller = (k: number, doux = true) => rail.scrollTo({ left: k * rail.clientWidth, behavior: doux && !calme.matches ? 'smooth' : 'instant' });
  const peindre = () => {
    onglets.forEach((b, k) => (k === ici ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    teinter(!ici && !!duJour.page.querySelector('.muette.nuit'));
  };
  rail.addEventListener('scroll', () => {
    const k = rail.clientWidth ? Math.round(rail.scrollLeft / rail.clientWidth) : ici;
    if (k !== ici) { ici = k; peindre(); }
  }, { passive: true });
  let largeur = 0;
  new ResizeObserver(() => { // au premier affichage, et si la largeur change
    if (rail.clientWidth !== largeur) { largeur = rail.clientWidth; aller(ici, false); peindre(); }
  }).observe(rail);
  return h('div', { class: 'accueil' }, rail, h('nav', { class: 'onglets', 'aria-label': 'Sections' }, onglets));
}
