# Feuille de route — de la revue du 28/09 aux premiers testeurs

> Écrite le 28/09 après la revue en équipe (6 relecteurs, lecture seule, verdict unanime
> « bonne direction, à corriger »). Reda : « organise-toi ». Ce document remplace, pour la
> suite, tous les CAP empilés : **une étape à la fois, et on ne passe à la suivante qu'avec
> ton feu vert ressenti.**

## Les trois réponses aux questions « faut-il… ? »

**Faut-il un plan d'abord ?** Oui, mais court : cette page pour l'ensemble, et un plan
détaillé (fichiers, code, bancs) **seulement pour l'étape en cours**. Planifier en détail
les étapes 3 à 5 aujourd'hui serait écrire du papier que les retours des testeurs
rendront faux.

**Faut-il un refactor ?** **Pas maintenant.** Les relecteurs disent tous que la fondation
est saine (moteur, géométrie pure, undo, sécurité du pont). Les deux gros refactors
proposés — le contrôleur de gestes (« 11B ») et la sortie de `main.ts` — servent à
**ajouter des outils sans casser les autres**. Or on arrête d'ajouter des outils jusqu'aux
testeurs. Ils passent donc APRÈS, et les retours des testeurs diront par quel outil
commencer. Un refactor maintenant, c'est des jours sans rien que tu puisses sentir, sur
28 000 lignes, avec un risque de régression : exactement l'anti-pattern « des semaines
d'infrastructure » de CLAUDE.md.

**Faut-il corriger ?** Oui, mais **seulement ce qui peut te faire perdre un dessin ou te
faire sentir un accroc**. Le reste est rangé à l'étape 5, avec sa raison.

## Les décisions que j'ai prises à ta place (réversibles, dis-le si l'une te gêne)

1. **On gèle une V1 testeurs** : dessin, zoom/pan, undo, couleurs, brosses, gomme, calques,
   lasso/sélection, export PNG/.encre, sauvegarde. Le pilotage par l'IA (MCP), le texte et le
   zoom au-delà de 10^12 restent dans le code mais passent derrière une option
   « Expérimental ».
2. **Les outils restent tels quels (Reda, 28/09 : « je teste les outils d'abord, on les garde
   comme ils sont »).** Aucune modification d'outil (gomme, sélection, formes, texte…) avant
   son test. Gomme : pas de « découpeur du contour » ; la bande — ce qui efface aujourd'hui,
   validé le 18/09 — reste l'objet. Ses limites connues (export PDF/SVG qui montre l'encre
   gommée, trait gommé déplacé au clic qui laisse son trou) ne seront traitées que si les
   testeurs les rencontrent (étape 5).
3. **La sûreté du disque passe en premier** : c'est la seule famille de problèmes qui peut te
   faire perdre du travail sans prévenir.
4. **Import d'un `.encre` dans un onglet en lecture seule** : on garde le comportement actuel
   (permis en mémoire, le bandeau prévient).
5. **Retiré de l'étape 1 après examen** : le « compteur de bandes » proposé à la place du
   drapeau `eraseEver`. Il ne rendrait service qu'à un document à UN calque dont on aurait
   annulé toutes les gommes, et chaque site qui retire une bande devrait penser à le
   décompter — un oubli, et la gomme redeviendrait muette (leçons 52 et 63, le pire bug
   possible). Le vrai gain de fluidité vient du cache de l'étape 2.

## Qui teste : l'ATELIER (décision Reda, 29/09)

