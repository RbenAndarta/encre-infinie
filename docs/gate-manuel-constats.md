# Gate manuel — dépouillement des constats de Reda

Registre vivant du **gate manuel global** (vagues 4 → 10). Une ligne par constat
rapporté par Reda pendant son parcours, avec son état. Il se tient à jour à
chaque passe : c'est lui qui survit au `/clear`, pas la session.

Support de test : `docs/parcours-gate.md` (138 entrées, 12 étapes).
Branche : `vague10-theme`. **`main` reste intact.**

---

## Source — dossier PDF du 2026-08-02 (12 pages, captures annotées)

Reda a testé **les étapes 1, 3, 4, 5, 6, 7 (partiel), 8, 9 et 12**. Non
couvertes : **2** (naviguer), **10** (ajustements), **11** (exports), et dans
la 7 : rotation du canevas, Ruler Snap.

### Ce qu'il valide

| Sujet | Son verdict |
|---|---|
| Le trait nu (étape 1) | « **pas mal pour l'instant** » — feu vert PROVISOIRE, pas un « c'est bon » |
| Gomme pixel et trait, sur plusieurs calques | « fonctionne » |
| Guides de dessin (étape 8) | « fonctionne bien » |
| La découpe elle-même | « droite et propre » — c'est l'APRÈS qui casse |
| Pipette — auto-désactivation après prise | « ce qui est bien » |
| Pipette — cercle bicolore (visée / active) | « c'est bien, ça permet de savoir quelle couleur on récupère » |

### Les constats

