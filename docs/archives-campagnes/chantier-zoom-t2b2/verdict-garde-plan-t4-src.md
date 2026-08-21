# Verdict garde-plan-t4-src (2026-08-21 soir) — patch plan-t4 NON committé

CHEMIN CHAUD : RAS (2b jamais depuis un handler pointer ni sur le trait vif ;
coût ordinaire = une lecture de booléen par trait ; seuil homogène invariant à
la bascule, pas de battement possible ; tsc reconfirmé exit 0 par la garde).

## À CORRIGER AVANT COMMIT (3)
1. main.ts:5018-5036 — la prose de RATIO_MAX décrit encore MAX_ZOOM=1e15
   (retirée par la tranche) ; idem docs/dossier-de-gate-global.md:772-775 et
   :854-855 (§5.2, document de gate de Reda). Leçon n°116.
2. main.ts:5130 (majPlafondZoom) — LE GARDE DE DOMAINE EST SUR LE FACTEUR, PAS
   LE PRODUIT : RATIO_MAX × maxDrawZoomDoc déborde dès maxDrawZoomDoc > 1,8e297
   (étage ~30, rendu légal par la tranche) → plafondZoom = Infinity → borneLocale
   rend son argument → LA BUTÉE DU CONSTAT N°22 DÉSARMÉE EN SILENCE sur onze
   décades. Correction : tester le produit final. UNE ligne.
3. camera.ts:749 + main.ts:17419 — le toast du refus de domaine formate
   buteeEffective (plafond du DOCUMENT) au lieu du mur du f64 — récidive
   littérale du défaut du 19/08 (le ×10^17 affiché à une butée 10^15), dont
   l'avertissement est écrit deux lignes au-dessus dans le getter. Utiliser
   descentesRefusees / un message propre au mur de domaine.

## MINEURS (4)
4. areteMarge non écrite quand la réponse est « vide » (sonde de B21 — publie
   la marge d'une pose antérieure ; motif leçon n°51). Une ligne.
5. ancreGrilleNoeud() alloue un objet PAR FRAME de caméra sale, y compris à la
   racine où son propre commentaire prouve l'inutilité — garde node === 0
   gratuite.
6. L'étendue d'une arête est figée au dernier ré-ancrage (la branche loupe
   réactualise, la branche arête non) — loupePireEtendue fausse d'autant.
   Sonde seulement.
7. Le mur farMode du rapport §8.6 est décrit trop doux : les arêtes déjà
   posées gardent une ancre de l'ANCIEN nœud à la bascule sous farMode —
   facteur 2^32 par frame. À écrire juste.

## RÉPONSES CLEFS
- Retrait MAX_ZOOM : tous les lecteurs de CODE convertis (typecheck) ; butée
  de RATIO intacte ; le choix ZOOM_HAUT×(1−ε) est CE qui garde le produit dans
  le domaine à l'étage 31 (un ulp sous MAX_VALUE).
- B14 dans le diff : JUSTE (mémo clé sur node auto-invalidé, un seul appelant,
  fitTo passe par racine()). ⚠️ même motif hors périmètre : rejeu.ts:389-391
  fait cam.x = cam.tx SANS fitTo en amont — pour le prochain qui touche au
  rejeu profond.
- Correctif d'export (4→2 bascules) : mécanisme confirmé (une marche par
  frame), pas un maquillage.
- B20 : cause écrite = la vraie (la pose disque n'est reposée que si nd===0,
  la caméra redescend en CRÉANT sa propre chaîne → branches sœurs,
  chaine(6,4)=null). Rouges volontaires soutenus.
- 3 bancs modifiés : AUCUN seuil relâché, tous RESSERRÉS ; l'annonce du 19/08
  dans clamp-zoom est VRAIE (commit 3268eb8).
- B21 RAFFINÉ (change l'arbitrage) : les deux écarts sont ∝ r — quad
  = r×2,88e-8, calotte = r×5,35e-4, rapport 18 600 = 4,3 ordres (pas 3).
  LE REMÈDE (a) TEL QUE CHIFFRÉ NE RÈGLE QUE LE FLANC : au seuil 2^22, l'écart
  de calotte ≈ 2 200 px par unité de rayon — le saut resterait visible en
  plongeant sur un BOUT de trait. Un seuil qui tiendrait aussi les calottes
  serait ~200 pour r=9 px (autre régime). (a) et (b) ne sont pas indépendants :
  (a) seul DÉPLACE le défaut du flanc vers le bout. L'arbitrage de Reda doit
  partir de ce chiffre.
