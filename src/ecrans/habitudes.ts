// « Habitudes » : mon eau et mes pas, un palier à la fois. Un jour sans rien de noté n'est ni un zéro, ni un reproche.
import { traces, verre } from '../dessins.ts';
import { dateCourte, dateLongue, differer, fenetre, h, jourComplet, jourSemaine, litres, nombre } from '../dom.ts';
import { changerPalier, decaler, dernieresSemaines, jourReel, moyenne, palier, PALIERS, palierPrevu, palierPropose, septJours, versDate, type Habitude } from '../journal.ts';
import { estOuverte, journal, noter, regler } from '../session.ts';

const DIRE: Record<Habitude, (n: number) => string> = { eau: litres, pas: nombre };
/** Une moyenne se lit mieux arrondie : à 5 cl près, à 10 pas près. */
const arrondi = (quoi: Habitude, n: number) => { const a = quoi === 'eau' ? 5 : 10; return Math.round(n / a) * a; };

type Barre = { v: number; palier: number; court: string; long: string };

/** Des barres : j'en touche une pour lire son nombre. Les pointillés disent le palier de chaque jour. */
function graphique(quoi: Habitude) {
  const cadre = h('div', { class: 'graphe', role: 'group' });
  let colonnes: { b: HTMLButtonElement; barre: HTMLElement; valeur: HTMLElement; cible: HTMLElement; nom: HTMLElement }[] = [];
  let choisie: number | undefined;
  const montrer = (k: number) => colonnes.forEach((c, i) => c.b.setAttribute('aria-pressed', String(i === k)));
  /** neuf : ce ne sont plus les mêmes jours, on repart de zéro. */
  const peindre = (barres: Barre[], titre: string, neuf = false) => {
    if (neuf || !colonnes.length) {
      choisie = undefined;
      colonnes = barres.map((_, k) => {
        const valeur = h('em', {}), barre = h('i', {}, valeur), cible = h('span', { class: 'cible' }), nom = h('span', { class: 'nom' });
        return { b: h('button', { type: 'button', onclick: () => { choisie = k; montrer(k); } }, h('span', { class: 'piste' }, barre, cible), nom), barre, valeur, cible, nom };
      });
      cadre.replaceChildren(...colonnes.map((c) => c.b));
    }
    cadre.setAttribute('aria-label', titre);
    const haut = Math.max(...barres.flatMap((x) => [x.v, x.palier])) * 1.22;
    barres.forEach((x, k) => {
      const { b, barre, valeur, cible, nom } = colonnes[k];
      barre.style.height = `${(x.v / haut * 100).toFixed(1)}%`;
      cible.style.bottom = `${(x.palier / haut * 100).toFixed(1)}%`;
      valeur.textContent = DIRE[quoi](x.v);
      nom.textContent = x.court;
      b.disabled = !x.v;
      b.setAttribute('aria-label', `${x.long}\u00a0: ${x.v ? DIRE[quoi](x.v) : 'rien de noté'}`);
    });
    montrer(choisie !== undefined && barres[choisie].v ? choisie : barres.findLastIndex((x) => x.v));
  };
  return { cadre, peindre };
}

