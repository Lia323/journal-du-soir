// La fiche d'un jour à remplir : de haut en bas, tout s'enregistre au fur et à mesure.
import { NIVEAUX, paysage, vignette } from '../dessins.ts';
import { dateLongue, dessin, h, icone, jourComplet, jourSemaine, litres, majuscule, nombre, typo } from '../dom.ts';
import { compte, decaler, ecart, jourCourant, jourCycle, jourReel, motsProposes, palier, seanceProbable, versDate, type Energie, type Fiche, type Seance } from '../journal.ts';
import { enregistrer, journal, modifie } from '../session.ts';
import { HUMEURS, motsDeZone, QUESTION_LIBRE, questionsDuSoir, SOMMEILS, THEMES } from '../textes.ts';
import { choixDate, enleverDebut, noterDebut } from './reglages.ts';

const SEANCES: [Seance, string][] = [[1, 'Jour de séance'], [2, 'Lendemain'], [0, 'Passer']];

/** Le premier jour du cycle se note à la date du téléphone, même après minuit. */
function dialogueCycle(change: () => void) {
  const d = h('dialog', { class: 'fenetre', 'aria-labelledby': 'cycle-titre' });
  const jour = jourReel(), veille = decaler(jour, -1);
  const fermer = () => { d.close(); d.remove(); };
  const noter = (le: string) => { noterDebut(le); change(); fermer(); };
  const { debuts } = journal().reglages, n = jourCycle(debuts, jour), dernier = debuts.at(-1);
  const court = (x: string) => `${jourSemaine(versDate(x))} ${versDate(x).getDate()}`;
  let autre: string | null = null;
  const garder = h('button', { class: 'gros', type: 'button', hidden: true, onclick: () => { if (autre) noter(autre); } });
  d.append(
    h('h2', { id: 'cycle-titre' }, 'Mon cycle'),
    h('p', {}, n && dernier ? `Aujourd'hui, ${jourComplet(versDate(jour)).toLowerCase()}, c'est J${n}. Le premier jour, le ${dateLongue(versDate(dernier))}, compte pour J1.`
      : 'Je note le premier jour de mes règles, une fois par mois. Il compte pour J1, et l\'appli compte le reste.'),
    h('button', { class: 'gros', type: 'button', onclick: () => noter(jour) }, `Premier jour aujourd'hui, ${court(jour)}`),
    h('button', { class: 'gros', type: 'button', onclick: () => noter(veille) }, `C'était hier, ${court(veille)}`),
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

/** Entre minuit et 4 h, on est encore sur la fiche de la veille : autant le dire. */
export const apresMinuit = (jour: string) => jour === jourCourant() && jourReel() !== jour && h('p', { class: 'minuit' }, dessin(icone.lune),
  h('span', {}, `Il est passé minuit : c'est encore ma fiche de ${jourSemaine(versDate(jour))}. Celle de ${jourSemaine(versDate(jourReel()))} commence à 4 h.`));

type Options = {
  /** Le bouton du coin : mes réglages, ou fermer. */
  coin: () => HTMLElement;
  /** Un jour déjà passé : quelques mots changent, et le cycle ne se note pas d'ici. */
  passe?: boolean;
  /** « Voir mon récap » a été touché, et il y a quelque chose à voir. */
  fini: () => void;
  /** Prévient à chaque changement. */
  change?: () => void;
};

/** Remplit la page avec la fiche d'un jour. Rien n'est créé tant que je n'ai rien écrit. */
export function remplirFiche(page: HTMLElement, jour: string, o: Options): void {
  const j = journal(), { zones, themes, cycle, debuts } = j.reglages, d = versDate(jour);
  let f: Fiche = j.fiches[jour] ?? { maj: 0 };
  const dit = h('p', { class: 'message', role: 'status' });

  /** Garde un changement. La séance cochée d'avance est notée en même temps que le reste. */
  const change = (p: Partial<Fiche>) => {
    f = { ...f, ...p, maj: Date.now() };
    if (f.seance === undefined && zones.length) f.seance = seanceProbable(journal(), jour);
    journal().fiches[jour] = f;
    modifie();
    dit.textContent = '';
    o.change?.();
  };

  /* ---- en-tête ---- */
  const n = cycle ? jourCycle(debuts, jour) : null;
  const contenuPuce = () => h('span', {}, dessin(icone.lune), n ? `J${n}` : 'Cycle');
  const puce = !cycle || (o.passe && !n) ? null
    : o.passe ? h('span', { class: 'puce' }, contenuPuce())
      : h('button', { class: 'puce', type: 'button', 'aria-label': n ? `Mon cycle, jour ${n}` : 'Mon cycle', onclick: () => dialogueCycle(() => remplirFiche(page, jour, o)) }, contenuPuce());
  const fond = () => paysage({ energie: f.energie, eau: f.eau ?? 0, palierEau: palier(j.reglages.eau, jour), pas: f.pas ?? 0, palierPas: palier(j.reglages.pas, jour) });
  let vue = fond();
  const peindre = () => { const v = fond(); vue.replaceWith(v); vue = v; };
  const tete = h('header', { class: 'tete' }, vue,
    h('div', { class: 'tete-texte' }, h('div', {}, majuscule(jourSemaine(d)), puce), h('h1', {}, dateLongue(d))), o.coin());

  /* ---- énergie ---- */
  const energies = ([1, 2, 3] as Energie[]).map((e) => h('button', { type: 'button', onclick: () => { change({ energie: f.energie === e ? undefined : e }); peindreEnergie(); peindre(); } }, vignette(e), majuscule(NIVEAUX[e])));
  const peindreEnergie = () => energies.forEach((b, i) => b.setAttribute('aria-pressed', String(f.energie === i + 1)));
  peindreEnergie();

  /* ---- séance et zones ---- */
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

  /* ---- eau et pas ---- */
  const but = palier(j.reglages.eau, jour);
  const eau = h('b', {}), pas = h('input', { id: 'pas', inputmode: 'numeric', maxlength: 7, autocomplete: 'off', placeholder: nombre(palier(j.reglages.pas, jour)), 'aria-label': 'Mes pas du jour', enterkeyhint: 'done' });
  const peindreEau = () => { eau.textContent = litres(f.eau ?? 0); };
  const verser = (cl: number) => { change({ eau: Math.max(0, Math.min(500, (f.eau ?? 0) + cl)) }); peindreEau(); peindre(); };
  peindreEau();
  pas.value = f.pas ? nombre(f.pas) : '';
  pas.addEventListener('input', () => { const n = Math.min(99_999, Number(pas.value.replace(/\D/g, ''))); change({ pas: n || undefined }); peindre(); });
  pas.addEventListener('blur', () => { pas.value = f.pas ? nombre(f.pas) : ''; });
  pas.addEventListener('keydown', (e) => { if (e.key === 'Enter') pas.blur(); });

  /* ---- écriture ---- */
  const faites = new Map<string, number>();
  for (const [autre, x] of Object.entries(j.fiches)) if (autre !== jour && x.reponse && x.question) faites.set(x.question, (faites.get(x.question) ?? 0) + 1);
  const liste = questionsDuSoir(themes, ecart('2026-01-05', jour), faites);
  let rang = Math.max(0, liste.findIndex((q) => q.texte === f.question));
  const enCours = () => (f.reponse && f.question ? { theme: f.theme, texte: f.question } : liste[rang] ?? { theme: undefined, texte: QUESTION_LIBRE });
  const question = h('p', { class: 'question', id: 'question' }), theme = h('span', { class: 'etiquette' });
  const peindreQuestion = () => { const q = enCours(); question.textContent = typo(q.texte); theme.textContent = q.theme ? THEMES[q.theme] : ''; theme.hidden = !q.theme; };
  const reponse = zoneTexte({ id: 'reponse', rows: 3, placeholder: 'Quelques mots suffisent', 'aria-labelledby': 'question' }, f.reponse, (t) => { const q = enCours(); change({ reponse: t, question: q.texte, theme: q.theme }); });
  const suivante = () => {
    rang = (rang + 1) % liste.length;
    if (f.reponse) change({ question: liste[rang].texte, theme: liste[rang].theme });
    peindreQuestion();
  };
  peindreQuestion();

  const finir = () => {
    if (!compte(f)) { dit.textContent = 'Un seul mot suffit, ou juste mon énergie.'; return; }
    change({ rangee: true });
    void enregistrer(); // sans attendre : c'est souvent là qu'on referme l'appli
    o.fini();
  };

  page.replaceChildren(...[tete, apresMinuit(jour),
    h('section', { class: 'bande peche' }, h('h2', {}, 'Mon énergie'), h('p', { class: 'aide' }, 'Je touche, le soleil se place.'), h('div', { class: 'energies' }, energies)),
    h('section', { class: 'bande creme deux' },
      champMot({ id: 'humeur', titre: 'Mon humeur,', precision: 'en un mot', valeur: f.humeur, mots: motsProposes(j, (x) => x.humeur, HUMEURS), change: (humeur) => change({ humeur }) }),
      champMot({ id: 'sommeil', titre: 'Mon sommeil,', precision: o.passe ? 'la nuit d\'avant' : 'la nuit dernière', valeur: f.sommeil, mots: motsProposes(j, (x) => x.sommeil, SOMMEILS), change: (sommeil) => change({ sommeil }) })),
    zones.length > 0 && h('section', { class: 'bande bleu' }, h('h2', {}, 'Mon corps'), h('p', { class: 'aide' }, 'Déjà coché selon ma semaine, je change si besoin.'), h('div', { class: 'segments' }, segments), champs),
    h('section', { class: 'bande lac-doux' }, h('label', { class: 'champ grand' }, 'Ce qui m\'a fait du bien',
      zoneTexte({ id: 'bien', rows: 2, placeholder: 'Un café au calme, un message, un repos respecté…' }, f.bien, (bien) => change({ bien })))),
    h('section', { class: 'bande bleu-fort' }, h('h2', {}, 'Mon eau et mes pas'), h('div', { class: 'habitudes' },
      h('div', {}, h('p', {}, eau, h('br'), `sur ${litres(but)}${o.passe ? '' : ' aujourd\'hui'}`), h('div', { class: 'verser' },
        h('button', { class: 'moins', type: 'button', 'aria-label': 'Enlever 25 cl', onclick: () => verser(-25) }, '−'), h('button', { type: 'button', onclick: () => verser(25) }, '+ 25 cl'))),
      h('div', {}, h('p', {}, h('b', {}, 'Mes pas'), h('br'), 'Le nombre est dans l\'app Santé'), pas))),
    h('section', { class: 'bande nuit fin' }, h('h2', {}, 'Si j\'ai envie d\'écrire'), h('p', { class: 'aide' }, liste.length ? 'Facultatif. Une phrase à compléter, c\'est déjà bien.' : 'Facultatif. Quelques mots, c\'est déjà bien.'),
      question, reponse,
      h('div', { class: 'ligne entre' }, theme, liste.length > 1 && h('button', { class: 'lien', type: 'button', onclick: suivante }, 'Une autre question')),
      h('button', { class: 'gros peche', type: 'button', onclick: finir }, 'Voir mon récap'), dit,
      h('p', { class: 'aide centre' }, 'Tout s\'enregistre au fur et à mesure, dans ce téléphone.')),
  ].filter((x) => x instanceof HTMLElement));
  page.scrollTop = 0;
}
