---
name: perf-hot-path
description: Checklist et greps rapides pour vérifier que le chemin pointeur→pixel du canvas reste sans travail lourd (pas de hash, clonage, React, reconstruction de scène). Utiliser avant un commit touchant src/, ou quand Reda signale un accroc/latence au dessin.
---

# Audit express du chemin chaud

Chemin chaud = handlers `pointerdown/move/up`, boucle `ticker`/rAF,
tessellation du trait en cours, finalisation d'un trait, (étape 2+) handlers
wheel/pinch et recalcul caméra.

## Greps de détection (depuis la racine)

```bash
grep -rn "JSON.stringify\|structuredClone\|crypto\." src/ || true
grep -rn "localStorage\|indexedDB\|IndexedDB" src/ || true   # OK seulement hors chemin chaud + débouncé
grep -rn "useState\|useEffect\|dispatch(" src/ || true        # React interdit hors barre d'outils
grep -rn "removeChildren\|\.destroy()" src/ || true           # suspicion de reconstruction de scène
grep -rn "await " src/ || true                                # pas d'await dans les handlers pointer
```

Chaque hit doit être justifiable : soit hors chemin chaud, soit dans la liste
des tolérances ci-dessous. Au moindre doute, lancer l'agent `hot-path-guard`
pour une lecture ligne à ligne.

## Tolérances

- Recalcul de l'outline perfect-freehand du SEUL trait en cours à chaque frame.
- Allocation d'un Graphics à la finalisation d'un trait.
- `await` au boot (init Pixi) et dans la persistance débouncée (étape 5).
- Overlay debug DOM throttlé (≥ 200 ms entre mises à jour, caché par défaut).

## Vérifications ressenties (avec Reda ou navigateur outillé)

- Gribouillage rapide en zigzag : le trait colle à la pointe, pas de retard
  qui s'accumule.
- 50 traits enchaînés : aucun accroc à la finalisation d'un trait.
- Overlay debug (touche `d`) : fps stable à 60/120, events/s cohérents avec
  le périphérique (souris ~60-125 Hz, Wacom/stylet 130-240 Hz).
- Onglet Performance de Chrome pendant 10 s de dessin : aucune tâche > 8 ms
  dans la boucle, pas de GC majeur récurrent.
