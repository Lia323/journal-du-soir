// Les paysages de l'appli. Le soleil dit l'énergie, les points du sentier les pas, le lac l'eau.
import { dessin, h, icone, litres, nombre } from './dom.ts';
import type { Energie } from './journal.ts';

export const NIVEAUX = ['', 'basse', 'moyenne', 'haute'];

let n = 0;
const ciel = (l: number, ht: number) => {
  const id = `ciel${n++}`; // un nom par dessin : plusieurs paysages peuvent être à l'écran
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="ciel-haut" offset="0"/><stop class="ciel-bas" offset=".78"/></linearGradient></defs><rect width="${l}" height="${ht}" fill="url(#${id})"/>`;
};
const soleil = (x: number, y: number, r: number) =>
  `<g class="soleil"><circle cx="${x}" cy="${y}" r="${r * 2}" opacity=".16"/><circle cx="${x}" cy="${y}" r="${r * 1.45}" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}"/></g>`;
const arbre = (x: number, y: number, k: number) =>
  `<g transform="translate(${x} ${y}) scale(${k})"><path class="tronc" d="M-2 0h4v-16h-4z"/><path class="feuilles" d="M0-46c13 0 17 12 14 21S5-11 0-11s-11-5-14-14S-13-46 0-46Z"/><path class="feuilles-ombre" d="M0-46c13 0 17 12 14 21S5-11 0-11C8-20 8-36 0-46Z"/></g>`;
const PORTE = 'M31 76V58a7 7 0 0 1 14 0v18z';
const chezMoi = (contenu: string) => `<g transform="translate(306 254) scale(.74)">${contenu}</g>`;
const MAISON = chezMoi(`<path class="cheminee" d="M52 14h8v18h-8z"/><path class="mur" d="M14 34h48v42H14z"/><path class="mur-ombre" d="M44 34h18v42H44z"/><path class="toit" d="M6 38 38 10l32 28z"/><path class="toit" d="${PORTE}"/><path class="coeur" d="M38 47c-9-6-5-12 0-8 5-4 9 2 0 8z"/>`);
const COLLINES = `<path class="colline-a" d="M0 282C52 248 98 252 142 268S238 298 292 262 352 238 390 252V430H0Z"/>${arbre(58, 276, .62)}${arbre(84, 270, .46)}
<path class="colline-b" d="M0 314C60 290 120 296 176 314S300 330 340 302 372 290 390 290V430H0Z"/>${arbre(180, 322, .8)}${MAISON}
<path class="colline-c" d="M0 352C70 320 140 332 204 350S330 370 390 340V430H0Z"/>`;

/** 17 points répartis régulièrement le long d'une courbe. */
const SENTIER = (() => {
  const p = [[30, 404], [92, 352], [150, 396], [212, 366], [268, 340], [296, 352], [330, 312]];
  const L: number[][] = [];
  for (let s = 0; s + 3 < p.length; s += 3) for (let k = 0; k <= 60; k++) {
    const t = k / 60, u = 1 - t;
    L.push([0, 1].map((a) => u * u * u * p[s][a] + 3 * u * u * t * p[s + 1][a] + 3 * u * t * t * p[s + 2][a] + t * t * t * p[s + 3][a]));
  }
  const D = [0];
  for (let k = 1; k < L.length; k++) D.push(D[k - 1] + Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]));
  return Array.from({ length: 17 }, (_, i) => L[Math.max(0, D.findIndex((v) => v >= D[D.length - 1] * i / 16 - 1e-6))]);
})();

/** Une vignette : le soleil bas, au milieu ou haut. Sans énergie notée, il n'y a pas de soleil. */
export function vignette(e: Energie | undefined, l = 110, ht = 78, sol = 18) {
  const s = ht - sol;
  return dessin(`<svg data-e="${e ?? 0}" viewBox="0 0 ${l} ${ht}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${ciel(l, ht)}${e ? soleil(l / 2, [0, s - 3, s * .62, s * .34][e], Math.min(l, ht) * .135) : ''}<path class="colline-c" d="M0 ${s}C${l * .27} ${s - 8} ${l * .6} ${s - 5} ${l} ${s}V${ht}H0Z"/></svg>`);
}

export type Jour = { energie?: Energie; eau: number; palierEau: number; pas: number; palierPas: number };

