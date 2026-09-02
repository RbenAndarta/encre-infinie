# Maquette — constat n°31 : le modal de sélection en DEUX barres (façon Procreate)

Campagne de finalisation, bloc 3 (2026-09-01). Arbitrage rendu À LA PLACE de
Reda (son GO : « tranche-les toi-même au plus près de Procreate et de ma règle
UX, rends-les réversibles »). Sources : `docs/procreate-handbook/selections.md`
§ 2 (barre : 4 modes + Add/Remove/Invert/Copy&Paste/Feather/Save&Load/Color
Fill/Clear) et `transform.md` § 2 (barre : Freeform/Uniform/Distort/Warp +
Flip H/V, Rotate 45°, Fit to Screen, Snapping, Interpolation, Reset) ; capture
de Reda `docs/captures-reda/2026-08-26/03-modal-selection.png` (4 rangées,
31 boutons, « tout est posé en vrac »).

## Le principe : UNE barre par OUTIL, jamais les deux

Procreate n'a pas un modal de sélection : il a **deux outils** dans la barre
haute (S = Sélection, flèche = Transformation), et chacun ouvre **sa** barre
en bas de l'écran. Encre Infinie a déjà les deux boutons (`#btn-selection`,
`#btn-transform`) — c'est la barre unique qui mélange tout. La maquette suit
donc l'outil ACTIF :

```
OUTIL SÉLECTION (S) — barre « Sélection », 2 groupes + 1 menu
┌──────────────────────────────────────────────────────────────────────────────┐
│ Automatique  Main levée  Polygonal  Rectangle  Ellipse │ Ajouter Retirer     │
│                                                        │ Intersecter Inverser│
│ ─────────────── (avec une sélection vivante) ───────────────────────────────│
│ Copier → calque   Couper → calque   Supprimer                    Plus ⋯  ⚙  │
└──────────────────────────────────────────────────────────────────────────────┘

OUTIL TRANSFORMATION (V) — barre « Transformation », 2 groupes
┌──────────────────────────────────────────────────────────────────────────────┐
│ Libre  Uniforme  Distorsion │ Magnétisme │ [ −25 ]°  ↻ 45°  Retourner H     │
│                             │            │ Retourner V  Recentrer  Réinit.  │
│                                                   Valider ⏎    Annuler Échap │
└──────────────────────────────────────────────────────────────────────────────┘

MENU « Plus ⋯ » (popover, ouvert par le bouton, fermé par Échap / clic dehors)
  Ordre dans le calque : ⤒ Premier plan · ↑ Avancer · ↓ Reculer · ⤓ Arrière-plan
  Grouper (⌘G) · Dégrouper (⇧⌘G)          [Dégrouper seulement si un groupe est pris]
  Recoller (⌘J)                            [seulement si les deux bouts sont joignables]
  Verrouiller · Tout déverrouiller (n)
  Simplifier…
  Sélectionner : Même couleur · Même brosse · Même calque
```

Ce qui change pour la main de Reda :

