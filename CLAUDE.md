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
- Fin de journée, en option : si le thème « Foi » est choisi, le récap peut être suivi d'un verset d'encouragement. Le soleil se couche, le verset s'écrit, puis viennent trois phrases pour prier et le bouton « Amen ». L'animation dure une dizaine de secondes, un toucher la termine, et elle ne se joue qu'une fois par jour. Le verset se relit ensuite sans animation, et reste dans le récap. Un réglage l'enlève.
- Aucune culpabilité : pas de série à casser, pas de croix ni de rouge, un total qui ne fait que monter.
- Le champ positif s'appelle « Ce qui m'a fait du bien ».
- Nom : **Lueur**. L'adresse ne doit plus changer ensuite : en changer donnerait une appli vide.
- « Mes jours » : un **calendrier** (préféré à un chemin et à un ciel étoilé, pas assez clairs). À retenir : ce qui se comprend du premier coup d'œil.
- Un seul mot suffit pour que le jour compte. Un jour passé se remplit ou se corrige, sans mention « en retard ». Après minuit, la fiche de la veille reste proposée jusqu'à 4 h, et l'appli l'écrit noir sur blanc : sans ça, on croit que la date est fausse.
- Eau : paliers de 25 cl, de 50 cl à 2 L. Le suivant est proposé après 5 jours sur 7, jamais imposé.
- Pas : saisis à la main (une page web ne peut pas lire l'app Santé), avec la moyenne de la semaine comme repère. Paliers de 6 000 à 10 000. Le suivant est proposé quand une semaine entière tient le palier en moyenne (au moins 5 jours notés), « si elle s'est passée sans gêne ».
- Pour les deux : un nouveau palier commence toujours le lendemain, pour que ce qui est fait aujourd'hui reste fait. « Pas encore » fait taire la question une semaine. On peut redescendre quand on veut, et un jour sans rien de noté n'est jamais compté comme un zéro.
- Écriture facultative : une question par soir, en trois étapes (phrase à compléter, quelques lignes, question ouverte). On avance selon le nombre de textes écrits, pas selon les dates.
  - L'étape suivante se propose après dix textes, avant d'écrire et jamais pendant. « Pas encore » la fait taire pour cinq textes. Les réglages permettent de choisir, et de revenir en arrière.
  - À chaque soir sa question, même si celle de la veille est restée sans réponse. Une question répondue ne revient que quand tout son thème est passé.
  - Aux étapes 2 et 3, une piste aide à démarrer : trois choses à raconter, ou des premiers mots. « Plutôt une phrase à compléter » dépanne un soir, sans changer d'étape.
  - Énergie basse : une phrase à compléter d'office, sans proposer l'étape suivante. Un choix fait à la main ce soir-là passe avant, et ce qui est commencé garde sa question.
- Supprimer une fiche (demandé après des essais, pour refaire celle du jour et revoir la fin de journée) : tout en bas de la fiche, avec une confirmation. L'eau et les pas restent par défaut, car ils s'ajoutent au fil de la journée. Il reste une case vide et datée, sinon une autre fenêtre ouverte ferait revenir la fiche.
- Sauvegarde : un seul fichier chiffré, à ranger hors du téléphone (iCloud Drive conseillé). Code oublié = données perdues, dit clairement avant de créer le code.
  - Le code se retape à chaque sauvegarde : avec Face ID on ne le tape plus jamais, et une sauvegarde ne sert à rien s'il est oublié. S'il l'est, Face ID permet d'en choisir un autre.
  - Rappel doux sous « Ma fiche est rangée » : dès la troisième fiche s'il n'y a pas encore de sauvegarde, puis au bout de 30 jours, seulement si une fiche a changé entre-temps.
  - Reprendre une sauvegarde n'enlève jamais rien : sur un téléphone vide elle s'installe, sinon elle ajoute les jours qui manquent. Pour un jour écrit des deux côtés, la version la plus récente gagne, et on peut demander l'autre. L'écran dit ce qui va changer avant de le faire.
  - Pas de bouton « Tout effacer » (décidé) : enlever l'appli fait la même chose, sans risque de le toucher par erreur.
- Sans internet : Lueur s'ouvre et marche entièrement sans réseau, après une première ouverture avec. Seul le code est gardé pour ça, jamais les fiches. Une ligne en bas des réglages dit où en est la copie : prête pour la prochaine fois, vraiment ouverte (« Lueur s'ouvre aussi sans internet »), ou pourquoi elle n'a pas pu se ranger.
- Nouvelle version : elle se range en entier pendant qu'on se sert de l'ancienne, puis un message la propose sur l'accueil (« Mettre à jour » ou « Plus tard »). Sans réponse, elle s'ouvre à l'ouverture suivante, ou au retour après le verrouillage. Jamais pendant la fin de journée, et sans perdre un mot en cours.
- La ligne de points qui montre les pas reste sur la fiche et sur le récap (confirmé après essai).
- Style : pêche et bleu doux, une version de nuit, un paysage dessiné (le soleil dit l'énergie, le sentier les pas, le lac l'eau). Textes à la première personne. Maquette de référence : la page privée « Maquette journal de bord » sur Claude.