/** L'horizon des écrans d'ouverture : la même maison, le soleil couchant. */
export const horizon = () => dessin(`<svg data-e="1" viewBox="0 176 390 196" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g transform="translate(0 -40)">${ciel(390, 430)}</g>${soleil(204, 262, 34)}${COLLINES}</svg>`);

/** Sur un écran étroit, le dessin perd cette largeur de chaque côté. */
export const rogne = () => Math.max(0, (390 - innerWidth) / 2);

const sentier = (faits: number) =>
  SENTIER.map(([a, b], k) => `<circle class="point${k < faits ? '' : ' vide'}" cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${(5.2 - k * .17).toFixed(1)}"/>`).join('');
/** Le lac grandit avec ce que j'ai bu, jusqu'au palier du jour. */
const lac = (o: Jour, ecrit = false) => {
  const re = Math.min(1, o.eau / o.palierEau);
  return o.eau ? `<g transform="translate(302 398)"><ellipse class="lac" rx="${(30 + 48 * re).toFixed()}" ry="${(12 + 9 * re).toFixed()}"/><path class="reflet" d="M${-(14 + 26 * re)} ${-(5 + 4 * re)}h${20 + 18 * re}"/>${ecrit ? `<text class="sur-lac" text-anchor="middle" y="7" font-size="17">${litres(o.eau)}</text>` : ''}</g>` : '';
};
/** Où se tient le soleil sur l'affiche, selon l'énergie. */
const SOLEIL_X = [292, 292, 292, 286], SOLEIL_Y = [172, 256, 172, 96];

/** affiche : la version du soir, avec les chiffres écrits dans le dessin. */
export function paysage(o: Jour, affiche = false) {
  const e = o.energie ?? 0;
  // À droite de la date et des mots, même les plus longs (vérifié dans tests/parcours.mjs).
  const x = (affiche ? SOLEIL_X : [0, 240, 304, 302])[e];
  const y = (affiche ? SOLEIL_Y : [0, 271, 228, 188])[e];
  const faits = Math.round(Math.min(1, o.pas / o.palierPas) * 17);
  const role = affiche
    ? `role="img" aria-label="Paysage du jour : énergie ${NIVEAUX[e] || 'non notée'}, ${litres(o.eau)} d'eau, ${o.pas ? `${nombre(o.pas)} pas` : 'pas non notés'}"`
    : 'aria-hidden="true"';
  return dessin(`<svg data-e="${e}" viewBox="0 0 390 430" preserveAspectRatio="xMidYMax slice" ${role}>${ciel(390, 430)}
${e ? soleil(x, y, affiche ? 30 : 26) : ''}
${COLLINES}
${sentier(faits)}
${lac(o, affiche)}
${affiche && o.pas ? `<text x="${20 + rogne()}" y="${faits < 3 ? 366 : 362}" font-size="17">${nombre(o.pas)} pas</text>` : ''}
${affiche && e ? `<text x="${Math.min(x, 318 - rogne())}" y="${e === 1 ? y - 68 : y + 66}" text-anchor="middle" font-size="16">Énergie ${NIVEAUX[e]}</text>` : ''}</svg>`);
}

/* ---- la nuit tombée, pour la fin de la journée ---- */
/** 44 étoiles réparties sans hasard, en quatre groupes qui s'allument l'un après l'autre. */
const etoiles = () => {
  const une = (k: number) => `<circle cx="${((.5 + .75488 * k) % 1 * 100).toFixed(1)}%" cy="${((.3 + .56984 * k) % 1 * 74).toFixed(1)}%" r="${(.7 + k * .37 % 1 * .8).toFixed(2)}"/>`;
  return dessin(`<svg class="calque etoiles" aria-hidden="true">${[0, 1, 2, 3].map((g) => `<g>${Array.from({ length: 11 }, (_, k) => une(k * 4 + g)).join('')}</g>`).join('')}</svg>`);
};
/** Une étoile collée à un mot ressemblerait à un point ou à un accent : elle s'efface. À relancer si la taille change. */
export function degager(cadre: HTMLElement) {
  new ResizeObserver(() => {
    const mots = [...cadre.querySelectorAll('h1, p')].flatMap((e) => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()]; });
    for (const e of cadre.querySelectorAll('.etoiles circle')) {
      const { left: x, top: y } = e.getBoundingClientRect();
      e.toggleAttribute('hidden', mots.some((b) => x > b.left - 18 && x < b.right + 16 && y > b.top - 16 && y < b.bottom + 12));
    }
  }).observe(cadre);
  return cadre;
}
/** Les collines, le sentier et le lac seuls. La terre continue en dessous, aussi loin qu'il faut. */
const terre = (o: Jour, classe: string, faits: number, enPlus = '') =>
  dessin(`<svg class="terre ${classe}" viewBox="0 234 390 196" aria-hidden="true">${COLLINES}<path class="colline-c" d="M0 428H390V1600H0Z"/>${sentier(faits)}${lac(o)}${enPlus}</svg>`);

