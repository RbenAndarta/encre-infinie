# DOSSIER DE GATE — CHANTIER « DESSINER AVEC L'IA »

> **État de ce document : 2026-09-05, branche `vague10-theme`.**
> **Dernier commit de code : `1e991a5`**, la vague finale de branche du MCP.
> Elle solde les sept constats corrigibles de la **revue finale de branche**
> (§ 5.3). **L'arbre est propre, plus rien n'est en vol.**
> ⚠️ Les tailles de fichiers du § 5 décrivent l'état `2a7c2a5`, celui que la
> revue a jugé — tout le reste du dossier décrit l'état d'aujourd'hui.
>
> **`main` est INTACT à `799d752`.** Rien n'a été mergé, rien n'est déployé,
> aucun serveur n'écoute ailleurs que sur `127.0.0.1`.
>
> Trois sous-projets sont clos et attendent ton ressenti :
> **API interne** (`4683067`), **tas 2 UX des outils** (`33c308a`),
> **MCP** (`1e991a5`). L'agent par clé API est **PARQUÉ** : la seule porte IA
> de ce chantier est le MCP, avec **ton abonnement Claude**.
>
> ⚠️ **Deux pièges de port, à connaître avant de commencer.**
> **5173 est TON canevas** : un onglet neuf sur 5173 prend la main sur ton
> document (verrou d'écriture) — si tu en ouvres un pour un test, referme-le
> aussitôt. **5174 est le port des bancs** : ne joue jamais un geste de ressenti
> dessus, et ne lance jamais `banc:api` sans `ENCRE_URL=…5174` (son défaut est
> 5173, et il écrirait dans ton document).

## À quoi sert ce document

C'est le SEUL document dont tu as besoin pour ce gate. Il ne recopie rien : il
**ordonne** et **renvoie**. Les gestes détaillés, les chiffres et les autopsies
vivent ailleurs et y restent.

| tu veux | va dans |
|---|---|
| l'ordre, les questions, ce qui a changé, ce qui ne marche pas | **ce fichier** |
| ce que la façade sait faire, et comment l'appeler | `docs/api.md` (486 lignes, écrit pour qui APPELLE) |
| comment brancher le MCP, et ce qu'il ne fait pas | `docs/mcp.md` (185 lignes, installation + dépannage) |
| pourquoi une décision a été prise sans toi | les trois registres, § 4.3 ci-dessous |

**Où noter tes constats** : `docs/gate-manuel-constats.md`, le registre vivant du
gate manuel. Il va jusqu'au **constat n°33** ; les tiens commencent donc au
**n°34**. Sa forme est fixe : une ligne par constat, avec `N° | Famille |
Constat | État`, puis une section d'autopsie quand le constat en mérite une.

---

## ⏱️ Combien de temps, et par où commencer

Le parcours complet fait **37 gestes en quatre blocs**, soit ~2 h 30.

| tu as | fais |
|---|---|
| **10 min** | le **bloc A** seul — c'est le seul qui puisse tout arrêter |
| **45 min** | bloc A, puis le **bloc D** en entier (le MCP de bout en bout, 18 gestes) — c'est le livrable neuf, et le seul dont une partie n'est vérifiable QUE par toi |
| **1 h 30** | A + D + le **bloc C** (les 12 tranches d'UX des outils, un geste chacune) |
| **~2 h 30** | tout, dans l'ordre A → B → C → D |

**L'ordre A → B → C → D n'est pas décoratif** : le bloc A prouve que rien n'a
bougé, le bloc B prouve que la façade répond, le bloc C juge les gestes de la
main, le bloc D branche l'IA par-dessus les trois.

Sur les gestes marqués **banc**, `?seed=N` coupe la persistance : joue-les sans
risque. Sur les gestes marqués **ressenti**, tu es sur ton vrai document —
annule tes traits d'essai en sortant.

---

# § 1 — LE PARCOURS ORDONNÉ

## § 1.0 — BLOC A : LE NEUTRE (2 gestes, ~10 min) — LE SEUL BLOQUANT

Tout ce chantier tient sur une promesse : **l'application sans `?pont=1` doit
être EXACTEMENT celle d'avant**. Si elle ne l'est pas, rien d'autre n'a de
valeur.

- [ ] **A.1 — DESSINE DEUX MINUTES, SANS RIEN OUVRIR.** Ton URL habituelle,
  `http://localhost:5173/`, **sans aucun paramètre**. Trait, pression, départ
  lent, zoom, pan, undo, calques. Puis **50 traits rapides d'affilée**.
  **À REGARDER** : la pointe. Rien ne doit avoir bougé depuis ton dernier test,
  et **rien de neuf ne doit être visible à l'écran** — pas de badge, pas de
  bouton, pas de pastille.
  **Si quelque chose te chiffonne ici, tout s'arrête là.**
  *(Ce que la mesure dit : le morceau du pont est un chunk séparé de **1,70 ko
  gzip** qui n'est chargé que si l'adresse porte `?pont=1` ; la garde de la
  tranche T2 du MCP a vérifié qu'un onglet ordinaire ne demande **aucune
  ressource** du pont, et la revue finale de branche que le chunk principal ne
  porte **aucun** des sept marqueurs du pont — § 3.1.)*

- [ ] **A.2 — RIEN DANS L'ONGLET RÉSEAU.** Toujours sur `http://localhost:5173/`
  sans paramètre : ouvre les devtools, onglet Réseau, recharge.
  **À REGARDER** : aucune requête vers un morceau nommé `pont`.
  Puis, dans la console : **`encre.pont` doit valoir `undefined`**. C'est le
  fait à lire pour savoir si un document est piloté — la poignée n'existe que
  dans un onglet qui porte `?pont=1` (`docs/api.md:463`).
  *(C'est la contre-preuve d'A.1 : A.1 dit « je ne vois rien », A.2 dit « il n'y
  a rien ».)*

**Ce que le bloc A ne couvre pas** : les 12 tranches du bloc C **changent
délibérément** des gestes de la main (⇧, ⌥, Échap, la gomme, le panneau
Calques). Elles ne sont donc pas « du neutre » — c'est le bloc C qui les juge.

---

## § 1.1 — BLOC B : LA FAÇADE PAR LA CONSOLE (5 gestes, ~20 min)

`window.encre` est la façade typée du document vivant : **46 commandes**,
schémas fermés, une enveloppe `{ ok, sortie }` ou `{ ok, erreur }` qui ne jette
jamais. C'est le socle commun de tout le chantier, et c'est aussi **ton outil de
test en développement**.

**Ouvre la console des devtools sur ton onglet ordinaire.** Aucun paramètre
d'URL n'est nécessaire : la façade est toujours là. Les commandes sont
**ressenti** (elles écrivent dans ton document) — garde ⌘Z sous la main.

- [ ] **B.1 — ELLE SE DÉCRIT.**
  ```js
  encre.version
  await encre.appeler('api.version')
  await encre.appeler('api.aide', { commande: 'dessin.chemins' })
  ```
  **À REGARDER** : `api.aide` rend une description en français lisible. C'est
  exactement ce texte que Claude lira comme description d'outil au bloc D — si
  elle est obscure ici, elle le sera là-bas.

- [ ] **B.2 — LE CADRE « MILLE », ET UNE MAISON EN QUATRE CHEMINS.**
  Le geste de bout en bout de `docs/api.md:62`. **1000 unités = la largeur du
  cadre**, et une unité = un pixel de dessin.
  ```js
  const rep = await encre.appeler('reperes.creer', { nom: 'atelier' })
  await encre.appeler('session.cadre', { cadre: { type: 'repere', id: rep.sortie.id } })
  await encre.appeler('style.definir', { nom: 'trait', brosse: 'plume', taille: 4, couleur: '#1b1b20' })
  await encre.appeler('dessin.chemins', {
    objet: 'maison/murs',
    chemins: [
      { d: 'M 300 700 L 300 450 L 700 450 L 700 700 Z', style: 'trait' },
      { d: 'M 280 450 L 500 300 L 720 450',             style: 'trait' },
      { d: 'M 450 700 L 450 560 L 560 560 L 560 700',   style: 'trait' },
    ],
  })
  ```
  **À REGARDER** : la maison apparaît **à l'échelle du cadre**, pas à celle du
  monde. Puis `⌘Z` : combien de pas pour tout retirer ? (Réponse attendue : un
  par appel de `dessin.chemins`, pas un par chemin.)

- [ ] **B.3 — ELLE REGARDE CE QU'ELLE A FAIT.**
  ```js
  const vu = await encre.appeler('vision.capturer', {
    annoter: { grille: 100, graduations: true, objets: true },
  })
  ```
  Colle `vu.sortie.image` dans un onglet neuf.
  **À REGARDER** : la grille, les graduations et le nom `maison/murs` sont
  dessinés **sur l'image**, jamais dans ton document. Et surtout : **est-ce que
  l'image est lisible ?** C'est ce que le modèle verra.
  ⚠️ Une capture **fige la frame** le temps du rendu et de l'encodage : voir
  l'arbitrage § 2.7.1.

- [ ] **B.4 — LE RYTHME VIVANT, ET LA MAIN QUI GAGNE.** Le premier morceau
  **visible** de la façade.
  ```js
  await encre.appeler('session.rythme', { rythme: 'vivant', vitesse: 900 })
  await encre.appeler('dessin.chemins', { chemins: [{ d: 'M 120 850 C 400 780 620 900 900 830', style: 'trait' }] })
  ```
  **À REGARDER** : le trait se dessine sous tes yeux, à 900 unités de cadre par
  seconde. Il emprunte **le ruban provisoire de la main** — ce n'est pas un
  trait « comme » le tien, c'en est un. Regarde son **fondu**, sa **matière**,
  son **grain**.
  Puis recommence, et **pose ta pointe au milieu** : le trait de la façade
  s'arrête et **disparaît**. C'est un arbitrage, § 2.6.1.

- [ ] **B.5 — LE BROUILLON, UN SEUL ⌘Z.**
  ```js
  await encre.appeler('brouillon.ouvrir', { nom: 'essai' })
  await encre.appeler('dessin.primitive', { forme: 'etoile', /* … */ })
  await encre.appeler('brouillon.valider')
  ```
  **À REGARDER** : un calque « Brouillon IA » naît au-dessus, devient actif,
  puis disparaît à la validation. **Un seul ⌘Z retire tout le dessin.**
  ⚠️ Deux réserves écrites dans `docs/api.md:399` : un « Rétablir » juste après
  un `rejeter` laisse le calque sans son lot, et un rechargement pendant qu'un
  brouillon est ouvert laisse son calque dans le document.

---

## § 1.2 — BLOC C : LES 12 TRANCHES D'UX DES OUTILS (12 gestes, ~45 min)

Douze tranches livrées entre le 04/09 et le 05/09 (26 commits, `1fc7d02` →
`33c308a`), **toutes sur des gestes de la main**. Un geste chacune. Ce sont
elles qui ont le plus de chances de te déplaire : elles touchent tes doigts.

Serveur : `npm run dev`, **sans `?seed=`** — c'est ton canevas que tu juges.
Chaque ligne renvoie à son registre : `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md`.

- [ ] **C.1 — LES CRANS DE 15° SUR LA FORME CRISTALLISÉE** *(T1, `8bf2f95`..`eb0416b`)*
  Trace une ligne, **maintiens** jusqu'à la cristallisation, puis tourne-la en
  tenant **⇧**.
  **À REGARDER** : elle s'accroche par crans de 15°. Puis fais la même chose sur
  un polygone ou une ellipse cristallisés : **⇧ n'y fait pas des crans**, il y
  fait une rotation libre avec aimant. ⚠️ **Trois sens de ⇧ coexistent
  maintenant** — c'est l'arbitrage § 2.1.1, le plus important du bloc.
  ⚠️ Pour relâcher ⇧ proprement, **relâche ET bouge la pointe** : ⇧ relâché sur
  une pointe immobile pose le trait **cranté** (§ 2.1.2).

- [ ] **C.2 — ⌥ CONTRAINT LE CERCLE ET LE CARRÉ** *(T2, `eb0416b`..`65bd510`)*
  Cristallise une ellipse, puis tiens **⌥** pendant que tu la redimensionnes.
  **À REGARDER** : elle devient un cercle. Puis recommence en pressant **⇧
  d'abord, ⌥ ensuite** — et regarde bien le moment du relâché.
  ⚠️ **Le résultat dépend de l'ordre des touches, et il SAUTE** : mesuré à
  45 px sur un ovale de 200 × 110. C'est l'arbitrage § 2.1.3.

- [ ] **C.3 — LE TEXTE ANNONCE SON CONTOUR PENDANT QU'ON TAPE** *(T3, `65bd510`..`7477c23`)*
  Outil Texte, tape une ligne.
  **À REGARDER** : la note du panneau dit **« Posé en CONTOURS »** en tête, et
  le toast le redit à la pose. Les lettres sont creuses — c'est voulu, c'est
  l'attribut *Outline*, et le dossier de gate global le dit à son § 5.3.
  ⚠️ Deux défauts nommés : la phrase est **au passé** pendant qu'on tape
  (« se posera » serait juste), et les compteurs de la note restent à zéro
  pendant toute la frappe (§ 2.4.1).

- [ ] **C.4 — L'INDICATEUR DE CRISTALLISATION, ET SA SORTIE** *(T4, `7477c23`..`dcc98d9`)*
  Trace une forme et maintiens jusqu'à la cristallisation.
  **À REGARDER** : une **pastille en haut au centre** apparaît, avec le mot
  « Échap pour annuler le trait ». Sa **place** et son **mot** sont à juger.
  Puis passe en plein écran (⇧F) et refais-le.
  ⚠️ **En plein écran, Échap pendant un trait ordinaire annule le trait au lieu
  de sortir du mode** — décision assumée (« on quitte le plus intérieur
  d'abord »), à confirmer : § 2.2.4. Le bouton de sortie et ⇧F restent
  disponibles.

- [ ] **C.5 — LES SEUILS DE QUICKSHAPE SONT RÉGLABLES** *(T5, `dcc98d9`..`df2618e`)*
  Préférences → trois réglages : **le délai (1 000 ms)**, **la tolérance
  d'immobilité (3 px écran)**, **actif / inactif**.
  **À REGARDER** : ils changent bien le comportement, **sur les traits
  SUIVANTS** (un réglage ne mord pas sur le trait en cours — c'est écrit dans le
  panneau, § 2.9.1). Descends le délai à 400 ms : est-ce que ça se sent mieux
  que la seconde que tu avais tranchée le 2026-08-19 ?
  ⚠️ Bug **préexistant** découvert ici : « Valeurs d'usine » ne réapplique ni le
  thème, ni la main, ni la barre, ni les gestes (§ 4.2).

- [ ] **C.6 — LA GOMME PAR NIVEAU DE ZOOM** *(T6, `df2618e`..`81f1676`)*
  Pose trois familles de traits à trois zooms très différents dans le même
  document. Prends la **gomme au trait**, ouvre son popover : un bouton
  **« Cette échelle »**.
  **À REGARDER** : allumé, un passage de gomme ne mord que les traits de
  l'échelle courante — la fenêtre vaut **trois octaves** (entre huit fois plus
  fin et huit fois plus gros).
  ⚠️ Le bouton **n'apparaît que sous « Trait »** : la gomme au passage (pixel,
  le défaut) n'est pas filtrée. Et « trois octaves » est du jargon (§ 2.4.2).

- [ ] **C.7 — LA SUPPRESSION D'UN DOCUMENT EN PREND UNE COPIE** *(T7, `c04ea01`..`81b4be2`)*
  **banc** — fais-le sur un document d'essai, pas sur ton travail.
  Galerie, supprime un document.
  **À REGARDER** : un toast qui **nomme la copie de secours** prise avant la
  suppression. Elle survit à la fermeture de la session.
  ⚠️ **Sur quota disque plein, la suppression est REFUSÉE** (la copie est
  impossible) — § 2.10.1. Et le temps de copie d'un **gros** document n'a jamais
  été mesuré : c'est ce geste-là qui le dira.

- [ ] **C.8 — LA COPIE DE SECOURS A UNE SORTIE** *(T8, `81b4be2`..`17d6682`)*
  Dans la Galerie, la ligne « Copie de secours » de C.7.
  **À REGARDER, à l'œil** : sa lisibilité **dans les deux thèmes**, et avec une
  vingtaine de documents dans la liste. Deux boutons : **Restaurer dans un
  nouveau document**, et **Jeter** (en deux temps armés).
  ⚠️ Trois choses à juger : les libellés sont longs, la date est **absolue**
  (pas « il y a deux heures »), et **« Restaurer » n'ouvre pas** le document
  restauré (§ 2.10.2).

- [ ] **C.9 — « SÉLECTIONNER LE CONTENU » DEPUIS LE PANNEAU CALQUES** *(T9, `954181a`..`33d16fb`)*
  Menu d'un calque : une entrée neuve **entre « Solo » et « Vider le calque »**.
  **À REGARDER** : elle sélectionne tout le contenu du calque, **et le rend
  actif**. Puis ouvre le menu d'un calque **tout en bas de l'écran** : il doit
  être **entièrement visible** (il débordait de 124 px sur 800, « Vider » et
  « Supprimer » étaient injoignables).
  ⚠️ Sur un calque dont **tous** les traits sont verrouillés à l'objet, le
  message dit « Ce calque est vide » — **et il ment** (§ 2.4.4).

- [ ] **C.10 — LES SÉLECTIONS NOMMÉES** *(T10, `33d16fb`..`5a3d796`)*
  Fais une sélection au lasso, puis **« Plus ⋯ »** → enregistrer la zone sous un
  nom. Désélectionne, puis rappelle-la depuis le même menu.
  **À REGARDER** : elle revient exactement. Le bouton « Plus » reste seul et
  atteignable **même sans sélection**, dès qu'une zone existe.
  ⚠️ **Le nom se saisit dans un `window.prompt`** du navigateur (§ 2.4.3), et
  surtout : **un rebasage d'origine tue TOUTES tes zones d'un coup** — c'est
  l'arbitrage le plus coûteux du bloc, § 2.3.1.

- [ ] **C.11 — ⇧ TENU AU POSÉ : CE TRAIT-LÀ EST UNE LIGNE** *(T11, `5a3d796`..`66023e1`)*
  Tiens **⇧ AVANT de poser la pointe**, puis trace.
  **À REGARDER** : c'est une ligne droite, **à la pression du posé** (la
  pression ne varie pas sur sa longueur). Relâche ⇧ en cours de trait : **ça
  reste une ligne**. Presse ⇧ **après** le posé : **rien ne change**.
  **À REGARDER aussi** : la symétrie s'applique, le guide est coupé, et un
  **tap** sous ⇧ pose un point accroché.
  ⚠️ C'est cette tranche qui rend le ⇧ de C.1 discutable (§ 2.1.1).

