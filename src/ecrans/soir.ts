// La fin de la journée : le soleil se couche, le sentier s'éclaire jusqu'à la maison, un verset arrive, puis un moment pour prier.
// Aucun mot de la fiche ne s'y trouve : c'est peut-être d'ici qu'on quitte l'appli.
import { degager, nuitTombee } from '../dessins.ts';
import { h, teinter } from '../dom.ts';
import { pourLeDessin } from '../journal.ts';
import { journal, noter } from '../session.ts';
import { versetDuSoir } from '../versets.ts';

/** La première fois, on regarde la nuit tomber. Ensuite, pour relire, tout est déjà là. */
export function ecranSoir(jour: string, fermer: () => void): HTMLElement {
  const f = journal().fiches[jour], v = versetDuSoir(journal(), jour), premiere = !f.verset;
  if (premiere) noter(jour, { verset: v.ref });
  const lignes = v.texte.split('\n');
  /** Les textes arrivent l'un après l'autre. */
  let rang = 0;
  const aSonTour = <E extends HTMLElement>(e: E, pause = 1) => { e.classList.add('tour'); e.style.setProperty('--k', String(rang)); rang += pause; return e; };

  const amen = h('button', { class: 'gros peche', type: 'button', onclick: fermer }, 'Amen');
  const page = h('main', { class: premiere ? 'page soir anime' : 'page soir' }, h('div', { class: 'scene' },
    h('div', { class: 'ciel' }, nuitTombee(pourLeDessin(journal().reglages, jour, f), true),
      h('div', { class: 'parole' },
        aSonTour(h('h1', {}, 'C\'est fini pour aujourd\'hui'), 1.6),
        h('blockquote', { class: v.texte.length > 170 ? 'long' : undefined }, lignes.map((l) => aSonTour(h('p', {}, l)))),
        aSonTour(h('p', { class: 'reference' }, v.ref), 1.6))),
    aSonTour(h('section', { class: 'priere' },
      h('h2', {}, 'Je prends un moment pour prier'),
      h('p', {}, 'Je dis merci à Dieu pour aujourd\'hui.'), h('p', {}, 'Je lui remets cette journée.'), h('p', {}, 'Je lui confie celle de demain.'), amen))));

  // Un toucher n'importe où, et tout est là. Il n'appuie sur rien d'autre.
  const assombrir = () => { if (page.isConnected) teinter(true); };
  const finir = () => { page.classList.remove('anime'); assombrir(); };
  page.addEventListener('click', (e) => { if (page.classList.contains('anime')) { e.stopPropagation(); finir(); } }, true);
  page.querySelector('.priere')!.addEventListener('animationend', finir);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) page.classList.remove('anime');
  setTimeout(assombrir, page.classList.contains('anime') ? 3000 : 0); // au milieu du crépuscule
  return degager(page);
}
