import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as j from '../src/journal.ts';
import { QUESTIONS, ZONES, motsDeZone, questionsDuSoir, type Theme } from '../src/textes.ts';
import { MENTION, VERSETS, verset, versetDuSoir } from '../src/versets.ts';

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

test('un nouveau palier commence le lendemain, et se décide autant de fois qu\'on veut', () => {
  const depart = [{ le: '2027-01-01', v: 50 }], jour = '2027-01-10';
  const monte = j.changerPalier(depart, jour, 75);
  assert.deepEqual(monte, [...depart, { le: '2027-01-11', v: 75 }]);
  assert.deepEqual([j.palier(monte, jour), j.palierPrevu(monte, jour), j.palier(monte, '2027-01-11'), j.palierPrevu(monte, '2027-01-11')], [50, 75, 75, undefined]);
  assert.deepEqual(j.changerPalier(monte, jour, 100), [...depart, { le: '2027-01-11', v: 100 }]); // j'ai changé d'avis le même jour
  assert.deepEqual(j.changerPalier(monte, jour, 50), depart); // finalement, je reste
  assert.deepEqual(j.changerPalier(monte, '2027-01-20', 50), [...monte, { le: '2027-01-21', v: 50 }]); // je redescends
  // Le tout premier jour, le palier en cours n'est pas un changement prévu.
  assert.equal(j.palierPrevu(depart, '2027-01-01'), undefined);
  assert.equal(j.palierPrevu([{ le: '2027-01-02', v: 50 }], '2027-01-01'), undefined);
});

const noter = (x: j.Journal, quoi: j.Habitude, valeurs: Record<string, number>) => { for (const [d, v] of Object.entries(valeurs)) x.fiches[`2027-01-${d}`] = { ...x.fiches[`2027-01-${d}`], [quoi]: v, maj: 1 }; };

test('eau : le palier suivant se propose après 5 jours tenus sur 7', () => {
  const x = vide(), jour = '2027-01-10', p = () => j.palierPropose(x, 'eau', jour);
  noter(x, 'eau', { '03': 50, '04': 50, '05': 25, '07': 50, '08': 75, '09': 50 });
  assert.equal(p(), null); // le 3 est trop loin : 4 jours tenus
  noter(x, 'eau', { '10': 50 });
  assert.deepEqual(p(), { suivant: 75, tenus: 5 });
  x.reglages.attente.eau = '2027-01-11'; // « Pas encore »
  assert.equal(p(), null);
  noter(x, 'eau', { '11': 50 });
  assert.deepEqual(j.palierPropose(x, 'eau', '2027-01-11'), { suivant: 75, tenus: 5 });
  x.reglages.attente = {};
  x.reglages.eau = j.changerPalier(x.reglages.eau, jour, 75); // déjà décidé
  assert.equal(p(), null);
  assert.equal(j.palierPropose(x, 'eau', '2027-01-13'), null); // les jours d'avant ne comptent pas pour le nouveau palier
});

test('pas : il faut une semaine entière au palier, en moyenne', () => {
  const x = vide(), p = (jour: string) => j.palierPropose(x, 'pas', jour);
  noter(x, 'pas', { '01': 9000, '02': 3000, '03': 7000, '04': 6500, '05': 6500 });
  assert.equal(p('2027-01-05'), null); // la semaine n'est pas finie
  assert.deepEqual(p('2027-01-07'), { suivant: 7000, tenus: 4 }); // un petit jour n'empêche rien
  assert.equal(p('2027-01-08'), null); // plus que 4 jours notés sur 7
  noter(x, 'pas', { '06': 2000, '07': 2000 });
  assert.equal(p('2027-01-07'), null); // moyenne sous 6 000
});

test('au dernier palier, il n\'y a plus rien à proposer, juste à continuer', () => {
  const x = vide();
  x.reglages.eau = [{ le: '2027-01-01', v: 200 }];
  noter(x, 'eau', { '04': 200, '05': 200, '06': 225, '07': 200, '08': 200 });
  assert.deepEqual(j.palierPropose(x, 'eau', '2027-01-10'), { suivant: undefined, tenus: 5 });
});

test('les moyennes ne comptent que les jours notés', () => {
  assert.equal(j.moyenne([50, undefined, 100, 0]), 75);
  assert.equal(j.moyenne([undefined, 0]), 0);
  assert.deepEqual([j.septJours('2027-01-03')[0], j.septJours('2027-01-03')[6]], ['2026-12-28', '2027-01-03']);
  const s = j.dernieresSemaines('2027-01-06'); // un mercredi
  assert.deepEqual([s.length, s[0][0], s[2].length, s[3]], [4, '2026-12-14', 7, ['2027-01-04', '2027-01-05', '2027-01-06']]);
});

test('les versets : chacun sa référence, et une ponctuation à la française', () => {
  assert.equal(new Set(VERSETS.map((v) => v.ref)).size, VERSETS.length);
  for (const v of VERSETS) {
    assert.match(v.ref, /^(\d )?\p{Lu}[\p{L}]+ \d+\.\d+(-\d+)?$/u);
    assert.doesNotMatch(v.texte, / {2}|\n\n|^\s|\s$|[^ ][;:!?]| [,.]|[’«»]/, v.ref);
    assert.match(v.texte, /^\p{Lu}[^]*[.!?]$/u, v.ref);
  }
});

test('les versets restent dans ce que l\'éditeur permet, avec sa mention', () => {
  const versets = VERSETS.reduce((n, v) => { const [, a, b] = v.ref.match(/\.(\d+)(?:-(\d+))?$/)!; return n + (b ? Number(b) - Number(a) + 1 : 1); }, 0);
  assert.ok(versets <= 500, `${versets} versets`);
  // La moitié du texte de l'appli au plus : sans eux, elle compte environ 1 550 mots.
  const mots = VERSETS.reduce((n, v) => n + v.texte.split(/[^\p{L}]+/u).filter(Boolean).length, 0);
  assert.ok(mots < 1400, `${mots} mots`);
  assert.ok(readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(MENTION));
});

test('le verset du soir suit l\'énergie, reste le même, et ne revient qu\'après tous les autres', () => {
  const x = vide();
  for (const [energie, pour] of [[1, 'repos'], [2, 'paix'], [3, 'joie'], [undefined, 'paix']] as const) {
    x.fiches['2027-01-01'] = { energie, maj: 1 };
    assert.equal(versetDuSoir(x, '2027-01-01').pour, pour);
  }
  const lus: string[] = [];
  for (let n = 0, jour = '2027-01-01'; n < VERSETS.length; n++, jour = j.decaler(jour, 1)) {
    x.fiches[jour] = { energie: 2, maj: 1 };
    x.fiches[jour].verset = versetDuSoir(x, jour).ref;
    assert.equal(versetDuSoir(x, jour).ref, x.fiches[jour].verset);
    lus.push(x.fiches[jour].verset!);
  }
  assert.equal(new Set(lus).size, VERSETS.length); // d'abord ceux de paix, puis les autres
  assert.ok(lus.slice(0, 10).every((r) => verset(r)!.pour === 'paix'));
  x.fiches['2027-06-01'] = { energie: 2, verset: 'un verset retiré de la liste', maj: 1 };
  assert.equal(versetDuSoir(x, '2027-06-01').ref, lus[0]);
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
  assert.deepEqual([vieux.prets, vieux.verrou, vieux.anciennes, vieux.attente, vieux.verset], [true, 2, [], {}, true]);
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
