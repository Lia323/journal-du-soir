import { defineConfig } from 'vite';
// base './' : l'appli marche à n'importe quelle adresse. appType 'mpa' : un fichier absent donne une vraie erreur 404.
export default defineConfig({ base: './', appType: 'mpa', build: { target: 'es2022', assetsInlineLimit: 0 } });
