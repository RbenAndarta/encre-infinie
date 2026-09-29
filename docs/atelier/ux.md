# Atelier — cohérence UI / UX (observée en peignant)

> Demandé par Reda (29/09, 22:00) : « analyse l'UI et l'UX pour savoir si c'est cohérent, toute cette
> partie reste à améliorer ». Ce n'est pas un audit de bureau : chaque ligne vient d'un geste réel de la
> séance 1 (numéro de constat entre parenthèses quand il existe). Classement : ce qui tient, ce qui
> contredit une règle ailleurs dans l'app, et les principes qui en ressortent.

## Ce qui est cohérent et agréable (à garder comme modèle)

- **Les toasts qui disent ce qui vient de se passer ET comment le défaire** : « flou gaussien 27 u posé sur
  « Brume » — il vit avec le calque, ⌘Z le retire », « Texte posé en contours — 4 traits (un seul ⌘Z les
  retire) », « Sélection copiée vers un nouveau calque », « « Canvas 2 » ouvert — 0 trait, 1 calque »,
  « Ajouter armé — le prochain geste de sélection compose (Échap désarme) ». C'est la meilleure part de l'UX.
- **Les menus qui disent l'état** : « Alpha Lock ✓ (désactiver) », pastille α sur la rangée, puce ≈ d'un
  calque flouté, pastille « Pilotage · 2 — Couper ».
- **Les familles de barres se ressemblent** : Ajustements (Régler / Peindre / Gomme / Inverser —
  Aperçu / Réinitialiser / Appliquer / Annuler), Transformation (Uniforme / Libre / Distort, Valider ↵ /
  Annuler Échap), Sélection (modes + Ajouter / Retirer / Intersecter). Même vocabulaire, mêmes sorties.
- **Le popover des 26 modes de fusion**, groupés comme Procreate (Assombrir / Éclaircir / Contraste…),
  avec l'opacité du calque en tête : immédiat.
- **La Galerie** : vignettes justes, et l'avertissement de persistance honnête (« ton navigateur n'a pas
  promis de garder tes documents… exporte en .encre »).

## Incohérences (une règle respectée ici, violée là)

| # | Où | Ce qui se passe | La règle qu'elle viole | Piste |
|---|---|---|---|---|
| U1 | Sélecteur de couleur, champ hex (A21) | Échap ne ferme pas le panneau tant que le champ a le focus ; ailleurs Échap ferme tout | « Échap = sortir », partout | Échap : 1er appui quitte le champ, 2e ferme — ou ferme directement |
| U2 | Texte (A27) | Boîte ouverte, focus resté sur un curseur du panneau : les lettres tapées déclenchent les RACCOURCIS (X permute les couleurs, C ouvre la couleur…) | une saisie en cours ne doit jamais piloter l'outil | tant qu'une boîte de texte est ouverte, les raccourcis à une lettre sont coupés ; clic dans la boîte = focus rendu |
| U3 | Flou de mouvement (A26) | Consigne « glisse horizontalement pour régler le canal choisi » + onglets Course / Direction, alors que le geste est 2D (sens + longueur) | la consigne dit le vrai geste | consigne propre au geste 2D ; onglets masqués ou « informatifs » |
| U4 | Repères (A33) | Double-clic pour renommer = on VOYAGE d'abord (le 1er clic = « y aller ») | un geste d'édition ne déplace pas la vue | bouton ✎ ou délai de désambiguïsation |
| U5 | Calques (A22, corrigé) | Référence « sous l'encre » invisible dès 2 calques | l'état affiché (case décochée = sous l'encre) doit être vrai | fait (c28b9a8) |
| U6 | API (A23) | Le nommage d'objet empile un pas d'annulation INVISIBLE | chaque ⌘Z change quelque chose à l'écran | lot implicite par commande |
| U7 | Brosses (M1, M3) | « Pinceau SOUPLE » a des bords francs ; le grain s'éteint sans rien dire sous 100 % d'opacité | un nom promet un rendu ; un réglage coupé se dit (règle « jamais d'état sans indicateur ») | renommer ou vraie brosse douce ; griser/annoter le grain dans la barre latérale quand l'opacité < 100 % |
| U8 | Tap (A28) | Un tap au Pinceau souple / Plume / Pinceau ne laisse RIEN ; au Marqueur, un point | tout posé laisse une trace (Procreate : un tap = une touche) | un tap = un disque |
| U9 | Perte de contexte (A30) | Page blanche, aucun message | jamais d'état sans indicateur ni sortie | bandeau + Recharger (en cours) |
| U10 | Barre d'outils | Le Doigt est visible mais grisé « à venir » (M4) | la V1 testeurs ne montre que ce qui marche (plan, étape 3) | le masquer derrière « Expérimental » |
| U11 | Barre de sélection | Elle recouvre le bas du dessin dès qu'on prend la sélection ; un lasso qui y commence clique ses boutons (« Ajouter » armé) | la barre ne doit pas voler le geste de dessin | barre repliable/déplaçable, ou au-dessus quand la sélection vise le bas |
| U12 | Noms par défaut | « Mon canvas » puis « Canvas 2 » ; « De la sélection » pour une copie au lasso | une seule convention de nommage | « Canvas 1, 2… » ou « Sans titre » ; « Copie de la sélection » |
| U14 | Groupes de calques | Renommer un groupe au double-clic (comme un calque) n'a pas pris au premier essai (nom resté « Groupe · 2 ») — le code prévoit pourtant `dblclick` ; noms par défaut « Groupe · 2 » | même geste, même effet, pour calque et groupe | à vérifier (le 1er clic replie-t-il le groupe et détache-t-il le champ ?) |
| U13 | Réglage de taille | Deux fois, la taille demandée n'a pas « pris » juste après une manipulation du panneau Calques (roues du camion : 8 au lieu de 16 ; rayures : 22 au lieu de 7) — non reproduit isolément | un curseur fait ce qu'il affiche | à surveiller (peut être mon pilote) |

## Principes qui en ressortent (proposés, à trancher avec Reda)

1. **Échap sort toujours** — d'un champ, d'un panneau, d'un mode — et ne fait jamais rien d'autre.
2. **Un mode d'édition (texte, ajustement, transformation) confisque le clavier** : aucune lettre ne
   déclenche un outil tant qu'il est ouvert.
3. **Toute action laisse une trace visible, et tout pas d'annulation en efface une** (A23, A28).
4. **Un nom promet un rendu** (Pinceau souple) ; un réglage neutralisé se voit là où on le règle (grain).
5. **Les barres ne volent pas la toile** : repliables, et jamais sous le point où l'on dessine.
6. **La V1 ne montre que ce qui marche** (Doigt « à venir » → Expérimental).

## Questions de ressenti pour Reda (10 min)

- Le pan à la main a de l'INERTIE (~30 % de glisse au-delà du geste) : agréable, ou gênant pour viser ?
- Les bords de la référence en composite (canevas tourné) : crénelage visible ou non ? (A22, arbitrage)
- La vue dense après un gros document : ~15 s pour se recomposer après un saut de zoom — acceptable ?
