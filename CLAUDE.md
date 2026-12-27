# Lueur — carnet de bord du projet

Un journal du soir installé sur l'iPhone. Ce fichier garde les décisions, pour reprendre sans tout réexpliquer.

⚠️ **Ce dépôt est public.** Ne rien écrire de personnel : ni dans le code, ni ici, ni dans les tests, ni dans les messages de commit. Ni ce qui est suivi, ni les jours, ni les thèmes, ni aucune réponse. Tout cela se règle dans l'appli et reste dans le téléphone. Aucune vraie photo.

## Comment on travaille
- Français, tutoiement, explications simples et sans jargon. Pas à pas pour tout ce qui est à faire à la main.
- Questions avant de construire : par 3 ou 4 au plus, avec l'option conseillée et pourquoi.
- Aucun choix important (fonctionnement, design, stockage des données) sans accord. Les choix techniques courants : Claude décide seul.
- Demander avant de publier en ligne, de créer un compte ou d'utiliser un service payant.
- On construit par étapes. À la fin de chacune : montrer le résultat, dire ce qui n'a pas pu être testé, poser les questions utiles, noter les réponses ici.

## Décidé (interview du 27/12/2026)
- Appli installée sur l'iPhone, chiffrée dans le téléphone, utilisable hors connexion, sans serveur ni ressource externe.
- Rappel du soir : un rappel de l'iPhone, réglé à la main (une appli web installée ne peut pas programmer seule une notification).
- Ouverture : Face ID + code de secours. Si Face ID ne passe pas dans l'appli installée, on garde le code seul.
- Trois sections côte à côte : Aujourd'hui, Mes jours, Habitudes (eau et pas).
- La fiche se termine par un récap dessiné, et chaque fiche se rouvre.
- Aucune culpabilité : pas de série à casser, pas de croix ni de rouge, un total qui ne fait que monter.
- Le champ positif s'appelle « Ce qui m'a fait du bien ».
- Nom : **Lueur**. L'adresse ne doit plus changer ensuite : en changer donnerait une appli vide.
- « Mes jours » : un **calendrier** (préféré à un chemin et à un ciel étoilé, pas assez clairs). À retenir : ce qui se comprend du premier coup d'œil.
- Un seul mot suffit pour que le jour compte. Un jour passé se remplit ou se corrige, sans mention « en retard ». Après minuit, la fiche de la veille reste proposée jusqu'à 4 h.
- Eau : paliers de 25 cl, de 50 cl à 2 L. Le suivant est proposé après 5 jours sur 7, jamais imposé.
- Pas : saisis à la main (une page web ne peut pas lire l'app Santé), avec la moyenne de la semaine comme repère. Paliers de 6 000 à 10 000.
- Écriture facultative : une question par soir, en trois étapes (phrase à compléter, quelques lignes, question ouverte). On avance selon le nombre de textes écrits, pas selon les dates.
- Sauvegarde : un fichier chiffré, avec un rappel doux une fois par mois. Code oublié = données perdues, dit clairement avant de créer le code.
- Style : pêche et bleu doux, une version de nuit, un paysage dessiné (le soleil dit l'énergie, le sentier les pas, le lac l'eau). Textes à la première personne. Maquette de référence : la page privée « Maquette journal de bord » sur Claude.

## Étapes
1. Base, code, chiffrement, fiche du jour. **← construite, à essayer sur l'iPhone**
2. Récap dessiné et « Mes jours ».
3. Habitudes.
4. Écriture guidée (étapes 2 et 3 des questions).
5. Sauvegarde, hors connexion, installation.

## Technique
- Vite + TypeScript, sans bibliothèque d'interface. Police Nunito incluse dans l'appli.
- `src/coffre.ts` : le chiffrement. Une clé de données au hasard (AES-GCM 256) chiffre le journal entier ; elle est enfermée par le code (PBKDF2-SHA-256, 1 000 000 de tours) et, en option, par Face ID (clé d'accès WebAuthn, extension PRF).
- `src/base.ts` : IndexedDB `lueur`. Uniquement des boîtes chiffrées, un numéro de version, et une copie de secours du début de session.
- `src/session.ts` : le journal lisible n'existe qu'en mémoire, entre l'ouverture et le verrouillage.
- `src/journal.ts` : les règles (jour en cours, cycle, séances, paliers). `src/textes.ts` : les mots proposés et les questions.
- `src/ecrans/` : entrée, réglages, fiche. `src/dessins.ts` : les paysages.
- CSP stricte, sans style en ligne : pas de `style="…"` dans le HTML, des classes ou `element.style`. `vite dev` ne la respecte pas, donc on vérifie toujours sur la version construite.
- Le chiffrement et la base changent rarement : tout changement de format doit relire les anciens journaux (`migrer`).
- `npm run e2e` : le parcours complet dans Chromium, avec un faux Face ID. Il vérifie aussi qu'aucune requête ne sort, que rien n'est lisible dans le téléphone et que rien ne dépasse de 320 à 430 px.

## Mise en ligne
- Chaque envoi sur `main` lance `.github/workflows/publier.yml` : tests, construction, mise en ligne, puis vérification que la page répond.
- À faire à la main, une seule fois : Settings → Pages → Source : « GitHub Actions » (Claude n'y a pas accès depuis le cloud). Tant que ce n'est pas fait, le workflow s'arrête sans erreur après la construction.
- Adresse prévue, à ne plus changer ensuite : https://lia323.github.io/journal-du-soir/

## Ce qui n'a pas pu être testé
- Un vrai iPhone : Face ID dans l'appli installée, contenu caché dans le sélecteur d'apps, clavier, calendrier des dates.
- Avant l'étape 5, il faut internet pour ouvrir l'appli, et il n'y a pas encore de sauvegarde.