/** jour : le jour en cours. change : prévient les autres sections quand l'eau change ici. */
export function ecranHabitudes(jour: string, change: () => void) {
  let parSemaine = false;
  const pasEncore = new Set<Habitude>(); // la réponse que je viens de donner, le temps de la lire
  const r = () => journal().reglages, valeur = (quoi: Habitude, d: string) => journal().fiches[d]?.[quoi] ?? 0;
  const nomJour = (d: string) => jourSemaine(versDate(d));
  // Entre minuit et 4 h, « aujourd'hui » serait trompeur : on dit le nom du jour.
  const maintenant = jourReel() === jour ? 'aujourd\'hui' : nomJour(jour), demain = nomJour(decaler(jour, 1));

  const barres = (quoi: Habitude): Barre[] => !parSemaine
    ? septJours(jour).map((d) => ({ v: valeur(quoi, d), palier: palier(r()[quoi], d), court: d === jour && maintenant === 'aujourd\'hui' ? 'auj.' : `${nomJour(d).slice(0, 3)}.`, long: jourComplet(versDate(d)) }))
    : dernieresSemaines(jour).map((s) => ({
      // Tant que la journée n'est pas finie, l'eau d'aujourd'hui ferait baisser la moyenne pour rien.
      v: arrondi(quoi, moyenne(s.map((d) => (quoi === 'eau' && d === jour && !journal().fiches[d]?.rangee && valeur(quoi, d) < palier(r()[quoi], d) ? 0 : valeur(quoi, d))))),
      palier: palier(r()[quoi], s.at(-1)!), court: dateCourte(versDate(s[0])), long: `Moyenne de la semaine du ${dateLongue(versDate(s[0]))}`,
    }));

  /** Le même bloc pour l'eau et les pas : un résumé, un graphique, les paliers, et une proposition quand c'est le moment. */
  function bloc(quoi: Habitude, titre: string, resume: HTMLElement, regle: string, note?: string) {
    const g = graphique(quoi), legende = h('p', { class: 'legende' }), marches = h('div', { class: 'marches', role: 'img' }), carte = h('div', { class: 'proposition', 'aria-live': 'polite' });
    const passerA = (v: number) => { pasEncore.delete(quoi); regler({ [quoi]: changerPalier(r()[quoi], jour, v) }); peindre(); };
    const choisir = () => fenetre(quoi === 'eau' ? 'Mon palier d\'eau' : 'Mon palier de pas', (fermer) => {
      const vise = palierPrevu(r()[quoi], jour) ?? palier(r()[quoi], jour);
      return [h('p', {}, `Un nouveau palier commence toujours le lendemain, donc ${demain}.`),
        h('div', { class: 'mots' }, PALIERS[quoi].map((v) => h('button', { type: 'button', 'aria-pressed': String(v === vise), onclick: () => { passerA(v); fermer(); } }, DIRE[quoi](v))))];
    });
    const bouton = (nom: string, onclick: () => void, classe = 'petit') => h('button', { class: classe, type: 'button', onclick }, nom);

    const proposition = (ici: number): HTMLElement[] => {
      const dire = DIRE[quoi], unite = quoi === 'pas' ? ' pas' : '', prevu = palierPrevu(r()[quoi], jour), p = palierPropose(journal(), quoi, jour);
      if (prevu) return [
        h('p', {}, h('b', {}, prevu > ici ? `C'est parti pour ${dire(prevu)}${unite}, dès ${demain}.` : `Je redescends à ${dire(prevu)}${unite}, dès ${demain}.`), prevu > ici ? ' Je peux redescendre quand je veux.' : ' Je remonterai quand ce sera le moment.'),
        h('div', { class: 'ligne' }, bouton(`Rester à ${dire(ici)}`, () => passerA(ici)))];
      if (pasEncore.has(quoi)) return [h('p', {}, h('b', {}, `Je reste à ${dire(ici)}${unite}.`), ' La question reviendra plus tard, sans insister.')];
      if (!p) return [];
      const constat = h('b', {}, quoi === 'eau' ? `J'ai tenu ${dire(ici)} ${p.tenus} jours sur 7.` : `Ma moyenne de la semaine atteint ${dire(ici)} pas.`);
      if (!p.suivant) return [h('p', {}, constat, ' C\'était mon dernier palier : je n\'ai plus qu\'à continuer comme ça.')];
      return [
        h('p', {}, constat, quoi === 'eau' ? ` J'essaie ${dire(p.suivant)} ?` : ` Si elle s'est passée sans gêne, j'essaie ${dire(p.suivant)} ?`),
        h('div', { class: 'ligne' }, bouton('J\'essaie', () => passerA(p.suivant!)),
          bouton('Pas encore', () => { pasEncore.add(quoi); regler({ attente: { ...r().attente, [quoi]: decaler(jour, 7) } }); peindre(); }, 'petit doux'))];
    };

    const peindre = (neuf = false) => {
      const ici = palier(r()[quoi], jour), liste = PALIERS[quoi];
      g.peindre(barres(quoi), `${titre}, ${parSemaine ? 'moyenne des 4 dernières semaines' : 'les 7 derniers jours'}`, neuf);
      legende.textContent = `Mon palier : ${DIRE[quoi](ici)}${quoi === 'pas' ? ' pas' : ''}`.replace(' :', '\u00a0:');
      marches.setAttribute('aria-label', `Mes paliers\u00a0: ${liste.map(DIRE[quoi]).join(', ')}. En ce moment, ${DIRE[quoi](ici)}.`);
      marches.replaceChildren(...liste.map((v, k) => {
        const barre = h('i', {});
        barre.style.height = `${14 + k * (liste.length > 5 ? 9 : 13)}px`;
        return h('span', { class: v < ici ? 'passee' : v === ici ? 'ici' : undefined }, barre, DIRE[quoi](v));
      }));
      const contenu = proposition(ici);
      carte.hidden = !contenu.length;
      carte.replaceChildren(...contenu);
    };
    const bande = h('section', { class: `bande habitude ${quoi === 'eau' ? 'lac-doux' : 'creme'}`, 'data-habitude': quoi }, h('h2', {}, titre), resume, g.cadre, legende, note && h('p', { class: 'aide' }, note),
      h('h3', {}, quoi === 'eau' ? 'Petit à petit, vers 2 L' : 'Mes paliers'), marches, carte, h('p', { class: 'aide' }, regle), h('button', { class: 'lien', type: 'button', onclick: choisir }, 'Changer de palier'));
    return { bande, peindre };
  }

  /* ---- l'eau : le verre du jour ---- */
  const leVerre = verre(), bu = h('strong', {}), sur = h('p', {});
  const verser = (cl: number) => { noter(jour, { eau: Math.max(0, Math.min(500, valeur('eau', jour) + cl)) }); rendre(); change(); };
  const eau = bloc('eau', 'Mon eau', h('div', { class: 'jauge' }, leVerre.svg, h('div', {}, bu, sur, h('div', { class: 'verser' },
    h('button', { class: 'moins', type: 'button', 'aria-label': 'Enlever 25 cl', onclick: () => verser(-25) }, '−'), h('button', { type: 'button', onclick: () => verser(25) }, '+ 25 cl')))),
  'Quand je tiens mon palier 5 jours sur 7, l\'appli me propose le suivant.');

  /* ---- les pas : la moyenne de la semaine ---- */
  const enMoyenne = h('strong', {}), precision = h('p', {});
  const pas = bloc('pas', 'Mes pas', h('div', { class: 'jauge' }, traces(), h('div', {}, enMoyenne, precision)),
    'Je monte quand une semaine entière passe sans gêne. En cas de gêne le lendemain, je redescends d\'un palier.',
    'C\'est la moyenne qui compte. Un petit jour n\'est pas un échec.');

  function rendre(neuf = false) {
    const cl = valeur('eau', jour), but = palier(r().eau, jour);
    leVerre.remplir(cl / but);
    bu.textContent = litres(cl);
    sur.textContent = `sur ${litres(but)} ${maintenant}${cl >= but ? ', c\'est fait' : ''}`;
    const m = arrondi('pas', moyenne(septJours(jour).map((d) => valeur('pas', d))));
    enMoyenne.hidden = !m;
    enMoyenne.textContent = nombre(m);
    precision.textContent = m ? 'pas par jour en moyenne, sur les 7 derniers jours' : 'Je note mes pas dans ma fiche du jour, et leur moyenne s\'affichera ici.';
    eau.peindre(neuf);
    pas.peindre(neuf);
  }

  const periodes = ['7 jours', '4 semaines'].map((nom, k) => h('button', { type: 'button', 'aria-pressed': String(!k), onclick: () => {
    if (parSemaine === !!k) return;
    parSemaine = !!k;
    periodes.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
    rendre(true);
  } }, nom));
  const page = h('section', { class: 'page', 'aria-label': 'Habitudes' },
    h('header', { class: 'titre' }, h('h1', {}, 'Mes habitudes'), h('p', {}, 'Un palier à la fois, sans date limite.'), h('div', { class: 'segments' }, periodes)), eau.bande, pas.bande);
  rendre();
  return { page, rafraichir: differer(() => { if (page.isConnected && estOuverte()) rendre(); }) };
}
