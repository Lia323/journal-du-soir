// L'écriture du soir : les questions, et le passage d'une étape à l'autre.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changerEtape, decaler, ecart, etapeProposee, journalNeuf, migrer, reprendre, textesEcrits } from '../src/journal.ts';
import { ETAPES, QUESTIONS, questionsDuSoir, retrouver, type Etape } from '../src/questions.ts';
import type { Theme } from '../src/textes.ts';

const TOUS: Theme[] = ['envies', 'corps', 'foi', 'emotions'], ETAPE: Etape[] = [1, 2, 3];
const JOUR = '2027-01-24';
/** Un journal avec n textes, un par soir jusqu'à la veille. */
function avec(n: number) {
  const j = journalNeuf(JOUR);
  j.reglages.themes = TOUS;
  for (let k = 1; k <= n; k++) j.fiches[decaler(JOUR, -k)] = { reponse: 'un exemple', question: 'Une question', maj: k };
  return j;
}

test('questions : 3, 2, 1 et 1 soirs sur 7, dans l\'ordre choisi, à chaque étape', () => {
  for (const e of ETAPE) {
    const n: Record<string, number> = {};
    for (let d = 20000; d < 20007; d++) { const t = questionsDuSoir(TOUS, d, new Map(), e)[0].theme; n[t] = (n[t] ?? 0) + 1; }
    assert.deepEqual(n, { envies: 3, corps: 2, foi: 1, emotions: 1 });
    for (let d = 0; d < 7; d++) assert.equal(questionsDuSoir(['foi'], d, new Map(), e)[0].theme, 'foi');
    assert.deepEqual(questionsDuSoir([], 3, new Map(), e), []);
  }
});

test('une question déjà répondue ne revient pas avant les autres du thème', () => {
  const textes = QUESTIONS[1].corps.map((q) => q.texte);
  const s = questionsDuSoir(['corps'], 0, new Map([[textes[0], 1], [textes[1], 1]])).map((q) => q.texte);
  assert.equal(s[0], textes[2]);
  assert.deepEqual(new Set(s), new Set(textes));
  assert.deepEqual(s.slice(-2), textes.slice(0, 2));
});

test('en répondant tous les soirs, tout un thème passe avant qu\'une question revienne', () => {
  for (const e of ETAPE) {
    const faites = new Map<string, number>(), n = QUESTIONS[e].foi.length;
    const posees = Array.from({ length: 2 * n }, (_, k) => { const q = questionsDuSoir(['foi'], 500 + k, faites, e)[0].texte; faites.set(q, (faites.get(q) ?? 0) + 1); return q; });
    assert.equal(new Set(posees.slice(0, n)).size, n);
    assert.equal(new Set(posees.slice(n)).size, n);
  }
});

test('même sans répondre, la question change chaque soir', () => {
  for (const themes of [TOUS, ['foi'], ['foi', 'corps'], ['emotions', 'foi', 'corps']] as Theme[][]) for (const e of ETAPE)
    for (const depart of [0, 300, 1003]) {
      const semaine = Array.from({ length: 7 }, (_, k) => questionsDuSoir(themes, depart + k, new Map(), e)[0].texte);
      assert.equal(new Set(semaine).size, 7, `${themes.join()} étape ${e} jour ${depart}`);
    }
  // Et au fil des semaines, elles finissent toutes par passer.
  const vues = new Set(Array.from({ length: 7 * 20 }, (_, k) => questionsDuSoir(TOUS, k, new Map(), 3)[0].texte));
  assert.equal(vues.size, Object.values(QUESTIONS[3]).flat().length);
});

test('un soir donné, toutes les questions de l\'étape sont proposées une seule fois', () => {
  for (const e of ETAPE) {
    const s = questionsDuSoir(TOUS, 4, new Map(), e);
    assert.equal(new Set(s.map((q) => q.texte)).size, s.length);
    assert.equal(s.length, Object.values(QUESTIONS[e]).flat().length);
    assert.ok(s.every((q) => q.etape === e));
  }
});

