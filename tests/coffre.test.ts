import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/coffre.ts';

const RAPIDE = 1000; // moins de tours, pour des tests rapides (l'appli en fait TOURS)

test('au moins 600 000 tours et 8 caractères', () => { assert.ok(c.TOURS >= 600_000); assert.ok(c.CODE_MIN >= 8); });

test('le bon code ouvre, un mauvais code renvoie null', async () => {
  const { cles, brute } = await c.creerCles('une petite phrase', RAPIDE);
  assert.deepEqual(await c.ouvrirAvecCode(cles, 'une petite phrase'), brute);
  assert.equal(await c.ouvrirAvecCode(cles, 'une petite phrasa'), null);
  assert.equal(await c.ouvrirAvecCode(cles, ''), null);
});

test('accent codé autrement ou espace en trop : même code', async () => {
  const { cles, brute } = await c.creerCles('été à la mer', RAPIDE);
  assert.deepEqual(await c.ouvrirAvecCode(cles, 'e\u0301te\u0301 a\u0300 la mer '), brute);
});

test('le journal chiffré se relit, et ne contient rien de lisible', async () => {
  const { brute } = await c.creerCles('une petite phrase', RAPIDE);
  const cle = await c.cleDonnees(brute);
  const contenu = { fiches: { '2027-01-24': { humeur: 'sereine' } } };
  const boite = await c.chiffrer(cle, contenu);
  assert.deepEqual(await c.dechiffrer(cle, boite), contenu);
  const vu = Buffer.from(boite.data).toString('latin1');
  assert.ok(!vu.includes('sereine') && !vu.includes('2027') && !vu.includes('fiches'));
  const autre = await c.chiffrer(cle, contenu);
  assert.notDeepEqual(boite.iv, autre.iv, 'un vecteur neuf à chaque fois');
});

test('un contenu abîmé ou une autre clé : null, jamais de fausses données', async () => {
  const cle = await c.cleDonnees((await c.creerCles('une petite phrase', RAPIDE)).brute);
  const autre = await c.cleDonnees((await c.creerCles('une petite phrase', RAPIDE)).brute);
  const boite = await c.chiffrer(cle, { a: 1 });
  assert.equal(await c.dechiffrer(autre, boite), null);
  new Uint8Array(boite.data)[3] ^= 1;
  assert.equal(await c.dechiffrer(cle, boite), null);
});

test('changer de code : l\'ancien ne marche plus, le journal reste lisible', async () => {
  const { cles, brute } = await c.creerCles('ancienne phrase', RAPIDE);
  const boite = await c.chiffrer(await c.cleDonnees(brute), { a: 1 });
  const neuves = await c.changerCode(cles, brute, 'nouvelle phrase', RAPIDE);
  assert.equal(await c.ouvrirAvecCode(neuves, 'ancienne phrase'), null);
  const relue = await c.ouvrirAvecCode(neuves, 'nouvelle phrase');
  assert.deepEqual(await c.dechiffrer(await c.cleDonnees(relue!), boite), { a: 1 });
});

test('Face ID : le bon secret ouvre, un autre non, et le code marche toujours', async () => {
  const { cles, brute } = await c.creerCles('une petite phrase', RAPIDE);
  assert.equal(await c.ouvrirAvecFace(cles, c.alea(32)), null);
  const secret = c.alea(32);
  const avec = await c.ajouterFace(cles, brute, c.alea(20), c.alea(32), secret);
  assert.deepEqual(await c.ouvrirAvecFace(avec, secret), brute);
  assert.equal(await c.ouvrirAvecFace(avec, c.alea(32)), null);
  assert.deepEqual(await c.ouvrirAvecCode(avec, 'une petite phrase'), brute);
  const change = await c.changerCode(avec, brute, 'nouvelle phrase', RAPIDE);
  assert.deepEqual(await c.ouvrirAvecFace(change, secret), brute, 'Face ID survit au changement de code');
});
