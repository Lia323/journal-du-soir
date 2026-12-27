// Complète le service worker (src/sw.js) une fois l'appli construite : son numéro de version, et la liste de ses fichiers
// avec l'empreinte de chacun. Une empreinte différente, et le téléphone refuse le fichier : il ne garde jamais une version mélangée.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const empreinte = (fichier: string) => `sha256-${createHash('sha256').update(readFileSync(fichier)).digest('base64')}`;

/** version : une date ISO. Elles se comparent comme du texte, et la plus grande est la plus récente. */
export function ecrireServiceWorker(dossier: string, version: string) {
  const fichiers: Record<string, string> = {};
  for (const f of readdirSync(dossier, { recursive: true, withFileTypes: true })) {
    const chemin = join(f.parentPath, f.name), nom = relative(dossier, chemin).replaceAll(sep, '/');
    if (f.isFile() && nom !== 'sw.js') fichiers[nom === 'index.html' ? './' : nom] = empreinte(chemin);
  }
  const modele = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
  writeFileSync(join(dossier, 'sw.js'), modele.replace('__VERSION__', () => version).replace('__FICHIERS__', () => JSON.stringify(fichiers, null, 2)));
}