- [ ] **C.12 — LE MODE LIGNE PERSISTANT** *(T12, `66023e1`..`0e38d6c`)*
  Le bouton de mode ligne dans la barre latérale, ou la **touche A**.
  **À REGARDER** : le bouton s'allume, tous les traits suivants sont des lignes,
  **Échap** en sort. Trois choses à juger :
  1. **Un seul Échap produit deux effets visibles** quand le mode est allumé
     (le mode s'éteint ET la sélection tombe) — § 2.2.3 ;
  2. **le survol de la souris recouvre le fond d'un bouton allumé** (préexistant,
     visible sur trois bascules, surtout en thème clair) — § 2.2.2 ;
  3. **le bouton reste allumé sous la gomme**, où le mode n'agit pas — et
     c'est exactement la question de doctrine du § 2.2.1.

---

## § 1.3 — BLOC D : LE MCP DE BOUT EN BOUT (18 gestes, ~45 min)

**C'est le livrable neuf, et le seul dont une partie n'est vérifiable QUE par
toi.** Cinq tranches (`1574214`, `a22987c`, `3afe310`, `3eaa376`, `9d3313e`),
plus les deux vagues de correctifs qui les ont soldées (`2a7c2a5`, `1e991a5`).
Ce parcours **fusionne** les trois scripts de gate des rapports T2, T4 et T5,
sans doublon.

> **Ce que ça fait** : tu branches ce dépôt dans TON Claude Code, et **ton
> abonnement** dessine dans ton canevas. Aucune clé API, rien vers un serveur
> tiers. Le serveur tourne chez toi, écoute `127.0.0.1` seulement, et exige un
> jeton.

**Prérequis** : `npm run dev` sur **5173** (ton canevas). Ne joue rien de ce
bloc sur 5174.

### D.1 — L'installation et la découverte

- [ ] **D.1.1 — INSTALLER LE SERVEUR.**
  ```bash
  npm --prefix serveur install
  ```
  Puis ouvre **Claude Code à la racine du dépôt** : il propose d'approuver le
  serveur `encre` (le `.mcp.json` du dépôt le déclare : `node serveur/mcp.js`).
  Tape `/mcp`.
  **À REGARDER** : le serveur `encre` est listé, et il annonce des **outils**,
  des **ressources** ET des **invites**.

- [ ] **D.1.2 — LES OUTILS SONT LÀ AVANT L'ONGLET.** Ferme tout onglet du
  canevas. Session Claude Code neuve. Demande la liste des outils du serveur.
  **ATTENDU : ~48 outils `encre_*`** — les 46 commandes de la façade plus
  `encre_pont_lien` et `encre_pont_etat`.
  ⚠️ **Au tout premier lancement il n'y en aura que DEUX**, parce qu'aucun
  onglet ne s'est jamais connecté et qu'aucun cache de schémas n'existe. C'est
  normal : fais D.2.1, ferme l'onglet, relance la session, et refais ce pas.

- [ ] **D.1.3 — UN APPEL SANS ONGLET REFUSE EN DISANT QUOI FAIRE.** Toujours
  sans onglet, demande à Claude de dessiner quelque chose.
  **ATTENDU** : un refus **en français** qui **NOMME l'outil** (« L'outil
  `dessin_chemins` existe, mais aucun onglet… ») et donne un lien contenant
  `?pont=1`. **Surtout pas une attente de 60 s.**