## Étapes
1. Base, code, chiffrement, fiche du jour. **En ligne, essayée sur l'iPhone.**
2. Récap dessiné et « Mes jours ». **En ligne, essayée sur l'iPhone.**
3. Habitudes, et la fin de journée par un verset. **En ligne, essayée sur l'iPhone.**
4. Sauvegarde. **En ligne, essayée sur l'iPhone : le fichier s'enregistre et se rouvre.** (Passée avant l'écriture : de vraies fiches n'existaient que dans le téléphone.)
5. Écriture guidée. **En ligne, à essayer sur l'iPhone.**
6. Sans internet, et les nouvelles versions qui s'annoncent. **En ligne, essayée sur l'iPhone : Lueur s'ouvre en mode avion (version 1.0.1).**

**Pause jusqu'au 10 janvier 2027** (décidée le 27/12/2026, le mode avion une fois réglé) : on ne touche plus à Lueur pendant deux semaines, pour voir à l'usage ce qui manque vraiment.

### Idées à trier le 10 janvier 2027
Celles qui viennent pendant la pause se notent ici au fur et à mesure, en une phrase et sans détail personnel (ce dépôt est public). On n'en construit aucune avant cette date : ce jour-là, on les trie ensemble.
- Habitudes, en option : « Lecture de la Bible », liée au thème « Foi » comme le verset du soir. Un chapitre pour commencer, puis voir s'il faut augmenter.
- Habitudes, en option : « Lecture libre ». Arriver petit à petit à un livre par mois d'ici un an. Aucune pression sur les dates : le rythme se décide en janvier.
- Habitudes, en option : des rappels de marche sur tapis dans la journée, par tranches de 10 ou 20 minutes, plutôt que tous les pas en une fois. Les 10 000 pas restent un objectif à long terme. À savoir : sans serveur, une appli installée depuis Safari ne peut pas sonner toute seule. Les rappels viendraient de l'iPhone, comme celui du soir, et Lueur montrerait les tranches faites.
- Fiche du jour : noter l'énergie et l'humeur en deux temps, dans la journée et le soir, pour les jours où elles changent. À décider : toujours deux réponses, ou une seconde seulement quand le soir est différent (la fiche doit rester courte). À prévoir : quelle énergie choisit le verset et la question du soir, ce que montrent le récap et le calendrier, et les anciennes fiches, qui n'ont qu'une réponse.

