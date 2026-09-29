# Atelier — séance 1 (premier jet, 4 h) — 29/09

> Claude peint EN ARTISTE le modèle n°1 (rue sous la pluie, néons, camion volant — référence
> `.atelier/`, hors dépôt, œuvre d'un tiers : exercice interne, jamais publié). Build servi à part
> (`.atelier/dist`, port 4180), Chrome piloté par `bancs/atelier/poste.mjs` (profil persistant
> `.atelier/profil-chrome`, stylet simulé par CDP, timelapse `.atelier/timelapse-s1/`, journal des
> gestes `.atelier/journal-s1.jsonl`). Constats : `constats.md` (A20 et suivants).

## Point 0 — installation (19:05 → 19:29)

- Poste de pilotage écrit (`bancs/atelier/poste.mjs` + `client.mjs`) : un Chrome tenu ouvert toute
  la séance, une commande HTTP par geste, timelapse toutes les 4 s, journal rejouable.
- **A20 BLOQUANT dès le démarrage** : le build de production ne démarrait pas (interblocage
  top-level await / import dynamique de Pixi). Aucun banc ne le voyait : tous jouent le serveur de
  dev. Corrigé dans `vite.config.ts` (Pixi dans son morceau), banc `banc:build` rouge → vert.

## Point 1 — 19:29 → 19:38 : fond, ciel, tours lointaines

- Référence importée (Actions → Référence) : se cale au centre, 0,85 px d'écran par px du modèle. OK.
- Fond de canvas bleu nuit par le panneau Calques (rangée « Fond de canvas » → sélecteur, champ hex). OK,
  survit au redémarrage (autosave vérifiée). **A21** (mineur) : Échap ne ferme pas le sélecteur quand le
  champ hex a le focus.
- Ciel : 20 passes de « Pinceau souple » 48 px, couleur prise au modèle à chaque passe. Le pinceau
  « souple » a des BORDS FRANCS → dégradé en marches ; rattrapé par Ajustements → Flou gaussien (+18,
  glissé sur le canvas) : très bon résultat, interaction claire. Manque : une brosse à bord estompé.
- **A22** (majeur) : la référence « sous l'encre » disparaît dès 2 calques (composite à base opaque).
- Tours lointaines : 7 silhouettes au Marqueur (passes verticales, par l'UI), puis 412 fenêtres en 2 s
  par l'API (`dessin.chemins`, sous-chemins multiples, cadre « boîte » calé sur la référence). Parfait.

## Point 2 — 19:38 → 19:52 : rue, brume, viaduc, immeubles, camion volant

- Rue : 39 passes de Pinceau sec, trois couleurs par passe prises au modèle. Pas de grain : il est
  réservé à l'encre opaque (j'étais à 90 %) — voulu, dit dans le Brush Studio, mais pas au moment de
  peindre → **M3**.
- Brume : Pinceau souple 35 % + mode « Superposition (Écran) » (menu des 26 modes, très Procreate)
  + Flou 27 → vraie profondeur atmosphérique. Le toast « flou posé sur Brume — ⌘Z le retire » rassure.
- Viaduc : QuickShape testé — tenu 900 ms : rien (seuil 1 000 ms, mon erreur) ; tenu 1,3 s : ligne
  parfaite (17 points, écart 0), indicateur « Ligne — Échap pour annuler le trait ».
- Immeubles : fenêtres par l'API en rectangles fermés au marqueur = fente sombre au centre (géométrie,
  pas un bug ; faute de remplissage **M2**). En les annulant : **A23** — le nommage `objet:` empile un
  pas d'annulation INVISIBLE, puis un pas par trait (13 ⌘Z pour 12 fenêtres). Refaites en hachures.
- Camion volant : silhouette au marqueur le long de l'axe (−24°), **Alpha Lock** (menu du calque) →
  le rouge du châssis peint en débordant reste DANS le camion : parfait. Roues : QuickShape ellipse
  parfaite dès que le tracé est dense ; un petit cercle tracé très vite (≈ 16 points) devient un
  CARRÉ — artefact surtout de mon stylet simulé, noté en observation.
