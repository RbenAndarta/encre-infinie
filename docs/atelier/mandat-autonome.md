# Mandat autonome de l'atelier — Reda, 30/09 (00:15)

> Reformulation de la demande de Reda (« continue sans t'arrêter, sans moi »). Elle fait foi jusqu'à nouvel
> ordre de sa part. Les règles de sûreté du projet restent au-dessus d'elle.

## La thèse du produit (Reda, 30/09, 01:00)

> **« La puissance de Procreate avec du vectoriel en zoom infini. »** Regarder TOUTES les fonctionnalités que
> Procreate propose, TOUS les réglages, TOUTE la façon dont c'est présenté — et les rendre ici, en vectoriel, à
> n'importe quel zoom. Précisions de Reda : la bibliothèque de brosses est à développer ; le rendu des brosses doit
> avoir le BORD DOUX et l'OPACITÉ À LA PRESSION selon la brosse utilisée ; le POT DE PEINTURE se fait comme dans
> Procreate — appuyer sur la pastille de couleur, rester appuyé (doigt ou stylet posé), glisser jusque dans la zone
> fermée, relâcher : la zone se remplit.

## Le but

**Finaliser Encre Infinie** (Reda, 30/09 : « prends le lead, sois autonome, finalise-moi cette application — pas
aujourd'hui, mais avance au maximum ») : aucun bug ressenti, un système de brosses et une UI/UX aussi proches que
possible de Procreate, tout ce qui manque à un artiste (pot de peinture, dégradés, brosses à importer et à créer,
pression et stabilisation harmonieuses…), et des œuvres peintes dans l'app **réalistes et artistiques** — la
preuve par l'usage.

**La liste exhaustive et vivante de ce qui reste : `docs/atelier/feuille-de-route-finalisation.md`** (P0 bugs
ressentis → P7 testeurs). Le comparatif Procreate est REFAIT (audit de septembre, 5 zones,
`docs/comparatif-procreate-2026-09/`) et nourrit cette feuille de route.

## Ce que Claude fait, sans attendre Reda

1. **Dérouler le plan de la séance 2** dans l'ordre validé (`docs/plan-v1-testeurs.md` § Atelier) : A28 (tap),
   build de l'atelier, charge + cause de A30 (cure : une couleur ≠ une texture), A31/A32, A36 + P1 vol entre
   repères à la Google Earth + précuisson + P4 bis image basse résolution, A34 (flou en zoom profond), A35
   (export rejoué hors pilotage), P2 (rejeu où le trait se trace).
2. **Peindre en artiste, pas en robot** : partir de RÉFÉRENCES trouvées sur le web (photos et peintures libres
   de droits — Wikimedia Commons, Unsplash… — gardées hors dépôt dans `.atelier/`, jamais publiées) ; gestes à
   **vitesse de main** (cadence et accélérations humaines, pressions qui pulsent, inclinaison, hésitations),
   calques par intention, glacis pour la lumière, aplats opaques, détails fins en zoom profond. Viser le
   réalisme et une vraie qualité d'image, pas des aplats mécaniques.
3. **Éprouver TOUS les outils, à la racine ET en zoom profond** (×10² à ×10⁹ et au-delà) : brosses, gommes
   (pixel et trait), lasso et sélections, transformations (uniforme, libre, distorsion, rotation, miroir),
   calques (modes de fusion, opacité, Alpha Lock, masque d'écrêtage, groupes, fusion), ajustements, symétrie,
   QuickShape, texte, pipette, repères (poser, renommer, voyager), zoom/dézoom et le **vol entre repères**.
4. **Chaque bug trouvé** : bloquant → corrigé aussitôt (implémenteur + garde bloquante + banc rouge→vert +
   commit poussé) ; les autres → registre `constats.md` puis corrigés par lots. Rien n'est « vu » sans preuve
   (pixel, sonde, journal).
5. **UI/UX vers Procreate** : traiter le registre `docs/atelier/ux.md` (incohérences, principes) en se calant
   sur `docs/procreate-handbook/` ; mêmes gestes, mêmes présentations, mêmes retours.
6. **Le trait et les brosses à la Procreate** (Reda, 30/09) : fin de trait sans saccade à la pression (A37),
   arrondis sans saccade (A38), stabilisation et pression harmonieuses, puis un moteur de brosses façon Procreate
   — créer, dupliquer, IMPORTER des brosses, bord doux, grain, opacité à la pression, doigt ; pot de peinture
   (ColorDrop), outil dégradé ; tout ce qu'un artiste Procreate chercherait.
7. **Importer une image pour la calquer** (idée de Reda) : partir de la « Référence » existante (Actions →
   Référence) et l'amener au niveau Procreate (photo insérée comme calque transformable, opacité, verrou,
   fenêtre de référence) — à cadrer puis livrer comme les autres tranches.
8. **Tenir Reda informé sans le solliciter** : journal horodaté (`journal-seance-2.md`), timelapse et vidéo
   continue, captures clés ; il regarde la fenêtre s'il le veut (ne pas cliquer dedans).

## Ce qui ne change pas (garde-fous)

- Garde bloquante + banc + un commit par tranche ; chaque commit poussé sur GitHub (hook post-commit).
- JAMAIS de merge sur `main`, JAMAIS de mise en ligne sans le feu vert de Reda.
- Peindre sur le build de l'atelier (port 4180), jamais sur le serveur de dev 5173.
- Le ressenti final reste celui de Reda : 10 minutes à la fin, avec une liste courte de ce qui a changé.
