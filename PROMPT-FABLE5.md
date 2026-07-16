# PROMPT À COLLER DANS UNE NOUVELLE SESSION FABLE 5 (ouverte dans ce dossier)

---

Je veux un clone web d'Endless Paper (endlesspaper.app) : un canvas infini pour
dessiner à main levée, avec un zoom quasi illimité. Lis d'abord les trois
documents de ce dossier : `analyse-endlesspaper-app.md` (inventaire complet
des fonctionnalités et du manuel EP), `analyse-zoom-endlesspaper.md` (mécanique
de zoom exacte de leur viewer web, chiffrée) et
`ENDLESS_PAPER_RECHERCHE_COMPLETE_POUR_CLAUDE.md` (ma recherche).

## RÈGLE N°1 — LA SENSATION D'ABORD, TOUT LE RESTE APRÈS

Le critère de succès unique de ce projet : **dessiner doit être un plaisir
immédiat**, comme dans Endless Paper. Un trait apparaît SOUS la pointe en
moins de 10 ms, le zoom glisse, rien ne bloque jamais. Chaque étape se
termine par MOI qui teste dans mon navigateur (lance un serveur local) et qui
dis « c'est bon » — tu ne passes JAMAIS à l'étape suivante sans mon feu vert
ressenti. Pas de gate CI comme juge de paix : le juge, c'est ma main.

## ARCHITECTURE IMPOSÉE (leçons d'une v1 qui a échoué sur la sensation)

- **Un seul canvas WebGL plein écran** (PixiJS v8 ou WebGL brut), boucle
  requestAnimationFrame, cible 60 fps garantis / 120 opportunistes.
- **Zéro React/DOM dans le chemin de rendu et d'entrée.** React uniquement
  pour la barre d'outils. Pointer events natifs directement sur le canvas.
- **Données plates et mutables** pendant le dessin (typed arrays / objets
  simples). Le trait en cours est rendu à CHAQUE frame depuis le buffer brut.
- **Aucun travail lourd par trait** : pas de hachage, pas de clonage du
  document, pas de reconstruction de scène. Terminer un trait = tesseller son
  outline (perfect-freehand) et l'AJOUTER à la scène. Point.
- **Culling spatial dès le début** (grille/quadtree) : on ne rend que le
  visible. C'est ça, le vrai secret des « millions de traits » d'EP.

## ORDRE DE CONSTRUCTION (une étape = je teste = feu vert = suivante)

1. **Encre vivante** : page plein écran, je dessine à la souris/trackpad/
   stylet, trait perfect-freehand net avec pression, latence imperceptible,
   je peux enchaîner 50 traits rapides sans aucun accroc. RIEN D'AUTRE.
2. **Caméra infinie** : pan (drag 2 doigts/molette), zoom pincé/molette vers
   le curseur avec le calibrage EXACT du doc zoom (facteur 1−0,0025·Δ, natif
   non-passif, lissé) ; origine flottante + zoom composé pour une profondeur
   ~10^12 sans tremblement ; **Thickness Lock** (verrou d'épaisseur écran)
   comme EP. Je dois pouvoir dessiner une montagne, zoomer 1000×, dessiner
   une porte dedans.
3. **Tenue en charge** : 100 000 traits semés → pan/zoom/dessin restent
   fluides (culling + tuiles/LOD, baking raster des zones lointaines si
   besoin). Mesure affichable (fps + traits visibles).
4. **Outils** : gomme (au 1er passage), lasso sélection/déplacement/
   suppression, les 4 brosses façon EP (Pen, Paint Brush à pression,
   Technical Pen, Highlighter), taille/couleur, undo-redo illimité.
5. **Persistance locale SIMPLE** : IndexedDB, sauvegarde auto débouncée hors
   du chemin chaud, rechargement fidèle. Format JSON simple versionné —
   pas de sur-ingénierie.
6. **Le reste du manuel EP** (dans cet ordre de valeur) : bookmarks +
   dossiers, export PNG, export PDF vectoriel, calques, thèmes.

## CONTRAINTES

- Machine : MacBook Air 8 Go — sobre en mémoire, teste sur cette machine.
- Stack : Vite + TypeScript strict (PAS Next.js pour le proto), PixiJS v8 ou
  WebGL brut, perfect-freehand (MIT). AUCUNE dépendance à tldraw ni à un SDK
  canvas propriétaire. Tout MIT/gratuit.
- Nom neutre (jamais « Endless Paper » dans le code/UI) ; comportements
  réimplémentés, jamais de code/assets copiés.
- J'ai une tablette Wacom : la pression et la robustesse des événements
  stylet réels se testent avec moi (prévois un mode debug d'entrée).
- Travaille en tranches courtes committées, mais rappelle-toi : la seule
  vraie validation, c'est mon test à chaque étape.

## ANTI-PATTERNS INTERDITS (c'est ce qui a tué la v1)

- Canonicalisation/hash cryptographique du document dans la boucle de dessin.
- Reconstruction complète de la scène après chaque trait.
- React/framework UI dans le chemin pointeur→pixel.
- Des semaines d'infrastructure de contrat avant le premier trait agréable.
- Des tests automatiques verts pendant que l'expérience réelle est cassée.

Commence par l'étape 1, maintenant, et donne-moi une URL à tester dès que le
premier trait est dessinable.
