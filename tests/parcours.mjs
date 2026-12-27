// Le parcours complet dans un vrai navigateur (Chromium), avec un faux Face ID.
// À lancer après « npm run build » : npm run e2e. Demande Playwright, déjà présent dans les sessions Claude dans le cloud.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { ecrireServiceWorker } from '../outils/hors-ligne.ts';
import { chiffrer, cleDonnees, creerCles } from '../src/coffre.ts';
import { journalNeuf } from '../src/journal.ts';
import { QUESTIONS, retrouver } from '../src/questions.ts';
import { faireSauvegarde, lireSauvegarde, ouvrirSauvegarde } from '../src/sauvegarde.ts';
import { ZONES } from '../src/textes.ts';
import { DIST, servir } from './serveur.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const IMAGES = process.env.IMAGES; // un dossier, si on veut des captures d'écran
if (IMAGES) mkdirSync(IMAGES, { recursive: true });
const { url, fermer } = await servir();
const nav = await chromium.launch();
const CODE = 'une phrase à retenir';
const DIMANCHE = new Date('2027-01-24T22:05:00+01:00');

/* ---- un journal déjà rempli, posé dans le téléphone comme l'appli l'aurait fait ---- */
const b64 = (x) => Buffer.from(x instanceof ArrayBuffer ? new Uint8Array(x) : x).toString('base64');
const plier = (x) => (x instanceof ArrayBuffer ? { ab: b64(x) } : ArrayBuffer.isView(x) ? { u8: b64(x) }
  : x && typeof x === 'object' ? { o: Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plier(v)])) } : { v: x });
async function coffreAvec(journal) {
  const { cles, brute } = await creerCles(CODE, 1000);
  return plier({ cles, journal: { ...await chiffrer(await cleDonnees(brute), journal), rev: 1 } }).o;
}
async function deposer(p, adresse, contenu) {
  await p.goto(adresse + 'manifest.webmanifest'); // la même adresse, sans l'appli
  await p.evaluate(async (contenu) => {
    const octets = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
    const deplier = (x) => ('ab' in x ? octets(x.ab).buffer : 'u8' in x ? octets(x.u8) : 'o' in x ? Object.fromEntries(Object.entries(x.o).map(([k, v]) => [k, deplier(v)])) : x.v);
    const db = await new Promise((ok) => { const r = indexedDB.open('lueur', 1); r.onupgradeneeded = () => r.result.createObjectStore('coffre'); r.onsuccess = () => ok(r.result); });
    const t = db.transaction('coffre', 'readwrite');
    for (const [k, v] of Object.entries(contenu)) t.objectStore('coffre').put(deplier(v), k);
    await new Promise((ok) => { t.oncomplete = ok; });
    db.close();
  }, contenu);
}
/** Un mois d'exemple, sans rapport avec une vraie personne. */
function exemple() {
  const j = journalNeuf('2026-12-28');
  Object.assign(j.reglages, { prets: true, zones: ZONES.filter((z) => ['mollets', 'coude'].includes(z.id)), seances: [6], cycle: true, debuts: ['2027-01-13'], themes: ['envies'], maj: 1 });
  const remplir = (jour, f) => { j.fiches[jour] = { rangee: true, maj: 5, ...f }; };
  for (const [k, d] of ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].entries()) remplir(d, { energie: k % 3 + 1, humeur: 'calme' });
  remplir('2027-01-09', { energie: 3, humeur: 'joyeuse', sommeil: 'profond', seance: 1, zones: { mollets: 'souples', coude: 'calme' }, bien: 'Un repas en terrasse', eau: 50, pas: 6200 });
  remplir('2027-01-12', { bien: 'Une sieste' }); // sans énergie : pas de soleil
  remplir('2027-01-23', { energie: 1, humeur: 'lasse', sommeil: 'court', seance: 1, zones: { mollets: 'courbaturés' }, bien: 'Rentrer au chaud', reponse: 'une ligne\npuis une autre', question: 'Demain, j\'aimerais…', theme: 'envies' });
  return j;
}

/** Le même, avec n textes déjà écrits au fil du mois. */
function quiEcrit(n = 10) {
  const j = exemple();
  j.reglages.themes = ['foi', 'emotions', 'envies', 'corps'];
  delete j.fiches['2027-01-23'].reponse;
  for (let k = 0; k < n; k++) {
    const jour = `2027-01-${String(k + 4).padStart(2, '0')}`, { texte, theme } = QUESTIONS[1].emotions[k % 10];
    j.fiches[jour] = { ...j.fiches[jour], energie: 2, reponse: 'un exemple de réponse', question: texte, theme, rangee: true, maj: 5 };
  }
  return j;
}

/**
 * Une page neuve, à l'heure voulue. Toute erreur ou requête vers l'extérieur fait échouer le test.
 * sansInternet : laisser l'appli se garder dans le téléphone. Les autres essais s'en passent, pour aller plus vite.
 */
