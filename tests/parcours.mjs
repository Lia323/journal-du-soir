// Le parcours complet dans un vrai navigateur (Chromium), avec un faux Face ID.
// À lancer après « npm run build » : npm run e2e. Demande Playwright, déjà présent dans les sessions Claude dans le cloud.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { servir } from './serveur.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const IMAGES = process.env.IMAGES; // un dossier, si on veut des captures d'écran
if (IMAGES) mkdirSync(IMAGES, { recursive: true });
const { url, fermer } = await servir();
const nav = await chromium.launch();
const CODE = 'une phrase à retenir';
const DIMANCHE = new Date('2027-01-24T22:05:00+01:00');

/** Une page neuve, à l'heure voulue. Toute erreur ou requête vers l'extérieur fait échouer le test. */
async function neuve({ l = 390, ht = 844, sombre = false, visage = false, avant, heure = DIMANCHE, standalone, contexte } = {}) {
  const c = contexte ?? await nav.newContext({ viewport: { width: l, height: ht }, colorScheme: sombre ? 'dark' : 'light', locale: 'fr-FR', timezoneId: 'Europe/Paris', hasTouch: true, deviceScaleFactor: IMAGES ? 2 : 1 });
  const p = await c.newPage();
  p.setDefaultTimeout(9000);
  p.ennuis = [];
  p.on('pageerror', (e) => p.ennuis.push('erreur : ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') p.ennuis.push('console : ' + m.text()); });
  p.on('request', (r) => { if (!r.url().startsWith(url)) p.ennuis.push('requête : ' + r.url()); });
  await p.clock.install({ time: heure });
  if (standalone !== undefined) await p.addInitScript((v) => Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => v }), standalone);
  if (visage) {
    const cdp = await c.newCDPSession(p);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', ctap2Version: 'ctap2_1', transport: 'internal', hasResidentKey: true, hasUserVerification: true, hasPrf: true, isUserVerified: true, automaticPresenceSimulation: true } });
    p.presente = (oui) => cdp.send('WebAuthn.setAutomaticPresenceSimulation', { authenticatorId, enabled: oui });
  }
  if (avant) await p.addInitScript(avant);
  await p.goto(url);
  return p;
}
const photo = async (p, nom) => { if (IMAGES) await p.screenshot({ path: `${IMAGES}/${nom}.png` }); };
const titre = (p, t) => p.getByRole('heading', { name: t, exact: true }).waitFor({ timeout: 8000 });
const bouton = (p, t) => p.getByRole('button', { name: t, exact: true });
const attendreEnregistrement = (p) => p.waitForTimeout(650);
const cacher = (p, cache) => p.evaluate((v) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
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
  for (const e of document.querySelectorAll('#app *, dialog *')) {
    if (e.closest('svg') || !e.getClientRects().length) continue;
    const b = e.getBoundingClientRect();
    if (b.right > L + 1 || b.left < -1) r.push(`dépasse : ${e.tagName}.${e.className} « ${(e.textContent || '').slice(0, 30)} »`);
    // Sept jours sur une ligne ne tiennent pas à 44 px de large sur un écran de 320 px : 34 px y suffisent.
    const large = e.closest('.semaine') && L < 360 ? 34 : 43.5;
    if (e.matches('button, input:not([type=checkbox]), textarea, label.case') && (b.height < 43.5 || b.width < large)) r.push(`trop petit : ${e.tagName} « ${(e.textContent || e.id).slice(0, 30)} » ${Math.round(b.width)}×${Math.round(b.height)}`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible' && !e.matches('.tete, .affiche, .decor, input')) r.push(`coupé : ${e.tagName}.${e.className}`);
  }
  return [...new Set(r)];
});
/** Le texte posé sur le paysage ne touche ni le soleil, ni ce qui est écrit dans le dessin. */
const chevauche = (p) => p.evaluate(() => {
  const place = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const textes = [...document.querySelectorAll('.tete h1, .affiche h1, .affiche-texte b, .affiche-texte .fort')].map((e) => [e.textContent, place(e)]);
  const dessins = [...document.querySelectorAll('.tete .soleil circle:last-child, .affiche .soleil circle:last-child, .affiche text')].map((e) => [e.textContent || 'soleil', e.getBoundingClientRect()]);
  return textes.flatMap(([t, a]) => dessins.filter(([, b]) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(([d]) => `« ${t} » touche « ${d} »`));
});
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
    assert.deepEqual(await p.locator('.mots button[aria-pressed=true]').allTextContents(), ['Coude', 'Mollets', 'Orteil', 'Je le suis', '2. Corps', '4. Émotions', '1. Envies et projets', '3. Foi']);
    await bouton(p, 'C\'est prêt').click();

    await titre(p, '24 janvier');
    await photo(p, '04-fiche');
    assert.match(await p.textContent('.puce'), /J12/);
    assert.equal(await p.locator('.segments [aria-pressed=true]').textContent(), 'Lendemain'); // dimanche, séance le samedi
    await bouton(p, 'C\'est tout pour ce soir').click();
    assert.match(await p.textContent('.nuit .message'), /Un seul mot suffit/);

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
    for (let i = 0; i < 3; i++) await bouton(p, '+ 25 cl').click();
    await bouton(p, 'Enlever 25 cl').click();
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
    await p.fill('#code', CODE); await bouton(p, 'Ouvrir').click();
    await titre(p, '24 janvier');

    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, 'Ma 1re fiche est rangée');
    await photo(p, '07-rangee');
    const vu = await p.textContent('.affiche');
    for (const t of ['Dimanche 24 janvier · J12', 'Sereine', 'Sommeil court', '5\u202f240 pas', '50\u00a0cl', 'Énergie moyenne']) assert.ok(vu.includes(t), t);
    await attendreEnregistrement(p);
    await p.presente(true);
    await p.reload();
    await titre(p, 'Ma 1re fiche est rangée');
    await bouton(p, 'Modifier ma fiche').click();
    await p.locator('#humeur').fill('Paisible');
    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, 'Paisible');

    // Changer de code et désactiver Face ID.
    await bouton(p, 'Mes réglages').click();
    await titre(p, 'Mes réglages');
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
    await p.fill('#code', 'mon nouveau code'); await bouton(p, 'Ouvrir').click();
    await titre(p, 'Paisible');
    await bouton(p, 'Mes réglages').click();
    await bouton(p, 'Activer Face ID').click(); // et on peut le réactiver
    await p.getByText('Face ID est activé.').first().waitFor();
    await bouton(p, 'Refermer maintenant').click(); // refermé exprès : Face ID attend qu'on le demande
    await titre(p, 'Lueur');
    await p.waitForTimeout(900);
    await titre(p, 'Lueur');
    await bouton(p, 'Ouvrir avec Face ID').click();
    await titre(p, 'Paisible');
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
    await p.fill('#humeur', 'Tardive');
    await cacher(p, true);
    await p.clock.fastForward(90_000);
    await cacher(p, false);
    await titre(p, '24 janvier');
    await cacher(p, true);
    await p.clock.fastForward(60_000);
    await cacher(p, false);
    await titre(p, '25 janvier');
    assert.equal(await p.inputValue('#humeur'), '');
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
    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, '<b>x</b><img src=x>');
    assert.equal(await p.locator('.affiche-texte img, .affiche-texte svg').count(), 0);
    return p;
  },

  async 'le cycle se note et se corrige depuis la fiche'() {
    const p = await neuve();
    await pret(p);
    await bouton(p, 'Mon cycle, jour 12').click();
    assert.deepEqual(await mesurer(p), []);
    await photo(p, '08-cycle');
    await bouton(p, 'Premier jour aujourd\'hui').click();
    await bouton(p, 'Mon cycle, jour 1').click();
    await bouton(p, 'C\'était hier').click(); // correction : remplace, sans ajouter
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
};
for (const [l, ht, sombre] of [[320, 568, false], [375, 667, true], [390, 844, true], [430, 932, false]]) {
  essais[`tailles : ${l} px${sombre ? ', la nuit' : ''}`] = async () => {
    const p = await neuve({ l, ht, sombre });
    const s = (n) => photo(p, `t${l}-${n}`);
    await titre(p, 'Mon code'); assert.deepEqual(await mesurer(p), []); await s('1-code');
    await creer(p); await titre(p, 'Je règle Lueur'); assert.deepEqual(await mesurer(p), []);
    await regler(p); assert.deepEqual(await mesurer(p), []); await s('2-reglages');
    await p.locator('main').evaluate((e) => e.scrollTo(0, 9999)); await s('2b-reglages');
    await bouton(p, 'C\'est prêt').click(); await titre(p, '24 janvier'); assert.deepEqual(await mesurer(p), []); await s('3-fiche');
    await p.fill('#humeur', 'Reconnaissante'); await bouton(p, 'Haute').click(); await p.fill('#sommeil', 'interminablement');
    await p.locator('main').evaluate((e) => e.scrollTo(0, 620)); await s('4-fiche');
    await p.locator('main').evaluate((e) => e.scrollTo(0, 1300)); await s('5-fiche');
    await p.locator('main').evaluate((e) => e.scrollTo(0, 9999)); await s('6-fiche');
    await bouton(p, 'C\'est tout pour ce soir').click(); await titre(p, 'Ma 1re fiche est rangée'); assert.deepEqual(await mesurer(p), []); await s('7-rangee');
    await bouton(p, 'Mes réglages').click(); await titre(p, 'Mes réglages'); assert.deepEqual(await mesurer(p), []);
    await p.locator('main').evaluate((e) => e.scrollTo(0, 9999)); await s('8-reglages');
    return p;
  };
}

for (const l of [375, 390, 430]) {
  essais[`le texte évite le soleil, même avec de longs mots : ${l} px`] = async () => {
    const p = await neuve({ l, heure: new Date('2027-09-30T22:05:00+02:00') });
    await creer(p); await bouton(p, 'C\'est prêt').click(); await titre(p, '30 septembre');
    await p.fill('#humeur', 'Reconnaissante'); await p.fill('#sommeil', 'interminablement'); await p.fill('#pas', '12500');
    for (const e of ['Basse', 'Moyenne', 'Haute']) {
      await bouton(p, e).click();
      assert.deepEqual(await chevauche(p), [], `fiche, énergie ${e}`); await photo(p, `s${l}-${e}-fiche`);
      await bouton(p, 'C\'est tout pour ce soir').click(); await p.locator('.affiche').waitFor();
      assert.deepEqual(await chevauche(p), [], `affiche, énergie ${e}`); await photo(p, `s${l}-${e}-affiche`);
      await bouton(p, 'Modifier ma fiche').click();
    }
    return p;
  };
}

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
