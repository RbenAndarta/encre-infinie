# Rejouer le diagnostic T1, sans écrire dans le dépôt

Le résultat livré est `mesures-head.json` : 138 relevés, 66 rouges, 0 erreur d’ouverture, deux contre-preuves réussies. Il mesure **ac27d17**, avant T1, à 1320×840 et 1470×800. L’exécution sort volontairement avec le code 1 lorsque la prose dépasse la borne.

Les relevés ont été faits sur le build extérieur déjà disponible, après vérification que `index.html` et tous les modules TS de son instantané étaient identiques au dépôt ac27d17. Seul l’identifiant de version du build était défini par le harnais. Les états Dynamique et conflit ont ensuite été vérifiés séparément; le JSON final les remplace dans les 138 relevés, sans doubler les lignes. Les logs de ces vérifications sont conservés. `execution-final.log` résume le JSON final.

1. Se placer dans ce dossier de preuves. Node, Chrome et les dépendances déjà présentes du dépôt suffisent; aucune installation n’est nécessaire.
2. `node construire.mjs` : extrait le commit par `git archive`, compile avec Vite dans un nouveau `/private/tmp/encre-t1-prose-*`, et imprime le chemin `dist`. Configuration et cache restent hors dépôt. Le nom de version `T2 ac27d17` reproduit celui du build utilisé, pas une reprise du chantier T2.
3. `node servir.mjs CHEMIN_DIST 4199` : démarrer ce serveur statique extérieur et noter son PID. Utiliser un autre port libre au besoin; **jamais 5173 ni 4180**.
4. `ENCRE_URL=http://127.0.0.1:4199 node mesurer.mjs` : Chrome **headless**, profil temporaire créé par Playwright, deux contextes isolés. `?seed=1` coupe la persistance; les seuls cas Galerie utilisent une base du profil temporaire, sur cet autre port. Aucun accès au profil ou à l’IndexedDB de Reda.
5. Lire `mesures-head.json`, les captures et la dernière ligne de console; arrêter **seulement** le serveur lancé, avec `kill -TERM SON_PID`. Le navigateur se ferme dans `finally`.

`ENCRE_REF=HEAD node construire.mjs` permet une future mesure après T1, toujours par copie extérieure. `ONLY=studio-Dynamique,prefs-variantes` limite les cas. Les chemins du dépôt et des preuves sont fixés à la machine de Reda; `ENCRE_REPO` ajuste le constructeur, `ENCRE_URL` le port du harnais. Rejouer réécrit seulement les preuves de ce dossier.

Le diagnostic actuel relève les textes des `p`, notes, lectures, aides et états connus qui existent dans une surface ouverte, y compris le corps accessible par défilement. Il ne confond pas « initialement sous la limite de scroll » avec « absent ». Les candidats en texte direct sont archivés à part; données utilisateur et libellés de contrôle ne deviennent pas de la prose.

La borne rouge actuelle est **plus de 8 mots par bloc permanent hors Aide**. C’est un diagnostic préalable, pas encore l’intégralité du futur banc vert : celui-ci distinguera lectures approuvées/alertes et explications, vérifiera une ligne réellement rendue, les ⓘ au clavier/toucher sur deux lignes et toutes les variantes de sûreté. Toute reclassification en « lecture » devra correspondre à un état vérifiable, sans simplement changer la classe CSS. Ajouter une contre-preuve en remplaçant un `p` par un `div` non classé, et une fausse lecture explicative, pour interdire ces échappatoires.

Les deux contre-preuves mesurées sont une phrase injectée de dix mots dans Calques (+1 violation), puis son remplacement par « Calque actif : Sans nom » (aucune violation ajoutée). Calques sert de témoin propre. Aucun source de l’application n’a été modifié pour ces injections : elles vivent dans le DOM du seul contexte de banc.

À compléter pour le vert : sauvegarde suspendue/perte graphique, palettes illisibles, Galerie/secours, polices/glyphes indisponibles, SVG/PDF sur traits gommés/doux, pertes de rejeu. Conserver des messages courts et **persistants tant que leur cause demeure**, ainsi que les actions de sortie. Une alerte de sauvegarde ne devient pas un toast de trois secondes.

`inventaire-prose.csv/json` contient 90 blocs et une décision par bloc; `vocabulaire.csv/json` contient 74 propositions. `infobulles.csv/json` recense 360 sites statiques de title/titre/hint et helpers, dont 189 explications de plus de 8 mots : ce sont des sites source à trier par contexte, pas 360 bulles simultanément visibles. `risques-textes.txt` est le grep des bancs avec `rg-patrons.txt`.
