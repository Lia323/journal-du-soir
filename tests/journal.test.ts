import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as j from '../src/journal.ts';
import { QUESTIONS, ZONES, motsDeZone, questionsDuSoir, type Theme } from '../src/textes.ts';

const vide = () => j.journalNeuf('2027-01-01');

test('la fiche de la veille reste ouverte jusqu\'à 4 h', () => {
  assert.equal(j.jourCourant(new Date(2027, 0, 24, 22, 0)), '2027-01-24');
  assert.equal(j.jourCourant(new Date(2027, 0, 25, 0, 30)), '2027-01-24');
  assert.equal(j.jourCourant(new Date(2027, 0, 25, 3, 59)), '2027-01-24');
  assert.equal(j.jourCourant(new Date(2027, 0, 25, 4, 0)), '2027-01-25');
  assert.equal(j.jourCourant(new Date(2027, 0, 1, 1, 0)), '2026-12-31');
});

test('entre minuit et 4 h, la date du téléphone a un jour d\'avance sur la fiche', () => {
  const nuit = new Date(2027, 2, 12, 1, 30), soir = new Date(2027, 2, 12, 22, 0);
  assert.deepEqual([j.jourCourant(nuit), j.jourReel(nuit)], ['2027-03-11', '2027-03-12']);
  assert.deepEqual([j.jourCourant(soir), j.jourReel(soir)], ['2027-03-12', '2027-03-12']);
  // Le premier jour compte : du 4 au 12, cela fait 9 jours.
  assert.equal(j.jourCycle(['2027-03-04'], '2027-03-04'), 1);
  assert.equal(j.jourCycle(['2027-03-04'], j.jourCourant(nuit)), 8);
  assert.equal(j.jourCycle(['2027-03-04'], j.jourReel(nuit)), 9);
});

test('les semaines d\'un mois vont du lundi au dimanche', () => {
  const s = j.semaines('2027-01'); // commence un vendredi
  assert.equal(s.length, 5);
  assert.deepEqual([s[0][0], s[0][4], s[0][6], s[4][6]], ['2026-12-28', '2027-01-01', '2027-01-03', '2027-01-31']);
  assert.equal(j.semaines('2027-02').length, 4); // du lundi 1er au dimanche 28
  assert.equal(j.semaines('2027-08').length, 6); // le 1er est un dimanche
  for (const m of ['2026-12', '2027-03', '2027-10', '2028-02']) {
    const jours = j.semaines(m).flat();
    assert.ok(j.semaines(m).every((x) => x.length === 7 && j.versDate(x[0]).getDay() === 1));
    assert.equal(new Set(jours).size, jours.length); // aucun jour en double, même au changement d'heure
    assert.equal(jours.filter((d) => j.moisDe(d) === m).length, new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate());
  }
  assert.deepEqual([j.decalerMois('2027-01', -1), j.decalerMois('2026-12', 1), j.decalerMois('2027-03', -14)], ['2026-12', '2027-01', '2026-01']);
});

test('décaler et compter les jours, même au changement d\'heure', () => {
  assert.equal(j.decaler('2027-02-28', 1), '2027-03-01');
  assert.equal(j.decaler('2027-03-28', -1), '2027-03-27');
  assert.equal(j.ecart('2027-03-27', '2027-03-29'), 2);
  assert.equal(j.ecart('2026-12-31', '2027-01-01'), 1);
});

test('le jour du cycle se calcule tout seul', () => {
  const d = ['2027-01-13', '2026-12-16'];
  assert.equal(j.jourCycle(d, '2027-01-13'), 1);
  assert.equal(j.jourCycle(d, '2027-01-24'), 12);
  assert.equal(j.jourCycle(d, '2027-01-12'), 28);
  assert.equal(j.jourCycle(d, '2026-12-01'), null);
  assert.equal(j.jourCycle([], '2027-01-24'), null);
  assert.equal(j.jourCycle(['2026-06-01'], '2027-01-24'), null);
});

test('séance cochée d\'avance, et lendemain selon ce qui a vraiment été noté', () => {
  const x = vide();
  x.reglages.seances = [2, 5]; // mardi et vendredi
  assert.equal(j.seanceProbable(x, '2027-01-05'), 1); // mardi
  assert.equal(j.seanceProbable(x, '2027-01-06'), 2);
  assert.equal(j.seanceProbable(x, '2027-01-07'), 0);
  x.fiches['2027-01-05'] = { seance: 0, maj: 1 }; // séance sautée
  assert.equal(j.seanceProbable(x, '2027-01-06'), 0);
  x.fiches['2027-01-06'] = { seance: 1, maj: 1 }; // faite le lendemain
  assert.equal(j.seanceProbable(x, '2027-01-07'), 2);
});

test('un seul mot suffit, mais l\'eau et les pas seuls ne font pas une fiche', () => {
  assert.equal(j.compte(undefined), false);
  assert.equal(j.compte({ maj: 1, eau: 50, pas: 4000, seance: 1 }), false);
  assert.equal(j.compte({ maj: 1, zones: { a: '' } }), false);
  assert.equal(j.compte({ maj: 1, zones: { a: 'calme' } }), true);
  assert.equal(j.compte({ maj: 1, energie: 1 }), true);
});

test('les jours qui ont une fiche, dans l\'ordre', () => {
  const x = vide();
  x.fiches = { '2027-01-03': { bien: 'a', maj: 1 }, '2026-12-31': { energie: 2, maj: 1 }, '2027-01-02': { eau: 50, maj: 1 } };
  assert.deepEqual(j.joursNotes(x), ['2026-12-31', '2027-01-03']);
});

