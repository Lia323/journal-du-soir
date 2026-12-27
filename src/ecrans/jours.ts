// « Mes jours » : un calendrier qui s'allume, et mes dernières fiches. Un jour vide n'est ni compté ni montré du doigt.
import { NIVEAUX, vignette } from '../dessins.ts';
import { dessin, h, icone, jourComplet, moisEnLettres } from '../dom.ts';
import { compte, decalerMois, joursNotes, moisDe, semaines, versDate, type Fiche } from '../journal.ts';
import { journal } from '../session.ts';

/** L'endroit où j'étais, pour y revenir après avoir ouvert une fiche. */
export type Place = { mois: string; haut: number };

const enBref = (f: Fiche) =>
  [f.humeur, f.bien].filter(Boolean).join(' · ') || f.reponse || (f.sommeil && `Sommeil ${f.sommeil}`) || (f.energie && `Énergie ${NIVEAUX[f.energie]}`) || 'Ma fiche';

/** jour : le jour en cours. ouvrir : appelé quand je touche un jour, rempli ou non. */
export function ecranJours(jour: string, place: Place | undefined, ouvrir: (jour: string, place: Place) => void) {
  let mois = place?.mois ?? moisDe(jour);
  const total = h('p', {}), titreMois = h('h2', { 'aria-live': 'polite' }), grille = h('div', { class: 'calendrier' });
  const recentes = h('section', { class: 'recentes' });
  const page = h('section', { class: 'page', 'aria-label': 'Mes jours' });
  const toucher = (d: string) => ouvrir(d, { mois, haut: page.scrollTop });

  const changerMois = (n: number, nom: string, dessinFleche: string) =>
    h('button', { type: 'button', 'aria-label': nom, onclick: () => { mois = decalerMois(mois, n); rendre(); } }, dessin(dessinFleche));
  const avant = changerMois(-1, 'Mois précédent', icone.avant), apres = changerMois(1, 'Mois suivant', icone.apres);

  const caseJour = (d: string) => {
    if (moisDe(d) !== mois) return h('i', {});
    const numero = String(Number(d.slice(8))), f = journal().fiches[d];
    if (d > jour) return h('span', { class: 'a-venir' }, numero);
    const faite = compte(f), nom = d === jour ? `Aujourd'hui, ${jourComplet(versDate(d)).toLowerCase()}` : jourComplet(versDate(d));
    return h('button', { type: 'button', class: [faite && 'faite', d === jour && 'en-cours'].filter(Boolean).join(' ') || undefined, 'aria-label': `${nom}, ${faite ? 'ouvrir' : 'remplir'} ma fiche`, onclick: () => toucher(d) },
      faite && vignette(f.energie, 60, 62, 20), h('b', {}, numero));
  };

  function rendre() {
    const j = journal(), notes = joursNotes(j), n = notes.length;
    total.textContent = n ? `${n} fiche${n > 1 ? 's' : ''} depuis le début` : 'Mes fiches arriveront ici, une par une.';
    titreMois.textContent = moisEnLettres(versDate(`${mois}-01`));
    // On peut toujours remonter d'un mois, et plus loin s'il y a des fiches.
    const plusAncien = [decalerMois(moisDe(jour), -1), moisDe(notes[0] ?? jour)].sort()[0];
    avant.disabled = mois <= plusAncien;
    apres.disabled = mois >= moisDe(jour);
    grille.replaceChildren(
      h('div', { class: 'noms-jours', 'aria-hidden': 'true' }, [...'LMMJVSD'].map((x) => h('span', {}, x))),
      ...semaines(mois).flatMap((sept) => {
        const pleine = sept.every((d) => compte(j.fiches[d]));
        return [h('div', { class: pleine ? 'sept pleine' : 'sept' }, sept.map(caseJour)), ...(pleine ? [h('p', { class: 'mention' }, 'Semaine complète')] : [])];
      }));
    recentes.hidden = !n;
    recentes.replaceChildren(h('h2', {}, 'Mes dernières fiches'), h('ul', {}, notes.slice(-6).reverse().map((d) => h('li', {},
      h('button', { type: 'button', onclick: () => toucher(d) }, vignette(j.fiches[d].energie, 52, 52, 16),
        h('span', {}, h('b', {}, jourComplet(versDate(d))), h('span', {}, enBref(j.fiches[d]))), dessin(icone.apres))))));
  }
  rendre();
  page.append(h('header', { class: 'titre' }, h('h1', {}, 'Mes jours'), total),
    h('div', { class: 'mois' }, avant, titreMois, apres), grille,
    h('p', { class: 'explication' }, 'Le soleil dit mon énergie. Je touche un jour pour ouvrir sa fiche. Un jour vide n\'est pas un retard : je le remplis quand je veux, ou pas.'), recentes);
  if (place?.haut) requestAnimationFrame(() => { page.scrollTop = place.haut; });

  /** Se remet à jour un instant après le dernier changement de la fiche d'à côté. */
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  const rafraichir = () => { clearTimeout(minuterie); minuterie = setTimeout(() => { if (page.isConnected) rendre(); }, 250); };
  return { page, rafraichir };
}