| N° | Famille | Constat | État |
|---|---|---|---|
| 1 | Intégrité | **Le spectre** — un trait effacé à la gomme RÉAPPARAÎT quand le lasso passe dessus. L'encre est partie de l'écran, le trait reste sélectionnable. | à autopsier |
| 2 | Géométrie | Un trait **sectionné perd sa forme et devient arrondi** (signalé deux fois : « toujours ce problème ») | ✅ **CORRIGÉ** `ae2d476` |
| 3 | Géométrie | Les **extrémités se déforment** quand on re-sélectionne un morceau déjà déplacé | ✅ **CORRIGÉ** `ae2d476` (même cause) |
| 3bis | Géométrie | *(trouvé par la garde, jamais testé par Reda)* Les **booléens** de sélection (⇧-lasso Ajouter, ⌥-lasso Retirer, Intersecter, Inverser) rendaient eux aussi l'embout rond — et l'écrivaient dans le document **persisté** | ✅ **CORRIGÉ** `ae2d476` — **FEU VERT RESSENTI de Reda le 2026-08-02** (« c'est ok test fait », sur le geste ⇧-lasso que la garde avait trouvé) |
| 4 | Sélection | Le **lasso ne suit pas le tracé** dessiné | à autopsier |
| 5 | Sélection | **Rectangle et Ellipse** ne produisent pas de rectangle / d'ellipse stricts (« Traits droits !!? ») | à autopsier |
| 6 | Sélection | La **sélection automatique est incompréhensible** | à cadrer |
| 7 | Sélection | La barre d'outils est une **usine à gaz** — 3 rangées empilées, « fonctionnalités bonnes mais mal structurées » | refonte UI |
| 8 | Sélection | Le modal **« Simplifier le tracé » ne se referme pas** après Appliquer | correctif |
| 9 | Pipette | Elle est **dans le bouton brosse** alors qu'elle appartient au panneau couleur | **arbitré → déplacer** |
| 10 | Pipette | Elle **reste armée quand on change d'outil** | correctif |
| 11 | Pipette | **Trop lente à afficher** ce qu'elle vise, et **zoom mauvais** — les couleurs de trait ne sont pas visibles, donc on ne peut pas viser | chantier |
| 12 | Habillage | Le **panneau Préférences est coupé** — la section Gestes déborde et n'est pas atteignable | correctif |
| 13 | Texte | Le texte **se déforme après validation** (« il se vectorise mais de manière très sale ») | **limite connue, mal annoncée** |
| 14 | Brosses | **Impossible de créer une brosse** — vérifié : aucune création dans `src/` | chantier |
| 15 | Brosses | Le Studio est **dans la barre latérale** au lieu du bouton Brosse | **arbitré → déplacer** |
| 16 | Brosses | L'habillage du Studio est loin de Procreate ; **et il n'a aucune annulation** (croix ✕ seule, pas de Cancel/Done) | chantier |
| 17 | Repères | Le déplacement vers un repère n'est **pas assez lisible** au zoom | **arbitré → vol continu** |

**Sur le n°13** : ce n'est pas un bug. Le texte est posé en **contours** redessinés
à la brosse courante (vague 8.7) ; les **glyphes pleins sont la tranche 8.8,
reportée avec son chiffre** (14-22 h, commit `1dc29cd`). Le bandeau le dit
(« Texte posé — 13 traits »). Le défaut réel est que **rien ne le prévient
avant** — le refus ne s'annonce pas, contre la règle UX.

---

## Arbitrages rendus par Reda (2026-08-02)

### A. Le vol de caméra vers un repère

> « un vol manuel mais continu, pas saccadé et fluide, oui donc pas de
> téléportation »

**Décision** : le saut devient un **vol continu**, avec la sensation d'un
mouvement fait à la main — pas un télépointage, pas un à-coup.

État du code au moment de la décision (`main.ts:15007`) : `allerA` passe déjà
par les cibles `tx/ty/tzoom`, donc par l'interpolation exponentielle de la
molette (~90 ms). **Ce n'est donc pas une téléportation** — mais c'est un *lerp
direct* : à fort zoom la caméra traverse le document en ligne droite pendant
qu'elle change d'échelle, ce qui défile trop vite pour être lu. C'est ce que
Reda ressent comme saccadé.

**Remède retenu** : trajectoire de **Van Wijk & Nuij (2003)** — dézoomer juste
assez pour que le trajet tienne à l'écran, se déplacer, puis rezoomer. Le vol
paraît plus court qu'une translation directe et il enseigne la géographie.

**Deux réserves à MESURER avant de promettre** :
1. Le vol traverse des zones jamais visitées → le **transitoire de zone froide**
   (artefact connu, tranche D) va se VOIR pendant le vol alors que le saut
   rapide le masquait. Un vol qui révèle un défaut est pire qu'un saut qui le
   cache.
2. **L'angle se pose d'un coup** (`setAngle` n'a pas de cible interpolée,
   arbitrage T22). Sur 90 ms ça passe ; sur un vol d'une seconde, un repère
   penché se redressera net au milieu. Le vol impose d'interpoler l'angle.

### B. La pipette

> « pipette dans couleur car BROSSE va être dédié à brosse »

**Décision** : la pipette **QUITTE** le bouton brosse et rejoint le panneau
Couleur. Pas de doublon — un seul chemin.

### C. Le Studio de brosse

> « il faut oui un studio de brosse complet presque comme celui de Procreate,
> mais tester ensemble les features de base de studio de brosse car le ressenti
> sous le stylet est à voir ensemble en direct »
> « studio de brosse doit être dans brosse pas dans la barre latérale »

**Décisions** :
1. Le **bouton Brosse de la barre du haut devient l'entrée dédiée aux brosses** :
   bibliothèque, puis Studio depuis la bibliothèque (le chemin de Procreate).
   Le Studio **quitte la barre latérale**.
2. Studio **complet, « presque comme celui de Procreate »**.
3. ⚠️ **Les features de base se testent EN DIRECT avec Reda, au stylet.** Le
   ressenti sous la Wacom ne se juge pas au banc. Ce chantier a donc des points
   d'arrêt obligatoires — il ne s'enchaîne pas en autonomie.

**Écart mesuré** (photos `docs/procreate-handbook/photos/brushes/` vs capture
de Reda du 2026-08-02) :

| Procreate | Nous |
|---|---|
| Brush Library : sets à gauche, brosses à droite, **aperçu de trait rendu par brosse**, bouton **+** | **aucune bibliothèque** |
| Studio **plein écran** | modal ~880×490 |
| **Aperçu vivant de la brosse** en haut de la colonne | rien |
| **15 sections avec icônes** | 8 sections, texte nu |
| **Drawing Pad = la moitié de l'écran** | bloc d'essai étroit |
| **Cancel / Done** | une croix ✕ — **aucune annulation** |

Le dernier point est un manquement à la règle UX de Reda (« jamais d'état sans
sortie ») : cinq curseurs bougés, aucun retour arrière. « Réinitialiser » remet
aux valeurs d'usine — ce n'est pas annuler une session de réglage.

**Découpage du chantier** (à chiffrer avant de promettre) : (a) bibliothèque
avec aperçus rendus · (b) créer / dupliquer / renommer / supprimer + persistance
· (c) déplacer l'entrée sur le bouton Brosse · (d) refonte du Studio plein écran
avec Cancel/Done.

---

## Ordre de traitement retenu

Principe : **réparer ce qui ment passe avant ajouter ce qui manque.** La
sélection prétend faire des choses et ne les fait pas ; les brosses sont
franchement absentes — frustrant, mais ça ne trompe personne.

1. **Le spectre** (n°1) — intégrité. Rien ne se juge sur un document qui ment.
2. **La géométrie des traits** (n°2, n°3) — autopsie d'abord : régression, ou
   chantier moteur-ordre resté à moitié ? Le verdict change le remède.
3. **La sélection** (n°4 → n°8).
4. **Les brosses** (n°14 → n°16) — avec ses points d'arrêt au stylet.
5. **La pipette** (n°9 → n°11) · **le vol de caméra** (n°17) · **le layout**
   (n°12).

---

## Mesures versées au dossier de gate

### Le garde d'arc devient plus sévère (effet de bord du correctif `ae2d476`)

Le garde d'arc dérive son seuil des drapeaux `capStart`/`capEnd`. Avant le
correctif, un morceau recoupé se déclarait « vraie extrémité » et recevait le
seuil **nul** réservé aux fuseaux — il était donc inerte là où sa propre
doctrine (`main.ts` §2bis) dit qu'il doit mordre.

Chiffré sur les **4 presets réels** plutôt qu'estimé (garde adverse, primitive
`bakeRadius` réelle, tracé de 1 000 px, coupe antérieure balayée au quart de px) :

