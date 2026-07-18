# Leçons & erreurs — à ne JAMAIS reproduire

> Registre vivant de toutes les erreurs commises depuis le début du projet,
> avec cause racine et règle à appliquer. À relire avant tout chantier moteur
> ou rendu. Mis à jour : 2026-07-18 (vague 3 tranche A — leçons 36-37).

## 1. Géométrie & tessellation

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 1 | Triangles fantômes + gribouillis rempli en pavé noir | Contour perfect-freehand rempli comme UN polygone via earcut, qui ne gère pas l'auto-intersection | **earcut interdit** sur tout contour de trait ; tessellation ruban (quads + disques), l'auto-recouvrement opaque est invisible |
| 2 | Cercles « à facettes » au tracé rapide | Points d'entrée espacés reliés en segments droits | Spline (quadratiques par points milieux) avec subdivision **adaptative à l'angle** |
| 3 | Zigzags voulus arrondis en vagues | Arrondi de spline non borné | Arrondi **adaptatif** : virage doux → complet, pointe brutale → serré (16 px) |
| 4 | Entailles blanches dans les traits épais / encoches au zoom | Disques de jointure émis seulement > 14° ; le trou d'onglet est ∝ rayon × zoom | Disque à **CHAQUE** point — seule couverture étanche à toute épaisseur et tout zoom |
| 5 | Petites dents sur les bords au zoom | Disques = 12-gones ; l'erreur polygone/cercle (~3 % du rayon) est multipliée par le zoom | **Toute finesse fixe casse à un certain zoom** → LOD obligatoire (12→96 segments, re-tessellation budgétée) |