/**
 * Le paysage du jour une fois la nuit tombée : la lune, les étoiles, le sentier éclairé jusqu'à la maison allumée.
 * Des calques à poser dans un cadre. depuisLeJour : avec ceux du jour dessous, pour voir le soleil se coucher.
 */
export function nuitTombee(o: Jour, depuisLeJour = false): Element[] {
  const e = o.energie ?? 0, halo = `halo${n++}`;
  const lumiere = `<radialGradient id="${halo}"><stop offset="0" stop-color="#ffd9a0" stop-opacity=".8"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
    <g class="lumiere">${chezMoi(`<circle cx="38" cy="64" r="62" fill="url(#${halo})"/><path d="${PORTE}"/>`)}</g>`;
  const nuit = terre(o, 'nocturne', 17, lumiere); // tous les points s'allument : quelle qu'ait été la journée, on rentre
  nuit.querySelectorAll<SVGElement>('.point').forEach((p, k) => p.style.setProperty('--k', String(k)));
  const ciel = [h('div', { class: 'calque ciel-nuit' }), etoiles()], lune = dessin(icone.lune.replace('<svg', '<svg class="lune"'));
  if (!depuisLeJour) return [...ciel, h('div', { class: 'horizon' }, lune, nuit)];
  const faits = Math.round(Math.min(1, o.pas / o.palierPas) * 17);
  const astre = dessin(`<svg class="astre" viewBox="-60 -60 120 120" aria-hidden="true">${soleil(0, 0, 30)}</svg>`);
  astre.style.setProperty('--x', String(SOLEIL_X[e]));
  astre.style.setProperty('--y', String(SOLEIL_Y[e]));
  return [h('div', { class: 'calque ciel-jour', 'data-e': e }), h('div', { class: 'calque couchant' }), ...ciel, h('div', { class: 'horizon' }, lune, e ? astre : '', terre(o, '', faits), nuit)];
}

/* ---- habitudes ---- */
/** Un verre dont le niveau monte jusqu'au palier du jour. */
export function verre() {
  const id = `verre${n++}`, bord = 'M14 12h76l-9 106a10 10 0 0 1-10 9H33a10 10 0 0 1-10-9Z', vague = (y: number) => `M-10 ${y}c14-9 26-9 40 0s26 9 40 0 26-9 50 0V150H-10Z`;
  const svg = dessin(`<svg class="verre" viewBox="0 0 104 138" aria-hidden="true"><clipPath id="${id}"><path d="${bord}"/></clipPath>
    <g clip-path="url(#${id})"><rect class="fond" width="104" height="138"/><g class="niveau"><path class="lac" d="${vague(6)}"/><path class="fond-eau" d="${vague(12)}"/></g><path class="reflet-verre" d="M76 12h14l-9 106-8 9h-8Z"/></g><path class="bord" d="${bord}"/></svg>`);
  const niveau = svg.querySelector<SVGElement>('.niveau')!;
  return { svg, remplir: (part: number) => { niveau.style.transform = `translateY(${(118 - 104 * Math.min(1, part)).toFixed(1)}px)`; } };
}
export const traces = () => {
  const pied = (x: number, y: number, a: number, attributs = '') => `<g transform="translate(${x} ${y}) rotate(${a})"${attributs}><ellipse cy="-14" rx="15" ry="21"/><ellipse cy="20" rx="10.5" ry="12"/></g>`;
  return dessin(`<svg class="traces" viewBox="0 0 104 138" aria-hidden="true">${pied(34, 92, -12)}${pied(72, 48, 12, ' opacity=".62"')}</svg>`);
};
