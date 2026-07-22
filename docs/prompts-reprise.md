# Prompts de reprise — deep research + 3F + vagues 4→10

> Créé 2026-07-22 à la demande de Reda, pour reprendre APRÈS un `/clear`.
> Après le clear : ouvrir ce fichier (ou dire « exécute docs/prompts-reprise.md »),
> puis coller les prompts ci-dessous dans l'ordre. CLAUDE.md + la mémoire projet
> se rechargent tout seuls ; le reste du contexte est dans les docs.

## RÈGLE D'OR (non négociable)

La boucle des vagues n'est **PAS autonome**. Elle S'ARRÊTE à chaque tranche
pour le **test manuel de Reda** + son « c'est bon » (skill `gate-etape`). Rien
n'est mergé sur `main` sans son feu vert. Le « loop » = répéter le même
processus, une vague à la fois, gated par Reda.

## Schéma git (isolation + rollback à tout moment)

- `main` = toujours le dernier état **VALIDÉ** par Reda.
- Chaque chantier = sa **branche** depuis main : `tranche-3f`, `vague-4`, … .
- Coder + tester sur la branche ; **merge sur main SEULEMENT après feu vert**,
  puis tag `…-ok`.
- Rollback : ne pas merger (rester sur la branche), ou `git checkout main`, ou
  `git revert` du merge. `main` ne contient jamais d'état non validé.
- Les bancs `?seed=…` désactivent la persistance : zéro risque pour le vrai
  canvas de Reda, quelle que soit la branche.

---

## 1) PROMPT DE REPRISE (à coller juste après le `/clear`)

```
Projet Encre Infinie (canvas infini de dessin, PixiJS v8). Reprise après clear.

Recharge d'abord le contexte : lis docs/passation-opus.md (état + backlog),
CLAUDE.md, docs/plan-vagues.md, docs/comparatif-procreate.md, docs/prompts-reprise.md.
La mémoire projet est déjà chargée. État : vague 3 (calques) + tranche 3E
(transformation de sélection) VALIDÉES et committées sur main, arbre propre.

Je veux DEUX choses EN PARALLÈLE :

1) DEEP RESEARCH en arrière-plan — lance le harnais deep-research sur le
   « moteur de pression de l'Apple Pencil », tout techniquement : capteur de
   force (plage, résolution), tilt/azimut, latence (~9 ms), Pencil Pro
   (squeeze/barrel-roll/haptique) ; courbes de pression (force→taille/opacité,
   le Pressure Graph de Procreate) ; predicted + coalesced touches, prédiction
   de tracé, palm rejection ; ET SURTOUT ce qui est réellement accessible en
   PointerEvents sur Safari iPadOS (pressure, tangentialPressure, tiltX/tiltY,
   twist, getCoalescedEvents/getPredictedEvents) vs le natif PencilKit ;
   comparaison Apple Pencil vs Wacom. Rapport cité, sources vérifiées.

2) TRANCHE 3F pendant que la recherche tourne (prompt §2 de prompts-reprise.md).

Méthode obligatoire (inchangée) : banc ?seed=1 (jamais mon canvas), protocole
docs/protocole-modif.md avant tout diff src/, agent hot-path-guard BLOQUANT
avant commit, messages FR, RIEN validé sans mon test manuel + « c'est bon »
(gate-etape). Isolation : 3F sur une branche `tranche-3f`, merge sur main
seulement après mon feu vert.
```

---

## 2) PROMPT — TRANCHE 3F (sélection partielle vectorielle)

```
Tranche 3F — SÉLECTION PARTIELLE vectorielle (sur branche `tranche-3f`).

Objectif (demande Reda) : au lasso, sélectionner la MOITIÉ d'un tracé / d'une
forme, pas seulement des traits entiers. Vector-pur, ZÉRO raster (contredit le
zoom infini — règle n°1).

Phase 0 (avant toute ligne) : relis docs/lecons-erreurs.md, docs/protocole-modif.md,
et le code de sélection (selectByLasso, beginSelectionDrag/endSelectionDrag, la
3E : applyXformToStroke, setStrokeGeometry, l'op transform). Puis PROPOSE-moi un
plan découpé en tranches courtes + les décisions d'exactitude (comme pour la 3E)
et attends mon OK AVANT de coder.

Approche visée (à confirmer par ton analyse) : clipper la polyligne centrale de
chaque trait candidat contre le polygone du lasso → sous-trait(s) pour la partie
INTÉRIEURE (pression interpolée aux points de coupure), gommes clippées aussi
(leçon 53), re-tessellation. Non-destructif : undo restaure le trait entier (op
d'historique dédiée, buffers avant/après comme l'op transform).

Tests au banc, cas par cas : couper un trait en deux (mesurer les 2 morceaux),
déplacer/échelle/rotation de la seule moitié sélectionnée, undo/redo bit-exact,
lasso à cheval sur plusieurs traits, avec une gomme dans la sélection,
multi-calques, ?seed=100000 sans régression, ?legacy=1. Puis mon test manuel
(gate-etape). Merge sur main seulement après mon « c'est bon ».
```

---

## 3) PROMPT TEMPLATE — VAGUES 4 → 10 (remplacer `N` et le titre)

```
VAGUE N — <titre exact depuis docs/plan-vagues.md>.

Isolation : crée/bascule sur la branche git `vague-N` depuis main. Tout le
travail de la vague reste sur cette branche ; merge sur main SEULEMENT après mon
feu vert final, puis tag `vague-N-ok`. Je dois pouvoir revenir en arrière à tout
moment (main = toujours l'état validé).

Phase 0 : lis la vague N dans docs/plan-vagues.md ET sa ligne dans
docs/comparatif-procreate.md (parité feature-par-feature), + relis
docs/lecons-erreurs.md. PROPOSE-moi un découpage en tranches courtes (une
fonctionnalité = une tranche) + les points d'exactitude, et attends mon OK avant
de coder.

Boucle PAR TRANCHE (répéter, une tranche à la fois — jamais enchaîner sans moi) :
  1. Coder UNE tranche (petit diff mono-sujet).
  2. docs/protocole-modif.md (auto-checklist 6 classes) + agent hot-path-guard
     BLOQUANT avant commit.
  3. Banc ?seed=1 : tests CAS PAR CAS de la tranche + ?seed=100000
     (non-régression) + ?legacy=1 si ça touche le moteur. Me DONNER les mesures.
  4. Commit FR sur la branche `vague-N`.
  5. Me rendre la main pour TEST MANUEL (gate-etape). Attendre mon « c'est bon ».
Quand TOUTE la vague est validée → merge `vague-N` sur main + tag `vague-N-ok`.
Nouvelle erreur rencontrée → une ligne dans docs/lecons-erreurs.md, à chaud.

Rollback : si je dis « on annule cette vague », reste sur la branche (pas de
merge) ou reviens sur main ; jamais de perte côté main.
```

Titres des vagues (docs/plan-vagues.md) : 4 Sensation & entrée pro · 5 Couleurs
avancées · 6 Sélections & Transform pro · 7 Gallery/format natif/export · 8
Texte & guides · 9 Adjustments (exige le raster des calques) · 10 Thème & polish.

---

## Debug avec Fable

À chaque tranche, l'agent `hot-path-guard` (opus) fait la relecture adverse ; le
banc donne les mesures pixel ; Fable peut servir de second avis d'architecture
sur un diff moteur (docs/protocole-modif.md §6). Le juge de paix reste le test
manuel de Reda.
