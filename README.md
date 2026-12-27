# Lueur

Un petit journal du soir, à remplir en deux minutes, installé sur l'écran d'accueil du téléphone.

- **Privé** : tout ce qui est écrit reste dans le téléphone, chiffré (AES-GCM 256, clé protégée par un code avec PBKDF2 et, si on veut, par Face ID). Pas de compte, pas de serveur, pas de statistiques.
- **Sans contact extérieur** : la page n'a le droit de parler qu'à sa propre adresse, qui ne fait que donner les fichiers de l'appli.
- **Sans pression** : chaque jour se relit dans un récap dessiné et sur un calendrier. Un jour vide n'est jamais montré du doigt.
- **Petit à petit** : l'eau et les pas montent palier par palier. Le suivant se propose quand le précédent tient, et on peut toujours redescendre.
- **Personnel** : ce qu'on suit se choisit dans l'appli, au premier lancement. Rien de tout cela n'est dans ce dépôt.

Installation sur iPhone : ouvrir l'adresse dans Safari, puis Partager, puis « Sur l'écran d'accueil ».

Versets proposés en fin de journée (en option) : Texte biblique de la Bible version Segond 21 Copyright © 2007 Société Biblique de Genève. Reproduit avec aimable autorisation. Tous droits réservés. Ces textes ne sont pas libres de droits : voir [les conditions de l'éditeur](https://universdelabible.net/mentions-legales/).

## Pour travailler dessus

Il faut Node 22.18 ou plus récent.

```
npm install
npm run dev      # essayer pendant qu'on modifie
npm test         # les règles du journal, les versets et le chiffrement
npm run build    # fabriquer l'appli dans dist/
npm run e2e      # le parcours complet dans un navigateur (demande Playwright)
```

Chaque envoi sur `main` lance les tests, puis met l'appli en ligne sur GitHub Pages.