- Fausses pistes éliminées (mes scripts, pas l'app) : libellé « Alpha Lock ✓ (désactiver) » quand il
  est actif ; taille de brosse « perdue » non reproduite.

## Point 3 — 19:52 → 20:10 : premier jet COMPLET (40 min de peinture pour toute la scène)

- Véhicules (taxi, camion blanc, voiture bleue) : aplats au marqueur. **A24** : QuickShape classe un
  cercle propre de 17 px de rayon en CARRÉ (12 et 30 px → ellipse) — reproduit, déterministe.
- Enseignes : lampadaire et poteau en droites QuickShape, fils à main levée, panneaux au marqueur ;
  lettrage par `dessin.texte` puis inclinaison par `objets.modifier` (rotation −22°) : ça marche, le
  texte est en CONTOURS (maigre pour une enseigne, manque). **A25** : sans largeur, « BOJA » → « BOJ / A ».
  Chaque texte = 3 pas d'annulation dont un invisible (nommage) — même famille qu'**A23**.
- Personnage à la Plume d'encrage ; Lumières en mode Addition + Flou 14 : les néons, la lampe et les
  orbes rayonnent — le moment où l'image « s'allume ».
- Reflets : traînées au Pinceau souple en Écran + Flou de mouvement vertical (Course 11, 90°) →
  asphalte mouillé crédible. **A26** : la consigne « glisse horizontalement » est fausse pour ce geste 2D.
- Pluie : 900 traits en **390 ms** par l'API (refus clair au-delà de 64 sous-chemins par chemin).
- Gomme pixel sur la pluie qui barrait l'enseigne : effacé, et ça reste effacé au relâché.
- Zoom molette ×11 675 (EP : ×1,25 / ×0,75 par cran, asymétrie voulue), signature à la plume dans le
  reflet rose, retour par `camera.cadrer`, repère « Repère 1 » posé par le panneau. Intact.
- Lasso + barre de transformation (Uniforme/Libre/Distort, Valider ↵) : la voiture déplacée, validée.
- Pipette ⌥clic : #ffbcff prélevé, identique au pixel, aucun trait posé.
- Export PNG et `.encre` par Actions → Partager : OK (`.atelier/atelier-seance-1.png`, `.encre`).
- Bilan à 20:10 : 1 995 traits, 12 calques, **aucune erreur de page**, aucun blocage ressenti côté
  pilotage. Un bloquant (A20) corrigé, un majeur (A22), cinq mineurs (A21, A23-A26).

## Point 4 — 20:10 → 20:29 : seconde passe, puis « pourquoi pas la pression et l'opacité ? » (Reda)

- Camion repris (flanc, dessus éclairé, arrière, châssis repeint, six roues qui PENDENT) + logo et
  « 79E » (texte + rotation) : il se lit enfin vu d'en dessous.
- Masque d'écrêtage « Ombres véhicules » en Produit + flou : l'ombre reste dans les véhicules (vérifié
  au pixel, calque affiché/masqué ; une fausse alerte de débordement éliminée).
- Guide de perspective 1 point + Assistance du calque : les marquages au sol se calent sur les
  fuyantes (tremblé de ±2,5 px → écart 0,04 et 0,2 px ; deux tracés à revérifier, écart 2,7-3,4 px).
- Doigt/estompe : grisé « à venir » → **M4**. Texte par le PANNEAU : « NYC TAXI » posé ; **A27** :
  après un réglage du panneau, la frappe part aux raccourcis globaux (X permute les couleurs…).
  Erreur d'artiste réaliste au passage : texte posé sur le mauvais calque (Brume, en Écran) → invisible.
- Bloom (« Lueur », 4 canaux) sur les enseignes ; duplication de « Pluie », opacité 50 % au curseur du
  popover, flou de mouvement vertical → pluie filée.
- **Reda : « pourquoi tu n'utilises pas la pression et l'opacité ? »** — juste : la 1re passe était
  « vectorielle » (Marqueur SANS réponse à la pression, pression constante 0,8, opacité 100 %). Nouveau
  geste `humain()` (attaque, appui ondulant, relâché, cadence et inclinaison variables) ; la pression
  arrive bien au trait (0,04 → 0,81 → 0,26). Ce que le moteur en fait : pression → ÉPAISSEUR (courbe au
  Brush Studio), inclinaison et vitesse → épaisseur ; OPACITÉ = une par trait (**M6**). Glacis à 12 % :
  le cône du lampadaire (14 passes) et les lueurs deviennent crédibles, un flou de 7 fond les bords
  francs (M1). Échec assumé : fusain en petits traits pressés = des « feuilles », escalier de secours
  trop lourd → 68 ⌘Z, retour exact. Personnage regommé et redessiné à la plume avec pression.

## Point 5 — 20:29 → 20:42 : Galerie, rejeu vidéo, et le tap qui ne laisse rien

- A22 confié à l'implémenteur (protocole : agent `implementeur-canvas`, puis garde bloquante).
- Galerie : « Nouveau canvas » → « Canvas 2 » (toast clair), étude calligraphique à la pression,
  retour à « Mon canvas » : 3 033 traits, 15 calques, 8 effets, caméra — tout revient. L'avertissement
  de l'étape 1 (« ton navigateur n'a pas promis de garder tes documents ») s'affiche : il marche.
