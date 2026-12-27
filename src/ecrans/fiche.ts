// La fiche du jour : on la remplit de haut en bas, tout s'enregistre au fur et à mesure.
import { NIVEAUX, paysage, vignette } from '../dessins.ts';
import { dateLongue, dessin, h, icone, jourSemaine, litres, majuscule, nombre } from '../dom.ts';
import { compte, decaler, ecart, jourCourant, jourCycle, motsProposes, nbFiches, palier, seanceProbable, versDate, type Energie, type Fiche, type Seance } from '../journal.ts';
import { journal, modifie } from '../session.ts';
import { HUMEURS, motsDeZone, QUESTION_LIBRE, questionsDuSoir, SOMMEILS, THEMES } from '../textes.ts';
import { choixDate, enleverDebut, noterDebut } from './reglages.ts';

const SEANCES: [Seance, string][] = [[1, 'Jour de séance'], [2, 'Lendemain'], [0, 'Passer']];

/** Un mot long s'écrit plus petit, pour ne passer ni sur le soleil ni sur son étiquette. */
const ajuste = <E extends HTMLElement>(e: E, taille: number, place: number) => {
  e.style.setProperty('--t', `${Math.min(taille, Math.floor(place / (e.textContent!.length * .57)))}px`);
  return e;
};

function affiche(jour: string, f: Fiche) {
  const j = journal(), n = jourCycle(j.reglages.debuts, jour), d = versDate(jour);
  // Sur un écran étroit, le dessin est rogné des deux côtés : le soleil se rapproche du texte.
  const place = (f.energie === 3 ? 206 : 290) - Math.max(0, (390 - innerWidth) / 2);
  return h('div', { class: 'affiche' },
    paysage({ energie: f.energie, eau: f.eau ?? 0, palierEau: palier(j.reglages.eau, jour), pas: f.pas ?? 0, palierPas: palier(j.reglages.pas, jour) }, true),
    h('div', { class: 'affiche-texte' },
      h('p', { class: 'fort' }, majuscule(jourSemaine(d)), ' ', dateLongue(d), j.reglages.cycle && n ? ` · J${n}` : ''),
      h('p', { class: 'petit-titre' }, f.humeur ? 'Humeur' : '\u00a0'), ajuste(h('h1', {}, majuscule(f.humeur ?? 'Ma fiche')), 50, place),
      f.sommeil && h('p', { class: 'petit-titre' }, 'Sommeil ', ajuste(h('b', {}, f.sommeil), 27, Math.min(place, 200)))));
}