### D.2 — L'appairage et le badge

- [ ] **D.2.1 — LE LIEN D'APPAIRAGE.** Demande à Claude : *« donne-moi le lien
  d'appairage »*. Il appelle `encre_pont_lien` et rend une adresse de la forme
  `http://localhost:5173/?pont=1&jeton=…`. Ouvre-la.
  **À REGARDER, au pixel** : le badge de pilotage affiche
  **« Pilotage · 0 · agent connecté »** ; la barre d'adresse **ne porte plus
  `jeton=`** mais garde `?pont=1`. Recharge la page : le badge revient **sans
  qu'on recolle le jeton** (il est rangé dans le stockage local).
  ⚠️ Le contenu du badge est un arbitrage : § 2.8.5.

- [ ] **D.2.2 — LA RECONNEXION RÉVEILLE LE CLIENT.** Sans relancer la session
  Claude, laisse l'onglet appairé.
  **ATTENDU** : Claude retrouve les ~48 outils **sans qu'on relance la
  session** (une notification `tools/list_changed` part à la transition
  « absence → présence » de l'onglet).

### D.3 — Le neutre sous pont

- [ ] **D.3.1 — LE PREMIER TRAIT N'A PAS BOUGÉ.** Onglet appairé, badge allumé.
  Dessine **une dizaine de traits rapides**.
  **À REGARDER** : la pointe. Le pont n'a **aucun travail par frame** — s'il
  accroche ici, tout le reste est sans valeur.
  *(Mesuré par la garde de la tranche T2 : p95 à 18,3 ms sous agent.)*

- [ ] **D.3.2 — DESSINER PENDANT QUE L'AGENT PARLE.** Demande à Claude de poser
  une longue série de chemins, et **dessine en même temps**.
  **À REGARDER** : ton trait sous la pointe reste net, et les traits de l'agent
  n'apparaissent **qu'entre tes gestes** — la file ne draine pas pendant un
  trait de la main. C'est la promesse centrale du chantier.

### D.4 — Ce que Claude voit et fait

- [ ] **D.4.1 — CLAUDE VOIT SON DESSIN.** Fais-lui poser quelques traits, puis
  demande-lui de **regarder** la vue (`largeurPx: 512`).
  **À REGARDER** : l'image s'affiche **dans la conversation** — une vignette,
  pas un pavé de base64. Vérifie qu'il **commente ce qu'il voit**, qu'il cite
  les chiffres de la légende du cadre, et qu'il sait ensuite poser un trait
  **au bon endroit**.

- [ ] **D.4.2 — LE CRITÈRE DE GATE DE LA SPEC.** Dis-lui, mot pour mot :
  > *dessine une spirale au repère 3, capture-la, puis mesure les frames pendant
  > 100 chemins*
  **À REGARDER** : la spirale arrive, la capture revient **en IMAGE**, les
  chiffres de `perf.mesurer` arrivent, et **un seul ⌘Z retire tout**.
  ⚠️ **Le repère se désigne par son `id`, un nombre — jamais par son nom.**
  Refais la phrase en disant **« au repère Test »** : le refus doit **nommer
  l'argument** et **citer la valeur reçue**, jamais rendre un `NaN` :
  > *l'invite dessiner refuse un argument : « repere » doit être l'id NUMÉRIQUE
  > d'un repère, pas un nom (reçu « Test ») — les ids se lisent dans la
  > ressource `encre://reperes`, ou par l'outil `reperes_lister`*

  **À REGARDER** : la valeur que tu as tapée est bien citée (bornée à
  40 caractères), et le message dit **où** trouver le bon id. Un `NaN` ou un
  message muet est un constat à ouvrir. C'est un arbitrage assumé : § 2.8.3.

- [ ] **D.4.3 — LES INVITES.** Dans Claude Code, tape `/mcp__encre__` et regarde
  la complétion.
  **ATTENDU** : `dessiner`, `critiquer`, `tester`.
  ⚠️ **C'est le seul point de `docs/mcp.md` qu'aucun banc n'a pu prouver** — la
  complétion des invites dans Claude Code n'est pas vérifiable au code. Si elle
  n'apparaît pas, c'est un constat à ouvrir.

- [ ] **D.4.4 — L'INVITE `dessiner` EN VRAI, ONGLET OUVERT.** Lance
  `/mcp__encre__dessiner` avec l'**id** d'un repère et « une maison simple, au
  trait ».
  **À REGARDER, dans le message rendu** : une ligne qui dit, textuellement,
  > *Image jointe : OUI — c'est la capture du cadre, à l'échelle décrite
  > ci-dessus.*

  puis la vignette. L'invite **ne promet plus une image « ci-jointe »** dans son
  texte : elle décrit le cadre (1000 unités de large, grille de 100), et c'est
  cette ligne-là qui dit l'état réel. Vérifie ensuite qu'il ouvre bien un
  **brouillon** avant de poser quoi que ce soit.
  ⚠️ Les étapes de l'invite citent les noms d'**outils soulignés**
  (`brouillon_ouvrir`, `dessin_chemins`, `vision_capturer`…), avec une phrase
  qui dit que la documentation écrit les mêmes commandes en pointé et qu'il n'y
  a **rien à convertir**. C'est cohérent avec ce que Claude appelle
  vraiment — sauf dans un endroit, § 2.8.7.

- [ ] **D.4.5 — LES RESSOURCES.** Tape `@` et cherche `encre://`.
  **ATTENDU : sept ressources** — `encre://document`, `encre://calques`,
  `encre://reperes`, `encre://objets`, `encre://style`, `encre://capture/vue`
  (les six qui passent par une commande de lecture), plus **`encre://api`**, la
  documentation lue **sur le disque**. Un **gabarit** s'y ajoute,
  `encre://capture/repere/{id}`, qui n'apparaît pas dans la même liste.
  Joins `encre://reperes` à un message : Claude doit le lire **sans appeler
  d'outil**.

- [ ] **D.4.6 — SANS ONGLET : LES RESSOURCES, PUIS L'INVITE.** Ferme l'onglet.
  1. Demande `@encre://document`. **ATTENDU** : un refus en français qui nomme
     `encre_pont_lien`.
  2. Demande `@encre://api` dans la même situation. **ATTENDU : elle DOIT
     passer** — c'est la seule qui se lit sur le disque, et elle reste donc
     lisible **avant tout appairage**.
  3. Relance `/mcp__encre__dessiner`, toujours sans onglet.
     **À REGARDER** : la même ligne qu'en D.4.4, mais retournée, et **avec la
     bonne cause** :
     > *Image jointe : NON — aucun onglet Encre Infinie n'est connecté — appelle
     > l'outil `encre_pont_lien`, ouvre le lien qu'il rend, puis relance cette
     > invite. N'attends aucune capture dans ce message et ne décris pas ce que
     > tu n'as pas vu…*

     **Le diagnostic doit être JUSTE.** Il y a cinq causes distinctes (pont en
     panne, aucun onglet, le pont a jeté, la commande a refusé, une sortie sans
     image) : celle-ci doit citer `encre_pont_lien`, et **surtout pas**
     `vision_capturer` — envoyer le modèle rouvrir un lien qui n'y est pour rien
     serait pire que le silence.

### D.5 — Les sorties

- [ ] **D.5.1 — « COUPER » PENDANT QUE CLAUDE DESSINE.** Lance-lui un long
  travail, et clique **« Couper »** sur le badge.
  **À REGARDER** : ça s'arrête **vraiment**, le brouillon est rejeté, le badge
  s'éteint. Le toast dit, en une phrase :
  > *agent (MCP) déconnecté(s) — Pilotage coupé — N commande(s) annulée(s),
  > brouillon rejeté — recharge la page pour rebrancher un agent*
  Puis **attends une minute** : l'onglet ne doit **PAS** revenir. « Couper » est
  définitif, et le toast le dit.
  ⚠️ Ce texte a **trois tirets** et un « (s) » de pluriel douteux : § 2.4.5.

- [ ] **D.5.2 — LE RETOUR AUTOMATIQUE.** Recharge la page (le badge revient).
  Puis tue le serveur MCP :
  ```bash
  pkill -f "serveur/mcp.js"
  ```
  **À REGARDER** : toast **« Connexion à l'agent perdue — l'onglet se
  reconnectera tout seul »**, badge éteint. Relance la session Claude Code : au
  bout d'une à cinq secondes, **le badge se rallume sans que tu touches à
  rien**.
  *(Un arrêt propre du serveur, lui, dit « Serveur d'agent arrêté — l'onglet se
  reconnectera tout seul » : deux causes, deux phrases.)*

- [ ] **D.5.3 — LE SECOND ONGLET.** Ouvre un deuxième onglet sur la même
  adresse `?pont=1`.
  **ATTENDU** : il dit **« Un autre onglet pilote déjà ce document — ferme-le,
  ou coupe son pilotage »**, et le **PREMIER garde la main** (son badge reste
  allumé). C'est le même principe que le verrou d'écriture de la sauvegarde.
  **Referme le second aussitôt.**

### D.6 — Le secret et le cache

- [ ] **D.6.1 — LE SECRET NE FUIT PAS.** Dans le journal du serveur MCP (côté
  Claude Code, `stderr`), cherche la valeur du jeton de `.encre-mcp.json`.
  **ATTENDU : absent**, sauf la ligne unique écrite **à sa création**. Partout
  ailleurs il est remplacé par `…`.
  ⚠️ Il vit quand même **dans l'historique de ton navigateur**, parce que le
  lien d'appairage le porte dans son adresse. C'est assumé et écrit
  (`docs/mcp.md`) : ce jeton ne protège que de ce qui tourne dans ce même
  navigateur, et n'ouvre rien à distance.

- [ ] **D.6.2 — LE FICHIER DE CACHE.**
  ```bash
  ls -la .encre-mcp-schemas.json && grep -c "$(node -p "require('./.encre-mcp.json').jeton")" .encre-mcp-schemas.json ; git status --short
  ```
  **ATTENDU** : le fichier existe après le premier appairage, **ne contient pas
  le jeton** (`0` au grep), et **n'apparaît pas dans `git status`** — il est
  gitignoré, comme `.encre-mcp.json` (qui est en `0600`).

---

# § 2 — LES ARBITRAGES QUI ATTENDENT TON RESSENTI

**Ils ne bloquent rien.** « Oui », « non » ou « plus tard » suffit pour chacun.
Ils sont **42**, regroupés par thème et non par tranche, pour que tu ne changes
pas d'outil dix fois. Chacun donne : **le geste** qui le fait sentir, **la
question**, **ce que le code fait aujourd'hui**, et **le renvoi**.

Source : les 58 mentions `SIGNAL` des trois registres, dédoublonnées et rangées.

## § 2.1 — ⇧ ET ⌥ : LES MODIFICATEURS ONT PLUSIEURS SENS (6)

### 2.1.1 — ⚠️ **⇧ a maintenant TROIS sens, et c'est le plus gros arbitrage du bloc C**

| geste | C.11 (§ 1.2) puis C.1 |
|---|---|
| **la question** | À quoi sert encore le cran de 15° de ⇧ sur une forme cristallisée, maintenant que ⇧ tenu au posé trace déjà droit ? |
| **aujourd'hui** | ⇧ au posé = ligne droite (T11) ; ⇧ sur une **ligne** cristallisée = crans de 15° (T1) ; ⇧ sur un **polygone ou une ellipse** cristallisés = rotation libre avec aimant (T1). Les trois coexistent. |
| **renvoi** | ruling 9 du pré-scan, `progress.md` tas 2 L17 ; signaux L34, L153, L161 |

Deux tranches ont été livrées **exprès toutes les deux** pour que tu puisses
choisir au doigt. Si tu réponds « le cran ne sert plus », c'est **une tranche à
retirer**, pas un correctif.

### 2.1.2 — ⇧ relâché sur une pointe immobile pose le trait CRANTÉ
**Geste** : cristallise une ligne, tourne sous ⇧, **relâche ⇧ sans bouger**.
**Aujourd'hui** : le trait sort cranté — le modificateur est lu par événement,
convention héritée du marquee et du cutter. Pour le décranter, il faut relâcher
**et bouger**. **Question** : est-ce que ça se sent comme un piège ?
*(tas 2 L31)*

### 2.1.3 — ⚠️ ⌥ et ⇧ : le résultat dépend de l'ORDRE des touches, et ça SAUTE
**Geste** : C.2. Ellipse cristallisée, ⇧ **puis** ⌥, contre ⌥ **puis** ⇧.
**Aujourd'hui** : ⇧ puis ⌥ ne fait rien tant qu'on tient ⇧, et **l'ovale devient
cercle d'un coup au relâché de ⇧** — mesuré à **45 px sur un ovale 200 × 110**.
⌥ puis ⇧ garde le cercle. **Question** : le saut est-il acceptable, ou faut-il
que ⌥ agisse en continu dans les deux ordres ?
*(tas 2 L45, L46, L52, L54 ; c'est du code du brief, pas une régression)*

### 2.1.4 — La rotation ne ré-ancre ni `snapX` ni `snapY`
**Geste** : cristallise une ellipse, **tourne-la vraiment** sous ⇧, puis relâche
⇧ seul. **Aujourd'hui** : les facteurs d'échelle et de rapport d'axes **sautent
de tout l'écart accumulé pendant la rotation**. Antérieur au chantier, réduit
par le premier round de correctifs. *(tas 2 L58)*

### 2.1.5 — Le pivot de ⌥ n'est pas le centre de la forme
**Aujourd'hui** : décalage mesuré ≈ `w/130`, soit **~2,3 px** à l'appui et au
relâché de ⌥. **Question** : le vois-tu ? *(tas 2 L51)*

### 2.1.6 — Un tap sous ⇧ pose un point accroché
**Geste** : ⇧ tenu, **tape** sans glisser. **Aujourd'hui** : ça pose un point
(*dab*) accroché, à la largeur du premier point sous pression simulée.
**Question** : voulu, ou surprenant ? *(tas 2 L155, L161)*

## § 2.2 — LA DOCTRINE « UN INDICATEUR LÀ OÙ ÇA N'AGIT PAS » (5)

### 2.2.1 — ⚠️ **Deux tranches, deux réponses opposées à la même question**

| geste | C.6 puis C.12, la gomme armée dans les deux cas |
|---|---|
| **la question** | Un réglage qui **n'agit pas** sous l'outil courant : on le **cache**, on l'**atténue**, ou on le **laisse tel quel** ? |
| **aujourd'hui** | T6 **CACHE** la rangée d'échelle de la gomme sous la gomme pixel (avec un commentaire qui invoque ta règle UX). T12 **LAISSE ALLUMÉ** le bouton de mode ligne sous la gomme, où le mode est exclu. |
| **la nuance qui compte** | T12 est cohérente avec **sa famille** : les deux boutons voisins de la barre latérale sont eux aussi des réglages de trait qui n'agissent pas sous la gomme et ne s'atténuent pas. **C'est T6 qui est l'exception.** |
| **renvoi** | M1 de `revue-finale-report.md:309` ; tas 2 L166 |

**Un mot suffit** : « cacher », « atténuer », ou « laisser ». Il vaudra pour
toute la barre.

### 2.2.2 — Le survol recouvre le fond d'un bouton allumé
**Geste** : allume le mode ligne (touche A), puis **survole son bouton à la
souris**. **Aujourd'hui** : la règle CSS de survol **bat** la classe « actif » —
le bouton allumé paraît éteint tant que la souris est dessus. Préexistant,
visible sur **trois bascules**, surtout en thème clair. *(tas 2 L162)*

### 2.2.3 — Un seul Échap, deux effets visibles
**Geste** : mode ligne allumé **et** une sélection active, puis **Échap**.
**Aujourd'hui** : le mode s'éteint **et** la sélection tombe, d'un seul coup.
C'est un choix assumé (sans `return`, sinon le bloc volerait la désélection aux
blocs lasso et cutter). **Question** : deux effets pour une touche, acceptable ?
*(tas 2 L166)*

### 2.2.4 — En plein écran, Échap annule le trait avant de sortir du mode
**Geste** : C.4, en plein écran, Échap **pendant** un trait ordinaire.
**Aujourd'hui** : le trait est annulé, le mode plein écran reste. Doctrine
assumée : « on quitte le plus intérieur d'abord » — un geste tenu sous la main
est plus intérieur qu'un mode d'affichage. Les deux autres sorties du plein
écran (bouton visible, ⇧F) restent. *(tas 2 L77, L79)*

### 2.2.5 — Le fond translucide du plein écran n'a pas de flou sur l'encre
**Geste** : plein écran, avec de l'encre dense derrière un élément flottant.
**Aujourd'hui** : fond translucide **sans** `backdrop-filter`. Le correctif est
d'une ligne si tu le trouves sale. *(tas 2 L77, L81)*

## § 2.3 — LE REBASAGE DES ZONES NOMMÉES (1, mais il coûte cher)

### 2.3.1 — ⚠️ **Un rebasage d'origine rend TOUTES tes zones inutilisables d'un coup**

| geste | C.10 : enregistre deux ou trois zones, puis **zoome profond jusqu'à provoquer un rebasage d'origine**, puis rappelle une zone |
|---|---|
| **aujourd'hui** | Les zones « **notent** » le rebasage au lieu de se décaler. Chaque rappel répond « Refais-la. » La zone reste dans la liste, occupe le disque, et **ne sert plus jamais**. Rien dans la liste ne distingue une zone morte d'une zone vivante. |
| **pourquoi ça compte** | Sur un canevas à 10¹² de zoom, le rebasage est un **rite ordinaire**, pas un cas de bord. Une fonction dont l'usage normal détruit l'utilité sera jugée cassée. |
| **les deux options, chiffrées** | **(a)** décaler `s.poly` et `selLassoWorld` de `(dx, dy)` dans la boucle du rite : **trois lignes**, le refus ne reste que pour le cas où il est juste ; **(b)** garder le refus, mais **marquer les zones mortes dans la liste** avant le clic. |
| **renvoi** | I7 de `revue-finale-report.md:252` ; tas 2 L143 |

L'argument écrit contre le décalage (« ça laisserait la frontière vive fausse,
soit deux vérités ») a été **réfuté par la revue finale** : `selLassoWorld` est
dans le même référentiel et se décale dans la même boucle. Le précédent existe
déjà juste à côté, pour les repères.

