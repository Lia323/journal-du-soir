// L'accueil : deux sections côte à côte. Je glisse de l'une à l'autre, ou je touche leur nom en bas.
import { dessin, h, icone } from '../dom.ts';
import { compte, joursNotes } from '../journal.ts';
import { journal } from '../session.ts';
import { apresMinuit, remplirFiche } from './fiche.ts';
import { ecranJours, type Place } from './jours.ts';
import { affiche, ceSoir } from './recap.ts';

type Actions = {
  reglages: () => void;
  /** Ouvre un jour. place : d'où l'on vient dans « Mes jours », ou rien si c'est la fiche du jour qu'on vient de finir. */
  ouvrir: (jour: string, place?: Place) => void;
};

const estRangee = (jour: string) => { const f = journal().fiches[jour]; return !!f?.rangee && compte(f); };

/** La fiche du jour : à remplir, ou rangée. */
function pageDuJour(jour: string, a: Actions, change: () => void) {
  const page = h('section', { class: 'page', 'aria-label': 'Aujourd\'hui' });
  const reglages = () => h('button', { class: 'rond', type: 'button', 'aria-label': 'Mes réglages', onclick: a.reglages }, dessin(icone.reglages));
  const recap = () => a.ouvrir(jour);
  const remplir = () => remplirFiche(page, jour, { coin: reglages, fini: recap, change });
  if (!estRangee(jour)) { remplir(); return page; }
  // C'est souvent d'ici qu'on quitte l'appli, et l'iPhone garde une image du dernier écran : aucun mot de la fiche n'y figure.
  const n = joursNotes(journal()).length;
  page.append(affiche(jour, journal().fiches[jour], true), reglages(), apresMinuit(jour) || '', h('section', { class: 'bande peche centre fin' },
    h('h2', {}, `Ma ${n === 1 ? '1re' : `${n}e`} fiche est rangée`),
    h('p', {}, ceSoir() ? 'C\'est tout pour ce soir. Bonne nuit.' : 'C\'est tout pour aujourd\'hui.'),
    h('button', { class: 'gros', type: 'button', onclick: recap }, 'Revoir mon récap'),
    h('button', { class: 'lien', type: 'button', onclick: remplir }, 'Modifier ma fiche')));
  return page;
}

/** place : revenir à « Mes jours », là où j'en étais. */
export function ecranAccueil(jour: string, place: Place | undefined, a: Actions): HTMLElement {
  const jours = ecranJours(jour, place, (d, p) => {
    if (d === jour && !estRangee(d)) aller(0); // la fiche du jour se remplit dans sa section
    else a.ouvrir(d, p);
  });
  const rail = h('main', { class: 'sections' }, pageDuJour(jour, a, jours.rafraichir), jours.page);
  const onglets = [['Aujourd\'hui', icone.aujourdhui], ['Mes jours', icone.calendrier]].map(([nom, image], k) =>
    h('button', { type: 'button', onclick: () => aller(k) }, dessin(image), nom));
  let ici = place ? 1 : 0;
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const aller = (k: number, doux = true) => rail.scrollTo({ left: k * rail.clientWidth, behavior: doux && !calme.matches ? 'smooth' : 'instant' });
  const peindre = () => onglets.forEach((b, k) => (k === ici ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
  rail.addEventListener('scroll', () => {
    const k = rail.clientWidth ? Math.round(rail.scrollLeft / rail.clientWidth) : ici;
    if (k !== ici) { ici = k; peindre(); }
  }, { passive: true });
  let largeur = 0;
  new ResizeObserver(() => { // au premier affichage, et si la largeur change
    if (rail.clientWidth !== largeur) { largeur = rail.clientWidth; aller(ici, false); }
  }).observe(rail);
  peindre();
  return h('div', { class: 'accueil' }, rail, h('nav', { class: 'onglets', 'aria-label': 'Sections' }, onglets));
}
