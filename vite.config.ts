import { defineConfig } from 'vite';
// base './' : l'appli marche à n'importe quelle adresse. appType 'mpa' : un fichier absent donne une vraie erreur 404.
// __MAJ__ : l'heure de la construction, affichée dans les réglages pour savoir si la dernière version est arrivée.
export default defineConfig({ base: './', appType: 'mpa', define: { __MAJ__: JSON.stringify(new Date().toISOString()) }, build: { target: 'es2022', assetsInlineLimit: 0 } });