const telephone = ({ l = 390, ht = 844, sombre = false, anime = false, sansInternet = false } = {}) => ({ serviceWorkers: sansInternet ? 'allow' : 'block', viewport: { width: l, height: ht }, colorScheme: sombre ? 'dark' : 'light', locale: 'fr-FR', timezoneId: 'Europe/Paris', hasTouch: true, reducedMotion: anime ? 'no-preference' : 'reduce', deviceScaleFactor: IMAGES ? 2 : 1 });
async function neuve({ visage = false, avant, heure = DIMANCHE, standalone, contexte, contenu, adresse = url, ...reste } = {}) {
  const c = contexte ?? await nav.newContext(telephone(reste));
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.ennuis = [];
  p.on('pageerror', (e) => p.ennuis.push('erreur : ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.ennuis.push('console : ' + m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(adresse)) p.ennuis.push('requête : ' + r.url()); });
  await p.clock.install({ time: heure });
  if (standalone !== undefined) await p.addInitScript((v) => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => v }), standalone);
  if (visage) {
    const cdp = await c.newCDPSession(p);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, hasPrf: true, isUserVerified: true, automaticPresenceSimulation: true } });
    p.presente = (oui) => cdp.send('WebAuthn.setAutomaticPresenceSimulation', { authenticatorId, enabled: oui });
  }
  if (avant) await p.addInitScript(avant);
  if (contenu) await deposer(p, adresse, contenu);
  await p.goto(adresse);
  return p;
}
/** Une page ouverte sur un journal déjà rempli. */
async function remplie(j = exemple(), options = {}) {
  const p = await neuve({ ...options, contenu: await coffreAvec(j) });
  await entrerCode(p);
  await p.locator('.accueil').waitFor();
  return p;
}
const photo = async (p, nom) => { if (IMAGES) await p.screenshot({ path: `${IMAGES}/${nom}.png` }); };
const titre = (p, t) => p.getByRole('heading', { name: t, exact: true }).waitFor({ timeout: 8000 });
const bouton = (p, t) => p.getByRole('button', { name: t, exact: true });
const entrerCode = async (p, code = CODE) => { await p.fill('#code', code); await bouton(p, 'Ouvrir').click(); };
const section = (p, k) => p.locator('.sections > .page').nth(k);
/** Attend d'être dans cette section. */
const dans = (p, nom) => p.locator('.onglets [aria-current=page]', { hasText: nom }).waitFor();
/** Fait défiler l'écran visible. */
const defiler = (p, y) => p.evaluate((y) => { const s = document.querySelector('.sections'); (s ? s.children[Math.round(s.scrollLeft / s.clientWidth)] : document.querySelector('main')).scrollTo(0, y); }, y);
/** Du récap à l'écran de fin, en passant par le verset s'il y en a un. */
const finir = async (p) => {
  await bouton(p, 'C\'est tout pour ce soir').click();
  await p.locator('.soir, .muette').waitFor();
  if (await p.locator('.soir').count()) await bouton(p, 'Amen').click();
  await p.locator('.muette').waitFor();
};
/** De la fiche remplie à l'écran de fin. */
const ranger = async (p) => { await bouton(p, 'Voir mon récap').click(); await finir(p); };
const doigt = async (p) => {
  const cdp = await p.context().newCDPSession(p);
  return (type, y, x = 200) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
};
/** Un doigt qui glisse de (x, y), pas à pas. */
async function glisser(p, x, y, dx, dy) {
  const touche = await doigt(p);
  await touche('touchStart', y, x);
  for (let i = 1; i <= 14; i++) { await touche('touchMove', y + dy * i / 14, x + dx * i / 14); await p.waitForTimeout(12); }
  await touche('touchEnd');
}
/** Une fausse fenêtre de partage, qui refuse comme l'iPhone si on la fait attendre après le toucher. */
const PARTAGE = () => {
  window.recus = [];
  navigator.canShare = (o) => !!o?.files?.length;
  navigator.share = async (o) => {
    if (!navigator.userActivation.isActive || window.auPartage === 'panne') throw new DOMException('refusé', 'NotAllowedError');
    if (window.auPartage === 'refermer') throw new DOMException('refermé', 'AbortError');
    if (window.auPartage === 'attendre') await new Promise((ok) => { window.finirPartage = ok; });
    window.recus.push({ nom: o.files[0].name, donne: Object.keys(o), texte: await o.files[0].text() });
  };
};
/** Donne un fichier au bouton « Choisir mon fichier ». */
async function choisirFichier(p, texte, nom = 'Sauvegarde Lueur.lueur') {
  const [fenetre] = await Promise.all([p.waitForEvent('filechooser'), bouton(p, 'Choisir mon fichier').click()]);
  await fenetre.setFiles({ name: nom, mimeType: '', buffer: Buffer.from(texte) });
}
const attendreEnregistrement = (p) => p.waitForTimeout(650);
/** Le numéro du journal rangé dans le téléphone : il augmente à chaque enregistrement. */
const numero = (p) => p.evaluate(async () => {
  const db = await new Promise((ok) => { const r = indexedDB.open('lueur'); r.onsuccess = () => ok(r.result); });
  const range = await new Promise((ok) => { const r = db.transaction('coffre').objectStore('coffre').get('journal'); r.onsuccess = () => ok(r.result); });
  db.close();
  return range?.rev ?? 0;
});
/** Fait quelque chose, puis attend que ce soit vraiment rangé, même si l'ordinateur est très occupé. */
async function etRanger(p, agir) {
  const avant = await numero(p);
  await agir();
  for (let k = 0; k < 90 && await numero(p) <= avant; k++) await p.waitForTimeout(100);
  assert.ok(await numero(p) > avant, 'rien n\'a été enregistré');
}
const cacher = (p, cache) => p.evaluate((v) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
  if (!v) delete document.visibilityState; // sinon la page croirait encore revenir au moment où elle se ferme
}, cache);
const contenuBrut = (p) => p.evaluate(async () => {
  const db = await new Promise((ok) => { const r = indexedDB.open('lueur'); r.onsuccess = () => ok(r.result); });
  const s = db.transaction('coffre').objectStore('coffre');
  const tout = await Promise.all([s.getAll(), s.getAllKeys()].map((r) => new Promise((ok) => { r.onsuccess = () => ok(r.result); })));
  db.close();
  const lire = (x) => (x instanceof ArrayBuffer || ArrayBuffer.isView(x) ? new TextDecoder('latin1').decode(x) + new TextDecoder('utf-16le').decode(x.byteLength % 2 ? x.slice(1) : x)
    : x && typeof x === 'object' ? Object.entries(x).map(([k, v]) => `${k}=${lire(v)}`).join(';') : String(x));
  return { cles: tout[1], texte: tout[0].map(lire).join('\n') };
});
/** Rien ne dépasse en largeur, et tout ce qui se touche fait au moins 44 px. */
const mesurer = (p) => p.evaluate(() => {
  const L = document.documentElement.clientWidth, r = [];
  for (const e of document.querySelectorAll('#app *, dialog *, .bandeau *')) {
    if (e.closest('svg') || !e.getClientRects().length) continue;
    // Les sections de l'accueil sont côte à côte : chacune se mesure dans son propre cadre.
    const cadre = e.closest('.sections > .page')?.getBoundingClientRect() ?? { left: 0, right: L };
    const b = e.getBoundingClientRect();
    if (b.right > cadre.right + 1 || b.left < cadre.left - 1) r.push(`dépasse : ${e.tagName}.${e.className} « ${(e.textContent || '').slice(0, 30)} »`);
    // Sept jours sur une ligne ne tiennent pas à 44 px de large sur un écran de 320 px : 34 px y suffisent.
    const large = e.closest('.semaine, .sept, .graphe') && L < 360 ? 34 : 43.5;
    if (e.matches('button, input:not([type=checkbox]), textarea, label.case') && (b.height < 43.5 || b.width < large)) r.push(`trop petit : ${e.tagName} « ${(e.textContent || e.id).slice(0, 30)} » ${Math.round(b.width)}×${Math.round(b.height)}`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && !e.matches('.tete, .affiche, .decor, .sections, .recentes span, input')) r.push(`coupé : ${e.tagName}.${e.className}`);
  }
  return [...new Set(r)];
});
/** Le texte posé sur le paysage ne touche ni le soleil, ni le bouton du coin, ni ce qui est écrit dans le dessin. */
const chevauche = (p) => p.evaluate(() => {
  const place = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const textes = [...document.querySelectorAll('.tete h1, .affiche h1, .affiche-texte b, .affiche-texte .fort')].map((e) => [e.textContent, place(e)]);
  const dessins = [...document.querySelectorAll('.tete .soleil circle:last-child, .affiche .soleil circle:last-child, .affiche text, .rond')].map((e) => [e.textContent || (e.matches('.rond') ? 'bouton du coin' : 'soleil'), e.getBoundingClientRect()]);
  const coupes = [...document.querySelectorAll('.affiche text')].filter((e) => { const b = e.getBoundingClientRect(); return b.left < 8 || b.right > innerWidth; }).map((e) => `« ${e.textContent} » est coupé`);
  return coupes.concat(textes.flatMap(([t, a]) => dessins.filter(([, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(([d]) => `« ${t} » touche « ${d} »`)));
});
/** Les mots du corps vont à la ligne entre deux mots, jamais au milieu d'un seul. */
const motsEntiers = (p) => p.locator('.mots-corps b').evaluateAll((tous) => tous.filter((e) => !/\s/.test(e.textContent) && e.offsetHeight > parseFloat(getComputedStyle(e).fontSize) * 1.6).map((e) => e.textContent));
async function creer(p, code = CODE) {
  await titre(p, 'Mon code');
  await p.fill('#code-1', code);
  await p.fill('#code-2', code);
  await p.check('#compris');
  await bouton(p, 'Créer mon journal').click();
}
/** Réglages d'exemple, sans rapport avec une vraie personne. */
async function regler(p) {
  await titre(p, 'Je règle Lueur');
  for (const z of ['Mollets', 'Coude']) await bouton(p, z).click();
  await p.fill('#autre-zone', 'orteil');
  await bouton(p, 'Ajouter').click();
  await bouton(p, 'samedi').click();
  await bouton(p, 'Je le suis').click();
  await p.fill('#cycle-debut', '2027-01-13');
  for (const t of ['Envies et projets', 'Corps', 'Foi', 'Émotions']) await p.locator('.mots button', { hasText: t }).click();
}
const pret = async (p) => { await creer(p); await regler(p); await bouton(p, 'C\'est prêt').click(); await titre(p, '24 janvier'); };

const essais = {
  async 'dans Safari : on propose d\'abord d\'installer'() {
    const p = await neuve({ standalone: false });
    await titre(p, 'Lueur');
    assert.match(await p.textContent('main'), /écran d'accueil/);
    await photo(p, '00-installer');
    assert.deepEqual(await mesurer(p), []);
    await bouton(p, 'Continuer quand même dans Safari').click();
    await titre(p, 'Mon code');
    return p;
  },

  async 'le parcours entier, avec Face ID'() {
    const p = await neuve({ visage: true, standalone: true });
    await titre(p, 'Mon code');
    await photo(p, '01-code');
    await bouton(p, 'Créer mon journal').click();
    assert.match(await p.textContent('.message'), /choisis d'abord/);
    await p.fill('#code-1', 'court'); await bouton(p, 'Créer mon journal').click();
    assert.match(await p.textContent('.message'), /manque encore 3 caractères/);
    await p.fill('#code-1', CODE); await p.fill('#code-2', CODE + 'x'); await bouton(p, 'Créer mon journal').click();
    assert.match(await p.textContent('.message'), /pas pareils/);
    await p.fill('#code-2', CODE); await bouton(p, 'Créer mon journal').click();
    assert.match(await p.textContent('.message'), /J'ai compris/);
    await p.check('#compris'); await bouton(p, 'Créer mon journal').click();

    await titre(p, 'Ouvrir avec Face ID');
    await photo(p, '02-face');
    await bouton(p, 'Activer Face ID').click();
    await regler(p);
    await photo(p, '03-reglages');
    assert.deepEqual(await p.locator('.mots button[aria-pressed=true]').allTextContents(), ['Coude', 'Mollets', 'Orteil', 'Je le suis', '2. Corps', '4. Émotions', '1. Envies et projets', '3. Foi', 'Oui']); // Oui : finir la journée par un verset
    await bouton(p, 'C\'est prêt').click();

    await titre(p, '24 janvier');
    await photo(p, '04-fiche');
    assert.match(await p.textContent('.puce'), /J12/);
    assert.equal(await section(p, 0).locator('.segments [aria-pressed=true]').textContent(), 'Lendemain'); // dimanche, séance le samedi
    await bouton(p, 'Voir mon récap').click();
    assert.match(await p.textContent('.nuit .message'), /Un seul mot suffit/);
    assert.equal(await section(p, 1).getByText('Mes fiches arriveront ici').count(), 1);

    await bouton(p, 'Moyenne').click();
    await p.locator('#humeur').fill('Sereine');
    await bouton(p, 'court').click();
    assert.equal(await p.inputValue('#sommeil'), 'court');
    await bouton(p, 'Passer').click();
    assert.equal(await p.locator('#zone-coude').isVisible(), false);
    await bouton(p, 'Lendemain').click();
    await bouton(p, 'courbaturés').click();
    await p.fill('#zone-coude', 'raide');
    await p.fill('#bien', 'Un thé brûlant en silence');
    for (let i = 0; i < 3; i++) await bouton(section(p, 0), '+ 25 cl').click();
    await bouton(section(p, 0), 'Enlever 25 cl').click();
    await p.fill('#pas', '5240'); await p.locator('#pas').blur();
    assert.equal(await p.inputValue('#pas'), '5\u202f240');
    const q1 = await p.textContent('#question');
    await bouton(p, 'Une autre question').click();
    const q2 = await p.textContent('#question');
    assert.notEqual(q1, q2);
    await p.fill('#reponse', 'une promenade au bord de l\'eau');
    await photo(p, '05-ecriture');
    await attendreEnregistrement(p);

    const brut = await contenuBrut(p);
    for (const mot of ['Sereine', 'sereine', 'court', 'raide', 'brûlant', 'promenade', 'Mollets', 'Orteil', '2027-01', 'fiches', 'foi', CODE]) assert.ok(!brut.texte.includes(mot), `« ${mot} » est lisible dans le téléphone`);

    // On ferme et on rouvre : Face ID ouvre tout seul, et tout est là.
    await p.reload();
    await titre(p, '24 janvier');
    assert.equal(await p.inputValue('#humeur'), 'Sereine');
    assert.equal(await p.inputValue('#zone-mollets'), 'courbaturés');
    assert.equal(await p.textContent('#question'), q2);
    assert.equal(await p.inputValue('#reponse'), 'une promenade au bord de l\'eau');
    assert.match(await p.locator('.habitudes').textContent(), /50\u00a0cl/);

    // Personne devant l'écran : le code marche toujours.
    await p.presente(false);
    await p.reload();
    await titre(p, 'Lueur');
    await p.waitForTimeout(600);
    await photo(p, '06-verrou');
    await p.fill('#code', 'pas le bon code'); await bouton(p, 'Ouvrir').click();
    await p.getByText('Ce n\'est pas ce code').waitFor();
    await entrerCode(p);
    await titre(p, '24 janvier');

    // Le récap montre toute la fiche…
    await bouton(p, 'Voir mon récap').click();
    await titre(p, 'Sereine');
    await photo(p, '07-recap');
    const fiche = ['Dimanche 24 janvier · J12', 'Sereine', 'court', 'Énergie moyenne', '5\u202f240 pas', '50\u00a0cl', 'Un thé brûlant en silence', 'Lendemain de séance', 'Mollets', 'courbaturés', 'Coude', 'raide', q2, 'une promenade au bord de l\'eau'];
    const vu = await p.textContent('main');
    for (const t of fiche) assert.ok(vu.includes(t), t);
    assert.ok(!vu.includes('Orteil'), 'une zone laissée vide ne s\'affiche pas');
    // … et les écrans qui suivent n'en montrent plus aucun mot, car l'iPhone garde une image du dernier écran.
    const secret = async (ecran) => {
      const reste = await ecran.evaluate((e) => [e.innerText, ...[...e.querySelectorAll('svg text')].map((t) => t.textContent)].join(' '));
      for (const t of [...fiche.slice(1), 'J12', '240', '50']) assert.ok(!reste.toLowerCase().includes(t.toLowerCase()), `« ${t} » se lit encore : ${reste}`);
      return reste;
    };
    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, 'C\'est fini pour aujourd\'hui');
    await photo(p, '07-verset');
    await secret(p.locator('.soir'));
    await bouton(p, 'Amen').click();
    await titre(p, 'Ma 1re fiche est rangée');
    await photo(p, '07-rangee');
    assert.match(await secret(section(p, 0)), /Dimanche 24 janvier/);
    await attendreEnregistrement(p);
    await p.presente(true);
    await p.reload();
    await titre(p, 'Ma 1re fiche est rangée');
    await bouton(p, 'Modifier ma fiche').click();
    await p.locator('#humeur').fill('Paisible');
    await bouton(p, 'Voir mon récap').click();
    await titre(p, 'Paisible');
    await bouton(p, 'Fermer').click();
    await titre(p, 'Ma 1re fiche est rangée');
    await bouton(p, 'Revoir mon récap').click();
    await titre(p, 'Paisible');
    await bouton(p, 'C\'est tout pour ce soir').click();

    // Changer de code et désactiver Face ID.
    await bouton(p, 'Mes réglages').click();
    await titre(p, 'Mes réglages');
    await p.getByText(/^Dernière mise à jour de Lueur\s: \d.+ à \d+\sh\s\d\d\.$/).waitFor();
    await p.getByText('Texte biblique de la Bible version Segond 21 Copyright © 2007 Société Biblique de Genève. Reproduit avec aimable autorisation. Tous droits réservés.').waitFor(); // demandé par l'éditeur
    await bouton(p, 'Changer mon code').click();
    await p.fill('#code-actuel', 'faux code du tout'); await p.fill('#code-1', 'mon nouveau code'); await p.fill('#code-2', 'mon nouveau code');
    await bouton(p, 'Garder ce nouveau code').click();
    await p.getByText('Le code actuel n\'est pas le bon.').waitFor();
    await p.fill('#code-actuel', CODE); await bouton(p, 'Garder ce nouveau code').click();
    await p.getByText('mon nouveau code est en place').waitFor();
    await bouton(p, 'Désactiver').click();
    await p.getByText('Face ID est désactivé').waitFor();
    await bouton(p, 'Refermer maintenant').click();
    await titre(p, 'Lueur');
    assert.equal(await bouton(p, 'Ouvrir avec Face ID').count(), 0);
    await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click();
    await p.getByText('Ce n\'est pas ce code').waitFor();
    await entrerCode(p, 'mon nouveau code');
    await titre(p, 'Ma 1re fiche est rangée');
    await bouton(p, 'Mes réglages').click();
    await bouton(p, 'Activer Face ID').click(); // et on peut le réactiver
    await p.getByText('Face ID est activé.').first().waitFor();
    await bouton(p, 'Refermer maintenant').click(); // refermé exprès : Face ID attend qu'on le demande
    await titre(p, 'Lueur');
    await p.waitForTimeout(900);
    await titre(p, 'Lueur');
    await bouton(p, 'Ouvrir avec Face ID').click();
    await titre(p, 'Ma 1re fiche est rangée');
    return p;
  },

  async 'Face ID en deux temps, quand le téléphone ne donne pas le secret du premier coup'() {
    const p = await neuve({ visage: true, avant: () => {
      const vrai = navigator.credentials.create.bind(navigator.credentials);
      navigator.credentials.create = async (o) => { const c = await vrai(o); return { rawId: c.rawId, getClientExtensionResults: () => ({ prf: { enabled: true } }) }; };
    } });
    await creer(p);
    await bouton(p, 'Activer Face ID').click();
    await p.getByText('Encore une petite fois').waitFor();
    await bouton(p, 'Vérifier Face ID').click();
    await titre(p, 'Je règle Lueur');
    await p.reload();
    await titre(p, 'Je règle Lueur'); // ouvert par Face ID, sans code
    return p;
  },

  async 'Face ID impossible ou refusé : on le dit, et le code suffit'() {
    const p = await neuve({ visage: true, avant: () => {
      const vrai = navigator.credentials.create.bind(navigator.credentials);
      let n = 0;
      navigator.credentials.create = async (o) => { if (!n++) throw new DOMException('refus', 'NotAllowedError'); const c = await vrai(o); return { rawId: c.rawId, getClientExtensionResults: () => ({}) }; };
      navigator.credentials.get = async () => ({ getClientExtensionResults: () => ({}) });
    } });
    await creer(p);
    await bouton(p, 'Activer Face ID').click();
    await p.getByText('Face ID n\'a pas été activé').waitFor();
    await bouton(p, 'Activer Face ID').click();
    await bouton(p, 'Vérifier Face ID').click();
    await p.getByText('Face ID ne sait pas ouvrir le journal').waitFor();
    await bouton(p, 'Continuer avec mon code').click();
    await titre(p, 'Je règle Lueur');
    await p.reload();
    await titre(p, 'Lueur');
    assert.equal(await bouton(p, 'Ouvrir avec Face ID').count(), 0);
    return p;
  },

  async 'arrière-plan : caché tout de suite, verrouillé après 2 minutes, saisie gardée'() {
    const p = await neuve();
    await pret(p);
    await p.fill('#humeur', 'Rêveuse');
    await cacher(p, true); // avant même l'enregistrement automatique
    assert.equal(await p.locator('#voile').isVisible(), true);
    await p.clock.fastForward(60_000);
    await cacher(p, false);
    assert.equal(await p.locator('#voile').isVisible(), false);
    assert.equal(await p.inputValue('#humeur'), 'Rêveuse');
    await cacher(p, true);
    await p.clock.fastForward(121_000);
    await cacher(p, false);
    await titre(p, 'Lueur');
    assert.equal(await p.locator('#humeur').count(), 0);
    await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click();
    await titre(p, '24 janvier');
    assert.equal(await p.inputValue('#humeur'), 'Rêveuse');
    return p;
  },

  async 'après minuit c\'est encore la veille, à 4 h une fiche neuve'() {
    const p = await neuve({ heure: new Date('2027-01-25T03:58:00+01:00') });
    await pret(p);
    await p.getByText('Il est passé minuit : c\'est encore ma fiche de dimanche. Celle de lundi commence à 4 h.').waitFor();
    assert.deepEqual(await mesurer(p), []);
    // Le jour du cycle suit la fiche, et la fenêtre dit où l'on en est à la date du téléphone.
    await photo(p, '08-minuit');
    await bouton(p, 'Mon cycle, jour 12').click();
    await p.getByText('Aujourd\'hui, lundi 25 janvier, c\'est J13. Le premier jour, le 13 janvier, compte pour J1.').waitFor();
    await bouton(p, 'Premier jour aujourd\'hui, lundi 25').click();
    await bouton(p, 'Mon cycle, jour 12').click(); // noté pour lundi : la fiche de dimanche ne bouge pas
    await p.getByText('c\'est J1. Le premier jour, le 25 janvier, compte pour J1.').waitFor();
    await bouton(p, 'Enlever le 25 janvier').click();
    await p.fill('#humeur', 'Tardive');
    await ranger(p);
    await p.getByText('Celle de lundi commence à 4 h.').waitFor();
    await cacher(p, true);
    await p.clock.fastForward(90_000);
    await cacher(p, false);
    await titre(p, 'Ma 1re fiche est rangée');
    await cacher(p, true);
    await p.clock.fastForward(60_000);
    await cacher(p, false);
    await titre(p, '25 janvier');
    assert.equal(await p.inputValue('#humeur'), '');
    assert.equal(await p.locator('.minuit').count(), 0);
    await bouton(p, 'Mon cycle, jour 13').waitFor();
    return p;
  },

  async 'cinq mauvais codes : il faut patienter, même en rouvrant l\'appli'() {
    const p = await neuve();
    await creer(p);
    await titre(p, 'Je règle Lueur');
    await p.reload();
    for (let i = 0; i < 5; i++) {
      await p.fill('#code', 'mauvais code'); await bouton(p, 'Ouvrir').click();
      await p.getByText(i < 4 ? 'Ce n\'est pas ce code' : 'Trop d\'essais').waitFor();
      if (i < 4) await p.locator('#code:enabled').waitFor();
    }
    assert.equal(await p.locator('#code').isDisabled(), true);
    await p.reload();
    await p.getByText('Trop d\'essais').waitFor();
    await p.clock.fastForward(32_000);
    await p.locator('#code:enabled').waitFor();
    await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click();
    await titre(p, 'Je règle Lueur');
    return p;
  },

  async 'deux fenêtres ouvertes : aucune fiche ne se perd'() {
    const a = await neuve();
    await pret(a);
    await a.fill('#humeur', 'Première'); await attendreEnregistrement(a);
    const b = await neuve({ contexte: a.context(), heure: new Date('2027-01-25T21:00:00+01:00') });
    await b.fill('#code', CODE); await bouton(b, 'Ouvrir').click();
    await titre(b, '25 janvier');
    await b.fill('#humeur', 'Seconde'); await attendreEnregistrement(b);
    await a.fill('#bien', 'écrit après coup'); await attendreEnregistrement(a); // a ne connaît pas encore la fiche de b
    await b.reload();
    await b.fill('#code', CODE); await bouton(b, 'Ouvrir').click();
    await titre(b, '25 janvier');
    assert.equal(await b.inputValue('#humeur'), 'Seconde');
    await a.clock.setFixedTime(DIMANCHE); // l'heure est commune aux deux fenêtres du test
    await a.reload();
    await a.fill('#code', CODE); await bouton(a, 'Ouvrir').click();
    await titre(a, '24 janvier');
    assert.equal(await a.inputValue('#humeur'), 'Première');
    assert.equal(await a.inputValue('#bien'), 'écrit après coup');
    a.ennuis.push(...b.ennuis);
    return a;
  },

  async 'un texte qui ressemble à du code reste du texte'() {
    const p = await neuve();
    await pret(p);
    await p.fill('#humeur', '<b>x</b><img src=x>');
    await p.fill('#sommeil', '"><svg onload=1>');
    await p.fill('#bien', '<img src=x>'); await p.fill('#reponse', '</p><img src=x>');
    await bouton(p, 'Voir mon récap').click();
    await titre(p, '<b>x</b><img src=x>');
    assert.equal(await p.locator('.affiche-texte svg, main img').count(), 0);
    await finir(p);
    await p.locator('.recentes', { hasText: '<b>x</b><img src=x> · <img src=x>' }).waitFor();
    assert.equal(await p.locator('main img').count(), 0);
    return p;
  },

  async 'le cycle se note et se corrige depuis la fiche'() {
    const p = await neuve();
    await pret(p);
    await bouton(p, 'Mon cycle, jour 12').click();
    assert.deepEqual(await mesurer(p), []);
    await photo(p, '08-cycle');
    await p.getByText('Aujourd\'hui, dimanche 24 janvier, c\'est J12. Le premier jour, le 13 janvier, compte pour J1.').waitFor();
    await bouton(p, 'Premier jour aujourd\'hui, dimanche 24').click();
    await bouton(p, 'Mon cycle, jour 1').click();
    await bouton(p, 'C\'était hier, samedi 23').click(); // correction : remplace, sans ajouter
    await bouton(p, 'Mon cycle, jour 2').click();
    await bouton(p, 'Enlever le 23 janvier').click();
    await bouton(p, 'Mon cycle, jour 12').waitFor(); // le 13 janvier était resté noté
    // Le calendrier de l'iPhone annonce chaque jour touché : rien n'est noté avant le bouton.
    await bouton(p, 'Mon cycle, jour 12').click();
    await p.fill('#cycle-date', '2027-01-24'); await p.fill('#cycle-date', '2027-01-20');
    assert.deepEqual(await mesurer(p), []);
    await bouton(p, 'Noter le 20 janvier').click();
    await bouton(p, 'Mon cycle, jour 5').waitFor();
    // Dans les réglages, hésiter entre plusieurs dates ne laisse que la dernière.
    await bouton(p, 'Mes réglages').click();
    for (const le of ['2027-01-24', '2027-01-02', '2027-01-08']) await p.fill('#cycle-debut', le);
    await bouton(p, 'Revenir à ma fiche').click();
    await bouton(p, 'Mon cycle, jour 17').click();
    // Une fenêtre ouverte est cachée en arrière-plan, et ne reste pas par-dessus l'écran de verrouillage.
    await cacher(p, true);
    assert.equal(await p.locator('dialog h2').isVisible(), false);
    await p.clock.fastForward(121_000);
    await cacher(p, false);
    await titre(p, 'Lueur');
    assert.equal(await p.locator('dialog').count(), 0);
    return p;
  },

  async 'fiches abîmées : la copie de secours prend le relais, et reste intacte'() {
    const p = await neuve();
    await pret(p);
    await p.fill('#humeur', 'Rassurée'); await attendreEnregistrement(p);
    await p.reload(); await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click(); await titre(p, '24 janvier');
    await p.fill('#sommeil', 'court'); await attendreEnregistrement(p); // une 2e session : la 1re est mise de côté
    const abimer = (cles) => p.evaluate(async (cles) => {
      const db = await new Promise((ok) => { const r = indexedDB.open('lueur'); r.onsuccess = () => ok(r.result); });
      const s = db.transaction('coffre', 'readwrite').objectStore('coffre');
      for (const c of cles) await new Promise((ok) => { const r = s.get(c); r.onsuccess = () => { new Uint8Array(r.result.data)[5] ^= 1; s.put(r.result, c).onsuccess = ok; }; });
      db.close();
    }, cles);
    const rouvrir = async () => { await p.reload(); await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click(); };
    await abimer(['journal']);
    await rouvrir();
    await titre(p, '24 janvier');
    await p.getByText('j\'ai repris la copie de secours').waitFor();
    assert.equal(await p.inputValue('#humeur'), 'Rassurée');
    await p.fill('#bien', 'une tisane'); await attendreEnregistrement(p);
    await abimer(['journal']); // et si ça recommençait, la copie serait encore bonne
    await rouvrir();
    await titre(p, '24 janvier');
    assert.equal(await p.inputValue('#humeur'), 'Rassurée');
    await abimer(['journal-avant']); // « journal » est déjà abîmé : plus aucune copie lisible
    await rouvrir();
    await p.getByText('Rien n\'est effacé').waitFor();
    p.ennuis = p.ennuis.filter((x) => !x.includes('Journal illisible')); // l'erreur attendue
    return p;
  },

  async 'un journal créé par la toute première version s\'ouvre toujours'() {
    const { code, question, contenu } = JSON.parse(readFileSync(new URL('./journal-etape-1.json', import.meta.url), 'utf8'));
    const p = await neuve({ contenu });
    await entrerCode(p, code);
    await titre(p, '24 janvier');
    assert.match(await p.textContent('.puce'), /J12/);
    assert.equal(await section(p, 0).locator('.segments [aria-pressed=true]').textContent(), 'Lendemain');
    await bouton(p, 'Mes jours').click();
    await p.getByText('1 fiche depuis le début').waitFor();
    await bouton(p, 'Samedi 23 janvier, ouvrir ma fiche').click();
    const vu = await p.textContent('main');
    for (const t of ['Samedi 23 janvier · J11', 'Sereine', 'court', 'Énergie haute', '5\u202f240 pas', '50\u00a0cl', 'Un thé brûlant en silence', 'Jour de séance', 'Mollets', 'courbaturés', 'Orteil', 'sensible', question, 'une promenade au bord de l\'eau']) assert.ok(vu.includes(t), t);
    return p;
  },

  async 'mes jours : relire, passer d\'une fiche à l\'autre, revenir au même endroit'() {
    const p = await remplie();
    await bouton(p, 'Mes jours').click();
    await dans(p, 'Mes jours');
    await p.getByText('10 fiches depuis le début').waitFor();
    const mois = () => section(p, 1).locator('.mois h2').textContent();
    assert.equal(await mois(), 'Janvier 2027');
    assert.equal(await bouton(p, 'Mois suivant').isVisible(), false);
    // Une semaine à cheval sur deux mois compte entière, dans les deux.
    assert.equal(await p.getByText('Semaine complète').count(), 1);
    await bouton(p, 'Mois précédent').click();
    assert.equal(await mois(), 'Décembre 2026');
    assert.equal(await bouton(p, 'Mois précédent').isVisible(), false);
    assert.equal(await p.getByText('Semaine complète').count(), 1);
    await bouton(p, 'Mois suivant').click();
    // Le soleil dit l'énergie : haute le 9, pas notée le 12.
    const soleils = (nom) => bouton(p, nom).locator('.soleil').count();
    assert.equal(await soleils('Samedi 9 janvier, ouvrir ma fiche'), 1);
    assert.equal(await soleils('Mardi 12 janvier, ouvrir ma fiche'), 0);
    assert.equal(await bouton(p, 'Lundi 25 janvier, remplir ma fiche').count(), 0); // un jour à venir ne se touche pas
    // Relire depuis le calendrier.
    await bouton(p, 'Samedi 23 janvier, ouvrir ma fiche').click();
    await titre(p, 'Lasse');
    assert.equal(await p.locator('.citation').last().evaluate((e) => Math.round(e.offsetHeight / parseFloat(getComputedStyle(e).lineHeight))), 2); // les retours à la ligne sont gardés
    assert.equal(await p.getByText('Dernière fiche').isDisabled(), true);
    await bouton(p, 'Fiche d\'avant, 12 janvier').click();
    await titre(p, 'Ma fiche'); // aucune humeur ce jour-là
    await p.getByText('Une sieste').waitFor();
    assert.equal(await p.getByText('séance').count(), 0);
    await bouton(p, 'Fiche d\'avant, 9 janvier').click();
    await titre(p, 'Joyeuse');
    await bouton(p, 'Fiche d\'après, 12 janvier').click();
    await bouton(p, 'Fermer').click();
    await dans(p, 'Mes jours');
    // On revient au même mois, à la même hauteur.
    await bouton(p, 'Mois précédent').click();
    await defiler(p, 180);
    await bouton(p, 'Jeudi 31 décembre, ouvrir ma fiche').click();
    await bouton(p, 'Fermer').click();
    await p.waitForTimeout(200);
    assert.equal(await mois(), 'Décembre 2026');
    assert.equal(await section(p, 1).evaluate((e) => e.scrollTop), 180);
    await section(p, 1).locator('.recentes button').first().click();
    await titre(p, 'Lasse');
    return p;
  },

  async 'mes jours : remplir un jour passé, sans rien créer si je n\'écris rien'() {
    const p = await remplie();
    await bouton(p, 'Mes jours').click();
    await bouton(p, 'Vendredi 15 janvier, remplir ma fiche').click();
    await titre(p, '15 janvier');
    assert.equal((await p.locator('.puce').textContent()).trim(), 'J3');
    assert.equal(await p.locator('button.puce').count(), 0); // le cycle ne se note que depuis la fiche du jour
    assert.match(await p.textContent('main'), /la nuit d'avant/);
    assert.doesNotMatch(await p.textContent('.habitudes'), /aujourd'hui/);
    await bouton(p, 'Voir mon récap').click();
    await p.getByText('Un seul mot suffit').waitFor();
    await bouton(p, 'Fermer').click();
    await p.getByText('10 fiches depuis le début').waitFor();
    await bouton(p, 'Vendredi 15 janvier, remplir ma fiche').click();
    await p.fill('#humeur', 'douce');
    await bouton(p, 'Voir mon récap').click();
    await titre(p, 'Douce');
    await bouton(p, 'Fiche d\'avant, 12 janvier').waitFor();
    await bouton(p, 'Fermer').click();
    await p.getByText('11 fiches depuis le début').waitFor();
    await bouton(p, 'Vendredi 15 janvier, ouvrir ma fiche').waitFor();
    // Aujourd'hui se remplit dans sa section, et le calendrier suit.
    await bouton(p, 'Aujourd\'hui, dimanche 24 janvier, remplir ma fiche').click();
    await dans(p, 'Aujourd\'hui');
    await bouton(p, 'Haute').click();
    await p.getByText('12 fiches depuis le début').waitFor();
    await ranger(p);
    await titre(p, 'Ma 12e fiche est rangée');
    await bouton(p, 'Mes jours').click();
    await bouton(p, 'Aujourd\'hui, dimanche 24 janvier, ouvrir ma fiche').click();
    await titre(p, 'Ma fiche');
    await bouton(p, 'Modifier ma fiche').click(); await p.fill('#sommeil', 'long'); await bouton(p, 'Voir mon récap').click();
    await p.waitForTimeout(150); // moins que l'enregistrement automatique : « Voir mon récap » n'attend pas
    await p.reload(); await entrerCode(p);
    await titre(p, 'Ma 12e fiche est rangée');
    await bouton(p, 'Revoir mon récap').click();
    await p.getByText('long', { exact: true }).waitFor();
    return p;
  },

  async 'une zone que je ne suis plus garde son nom dans mes anciennes fiches'() {
    const p = await neuve();
    await pret(p);
    await p.getByLabel('Orteil', { exact: true }).fill('sensible');
    await ranger(p);
    await bouton(p, 'Mes réglages').click();
    await bouton(p, 'Orteil').click(); // je l'enlève
    await bouton(p, 'Revenir à ma fiche').click();
    await bouton(p, 'Revoir mon récap').click();
    assert.match(await p.textContent('.mots-corps'), /Orteilsensible/);
    await bouton(p, 'Modifier ma fiche').click();
    assert.equal(await p.getByLabel('Orteil', { exact: true }).count(), 0);
    await bouton(p, 'Fermer').click();
    await bouton(p, 'Mes réglages').click();
    assert.equal(await bouton(p, 'Orteil').getAttribute('aria-pressed'), 'false'); // elle reste proposée
    return p;
  },

  async 'habitudes : l\'eau se verse dans la fiche ou dans la section, c\'est la même'() {
    const p = await remplie();
    const eau = section(p, 2).locator('[data-habitude=eau]'), pas = section(p, 2).locator('[data-habitude=pas]'), fiche = section(p, 0);
    await fiche.locator('#humeur').fill('songeuse'); // pas encore enregistrée
    await bouton(p, 'Habitudes').click();
    await dans(p, 'Habitudes');
    assert.match(await eau.textContent(), /0\u00a0cl.*sur 50\u00a0cl aujourd'hui/);
    assert.equal(await eau.getByRole('button', { name: 'Dimanche 24 janvier' }).isDisabled(), true); // rien de noté : ni zéro, ni reproche
    await eau.getByRole('button', { name: '+ 25 cl' }).click();
    await eau.getByRole('button', { name: '+ 25 cl' }).click();
    await eau.getByText('sur 50\u00a0cl aujourd\'hui, c\'est fait').waitFor();
    assert.equal(await eau.getByRole('button', { name: 'Dimanche 24 janvier\u00a0: 50\u00a0cl' }).getAttribute('aria-pressed'), 'true');
    assert.match(await fiche.locator('.habitudes').textContent(), /50\u00a0cl/); // la fiche suit
    assert.equal(await fiche.locator('.tete .lac').count(), 1);
    assert.equal(await fiche.locator('#humeur').inputValue(), 'songeuse');
    await bouton(p, 'Aujourd\'hui').click();
    await fiche.getByRole('button', { name: '+ 25 cl' }).click(); // et dans l'autre sens
    await fiche.locator('#pas').fill('7300'); await fiche.locator('#pas').blur();
    await eau.getByText('75\u00a0cl', { exact: true }).first().waitFor();
    await pas.getByText('7\u202f300', { exact: true }).first().waitFor();
    // La fiche rangée se redessine aussi.
    await ranger(p);
    await bouton(p, 'Habitudes').click();
    for (let i = 0; i < 4; i++) await eau.getByRole('button', { name: 'Enlever 25 cl' }).click(); // jamais moins que zéro
    assert.match(await eau.textContent(), /0\u00a0cl.*sur 50/);
    assert.equal(await fiche.locator('.muette .lac').count(), 0);
    await attendreEnregistrement(p);
    await p.reload(); await entrerCode(p);
    await titre(p, 'Ma 11e fiche est rangée');
    await bouton(p, 'Revoir mon récap').click();
    await titre(p, 'Songeuse');
    await p.getByText('7\u202f300 pas').waitFor();
    return p;
  },

  async 'habitudes : un palier se propose, se décide et se change sans insister'() {
    const j = exemple();
    for (let d = 18; d <= 24; d++) j.fiches[`2027-01-${d}`] = { ...j.fiches[`2027-01-${d}`], eau: d === 20 ? 25 : 50, pas: d < 20 ? undefined : 6100, maj: 5 };
    const p = await remplie(j);
    const eau = section(p, 2).locator('[data-habitude=eau]'), pas = section(p, 2).locator('[data-habitude=pas]'), touche = (ou, nom) => ou.getByRole('button', { name: nom, exact: true }).click();
    await bouton(p, 'Habitudes').click();
    await eau.getByText('J\'ai tenu 50\u00a0cl 6 jours sur 7. J\'essaie 75\u00a0cl\u00a0?').waitFor();
    await touche(eau, 'J\'essaie');
    await eau.getByText('C\'est parti pour 75\u00a0cl, dès lundi. Je peux redescendre quand je veux.').waitFor();
    assert.match(await eau.textContent(), /sur 50\u00a0cl aujourd'hui/); // ce qui est fait aujourd'hui reste fait
    await touche(eau, 'Rester à 50\u00a0cl');
    await touche(eau, 'Pas encore');
    await eau.getByText('Je reste à 50\u00a0cl. La question reviendra plus tard, sans insister.').waitFor();
    // Les pas : une semaine entière en moyenne, et la question de la gêne.
    await pas.getByText('Ma moyenne de la semaine atteint 6\u202f000 pas. Si elle s\'est passée sans gêne, j\'essaie 7\u202f000\u00a0?').waitFor();
    await touche(pas, 'Changer de palier');
    assert.deepEqual(await mesurer(p), []);
    await photo(p, '10-palier');
    await p.locator('dialog').getByRole('button', { name: '8\u202f000' }).click();
    await pas.getByText('C\'est parti pour 8\u202f000 pas, dès lundi.').waitFor();
    await attendreEnregistrement(p);
    // Le lendemain, le nouveau palier compte, et l'eau n'est pas redemandée.
    await p.clock.setFixedTime(new Date('2027-01-25T21:00:00+01:00'));
    await p.reload(); await entrerCode(p);
    await bouton(p, 'Habitudes').click();
    await pas.getByText('Mon palier\u00a0: 8\u202f000 pas').waitFor();
    assert.equal(await p.locator('.proposition').filter({ visible: true }).count(), 0);
    await touche(pas, 'Changer de palier');
    await p.locator('dialog').getByRole('button', { name: '7\u202f000' }).click();
    await pas.getByText('Je redescends à 7\u202f000 pas, dès mardi. Je remonterai quand ce sera le moment.').waitFor();
    // Une semaine après « Pas encore », la question peut revenir.
    await attendreEnregistrement(p);
    await p.clock.setFixedTime(new Date('2027-01-31T21:00:00+01:00'));
    await p.reload(); await entrerCode(p);
    await bouton(p, 'Habitudes').click();
    for (const n of [27, 28, 29, 30]) { // je remplis des jours passés
      await bouton(p, 'Mes jours').click();
      await section(p, 1).getByRole('button', { name: new RegExp(` ${n} janvier, remplir`) }).click();
      await p.fill('#humeur', 'calme'); await bouton(p, '+ 25 cl').click(); await bouton(p, '+ 25 cl').click();
      await bouton(p, 'Voir mon récap').click(); await bouton(p, 'Fermer').click();
    }
    await bouton(p, 'Habitudes').click();
    assert.equal(await eau.getByRole('button', { name: 'J\'essaie' }).count(), 0); // 4 jours seulement
    await touche(eau, '+ 25 cl'); await touche(eau, '+ 25 cl');
    await eau.getByText('J\'ai tenu 50\u00a0cl 5 jours sur 7.').waitFor();
    return p;
  },

  async 'habitudes : les graphiques se touchent, par jour et par semaine, même après minuit'() {
    const j = exemple();
    for (let d = 11; d <= 24; d++) j.fiches[`2027-01-${d}`] = { ...j.fiches[`2027-01-${d}`], eau: d > 17 ? 75 : 50, pas: d * 100 + 4000, maj: 5 };
    j.fiches['2027-01-24'].eau = 25;
    j.reglages.eau.push({ le: '2027-01-18', v: 75 });
    const p = await remplie(j, { heure: new Date('2027-01-25T01:20:00+01:00') });
    const eau = section(p, 2).locator('[data-habitude=eau]'), pas = section(p, 2).locator('[data-habitude=pas]');
    await bouton(p, 'Habitudes').click();
    assert.match(await eau.textContent(), /sur 75\u00a0cl dimanche/); // il est lundi, 1 h 20 : « aujourd'hui » tromperait
    assert.deepEqual(await eau.locator('.graphe .nom').allTextContents(), ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']);
    const lu = (ou) => ou.locator('.graphe [aria-pressed=true]').getAttribute('aria-label');
    assert.equal(await lu(eau), 'Dimanche 24 janvier\u00a0: 25\u00a0cl');
    await eau.getByRole('button', { name: 'Mardi 19 janvier' }).click();
    assert.equal(await lu(eau), 'Mardi 19 janvier\u00a0: 75\u00a0cl');
    assert.equal(await eau.locator('.graphe em').filter({ visible: true }).textContent(), '75\u00a0cl');
    await eau.getByRole('button', { name: '+ 25 cl' }).click(); // verser ne change pas la barre que je regarde
    assert.equal(await lu(eau), 'Mardi 19 janvier\u00a0: 75\u00a0cl');
    await bouton(p, '4 semaines').click();
    assert.deepEqual(await eau.locator('.graphe .nom').allTextContents(), ['28 déc.', '4 janv.', '11 janv.', '18 janv.']);
    // L'eau d'une journée pas finie ne fait pas baisser la moyenne ; les jours vides non plus.
    assert.equal(await lu(eau), 'Moyenne de la semaine du 18 janvier\u00a0: 75\u00a0cl');
    assert.equal(await lu(pas), 'Moyenne de la semaine du 18 janvier\u00a0: 6\u202f100');
    assert.equal(await pas.getByRole('button', { name: 'Moyenne de la semaine du 4 janvier\u00a0: 6\u202f200' }).count(), 1); // un seul jour noté
    assert.equal(await eau.getByRole('button', { name: '28 décembre\u00a0: rien de noté' }).isDisabled(), true);
    const hauteurs = await eau.locator('.cible').evaluateAll((t) => t.map((e) => Math.round(e.getBoundingClientRect().top)));
    assert.ok(hauteurs[0] === hauteurs[2] && hauteurs[3] < hauteurs[2]); // le palier a changé la dernière semaine
    return p;
  },

  async 'la journée se finit par un verset, une seule fois, et je peux le relire'() {
    const avecFoi = () => { const j = exemple(); j.reglages.themes = ['envies', 'foi']; j.fiches['2027-01-24'] = { energie: 1, humeur: 'songeuse', eau: 50, pas: 5000, maj: 5 }; return j; };
    const p = await remplie(avecFoi(), { anime: true });
    const barre = () => p.locator('meta[name="theme-color"]').first().getAttribute('content'), jour = await barre();
    // Fermer le récap par la croix ne lance rien.
    await bouton(p, 'Voir mon récap').click(); await bouton(p, 'Fermer').click();
    await bouton(p, 'Finir par un verset').waitFor();
    assert.equal(await barre(), '#17223a'); // il fait nuit au-dessus de la fiche rangée…
    await bouton(p, 'Mes jours').click(); await dans(p, 'Mes jours');
    assert.equal(await barre(), jour); // … mais pas au-dessus du calendrier
    await bouton(p, 'Aujourd\'hui').click(); await dans(p, 'Aujourd\'hui');
    await bouton(p, 'Revoir mon récap').click();
    assert.equal(await p.getByRole('heading', { name: 'Mon verset' }).count(), 0);
    await bouton(p, 'C\'est tout pour ce soir').click();
    // Pendant que le soleil se couche, un toucher montre tout, et n'appuie sur rien.
    await p.locator('.soir.anime').waitFor();
    assert.equal(await p.locator('.astre').count(), 1);
    const b = await bouton(p, 'Amen').boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await p.locator('.soir:not(.anime)').waitFor();
    assert.equal(await barre(), '#17223a');
    const lire = async () => [await p.textContent('.reference'), (await p.locator('blockquote p').allTextContents()).join(' ')];
    const lu = await lire();
    assert.equal(lu[0], 'Matthieu 11.28'); // énergie basse : un verset de repos
    for (const t of ['Je dis merci à Dieu pour aujourd\'hui.', 'Je lui remets cette journée.', 'Je lui confie celle de demain.']) await p.getByText(t).waitFor();
    await bouton(p, 'Amen').click();
    await titre(p, 'Ma 11e fiche est rangée');
    await attendreEnregistrement(p);
    await p.reload(); await entrerCode(p);
    // Il ne revient pas tout seul, mais je peux le relire, et il reste dans le récap.
    await bouton(p, 'Revoir mon récap').click();
    await titre(p, 'Mon verset');
    await p.getByText('Matthieu 11.28').waitFor();
    await bouton(p, 'Modifier ma fiche').click(); await bouton(p, 'Haute').click(); await bouton(p, 'Voir mon récap').click();
    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, 'Ma 11e fiche est rangée');
    await bouton(p, 'Relire mon verset').click();
    assert.equal(await p.locator('.soir.anime').count(), 0);
    assert.deepEqual(await lire(), lu); // le même, même si ma fiche a changé
    await bouton(p, 'Amen').click();
    // On peut s'en passer.
    await bouton(p, 'Mes réglages').click();
    await bouton(p, 'Non merci').last().click();
    await bouton(p, 'Revenir à ma fiche').click();
    assert.equal(await p.getByText('verset').filter({ visible: true }).count(), 0);
    await bouton(p, 'Mes réglages').click();
    await p.locator('.mots button', { hasText: 'Foi' }).click(); // sans ce thème, la question ne se pose pas
    assert.equal(await p.getByText('Finir la journée par un verset').count(), 0);
    return p;
  },

  async 'le coucher de soleil va jusqu\'au bout tout seul'() {
    const j = exemple(); j.reglages.themes = ['foi']; j.fiches['2027-01-24'] = { energie: 3, bien: 'Un mot', maj: 5 };
    const p = await remplie(j, { anime: true });
    await bouton(p, 'Voir mon récap').click(); await bouton(p, 'C\'est tout pour ce soir').click();
    await p.locator('.soir.anime').waitFor();
    // L'horloge du test est figée : on fait avancer l'animation elle-même.
    const voir = (t) => p.evaluate((t) => { for (const a of document.querySelector('.soir').getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; } }, t);
    const opacite = (s) => p.locator(s).first().evaluate((e) => Number(getComputedStyle(e).opacity)), hautDe = (s) => p.locator(s).evaluate((e) => e.getBoundingClientRect().top);
    await voir(0);
    assert.deepEqual([await opacite('.ciel-nuit'), await opacite('.parole h1'), await opacite('.priere')], [0, 0, 0]);
    const depart = await hautDe('.astre');
    await photo(p, '11-soleil');
    await voir(2600); await photo(p, '11-crepuscule');
    assert.ok(await hautDe('.astre') > depart + 60);
    assert.ok(await opacite('.ciel-nuit') > 0.1);
    await p.evaluate(() => { for (const a of document.querySelector('.soir').getAnimations({ subtree: true })) if (a.effect.getComputedTiming().iterations === 1) a.finish(); });
    await p.locator('.soir:not(.anime)').waitFor();
    assert.deepEqual([await opacite('.ciel-nuit'), await opacite('.parole h1'), await opacite('.priere')], [1, 1, 1]);
    await p.waitForTimeout(100); await photo(p, '11-nuit');
    await bouton(p, 'Amen').click();
    await titre(p, 'Ma 11e fiche est rangée');
    return p;
  },

  async 'glisser le doigt fait passer d\'une section à l\'autre'() {
    const p = await remplie(exemple(), { anime: true });
    const hauteur = (k) => section(p, k).evaluate((e) => Math.round(e.scrollTop));
    await dans(p, 'Aujourd\'hui');
    await glisser(p, 330, 500, 0, -300); // de bas en haut : on lit la suite, sans changer de section
    await p.waitForTimeout(600);
    const lu = await hauteur(0);
    assert.ok(lu > 200);
    await dans(p, 'Aujourd\'hui');
    await glisser(p, 330, 500, -240, 0);
    await dans(p, 'Mes jours');
    await p.waitForTimeout(500);
    await glisser(p, 330, 500, 10, -200);
    await p.waitForTimeout(500);
    assert.ok(await hauteur(1) > 100);
    await glisser(p, 60, 500, 240, 0);
    await dans(p, 'Aujourd\'hui');
    assert.equal(await hauteur(0), lu); // chaque section garde sa place
    const cale = (x) => p.waitForFunction((x) => document.querySelector('.sections').scrollLeft === x, x); // l'animation finit pile sur une section
    await cale(0);
    await bouton(p, 'Mes jours').click();
    await cale(390);
    await p.setViewportSize({ width: 430, height: 932 }); // l'écran change de taille : on reste sur la même section
    await cale(430);
    await dans(p, 'Mes jours');
    return p;
  },

  async 'sauvegarde : du premier rappel jusqu\'au nouveau téléphone'() {
    const p = await remplie(exemple(), { avant: PARTAGE });
    await p.fill('#humeur', 'Sereine');
    await ranger(p);
    await p.getByText('Mes fiches n\'existent que dans ce téléphone.').waitFor();
    await photo(p, 'v1-rappel');
    await bouton(p, 'Faire une sauvegarde').click();
    await titre(p, 'D\'abord, mon code');
    await photo(p, 'v2-code');
    await p.fill('#code', 'pas le bon code'); await bouton(p, 'Préparer mon fichier').click();
    await p.getByText('Ce n\'est pas ce code').waitFor();
    await p.fill('#code', CODE); await bouton(p, 'Préparer mon fichier').click();
    await titre(p, 'Mon fichier est prêt');
    await p.getByText('Il contient 11 fiches, du 28 décembre au 24 janvier.').waitFor();
    await photo(p, 'v3-pret');
    // Fenêtre refermée : rien n'est noté, et on peut recommencer.
    await p.evaluate(() => { window.auPartage = 'refermer'; });
    await bouton(p, 'Enregistrer mon fichier').click();
    await p.getByText('Rien n\'a été enregistré').waitFor();
    await p.evaluate(() => { window.auPartage = null; });
    await bouton(p, 'Enregistrer mon fichier').click();
    await titre(p, 'C\'est fait');
    await photo(p, 'v4-fait');
    const [fichier, ...autres] = await p.evaluate(() => window.recus);
    assert.deepEqual([fichier.nom, fichier.donne, autres.length], ['Sauvegarde Lueur 2027-01-24.lueur', ['files'], 0]);
    for (const mot of ['Sereine', 'calme', 'terrasse', 'mollets', 'Mollets', '2027-01-09', 'fiches', 'envies', CODE]) assert.ok(!fichier.texte.includes(mot), `« ${mot} » est lisible dans la sauvegarde`);
    await bouton(p, 'Revenir').click();
    await titre(p, 'Ma 11e fiche est rangée');
    assert.equal(await p.locator('.rappel').count(), 0);

    // Les réglages disent où j'en suis, et on y revient au même endroit.
    await bouton(p, 'Mes réglages').click();
    await p.getByText('La dernière est du 24 janvier à 22 h 05. Toutes mes fiches y sont.').waitFor();
    await bouton(p, 'Faire une sauvegarde').click(); await titre(p, 'D\'abord, mon code'); await bouton(p, 'Fermer').click();
    assert.ok((await p.locator('.ma-sauvegarde').boundingBox()).y < 300, 'on revient à « Ma sauvegarde »');
    await photo(p, 'v5-reglages');
    await bouton(p, 'Revenir à ma fiche').click();
    await bouton(p, 'Modifier ma fiche').click();
    await p.clock.fastForward(5000);
    await p.fill('#humeur', 'Paisible'); await ranger(p);
    await bouton(p, 'Mes réglages').click();
    await p.getByText('Depuis, 1 fiche a changé.').waitFor();
    await attendreEnregistrement(p);
    // Un mois plus tard, le rappel revient tout seul, une fois ma fiche rangée.
    await p.clock.setFixedTime(new Date('2027-02-24T22:05:00+01:00'));
    await p.reload(); await entrerCode(p); await titre(p, '24 février');
    await p.fill('#humeur', 'Contente'); await bouton(p, 'Voir mon récap').click(); await bouton(p, 'C\'est tout pour ce soir').click();
    await p.getByText('Ma dernière sauvegarde a plus d\'un mois.').waitFor();
    await bouton(p, 'En faire une nouvelle').click(); await titre(p, 'D\'abord, mon code');

    // Un autre téléphone, vide : le fichier et le code suffisent.
    const q = await neuve({ visage: true });
    await bouton(q, 'J\'ai déjà une sauvegarde').click();
    await titre(q, 'Reprendre une sauvegarde');
    await photo(q, 'v6-choisir');
    await choisirFichier(q, 'une liste de courses', 'courses.txt');
    await q.getByText('Ce fichier n\'est pas une sauvegarde de Lueur.').waitFor();
    await choisirFichier(q, fichier.texte.slice(0, -300));
    await q.getByText('Ce fichier est abîmé ou incomplet.').waitFor();
    await choisirFichier(q, fichier.texte);
    await titre(q, 'Sauvegarde du 24 janvier à 22 h 05');
    await q.fill('#code', 'pas le bon code'); await bouton(q, 'Retrouver mes fiches').click();
    await q.getByText('Ce n\'est pas ce code').waitFor();
    assert.deepEqual((await contenuBrut(q)).cles, [], 'rien n\'est posé dans le téléphone tant que le fichier ne s\'ouvre pas');
    await photo(q, 'v7-ouvrir');
    await q.fill('#code', CODE); await bouton(q, 'Retrouver mes fiches').click();
    await titre(q, 'Ouvrir avec Face ID');
    await bouton(q, 'Activer Face ID').click();
    await titre(q, 'Ma 11e fiche est rangée');
    await q.getByText('J\'ai retrouvé 11 fiches.').waitFor();
    await photo(q, 'v8-retrouvees');
    await bouton(q, 'D\'accord').click();
    await bouton(q, 'Revoir mon récap').click(); await titre(q, 'Sereine'); await bouton(q, 'C\'est tout pour ce soir').click();
    await bouton(q, 'Mes jours').click(); await bouton(q, 'Samedi 9 janvier, ouvrir ma fiche').click();
    await q.getByText('Un repas en terrasse').waitFor(); await q.getByText('souples').waitFor();
    await bouton(q, 'Fermer').click(); await bouton(q, 'Aujourd\'hui').click(); await bouton(q, 'Mes réglages').click();
    await q.getByText('La dernière est du 24 janvier à 22 h 05. Toutes mes fiches y sont.').waitFor();
    assert.equal(await bouton(q, 'Mollets').getAttribute('aria-pressed'), 'true');
    const brut = await contenuBrut(q);
    for (const mot of ['Sereine', 'terrasse', 'Mollets', '2027-01', CODE]) assert.ok(!brut.texte.includes(mot), `« ${mot} » est lisible dans le téléphone`);
    await q.reload(); await titre(q, 'Ma 11e fiche est rangée'); // Face ID ouvre le journal retrouvé
    p.ennuis.push(...q.ennuis);
    await q.context().close();
    return p;
  },

  async 'sauvegarde : la reprendre dans un journal qui existe déjà ne lui enlève rien'() {
    const copie = exemple(), j = journalNeuf('2027-01-20');
    copie.fiches['2027-01-23'].maj = 9;
    const texte = await faireSauvegarde(copie, 'mon ancien code', new Date('2027-01-23T22:30:00+01:00'), 1000);
    Object.assign(j.reglages, { prets: true, themes: ['corps'], maj: 1 });
    j.fiches = { '2027-01-09': { humeur: 'changée', maj: 7 }, '2027-01-12': { ...copie.fiches['2027-01-12'] }, '2027-01-22': { humeur: 'locale', maj: 5 }, '2027-01-23': { humeur: 'vieille', maj: 5 } };
    const p = await remplie(j);
    const reprendre = async () => {
      await bouton(p, 'Mes réglages').click(); await bouton(p, 'Reprendre une sauvegarde').click();
      await choisirFichier(p, texte); await titre(p, 'Sauvegarde du 23 janvier à 22 h 30');
      await p.fill('#code', 'mon ancien code'); await bouton(p, 'Ouvrir cette sauvegarde').click();
      await p.getByText('Elle s\'ouvre bien. Elle contient 10 jours, du 28 décembre au 23 janvier.').waitFor();
    };
    const humeur = async (nom, attendue) => { await bouton(p, 'Mes jours').click(); await bouton(p, `${nom}, ouvrir ma fiche`).click(); await titre(p, attendue); await bouton(p, 'Fermer').click(); await dans(p, 'Mes jours'); await bouton(p, 'Aujourd\'hui').click(); await dans(p, 'Aujourd\'hui'); };
    await reprendre();
    await p.getByText('7 jours ne sont pas dans ce téléphone : je les retrouve.').waitFor();
    await p.getByText('1 jour est plus récent dans la sauvegarde : je le reprends.').waitFor();
    await p.getByText('1 jour a changé ici depuis : je garde ce qui est dans ce téléphone.').waitFor();
    assert.deepEqual(await mesurer(p), []);
    await photo(p, 'v9-comparer');
    await bouton(p, 'Reprendre ces 8 jours').click();
    await p.getByText('8 jours sont revenus dans mon journal.').waitFor();
    await photo(p, 'v9b-revenus');
    await bouton(p, 'Revenir').click(); await bouton(p, 'Revenir à ma fiche').click();
    await p.reload(); await entrerCode(p); await titre(p, '24 janvier');
    await humeur('Samedi 9 janvier', 'Changée'); await humeur('Vendredi 22 janvier', 'Locale'); await humeur('Samedi 23 janvier', 'Lasse');
    // Le même fichier une deuxième fois : il ne reste que le jour changé ici, à reprendre si je le demande.
    await reprendre();
    assert.equal(await bouton(p, 'Revenir').isVisible(), true);
    await p.getByText('Reprendre plutôt celui de la sauvegarde').click();
    await bouton(p, 'Reprendre ce jour').click();
    await p.getByText('1 jour est revenu dans mon journal.').waitFor();
    await bouton(p, 'Revenir').click(); await bouton(p, 'Revenir à ma fiche').click();
    await humeur('Samedi 9 janvier', 'Joyeuse');
    await reprendre();
    await p.getByText('Tout ce qu\'elle contient est déjà dans ce téléphone.').waitFor();
    assert.equal(await p.getByRole('button', { name: /^Reprendre/ }).count(), 0);
    await photo(p, 'v9c-rien-a-faire');
    await bouton(p, 'Revenir').click();
    assert.match(await p.locator('.mots').nth(2).textContent(), /1\. Corps/, 'mes réglages n\'ont pas bougé');
    return p;
  },

  async 'sauvegarde : code oublié, Face ID permet d\'en choisir un autre'() {
    const p = await neuve({ visage: true, avant: `(${PARTAGE})(); const vrai = navigator.credentials.get.bind(navigator.credentials); navigator.credentials.get = async (o) => { if (window.visage === 'non') throw new DOMException('refus', 'NotAllowedError'); return vrai(o); };` });
    await creer(p); await titre(p, 'Ouvrir avec Face ID'); await bouton(p, 'Activer Face ID').click();
    await titre(p, 'Je règle Lueur'); await bouton(p, 'C\'est prêt').click(); await titre(p, '24 janvier');
    await p.fill('#humeur', 'Tranquille');
    await bouton(p, 'Mes réglages').click(); await bouton(p, 'Faire une sauvegarde').click();
    await p.evaluate(() => { window.visage = 'non'; });
    await bouton(p, 'Je ne m\'en souviens plus').click();
    await p.getByText('Face ID n\'a pas marché cette fois.').waitFor();
    await p.fill('#code-1', 'un code tout neuf'); await p.fill('#code-2', 'un code tout neuf'); await bouton(p, 'Garder ce nouveau code').click();
    await p.getByText('Le code actuel n\'est pas le bon.').waitFor(); // sans Face ID ni code, rien ne change
    await p.evaluate(() => { window.visage = 'oui'; });
    await bouton(p, 'Je ne m\'en souviens plus').click();
    await p.getByText('C\'est bien moi.').waitFor();
    assert.equal(await p.locator('#code-actuel').isVisible(), false);
    assert.deepEqual(await mesurer(p), []);
    await photo(p, 'v10-nouveau-code');
    await bouton(p, 'Garder ce nouveau code').click();
    await titre(p, 'Mon fichier est prêt');
    await bouton(p, 'Enregistrer mon fichier').click(); await titre(p, 'C\'est fait');
    const [{ texte }] = await p.evaluate(() => window.recus), f = await lireSauvegarde(texte);
    assert.equal(await ouvrirSauvegarde(f, CODE), null);
    assert.equal((await ouvrirSauvegarde(f, 'un code tout neuf')).fiches['2027-01-24'].humeur, 'Tranquille');
    await bouton(p, 'Revenir').click(); await bouton(p, 'Refermer maintenant').click();
    await entrerCode(p, 'un code tout neuf'); await titre(p, '24 janvier');
    return p;
  },

  async 'sauvegarde : sans fenêtre de partage, ou si elle ne s\'ouvre pas, le fichier se télécharge'() {
    const p = await remplie();
    const telecharge = async (nom) => {
      const [t] = await Promise.all([p.waitForEvent('download'), bouton(p, nom).click()]);
      assert.equal(t.suggestedFilename(), 'Sauvegarde Lueur 2027-01-24.lueur');
      assert.equal(Object.keys((await ouvrirSauvegarde(await lireSauvegarde(readFileSync(await t.path(), 'utf8')), CODE)).fiches).length, 10);
      await titre(p, 'C\'est fait');
    };
    const preparer = async () => {
      await bouton(p, 'Mes réglages').click(); await bouton(p, 'Faire une sauvegarde').click();
      await p.fill('#code', CODE); await bouton(p, 'Préparer mon fichier').click(); await titre(p, 'Mon fichier est prêt');
    };
    await p.evaluate(() => { navigator.canShare = () => false; });
    await preparer();
    await p.getByText('Il arrivera dans mes téléchargements.').waitFor();
    await telecharge('Enregistrer mon fichier');
    await bouton(p, 'Revenir').click(); await bouton(p, 'Revenir à ma fiche').click();
    await p.evaluate(PARTAGE); await p.evaluate(() => { window.auPartage = 'panne'; });
    await preparer();
    assert.equal(await bouton(p, 'Le télécharger').count(), 0);
    await bouton(p, 'Enregistrer mon fichier').click();
    await p.getByText('Mon iPhone n\'a pas ouvert sa fenêtre.').waitFor();
    await telecharge('Le télécharger');
    return p;
  },

  async 'sauvegarde : la fenêtre de l\'iPhone ne fait pas refermer le journal, sauf si elle traîne'() {
    const j = exemple(); j.reglages.verrou = 0; // refermé aussitôt
    const p = await remplie(j, { avant: PARTAGE });
    const jusquAuPartage = async () => {
      await bouton(p, 'Mes réglages').click(); await bouton(p, 'Faire une sauvegarde').click();
      await p.fill('#code', CODE); await bouton(p, 'Préparer mon fichier').click(); await titre(p, 'Mon fichier est prêt');
      await p.evaluate(() => { window.auPartage = 'attendre'; });
      await bouton(p, 'Enregistrer mon fichier').click();
    };
    await jusquAuPartage();
    await cacher(p, true); await p.clock.fastForward(60_000); await cacher(p, false);
    await titre(p, 'Mon fichier est prêt');
    await p.evaluate(() => window.finirPartage()); await titre(p, 'C\'est fait');
    await bouton(p, 'Revenir').click(); await p.getByText('Toutes mes fiches y sont.').waitFor(); await bouton(p, 'Revenir à ma fiche').click();
    await jusquAuPartage();
    await cacher(p, true); await p.clock.fastForward(301_000); await cacher(p, false);
    await titre(p, 'Lueur');
    await p.evaluate(() => window.finirPartage()); // elle finit après coup : rien ne se rouvre, rien ne plante
    await p.waitForTimeout(300);
    assert.equal(await p.locator('#code').isVisible(), true);
    // Et sans fenêtre ouverte, le réglage « aussitôt » vaut toujours.
    await entrerCode(p); await p.locator('.accueil').waitFor();
    await cacher(p, true); await cacher(p, false); await titre(p, 'Lueur');
    return p;
  },

  async 'le voile se lève dès que le doigt part du bas de l\'écran'() {
    const p = await neuve();
    await titre(p, 'Mon code');
    const touche = await doigt(p), voile = p.locator('#voile'), bas = 838;
    await touche('touchStart', bas); await touche('touchMove', 700); await touche('touchCancel');
    assert.equal(await voile.isVisible(), false); // rien à cacher tant que le journal est fermé
    await pret(p);
    await p.fill('#humeur', 'Secrète');
    // Pendant que j'écris, rien ne se lève.
    await touche('touchStart', bas); await touche('touchMove', 800);
    assert.equal(await voile.isVisible(), false);
    await touche('touchEnd');
    await p.locator('#humeur').blur();
    // Un geste qui commence plus haut ne change rien.
    await touche('touchStart', 600); await touche('touchMove', 400);
    assert.equal(await voile.isVisible(), false);
    await touche('touchEnd');
    // Le doigt part du bas, puis se relève dans l'appli : le voile ne fait que passer.
    await touche('touchStart', bas); assert.equal(await voile.isVisible(), false);
    await touche('touchMove', 800); assert.equal(await voile.isVisible(), true);
    await touche('touchEnd'); assert.equal(await voile.isVisible(), false);
    // L'iPhone prend le geste : le voile reste, puis disparaît au retour dans l'appli.
    await touche('touchStart', bas); await touche('touchMove', 800); await touche('touchCancel');
    assert.equal(await voile.isVisible(), true);
    await photo(p, '09-voile');
    await cacher(p, true); assert.equal(await voile.isVisible(), true);
    await cacher(p, false); assert.equal(await voile.isVisible(), false);
    // L'iPhone prend le geste mais on reste dans l'appli : un toucher suffit, et il n'appuie sur rien d'autre.
    await touche('touchStart', bas); await touche('touchCancel');
    assert.equal(await voile.isVisible(), true);
    await defiler(p, 0);
    const b = await bouton(p, 'Haute').boundingBox();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await voile.waitFor({ state: 'hidden' });
    assert.equal(await bouton(p, 'Haute').getAttribute('aria-pressed'), 'false');
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    assert.equal(await bouton(p, 'Haute').getAttribute('aria-pressed'), 'true');
    // L'iPhone prend le geste sans rien en dire : au bout d'un moment, un toucher suffit aussi.
    await p.evaluate((bas) => {
      const t = (y) => ({ bubbles: true, touches: [new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y })] });
      document.body.dispatchEvent(new TouchEvent('touchstart', t(bas))); document.body.dispatchEvent(new TouchEvent('touchmove', t(780)));
    }, bas);
    assert.equal(await voile.isVisible(), true);
    await p.locator('#voile[data-reste]').waitFor();
    await p.getByText('Je touche pour revenir').waitFor();
    await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await voile.waitFor({ state: 'hidden' });
    assert.equal(await bouton(p, 'Haute').getAttribute('aria-pressed'), 'true');
    // Les noms des sections, tout en bas, se touchent toujours.
    await p.touchscreen.tap(195, 806);
    await dans(p, 'Mes jours');
    assert.equal(await p.inputValue('#humeur'), 'Secrète');
    return p;
  },
};
/** La question affichée, telle qu'elle est écrite dans questions.ts. */
const questionPosee = async (p) => retrouver((await p.textContent('#question')).replaceAll('\u00a0', ' '));
Object.assign(essais, {
  'écriture : l\'étape suivante se propose, puis des questions ouvertes': async () => {
    const p = await remplie(quiEcrit(10), {});
    const carte = p.locator('.fin .proposition');
    await p.getByText('J\'ai déjà écrit 10 textes. J\'essaie quelques lignes\u00a0?').waitFor();
    assert.equal((await questionPosee(p)).etape, 1);
    assert.equal(await p.locator('#piste').isVisible(), false);
    assert.equal(await p.getByRole('button', { name: /^Plutôt/ }).isVisible(), false);
    await carte.scrollIntoViewIfNeeded(); await defiler(p, 9999); await photo(p, 'e1-proposition');
    await bouton(p, 'J\'essaie').click();
    await p.getByText('C\'est parti pour quelques lignes. Je peux revenir en arrière dans mes réglages.').waitFor();
    const q = await questionPosee(p);
    assert.equal(q.etape, 2); assert.equal(q.theme, 'corps'); // un dimanche : le quatrième thème
    assert.equal((await p.textContent('#piste')).replaceAll('\u00a0', ' '), q.piste);
    assert.match(await p.textContent('.fin .aide'), /^Facultatif. Deux ou trois phrases, c'est déjà bien/);
    await defiler(p, 9999); await photo(p, 'e2-lignes');
    // Un soir fatigué : une phrase à compléter, sans rien changer à mon étape.
    await bouton(p, 'Plutôt une phrase à compléter').click();
    assert.equal((await questionPosee(p)).etape, 1); assert.equal(await p.locator('#piste').isVisible(), false);
    await p.fill('#reponse', 'Première ligne.\nDeuxième ligne.\n\nUn autre paragraphe, un peu plus long que les autres pour qu\'il passe à la ligne et que le texte dépasse cent quarante signes en tout.');
    // Ce que j'ai écrit reste, même si je change de question.
    await bouton(p, 'Plutôt quelques lignes').click();
    assert.equal((await questionPosee(p)).texte, q.texte);
    await bouton(p, 'Une autre question').click();
    const gardee = await questionPosee(p);
    assert.equal(gardee.etape, 2); assert.notEqual(gardee.texte, q.texte);
    assert.match(await p.inputValue('#reponse'), /^Première ligne\.\nDeuxième/);
    await attendreEnregistrement(p);
    await p.reload(); await entrerCode(p); await titre(p, '24 janvier');
    assert.equal((await questionPosee(p)).texte, gardee.texte);
    assert.equal(await p.locator('.fin .proposition').isVisible(), false);
    // Le champ montre tout ce que j'ai écrit, sans défiler dedans.
    assert.ok(await p.locator('#reponse').evaluate((e) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(e.scrollHeight <= e.clientHeight + 1))))));
    await defiler(p, 9999); await photo(p, 'e3-ecrit');
    await bouton(p, 'Voir mon récap').click();
    const lu = p.locator('.recap .nuit .citation');
    assert.match(await lu.innerText(), /^Première ligne\.\nDeuxième ligne\.\n\nUn autre/);
    await defiler(p, 9999); await photo(p, 'e4-recap');
    await finir(p);
    // Dans les réglages, je choisis moi-même. Le texte de ce soir garde sa question.
    await bouton(p, 'Mes réglages').click();
    const mien = (n) => p.locator('.option').getByRole('button', { name: n, exact: true });
    assert.equal(await mien('Quelques lignes').getAttribute('aria-pressed'), 'true');
    await mien('Une question ouverte').scrollIntoViewIfNeeded(); await photo(p, 'e5-reglages');
    await mien('Une question ouverte').click();
    await bouton(p, 'Revenir à ma fiche').click(); await bouton(p, 'Modifier ma fiche').click();
    assert.equal((await questionPosee(p)).texte, gardee.texte);
    await attendreEnregistrement(p);
    // Le lendemain : une question ouverte, avec de quoi se lancer.
    await p.clock.setFixedTime(new Date('2027-01-25T22:05:00+01:00'));
    await p.reload(); await entrerCode(p); await titre(p, '25 janvier');
    const ouverte = await questionPosee(p);
    assert.equal(ouverte.etape, 3); assert.equal(ouverte.theme, 'foi');
    assert.equal(await p.textContent('#piste'), `Pour commencer\u00a0: «\u00a0${ouverte.piste}\u00a0»`);
    assert.equal(await p.locator('.fin .proposition').isVisible(), false);
    await defiler(p, 9999); await photo(p, 'e6-ouverte');
    await bouton(p, 'Plutôt une phrase à compléter').click(); assert.equal((await questionPosee(p)).etape, 1);
    await bouton(p, 'Plutôt une question ouverte').click(); assert.equal((await questionPosee(p)).texte, ouverte.texte);
    return p;
  },
  'écriture : « Pas encore » laisse la question tranquille': async () => {
    const p = await remplie(quiEcrit(10), {});
    // Un jour passé n'est pas le moment d'en parler.
    await bouton(p, 'Mes jours').click(); await bouton(p, 'Vendredi 22 janvier, remplir ma fiche').click();
    await p.locator('main:not(.sections > *) #question, main #question').first().waitFor();
    assert.equal(await p.locator('main .proposition:visible').count(), 0);
    await bouton(p, 'Fermer').click();
    await bouton(p, 'Aujourd\'hui').click();
    await bouton(p, 'Pas encore').click();
    await p.getByText('Je continue comme ça. La question reviendra plus tard, sans insister.').waitFor();
    assert.equal((await questionPosee(p)).etape, 1);
    await attendreEnregistrement(p);
    await p.clock.setFixedTime(new Date('2027-01-25T22:05:00+01:00'));
    await p.reload(); await entrerCode(p); await titre(p, '25 janvier');
    assert.equal(await p.locator('.fin .proposition').isVisible(), false);
    assert.equal((await questionPosee(p)).etape, 1);
    // Sans thème, une question libre, et pas d'étape à choisir.
    await bouton(p, 'Mes réglages').click();
    for (const t of ['Foi', 'Émotions', 'Envies et projets', 'Corps']) await p.locator('.mots button', { hasText: t }).click();
    assert.equal(await p.getByText('Ma question du soir').count(), 0);
    await bouton(p, 'Revenir à ma fiche').click();
    assert.equal(await p.textContent('#question'), 'Ce soir, j\'ai envie d\'écrire…');
    assert.equal(await bouton(p, 'Une autre question').isVisible(), false);
    return p;
  },
});
Object.assign(essais, {
  'écriture : énergie basse, une phrase suffit': async () => {
    const j = quiEcrit(12);
    j.reglages.ecriture = { etape: 2, prochain: 12 }; // l'étape 3 est prête à se proposer
    const p = await remplie(j, {}), carte = p.locator('.fin .proposition'), aide = p.locator('.fin .aide').first();
    assert.equal((await questionPosee(p)).etape, 2); assert.equal(await carte.isVisible(), true);
    await bouton(p, 'Moyenne').click(); assert.equal((await questionPosee(p)).etape, 2);
    const q = await questionPosee(p);
    // Un soir de fatigue : une phrase à compléter, et on ne me propose rien de plus.
    await bouton(p, 'Basse').click();
    assert.equal((await questionPosee(p)).etape, 1); assert.equal(await carte.isVisible(), false); assert.equal(await p.locator('#piste').isVisible(), false);
    assert.equal(await aide.textContent(), 'Facultatif. Énergie basse\u00a0: une phrase suffit.');
    await defiler(p, 9999); await photo(p, 'f1-energie-basse');
    // Je me suis trompée de soleil : tout revient.
    await bouton(p, 'Haute').click(); assert.equal((await questionPosee(p)).texte, q.texte); assert.equal(await carte.isVisible(), true);
    await bouton(p, 'Basse').click();
    // Mais si je préfère quelques lignes, c'est moi qui décide.
    await bouton(p, 'Plutôt quelques lignes').click(); assert.equal((await questionPosee(p)).texte, q.texte);
    assert.match(await aide.textContent(), /Deux ou trois phrases/);
    await bouton(p, 'Moyenne').click(); await bouton(p, 'Basse').click(); assert.equal((await questionPosee(p)).texte, q.texte);
    await bouton(p, 'Plutôt une phrase à compléter').click();
    // Ce que j'ai commencé garde sa question, même si je change d'énergie ensuite.
    const simple = await questionPosee(p);
    assert.equal(simple.etape, 1);
    await p.fill('#reponse', 'un exemple');
    await bouton(p, 'Haute').click(); assert.equal((await questionPosee(p)).texte, simple.texte);
    await attendreEnregistrement(p); await p.reload(); await entrerCode(p); await titre(p, '24 janvier');
    assert.equal((await questionPosee(p)).texte, simple.texte);
    // Mon étape, elle, n'a pas bougé.
    await p.clock.setFixedTime(new Date('2027-01-25T22:05:00+01:00')); await p.reload(); await entrerCode(p); await titre(p, '25 janvier');
    assert.equal((await questionPosee(p)).etape, 2);
    return p;
  },
  'supprimer la fiche du jour, puis la refaire': async () => {
    const p = await remplie(quiEcrit(3), {});
    const supprimer = bouton(p, 'Supprimer cette fiche'), fenetre = p.locator('.fenetre');
    assert.equal(await supprimer.isVisible(), false); // rien à supprimer
    await bouton(section(p, 0), '+ 25 cl').click(); assert.equal(await supprimer.isVisible(), false); // de l'eau seule ne fait pas une fiche
    await bouton(p, 'Moyenne').click(); assert.equal(await supprimer.isVisible(), true);
    await p.fill('#humeur', 'Essayée'); await p.fill('#bien', 'Un texte pour voir'); await p.fill('#reponse', 'encore un essai'); await p.fill('#pas', '4200'); await p.locator('#pas').blur();
    await bouton(p, 'Voir mon récap').click(); await titre(p, 'Essayée');
    await bouton(p, 'C\'est tout pour ce soir').click(); await titre(p, 'C\'est fini pour aujourd\'hui'); await bouton(p, 'Amen').click();
    const n = Number((await p.locator('.muette ~ .fin h2').textContent()).match(/\d+/)[0]);
    // Je change d'avis : rien ne bouge.
    await bouton(p, 'Modifier ma fiche').click(); await defiler(p, 9999); await photo(p, 'f2-supprimer'); await supprimer.click();
    await titre(p, 'Supprimer cette fiche\u00a0?');
    assert.match(await fenetre.textContent(), /pour le 24 janvier s'efface/);
    await fenetre.getByLabel('Garder mon eau (25\u00a0cl) et mes pas (4\u202f200)').waitFor(); await photo(p, 'f3-fenetre');
    await bouton(p, 'La garder').click(); assert.equal(await fenetre.count(), 0); assert.equal(await p.inputValue('#humeur'), 'Essayée');
    // Je la supprime : une fiche vide, avec l'eau et les pas de la journée.
    await supprimer.click(); await bouton(p, 'Supprimer ma fiche').click();
    await titre(p, '24 janvier'); assert.equal(await fenetre.count(), 0);
    for (const id of ['humeur', 'sommeil', 'bien', 'reponse']) assert.equal(await p.inputValue('#' + id), '', id);
    assert.equal(await bouton(p, 'Moyenne').getAttribute('aria-pressed'), 'false'); assert.equal(await supprimer.isVisible(), false);
    assert.equal(await p.inputValue('#pas'), '4\u202f200'); assert.match(await p.locator('.habitudes').textContent(), /25\u00a0cl/);
    assert.equal(await section(p, 0).evaluate((e) => e.scrollTop), 0);
    await bouton(p, 'Mes jours').click(); await bouton(p, 'Aujourd\'hui, dimanche 24 janvier, remplir ma fiche').waitFor();
    await attendreEnregistrement(p); await p.reload(); await entrerCode(p); await titre(p, '24 janvier');
    assert.equal(await p.inputValue('#humeur'), '');
    // Je la refais, et la fin de journée se rejoue.
    await bouton(p, 'Haute').click(); await p.fill('#humeur', 'Posée'); await bouton(p, 'Voir mon récap').click(); await titre(p, 'Posée');
    assert.equal(await p.getByText('Mon verset').count(), 0);
    await bouton(p, 'C\'est tout pour ce soir').click(); await titre(p, 'C\'est fini pour aujourd\'hui'); await bouton(p, 'Amen').click();
    await titre(p, `Ma ${n}e fiche est rangée`);
    // Sans garder l'eau ni les pas.
    await bouton(p, 'Modifier ma fiche').click(); await supprimer.click(); await fenetre.locator('input').uncheck(); await bouton(p, 'Supprimer ma fiche').click();
    assert.equal(await p.inputValue('#pas'), ''); assert.match(await p.locator('.habitudes').textContent(), /0\u00a0cl/);
    // Un autre jour se supprime aussi, et je reviens au calendrier.
    await bouton(p, 'Mes jours').click(); await bouton(p, 'Samedi 9 janvier, ouvrir ma fiche').click(); await bouton(p, 'Modifier ma fiche').click();
    await supprimer.click(); assert.match(await fenetre.textContent(), /pour le 9 janvier s'efface/); await bouton(p, 'Supprimer ma fiche').click();
    await dans(p, 'Mes jours'); await bouton(p, 'Samedi 9 janvier, remplir ma fiche').waitFor();
    return p;
  },
  'supprimer une fiche : elle ne revient pas d\'une autre fenêtre': async () => {
    const p = await remplie(quiEcrit(3), {});
    await bouton(p, 'Moyenne').click(); await attendreEnregistrement(p); await etRanger(p, () => p.fill('#humeur', 'Essayée'));
    const q = await neuve({ contexte: p.context() }); await entrerCode(q); await titre(q, '24 janvier'); assert.equal(await q.inputValue('#humeur'), 'Essayée');
    // Ouvrir l'autre fenêtre a remis l'horloge du test en arrière : le dernier changement gagne quand même.
    await bouton(p, 'Supprimer cette fiche').click(); await etRanger(p, () => bouton(p, 'Supprimer ma fiche').click());
    // L'autre fenêtre, qui la connaît encore, enregistre autre chose.
    await bouton(q, 'Mes réglages').click(); await etRanger(q, () => bouton(q, '5 min').click());
    await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await p.inputValue('#humeur'), '');
    assert.deepEqual(q.ennuis, []);
    return p;
  },
});
for (const [l, ht, sombre] of [[320, 568, false], [375, 667, true], [390, 844, true], [430, 932, false]]) {
  essais[`écriture, toutes les questions : ${l} px${sombre ? ', la nuit' : ''}`] = async () => {
    const p = await remplie(quiEcrit(10), { l, ht, sombre });
    assert.deepEqual(await mesurer(p), []); await defiler(p, 9999); await photo(p, `e${l}-1-carte`);
    await bouton(p, 'J\'essaie').click(); await defiler(p, 9999); await photo(p, `e${l}-2-lignes`);
    for (const e of [2, 3]) {
      const vues = new Set(), n = Object.values(QUESTIONS[e]).flat().length;
      let haute = 0;
      for (let k = 0; k < n; k++) {
        const q = await questionPosee(p);
        assert.equal(q.etape, e); vues.add(q.texte);
        assert.deepEqual(await mesurer(p), [], q.texte);
        const h = await p.locator('.fin').evaluate((x) => x.scrollHeight);
        if (h > haute) { haute = h; await defiler(p, 9999); await photo(p, `e${l}-${e}-haute`); }
        await bouton(p, 'Une autre question').click();
      }
      assert.equal(vues.size, n); // on fait le tour sans en voir deux fois la même
      if (e === 3) break;
      await bouton(p, 'Mes réglages').click(); await p.locator('.option').getByRole('button', { name: 'Une question ouverte', exact: true }).click();
      assert.deepEqual(await mesurer(p), []); await photo(p, `e${l}-reglages`);
      await bouton(p, 'Revenir à ma fiche').click();
    }
    await bouton(p, 'Basse').click(); await bouton(section(p, 0), '+ 25 cl').click(); await p.fill('#pas', '12500'); assert.deepEqual(await mesurer(p), []);
    await defiler(p, 9999); await photo(p, `e${l}-4-basse`);
    await bouton(p, 'Supprimer cette fiche').click(); assert.deepEqual(await mesurer(p), []); await photo(p, `e${l}-5-supprimer`);
    return p;
  };
  essais[`tailles : ${l} px${sombre ? ', la nuit' : ''}`] = async () => {
    const p = await neuve({ l, ht, sombre });
    const s = (n) => photo(p, `t${l}-${n}`);
    const juste = async (n) => { assert.deepEqual(await mesurer(p), [], n); await s(n); };
    await titre(p, 'Mon code'); await juste('1-code');
    await creer(p); await titre(p, 'Je règle Lueur'); assert.deepEqual(await mesurer(p), []);
    await regler(p); await juste('2-reglages');
    await defiler(p, 9999); await s('2b-reglages');
    await bouton(p, 'C\'est prêt').click(); await titre(p, '24 janvier'); await juste('3-fiche');
    await p.fill('#humeur', 'Reconnaissante'); await bouton(p, 'Haute').click(); await p.fill('#sommeil', 'interminablement'); await p.fill('#zone-mollets', 'inconfortables'); await p.fill('#zone-coude', 'raide');
    await p.fill('#bien', 'Un mot'); await p.fill('#reponse', 'Une phrase un peu plus longue que les autres, pour voir. '.repeat(4));
    for (const y of [620, 1300, 9999]) { await defiler(p, y); await s(`4-fiche-${y}`); }
    await bouton(p, 'Voir mon récap').click(); await titre(p, 'Reconnaissante'); await juste('5-recap'); assert.deepEqual(await motsEntiers(p), []); await defiler(p, 9999); await s('5b-recap');
    await bouton(p, 'C\'est tout pour ce soir').click(); await titre(p, 'C\'est fini pour aujourd\'hui'); await juste('6-verset'); await bouton(p, 'Amen').click();
    await titre(p, 'Ma 1re fiche est rangée'); await juste('6b-rangee');
    await bouton(p, 'Mes jours').click(); await juste('7-jours'); await defiler(p, 9999); await s('7b-jours');
    await bouton(p, 'Habitudes').click(); await juste('9-habitudes'); // presque rien de noté
    await bouton(p, 'Aujourd\'hui').click();
    await bouton(p, 'Mes réglages').click(); await titre(p, 'Mes réglages'); assert.deepEqual(await mesurer(p), []);
    await defiler(p, 9999); await s('8-reglages');
    await p.evaluate(PARTAGE);
    await bouton(p, 'Faire une sauvegarde').click(); await titre(p, 'D\'abord, mon code'); await juste('a-code');
    await p.fill('#code', CODE); await bouton(p, 'Préparer mon fichier').click(); await titre(p, 'Mon fichier est prêt'); await juste('b-pret'); await defiler(p, 9999); await s('b2-pret');
    await bouton(p, 'Enregistrer mon fichier').click(); await titre(p, 'C\'est fait'); await juste('c-fait');
    const [{ texte }] = await p.evaluate(() => window.recus);
    await bouton(p, 'Revenir').click(); await bouton(p, 'Reprendre une sauvegarde').click(); await titre(p, 'Mon fichier'); await juste('d-choisir');
    await choisirFichier(p, texte); await titre(p, 'Sauvegarde du 24 janvier à 22 h 05'); await juste('e-ouvrir');
    await p.fill('#code', CODE); await bouton(p, 'Ouvrir cette sauvegarde').click(); await p.getByText('Il n\'y a rien à faire').waitFor(); await juste('f-comparer');
    return p;
  };
  essais[`habitudes bien remplies : ${l} px${sombre ? ', la nuit' : ''}`] = async () => {
    const j = exemple();
    for (let d = 1; d <= 24; d++) j.fiches[`2027-01-${String(d).padStart(2, '0')}`] = { eau: 175, pas: 12000 + d, maj: 5 };
    Object.assign(j.reglages, { eau: [{ le: '2026-12-28', v: 175 }], pas: [{ le: '2026-12-28', v: 9000 }] });
    const p = await remplie(j, { l, ht, sombre });
    await bouton(p, 'Habitudes').click(); assert.deepEqual(await mesurer(p), []);
    const page = section(p, 2), hauteur = await page.evaluate((e) => e.scrollHeight);
    for (let y = 0; y < hauteur; y += ht - 90) { await defiler(p, y); await photo(p, `h${l}-${y}`); }
    // Aucun nombre ne sort de l'écran, même sur la dernière barre.
    await defiler(p, 0);
    for (const b of await page.locator('.graphe button').all()) {
      await b.click();
      const e = await b.locator('em').boundingBox();
      assert.ok(e.x >= 2 && e.x + e.width <= l - 2, `${await b.getAttribute('aria-label')} dépasse`);
    }
    await bouton(p, '4 semaines').click(); assert.deepEqual(await mesurer(p), []); await photo(p, `h${l}-semaines`);
    return p;
  };
  essais[`mes jours bien remplis : ${l} px${sombre ? ', la nuit' : ''}`] = async () => {
    const p = await remplie(exemple(), { l, ht, sombre });
    await bouton(p, 'Mes jours').click(); assert.deepEqual(await mesurer(p), []); await photo(p, `j${l}-1`);
    await bouton(p, 'Mois précédent').click(); assert.deepEqual(await mesurer(p), []); await photo(p, `j${l}-2`);
    await bouton(p, 'Mois suivant').click();
    await bouton(p, 'Samedi 23 janvier, ouvrir ma fiche').click(); assert.deepEqual(await mesurer(p), []); await photo(p, `j${l}-3`); await defiler(p, 9999); await photo(p, `j${l}-4`);
    return p;
  };
}

for (const l of [320, 375, 390, 430]) {
  essais[`le texte évite le soleil, même avec de longs mots : ${l} px`] = async () => {
    const p = await neuve({ l, heure: new Date('2027-09-30T22:05:00+02:00') });
    await creer(p); await bouton(p, 'C\'est prêt').click(); await titre(p, '30 septembre');
    await p.fill('#humeur', 'Reconnaissante'); await p.fill('#sommeil', 'interminablement'); await p.fill('#pas', '12500');
    for (const e of ['Basse', 'Moyenne', 'Haute']) {
      await bouton(p, e).click();
      if (l > 320) assert.deepEqual(await chevauche(p), [], `fiche, énergie ${e}`); await photo(p, `s${l}-${e}-fiche`);
      await bouton(p, 'Voir mon récap').click(); await p.locator('.affiche').waitFor();
      assert.deepEqual(await chevauche(p), [], `récap, énergie ${e}`); await photo(p, `s${l}-${e}-recap`);
      await bouton(p, 'Modifier ma fiche').click();
    }
    return p;
  };
}

/* ---- sans internet : ces essais ont leur propre site, qu'on met à jour ou qu'on coupe ---- */
const versions = [];
/** Construit une version plus récente. toucher(dossier) : y changer quelque chose avant que la liste des empreintes soit faite. */
async function construire(toucher) {
  const dossier = mkdtempSync(join(tmpdir(), 'lueur-'));
  versions.push(dossier);
  await build({ root: new URL('..', import.meta.url).pathname, logLevel: 'silent', build: { outDir: dossier, emptyOutDir: true } });
  if (toucher) { toucher(dossier); ecrireServiceWorker(dossier, new Date().toISOString()); }
  return dossier;
}
const fichier = (dossier, fin) => join(dossier, 'assets', readdirSync(join(dossier, 'assets')).find((f) => f.endsWith(fin)));
/** La version ouverte, reconnue au nom de son script : dans la page, et dans un dossier. */
const ouverte = (p) => p.evaluate(() => document.querySelector('script[type=module]').getAttribute('src'));
const versionDe = (dossier) => readFileSync(join(dossier, 'index.html'), 'utf8').match(/src="([^"]+\.js)"/)[1];
const rangements = (p) => p.evaluate(async () => Object.fromEntries(await Promise.all((await caches.keys()).map(async (n) => [n, (await (await caches.open(n)).keys()).map((q) => new URL(q.url).pathname).sort()]))));
const annonce = (p) => p.getByText('Une nouvelle version de Lueur est prête.');
const revenir = async (p, absence = 1000) => { await cacher(p, true); await p.clock.fastForward(absence); await cacher(p, false); };
/** Les réglages disent où en est la copie : prête la première fois, puis ouverte, quand c'est vraiment elle qu'on voit. */
const copie = async (p, phrase, nom) => { await bouton(p, 'Mes réglages').click(); await p.getByText(phrase).waitFor(); await defiler(p, 9999); await photo(p, nom); await bouton(p, 'Revenir à ma fiche').click(); await p.locator('.accueil').waitFor(); };
const prete = (p) => copie(p, 'Lueur est prête à s\'ouvrir sans internet, dès la prochaine fois.', 'n0-prete');
const gardee = (p) => copie(p, 'Lueur s\'ouvre aussi sans internet.', 'n0-reglages');
/** Un site à part, et un journal d'exemple ouvert dessus, prêt à se passer d'internet. */
async function surSonSite(j = exemple()) {
  const site = await servir(0, { garder: true });
  const p = await remplie(j, { adresse: site.url, sansInternet: true });
  await prete(p);
  return { p, site };
}

Object.assign(essais, {
  'sans internet : Lueur s\'ouvre, se remplit et se relit': async () => {
    const site = await servir(0, { garder: true });
    const p = await neuve({ adresse: site.url, sansInternet: true });
    await p.evaluate(() => caches.open('une-autre-appli')); // sur la même adresse, une autre appli a ses propres rangements
    await pret(p); await prete(p);
    assert.equal(await p.locator('.bandeau').isVisible(), false); // la première version n'a rien à annoncer
    await p.fill('#humeur', 'Posée'); await attendreEnregistrement(p);
    // En mode avion, Lueur ne demande rien d'elle-même : l'iPhone peut afficher une alerte à chaque demande.
    await p.evaluate(() => { const S = ServiceWorkerRegistration.prototype, { update } = S; window.recherches = 0; S.update = function () { window.recherches++; return update.call(this); }; });
    await p.context().setOffline(true); await revenir(p); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => window.recherches), 0);
    await p.context().setOffline(false); await revenir(p); await p.waitForFunction(() => window.recherches === 1);
    site.fermer(); // plus de réseau du tout
    await p.reload(); await titre(p, 'Lueur'); await entrerCode(p); await titre(p, '24 janvier');
    assert.equal(await p.inputValue('#humeur'), 'Posée');
    assert.equal(await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].map((f) => f.status).join(); }), 'loaded');
    await gardee(p);
    await bouton(p, 'Haute').click(); await p.fill('#bien', 'Un ciel dégagé'); await ranger(p);
    // Appli fermée puis rouverte, toujours sans réseau.
    const q = await neuve({ contexte: p.context(), adresse: site.url }); await entrerCode(q); await titre(q, 'Ma 1re fiche est rangée');
    await bouton(q, 'Revoir mon récap').click(); await titre(q, 'Posée'); assert.deepEqual(q.ennuis, []);
    // Dans le téléphone : les fichiers de l'appli, tous, et rien d'autre.
    const range = await rangements(q), noms = Object.keys(range);
    assert.equal(noms.length, 2); assert.deepEqual(range['une-autre-appli'], []);
    const attendus = readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== 'sw.js').map((f) => '/journal-du-soir/' + join(f.parentPath, f.name).slice(DIST.length).replace(/^index\.html$/, ''));
    assert.deepEqual(range[noms.find((n) => n.startsWith('lueur-'))], attendus.sort());
    return p;
  },
  'sans internet : complètement fermée, Lueur se rouvre': async () => {
    // Un vrai navigateur, qu'on quitte puis qu'on relance, comme l'appli qu'on balaie vers le haut : recharger la page ne prouve pas la même chose.
    const site = await servir(0, { garder: true }), dossier = mkdtempSync(join(tmpdir(), 'lueur-'));
    versions.push(dossier);
    const lancer = () => chromium.launchPersistentContext(dossier, telephone({ sansInternet: true }));
    let c = await lancer(), p = await neuve({ contexte: c, adresse: site.url, contenu: await coffreAvec(exemple()) });
    await entrerCode(p); await titre(p, '24 janvier'); await prete(p);
    await p.fill('#humeur', 'Posée'); await attendreEnregistrement(p); assert.deepEqual(p.ennuis, []);
    await c.close(); site.fermer();
    for (const mot of ['Posée', 'Tranquille']) {
      c = await lancer(); p = await neuve({ contexte: c, adresse: site.url });
      await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await p.inputValue('#humeur'), mot); await gardee(p);
      if (mot === 'Tranquille') return p;
      await p.fill('#humeur', 'Tranquille'); await attendreEnregistrement(p); assert.deepEqual(p.ennuis, []); await c.close();
    }
  },
  'sans internet : une nouvelle version se propose, et rien ne se perd': async () => {
    const { p, site } = await surSonSite();
    const [b, c] = [await construire(), await construire()];
    assert.notEqual(versionDe(b), versionDe(c));
    const avant = await ouverte(p); assert.equal(avant, versionDe(DIST));
    site.publier(b); await p.fill('#humeur', 'Curieuse'); await revenir(p);
    await annonce(p).waitFor(); assert.equal(await ouverte(p), avant);
    for (const [width, height] of [[320, 568], [375, 667], [430, 932], [390, 844]]) { await p.setViewportSize({ width, height }); assert.deepEqual(await mesurer(p), []); await photo(p, `n1-annonce-${width}`); }
    // Elle ne se propose que sur l'accueil.
    await bouton(p, 'Mes réglages').click(); assert.equal(await annonce(p).isVisible(), false);
    await bouton(p, 'Revenir à ma fiche').click(); await annonce(p).waitFor();
    // Plus tard : elle se tait, et s'installe quand je reviens après une vraie absence.
    await bouton(p, 'Plus tard').click(); assert.equal(await annonce(p).isVisible(), false);
    await bouton(p, 'Mes réglages').click(); await bouton(p, 'Revenir à ma fiche').click(); await p.waitForTimeout(200); assert.equal(await annonce(p).isVisible(), false);
    await p.fill('#sommeil', 'léger'); await revenir(p, 121_000).catch(() => {}); // la page se recharge pendant ce retour
    await titre(p, 'Lueur'); assert.equal(await ouverte(p), versionDe(b));
    await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await p.inputValue('#humeur'), 'Curieuse'); assert.equal(await p.inputValue('#sommeil'), 'léger');
    await p.waitForTimeout(200); assert.equal(await p.locator('.bandeau').isVisible(), false); assert.equal(Object.keys(await rangements(p)).length, 1); // l'ancienne a laissé la place
    // Tout de suite : même le mot que je viens de taper est là.
    site.publier(c); await revenir(p); await annonce(p).waitFor();
    await p.fill('#bien', 'Une bonne nouvelle'); await bouton(p, 'Mettre à jour').click();
    await titre(p, 'Lueur'); assert.equal(await ouverte(p), versionDe(c));
    site.fermer(); await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await p.inputValue('#bien'), 'Une bonne nouvelle');
    return p;
  },
  'sans internet : une version incomplète ou mélangée n\'est jamais gardée': async () => {
    const { p, site } = await surSonSite();
    const b = await construire(), avant = await ouverte(p), style = fichier(b, '.css'), bon = readFileSync(style);
    // Sur un téléphone neuf, sans copie d'avant : les réglages disent que ça n'a pas marché, et Lueur réessaie toute seule.
    const melange = await construire(), image = join(melange, 'icones', 'icone-512.png'), bonne = readFileSync(image); appendFileSync(image, 'x');
    const autre = await servir(0, { garder: true, racine: melange }), q = await remplie(exemple(), { adresse: autre.url, sansInternet: true });
    await bouton(q, 'Mes réglages').click(); await q.getByText(/^Lueur n'a pas encore réussi à se garder dans ce téléphone\. .+ \(.+\)$/).waitFor();
    for (const [width, height] of [[320, 568], [375, 667], [430, 932], [390, 844]]) { await q.setViewportSize({ width, height }); await defiler(q, 9999); assert.deepEqual(await mesurer(q), []); await photo(q, `n0-echec-${width}`); }
    writeFileSync(image, bonne); await q.clock.fastForward(10_500); await q.getByText('Lueur est prête à s\'ouvrir sans internet, dès la prochaine fois.').waitFor();
    autre.fermer(); await q.reload(); await entrerCode(q); await titre(q, '24 janvier'); await gardee(q); await q.context().close();
    const nEstPasGardee = async () => {
      await revenir(p); await p.waitForTimeout(1200); assert.equal(await annonce(p).isVisible(), false);
      await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await ouverte(p), avant);
    };
    site.publier(b);
    appendFileSync(style, '/* un fichier d\'une autre version */'); await nEstPasGardee();
    rmSync(style); await nEstPasGardee();
    const liste = join(b, 'sw.js'), listeBonne = readFileSync(liste); rmSync(liste); await nEstPasGardee(); // sans sw.js, le téléphone garde ce qu'il a
    writeFileSync(style, bon); writeFileSync(liste, listeBonne); await revenir(p); await annonce(p).waitFor(); // tout est là : elle arrive
    return p;
  },
  'sans internet : une version qui ne démarre pas laisse la place à la suivante': async () => {
    const { p, site } = await surSonSite();
    const casse = await construire((d) => writeFileSync(fichier(d, '.js'), 'throw new Error("panne d\'essai");')), reparee = await construire();
    site.publier(casse); await revenir(p); await annonce(p).waitFor(); await bouton(p, 'Mettre à jour').click();
    for (let k = 0; k < 60 && !p.ennuis.length; k++) await p.waitForTimeout(50);
    assert.deepEqual(p.ennuis, ['erreur : panne d\'essai']); p.ennuis.length = 0;
    // Je ferme, je rouvre : la page est encore en panne, mais le navigateur va chercher la suivante sans son aide.
    site.publier(reparee); await p.reload();
    for (let k = 0; k < 90 && Object.keys(await rangements(p)).length < 2; k++) await p.waitForTimeout(100);
    await p.waitForTimeout(300); p.ennuis.length = 0;
    await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); assert.equal(await ouverte(p), versionDe(reparee));
    return p;
  },
  'sans internet : si le téléphone fait de la place, tout se range de nouveau': async () => {
    const { p, site } = await surSonSite();
    await p.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); });
    await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); await gardee(p);
    site.fermer(); await p.reload(); await entrerCode(p); await titre(p, '24 janvier'); await gardee(p);
    return p;
  },
});

const filtre = process.argv[2];
const resultats = await Promise.all(Object.entries(essais).filter(([n]) => !filtre || n.includes(filtre)).map(async ([nom, f]) => {
  try {
    const p = await f();
    assert.deepEqual(p.ennuis, []);
    await p.context().close();
    return `ok      ${nom}`;
  } catch (e) { process.exitCode = 1; return `ÉCHEC   ${nom}\n        ${(e.stack ?? String(e)).split('\n').slice(0, 14).join('\n        ')}`; }
}));
console.log(resultats.join('\n'));
await nav.close();
fermer();
for (const d of versions) rmSync(d, { recursive: true });
process.exit(); // un site d'essai resté ouvert ne doit pas faire attendre