## Mode avion
- 27/12/2026, sur l'iPhone : la version 1.0.0 ne s'ouvrait pas, la 1.0.1 s'ouvre. **Pourquoi la première échouait n'est pas prouvé.** Sur ordinateur elle s'ouvrait déjà, même après avoir tué le navigateur et l'avoir relancé sans réseau, dans Chromium et dans deux générations du moteur de Safari (WebKitGTK 2.52 et 2.54), y compris en venant des versions 0.5, 0.6 et 1.0.0.
- Ce qui peut l'expliquer : la copie n'était pas encore rangée (le seul échec reproduit : appli fermée avant la fin du premier rangement) ; l'alerte de l'iPhone sur le mode avion, posée par-dessus Lueur ; Face ID seul qui ne répond pas ; un défaut propre à l'iPhone.
- L'alerte : à chaque ouverture, Safari contacte lui-même le site (connexion, page, `sw.js`), même quand la copie suffit. La page ne peut pas l'en empêcher. Il faut fermer l'alerte : Lueur est derrière.
- Version 1.0.1 : si la copie n'a pas pu se ranger, Lueur réessaie toute seule tant qu'elle est ouverte. Sans réseau, elle ne demande plus rien d'elle-même. La ligne en bas des réglages dit où en est la copie.
- Essayé, puis écarté : les chemins directs vers la copie (`addRoutes`, Safari 27), qui éviteraient l'alerte. Dans les deux moteurs, après une vraie fermeture et sans réseau, la page ne se retrouvait plus dans la copie. Ne pas y revenir sans un vrai iPhone pour essayer.
- Pour vérifier l'ouverture sans réseau, recharger la page ne prouve rien : il faut quitter le navigateur, puis le relancer.
- Si ça recommence : regarder une capture de ce qui s'affiche en mode avion, la ligne en bas des réglages, et la version d'iOS.

