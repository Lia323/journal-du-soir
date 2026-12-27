import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparer, ecritesDepuis, journalNeuf, migrer, reprendre, sauvegardeAFaire, type Fiche, type Journal } from '../src/journal.ts';
import { faireSauvegarde, FichierRefuse, lireSauvegarde, nomDuFichier, ouvrirSauvegarde } from '../src/sauvegarde.ts';

const RAPIDE = 1000; // moins de tours, pour des tests rapides
const CODE = 'une petite phrase';
const LE = new Date('2027-01-24T21:05:00Z');

/** Un journal d'exemple, sans rapport avec une vraie personne. */
function exemple(fiches: Record<string, Partial<Fiche>> = { '2027-01-23': { humeur: 'sereine', zones: { coude: 'raide' } }, '2027-01-24': { bien: 'Un thé « brûlant » 🍵', reponse: 'deux\nlignes' } }): Journal {
  const j = journalNeuf('2027-01-01');
  for (const [d, f] of Object.entries(fiches)) j.fiches[d] = { maj: 5, ...f };
  return j;
}
const faire = (j = exemple()) => faireSauvegarde(j, CODE, LE, RAPIDE);
const refuse = (texte: string, attendu: RegExp) => assert.rejects(async () => ouvrirSauvegarde(await lireSauvegarde(texte), CODE), (e: Error) => e instanceof FichierRefuse && attendu.test(e.message));
/** Refait la somme de contrôle : le fichier a l'air intact, seul le chiffrement peut encore dire non. */
async function maquiller(texte: string, changer: (x: any) => void) {
  const { somme: _, ...x } = JSON.parse(texte);
  changer(x);
  const somme = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x)))).toString('base64');
  return JSON.stringify({ ...x, somme });
}

test('une sauvegarde se rouvre avec son code, à l\'identique', async () => {
  const j = exemple(), f = await lireSauvegarde(await faire(j));
  assert.equal(f.le, LE.toISOString());
  assert.deepEqual(await ouvrirSauvegarde(f, CODE), migrer(j));
  assert.equal(await ouvrirSauvegarde(f, 'une petite phrasa'), null);
  assert.equal(await ouvrirSauvegarde(f, ''), null);
});

test('rien ne se lit dans le fichier, et deux sauvegardes n\'ont rien en commun', async () => {
  const [a, b] = await Promise.all([faire(), faire()]);
  for (const mot of ['sereine', 'raide', 'coude', 'thé', 'lignes', '2027-01-23', 'fiches', 'reglages', CODE]) assert.ok(!a.includes(mot), mot);
  const [x, y] = [a, b].map((t) => JSON.parse(t));
  for (const [boite, champ] of [['code', 'sel'], ['code', 'iv'], ['code', 'data'], ['journal', 'iv'], ['journal', 'data']]) assert.notEqual(x[boite][champ], y[boite][champ], `${boite}.${champ}`);
});

test('par défaut, une sauvegarde est aussi dure à forcer que le journal', async () => {
  assert.ok(JSON.parse(await faireSauvegarde(exemple(), CODE)).code.tours >= 600_000);
});

test('un fichier abîmé, coupé ou d\'une autre appli est refusé, avec le bon message', async () => {
  const t = await faire(), i = t.indexOf('"journal"') + 60;
  await refuse(t.slice(0, i) + (t[i] === 'A' ? 'B' : 'A') + t.slice(i + 1), /abîmé/);
  await refuse(t.slice(0, -40), /abîmé/);
  await refuse(JSON.stringify({ ...JSON.parse(t), code: undefined }), /abîmé/);
  for (const autre of ['', 'bonjour', '{}', 'null', '[1]', '{"format":"autre"}']) await refuse(autre, /pas une sauvegarde de Lueur/);
  await refuse(await maquiller(t, (x) => { x.v = 2; }), /version plus récente/);
});

test('changer la date, la version ou une boîte ne passe pas, même avec une somme refaite', async () => {
  const t = await faire(), autre = JSON.parse(await faire());
  await refuse(await maquiller(t, (x) => { x.le = '2027-02-24T21:05:00.000Z'; }), /abîmé/);
  await refuse(await maquiller(t, (x) => { x.v = 0; }), /abîmé/);
  await refuse(await maquiller(t, (x) => { x.journal = autre.journal; }), /abîmé/);
  await refuse(await maquiller(t, (x) => { x.code.tours = 1e12; }), /abîmé/); // de quoi bloquer le téléphone
  await refuse(await maquiller(t, (x) => { x.code.sel = 'é'; }), /abîmé/);
});