test('chaque question est unique, se retrouve par son texte, et a la forme de son étape', () => {
  const toutes = ETAPE.flatMap((e) => Object.values(QUESTIONS[e]).flat());
  assert.equal(new Set(toutes.map((q) => q.texte)).size, toutes.length);
  const forme: Record<Etape, [RegExp, RegExp?]> = { 1: [/(…| :)$/], 2: [/^(Je |J').*\.$/, /[.…]$/], 3: [/^[^.]* \?$/, /…$/] };
  for (const q of toutes) {
    assert.deepEqual(retrouver(q.texte), q);
    assert.match(q.texte, forme[q.etape][0]);
    if (q.etape === 1) assert.equal(q.piste, undefined);
    else assert.match(q.piste!, forme[q.etape][1]!);
    assert.ok(q.texte.length <= 75 && (q.piste?.length ?? 0) <= 75, `trop long : ${q.texte}`);
    assert.doesNotMatch(q.texte + (q.piste ?? ''), /[’"]|\.\.\.|  | $/, q.texte);
  }
  assert.equal(retrouver('Une question d\'une autre version'), undefined);
  assert.equal(retrouver(undefined), undefined);
  assert.deepEqual(ETAPE.map((e) => ETAPES[e].nom), ['Une phrase à compléter', 'Quelques lignes', 'Une question ouverte']);
});

test('l\'étape suivante se propose après dix textes, sans compter celui du jour', () => {
  assert.equal(etapeProposee(avec(0), JOUR), null);
  assert.equal(etapeProposee(avec(9), JOUR), null);
  const j = avec(9);
  j.fiches[JOUR] = { reponse: 'le dixième', maj: 99 };
  assert.equal(textesEcrits(j), 10);
  assert.equal(etapeProposee(j, JOUR), null); // pas pendant que j'écris
  assert.equal(etapeProposee(j, decaler(JOUR, 1)), 2); // le lendemain, avant d'écrire
  assert.equal(etapeProposee(avec(10), JOUR), 2);
  // Une fiche sans texte ne fait pas avancer, un vieux texte compte autant qu'un récent.
  const k = avec(9);
  k.fiches['2027-01-01'] = { humeur: 'calme', maj: 1 };
  assert.equal(etapeProposee(k, JOUR), null);
  k.fiches['2025-06-01'] = { reponse: 'ancien', maj: 1 };
  assert.equal(etapeProposee(k, JOUR), 2);
});

test('« J\'essaie » laisse dix textes, « Pas encore » en laisse cinq', () => {
  const j = avec(10);
  Object.assign(j.reglages, changerEtape(j, 1)); // pas encore
  assert.deepEqual(j.reglages.ecriture, { etape: 1, prochain: 15 });
  assert.equal(etapeProposee(j, JOUR), null);
  for (let k = 1; k <= 5; k++) j.fiches[decaler('2026-06-01', k)] = { reponse: 'encore un', maj: 1 };
  assert.equal(etapeProposee(j, JOUR), 2);
  Object.assign(j.reglages, changerEtape(j, 2)); // j'essaie
  assert.deepEqual(j.reglages.ecriture, { etape: 2, prochain: 25 });
  assert.equal(etapeProposee(j, JOUR), null);
  for (let k = 1; k <= 10; k++) j.fiches[decaler('2026-07-01', k)] = { reponse: 'encore un', maj: 1 };
  assert.equal(etapeProposee(j, JOUR), 3);
  Object.assign(j.reglages, changerEtape(j, 3));
  for (let k = 1; k <= 28; k++) j.fiches[decaler('2026-08-01', k)] = { reponse: 'encore un', maj: 1 };
  assert.equal(etapeProposee(j, JOUR), null); // il n'y a rien après
  Object.assign(j.reglages, changerEtape(j, 1)); // on peut toujours revenir en arrière
  assert.equal(etapeProposee(j, JOUR), null);
});

test('un journal d\'avant l\'écriture guidée commence à la première étape', () => {
  const j = avec(12), { ecriture, ...reglages } = j.reglages;
  const k = migrer({ v: 1, fiches: j.fiches, reglages });
  assert.deepEqual(k.reglages.ecriture, { etape: 1, prochain: 10 });
  assert.equal(etapeProposee(k, JOUR), 2);
  assert.ok(ecriture);
  // Reprendre une sauvegarde garde l'étape de ce téléphone.
  const ici = avec(0);
  ici.reglages.ecriture = { etape: 3, prochain: 40 };
  assert.deepEqual(reprendre(ici, k, Object.keys(k.fiches)).reglages.ecriture, { etape: 3, prochain: 40 });
  assert.equal(ecart('2026-01-05', '2026-01-12'), 7);
});
