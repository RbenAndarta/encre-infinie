# Phase 2, T0 — la représentation pure

Worktree jetable sur `5f1a6a6`. **Fichiers NEUFS uniquement** : `src/etage.ts`
(814 l.), `src/exact.ts` (441 l.). Aucune modification d'un fichier existant.

## Livrables

| fichier | rôle |
|---|---|
| `p2t0.patch` | le diff (1 267 l.), `git apply --check` VERT sur l'arbre réel |
| `p2t0-etage.ts` / `p2t0-exact.ts` | les blobs |
| `p2t0-autotests.txt` | la sortie brute des auto-tests, sains et sabotés |

`npx tsc --noEmit` : **vert** sur le worktree, les deux fichiers compris
(`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`).

## Le NEUTRE, en une ligne

Deux modules sans aucun appelant et sans aucun import depuis le reste du dépôt :
rien du moteur ne les lit, donc rien ne peut bouger.

## Auto-tests sains

`exact.ts` — **3 OK · 0 KO** · `etage.ts` — **10 OK · 0 KO**, dont les quatre
oracles du §6.2 :

```
ORACLE 1   250 000 bascules enchaînées (jusqu'à 10^482) : 0 altérée, pire écart 0 px, 0 non finie
ORACLE 2   A juste après bascule (Q=20) : 4,0e3 px — seuil A_HAUT de la phase 1 : 8,4e5
ORACLE 3   conversion VERS LE BAS : débordement f64 à l'étage 32 (10^308)
ORACLE 4   erreur du centre NAÏF : 2,28e-13 unité d'ancêtre
           fenêtre à Δ=1 : 2,79e-7 (l'erreur est DESSOUS) · à Δ=2 : 6,51e-17 (DESSUS)
```

## Sabotages (leçon n°96) — chacun d'une ligne

| sabotage | ce qui tombe |
|---|---|
| `somme-inexacte` | `twoSum` : reste max 5,8e-11 au lieu de 0 |
| `sans-exposant` | la chaîne de 104 étages : 21 termes au lieu de 104, la profondeur se relit `-Infinity` |
| `sans-decalage` | la différence relue : 0 au lieu de 3 |
| `ancre-continue` | ORACLE 2bis : 200 nœuds pour 200 pans de 2⁻³⁰ (≤ 2 attendu) |
| `sans-recentrage` | ORACLE 1 (95 000 non finies) **et** ORACLE 2 (A = ∞) |
| `zoom-nombre` | COMPOSITION : `Infinity` dès Δ = 32 |
| `bande-etroite` | HYSTÉRÉSIS : 3 crans au lieu de 11 |

## Quatre corrections à porter au §6

1. **§6.6 : « la somme est une somme de f64 EXACTS » est faux au-delà de Δ ≈ 32**
   (le terme vaut 2⁻¹⁰²⁴). D'où le TERME à exposant entier de `exact.ts`.
2. **§6.6 : « Δ+1 doubles, soit 3,32 bits par décade »** — mesuré **6,64**.
   3,32 est le minimum théorique (`log₂10`) ; un terme pèse un double entier.
3. **§6.2-1 : l'exactitude ne vient PAS de Sterbenz ni de la dyadicité de `o`**
   — mesuré : ancre dyadique, décimale ou continue, 0 soustraction inexacte sur
   200 000 tirages. La grille achète le MAJORANT de `A` et la STABILITÉ de
   l'adoption.
4. **§6.1 : `E = 32` n'est pas un choix libre** — `A ≤ 2^(E−Q)` impose
   `E ≤ Q + 19`.

## Ce que j'ai concédé

`normaliserPose` prend un paramètre `bande` (défaut = celle du §6.3), sans quoi
le sabotage `bande-etroite` n'avait aucune prise. C'est de l'API ajoutée pour
un auto-test, et c'est dit dans le code.
