# Feuille de route de FINALISATION — vivante (Reda, 30/09)

> Mandat : `mandat-autonome.md`. Reda : « prends le lead, sois autonome, finalise-moi cette application — pas
> aujourd'hui, mais avance au maximum ». Cette page est la liste EXHAUSTIVE de ce qui reste ; Claude la tient à
> jour (case cochée = committé avec garde RAS + banc rouge→vert + poussé ; commit cité). Ordre : d'abord ce que
> Reda RESSENT comme cassé, puis la parité Procreate par valeur pour un artiste. Chaque chantier commence par un
> AUDIT de l'existant (le comparatif `docs/comparatif-procreate.md` date de juillet : beaucoup a été livré depuis),
> puis une spec courte, puis des tranches.

## P-1 — Comparatif Procreate REFAIT (en cours, 30/09)

- [ ] Audit en 5 zones (`docs/comparatif-procreate-2026-09/1…5`), assemblé dans `docs/comparatif-procreate.md`
      (l'ancien, de juillet, archivé) ; ses manques P0/P1 sont reversés dans les sections ci-dessous

## P0 — Les bugs ressentis (séance 2, en cours)

- [ ] A28 — un tap ne laisse rien (2e jet : échantillon de plateau ; en garde)
- [ ] A30 — perte du contexte WebGL : CAUSE = une texture par couleur (limite IOSurface 16 384) ; cure en cours
- [ ] A31 — charge : cuisson d'une tuile en UNE passe (couleur par sommet, ordre d'empilement juste), géométries
      détruites (188 000 tampons GPU jamais libérés mesurés), budget par image ; A32 — gomme en vue lointaine qui
      perce TOUS les calques du dessous (piste : la bande est cuite couleur du fond) ; erreur après restauration
      (« useProgram: program not valid » + `TypeError 'location'`)
- [ ] A36 + P1 + P4 bis — le vol entre repères à la Google Earth, précuisson de la destination, image basse
      résolution au retour (jamais de trous)
- [ ] A34 — le flou (et Bloom, flou de mouvement) réglé en zoom profond
- [ ] A35 — export `.encre` d'un gros document rejoué hors pilotage
- [ ] P2 — le rejeu vidéo où l'on voit le trait se tracer
- [ ] **A37 (Reda, 30/09)** — « la pointe fait des formes SACCADÉES en fin de tracé avec la pression, ce n'est pas
      harmonieux » : lissage de la pression (surtout au lever), effilage de fin, rééchantillonnage quand le rayon
      varie vite ; banc sur des gestes de stylet réels (pressions qui chutent en fin de trait)
- [ ] **A38 (Reda, 30/09)** — « pas de saccade sur les arrondis » : courbes et stabilisation (`smoothCenterline`,
      CORNER_CLAMP, StreamLine) ; banc de courbure sur cercles/spirales/lettres à vitesse de main
- [ ] Lot UX de la séance 1 : A21, A23-A27, A29, A33, U10-U14 (`constats.md`, `ux.md`)

## P1 — Le trait : sensation et stabilisation à la Procreate

- [ ] Stabilisation complète : StreamLine (existe) + Stabilization + Motion Filtering (+ Expression), réglables
      par brosse, sans latence perçue
- [ ] Pression harmonieuse : courbe de pression GLOBALE (6 poignées, préférence) + lissage de pression ; taper
      réglable (taille, opacité, pointe, touch taper) comme le Brush Studio de Procreate
- [ ] Tilt et vitesse → taille / opacité (quand le stylet les donne)

## P2 — Un moteur de brosses « à tampons » façon Procreate (chantier majeur)

> Aujourd'hui les traits sont des RUBANS vectoriels (tessellés) : parfait pour le zoom infini, mais pas de bord
> doux, pas de grain à toute opacité, pas d'opacité qui varie dans le trait, pas de doigt. Procreate = tampons
> (forme + grain) posés le long du trait. Décision d'architecture à instruire (spec + arbitrage) : tampons rendus
> en quads instanciés dans l'espace du trait, formes procédurales (SDF) pour rester nettes en zoom profond,
> textures pour le grain ; cohabitation avec les rubans existants (aucun document cassé).