Reda n'a plus le temps de tester. **Claude teste à sa place en artiste** : il peint une vraie
scène (modèle n°1 : rue sous la pluie, néons, camion volant — image de référence dans
`.atelier/`, hors dépôt, œuvre d'un tiers : exercice interne, jamais publié) avec TOUS les
calques et TOUS les outils, par la vraie interface (stylet simulé) et par l'API IA pour le
volume. Chaque bug bloquant est corrigé aussitôt (banc + garde + commit) puis la peinture
reprend ; les mineurs sont notés et traités par lots ; les manques face à Procreate vont dans
une liste. Journal et captures : `docs/atelier/`. Livrables : un « parcours artiste » rejouable
comme banc, et un skill « peindre une scène » pour l'agent MCP.
**Reda garde seulement 10 minutes de RESSENTI à la fin de chaque étape** (dessiner librement,
dire si ça glisse) — la règle n°1 reste son jugement. Séances d'environ 2 h, un point écrit à
chaque fin pour qu'il puisse faire /clear ; la séance 1 (PREMIER JET) dure 4 h (Reda, 29/09). L'atelier démarre après l'étape 1.

### Atelier — séance 1 (29/09, 19:05 → ~23:00) : bilan

Journal : `docs/atelier/journal-seance-1.md` ; constats A20-A35 : `docs/atelier/constats.md` ; manques M1-M6 :
`manques.md` ; UI/UX : `ux.md` ; propositions : `propositions.md`. Vidéos sur le Bureau de Reda
(`atelier-seance-1.mp4`, `atelier-seance-1-trait-en-mouvement.mp4`), document `atelier-seance-1.encre`,
captures + index : `.atelier/seance-1/index.html` (hors dépôt). Établi : `bancs/atelier/poste.mjs`.
- **Corrigés et committés** : A20 le build de PRODUCTION ne démarrait pas (83d0171) ; harnais qui laissait des
  Chrome orphelins (0779192) ; A22 référence invisible dès 2 calques (c28b9a8) ; A30 perte de contexte WebGL =
  page blanche muette (c50a22a).
- **Bloquants ouverts, par priorité proposée** : (1) **A28** un tap / une touche courte avec une brosse effilée
  ne laisse rien — premier jet REFUSÉ par la garde (il fait pulser le début de chaque trait pendant le tracé,
  11 brosses sur 16) ; diff gardé dans `docs/atelier/a28-premier-jet.patch`, banc rouge `banc:tap`, piste de la
  garde dans `constats.md` (corriger l'échantillonnage de perfect-freehand, banc du ruban vif) ; (2) **A35** Chrome s'est fermé
  pendant l'export .encre d'un gros document (2/2 sous Playwright) — le rapport de plantage de Reda montre un
  plantage NATIF du processus principal de Chrome (probablement hors app) : à rejouer dans un Chrome non piloté.
- **ORDRE DE LA SÉANCE 2, VALIDÉ PAR REDA (29/09, 23:00)** : (1) **A28** refait proprement (échantillonnage +
  banc du ruban vif) ; (2) **build de l'atelier refait** (celui de 4180 date de 21:14, sans A30) ; (3) **charge :
  A31/A32 + la CAUSE de A30** (banc « peinture dense » qui reproduit la perte sur le Mac de Reda, puis budget GPU
  par image et budget mémoire — « corrige ça de manière définitive ») ; (4) **A36 + P1 + P4 bis** : le vol entre
  repères à la Google Earth (VALIDÉ), avec précuisson de la destination et image basse résolution au retour
  (« le dézoom est vraiment perturbant ») ; (5) **A34** flou en zoom profond ; (6) **A35** export rejoué dans un
  Chrome NON piloté (« teste cela ») ; (7) P2 rejeu où le trait se trace (validé dans son principe).
- **Charge (étape 2 élargie)** : A31 une vraie peinture (~21 000 gros traits) → recuissons de 15 s à 1 min 30,
  écran vide à ×2 ; A32 trou d'un calque masqué en vue dense ; banc « peinture dense » à créer.
- **Zoom profond** (cœur du produit, testé à ×38, ×1 696, ×183 839 : peinture, gomme, repères) : ça tient ;
  défaut A34 = les effets (flou…) réglés au glissé ignorent le zoom.
- **Propositions à arbitrer par Reda** (nouveautés, donc hors gel « pas de nouvel outil ») : P1 vol entre
  repères à la Google Earth ; P2 rejeu vidéo où le trait se trace ; P4 bis image basse résolution au retour
  d'une plongée. Et le lot UX (14 incohérences, 6 principes).

## Les étapes

| # | Étape | Durée | Ton rôle à la fin |
|---|---|---|---|
| 0 | Ce plan, et un CAP ACTUEL propre dans CLAUDE.md | fait | lire cette page |
| 1 | **Sûreté du disque** (5 correctifs courts) | ~1 jour | 5 min de vérif (liste fournie) |
| 2 | **Fluidité avec beaucoup de calques** (composite en cache) | 2-3 jours | test ressenti : 20 calques, un flou, dessiner |
| 3 | **Gel V1** : option « Expérimental », fermer les sondes de debug, plafond de taille décidé | ~1 jour | tu vérifies que rien d'utile n'a disparu |
| 4 | **Gate réduit (30 min) → merge sur `main` → mise en ligne protégée → bouton « Signaler » → 3 à 5 testeurs, 2 semaines** | 1 jour + 2 semaines | ton feu vert pour merger ET pour mettre en ligne |
| 5 | Après les testeurs, dans l'ordre que leurs retours imposeront | — | — |

### Étape 1 — Sûreté du disque — ✅ FAITE (29/09)

Plan détaillé : `docs/superpowers/plans/2026-09-28-surete-du-disque.md` ; registre d'exécution :
`.superpowers/sdd/2026-09-28-surete-du-disque/progress.md` (hors dépôt).

1. ✅ Écrire sur le disque quand l'onglet se ferme ou passe en arrière-plan — 4ec05a3 (la garde
   a arrêté un piège : `commit()` avant la fusion de la table des nœuds aurait dégradé un
   document au premier trait en zoom profond).
2. ✅ Demander au navigateur de garder tes documents, le dire dans la Galerie s'il refuse — c9757f3.
3. ✅ Une compaction qui échoue en asynchrone se voit (bandeau) au lieu d'écraser des traits — 074645a.
4. ✅ **Gomme pixel en zoom profond** (réactivée : Reda l'a rencontrée en testant, noeud 7 à
   ×10^55, `candidats 0`) — db3b8fe (index du nœud de naissance), 1797fe0 (encre des nœuds
   ANCÊTRES), 29ab5e3 (**la règle : au relâché, jamais moins effacé que l'aperçu** — découpe
   seulement si son erreur bornée ≤ 2 px écran, sinon bande, posée aussi dans chaque nœud
   ancêtre mordu ; au passage : une bande devenue loupe rendait l'ÉCRAN NOIR, corrigé).
   Coût accepté : bien plus de bandes sur tracé rapide ou zoomé (constats A18/A19).
5. ✅ La Galerie refuse de supprimer un document ouvert dans un autre onglet (et ne ment plus
   quand deux entrées partagent la base du document ouvert) — 7e807ac.

Leçons 162 (gomme / unités de nœud / bancs à gestes de main) et 163 (débounce, verrou,
commit après la fusion). Mineurs reportés : registre SDD + `docs/atelier/constats.md`.
**Ressenti de Reda (10 min) : à faire** — dessiner un trait, ⌘R tout de suite : il est là ;
zoomer très profond et gommer au pixel : ça efface et ça reste effacé.

### Étape 2 — Fluidité avec beaucoup de calques

Aujourd'hui tous les calques sont redessinés à chaque image, même au repos, et un seul coup
de gomme gardé fait passer tout document dans ce mode. Pendant un trait, la caméra est figée :
on aplatit les calques du dessous et du dessus en deux images, on ne redessine que le calque
actif ; au repos, on ne redessine rien. Le banc G29 passe de « ≤ 33 ms » à « p95 ≤ 16,6 ms
avec 20 calques et un flou ». Plan détaillé écrit au début de l'étape.

### Étape 3 — Gel V1

Option « Expérimental » (IA/MCP, texte, zoom > 10^12) ; `window.__encre` et `window.encre`
fermés hors développement (mais gardés sur ton serveur de test, tu t'en sers avec moi) ;
un vrai budget de taille au lieu d'un plafond relevé à chaque fois. Plan détaillé au début
de l'étape.

### Étape 4 — Testeurs

Ton gate réduit (bloc A + D.1 + D.8 du dossier global + la gomme sur ton document), puis —
**avec ton feu vert explicite, jamais sans** — merge sur `main`, tag `v0.9-testeurs`, mise en
ligne protégée par mot de passe, bouton « Signaler » (~120 lignes, déjà spécifié dans
`docs/archives-campagnes/campagne-finalisation/sortie-testeurs.md`).

### Avant toute mise en VENTE (obligatoire, décision Reda 28/09)

La gomme par bande est gardée pour les testeurs ; pour un produit vendu, le client ne doit
jamais voir la différence avec une « vraie » découpe. Trois corrections deviennent donc
obligatoires avant la vente (aucune ne recalcule les traits vivants) :

1. **Export PDF/SVG = l'écran** : la forme exacte (trait moins ses bandes) calculée au moment
   de l'export seulement (booléens de polygones, type Clipper2).
2. **La gomme suit le trait** : chaque bande attachée aux traits qu'elle mord, et emportée
   quand on les sélectionne, les déplace ou fusionne leur calque.
3. **Pas d'accumulation** : nettoyage en arrière-plan des bandes (fusion, ou découpe différée
   quand elle est exacte), pour que gommer beaucoup ne ralentisse jamais.

La porte reste ouverte : la bande garde la forme exacte du geste, donc de vrais morceaux de
traits pourront en être calculés plus tard, en arrière-plan, sans rien perdre.

### Étape 5 — Après les testeurs (rangé, pas oublié)

- Gomme : bandes attachées aux traits (sélection au clic, fusion vers le bas, lasso), export
  PDF/SVG exact via Clipper2, relâché sans blocage (bande tout de suite, découpe en fond),
  transitoire de 2,5 s.
- 11B : contrôleur de gestes, puis sortie de `main.ts` par morceaux.
- Données : clé disque stable (plus de compaction), origine en méta (le rebasage ne réécrit
  plus le document), historique borné en mémoire, garde contre un build plus ancien.
- Fluidité : écriture disque découpée hors geste, glisser une grosse sélection en O(1),
  plafond mémoire des chunks.
- IA/MCP : « ok » qui dit vrai (échéance, lecture seule), consignes stockées dans un `.encre`
  balisées comme données, serveur qui s'arrête avec Claude Code, ~22 outils au lieu de 48.
- Tests rapides de la géométrie (`node:test`) avec tes N, B et e comme oracles.
- Les 31 arbitrages ouverts du pupitre : le défaut proposé s'applique d'office, tu ne
  tranches que ceux qui te gênent.

## Règles de travail (inchangées, allégées)

- Un commit par correctif, garde bloquante (`hot-path-guard`) et banc à chaque correctif qui
  touche `src/` (`docs/protocole-modif.md`).
- **Jamais de merge sur `main` ni de mise en ligne sans ton feu vert.**
- Une leçon = 5 lignes maximum. L'état vivant = cette page (pas de nouveau bandeau empilé).
