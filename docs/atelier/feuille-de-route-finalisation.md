# Feuille de route de FINALISATION — vivante (Reda, 30/09)

> Mandat : `mandat-autonome.md`. Reda : « prends le lead, sois autonome, finalise-moi cette application — pas
> aujourd'hui, mais avance au maximum ; code sans fin sauf si tu estimes que l'app est terminée pour une vraie V1 ».
> Cette page est la liste EXHAUSTIVE de ce qui reste ; Claude la tient à jour (case cochée = committé avec garde
> RAS + banc rouge→vert + poussé ; commit cité). Ordre : ce que Reda RESSENT comme cassé, puis la sensation du
> trait, puis la parité Procreate par valeur pour un artiste. Sources : comparatif REFAIT le 30/09
> (`docs/comparatif-procreate.md` + `docs/comparatif-procreate-2026-09/`), étude UI/UX page par page
> (`docs/ui-procreate/`), registres de l'atelier (`constats.md`, `manques.md`, `ux.md`).

## Hors périmètre (décidé en juillet, `docs/comparatif-procreate.md` § 4)

3D et Materials, Animation (V2), Scribble/survol/squeeze, widgets, FacePaint, Live Broadcast, CMYK/ICC, PWA,
compte/paywall, outils à ancres d'Illustrator : NON codés. Wet Mix et grain « Moving » : exclus sauf si
l'arbitrage du moteur de brosses les rouvre. Le doigt (Smudge) est RENTRÉ dans le périmètre (réclamé par le
ressenti, atelier S1, M4). Toute réouverture d'une exclusion = décision de Reda.

## P-1 — Connaître l'écart (30/09)

- [x] Comparatif Procreate refait au code, 5 zones (`docs/comparatif-procreate-2026-09/`), synthèse
      `docs/comparatif-procreate.md`, ancien archivé
- [ ] Étude UI/UX page par page, captures Procreate contre captures Encre (`docs/ui-procreate/1…4`, outil
      `bancs/atelier/visite-ui.mjs`) → section P6

## P0 — Les bugs ressentis (séance 2, en cours)

- [ ] A28 — un tap ne laisse rien (3e jet : échantillon de plateau réservé au trait FINI, ruban vif ≡ HEAD ;
      critère local d'encre fantôme au banc)
- [ ] A30 — perte du contexte WebGL : CAUSE = une texture par couleur (limite IOSurface 16 384) ; cure en cours
      (une couleur ≠ une texture, banc « peinture dense » au vrai GPU)
- [ ] A31 — charge : cuisson d'une tuile en UNE passe (couleur par sommet, ordre d'empilement juste), géométries
      détruites (188 000 tampons GPU jamais libérés mesurés), budget par image ; A32 — gomme en vue lointaine qui
      perce TOUS les calques du dessous ; erreur après restauration (« useProgram: program not valid »)
- [ ] A36 + P1 + P4 bis — vol entre repères à la Google Earth, précuisson de la destination, image basse
      résolution au retour (jamais de trous)
- [ ] A34 — flou / Bloom / flou de mouvement réglés en zoom profond (rayon écran, stocké en monde)
- [ ] A9 — accrochage (magnétisme) d'une sélection en zoom profond : index RACINE au lieu du nœud (`main.ts:14412`)
- [ ] A35 — export `.encre` d'un gros document rejoué hors pilotage
- [ ] Grain : il peint la couleur du PAPIER à alpha plein (`grain.ts:461`) — sur une encre posée, il montre le
      papier au lieu de l'encre du dessous
- [ ] Lot UX de la séance 1 : A21, A23-A27, A29, A33, U10-U14

## P1 — La sensation du trait (Reda : « pas harmonieux », « des saccades »)

- [ ] **A37** — fin de trait saccadée à la pression. Pistes, à MESURER d'abord : `e.pressure || 0.5` change la
      pression nulle du lever en 0,5 (`main.ts:17925, 18611, 18616`) ; pression jamais lissée ; `getStrokePoints`
      sans `last: true` ; coins de quads perpendiculaires qui crantent quand le rayon chute vite. Banc sur des
      gestes de stylet réels (pression qui retombe au lever), au pixel et au ruban vif
- [ ] **A38** — saccades sur les arrondis : début de trait en CORDE droite de `size` px (perfect-freehand saute
      ces points), lissage par échantillon et non par temps, largeur qui ondule. Banc de courbure (cercles,
      spirales, lettres) à vitesse de main
- [ ] Encre sous la pointe dès la 1re image (aujourd'hui ~4 images invisibles au début d'un trait effilé) sans
      jamais d'encre fantôme — refonte de l'échantillonnage (notre propre lissage, sans le saut de perfect-freehand)
- [ ] Lissage de la PRESSION, contour de pointe au survol (toutes brosses), saisie numérique des curseurs,
      « Annuler » du Studio, bornes de taille/opacité réglables, plume biseautée orientée (calligraphie)

## P2 — Le rendu des brosses à la Procreate (chantier majeur, architecture d'abord)