## 2. Pixi / GPU (les plus coûteuses en debug)

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 6 | Crash `alphaMode null` + écrans figés | `mesh.destroy(true)` détruisait les **textures de couleur partagées** | Jamais `destroy(true)` sur un objet portant une ressource partagée |
| 7 | Crash `updateElement null` récurrent | Pool de meshes recyclés + mutation des buffers d'un mesh en scène → état de batch Pixi corrompu | **Pas de pool de meshes** ; ne jamais muter les buffers d'un mesh monté (sauf le mesh live, jamais démonté) : on **remplace** le mesh ; Pixi ≥ 8.19 |
| 8 | Chunks : rien ne s'affiche, **zéro erreur console** | Bloc UBO `globalUniforms` au layout incompatible → liaison silencieuse à zéro ; et `#version 300 es` requis dans le fragment | Pour un shader custom : **lire le source de Pixi** (contrat réel : uniformes simples synchronisés par nom, `uTransformMatrix` du mesh au groupe 101) au lieu de deviner l'API |
| 38 | Modes de fusion « fonctionnels » qui ne font RIEN (trouvé par Reda, vague 3) | Le `blendMode` de la **racine** d'une passe `renderer.render({container})` est ignoré : `groupBlendMode` n'est calculé que via la chaîne parent (`updateRenderGroupTransforms`) — et l'état UI disait « multiply » pendant que le GPU restait en normal | Jamais de propriété de rendu sur la racine d'une passe : **envelopper dans un conteneur parent**. Et valider tout mode de fusion par **mesure de pixels** (extract), jamais par l'état |
| 39 | Décalage pointe/trait après redimensionnement de fenêtre (trouvé par Reda, vague 3) | Texture Pixi `dynamic: false` (défaut) : la texture met bien à jour sa frame/UVs au resize de sa source, mais **les Sprites ne l'écoutent pas** — leurs quads gardent l'ancienne taille ; avec DEUX sprites empilés (blit + accumulateur), agrandissement composé de tout le dessin, MAIS enregistrement des traits correct → l'encre à côté de la pointe | Toute texture de render target **redimensionnable** doit être `dynamic: true`. Et valider l'alignement pointe→pixel par mesure APRÈS un resize de fenêtre, dans chaque mode de composition (l'écart n'existait qu'en composite) |
| 9 | Chunks invisibles (position 0,0) | Layout seulement sur `camera.dirty`, alors que les chunks se remplissent en différé | Ce qui se remplit en différé se **layoute chaque frame** |
| 10 | Build cassé (dev OK) | Top-level await sans cible moderne | `vite.config.ts` : target es2022 partout |
| 11 | Crash au boot (TDZ) | `tools.install()` appelé avant la déclaration de `eraserGfx` | Attention à l'ordre d'initialisation des modules à effets |

## 3. Rendu multi-modes (meshes / tuiles / chunks)

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 12 | Traits anciens PAR-DESSUS les récents (2×) | Ordre d'ajout à la scène ≠ ordre de création (montage à la demande, retess qui re-addChild) | **L'ordre de création fait foi, toujours** : zIndex = id ; tout chemin de rendu doit le préserver |
| 13 | Écran blanc au dézoom extrême | Détection « dense » filtrée par taille apparente ; tuiles jetant les traits sub-pixel ; aucun fallback pendant la cuisson | Densité mesurée **sans** filtre ; sub-pixel → 1 quad ; pendant une cuisson, garder l'existant affiché (jamais de trou) |
| 14 | Le violet qui change de teinte | Tuiles cuisant les traits translucides en opaque → saut de teinte à chaque bascule meshes↔tuiles | Tout mode de rendu doit produire la **même couleur perçue** (opacité pré-mélangée vers le papier dans les tuiles) |
| 15 | Escalier sur les bords translucides | Passe intermédiaire d'AlphaFilter sans antialiasing | `antialias:'on' + resolution:'inherit'` sur tout filtre |
| 16 | CORRIGÉ (tranche B) — vieux traits par-dessus la flèche en mode chunks | Ordre intra-chunk = ordre d'**insertion**, or le remplissage différé insère de vieux traits après les nouveaux | Recuisson du chunk **triée par id** quand un append arrive « en retard » |
| 17 | CORRIGÉ (tranche B) — facettes au zoom en mode chunks | LOD par chunk pas encore implémenté | Pas de bascule de moteur par défaut avant parité LOD |
| 28 | CORRIGÉ (tranche D) — couverture de tuiles qui « n'arrive jamais » au dézoom profond | Un zoom rapide traverse plusieurs niveaux ; chaque niveau laissait un job de cuisson (~50 k traits) qui devait FINIR avant le suivant → le niveau courant affamé | Tout travail différé lié à un niveau/à une vue doit être **abandonné dès qu'il est périmé** (job.level ≠ L → drop) |
| 29 | CORRIGÉ (tranche D) — vue globale délavée (rupture de densité entre niveaux) | Sous-échantillonnage 1/N des tuiles denses sans compensation : la masse d'encre perçue chute avec N | Tout sous-échantillonnage visuel doit **conserver la masse perçue** (1 trait sur N → largeur ×√N) |
| 30 | CORRIGÉ (tranche D) — écran blanc latent sur très grande fenêtre | Garde de grille (≤ 64 tuiles) dépassée → aucune tuile affichée MAIS couverture déclarée complète → chunks cachés aussi | Un chemin de rendu qui renonce doit le **signaler** (couverture incomplète), jamais prétendre avoir couvert |
| 31 | CORRIGÉ (tranche D) — LES « traits fantômes » historiques au zoom (mini-traits impossibles qui surgissent puis disparaissent) | Tuiles cuites AU NIVEAU COURANT à l'échelle de travail pendant un remplissage : requête bbox + sous-échantillonnage 1/N → la tuile perd le trait couvrant et montre des fragments de voisins, en opaque, le temps que les chunks montent | Un chemin de rendu approximatif ne doit JAMAIS s'afficher à une échelle où son approximation ment — tuiles réservées au champ lointain (`farMode`) ; à l'échelle de travail : papier + émergence fondue des chunks (`aBirth`/`uNow`) |
| 32 | Diagnostic — les flashs < 1 s sont invisibles sur captures espacées | Échantillonnage 1-2 s (outil de capture lent) pendant que l'artefact dure < 1 s ; et l'œil de Reda les voit en direct | Traquer un transitoire = **planche-contact** : frames pilotées (`ticker.update`) + `renderer.extract` toutes les ~5 frames, composée en grille et lue d'un coup |
| 33 | CORRIGÉ (tranche D) — LOD figé à jamais en zoom profond (chapeaux à facettes, encoches) | La recuisson fine déborde la capacité du chunk → le trait débordant repasse par `add()` → qui ANNULAIT la recuisson de la même cellule → reprise → re-débordement → boucle d'annulation silencieuse | Un travail de fond ne doit jamais être annulé par un effet de bord de son propre déroulement : **router** les conflits (add ignore l'entrée en recuisson) au lieu d'annuler |
| 34 | CORRIGÉ (tranche D) — mini-traits fantômes d'UNE frame au remplissage (récidive de la leçon n°9) | Un chunk CRÉÉ après le layout de la frame (file de montage, débordement de recuisson) était rendu une frame au transform par défaut : tous ses traits à l'échelle 1 en haut-gauche | La leçon n°9 s'applique aussi à la CRÉATION : tout objet ajouté à la scène après le layout doit être positionné À LA CRÉATION (derniers paramètres caméra mémorisés), jamais « au prochain layout » |
| 35 | CORRIGÉ (tranche D) — les recouvrements « disparaissent » pendant un remplissage à froid | (a) Fondu par alpha + depth buffer : un trait semi-transparent ÉCRIT sa profondeur à pleine empreinte → il élimine les traits plus anciens sous lui dès sa 1re frame ; (b) ordre de montage arbitraire : un trait de fond apparaissait seul puis se faisait recouvrir | (a) Fondu d'apparition par **TRAMAGE** (Bayer + discard : ni couleur ni profondeur écrites tant qu'écarté) — jamais de fondu alpha sous depth test ; (b) monter **le dessus de la pile d'abord** (ids décroissants) : l'ancien arrive toujours SOUS le récent |
| 40 | CORRIGÉ (vague 3) — **toute la superposition bascule** quand on ajoute UN trait (trouvé par Reda, 43 surligneurs) | Le depth buffer ne protège que l'OPAQUE : les translucides blendent dans l'ordre de DESSIN. Or le débordement de recuisson migrait des traits vers un autre chunk de la cellule (routage leçon 33) → plages d'ids ENTRELACÉES entre chunks → ordre de dessin ≠ ordre de création → le nouveau trait déclenchait une recuisson qui réordonnait tout d'un coup | L'ordre de dessin doit CONVERGER vers l'ordre de création : recuisson à l'échelle de la **CELLULE entière** (chunks refondus triés par id, redécoupés en plages **CONTIGUËS**, zIndex = max id), routage des nouveaux traits vers le **chunk de tête** uniquement, cellules désordonnées re-cuites en priorité douce. Contrôle de contiguïté par bornes en cache (O(chunks), jamais O(traits)) |
| 42 | CORRIGÉ (vague 3) — croisements translucides « plats » ALÉATOIRES par paire de traits (3e retour de Reda — le vrai coupable final) | Pas de profondeur par trait 1e-7, mais la transformation de viewport GL divise z par 2 ((z+1)/2) → pas EFFECTIF 5e-8, SOUS le quantum du depth buffer D24 (5,96e-8) : deux ids voisins tombaient souvent dans le même casier → le récent rejeté au croisement au lieu de blender, au hasard selon la paire — non reproductible d'une session à l'autre | Tout pas de profondeur se dimensionne en **quanta du depth buffer APRÈS viewport transform** (D24 : ~6e-8, et z est divisé par 2) — viser ≥ 4 quanta effectifs. Pas porté à 8e-7 (~6,7 quanta). Et tester les croisements translucides sur des paires d'ids CONSÉCUTIFS en série (24 croix) : une collision de quantification ne se voit que statistiquement |
| 41 | CORRIGÉ (vague 3) — croisements translucides « plats » entre zones (protocole trait-par-trait de Reda) | La leçon 40 ordonne DANS une cellule, mais les traits partent de cellules voisines différentes : l'ordre de dessin ENTRE cellules (zIndex = id max, bumpé à chaque append) ne suit pas l'ordre de création → un translucide ancien dessiné après un récent est rejeté par le depth au lieu de blender — croisement sans assombrissement, qui rebascule à chaque ajout | Les cellules spatiales ne conviennent qu'à l'OPAQUE. **Translucide = FLUX ordonné par id** (cellule « T » : plages contiguës, découpe par niveau/distance pour la précision f32, culling par bbox), dessiné sur une **bande de zIndex au-dessus de tout l'opaque** — le depth tranche opaque↔translucide dans les deux sens, l'ordre du flux tranche translucide↔translucide. Vérité de référence : le protocole undo→blanc→redo doit être **identique au pixel à chaque étape** (attention : attendre le fondu de 150 ms en temps RÉEL avant de mesurer) |