function dialogueCycle(change: () => void) {
  const d = h('dialog', { class: 'fenetre', 'aria-labelledby': 'cycle-titre' });
  const jour = jourCourant();
  const fermer = () => { d.close(); d.remove(); };
  const noter = (le: string) => { noterDebut(le); change(); fermer(); };
  const { debuts } = journal().reglages, n = jourCycle(debuts, jour), dernier = debuts.at(-1);
  let autre: string | null = null;
  const garder = h('button', { class: 'gros', type: 'button', hidden: true, onclick: () => { if (autre) noter(autre); } });
  d.append(
    h('h2', { id: 'cycle-titre' }, 'Mon cycle'),
    h('p', {}, n ? `Aujourd'hui, c'est J${n}. ` : '', 'Je note le premier jour une fois par mois, l\'appli compte le reste.'),
    h('button', { class: 'gros', type: 'button', onclick: () => noter(jour) }, 'Premier jour aujourd\'hui'),
    h('button', { class: 'gros', type: 'button', onclick: () => noter(decaler(jour, -1)) }, 'C\'était hier'),
    choixDate('cycle-date', 'Un autre jour', undefined, (le) => {
      autre = le;
      garder.hidden = !le;
      if (le) garder.textContent = `Noter le ${dateLongue(versDate(le))}`;
    }), garder);
  if (dernier) d.append(h('button', { class: 'lien', type: 'button', onclick: () => { enleverDebut(dernier); change(); fermer(); } }, `Enlever le ${dateLongue(versDate(dernier))}`));
  d.append(h('button', { class: 'lien', type: 'button', onclick: fermer }, 'Fermer'));
  d.addEventListener('cancel', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** Un mot : on l'écrit, ou on touche une proposition. */
function champMot(o: { id: string; titre: string; precision?: string; valeur: string | undefined; mots: string[]; change: (mot: string | undefined) => void }) {
  const champ = h('input', { id: o.id, maxlength: 24, autocomplete: 'off', placeholder: 'Un mot', autocapitalize: 'none', enterkeyhint: 'done' });
  champ.value = o.valeur ?? '';
  const propre = () => champ.value.trim();
  const boutons = o.mots.map((m) => h('button', { type: 'button', onclick: () => { champ.value = propre().toLowerCase() === m ? '' : m; saisi(); } }, m));
  const peindre = () => boutons.forEach((b, i) => b.setAttribute('aria-pressed', String(propre().toLowerCase() === o.mots[i])));
  const saisi = () => { peindre(); o.change(propre() || undefined); };
  champ.addEventListener('input', saisi);
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') champ.blur(); });
  peindre();
  return h('div', {}, h('label', { class: 'champ titre-champ' }, h('span', {}, o.titre, o.precision && h('small', {}, ` ${o.precision}`)), champ), h('div', { class: 'mots' }, boutons));
}

const zoneTexte = (attributs: Record<string, unknown>, valeur: string | undefined, change: (t: string | undefined) => void) => {
  const t = h('textarea', { ...attributs, maxlength: 4000 });
  t.value = valeur ?? '';
  const grandir = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 3}px`; };
  t.addEventListener('input', () => { grandir(); change(t.value.trim() || undefined); });
  if (valeur) requestAnimationFrame(grandir);
  return t;
};

export function ecranFiche(jour: string, versReglages: () => void): HTMLElement {
  const page = h('main', { class: 'page' });
  const d = versDate(jour);
  let f: Fiche = journal().fiches[jour] ?? { maj: 0 };
  let modifier = false;
  const dit = h('p', { class: 'message', role: 'status' });

  /** Garde un changement. La séance cochée d'avance est notée en même temps que le reste. */
  const change = (p: Partial<Fiche>) => {
    f = { ...f, ...p, maj: Date.now() };
    if (f.seance === undefined && journal().reglages.zones.length) f.seance = seanceProbable(journal(), jour);
    journal().fiches[jour] = f;
    modifie();
    dit.textContent = '';
  };

  /* ---- en-tête ---- */
  const entete = () => {
    const { reglages } = journal(), n = jourCycle(reglages.debuts, jour);
    const tete = h('header', { class: 'tete' });
    const fond = () => paysage({ energie: f.energie, eau: f.eau ?? 0, palierEau: palier(reglages.eau, jour), pas: f.pas ?? 0, palierPas: palier(reglages.pas, jour) });
    let vue = fond();
    tete.append(vue,
      h('div', { class: 'tete-texte' },
        h('div', {}, majuscule(jourSemaine(d)), reglages.cycle && h('button', { class: 'puce', type: 'button', 'aria-label': n ? `Mon cycle, jour ${n}` : 'Mon cycle', onclick: () => dialogueCycle(rendre) }, h('span', {}, dessin(icone.lune), n ? `J${n}` : 'Cycle'))),
        h('h1', {}, dateLongue(d))),
      h('button', { class: 'rond', type: 'button', 'aria-label': 'Mes réglages', onclick: versReglages }, dessin(icone.reglages)));
    return { tete, peindre: () => { const v = fond(); vue.replaceWith(v); vue = v; } };
  };

  /* ---- la fiche à remplir ---- */
  const remplir = () => {
    const j = journal(), { zones, themes } = j.reglages;
    const { tete, peindre } = entete();

    const energies = ([1, 2, 3] as Energie[]).map((e) => h('button', { type: 'button', onclick: () => { change({ energie: f.energie === e ? undefined : e }); peindreEnergie(); peindre(); } }, vignette(e), majuscule(NIVEAUX[e])));
    const peindreEnergie = () => energies.forEach((b, i) => b.setAttribute('aria-pressed', String(f.energie === i + 1)));
    peindreEnergie();

    /* séance et zones */
    const champs = h('div', { class: 'deux' }, zones.map((z) => champMot({
      id: `zone-${z.id}`, titre: z.nom, valeur: f.zones?.[z.id], mots: motsProposes(j, (x) => x.zones?.[z.id], motsDeZone(z), 4),
      change: (mot) => { const suite = { ...f.zones }; if (mot) suite[z.id] = mot; else delete suite[z.id]; change({ zones: suite }); },
    })));
    const segments = SEANCES.map(([s, nom]) => h('button', { type: 'button', onclick: () => { change({ seance: s }); peindreSeance(); } }, nom));
    const peindreSeance = () => {
      const s = f.seance ?? seanceProbable(journal(), jour);
      segments.forEach((b, i) => b.setAttribute('aria-pressed', String(SEANCES[i][0] === s)));
      champs.hidden = s === 0;
    };
    peindreSeance();

    /* eau et pas */
    const but = palier(j.reglages.eau, jour);
    const eau = h('b', {}), pas = h('input', { id: 'pas', inputmode: 'numeric', maxlength: 7, autocomplete: 'off', placeholder: nombre(palier(j.reglages.pas, jour)), 'aria-label': 'Mes pas du jour', enterkeyhint: 'done' });
    const peindreEau = () => { eau.textContent = litres(f.eau ?? 0); };
    const verser = (cl: number) => { change({ eau: Math.max(0, Math.min(500, (f.eau ?? 0) + cl)) }); peindreEau(); peindre(); };
    peindreEau();
    pas.value = f.pas ? nombre(f.pas) : '';
    pas.addEventListener('input', () => { const n = Math.min(99_999, Number(pas.value.replace(/\D/g, ''))); change({ pas: n || undefined }); peindre(); });
    pas.addEventListener('blur', () => { pas.value = f.pas ? nombre(f.pas) : ''; });
    pas.addEventListener('keydown', (e) => { if (e.key === 'Enter') pas.blur(); });

    /* écriture */
    const faites = new Map<string, number>();
    for (const [autre, x] of Object.entries(j.fiches)) if (autre !== jour && x.reponse && x.question) faites.set(x.question, (faites.get(x.question) ?? 0) + 1);
    const liste = questionsDuSoir(themes, ecart('2026-01-05', jour), faites);
    let rang = Math.max(0, liste.findIndex((q) => q.texte === f.question));
    const enCours = () => (f.reponse && f.question ? { theme: f.theme, texte: f.question } : liste[rang] ?? { theme: undefined, texte: QUESTION_LIBRE });
    const question = h('p', { class: 'question', id: 'question' }), theme = h('span', { class: 'etiquette' });
    const peindreQuestion = () => { const q = enCours(); question.textContent = q.texte; theme.textContent = q.theme ? THEMES[q.theme] : ''; theme.hidden = !q.theme; };
    const reponse = zoneTexte({ id: 'reponse', rows: 3, placeholder: 'Quelques mots suffisent', 'aria-labelledby': 'question' }, f.reponse, (t) => { const q = enCours(); change({ reponse: t, question: q.texte, theme: q.theme }); });
    const suivante = () => {
      rang = (rang + 1) % liste.length;
      if (f.reponse) change({ question: liste[rang].texte, theme: liste[rang].theme });
      peindreQuestion();
    };
    peindreQuestion();

    const ranger = () => {
      if (!compte(f)) { dit.textContent = 'Un seul mot suffit, ou juste mon énergie.'; return; }
      change({ rangee: true });
      modifier = false;
      rendre();
    };

    page.replaceChildren(tete,
      h('section', { class: 'bande peche' }, h('h2', {}, 'Mon énergie'), h('p', { class: 'aide' }, 'Je touche, le soleil se place.'), h('div', { class: 'energies' }, energies)),
      h('section', { class: 'bande creme deux' },
        champMot({ id: 'humeur', titre: 'Mon humeur,', precision: 'en un mot', valeur: f.humeur, mots: motsProposes(j, (x) => x.humeur, HUMEURS), change: (humeur) => change({ humeur }) }),
        champMot({ id: 'sommeil', titre: 'Mon sommeil,', precision: 'la nuit dernière', valeur: f.sommeil, mots: motsProposes(j, (x) => x.sommeil, SOMMEILS), change: (sommeil) => change({ sommeil }) })),
      ...(zones.length ? [h('section', { class: 'bande bleu' }, h('h2', {}, 'Mon corps'), h('p', { class: 'aide' }, 'Déjà coché selon ma semaine, je change si besoin.'), h('div', { class: 'segments' }, segments), champs)] : []),
      h('section', { class: 'bande lac-doux' }, h('label', { class: 'champ grand' }, 'Ce qui m\'a fait du bien',
        zoneTexte({ id: 'bien', rows: 2, placeholder: 'Un café au calme, un message, un repos respecté…' }, f.bien, (bien) => change({ bien })))),
      h('section', { class: 'bande bleu-fort' }, h('h2', {}, 'Mon eau et mes pas'), h('div', { class: 'habitudes' },
        h('div', {}, h('p', {}, eau, h('br'), `sur ${litres(but)} aujourd'hui`), h('div', { class: 'verser' },
          h('button', { class: 'moins', type: 'button', 'aria-label': 'Enlever 25 cl', onclick: () => verser(-25) }, '−'), h('button', { type: 'button', onclick: () => verser(25) }, '+ 25 cl'))),
        h('div', {}, h('p', {}, h('b', {}, 'Mes pas'), h('br'), 'Le nombre est dans l\'app Santé'), pas))),
      h('section', { class: 'bande nuit fin' }, h('h2', {}, 'Si j\'ai envie d\'écrire'), h('p', { class: 'aide' }, liste.length ? 'Facultatif. Une phrase à compléter, c\'est déjà bien.' : 'Facultatif. Quelques mots, c\'est déjà bien.'),
        question, reponse,
        h('div', { class: 'ligne entre' }, theme, liste.length > 1 && h('button', { class: 'lien', type: 'button', onclick: suivante }, 'Une autre question')),
        h('button', { class: 'gros peche', type: 'button', onclick: ranger }, 'C\'est tout pour ce soir'), dit,
        h('p', { class: 'aide centre' }, 'Tout s\'enregistre au fur et à mesure, dans ce téléphone.')));
  };

  /* ---- la fiche rangée ---- */
  const montrerAffiche = () => {
    const n = nbFiches(journal());
    page.replaceChildren(affiche(jour, f),
      h('button', { class: 'rond', type: 'button', 'aria-label': 'Mes réglages', onclick: versReglages }, dessin(icone.reglages)),
      h('section', { class: 'bande peche centre fin' }, h('h2', {}, `Ma ${n === 1 ? '1re' : `${n}e`} fiche est rangée`), h('p', {}, 'C\'est tout pour ce soir. Bonne nuit.'),
        h('button', { class: 'gros', type: 'button', onclick: () => { modifier = true; rendre(); } }, 'Modifier ma fiche')));
  };

  const rendre = () => {
    f = journal().fiches[jour] ?? { maj: 0 };
    if (f.rangee && !modifier && compte(f)) montrerAffiche(); else remplir();
    page.scrollTop = 0;
  };
  rendre();
  return page;
}
