# Lueur

Un petit journal du soir, à remplir en deux minutes, installé sur l'écran d'accueil du téléphone.

- **Privé** : tout ce qui est écrit reste dans le téléphone, chiffré (AES-GCM 256, clé protégée par un code avec PBKDF2 et, si on veut, par Face ID). Pas de compte, pas de serveur, pas de statistiques.
- **Sans contact extérieur** : la page n'a le droit de parler qu'à sa propre adresse, qui ne fait que donner les fichiers de l'appli.
- **Sans internet** : après une première ouverture avec du réseau, tout marche sans. L'appli ne regarde son adresse que pour savoir s'il y a une nouvelle version.
- **Sans pression** : chaque jour se relit dans un récap dessiné et sur un calendrier. Un jour vide n'est jamais montré du doigt.
- **Petit à petit** : l'eau et les pas montent palier par palier. Le suivant se propose quand le précédent tient, et on peut toujours redescendre.
- **Récupérable** : la sauvegarde est un seul fichier chiffré, à ranger hors du téléphone. Il s'ouvre dans Lueur, avec le code du jour où il a été fait.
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

Chaque envoi sur `main` lance les tests, puis met l'appli en ligne sur GitHub Pages. La publication vérifie ensuite chaque fichier en ligne, comme le fera le téléphone.

## Sans internet, et les mises à jour

`npm run build` écrit aussi `dist/sw.js`, le service worker : la liste des fichiers de cette version, avec l'empreinte SHA-256 de chacun. Le téléphone les range tous d'un coup, ou aucun : dans ce cas, l'appli réessaie toute seule. La nouvelle version s'ouvre à l'ouverture suivante, ou tout de suite avec « Mettre à jour ».

Ne jamais retirer `sw.js` du site : les téléphones garderaient leur dernière version pour toujours. Pour revenir en arrière, publier de nouveau l'ancien code : chaque construction porte une date plus récente, donc elle passe devant.

## Le fichier de sauvegarde

Pour pouvoir le rouvrir même sans l'appli, avec le code et n'importe quel outil de chiffrement courant. C'est un texte JSON, où les octets sont en base64 :

`{ format: "lueur-sauvegarde", aide, v: 1, le, code: { sel, tours, iv, data }, journal: { iv, data }, somme }`

1. Clé du code : PBKDF2-SHA-256 du code (UTF-8, normalisé en NFKC, sans espace au début ni à la fin), avec `code.sel` et `code.tours`, sur 32 octets.
2. Clé du journal : `code.data` déchiffré en AES-256-GCM avec la clé du code, le vecteur `code.iv` et les données associées `lueur/cle/code`.
3. Le journal, en JSON : `journal.data` déchiffré en AES-256-GCM avec la clé du journal, le vecteur `journal.iv` et les données associées `lueur/sauvegarde/1/` suivies de la date `le`.

L'étiquette d'authentification de 16 octets est à la fin de chaque `data`. `somme` est le SHA-256 des autres champs, écrits en JSON dans le même ordre : elle sert seulement à reconnaître un fichier abîmé.