## 4. Sensation & outils (le juge = la main de Reda)

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 18 | « La pression ne marche pas » (2×) | Design trop rigide (fidélité EP : pression désactivée) puis plage trop subtile (0,35) | Tout réglage de brosse doit être **réglable par l'utilisateur** ; une réponse imperceptible = inexistante pour la main |
| 19 | La gomme « efface tout » | Chaque micro-tremblement du clic re-déclenchait un effacement ; tous les traits touchés partaient | Un clic = **un** trait (le dessus) ; seuil de vrai déplacement pour continuer |
| 20 | UI cryptique (curseur mystère) | Contrôles sans nom ni libellé | Chaque contrôle : libellé + infobulle + nom de l'outil affiché |
| 43 | « Les calques se vident quand je zoome » (trouvé par Reda, vague 3B) | Les vignettes du panneau étaient des instantanés du POINT DE VUE (cadre = écran courant) : zoom profond ailleurs → contenu du calque hors vue → vignette capturée BLANCHE — l'utilisateur croit son calque effacé alors que la géométrie est intacte | Une vignette de calque montre le **CONTENU** (boîte englobante de l'encre, O(chunks) via les bbox d'entrées), jamais la vue caméra ; contenu hors vue = on **garde la dernière bonne vignette** (rafraîchie au retour en vue) ; tout indicateur d'état doit refléter le document, pas la caméra |

