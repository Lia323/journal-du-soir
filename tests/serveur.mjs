// Sert l'appli construite à la même adresse que GitHub Pages (/journal-du-soir/), pour les essais dans un navigateur.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export const DIST = new URL('../dist/', import.meta.url).pathname;
/** garder : laisser le navigateur garder les fichiers dix minutes, comme le fait GitHub Pages. */
export async function servir(port = 0, { racine = DIST, garder = false } = {}) {
  const entetes = garder ? { 'cache-control': 'max-age=600' } : {};
  const s = createServer(async (q, r) => {
    const chemin = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!chemin.startsWith('/journal-du-soir/')) return r.writeHead(404).end();
    const f = normalize(chemin.slice('/journal-du-soir/'.length) || 'index.html');
    if (f.startsWith('..')) return r.writeHead(404).end();
    try { const d = await readFile(join(racine, f)); r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', ...entetes }).end(d); }
    catch { r.writeHead(404).end(); }
  });
  await new Promise((ok) => s.listen(port, 'localhost', ok));
  return {
    url: `http://localhost:${s.address().port}/journal-du-soir/`,
    /** Met en ligne une autre version, au même endroit. */
    publier: (dossier) => { racine = dossier; },
    fermer: () => { s.close(); s.closeAllConnections(); },
  };
}
if (process.argv[1] === new URL(import.meta.url).pathname) console.log((await servir(4173)).url);