## § 2.4 — LES TEXTES, LES LIBELLÉS, LE JARGON (6)

### 2.4.1 — « Posé en CONTOURS » est au passé pendant qu'on tape
**Geste** : C.3. **Aujourd'hui** : la note dit « Posé en contours » alors que le
texte **se posera**. Le panneau dit trois fois « contour », dont une fois
« tranche » (jargon). Et **les compteurs de la note restent périmés pendant
toute la frappe** (0 caractère, 0 ligne, 0 glyphe) — corriger ça coûte de peser
le prix d'un rafraîchissement par touche. *(tas 2 L67, L62)*

### 2.4.2 — « moins de trois octaves de zoom »
**Geste** : C.6, l'infobulle de « Cette échelle ». **Proposition** : « entre huit
fois plus fin et huit fois plus gros » dit la même chose sans dictionnaire.
*(tas 2 L101 ; M2 de la revue finale)*

### 2.4.3 — `window.prompt` pour nommer et renommer une zone
**Geste** : C.10. **Aujourd'hui** : la boîte de dialogue native du navigateur.
Cohérent avec le panneau des repères, donc défendable — mais c'est le genre de
détail qui fait « prototype » à l'œil, et que le cap parité Procreate finira par
demander. *(tas 2 L143 ; M3 de la revue finale)*

### 2.4.4 — « Ce calque est vide » **ment**
**Geste** : C.9, sur un calque dont **tous** les traits sont verrouillés à
l'objet. **Aujourd'hui** : le message dit « vide », hérité du comportement de
⌘A. Rendu plus atteignable par la nouvelle entrée de menu. *(tas 2 L136)*