test('la toute première sauvegarde s\'ouvre toujours', async () => {
  const f = await lireSauvegarde(readFileSync(new URL('sauvegarde-v1.lueur', import.meta.url), 'utf8'));
  const j = await ouvrirSauvegarde(f, 'une phrase à retenir');
  assert.equal(j!.fiches['2027-01-24'].humeur, 'sereine');
  assert.equal(Object.keys(j!.fiches).length, 3);
});

test('le nom du fichier se range par date', () => assert.equal(nomDuFichier('2027-01-24'), 'Sauvegarde Lueur 2027-01-24.lueur'));

test('le rappel : à la 3e fiche, puis une fois par mois, s\'il y a du nouveau', () => {
  const j = exemple(), JOUR = 864e5;
  assert.equal(sauvegardeAFaire(j), null);
  j.fiches['2027-01-22'] = { eau: 50, maj: 5 }; // l'eau seule ne fait pas une fiche
  assert.equal(sauvegardeAFaire(j), null);
  j.fiches['2027-01-22'].humeur = 'gaie';
  assert.equal(sauvegardeAFaire(j), 'premiere');
  j.reglages.sauvegarde = 100;
  assert.equal(sauvegardeAFaire(j, 100 + 60 * JOUR), null, 'rien de neuf');
  j.fiches['2027-01-24'].maj = 101;
  assert.equal(sauvegardeAFaire(j, 100 + 29 * JOUR), null);
  assert.equal(sauvegardeAFaire(j, 100 + 30 * JOUR), 'ancienne');
  assert.equal(ecritesDepuis(j, 100), 1);
});

test('comparer : ce qui manque, ce qui est plus récent, ce qui a changé ici', () => {
  const copie = exemple({ '2027-01-01': { humeur: 'a' }, '2027-01-02': { humeur: 'b' }, '2027-01-03': { humeur: 'c', maj: 9 }, '2027-01-04': { humeur: 'd' }, '2027-01-05': {}, '2027-01-06': { eau: 50 }, '2027-01-07': { humeur: 'g' } });
  const ici = exemple({ '2027-01-02': { humeur: 'b', rangee: true, maj: 9 }, '2027-01-03': { humeur: 'C' }, '2027-01-04': { humeur: 'D', maj: 9 }, '2027-01-07': { maj: 9 }, '2027-01-08': { humeur: 'h' } });
  assert.deepEqual(comparer(ici, copie), {
    jours: ['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-06', '2027-01-07'],
    manquants: ['2027-01-01', '2027-01-06', '2027-01-07'], recents: ['2027-01-03'], changes: ['2027-01-04'],
  });
  assert.deepEqual(comparer(copie, copie).manquants, []);
});

test('reprendre : seulement les jours choisis, et rien ne se perd', () => {
  const ici = exemple({ '2027-01-04': { humeur: 'D', maj: 9 }, '2027-01-08': { humeur: 'h' } }), copie = exemple({ '2027-01-01': { humeur: 'a', zones: { zx: 'raide' } }, '2027-01-04': { humeur: 'd' } });
  Object.assign(ici.reglages, { themes: ['corps'], debuts: ['2027-01-06'], eau: [{ le: '2027-01-04', v: 50 }, { le: '2027-01-08', v: 75 }] });
  Object.assign(copie.reglages, { themes: ['envies'], zones: [{ id: 'coude', nom: 'Coude', accord: 'ms' }, { id: 'zx', nom: 'Orteil', accord: 'ms' }], debuts: ['2026-12-08', '2027-01-04'], eau: [{ le: '2026-12-01', v: 50 }, { le: '2026-12-20', v: 100 }, { le: '2027-01-06', v: 125 }] });
  const avant = structuredClone([ici, copie]), r = reprendre(ici, copie, ['2027-01-01']);
  assert.deepEqual([ici, copie], avant, 'les deux journaux restent intacts');
  assert.deepEqual(Object.fromEntries(Object.entries(r.fiches).map(([d, f]) => [d, f.humeur])), { '2027-01-01': 'a', '2027-01-04': 'D', '2027-01-08': 'h' });
  assert.deepEqual(r.reglages.themes, ['corps']);
  assert.deepEqual(r.reglages.anciennes.map((z) => z.nom), ['Orteil'], 'la zone ajoutée à la main garde son nom');
  assert.deepEqual(r.reglages.debuts, ['2026-12-08', '2027-01-06'], 'à moins de 10 jours, c\'est la même date corrigée');
  assert.deepEqual(r.reglages.eau, [{ le: '2026-12-01', v: 50 }, { le: '2026-12-20', v: 100 }, { le: '2027-01-04', v: 50 }, { le: '2027-01-08', v: 75 }]);
  assert.equal(reprendre(ici, copie, ['2027-01-04']).fiches['2027-01-04'].humeur, 'd');
});