> Le mur : un trait est un RUBAN d'une seule opacité. Trois voies (`comparatif-procreate.md` § 3) : (A) attributs
> par sommet (u, v, alpha), (B) tampons instanciés procéduraux, (C) patchs raster pour le doigt / la peinture
> humide. Spec + arbitrage AVANT tout code ; aucun document existant ne doit changer d'aspect sans accord de Reda.

- [ ] Spec et arbitrage d'architecture (compatibilité zoom profond, chunks, tuiles, gomme, export PDF/SVG,
      mémoire sur le MacBook Air 8 Go)
- [ ] Bord doux / aérographe (M1) ; pression, vitesse, inclinaison → OPACITÉ et flow (M6) ; effilage d'opacité
- [ ] Grain à toute opacité (M3), grain « mobile » ; Shape (source, rotation, scatter, count, roundness)
- [ ] Rendering : flow, glaze, bords humides, mode de fusion par trait ; Dual Brush
- [ ] Doigt / estompe (M4) ; peinture humide (Wet Mix) si l'architecture le permet
- [ ] **Bibliothèque vivante** : familles (sets), créer / dupliquer / renommer / supprimer / réordonner, récents,
      épinglés, recherche, vignettes de trait RENDUES (fin de `BrushKind` liste fermée)
- [ ] **Import / export de brosses** : format maison + lecture des `.brush` / `.brushset` Procreate (forme,
      grain, réglages principaux), créer une brosse depuis une image, glisser-déposer
- [ ] ~20 brosses d'usine de qualité (croquis, encrage, peinture, aérographe, textures, artistique)

## P3 — Remplissage et couleur

- [ ] **Pot de peinture / ColorDrop** (M2) : glisser la pastille dans une zone fermée, seuil réglable,
      « continuer à remplir », calque courant ou référence, en zoom profond (options : flood raster + vectorisation,
      booléens de chemins, hybride — `4-couleurs-…md` § Remplissage) ; SwatchDrop
- [ ] Calque de RÉFÉRENCE (pour remplir sous un encrage d'un autre calque)
- [ ] Liquify, Clone (Ajustements) — à cadrer
- [ ] Couleurs : vérifier primaire/secondaire, historique, import de palettes (`.swatches`, image)

## P4 — Images : importer pour calquer

- [ ] **Calque-image** : insérer une photo comme vrai calque (persisté, composé, cuit en tuiles, exporté),
      transformable, opacité, verrouillable, mode de fusion — « le mur n°5 » nommé par le code, 3-4 tranches
- [ ] Glisser-déposer d'images (et de `.encre`, de polices déjà faits) ; fenêtre de référence flottante
- [ ] Calquer une photo en zoom profond (résolution de l'image vs zoom : politique à définir)

## P5 — Calques, sélections, transformations, texte, guides (éprouvés en artiste, à ×1 ET en profondeur)

- [ ] **Masque de calque** peignable (niveaux de gris) ; toucher le canvas pour choisir son calque (Layer Select) ;
      actions EN LOT (tout sélectionner, fusionner, partager)
- [ ] Warp (maillage) ; Liquify si retenu en P3
- [ ] **Presse-papiers réel** (copier / coller / Copier tout, entre documents et depuis le système) ; miroir du
      canvas entier
- [ ] **Texte PLEIN** (M5), re-édition après « Terminé », vectorisation propre (constats #13/#18)
- [ ] Assistance aux points de fuite (perspective)
- [ ] Repères : dossiers imbriqués, tri, Présentations ; renommer sans voyager (A33)
- [ ] Galerie : dossiers / piles, sélection multiple, aperçu sans ouvrir ; import/export PSD

## P6 — UI/UX au plus près de Procreate (page par page)

- [ ] Refonte de chaque page selon `docs/ui-procreate/` (bibliothèque de brosses et Studio, calques, couleurs,
      Actions et Préférences, Galerie, barres, ajustements, sélection, transformation, guides, texte) — détail
      versé ici quand l'étude sera rendue ; captures AVANT/APRÈS par `bancs/atelier/visite-ui.mjs`
- [ ] Système visuel commun (surfaces, rayons, espacements, typographie, icônes, retours) aligné sur les principes
      Procreate constatés

## P7 — Vers les testeurs (plan V1, avec Reda)

- [ ] Étape 2 du plan : fluidité avec beaucoup de calques (composite en cache)
- [ ] Étape 3 : gel V1 (option Expérimental, sondes fermées hors dev, budget de taille)
- [ ] Étape 4 : gate réduit, merge `main` et mise en ligne protégée — **UNIQUEMENT avec le feu vert de Reda**

## Méthode (rappel)

Chaque chantier : audit → spec courte → tranches → implémenteur + garde bloquante + banc rouge→vert → commit
poussé → éprouvé EN ARTISTE dans l'atelier (cinématique de main, références web libres de droits, zoom profond)
→ journal. Un bug trouvé en peignant passe devant le reste s'il bloque la peinture. Une question de goût ou un
changement d'aspect des documents existants → noté pour les 10 minutes de ressenti de Reda, jamais tranché seul.