### 2.4.5 — Le toast de « Couper » a trois tirets
**Geste** : D.5.1. **Aujourd'hui** : *« agent (MCP) déconnecté(s) — Pilotage
coupé — N commande(s) annulée(s), brouillon rejeté — recharge la page pour
rebrancher un agent »*. Chaque morceau a été ajouté pour une raison (nommer
l'agent, dire le compte, dire le chemin de retour), mais l'ensemble est long.
**Question** : le raccourcir, ou le garder complet ? *(MCP L61, L58)*

### 2.4.6 — Les libellés de la copie de secours
**Geste** : C.8. « Restaurer dans un nouveau document »,
« N enregistrements (gommages compris) », et une **date absolue**. **Question** :
trop long ? un relatif (« il y a 2 h ») serait ~120 octets, mais il vieillit à
l'écran. *(tas 2 L121, L122)*

## § 2.5 — LES POPOVERS RECOUVERTS (2)

### 2.5.1 — Le popover des réglages de sélection passe SOUS son propre bouton
**Geste** : fais une sélection **vivante** (assez d'actions pour que la barre
s'allonge), puis ouvre les réglages de sélection.
**Aujourd'hui** : le popover a un `bottom` fixe ; quand la barre d'actions
s'allonge, **son propre bouton le recouvre**. C'est ce qui faisait rougir un
banc pendant des jours — la cause est un vrai défaut produit, pas un défaut
d'instrument. **Même famille que ton constat n°24** (le popover Partager qui
débordait). *(tas 2 L189, `instruments-tas2-report.md`)*

### 2.5.2 — Le popover Texte se referme sans annuler ni poser
**Geste** : ouvre l'outil Texte, tape quelque chose, puis **touche le canvas**.
**Aujourd'hui** : le popover se referme, **la composition ne s'annule pas et ne
se pose pas** — le texte tapé reste en mémoire, invisible, jusqu'à la
réouverture du panneau. Préexistant, découvert par une contre-preuve.
*(tas 2 L70)*

## § 2.6 — LE RYTHME VIVANT ET LA MAIN (4)

### 2.6.1 — ⚠️ **La main gagne : le trait de la façade s'arrête ET DISPARAÎT**
**Geste** : B.4, puis pose ta pointe au milieu du trait vif.
**Aujourd'hui** : le trait de la façade est **abandonné** — il n'en reste rien —
et ton geste est intact. **Question** : préfères-tu qu'il soit **finalisé**
(l'encre déjà dessinée reste, un ⌘Z la retire) plutôt qu'effacé ?
*(API L253 ; `docs/api.md:336`)*
> Nuance déjà codée : une **perte de focus** ou un `pointercancel` système,
> eux, **finalisent** le demi-trait. Ce sont donc bien deux doctrines qui
> coexistent, et c'est délibéré.

### 2.6.2 — Pan, zoom, rotation et redimensionnement arrêtent le trait vif
**Aujourd'hui** : le ruban est en pixels d'écran, et la fin de trait le convertit
avec la caméra de la **fin** — un mouvement au milieu mettrait une marche dans
l'encre. Le trait vif refuse donc dès que l'un des six change. Et il **ne
démarre pas** sur une caméra qui glisse encore : la commande **retombe sur
`instant` et le dit**, elle ne refuse pas. *(API L257)*

### 2.6.3 — La molette est **morte** pendant un trait vif
**Geste** : lance un trait vif à `vitesse: 50` sur un long chemin, puis essaie
de zoomer. **Aujourd'hui** : rien. À vitesse lente, cela peut durer **des
minutes**, et la seule sortie est **« Couper »** sur le badge. **Question** :
faut-il une sortie plus évidente ? *(API L256)*

### 2.6.4 — Le calque visé devient ACTIF à l'écran pendant le trait
**Aujourd'hui** : si la façade vise un autre calque que le tien, tu **vois le
panneau des calques changer sous tes yeux** pendant le trait, puis revenir.
C'est le chemin du bouton, et il n'y en a pas d'autre. *(API L263)*

## § 2.7 — LE COÛT DES CAPTURES ET DU TEXTE (3)

### 2.7.1 — ⚠️ Une capture fige la frame, et un agent peut la déclencher à tout moment
**Geste** : D.4.1, mais **pendant que tu panes ou zoomes**.
**Aujourd'hui** : une capture coûte **4 à 5 frames** (rendu + extraction + deux
redimensionnements du renderer), mesurée à **~110 ms sur 768 traits à 2 048 px**,
et jusqu'à **155 ms** sur un document plus dense. La garde de geste **exclut le
pan et le zoom** : la capture **ne hachera pas un trait**, mais elle **peut
hacher un déplacement de caméra**.
**Question** : est-ce que ça se sent ? Deux pistes nommées : inclure pan et zoom
dans la garde de geste, ou différer la capture. *(MCP L50 ; API L168, L174, L198)*

### 2.7.2 — Un texte au plafond coûte 11,9 ms de pas
**Aujourd'hui** : `dessin.texte` coûte **2,6 ms + 0,021 ms par caractère**, d'où
un plafond de **400 caractères** = **11,9 ms**. C'est **une frame entière à
120 Hz** — perceptible seulement si elle tombe pendant un pan. *(API L230, L233)*

### 2.7.3 — Le poids d'une capture sur le transport n'est pas borné
**Aujourd'hui** : le transport a digéré **74 366 octets en 116 ms** à 2 048 px,
et jusqu'à 4 Mio en test. Il n'y a pas de plafond explicite au-delà des bornes
de la façade (2 048 px de large). *(MCP L88)*

## § 2.8 — LE MCP : CE QUE SEUL TON USAGE PEUT TRANCHER (9)

### 2.8.1 — ⚠️ `/mcp__encre__dessiner` : **la seule chose non vérifiable au code**
**Geste** : D.4.3. **Aujourd'hui** : les trois invites sont bien déclarées et se
rendent sans onglet (contrat mesuré). Leur **apparition dans la complétion de
Claude Code** n'a jamais pu être prouvée par un banc. **Si elles n'apparaissent
pas, c'est un constat à ouvrir.** *(MCP L100)*

### 2.8.2 — L'appairage se fait par un **lien**, pas par un bouton
**Aujourd'hui** : tu demandes le lien à Claude, tu l'ouvres. Il n'y a **pas** de
bouton « Connecter un agent » dans l'application. **Question** : le lien
suffit-il, ou veux-tu le bouton ? *(question du plan MCP, `progress.md` MCP L6)*

### 2.8.3 — Le repère se désigne par un **id numérique**, jamais par son nom
**Geste** : D.4.2, dis « au repère Test ». **Aujourd'hui** : c'est **refusé, en
le disant**. Raison : une invite doit pouvoir se rendre **sans onglet**, et le
gabarit d'URI `encre://capture/repere/{id}` désigne déjà par id — deux façons de
désigner un repère seraient une de trop. Les ids se lisent dans
`encre://reperes` ou par `reperes_lister`. **Question** : acceptable, ou veux-tu
qu'un nom soit résolu ? *(MCP L104)*

### 2.8.4 — Pas de confirmation avant une commande qui écrit
**Aujourd'hui** : les outils portent des **annotations** (`readOnlyHint`,
`destructiveHint`) et la description dit « persisté hors historique — ⌘Z ne le
défait pas » quand c'est le cas. Mais **l'application ne demande rien**. C'est
ton client MCP qui décide de te demander ou non.
**Question** : veux-tu une confirmation dans l'app pour les commandes durables ?
*(question du plan MCP)*

### 2.8.5 — Le contenu du badge
**Aujourd'hui** : « **Pilotage · N · agent connecté** », plus « lot ouvert »
quand un lot l'est. Le mot « agent connecté » a été choisi contre « 1 client »
parce que c'est **le mot que tu cherches** quand tu te demandes si Claude tient
encore ton canevas. **Question** : est-ce le bon mot ? *(`src/api/badge.ts:48`)*

### 2.8.6 — Le plafond de 16 Mio du pont
**Aujourd'hui** : un message qui passe par le pont est plafonné à **16 Mio**
dans les deux sens, avec **deux refus distincts** : « entrée trop grosse pour le
pont » pour ce que Claude envoie, « réponse trop grosse pour le pont » pour ce
que l'onglet renvoie. Le cas courant est l'**import d'un gros `.encre`** : la
façade en accepte jusqu'à **80 Mo** en base64, le pont non, et il refuse **en
donnant les deux chiffres**. Dans l'autre sens les bornes de la façade mordent
d'abord (un export en ligne s'arrête à 4 Mo, une capture à 2 048 px de large).
**Question** : 16 Mio, ou plus ?
*(question du plan MCP ; `docs/api.md:467` ; `docs/mcp.md` § Dépannage)*

### 2.8.7 — Les ressources gardent des noms **pointés**, alors que le modèle appelle des noms **soulignés**
**Geste** : D.4.5, lis la description de chaque ressource dans la liste.
**Aujourd'hui** : chaque description finit par **« (source : `document.infos`) »**,
en écriture **pointée**, celle de la façade. Partout ailleurs, ce que le modèle
lit est **souligné** (`document_infos`), parce que c'est le nom de l'outil qu'il
appelle vraiment. C'est un **contrat de vérifiabilité** assumé : la description
dit quelle commande de la façade produit cette ressource, et c'est cette
écriture-là que `docs/api.md` emploie. Mais c'est **le seul endroit** où le
modèle voit un nom pointé **sans** la phrase d'explication qui, elle, vit dans
l'invite `dessiner`. **Question** : annoter ces six descriptions comme le fait
l'invite, ou les laisser telles quelles ?
*(MCP L111, garde ciblée post-revue T5)*

### 2.8.8 — Le refus « le pont a jeté » nomme désormais l'OUTIL, pas la commande
**Geste** : rare — il faut que le pont échoue à porter un appel déjà accrédité.
**Aujourd'hui** : le message dit « le pont n'a pas pu porter `vision_capturer` :
… », en écriture **soulignée**. C'est la conséquence cohérente du point
précédent — le modèle voit partout le nom qu'il appelle — mais c'est un **écart
non déclaré** de la vague de correctifs, accepté par ruling plutôt que défait.
**Coût si c'est faux** : un message rare qui nomme l'outil au lieu de la
commande. **Question** : est-ce le bon choix, ou faut-il que les messages
d'erreur restent dans l'écriture de la documentation ?
*(MCP L110, re-revue Sonnet post-revue T5)*

### 2.8.9 — Le mode dégradé, et la sortie qui en sort vraiment
**Geste** : ouvre **deux** sessions Claude Code sur le dépôt. La seconde tombe
en **mode dégradé** — elle ne sert que les deux outils de pont, et chaque appel
métier refuse en disant « le pont n'écoute pas ». Relance-la alors avec un autre
port :

```bash
ENCRE_PONT_PORT=7332 node serveur/mcp.js
```

**À REGARDER** : le journal annonce que la variable *l'emporte sur le port du
fichier, et que le fichier n'est pas modifié* ; le pont écoute sur **7332** ; et
le lien d'appairage que Claude te donne porte **ce port-là**, pas l'ancien.

**Aujourd'hui** : la variable, **quand elle est explicitement posée**, gagne sur
le port inscrit dans `.encre-mcp.json` — **sans réécrire le fichier**. L'écoute
et le lien d'appairage partagent le même port, par construction.

⚠️ **Ce n'était pas vrai avant la vague finale**, et c'était le constat I1 : le
port du fichier gagnait toujours, alors que les **trois** textes qui décrivent
la sortie du mode dégradé (le journal du serveur, la table de dépannage, la
table des variables) prescrivaient précisément cette variable — dans la seule
situation où le fichier existe forcément. Mesuré à l'époque : variable à 7777,
fichier à 7331, le pont écoutait sur **7331**. « Un état dont la sortie annoncée
ne sort de rien », la faute que ce sous-projet s'interdit partout ailleurs.

- [ ] **LA QUESTION** : **confirmes-tu ce comportement ?** Une variable
  d'environnement qui gagne sur un fichier de configuration est la convention la
  plus répandue, et c'est ce que les trois textes promettaient déjà. L'autre
  lecture, défendable, serait qu'un fichier écrit une fois fasse autorité et que
  la variable ne vaille qu'à sa **création** — il faudrait alors changer les
  trois textes plutôt que le code.

*(I1 de la revue finale de branche, corrigé par `1e991a5` ; c'est le seul de ses
huit constats qui appelait une décision — elle a été prise, elle attend ton
accord)*

## § 2.9 — QUICKSHAPE (3)

### 2.9.1 — Un réglage ne mord que sur les traits **suivants**
**Geste** : C.5. Change le délai **pendant** un trait maintenu.
**Aujourd'hui** : rien ne bouge sur ce trait-là ; le réglage est verrouillé au
posé. C'est écrit dans le panneau. **Question** : évident, ou déroutant ?
*(tas 2 L87)*

### 2.9.2 — La tolérance d'immobilité (3 px écran) n'a toujours aucune source
**Aujourd'hui** : ce chiffre n'est justifié par **aucune mesure** — il a été
explicitement « déplacé vers le ressenti ». **C'est ton doigt qui le fixe.**
Descends-le à 1, monte-le à 12, et dis lequel est juste. *(tas 2 L87, L91)*