| brosse | décision changée | amplitude max hors fuseau | dans le fuseau |
|---|---|---|---|
| Stylo (pen) | **1,00 %** des positions | 0,402 px d'arc | **0,818 px** |
| Pinceau (paint) | **2,99 %** | 0,904 px | **2,020 px** |
| Technique (tech, sans effilage) | **0,00 %** | 0,016 px | — |
| Surligneur (high, sans effilage) | **0,00 %** | 0,002 px | — |

> Le garde devient strictement plus sévère, d'un montant borné par la **chute de
> rayon sur le tronçon**. Seule une recoupe **à l'intérieur d'un fuseau** peut
> changer de verdict ; aucun trait entier n'est concerné.

Confirmé au navigateur : 12 coupes rapprochées autour d'une coupe antérieure,
A/B au stash **identique au trait près** (1 refus, 11 traits tranchés, 22
morceaux, 14 traits vivants — dans les deux cas).

### Bénéfice non demandé : couper puis recoller redevient neutre

`⌘J` exige les deux embouts exactement `false`. Avant le correctif, recouper un
morceau lui posait un `capEnd: true` menteur : l'aller-retour couper → recoller
rendait un trait à **bout rond**, et refusait des paires pourtant contiguës.

## Défaut du parcours de gate lui-même

`parcours-gate.md` envoie chercher « **Bibliothèque** → Mémoire » et
« **Bibliothèque** → Brosse → Réinitialiser ». Le mot **n'existe nulle part
dans `src/`** : c'est le popover de la barre latérale (`tools.ts:1275`). Reda l'a
cherché pour rien. Corrigé le 2026-08-02.