- [ ] Spec + arbitrage d'architecture (compat. zoom profond, chunks, tuiles, gomme, export PDF/SVG)
- [ ] Bord estompé (Soft Brush, aérographe) — M1
- [ ] Pression → OPACITÉ / flow DANS un trait — M6 ; grain à toute opacité — M3
- [ ] Doigt / estompe (Smudge) — M4
- [ ] Brush Studio complet : Stroke Path (spacing, jitter, fall-off), Shape (source, rotation, scatter, count,
      roundness), Grain, Dynamics, Color Dynamics, Rendering (flow, wet edges, glaze), Properties ; Drawing Pad
      vivant ; saisie numérique
- [ ] Bibliothèque : sets, créer / dupliquer / renommer / supprimer, récents, épinglés, vignettes rendues
- [ ] IMPORT / EXPORT de brosses : format maison + lecture des `.brush` / `.brushset` de Procreate (forme, grain,
      réglages principaux) ; créer une brosse à partir d'une image
- [ ] Une vingtaine de brosses d'usine de qualité (croquis, encrage, peinture, aérographe, texture, artistique)

## P3 — Couleur, remplissage, dégradés

- [ ] Pot de peinture / ColorDrop : glisser la pastille dans une zone fermée, seuil réglable, « continuer à
      remplir », fonctionne en zoom profond et sur plusieurs calques (référence : calque courant ou tous) — M2
- [ ] Outil DÉGRADÉ : linéaire / radial dans un calque ou une sélection, poignées éditables, couleurs du nuancier
- [ ] Carte de dégradé (Gradient Map) : vérifier l'existant (Ajustements) et l'amener au niveau Procreate
- [ ] Couleurs principale / secondaire, harmonies, historique, import de palettes (`.swatches`, image) — audit
- [ ] SwatchDrop

## P4 — Images : importer pour calquer

- [ ] Insérer une photo comme CALQUE (transformable, opacité, verrouillable, mode de fusion)
- [ ] Fenêtre de référence flottante (image ou canvas) ; calquer une photo en zoom profond
- [ ] Glisser-déposer d'images depuis le Finder

## P5 — Calques, sélections, transformations (éprouvés en artiste, à ×1 ET en zoom profond)

- [ ] Transformations : uniforme, libre, distorsion, déformation (warp), miroir, rotation, aimants, interpolation —
      en zoom profond ; Liquify (à arbitrer)
- [ ] Sélections : automatique, à main levée, rectangle, ellipse ; plume, inverser, enregistrer ; en zoom profond
- [ ] Calques : tous les modes, masques de calque (à auditer), écrêtage, Alpha Lock, groupes, fusion, référence
- [ ] Repères : poser, renommer (A33), voyager (P1), organiser en dossiers

## P6 — UI/UX : se rapprocher de Procreate au maximum

- [ ] Audit complet UI/UX vs `docs/procreate-handbook/` (captures des deux côtés) → registre `ux.md`
- [ ] Barre latérale taille / opacité / pipette / annuler, menus Actions / Réglages / Calques / Couleurs au
      standard Procreate, gestes (2 doigts = annuler, 3 = rétablir, pincer…), retours visuels et toasts
- [ ] Onboarding léger, préférences, raccourcis clavier, accessibilité
- [ ] Texte PLEIN (M5) et éditeur de texte au niveau Procreate

## P7 — Vers les testeurs (plan V1, avec Reda)

- [ ] Étape 2 du plan : fluidité avec beaucoup de calques (composite en cache)
- [ ] Étape 3 : gel V1 (option Expérimental, sondes fermées hors dev, budget de taille)
- [ ] Étape 4 : gate réduit, merge `main` et mise en ligne protégée — **UNIQUEMENT avec le feu vert de Reda**

## Méthode (rappel)

Chaque chantier : audit → spec courte → tranches → implémenteur + garde bloquante + banc rouge→vert → commit
poussé → éprouvé EN ARTISTE dans l'atelier (vitesse de main, références web libres de droits, zoom profond) →
journal. Un bug trouvé en peignant passe devant le reste s'il bloque la peinture.
