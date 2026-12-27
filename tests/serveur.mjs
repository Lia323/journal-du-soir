// Sert l'appli construite à la même adresse que GitHub Pages (/journal-du-soir/), pour les essais dans un navigateur.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { gzipSync } from 'node:zlib';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
export const DIST = new URL('../dist/', import.meta.url).pathname;
/** garder : répondre avec les mêmes en-têtes que GitHub Pages, qui laisse le navigateur garder les fichiers dix minutes. */
export async function servir(port = 0, { racine = DIST, garder = false } = {}) {
  const s = createServer(async (q, r) => {
    const chemin = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    if (!chemin.startsWith('/journal-du-soir/')) return r.writeHead(404).end();
    const f = normalize(chemin.slice('/journal-du-soir/'.length) || 'index.html');
    if (f.startsWith('..')) return r.writeHead(404).end();
    let d;
    try { d = await readFile(join(racine, f)); } catch { return r.writeHead(404).end(); }
    const entetes = { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' };
    if (!garder) return r.writeHead(200, entetes).end(d);
    const etag = `W/"${createHash('sha1').update(d).digest('hex').slice(0, 16)}"`;
    Object.assign(entetes, { 'cache-control': 'max-age=600', etag, vary: 'Accept-Encoding', 'access-control-allow-origin': '*' });
    if (q.headers['if-none-match'] === etag) return r.writeHead(304, entetes).end();
    if (/^(text|application)\//.test(entetes['content-type']) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { d = gzipSync(d); entetes['content-encoding'] = 'gzip'; }
    r.writeHead(200, { ...entetes, 'content-length': d.length }).end(d);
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