- Attaque de pression vérifiée sur trois brosses (rampe 0,05 → 0,95 : départ fin, arrivée ronde). OK.
- Rejeu vidéo intégré : 3 033 traits rebâtis en 31 s, VP9 1320×840, 3,1 Mo. Très réussi.
- **A28** (majeur) trouvé en peignant des bokehs « au tapotement » : un tap ou une touche courte avec
  une brosse effilée ne laisse RIEN (Pinceau souple, Plume, Pinceau) ; le Marqueur, si. Fausses pistes
  éliminées d'abord (Galerie, rejeu, rechargement, calque masqué, effet de flou) — c'est l'effilage en
  px absolus plus long que le trait. Traits d'essai invisibles nettoyés par `objets.nommer` +
  `objets.supprimer` (le rechargement avait vidé la pile d'annulation).

## Point 6 — 20:50 → 21:55 : A22 committé, passe « peintre », A30/A31, et le ZOOM PROFOND

- A22 : garde 0 bloquant (2 commentaires retouchés) → **c28b9a8**. Vérifié en vrai : Ciel + Tours
  masqués, le ciel du modèle apparaît à travers 15 calques. A28 confié à l'implémenteur.
- Reda (21:15) : « utilise les calques, amuse-toi à dessiner en zoom profond, c'est la base du produit ;
  ce que tu fais est moche ; des traits avec PLUSIEURS pressions ; peins comme un humain ». Juste.
  → générateur de traits de peintre (méthode Hertzmann : traits courbes le long des isophotes, couleur
  du modèle, pression qui pulse 1 à 3 fois par trait), aperçu local AVANT d'envoyer, puis 4 calques
  « 1 · Sous-couche … 4 · Arêtes » par l'API : **21 065 traits en 19,8 s**, premier jet masqué (non détruit).
- **A30 BLOQUANT** : contexte WebGL PERDU (GPU réel, fenêtre visible) → page blanche muette, file de l'API
  gelée ; l'app n'a aucune gestion de la perte de contexte. Rechargement : document intact (24 258 traits),
  mais le contexte se reperd. Implémenteur A30 lancé (bandeau + écriture immédiate + reprise).
- **A31** (charge) : ~21 000 gros traits recouvrants → vue dense, tuiles ~1 min 30 à cuire au rechargement,
  écran vide à ×2 (chunks jamais construits), ~7 i/s pendant les recuissons ; au repos 60 i/s.
  **A32** : trou « BOJA » d'un calque MASQUÉ en vue dense (à vérifier). **A28** vu en vrai : ~1 trait sur 4
  de la passe peintre s'effondre (traits à 2 sommets) → densifier comme un vrai stylet.
- **Zoom profond, à la main (ce que Reda demandait)** : calques dédiés « Profond 1 · Pièce », « Profond 2 ·
  Livre », « Profond 3 · Signature » ; pinceau `main()` (pression qui pulse, en coordonnées d'écran).
  ×38 dans une fenêtre allumée : une pièce (glacis de mur, parquet, lampadaire et son halo, tableau,
  bibliothèque, fauteuil, liseuse, chat) ; débord nettoyé à la GOMME à ×38 (tient au relâché, 36 bandes).
  ×1 696 dans le livre de la liseuse : croquis du camion volant « 79E » + lignes d'écriture.
  ×183 839 dans une roue du croquis : signature « Encre » + étoile ; « c » refermé en « o » rouvert à la
  gomme à ×183 839. Repères posés à chaque niveau ; « Vue globale » ramène à ×1 en un clic (la vue dense
  se recuit en ~15 s), la pièce est visible en minuscule dans sa fenêtre. Pan à la main : inertie ~30 %.

## Point 7 — 21:55 → 22:19 : tous les outils « comme un humain », UX, propositions, plantage

- Reda : « pose des repères, teste tous les outils — lasso, alpha, modes de fusion — amuse-toi ; analyse
  l'UI/UX ; garde tout ; un déplacement entre repères à la Google Earth ; des timelapses où l'on VOIT le
  trait se dessiner ».
- Repères renommés (Rue sous la pluie / La pièce derrière la fenêtre / Le livre de la liseuse / La
  signature) — **A33** : le double-clic de renommage fait VOYAGER d'abord (×1 → ×183 825).
- Dans la pièce (×38) : lasso (d'abord raté : la barre de sélection couvrait le chat — mon geste), puis
  réussi après un déplacement de vue ; « Copier → calque » (emporte aussi le parquet, comme Procreate) ;
  transformation (poignée d'angle −45 %, glisser, Valider ↵) → un chaton ; renommé « Chaton » ;
  **Alpha Lock** + rayures → chaton tigré (1er essai en tache pleine : taille non prise, U13) ;
  calque « Ombres » en **Produit** ; **pipette** sur l'abat-jour (1er essai raté : lampe hors écran) ;
  « Lumière de la lampe » en **Addition** tracée lentement ; opacité du calque 55 % au curseur ;
  **A34** : le flou réglé à ×38 dissout la lumière (rayon monde, glissé non corrigé du zoom) ;
  **symétrie verticale** : 14 gestes → 28 traits, vase et guéridon en miroir — mais les têtes de fleurs
  (touches courtes) invisibles : A28 encore ; **groupe** « Combiner vers le bas » (renommer le groupe :
  à vérifier, U14).
- Mesures pour les propositions : saut entre repères = amorti exponentiel direct (90 % en 200 ms,
  arrivée 700 ms) ; rejeu vidéo = traits posés ENTIERS. → `propositions.md` (P1 vol van Wijk, P2 rejeu
  au ruban vif, P3 capture continue, P4 charge, P4 bis image basse résolution au retour de plongée).
- Capture VIDÉO continue (CDP screencast) : **`~/Bureau…/atelier-seance-1-trait-en-mouvement.mp4`**
  (4 min 04 : la pièce, le lasso, le chaton, les rayons tracés en direct) ; timelapse complet
  **`atelier-seance-1.mp4`** (2 min 01). Captures clés + index : `.atelier/seance-1/index.html`.
- Registre UI/UX : `ux.md` (5 points modèles, 14 incohérences, 6 principes, 3 questions de ressenti).
- **A35** : Chrome s'est FERMÉ seul pendant l'export `.encre` du document de ~24 500 traits (Reda :
  « un plantage, je n'y ai pas touché »). Rejoué en headless (voir bilan).

## Point 8 — 22:19 → 22:55 : A30 committé, A28 refusé par la garde, un phare à ×2·10⁹, le pilote à vitesse de main

- **A28** (le tap invisible), premier jet : sous une longueur utile φ < ½, la pointe de fin remonte vers le
  disque ; banc:tap 31/27 sur HEAD → 58/0, neutre au bit sur les traits longs. **Refusé par la garde** : pendant
  le TRACÉ, φ vaut 0 tant que le trait a ≤ 3 points lissés — la tête s'affiche pleine puis perd ~50 % au 4ᵉ point,
  une pulsation au début de CHAQUE trait sur 11 brosses (c'est la « pulsation de 2-3 frames » que j'avais vue au
  ressenti sans la juger grave). Diff gardé (`a28-premier-jet.patch`), banc rouge gardé ; la vraie réparation est
  dans l'échantillonnage de perfect-freehand (piste de la garde dans `constats.md`), avec un banc du ruban vif.
- **A30** (perte du contexte WebGL) : bandeau honnête + écriture immédiate + « Recharger » ; à la restauration,
  tuiles et masque d'effets invalidés (sinon écran vide À VIE, mesuré). Garde : aucun bloquant, deux retouches
  faites avant le commit — « enregistré » n'est dit que sur la réponse de la transaction qui VOLAIT déjà
  (`txEnVol`), jamais sur celle d'une perte précédente (`txPerte`) ; une restauration sans perte annoncée
  invalide sans toast. banc:contexte 13/17 → 30/0 (5 contre-preuves) ; ecriture-refusee 19/0, surete 6/0,
  pannes 43/0. **Commit c50a22a.** Non couvert pendant une perte (noté) : pipette/loupe, export PNG, captures de
  l'API, cache `coteMax` ; et le bandeau pousse vers « Exporter », chemin de A35.
- **A35 requalifié** grâce au rapport de Reda : le processus PRINCIPAL de Chrome (`CrBrowserMain`) est tombé en
  SIGSEGV, avec un fil en faute dans CoreText — une page ne peut pas faire ça ; Chrome 154 piloté par
  Playwright, après 70 min de rendu lourd. À rejouer dans un Chrome non piloté avant d'y voir un bug de l'app.
- Leçons 164 à 168 au registre (build jamais démarré, accumulateur opaque, tap, perte de contexte, harnais).
- **Reda : « est-ce que je peux voir ce que tu fais »** → poste relancé en VISIBLE sur la toile de la séance
  (rechargée en ~1 min, trou A32 toujours là en vue d'ensemble). Visite des repères (la pièce à ×38), puis
  plongée à la molette au cœur de l'étoile de la signature : **×2 161 014 325** (2·10⁹, log2 = 31), papier crème
  de la page. Peint à la main, en direct : « Profond 4 · Nuit » (glacis de ciel et de mer au Pinceau souple),
  « Profond 4 · Phare » (falaise au Pinceau, phare à la Plume, rayures rouges, lanterne), la lune en spirale,
  « Profond 4 · Faisceau » en Addition (faisceau en glacis qui s'évase, halo), étoiles en croix (pas de taps :
  A28), reflets sur l'eau. **1re prise ratée et annulée** : des glacis translucides qui se chevauchent font des
  STRIES (chaque trait est composé seul) ; 2e prise en bandes OPAQUES qui se recouvrent → dégradé de nuit propre,
  transparence par l'opacité du calque, glacis réservés à la lumière (calque en Addition). Halos en anneaux
  concentriques (le Pinceau souple a des bords francs : M1). Repère « Le phare (×2·10⁹) ». Captures 21-22.
- **Reda : « pourquoi tes traits sont lents ? »** — mesuré dans le journal des gestes : le pilote attendait
  l'accusé de CHAQUE point, et Chrome n'en traite qu'un par image → 16,6 ms par point (exactement, dès 19:30 sur
  toile vide) ; mes traits denses (un point / 2-3 px, contre A28) faisaient 400-600 points = 7-10 s. L'app, elle,
  suivait (~60 i/s à ×2·10⁹) ; ses vrais ralentissements sont ailleurs : 30-50 ms/point entre 20:00 et 21:00 sur
  la peinture lourde, pics de 180-400 ms pendant les recuissons (A31). **Pilote corrigé** (`rafale` dans
  `poste.mjs`, par défaut dans `main()`) : les points partent à leur cadence sans attendre leur accusé, Chrome
  les regroupe par image comme un stylet. Mesuré sur le même geste : 240 points, **240 reçus** dans les deux
  modes (le chemin des événements coalescés de l'app ne perd rien) ; 4 904 ms point par point → 1 183 ms en
  rafale (dt 4) → 622 ms (dt 2, 772 px/s). Capture 23.

### Bilan de la séance 1

- **Ce qui tient, en vrai** : peindre à la pression et en glacis sur 20+ calques, le zoom profond jusqu'à
  ×183 839 (peinture, gomme, repères, texte), lasso → calque → transformation, Alpha Lock, modes de fusion,
  symétrie, pipette, Galerie, rejeu vidéo. Les toasts qui disent « comment défaire » sont le meilleur de l'UX.
- **Corrigés ce soir** (4) : A20 build de production, harnais orphelin, A22 référence, A30 perte de contexte.
  A28 (tap) : premier jet refusé par la garde, à refaire proprement.
- **Ouverts, par priorité proposée** : (0) A28 à refaire (échantillonnage + banc du ruban vif) ; (1) la CHARGE d'une vraie peinture — A31 recuissons de 15 s à 1 min 30,
  A32 trou d'un calque masqué en vue dense (étape 2 élargie, banc « peinture dense » à créer à partir du
  générateur de l'atelier) ; (2) A34 le flou réglé en zoom profond (unités monde lues comme des pixels) ;
  (3) A35 à rejouer hors automatisation ; (4) le lot UX (A21, A23-A27, A33, U10-U14).
- **Propositions à arbitrer par Reda** : P1 le vol entre repères à la Google Earth ; P2 le rejeu où le trait se
  trace ; P4 bis l'image basse résolution au retour d'une plongée — le plan gèle les nouveaux outils avant les
  testeurs, à lui de dire si elles passent devant.
- **Ce que je change pour la séance 2** : poste VISIBLE d'office (Reda veut voir) ; gestes en RAFALE à vitesse
  de main (1 000-2 000 px/s) ; aplats opaques + opacité de calque, glacis pour la lumière seulement ; capture
  vidéo continue dès le début ; une plongée profonde par heure ; un geste d'artiste AVANT chaque appel d'API ;
  le build de l'atelier REFAIT (celui de 4180 date de 21:14 : il n'a pas A30).

### Retour de Reda sur le bilan (23:00)

- A30 : « pourquoi c'est arrivé ? il faut le corriger de manière définitive — est-ce la puissance de mon Mac ? »
  → réponse honnête : cause NON établie ; indice fort (la perte revenait toutes les ~6 s, relancée par chaque
  recuisson) = une charge GPU d'un seul bloc ; son Mac est la machine plancher, c'est à l'app de tenir ; la cure
  passe par un banc qui reproduit la perte, puis des budgets GPU/mémoire (séance 2, point 3).
- A28 : « corrige cela » ; A35 : « teste cela » ; nouveau constat **A36** : le dézoom La pièce → Rue sous la
  pluie est « vraiment perturbant » (vue d'ensemble par morceaux) → « ralentir le dézoom pour que l'affichage
  soit normal ».
- Validés : l'ordre de la séance 2, **P1** (« oui pour l'effet Google Earth »), P4 bis et P2 (« je valide tes
  recos si cela permet de régler les problèmes »).
