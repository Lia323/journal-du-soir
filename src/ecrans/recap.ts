// Le récap d'un jour : l'affiche dessinée, puis ce que j'ai écrit. C'est d'ici qu'on relit et qu'on corrige.
import { degager, nuitTombee, paysage, rogne } from '../dessins.ts';
import { dateLongue, dessin, h, icone, jourComplet, majuscule } from '../dom.ts';
import { compte, jourCourant, jourCycle, joursNotes, motsDuCorps, pourLeDessin, versDate, type Fiche } from '../journal.ts';
import { journal } from '../session.ts';
import { verset } from '../versets.ts';
import { remplirFiche } from './fiche.ts';

/** Un texte long s'écrit plus petit, pour tenir sur une ligne sans passer sur le soleil ni sur son étiquette. */
const ajuste = <E extends HTMLElement>(e: E, taille: number, place: number, texte = e.textContent!) => {
  e.style.setProperty('--t', `${Math.min(taille, Math.floor(place / (texte.length * .57)))}px`);
  return e;
};
/** Ici on peut aller à la ligne entre deux mots, mais pas au milieu : c'est le plus long qui décide. */
const motDuCorps = (texte: string) => ajuste(h('b', {}, texte), 24, (Math.min(innerWidth, 460) - 48) / 2, texte.split(/[\s-]+/).sort((a, b) => b.length - a.length)[0]);

const date = (jour: string, ...suite: string[]) => h('p', { class: 'fort' }, jourComplet(versDate(jour)), ...suite);
function affiche(jour: string, f: Fiche) {
  const { reglages } = journal(), n = reglages.cycle ? jourCycle(reglages.debuts, jour) : null;
  const place = (f.energie === 3 ? 206 : 290) - rogne(); // sur un écran étroit, le soleil se rapproche du texte
  return h('div', { class: 'affiche' }, paysage(pourLeDessin(reglages, jour, f), true),
    h('div', { class: 'affiche-texte' }, date(jour, n ? ` · J${n}` : ''),
      h('p', { class: 'petit-titre' }, f.humeur ? 'Humeur' : '\u00a0'), ajuste(h('h1', {}, majuscule(f.humeur ?? 'Ma fiche')), 50, place),
      f.sommeil && h('p', { class: 'petit-titre' }, 'Sommeil ', ajuste(h('b', {}, f.sommeil), 27, Math.min(place, 200)))));
}
/** Juste la date et le paysage, sans aucun mot ni chiffre : c'est l'écran qu'on laisse en quittant l'appli. */
export function afficheMuette(jour: string, f: Fiche, nuit: boolean) {
  const o = pourLeDessin(journal().reglages, jour, f);
  return degager(h('div', { class: nuit ? 'affiche muette nuit' : 'affiche muette' }, nuit ? nuitTombee(o) : paysage(o), h('div', { class: 'affiche-texte' }, date(jour))));
}

/** Quelques mots s'écrivent en grand, un long texte se lit mieux en petit. */
const citation = (texte: string) => h('p', { class: texte.length > 140 ? 'citation longue' : 'citation' }, texte);

function recap(jour: string, f: Fiche): HTMLElement[] {
  const corps = f.seance ? motsDuCorps(journal().reglages, f) : [], lu = verset(f.verset);
  return [
    affiche(jour, f),
    f.bien && h('section', { class: 'bande creme' }, h('h2', {}, 'Ce qui m\'a fait du bien'), citation(f.bien)),
    corps.length && h('section', { class: 'bande bleu' }, h('h2', {}, f.seance === 1 ? 'Jour de séance' : 'Lendemain de séance'),
      h('div', { class: 'mots-corps' }, corps.map(([zone, mot]) => h('p', {}, zone, motDuCorps(mot))))),
    f.reponse && h('section', { class: 'bande nuit' }, h('h2', {}, f.question), citation(f.reponse)),
    lu && h('section', { class: 'bande lac-doux' }, h('h2', {}, 'Mon verset'), citation(lu.texte), h('p', { class: 'reference' }, lu.ref)),
  ].filter((x) => x instanceof HTMLElement);
}

/** « ce soir » en fin de journée, « aujourd'hui » le reste du temps. */
export const ceSoir = () => { const heure = new Date().getHours(); return heure >= 17 || heure < 4; };

/**
 * L'écran d'un jour : son récap, ou la fiche à remplir si elle est vide.
 * finir : on vient de finir la fiche du jour, le récap se termine par « C'est tout pour ce soir ».
 */
export function ecranJour(depart: string, fermer: () => void, finir?: () => void): HTMLElement {
  const page = h('main', { class: 'page' });
  let jour = depart;
  const croix = () => h('button', { class: 'rond', type: 'button', 'aria-label': 'Fermer', onclick: fermer }, dessin(icone.fermer));

  const modifier = () => {
    page.classList.remove('recap');
    remplirFiche(page, jour, { coin: croix, passe: jour < jourCourant(), fini: () => voir(jour), supprimee: fermer });
  };

  const versAutre = (autre: string | undefined, sens: 'avant' | 'apres') => {
    const texte = autre ? dateLongue(versDate(autre)) : sens === 'avant' ? 'Première fiche' : 'Dernière fiche';
    return h('button', { type: 'button', disabled: !autre, onclick: () => voir(autre!), 'aria-label': autre && `${sens === 'avant' ? 'Fiche d\'avant' : 'Fiche d\'après'}, ${texte}` },
      autre && sens === 'avant' && dessin(icone.avant), h('span', {}, texte), autre && sens === 'apres' && dessin(icone.apres));
  };

  const voir = (choisi: string) => {
    jour = choisi;
    const f = journal().fiches[jour];
    if (!compte(f)) return modifier();
    const jours = joursNotes(journal()), k = jours.indexOf(jour);
    page.classList.add('recap');
    page.replaceChildren(...recap(jour, f), croix(), h('section', { class: 'bande fin centre' },
      finir ? h('button', { class: 'gros', type: 'button', onclick: finir }, ceSoir() ? 'C\'est tout pour ce soir' : 'C\'est tout pour aujourd\'hui')
        : jours.length > 1 && h('nav', { class: 'voisines', 'aria-label': 'Autres fiches' }, versAutre(jours[k - 1], 'avant'), versAutre(jours[k + 1], 'apres')),
      h('button', { class: 'lien', type: 'button', onclick: modifier }, 'Modifier ma fiche')));
    page.scrollTop = 0;
  };
  voir(jour);
  return page;
}