## Technique
- Vite + TypeScript, sans bibliothèque d'interface. Police Nunito incluse dans l'appli.
- `src/coffre.ts` : le chiffrement. Une clé de données au hasard (AES-GCM 256) chiffre le journal entier ; elle est enfermée par le code (PBKDF2-SHA-256, 1 000 000 de tours) et, en option, par Face ID (clé d'accès WebAuthn, extension PRF).
- `src/base.ts` : IndexedDB `lueur`. Uniquement des boîtes chiffrées, un numéro de version, et une copie de secours du début de session.
- `src/session.ts` : le journal lisible n'existe qu'en mémoire, entre l'ouverture et le verrouillage.
- `src/sauvegarde.ts` : le format du fichier (décrit dans le README, pour pouvoir le rouvrir sans l'appli). Chaque fichier a sa propre clé, enfermée par le code. Il est relu et rouvert avant d'être donné. `tests/sauvegarde-v1.lueur` est la toute première (réponses inventées) : elle doit s'ouvrir dans toutes les versions suivantes.
- `src/fichiers.ts` : la fenêtre de partage de l'iPhone. Le fichier est prêt avant le toucher, sinon l'iPhone refuse. Pas de téléchargement direct sur iPhone, sauf si le partage échoue : dans une appli installée, il peut laisser l'écran sans retour. Le champ qui choisit un fichier n'impose aucun type : Safari griserait le nôtre.
- `src/journal.ts` : les règles (jour en cours, cycle, séances, paliers, reprise d'une sauvegarde). `src/textes.ts` : les mots proposés. `src/questions.ts` : les questions du soir et leur ordre. Une fiche garde le texte de sa question : en changer un ne casse rien, mais la question compte alors comme jamais posée. Ton des questions : à la première personne, sans reproche, sans performance ni « victoire ».
- `src/versets.ts` : 56 références (68 versets), rangées par niveau d'énergie. La fiche ne garde que la référence (« Psaume 4.9 ») : ne jamais en changer ni en enlever une, sinon le verset disparaît des anciens récaps. Le verset du soir est le moins vu, en commençant par ceux qui vont avec l'énergie du jour.
- Texte des versets : **Segond 21**, recopié mot pour mot du site de l'éditeur (universdelabible.net, « Lire et écouter la Bible »), jamais de mémoire. Seules la majuscule du début et la ponctuation finale changent quand le verset est coupé ; « Eternel » s'écrit sans accent, comme dans cette traduction. Conditions de l'éditeur, lues dans ses mentions légales le 27/12/2026 : pas d'autorisation à demander jusqu'à 500 versets, si ce n'est ni un livre entier, ni plus de 50 % du texte de l'appli, avec la mention exacte (bas des réglages et README). Les versets en font environ un cinquième.
- `src/ecrans/` : entrée, réglages, accueil (les sections côte à côte), fiche (à remplir), écriture (le dernier coin de la fiche), récap, jours (le calendrier), habitudes, soir (la fin de journée), sauvegarde. `src/dessins.ts` : les paysages, de jour et de nuit. `src/voile.ts` : ce qui cache l'écran quand on quitte l'appli.
- `src/sw.js` : le service worker, qui garde le code dans le téléphone et le donne à chaque ouverture, même avec du réseau. `outils/hors-ligne.ts` le complète à la construction (version et empreintes), `src/hors-ligne.ts` est le côté page. À savoir :
  - Tout ou rien : un fichier absent, ou d'une autre version, et la nouvelle version n'est pas gardée. GitHub peut mélanger les deux pendant quelques minutes après une mise en ligne : la page réessaie au bout de 10 secondes, puis de moins en moins souvent.
  - Une version qui planterait au démarrage n'enferme personne : le navigateur cherche la suivante sans l'aide de la page. Il faut alors ouvrir Lueur deux fois.
  - Ne jamais retirer `sw.js` du site : les téléphones garderaient leur version pour toujours. Pour revenir en arrière, republier l'ancien code.
  - Les rangements s'appellent `lueur-` suivi de la date de construction. Une autre appli à la même adresse (`lia323.github.io`) partage ce rangement : ne jamais toucher aux noms qui ne commencent pas par `lueur-`.
  - Safari se bloque si on cherche une mise à jour pendant que la page se ferme (vu dans WebKit) : ne chercher qu'au retour dans l'appli.
- CSP stricte, sans style en ligne : pas de `style="…"` dans le HTML, des classes ou `element.style`. `vite dev` ne la respecte pas, donc on vérifie toujours sur la version construite.
- Le chiffrement et la base changent rarement : tout changement de format doit relire les anciens journaux (`migrer`). `tests/journal-etape-1.json` est un journal créé par la toute première version en ligne (réponses inventées) : il doit s'ouvrir dans toutes les suivantes. L'appli sert pour de vrai : ce format ne doit jamais casser.
- `npm run e2e` : le parcours complet dans Chromium, avec un faux Face ID. Il vérifie aussi qu'aucune requête ne sort, que rien n'est lisible dans le téléphone et que rien ne dépasse de 320 à 430 px.

## Mise en ligne
- Chaque envoi sur `main` lance `.github/workflows/publier.yml` : tests, construction, mise en ligne, puis vérification de chaque fichier en ligne, comme le fera le téléphone.
- GitHub Pages activé à la main le 27/12/2026 (Settings → Pages → Source : « GitHub Actions » ; Claude n'y a pas accès depuis le cloud).
- Adresse, à ne plus changer : https://lia323.github.io/journal-du-soir/

- Tout en bas des réglages : la date et l'heure de la version installée. Une nouvelle version s'annonce quelques secondes après l'ouverture. Si rien ne vient, réessayer dix minutes plus tard (GitHub peut donner les anciens fichiers pendant ce temps).

## Vue des applis ouvertes
- Premier essai sur l'iPhone, le 27/12/2026 : la fiche se lisait dans la vignette de l'appli. L'iPhone fige l'image avant de prévenir la page, donc un voile posé à ce moment-là arrive trop tard. Une page web n'a aucun moyen garanti de l'empêcher. Le verrou « Exiger Face ID » de l'iPhone ne s'applique pas aux applis installées depuis Safari (selon l'aide de Progressier, pas confirmé par Apple).
- Ce qu'on fait : l'écran de fin (« Ma fiche est rangée ») ne montre aucun mot ni chiffre de la fiche, et le voile se lève dès que le doigt part du bas de l'écran. **Vérifié sur l'iPhone : on ne lit plus la fiche.** Garder ces deux protections dans les prochains écrans.

## Essayé sur l'iPhone
- Installation, code, Face ID, voile du bas de l'écran, passage d'une section à l'autre en glissant, sauvegarde dans l'app Fichiers et sa relecture, ouverture en mode avion : ça marche.
- Le coucher de soleil et les graphiques : validés tels quels, à garder.

## Ce qui n'a pas pu être testé
- Sur un vrai iPhone : la couleur de la barre du haut quand la nuit tombe. (Essayée sur ordinateur dans Chromium et dans WebKit, le moteur de Safari.)
- Sur un vrai iPhone : l'annonce d'une nouvelle version, et Face ID en mode avion (l'appli s'ouvre, mais on ne sait pas si c'était avec Face ID ou avec le code). (Essayées sur ordinateur dans Chromium et dans WebKit, en coupant le site.)