| Avant (modal unique) | Après |
|---|---|
| 31 boutons sur 4 rangées, quel que soit l'outil | 12 boutons sous S, 11 sous V, le reste dans « Plus ⋯ » |
| Modes de sélection ET modes de transformation côte à côte | Un seul jeu de modes à la fois, celui de l'outil actif |
| Aucune sortie nommée | **Valider ⏎** et **Annuler Échap** écrits sur la barre (règle UX : jamais d'état sans indicateur ni sortie) |
| Réglages ⚙ perdus au milieu des modes | ⚙ à droite, seul, comme la roue de Procreate |

## Correspondance Procreate → Encre Infinie (ce qui manque est DIT)

| Procreate | Encre Infinie | Note |
|---|---|---|
| Automatic · Freehand · Rectangle · Ellipse | Automatique · Main levée · Polygonal · Rectangle · Ellipse | Procreate fusionne main levée et polygonal dans Freehand (taps) ; nos deux modes restent séparés, le polygonal étant un geste distinct chez nous (T4). Cinq onglets au lieu de quatre, assumé. |
| Add · Remove · Invert | Ajouter · Retirer · Intersecter · Inverser | Intersecter est un plus (Illustrator). |
| Copy & Paste | Copier → calque · Couper → calque | Même sémantique : un nouveau calque « depuis la sélection ». |
| Clear | Supprimer | Chez Procreate Clear vide la ZONE ; chez nous, on supprime les traits pris (vectoriel). |
| Feather · Save & Load · Color Fill | — | Non implémentés (Feather = réglage ⚙ « signalétique », pas une gomme douce ; Color Fill dépend de Q7). Absents de la barre plutôt que grisés : un bouton qui ne fait rien est un mensonge. |
| Freeform · Uniform · Distort · Warp | Libre · Uniforme · Distorsion | Warp : chantier à part (mesh), absent. |
| Snapping (+ Magnetics) | Magnétisme | Une seule bascule chez nous (guides bleus/jaunes + 15°). |
| Flip H · Flip V · Rotate 45° · Reset | Retourner H · Retourner V · ↻ 45° · Réinitialiser | Identique. |
| Fit to Screen | Recentrer | Approximation : Procreate ajuste la SÉLECTION au canvas ; nous recentrons la VUE sur la sélection. Renommé « Recentrer » pour ne pas mentir. |
| Interpolation | — | Sans objet en vectoriel (handbook § Pour Encre Infinie). |
| Tap sur le bouton Transform = commit | Valider ⏎ / Annuler Échap | Constat n°30 (voir plus bas). |

## Le constat n°30 (Entrée / Échap), tranché avec la même règle

- **Entrée** = valider la transformation en cours, vider la sélection, revenir à
  l'outil de dessin précédent (Procreate : « taper un autre outil valide »,
  « taper Transform valide et quitte » — c'est le même geste rendu au clavier,
  et c'est ce que Reda demande mot pour mot).
- **Échap, pendant une transformation en cours** = annuler cette transformation
  (l'encre revient où elle était), la sélection reste.
- **Échap, au repos avec une sélection** = désélectionner (la sortie de l'état
  « sélectionné »). L'outil reste celui qu'on a choisi.
- **Précision d'implémentation (N30, commit du 2026-09-02)** : un lasso à main levée
  laisse toujours son chemin ouvert au relâché, donc « ⏎ ferme le chemin ouvert » et
  « ⏎ valide » se chevauchaient. Règle livrée : ⏎ ferme le chemin TANT QUE RIEN N'A
  BOUGÉ ; dès qu'un déplacement/rotation/échelle a eu lieu, ⏎ valide, vide la
  sélection et rend la dernière brosse. ⏎ PENDANT un geste est refusé avec un toast
  (« Terminez le geste pour valider ») — question pour Reda : veux-tu qu'il commette
  le geste en vol ?
- **Échap n'a plus à fermer la barre** : la barre n'est pas un panneau, elle
  suit l'outil ; elle disparaît quand on change d'outil. (La question Q2 du
  pupitre — Échap pendant un GLISSER de ligne dans un panneau — est une autre
  question, tranchée à part par l'onglet Arbitrages.)

## Réversible : la préférence « Barre de sélection »

`Prefs.barreSelection : 'deux' | 'classique'`, **défaut `'deux'`** (les
nouvelles barres). `'classique'` = l'ancien modal unique, à l'identique. La
préférence vit dans le panneau Préférences (vague 10), section Interface, sous
le libellé « Barre de sélection : deux barres façon Procreate / modal unique
(classique) ». Elle s'applique à chaud (pas de rechargement) : la barre se
re-synchronise au prochain `syncSelectionBar`.

Implémentation prévue (une tranche, `index.html` + `src/main.ts`
`syncSelectionBar`, + `src/prefs.ts`) : les boutons existants ne bougent pas
d'id (les bancs et le pilote les connaissent) ; ils sont regroupés dans des
conteneurs `data-barre="selection" | "transform" | "plus"` et c'est la
visibilité des conteneurs que `syncSelectionBar` pilote selon `tools.tool`
(lasso = sélection, transform = transformation) et la préférence. En mode
classique, tous les conteneurs sont visibles et à plat — exactement l'ancien
modal.

## Questions laissées à Reda (aucune ne bloque : le défaut est choisi)

1. **Cinq onglets de sélection ou quatre ?** Fusionner Main levée + Polygonal
   comme Procreate (polygonal par taps dans le mode main levée) demande de
   toucher au geste, pas seulement à la barre. Défaut : cinq.
2. **« Recentrer » à la place de « Fit to Screen »** — veux-tu un vrai
   « Ajuster la sélection au canvas » (met la sélection à l'échelle) ? Défaut :
   non, Recentrer suffit.
3. **Valider / Annuler écrits sur la barre** ou seulement au clavier ? Défaut :
   écrits (règle UX). Sur tablette sans clavier ils sont indispensables.
4. **Le menu « Plus ⋯ »** te convient-il pour Ordre / Grouper / Verrouiller /
   Simplifier / Même… — ou préfères-tu un clic droit (menu contextuel) sur la
   sélection ? Défaut : le menu, le clic droit pourra s'y ajouter.

## Ce que l'implémentation a tranché en plus (bloc 3, 2026-09-02 — tout réversible)

1. **« Tout déverrouiller » reste sur la barre Sélection** (pas dans « Plus ⋯ ») : le menu ne
   s'ouvre qu'avec une sélection vivante, or un trait verrouillé ne se sélectionne pas — sa sortie
   y serait injoignable. « Verrouiller » seul est dans le menu.
2. **« Inverser » reste une action** (exige une sélection) : sans sélection il vaudrait « tout
   sélectionner », un autre comportement.
3. **Sous V sans sélection, c'est la barre Sélection qui s'affiche** — une barre de transformation
   vide serait une rangée de boutons qui mentent.
4. **Ciseaux et Lame ne sont ni S ni V** : les commandes de boîte y coûtent un tap sur V (qui garde
   la sélection).
5. **La pastille de la barre haute est exclusive** (S ou V allumé).
6. **Le compte réel est 35 boutons, pas 31** (la maquette comptait sur la capture) : 35 avant,
   38 après (Valider, Annuler, Plus ⋯), aucun perdu — le banc nomme les 35 ids un par un.
7. **La lecture d'angle (champ + marqueur « Cadre » + ↻45°) est commune aux deux barres** : le nœud
   jaune reste saisissable sous S, son indicateur doit l'être aussi (n°28). Retirer les poignées
   sous S (pur Procreate) = tranche à part, question pour Reda.
8. **Échap avec le menu « Plus ⋯ » ouvert ferme le menu ET vide la sélection** (comportement
   préexistant des popovers de sélection) — à trancher si ça gêne.
