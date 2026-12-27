// De petites aides pour fabriquer les écrans. Les textes saisis passent toujours par ici comme du texte, jamais comme du code.
type Enfant = Node | string | number | false | null | undefined | Enfant[];

/** Espaces insécables avant : ; ! ? et dans les guillemets. */
export const typo = (t: string) => t.replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

function ajouter(e: Element, enfants: Enfant[]) {
  for (const x of enfants) {
    if (Array.isArray(x)) ajouter(e, x);
    else if (x instanceof Node) e.append(x);
    else if (x !== false && x !== null && x !== undefined) e.append(typo(String(x)));
  }
}

export function h<N extends keyof HTMLElementTagNameMap>(nom: N, attributs: Record<string, unknown> = {}, ...enfants: Enfant[]): HTMLElementTagNameMap[N] {
  const e = document.createElement(nom);
  for (const [cle, v] of Object.entries(attributs)) {
    if (v === undefined || v === null || v === false) continue;
    if (cle.startsWith('on')) e.addEventListener(cle.slice(2), v as EventListener);
    else e.setAttribute(cle, v === true ? '' : typo(String(v)));
  }
  ajouter(e, enfants);
  return e;
}

/** Un champ de texte qui grandit avec ce que j'écris. */
export function zoneTexte(attributs: Record<string, unknown>, valeur: string | undefined, change: (t: string | undefined) => void) {
  const t = h('textarea', { maxlength: 4000, ...attributs });
  t.value = valeur ?? '';
  const grandir = () => { t.style.height = 'auto'; if (t.value) t.style.height = `${t.scrollHeight + 3}px`; };
  t.addEventListener('input', () => { grandir(); change(t.value.trim() || undefined); });
  if (valeur) requestAnimationFrame(grandir);
  return t;
}

/** Une petite fenêtre par-dessus l'écran. contenu reçoit de quoi la fermer. sortir : le nom du bouton qui la ferme sans rien faire. */
export function fenetre(titre: string, contenu: (fermer: () => void) => Enfant[], sortir = 'Fermer') {
  const d = h('dialog', { class: 'fenetre', 'aria-labelledby': 'fenetre-titre' });
  const fermer = () => { d.close(); d.remove(); };
  d.append(h('h2', { id: 'fenetre-titre' }, titre));
  ajouter(d, contenu(fermer));
  ajouter(d, [h('button', { class: 'lien', type: 'button', onclick: fermer }, sortir)]);
  d.addEventListener('cancel', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/** Attend la fin d'une série de changements avant d'agir. */
export function differer(agir: () => void, ms = 250) {
  let minuterie: ReturnType<typeof setTimeout> | undefined;
  return () => { clearTimeout(minuterie); minuterie = setTimeout(agir, ms); };
}

/** Seulement pour nos dessins fixes, jamais pour un texte saisi. */
export function dessin(svg: string): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = svg;
  return t.content.firstElementChild as SVGSVGElement;
}

const barres = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => [m, m.content] as const);
/** La barre d'état du téléphone suit le haut de l'écran : elle s'assombrit quand la nuit est tombée. */
export function teinter(nuit: boolean) {
  document.body.classList.toggle('nuit-tombee', nuit);
  for (const [m, jour] of barres) m.content = nuit ? '#17223a' : jour;
}

export const nombre = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
export const litres = (cl: number) => (cl < 100 ? `${cl}\u00a0cl` : `${String(cl / 100).replace('.', ',')}\u00a0L`);
export const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const enLettres = (o: Intl.DateTimeFormatOptions) => { const f = new Intl.DateTimeFormat('fr-FR', o); return (d: Date) => f.format(d); };
export const jourSemaine = enLettres({ weekday: 'long' });
const jourMois = enLettres({ day: 'numeric', month: 'long' }), jourMoisAn = enLettres({ day: 'numeric', month: 'long', year: 'numeric' });
/** « 1er janvier », « 24 janvier ». L'année s'ajoute quand la date est ancienne. */
export const dateLongue = (d: Date) => (Date.now() - d.getTime() > 300 * 864e5 ? jourMoisAn : jourMois)(d).replace(/^1 /, '1er ');
/** « Dimanche 24 janvier ». */
export const jourComplet = (d: Date) => `${majuscule(jourSemaine(d))} ${dateLongue(d)}`;
/** « 24 janvier à 22 h 05 ». */
export const dateHeure = (d: Date) => `${dateLongue(d)} à ${d.getHours()}\u00a0h\u00a0${String(d.getMinutes()).padStart(2, '0')}`;
export const pluriel = (n: number, mot: string) => `${nombre(n)} ${mot}${n > 1 ? 's' : ''}`;
const jourMoisCourt = enLettres({ day: 'numeric', month: 'short' });
/** « 4 janv. ». */
export const dateCourte = (d: Date) => jourMoisCourt(d).replace(/^1 /, '1er ');
const moisAn = enLettres({ month: 'long', year: 'numeric' });
/** « Janvier 2027 ». */
export const moisEnLettres = (d: Date) => majuscule(moisAn(d));

export const icone = {
  lune: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z" fill="currentColor"/></svg>',
  reglages: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.700"/><circle cx="8" cy="17" r="2.700"/></svg>',
  fermer: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>',
  partager: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 6.500 12 3l4 3.500M8 10H6v11h12V10h-2"/></svg>',
  ajouter: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.500" y="3.500" width="17" height="17" rx="4.500"/><path d="M12 8v8M8 12h8"/></svg>',
  visage: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2M8.500 9v1.200M15.500 9v1.200M12 9v4h-1M8.800 15.800c1.900 1.600 4.500 1.600 6.400 0"/></svg>',
  aujourdhui: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 19h19M6.5 19a5.5 5.5 0 0 1 11 0M12 5v4M4.2 9.7l2.6 2.3M19.8 9.7 17.2 12"/></svg>',
  calendrier: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="16" rx="4"/><path d="M8 2.5v4M16 2.5v4M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01"/></svg>',
  habitudes: '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20v-7M10 20V8M16 20v-9M22 20H2M21 4l-5 3-6-3-6 5"/></svg>',
  fichier: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.500 2.500 0 0 0 7.500 21h9a2.500 2.500 0 0 0 2.500-2.500V8.500zM13.500 3v5.500H19M9.500 13.500h5M9.500 17h3"/></svg>',
  dossier: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.500A2.500 2.500 0 0 1 5.500 5h3.700l2.300 2.500h7A2.500 2.500 0 0 1 21 10v7a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17z"/></svg>',
  nuage: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.500a4.300 4.300 0 0 1-.5-8.570 5.700 5.700 0 0 1 11-.93A4.800 4.800 0 0 1 17 18.500z"/></svg>',
  avant: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
  apres: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>',
};