### 2.9.3 — Un polygone à 5 sommets ou plus n'est pas testé pour sa régularité
**Geste** : trace un pentagone approximatif avec **un sommet franchement décalé
de 15°**, et maintiens. **Aujourd'hui** : il est **remis en place**. C'est ce
qu'on attend d'un QuickShape — à confirmer au ressenti. *(API L153)*

## § 2.10 — LA COPIE DE SECOURS (3)

### 2.10.1 — Sur quota plein, la suppression est **refusée**
**Aujourd'hui** : pas de copie possible ⇒ pas de suppression. Il y a une
**sortie** (« jeter la copie » depuis le message d'échec, livrée en T8), pas une
résolution. **Question** : acceptable ? *(tas 2 L106, L122)*

### 2.10.2 — « Restaurer » n'ouvre pas le document restauré
**Aujourd'hui** : il crée une carte de plus dans la Galerie, avec le suffixe
« (restauré) », et la réserve **est gardée** (deux restaurations = deux cartes
homonymes, voulu). **Question** : veux-tu qu'il l'ouvre ? *(tas 2 L130)*

### 2.10.3 — Un document rouvert pendant une destruction en vol
**Aujourd'hui** : la requête d'ouverture est mise en file **derrière** la
destruction, la base est recréée **vide**, et la copie en attente est tout ce
qui reste. Le refus actuel **retire le filet au moment où il sert**. Appliqué et
raisonné, **pas mesuré** (la course n'est pas pilotable depuis la page).
**Les deux options** : publier la copie et le dire, ou empêcher la réouverture
d'un document dont la destruction est en vol. *(tas 2 L116, L122)*

---

# § 3 — CE QUI A CHANGÉ SOUS TES PIEDS

Trois sous-projets, **83 commits** depuis `0da15cc`. Voici ce qui a bougé **hors des gestes que tu
vas juger** — la plomberie, les fichiers, les chiffres.

## § 3.1 — Le poids du bundle

| étape | gzip du chunk principal | plafond en vigueur |
|---|---|---|
| référence, avant la T4 de l'API (`bf4cddd`) | **325,68 ko** | — |
| dernière tranche de l'API (T10) | **356,55 ko** | 355,68 — dépassé de **0,87**, dans la tolérance d'un ruling écrit **avant** de le franchir |
| sous-projet 1 clos (`4683067`, après sa vague de correctifs) | **357,88 ko** | le plafond de l'API est alors dépassé de **2,20**, et c'est ce chiffre-là qui devient la **référence** du tas 2 |
| tas 2 clos (`33c308a`) | **365,79 ko** | 365,88 |
| MCP clos (`1e991a5`, vague finale comprise) | **366,31 ko** | **367,79** |

**+40,63 ko gzip pour tout le chantier.** La contrainte de +30 ko du plan était
une borne de prudence, pas un contrat produit : chaque budget suivant a été
relevé **depuis la référence réellement mesurée**, avec sa raison écrite au
registre. Le **366,31 est confirmé par un rebuild** joué pendant la revue finale
de branche, sous le plafond de 367,79.

⚠️ **Le morceau du pont n'est PAS dans ce chiffre** : il vit dans un chunk
séparé — **1,70 ko gzip** — chargé seulement sous `?pont=1`. La
revue a sondé le morceau principal sur **sept marqueurs** du pont (le numéro de
port, le plafond de 16 Mio, le chemin du module, le code de coupure, la version
du protocole, le nom de l'agent, l'adresse WebSocket) : **zéro occurrence pour
chacun**. Ce qui reste dans le principal est un seul bloc — la clé de stockage,
la lecture du port, un toast — **sans aucun travail par frame ni minuteur de
sondage**. C'est ce que le bloc A vérifie à l'œil.

## § 3.2 — Les fichiers neufs, et les deux qui ne sont jamais committés

**L'arbre est propre.** Les trois sous-projets sont committés jusqu'à
`1e991a5`, vague finale de branche comprise. Les deux seuls fichiers de ce
chantier qui ne partent **jamais** dans un commit sont les deux derniers du
tableau, et c'est délibéré : l'un porte un secret, l'autre un cache.

| fichier | ce que c'est |
|---|---|
| `src/api/` (12 modules + 12 fichiers de commandes) | la façade : schémas, validation, file, cadre, badge, commandes |
| `src/primitives.ts` | la géométrie partagée (tas 1), extraite avant tout le reste |
| `src/pont/` (2 fichiers) | le pont WebSocket côté onglet, en chunk paresseux |
| `src/metas.ts` | **neuf** : la table `CLES_META_API` seule, sans moteur — `['objets', 'style', 'promptCanevas', 'selections']`. Elle **gouverne** le manifeste `.encre` et les six sites qui l'énuméraient à la main |
| `serveur/` (7 fichiers JS + son `package.json` et son verrou) | le serveur MCP stdio et le pont Node : `mcp.js`, `pont.js`, `jeton.js`, `outils.js`, `ressources.js`, `invites.js`, `cache.js`. **ESM, `@ts-check`, dépendances séparées** de celles de l'app |
| `.mcp.json` | à la racine, portée projet : `{ "encre": { "command": "node", "args": ["serveur/mcp.js"] } }` |
| `docs/api.md`, `docs/mcp.md` | les deux documentations, hors bundle |
| **`.encre-mcp.json`** | **gitignoré**, permissions **`0600`** : le jeton et le port du pont. Jamais committé, ni recopié ailleurs |
| **`.encre-mcp-schemas.json`** | **gitignoré** : le cache disque des schémas, pour que la liste d'outils survive à la fermeture de l'onglet. **Ne contient pas le jeton** |

## § 3.3 — Ce qui a changé dans TES documents

- **Le fichier `.encre` porte désormais des métas.** Quatre clés : `objets`
  (les noms d'objets), `style` (le kit de presets), `promptCanevas` (le prompt
  système du canevas), `selections` (les zones nommées de C.10). Elles
  survivent au rechargement et voyagent dans l'export. Un vieux `.encre` sans
  elles s'ouvre normalement.
- **Le kit de style n'a PAS de palette.** Une clé `palette` avait été exposée,
  persistée et relue — mais **aucune commande n'en écrivait jamais**. Elle a été
  **retirée** de `style.kit` et du fichier. Une clé `palette` lue dans un vieux
  `.encre` est **tolérée et ignorée**.
- **Un kit accepte 64 presets.** Le plafond refuse une entrée **neuve**, jamais
  la mise à jour d'un preset existant.
- **`session.etat` rend `clients`**, et il vaut **0 dans un onglet ordinaire**.
  Seul un client externe le fait monter — aujourd'hui le pont MCP.
- **L'autosave a un plafond d'attente.** Un client qui écrit une méta plus
  souvent que toutes les 800 ms **ne repousse plus l'écriture disque
  indéfiniment** : elle a lieu au plus tard ~6 s après la première marque.

## § 3.4 — Les ports et les variables d'environnement

| | valeur | note |
|---|---|---|
| l'application | **5173** | ton canevas — un onglet neuf y prend la main |
| les bancs | **5174** | ne jamais y jouer un geste de ressenti |
| le pont WebSocket | **7331** | déclaré une seule fois (`serveur/pont.js`) et importé partout |

Quatre variables d'environnement, **aucune nécessaire en usage normal**
(`docs/mcp.md` § « Les variables d'environnement ») :

| variable | défaut | ce qu'elle fait |
|---|---|---|
| `ENCRE_PORT_APP` | `5173` | le port de l'app que le lien d'appairage désignera |
| `ENCRE_PONT_PORT` | `7331` | le port du pont |
| `ENCRE_JETON` | *(le fichier)* | le secret donné à la main ; le fichier n'est alors ni lu ni créé |
| `ENCRE_CACHE_DIR` | *(la racine)* | où vit le cache des schémas |

**Deux d'entre elles font refuser le démarrage** plutôt que démarrer mal (code 1,
raison sur `stderr`) : les deux ports doivent être des entiers de 1024 à 65535
(`0` est refusé aussi), et `ENCRE_JETON` doit faire au moins 32 caractères
hexadécimaux minuscules. Une valeur **vide** est refusée en premier lieu : elle
donnerait un pont où **n'importe quel processus local** devient l'onglet maître.

---

# § 4 — LES RÉSERVES OUVERTES, AVEC LEURS CHIFFRES

**63 marqueurs `minor (deferred)` dans les trois registres.** Aucun n'est
bloquant, aucun ne détruit d'encre. Ils sont rangés **par gravité**, la sécurité
d'abord.

## § 4.1 — Sécurité : les durcissements du pont, différés (5)

Le pont écoute sur `127.0.0.1` et exige un jeton. Ces cinq points ont été
**proposés par la garde adverse, jugés non bloquants, et laissés de côté**. Ils
sont listés ici pour que rien ne soit lissé.

| # | ce qui n'est pas fait | ce qui tient à sa place |
|---|---|---|
| 1 | **`sock === onglet` n'est pas vérifié** sur chaque message : le pont fait confiance à la socket accréditée. | Un seul onglet est accepté à la fois, et l'accréditation exige le jeton **et** une origine locale. |
| 2 | **Pas de `verifyClient`** : le contrôle d'origine et de jeton se fait après la poignée de main, pas pendant. | Les deux contrôles existent bel et bien, et le refus ferme en 4001/4003. Un client au mauvais jeton envoyant une trame illégale **tuait le processus** — c'était une vraie brèche, elle a été **corrigée** (`0795175`). |
| 3 | **Pas de plafond du nombre de sockets** ouvertes simultanément. | Un couperet de 500 ms termine les clients restants à la fermeture. Une socket qui n'envoie jamais son message d'accréditation est donc bornée dans le temps, pas en nombre. |
| 4 | **Pas de désabonnement** de l'écouteur de présence de l'onglet. | Décision assumée : l'abonné vit autant que le processus, n'agit que sur `present === true`, et le serveur pose son drapeau d'arrêt avant de fermer le pont. « Zéro ligne dans une zone minée. » |
| 5 | **Le chargement des modules du serveur n'utilise pas de glob** : un sous-dossier neuf serait silencieusement ignoré. | Le dossier est plat aujourd'hui. |

**Ce qui a été durci pour de bon** (à ne pas confondre avec la liste ci-dessus) :
la raison de fermeture est bornée à 123 octets, le jeton est validé en forme
(`^[0-9a-f]{32,128}$` — **borné par le haut depuis `1e991a5`**, il ne l'était
pas) à trois endroits par **une seule** définition, les droits
d'un fichier de jeton trop ouvert sont **resserrés à la relecture**, la valeur du
jeton est **masquée au goulot** de tout ce qui part vers le client et vers le
journal, les ports sont bornés côté serveur **et** côté onglet (un lien fabriqué
ne peut plus envoyer ton jeton à un service local quelconque), et trois valeurs
recopiées du fil (id, origine, version) sont **bornées avant journalisation** —
un onglet accrédité annonçant 16 Mio de version inondait `stdout`.

## § 4.2 — Robustesse : ce que tu peux rencontrer (9)

| # | réserve | chiffre / statut |
|---|---|---|
| 1 | **« Valeurs d'usine » ne réapplique pas tout** : ni thème, ni main, ni barre, ni gestes, ni accessibilité. Le thème clair reste à l'écran après un retour à l'usine. | **Bug préexistant**, découvert par C.5. Candidat de tranche. |
| 2 | **Les radiogroups ne sont pas navigables au clavier.** | Transverse, pas propre à ce chantier. |
| 3 | **Un lot ouvert par la façade avale aussi ce que TA main dessine** pendant sa durée. | Contrainte assumée du plan, écrite dans `docs/api.md:403`. |
| 4 | **`objets.supprimer` oublie le nom**, et ⌘Z ne le rend pas : l'encre revient, le nom non. | Écrit dans les surprises connues. |
| 5 | **La brosse n'est pas restituable** : `document.traits` rend couleur, opacité et taille, **pas le nom de la brosse** — le document ne le garde pas. | **Dette produit** nommée : `BrushKind` sur le trait. |
| 6 | **Un calque « Brouillon IA » orphelin** peut rester après un rechargement, ou après « rejeter » puis « rétablir ». | Décrit dans `docs/api.md:399`, pas de mécanique. |
| 7 | **Les plafonds sont contournables par accumulation** : 2 048 membres d'objet en un appel, mais rien n'empêche dix appels. | Signalé, borne par appel seulement. |
| 8 | **`document.infos` est en O(document)** dans une commande atomique. | Fraction de milliseconde à 100 000 traits ; à reprendre avec le cap « millions de traits ». |
| 9 | **La suppression d'un document avec un second onglet ouvert** est tardive, avec copie. | Comportement voulu (verrou d'écriture). |

## § 4.3 — Trous d'instrument et cosmétique (le reste)

*~49 marqueurs restants, tous documentaires, méthodologiques ou cosmétiques.
Aucun n'a d'effet visible.* En résumé, par famille :

- **Prose périmée dans le code** : une dizaine de commentaires qui décrivent une
  itération remplacée, citent la mauvaise constante, ou surclaiment (« pivot
  partagé ≠ centre de forme », « strictement additif » faux sur un quadrilatère
  quasi droit, une condition d'exclusion là où le site compose).
- **Trous de banc nommés** : une contre-preuve tautologique, un oracle recopié à
  la main plutôt qu'appelé, un seul angle cible joué, une clause jamais
  exercée, un `restaurerSecours` qui a tourné pour la première fois sans
  défaut, un cas raisonné mais **pas mesuré** (une course non pilotable depuis
  la page).
- **Duplications tolérées** : une quatrième copie d'une table de modificateurs
  dans un banc de parcours, deux copies du domaine d'un réglage.
- **Détails d'interface** : un bouton qui dit encore « Confirmer » après un
  refus, un nom de 40 caractères qui avale son suffixe, une ligne absente sans
  rien dire au premier échec de lecture.
- **Décisions à écrire** : `image/svg+xml` est **exclu définitivement** du
  contenu image renvoyé au modèle (liste blanche png/jpeg/webp/gif) — à
  rouvrir le jour où l'export SVG existera ; la liste des arguments fautifs
  d'une invite est **tenue à la main**.
- **Les quatre différés de la dernière vague MCP** (`2a7c2a5`) :
  - **`causeSansImage` garde la DERNIÈRE cause** quand plusieurs lectures d'une
    invite échouent. Aucun plan n'a plus d'une lecture aujourd'hui ; le jour où
    il y en aura, l'indicateur ne nommera qu'une des causes. La forme juste
    serait une liste, elle n'a pas été écrite pour un cas qui n'existe pas.
  - **La phrase « Image jointe : OUI/NON » est en dur dans `mcp.js`**, en
    français, à côté d'un texte d'invite qui vit dans `invites.js` : **deux
    fichiers portent un morceau du même message.** C'est le prix de la pureté de
    la fabrique de plans, que la revue voulait préserver.
  - **Trois `INVITES.find` répondent à la même question** (« cette invite
    déclare-t-elle un `repere` ? ») au lieu d'un prédicat partagé.
  - **La ceinture de la fabrique de plans est INATTEIGNABLE** depuis le
    serveur, qui juge les arguments avant. Elle a été écrite quand même, parce
    que la même classe d'erreur a mordu **trois fois** dans cette fonction
    précise : un `NaN` dicté au modèle par une invite qui ne mute rien. La
    troisième récidive était dans le garde écrit pour fermer les deux
    premières — il jugeait la valeur, pas l'invite, et un `repere` **absent**
    le contournait entièrement.

**Où les lire en entier** : `.superpowers/sdd/2026-09-02-api-interne/progress.md`
(26 marqueurs), `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md`
(28 marqueurs), `.superpowers/sdd/2026-09-04-mcp/progress.md` (9 marqueurs).

## § 4.4 — Ce qui a été TRANCHÉ sans toi (ne le rejuge que si tu veux)

**170 rulings** ont été rendus pendant ce chantier — un ruling est une décision
prise par l'orchestrateur quand la spec, le plan et le code se contredisaient,
avec sa raison **et son coût si elle est fausse**. Trente d'entre eux sont
**numérotés** : ils viennent des deux pré-scans, avant qu'une ligne soit écrite.
Voici ceux qui ont un effet **visible** ou **structurant**.

| # | décision | pourquoi | coût si c'est faux |
|---|---|---|---|
| tas 2, 9 | **T1 et T11 sont livrées TOUTES DEUX** (le cran de ⇧ ET ⇧ au posé) | pour que tu puisses choisir au doigt plutôt que sur plan | une tranche à retirer (§ 2.1.1) |
| tas 2, 14 | **`'selections'` entre dans les métas du document** | une zone nommée est ce qu'un modèle fera désigner demain | une clé de plus dans le `.encre` |
| tas 2, 1 | **Un chemin SVG de la façade ne se cristallise jamais** en QuickShape | un chemin dit déjà son intention | aucun |
| tas 2, I4 | **La table des métas sort dans `src/metas.ts`**, et les six sites qui l'énuméraient en dérivent | une seule source de vérité pour le manifeste `.encre` | un module d'une ligne de plus |
| tas 2, I5 | **Les noms de zones sont uniques** : ajouter ou renommer refuse un doublon | motif déjà en place pour les objets | un refus de plus |
| tas 2, C1 | **Supprimer une zone se fait en deux temps armés** | motif exact du panneau des repères et du « Jeter » de la Galerie | un clic de plus |
| API, T10 | **La main gagne** : un posé de l'utilisateur abandonne le trait vif | ton geste est souverain | § 2.6.1 |
| API, T10 | **QuickShape, Ruler Snap et Drawing Assist sont éteints** pour la façade | ce sont des aides qui devinent une intention ; un chemin SVG dit la sienne | trois aides à rallumer |
| API, T8 | **`objets.modifier` refuse `opacite` et `calqueId`**, en les nommant | aucun des deux n'a de pas d'annulation dans le moteur | deux champs à ajouter le jour où ils en auront un |
| API, T8 | **Ouvrir un lot alors qu'un lot est ouvert REFUSE** — pas de fermeture implicite | une fermeture implicite mentirait sur le pas d'annulation | un refus de plus |
| API, T9 | **Un corps de texte hors bornes est REFUSÉ**, pas silencieusement ramené dans les bornes | un clamp muet ment sur ce qui a été posé | un refus de plus |
| API, T10 | **`fichiers.exporter` n'accepte que `.encre`** ; les images passent par la capture | un seul producteur d'images | SVG et PDF à apprendre le cadre de la façade, tranche à part |
| MCP, C1 | **L'arrêt du serveur ferme par un code distinct** (4006) que l'onglet **replanifie** ; 4005 est réservé à ton geste | « Couper » qui ne coupe qu'une seconde ne serait pas une sortie | un code de plus |
| MCP, C3 | **Sur port déjà pris, le serveur sert en mode DÉGRADÉ** (les deux outils de pont seuls, avec la panne dans leur description) plutôt que de mourir | tu vois pourquoi ça ne marche pas | un serveur qui démarre à moitié |
| MCP, C7 | **Le lien complet n'est journalisé qu'à la CRÉATION du jeton** ; ailleurs il est tronqué. `encre_pont_lien` est le seul chemin vers le lien entier | le jeton ne doit pas traîner dans les journaux | il faut demander le lien à chaque fois |
| MCP, C15 | **Le champ `durable` d'une commande devient une annotation MCP** : `destructiveHint` vrai, et la description dit « ⌘Z ne le défait pas » | un client MCP peut alors te demander confirmation | trois lignes dans le générateur d'outils |
| MCP, T3 | **Une image n'est renvoyée comme image que si son type est png, jpeg, webp ou gif** ; SVG exclu | un type non-image renvoyé en `image` casse le client | une liste blanche à élargir |
| MCP, T4 | **Un cache de schémas d'une autre version est SERVI à froid, et NOMMÉ au journal** — pas refusé | le serveur n'a aucune version de référence sans onglet, et un numéro en dur serait une seconde source de vérité ; aucun appel n'aboutit sans onglet de toute façon | nul côté sécurité |
| MCP, T5 | **Une invite prend un id numérique, pas un nom** | une invite doit se rendre sans onglet | § 2.8.3 |
| MCP, T1 | **`ws` épinglé en 8.21.3** au lieu de 8.18.3 | avis de sécurité HIGH sur l'épuisement mémoire par fragments, **avant** notre plafond de 16 Mio — le modèle de menace exact | une version mineure d'écart |

**Les rulings en entier**, avec leur raison complète, sont dans les trois
registres cités au § 4.3. Chacun porte la phrase « coût si faux ».

---

# § 5 — REVUE FINALE DE BRANCHE MCP

Une relecture des **16 commits** du sous-projet MCP (`91c6426..2a7c2a5`) en
trois passes : le diff entier, les douze fichiers dans leur état final au
disque, puis les cinq revues de tranche et les rulings du registre pour ne pas
re-juger ce qui l'avait été. Trois sondes jouées en Node pur, sans toucher à
l'arbre.

## § 5.1 — Le verdict

**0 Critical · 2 Important · 6 Minor — « une vague de correctifs nécessaire ».**

> *« Aucun Critical, aucun désaccord de protocole, aucun chemin d'écriture sans
> indicateur, chemin chaud mesuré intact — la branche est techniquement bonne,
> et sur les deux points les plus durs du sujet elle est exemplaire. Ce qui
> manque tient en deux corrections de vérité et une quinzaine de lignes. »*

**Aucun des huit constats ne bloque ton gate.** Les deux Important sont des
corrections de **vérité** — un texte qui promet un remède qui ne remédie à rien,
un fichier qui dit inexistant ce qui existe — pas des défauts de comportement.

## § 5.2 — Ce que la revue a trouvé de solide (et qu'elle a mesuré)

- **Le secret ne sort que par UNE porte, et c'est mesuré.** Sur une session
  complète — liste d'outils, invite, ressources, deux lectures, deux appels —
  **29 288 octets** de sortie brute, et **une seule** occurrence du jeton :
  la réponse de `encre_pont_lien`, le seul appelant de la fonction qui ne
  masque pas. Partout ailleurs, `…`. **Zéro ligne non-JSON** sur le transport.
- **L'invite se rend sans onglet, et elle dit ce qu'elle n'a pas.** « La partie
  la plus difficile du dessin, et elle est juste. » La fabrique de plans est
  pure et s'exécute avant toute lecture ; le « OUI » est dit autant que le
  « NON », ce qui rend la contre-preuve possible — un silence ne l'aurait
  jamais permis. C'est ce que tu joues en D.4.4 et D.4.6.
- **Un seul chemin d'appel pour trois portes.** L'ordre « panne d'écoute
  AVANT absence d'onglet » est tenu **une fois** pour les appels d'outil, les
  lectures de ressource et les invites, là où les trois le recopiaient.
- **Le miroir des deux copies du protocole est gardé par un instrument sain.**
  Le banc lit le TEXTE du fichier de l'app, évalue ses expressions plutôt que
  d'en faire une troisième copie, **assert d'abord que l'extraction a rendu
  quelque chose** (sinon deux vides s'accorderaient), puis **sabote** un chiffre
  pour vérifier que le comparateur voit. La contre-preuve interroge la capacité
  à voir un écart, pas l'écart lui-même.

Quatre autres points sont jugés bons sans réserve : le chemin chaud intact et
**structurellement** (le module du pont n'importe ni Pixi, ni moteur, ni DOM du
canvas), la cohérence de protocole message par message, les six codes de
fermeture tous émis et tous traités avec la bonne finalité, et la sécurité
jugée **acteur par acteur** — page tierce, page sur un autre port local, onglet
malveillant, client MCP malveillant, environnement hostile. Conclusion citée :
**« aucun chemin trouvé où un agent écrit sur le document sans indicateur ».**

## § 5.3 — Les huit constats, et leur sort

| # | constat | sort |
|---|---|---|
| **I1** | **`ENCRE_PONT_PORT` est ignoré dès que `.encre-mcp.json` existe** — et c'est précisément le remède que le mode dégradé prescrit, dans la seule situation où le fichier existe forcément. Mesuré : variable à 7777 + fichier à 7331 ⇒ le pont écoute sur **7331**. L'utilisateur pose la variable, relance, retombe au même endroit, et relit le même message. « Un état dont la sortie annoncée ne sort de rien. » | corrigé dans la vague — **et un arbitrage t'attend, § 2.8.9** |
| **I2** | **`serveur/README.md` annonce comme inexistant ce que la branche vient de livrer** : il dit que le serveur MCP « n'existe pas encore » (917 lignes depuis la tranche T3) et que `docs/mcp.md` « n'existe pas encore » (186 lignes depuis T5). Les deux affirmations portent un ⚠️, donc se lisent comme des avertissements. Aucune revue de tâche ne pouvait le voir : chacune jugeait son propre diff, et le texte avait raison le jour où il a été écrit. | corrigé dans la vague |
| **M1** | Le refus « aucun onglet connecté » du pont **code en dur `http://localhost:5173`**, alors qu'une variable existe pour que le lien pointe ailleurs. Chemin rare (il faut que l'onglet parte entre le test et l'appel), mais c'est **le seul endroit de la branche** où un port d'application est écrit en dur. | corrigé dans la vague |
| **M2** | Un cas de banc **qui ne peut pas tomber** : il s'intitule « les deux copies du protocole portent les mêmes codes », mais son oracle teste chaque fichier **séparément** et ne les compare jamais. Changer un code d'un seul côté le laisse vert. Il double un cas voisin qui, lui, fait le vrai travail. | corrigé dans la vague |
| **M3** | La poignée `{ fermer, connecte }` rendue à l'installation du pont **n'a aucun appelant** : sa valeur de retour est jetée. Pas grave — ta sortie passe par « Couper », qui marche — mais c'est une surface morte qui donne l'impression d'un cycle de vie géré. | corrigé dans la vague |
| **M4** | La fonction de déconnexion du pont **n'a aucun appelant hors banc**, et son code de fermeture est figé sur « l'utilisateur a coupé ». Le jour où quelqu'un câble une coupure côté serveur, ton onglet lirait un toast **faux**. Une ligne ferme la question avant qu'elle se pose. | corrigé dans la vague |
| **M5** | Le motif du jeton est **la seule valeur non bornée par le haut** de toute la branche (`32` caractères au minimum, aucun maximum), alors que tout le reste l'est : version 64, journal 80, raison 123 octets, repère 40, message 16 Mio. Un jeton d'un million de caractères est accepté. Coût mesuré du masquage : **0,009 ms** sur 200 000 caractères — ce qui reste est une asymétrie de discipline. | corrigé dans la vague |
| **M6** | **`sock === onglet` : le durcissement différé, dont la condition de report est désormais remplie.** ⚠️ **À consigner comme réserve de sécurité connue** — voir § 5.4. | **report tenu**, pas corrigé |

**Les sept premiers partent dans UNE vague de correctifs finale** — commit :
1e991a5.

*Toutes les tailles et tous les chiffres de ce § 5 décrivent l'état `2a7c2a5`,
celui que la revue a jugé — pas celui d'après la vague.*

## § 5.4 — ⚠️ La réserve de sécurité qu'il faut connaître (M6)

La re-garde de la première tranche avait différé le durcissement
`sock === onglet` **sous condition** : « si `Couper` → ré-appairer devient
normal dans la tranche suivante ». Cette condition **est désormais remplie**.
Le report est maintenu, mais il est écrit ici plutôt que perdu dans un rapport.

**Le chemin exact.** Quand le pont lâche l'onglet, il pose la référence à
`null` — mais le drapeau d'accréditation, lui, vit **sur la socket sortante** et
reste vrai tant que la poignée de fermeture n'est pas finie. Une trame venue de
cette socket peut donc encore **apparier une réponse à un appel d'un onglet
NEUF**, parce que le compteur d'identifiants d'appel n'est pas remis à zéro.

**Pourquoi ça ne mord pas aujourd'hui.** « Couper » est **définitif** et exige
un rechargement de la page : l'ancienne socket meurt **avec** l'onglet, et il
n'y a pas de fenêtre. Pour l'exploiter, l'attaquant devrait être
**l'application elle-même**.

**Ce que ça veut dire pour toi** : rien à faire, rien à regarder au gate. C'est
une dette nommée, à fermer le jour où « Couper puis se ré-appairer sans
recharger » deviendrait possible. Si tu réponds au § 2.8.5 que « Couper » ne
doit **pas** exiger un rechargement, ce durcissement devient obligatoire dans la
même tranche.

## § 5.5 — La découpe, recommandée APRÈS ton gate

Deux fichiers sont longs. La revue recommande **de ne pas y toucher
maintenant** : « le découper à la veille du gate manuel casserait la
correspondance entre le code et les preuves accumulées commit par commit ».
Le découpage est prêt, sans réécriture.

**Le serveur MCP (917 lignes)** — « long mais ORGANISÉ, et l'essentiel de sa
longueur est du commentaire qui porte la raison de chaque garde ». Trois
extractions :

| module | ce qu'il emporte | taille |
|---|---|---|
| `serveur/config.js` | le refus de démarrer, la lecture des ports d'environnement, les racines, la construction du secret. Aucune dépendance sur la bibliothèque MCP | ~120 lignes |
| `serveur/masque.js` | une fabrique rendant les six fonctions de masquage. **« Le module dont la testabilité isolée a le plus de valeur : c'est lui qui tient la promesse que le jeton ne sort que par une porte, et il n'a besoin de rien d'autre qu'une chaîne »** | ~130 lignes |
| `serveur/schemas-connus.js` | le cache de schémas, le refus des schémas non traduisibles, et l'abonné à la présence de l'onglet | ~190 lignes |

Il resterait **~480 lignes** : les sept gestionnaires de requêtes, le chemin
d'appel partagé, les deux outils de pont et l'arrêt — c'est-à-dire exactement
« ce que le serveur MCP répond », qui est le sujet du fichier.

**Le banc (4 352 lignes)** — « maintenable pour ce qu'il est », et la revue
a vérifié qu'**il ne laisse rien derrière lui** (sa propre sonde de propreté,
ses dossiers jetables retirés dans un `finally`). Quatre de ses contre-preuves
ont été relues et **sabotent bien l'instrument, pas le sujet**. La découpe est
**mécanique** : l'en-tête d'outillage exporté tel quel, puis un fichier par
bloc, et un banc de dix lignes qui les importe dans l'ordre pour que la
commande ne bouge pas.

---

# § 6 — LA RÈGLE DE SORTIE

**Ce que tu dis pour valider** : « c'est bon ». Rien de moins explicite.

**Ce que ça déclenche** : rien d'automatique. **Le merge sur `main` est TON
geste, jamais le nôtre.** `main` est à `799d752` et n'a pas bougé depuis le
2026-07-28. Aucun de ces 83 commits n'y est, et aucun n'y ira sans ton feu vert
global.

**Où noter tes constats** : `docs/gate-manuel-constats.md`. Il va jusqu'au
constat **n°33** — les tiens commencent au **n°34**. Une ligne par constat, dans
le tableau `N° | Famille | Constat | État`, et une section d'autopsie en dessous
pour ceux qui en demandent une. Les familles déjà en usage : Intégrité,
Géométrie, Sélection, Pipette, Habillage.

**Pour les 42 arbitrages du § 2** : « oui », « non » ou « plus tard » suffit pour
chacun. Trois passent avant les autres si tu manques de temps, parce qu'ils
commandent une tranche entière :

1. **§ 2.1.1** — les trois sens de ⇧ (une tranche à retirer, peut-être) ;
2. **§ 2.3.1** — le rebasage qui tue les zones nommées (trois lignes, ou un
   marquage) ;
3. **§ 2.2.1** — la doctrine « un indicateur là où ça n'agit pas » (un mot qui
   vaudra pour toute la barre).

---

# ANNEXE — la carte des sources

| ce que tu cherches | où |
|---|---|
| ce que la façade sait faire, et comment l'appeler | `docs/api.md` |
| brancher le MCP, et son dépannage | `docs/mcp.md` |
| le cap du chantier, et pourquoi l'agent par clé API est parqué | `docs/superpowers/specs/2026-09-02-ia-api-mcp-cap.md` |
| la conception du MCP | `docs/superpowers/specs/2026-09-02-mcp-design.md` |
| l'histoire complète du sous-projet 1 (rulings, mineurs, signaux) | `.superpowers/sdd/2026-09-02-api-interne/progress.md` |
| idem pour le tas 2, plus sa revue finale | `.superpowers/sdd/2026-09-04-tas2-ux-outils/progress.md` et `revue-finale-report.md` |
| idem pour le MCP, plus les trois scripts de gate d'origine | `.superpowers/sdd/2026-09-04-mcp/progress.md` et `task-{2,4,5}-report.md` |
| tes constats et leurs autopsies | `docs/gate-manuel-constats.md` (33 constats) |
| le gate des vagues 4 → 10, qui reste dû en parallèle | `docs/dossier-de-gate-global.md` |
| pourquoi une erreur ne se reproduira pas | `docs/lecons-erreurs.md` |
| les bancs rejouables | `package.json` → `npm run banc:*` — **toujours avec `ENCRE_URL=…5174`** |

**`main` est intact. Rien ne part sur `main` sans ton « c'est bon » global.**