test('arrêter de suivre une zone n\'efface ni son mot ni son nom', () => {
  const x = vide(), orteil = { id: 'z1', nom: 'Orteil', accord: 'ms' as const }, coude = ZONES.find((z) => z.id === 'coude')!;
  x.reglages.zones = [orteil, coude];
  x.fiches['2027-01-01'] = { zones: { coude: 'raide', z1: 'calme' }, maj: 1 };
  assert.deepEqual(j.motsDuCorps(x.reglages, x.fiches['2027-01-01']), [['Orteil', 'calme'], ['Coude', 'raide']]);
  for (const z of [orteil, coude]) Object.assign(x.reglages, j.basculerZone(x, z));
  assert.deepEqual([x.reglages.zones, x.reglages.anciennes], [[], [orteil]]);
  assert.deepEqual(j.motsDuCorps(x.reglages, x.fiches['2027-01-01']), [['Coude', 'raide'], ['Orteil', 'calme']]);
  Object.assign(x.reglages, j.basculerZone(x, orteil)); // je la suis de nouveau
  assert.deepEqual([x.reglages.zones, x.reglages.anciennes], [[orteil], []]);
  x.fiches = {};
  Object.assign(x.reglages, j.basculerZone(x, orteil)); // aucune fiche n'en parle : rien à garder
  assert.deepEqual([x.reglages.zones, x.reglages.anciennes], [[], []]);
  assert.deepEqual(j.motsDuCorps(x.reglages, { zones: { perdue: 'sensible' }, maj: 1 }), [['Autre zone', 'sensible']]);
});

test('le palier en cours à une date', () => {
  const l = [{ le: '2027-01-01', v: 50 }, { le: '2027-01-11', v: 75 }];
  assert.equal(j.palier(l, '2027-01-10'), 50);
  assert.equal(j.palier(l, '2027-01-11'), 75);
  assert.equal(j.palier(l, '2026-12-01'), 50);
});

test('mes mots habituels passent devant les idées', () => {
  const x = vide();
  ['paisible', 'Paisible ', 'paisible', 'joyeuse', 'joyeuse', 'rare'].forEach((humeur, i) => { x.fiches[`2027-01-0${i + 1}`] = { humeur, maj: 1 }; });
  assert.deepEqual(j.motsProposes(x, (f) => f.humeur, ['calme', 'joyeuse', 'légère'], 4), ['paisible', 'joyeuse', 'calme', 'légère']);
});

test('réunir deux versions : la plus récente gagne, jour par jour', () => {
  const a = vide(), b = vide();
  a.fiches = { '2027-01-01': { humeur: 'a', maj: 5 }, '2027-01-02': { humeur: 'a', maj: 1 } };
  b.fiches = { '2027-01-02': { humeur: 'b', maj: 9 }, '2027-01-03': { humeur: 'b', maj: 1 } };
  const r = j.reunir(a, b);
  assert.deepEqual(Object.entries(r.fiches).map(([d, f]) => d.slice(-1) + f.humeur).sort(), ['1a', '2b', '3b']);
});

test('un journal illisible est refusé, un vieux journal est complété', () => {
  assert.throws(() => j.migrer(null));
  assert.throws(() => j.migrer({ v: 99, fiches: {} }));
  const vieux = j.migrer({ v: 1, fiches: {}, reglages: { prets: true } }).reglages;
  assert.deepEqual([vieux.prets, vieux.verrou, vieux.anciennes], [true, 2, []]);
});

test('questions : 3, 2, 1 et 1 soirs sur 7, dans l\'ordre choisi', () => {
  const themes: Theme[] = ['envies', 'corps', 'foi', 'emotions'];
  const n: Record<string, number> = {};
  for (let d = 20000; d < 20007; d++) { const t = questionsDuSoir(themes, d, new Map())[0].theme; n[t] = (n[t] ?? 0) + 1; }
  assert.deepEqual(n, { envies: 3, corps: 2, foi: 1, emotions: 1 });
  assert.deepEqual(questionsDuSoir([], 3, new Map()), []);
  for (let d = 0; d < 7; d++) assert.equal(questionsDuSoir(['foi'], d, new Map())[0].theme, 'foi');
});

test('une question déjà répondue ne revient pas avant les autres du thème', () => {
  const faites = new Map([[QUESTIONS.corps[0], 1], [QUESTIONS.corps[1], 1]]);
  const s = questionsDuSoir(['corps'], 0, faites).map((q) => q.texte);
  assert.equal(s[0], QUESTIONS.corps[2]);
  assert.deepEqual(new Set(s), new Set(QUESTIONS.corps));
  assert.equal(s.at(-1), QUESTIONS.corps[1]);
});

test('toutes les questions sont proposées une seule fois par soir', () => {
  const s = questionsDuSoir(['foi', 'emotions', 'envies', 'corps'], 4, new Map()).map((q) => q.texte);
  assert.equal(new Set(s).size, s.length);
  assert.equal(s.length, Object.values(QUESTIONS).flat().length);
});

test('les mots des zones sont bien accordés', () => {
  const de = (id: string) => motsDeZone(ZONES.find((z) => z.id === id)!);
  assert.deepEqual(de('mollets'), ['calmes', 'tendus', 'sensibles', 'courbaturés']);
  assert.deepEqual(de('epaules'), ['calmes', 'tendues', 'sensibles', 'courbaturées']);
  assert.deepEqual(de('cheville'), ['calme', 'raide', 'sensible']);
});
