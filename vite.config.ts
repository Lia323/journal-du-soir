import { defineConfig } from 'vite';
import { ecrireServiceWorker } from './outils/hors-ligne.ts';

/** L'heure de la construction : le numéro de la version, affiché dans les réglages pour savoir si la dernière est arrivée. */
const version = new Date().toISOString();

// base './' : l'appli marche à n'importe quelle adresse. appType 'mpa' : un fichier absent donne une vraie erreur 404.
export default defineConfig({
  base: './', appType: 'mpa', define: { __MAJ__: JSON.stringify(version) }, build: { target: 'es2022', assetsInlineLimit: 0 },
  plugins: [{ name: 'hors-ligne', apply: 'build', writeBundle: ({ dir }) => ecrireServiceWorker(dir!, version) }],
});