## 4bis. Persistance

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 36 | **UN TRAIT DU CANVAS DE REDA PERDU** (écrasé, 2026-07-18) | Au chargement, les traits sont renumérotés 0..N-1 mais la base garde les anciens ids ÉPARS (trous des purges passées) ; le trait suivant prend l'id N = une clef déjà occupée → `put()` écrase silencieusement un ancien enregistrement. Bug LATENT depuis l'étape 5, révélé par un trait de test | Les clefs de la base doivent TOUJOURS égaler les ids de session : **compaction au chargement** dès qu'une renumérotation est détectée (réécriture sous les nouveaux ids + suppression des clefs ≥ N, une transaction). Plus généralement : jamais deux espaces d'ids (mémoire/disque) sans ré-alignement explicite |
| 37 | Nettoyage de test raté sur le canvas persistant (undo après rechargement = sans effet) | L'historique ne survit PAS à la session : un plan « je testerai puis j'annulerai » est invalide si un rechargement intervient entre les deux | Sur le canvas persistant : nettoyer AVANT tout rechargement, ou passer par les outils réels (suppression de calque…) après ; et snapshoter la base LevelDB (copie du dossier IndexedDB) AVANT tout test d'écriture — c'est la seule assurance de récupération |

## 5. Méthode & tests (méta-leçons)

| # | Erreur | Cause racine | Règle |
|---|---|---|---|
| 21 | Heures perdues sur des « bugs » fantômes | Onglet Chrome caché → **rAF suspendu** (zoom figé, écrans noirs) | Tests navigateur : piloter `ticker.update()` manuellement, ne jamais dépendre du rAF |
| 22 | Ancrage zoom « cassé » dans les tests | Chrome **arrondit clientX/Y à l'entier** sur les événements synthétiques | Les invariants se testent en calcul direct, pas via événements synthétiques fractionnaires |
| 23 | QuickShape « en échec » au test | Mon geste de test partait du CENTRE du cercle (irréaliste) | Tester avec des **gestes réalistes** ; si la détection échoue, vérifier d'abord les données de test |
| 24 | Tests sur le canvas persistant de Reda | La persistance rend chaque trait de test permanent | Toujours **annuler (undo) ses traits de test** après un passage sur le canvas réel |
| 25 | Optimisations prématurées → bugs (pool, disques conditionnels) | Optimiser avant de mesurer | **Simple et correct d'abord** ; optimiser sur mesure, avec bancs (`?seed=`) |
| 26 | Recommandation de séquencement inversée (calques vs moteur) | Intuition non vérifiée contre les dépendances réelles | Les ordres de chantier se décident par **analyse des dépendances**, et on assume de réviser |
| 27 | Régression annoncée « corrigée » réapparue sous un autre moteur | Un correctif dans un chemin de rendu ne couvre pas les autres | Toute règle (ordre, couleur, LOD) doit être testée **dans chaque mode de rendu** |
| 44 | Fausses mesures en série sur le « bug » de zoom (3 protocoles avant le bon, vague 3B) | (a) Frames pilotées SANS `ticker.stop()` : le rAF réel tourne en parallèle et le lissage caméra se rattrape entre deux scripts — mesures incohérentes ; (b) sonde au milieu GÉOMÉTRIQUE d'un trait sous Alpha Lock : il ne dépose d'encre QUE sur l'encre sous-jacente — « papier » y est CORRECT ; (c) sonde à position écran fixe pendant un zoom : le contenu défile dessous | Avant de mesurer un transitoire : **`ticker.stop()` + horloge factice espacée** (complément leçon 21) ; sonder des points MONDE dont l'encre attendue est prouvée au repos d'abord ; un zoom profond sur du papier qui « vide l'écran » peut être la géométrie VRAIE — vérifier l'état interne (chunks/détail/culling) avant de déclarer un bug |

## Réflexes avant chaque chantier

1. Relire ce document + `CLAUDE.md` (anti-patterns du chemin chaud).
2. Nouveau chemin de rendu = re-vérifier : ordre de création, couleur/opacité
   identique, LOD, culling, comportement au dézoom extrême.
3. Nouveau code Pixi bas niveau = lire le source de Pixi d'abord.
4. Valider au banc (`?seed=100000` / `500000`) ET à la main de Reda —
   les deux, jamais l'un sans l'autre.
