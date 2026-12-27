// Le parcours complet dans un vrai navigateur (Chromium), avec un faux Face ID.
// À lancer après « npm run build » : npm run e2e. Demande Playwright, déjà présent dans les sessions Claude dans le cloud.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chiffrer, cleDonnees, creerCles } from '../src/coffre.ts';
import { journalNeuf } from '../src/journal.ts';
import { ZONES } from '../src/textes.ts';
import { servir } from './serveur.mjs';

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
async function deposer(p, contenu) {
  await p.goto(url + 'manifest.webmanifest'); // la même adresse, sans l'appli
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

/** Une page neuve, à l'heure voulue. Toute erreur ou requête vers l'extérieur fait échouer le test. */
async function neuve({ l = 390, ht = 844, sombre = false, visage = false, avant, heure = DIMANCHE, standalone, contexte, contenu, anime = false } = {}) {
  const c = contexte ?? await nav.newContext({ viewport: { width: l, height: ht }, colorScheme: sombre ? 'dark' : 'light', locale: 'fr-FR', timezoneId: 'Europe/Paris', hasTouch: true, reducedMotion: anime ? 'no-preference' : 'reduce', deviceScaleFactor: IMAGES ? 2 : 1 });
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
  if (contenu) await deposer(p, contenu);
  await p.goto(url);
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
/** De la fiche remplie à l'écran de fin. */
const ranger = async (p) => { await bouton(p, 'Voir mon récap').click(); await bouton(p, 'C\'est tout pour ce soir').click(); await p.locator('.muette').waitFor(); };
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
    // Les sections de l'accueil sont côte à côte : chacune se mesure dans son propre cadre.
    const cadre = e.closest('.sections > .page')?.getBoundingClientRect() ?? { left: 0, right: L };
    const b = e.getBoundingClientRect();
    if (b.right > cadre.right + 1 || b.left < cadre.left - 1) r.push(`dépasse : ${e.tagName}.${e.className} « ${(e.textContent || '').slice(0, 30)} »`);
    // Sept jours sur une ligne ne tiennent pas à 44 px de large sur un écran de 320 px : 34 px y suffisent.
    const large = e.closest('.semaine, .sept') && L < 360 ? 34 : 43.5;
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
    assert.deepEqual(await p.locator('.mots button[aria-pressed=true]').allTextContents(), ['Coude', 'Mollets', 'Orteil', 'Je le suis', '2. Corps', '4. Émotions', '1. Envies et projets', '3. Foi']);
    await bouton(p, 'C\'est prêt').click();

    await titre(p, '24 janvier');
    await photo(p, '04-fiche');
    assert.match(await p.textContent('.puce'), /J12/);
    assert.equal(await p.locator('.segments [aria-pressed=true]').textContent(), 'Lendemain'); // dimanche, séance le samedi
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
    // … et l'écran de fin n'en montre plus aucun mot, car l'iPhone garde une image du dernier écran.
    await bouton(p, 'C\'est tout pour ce soir').click();
    await titre(p, 'Ma 1re fiche est rangée');
    await photo(p, '07-rangee');
    const reste = await section(p, 0).evaluate((e) => [e.innerText, ...[...e.querySelectorAll('svg text')].map((t) => t.textContent)].join(' '));
    for (const t of [...fiche.slice(1), 'J12', '240', '50']) assert.ok(!reste.toLowerCase().includes(t.toLowerCase()), `« ${t} » se lit encore sur l'écran de fin`);
    assert.match(reste, /Dimanche 24 janvier/);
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
    await bouton(p, 'C\'est tout pour ce soir').click();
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
    assert.equal(await p.locator('.segments [aria-pressed=true]').textContent(), 'Lendemain');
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
    await p.touchscreen.tap(290, 806);
    await dans(p, 'Mes jours');
    assert.equal(await p.inputValue('#humeur'), 'Secrète');
    return p;
  },
};
for (const [l, ht, sombre] of [[320, 568, false], [375, 667, true], [390, 844, true], [430, 932, false]]) {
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
    await bouton(p, 'C\'est tout pour ce soir').click(); await titre(p, 'Ma 1re fiche est rangée'); await juste('6-rangee');
    await bouton(p, 'Mes jours').click(); await juste('7-jours'); await defiler(p, 9999); await s('7b-jours');
    await bouton(p, 'Aujourd\'hui').click();
    await bouton(p, 'Mes réglages').click(); await titre(p, 'Mes réglages'); assert.deepEqual(await mesurer(p), []);
    await defiler(p, 9999); await s('8-reglages');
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
