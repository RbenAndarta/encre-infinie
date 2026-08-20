BLOQUANT: non

# Garde ciblée — T2b-1 SEULE, instantané `3fdf4c46` (confirmation finale)

Cible : `scratchpad/t2b1.patch` · sha256 `3fdf4c4617f266c4…` **conforme** · 1 275 l. · base
`559904d` · appliqué sans rejet · `tsc --noEmit` exit 0 · build ✓ · worktree `wt-garde-t2b4`
(retiré). Mesures sous jeton `garde-t2b1`, port 5244, serveur fermé.

**Rien ne me reste pour refuser. La séparation est propre et T2b-1 est entière.**

## 1. La séparation — aucune fuite T2b-2, et rien d'amputé

- **Zéro référence** à `ecranVersNoeud`, `ndCommun`, `vecteurVersNoeud`, `ndNaissance` — ni dans
  l'arbre patché, ni dans le patch lui-même. `etage.ts` n'ajoute que **deux** exports, tous deux
  de T2b-1 et déjà relus par moi : `ndValide` et `noeudsSelfTest`.
- **`tsc` exit 0 est la preuve forte** : une référence pendante vers une aide restée dans T2b-2
  aurait fait tomber le typecheck. Aucune.
- **Et rien n'a été amputé au passage** : le pli des 5 lecteurs est intact (`dernierAjout` :1260
  utilisé par les deux vignettes :1719 et :1863, les deux gardes `chunksParNoeud.size > 0` :1733
  et :1882, `sceneDrawable` → `champs(sc).some(...)` :1966), les 11 `.chunks` de `layers.ts` sont
  les mêmes que ceux que j'avais audités, les 13 sites `addStroke` sont là — et **le trait vif
  naît toujours à la racine** (le refus écrit de :14561 est en place), ce qui est une
  confirmation de plus que le plan d'interaction de T2b-2 est bien resté dehors.

## 2. Mes deux bloquants — pliés, re-vérifiés sur CE patch

**Croisement `flush` / `Lot` / `reprendre` : 12 = 12 = 12.** Les trois listes coïncident
exactement, `noeuds`/`noeudsDirty` compris (capture au lot, restauration sous la règle
« on ne restaure que ce qui n'a pas été ré-écrit depuis », test `=== null` comme la caméra).
Plus aucune surface vidée par `flush()` n'échappe au lot.

**`ndValide` : une écriture, six surfaces.** Définie dans `etage.ts`, **importée** par
`main.ts:406` et `reperes.ts:1` — jamais recopiée —, employée par `ndRestaure` (:2600) et par la
relecture des repères (:221). `ndRestaure` prend `unknown`, le type honnête au bord.

**`reperes.ts` : 22 insertions, 0 suppression** (`git diff --numstat`), purement additif comme
annoncé, et **les deux lignes d'interface sont présentes** (`nd?: number` aux lignes 80 et 102).
L'incident du garde-fou de script n'a laissé aucune trace.

## 3. Mesures — les deux vertes sur l'arbre séparé

| banc | idle | résultat |
|---|---|---|
| **hostile `nd`** (le mien, inchangé) | 70,6 % | **6 OK · 0 KO · 1 CP** |
| **étage** | 74,7 % | **36 OK · 0 KO · 2 CP** — 327 comparaisons (99/99/99/30), **0 écart** |

Ma sonde rend `nd RESTAURÉS` **sans un seul `string:`** — **s1 : 0 · s0 : 0**, comme attendu —
avec 13/13 traits vivants, aucune exception, table à 3 et auto-test défensif à 12 refus.

## 4. [PARQUÉ] — inchangés, rien de bloquant

- **[n°1] L'indicateur s'est fait plus discret** (effet de bord du correctif) : sur l'injection
  identique, `ndInconnus` vaut **2** au lieu de 6 — `ndValide` rend `0` pour `-1`, `1.5`, `NaN`,
  un objet et les chaînes, qui prennent la sortie `if (v === 0) return 0` **sans être comptés**.
  Le comportement est SÛR (encre à la racine, visible), mais main.ts dit toujours « un `nd` que
  la table ne connaît pas est **COMPTÉ** puis rabattu », vrai de la seule branche numérique :
  un fichier franchement malformé est réparé en silence. Une ligne le rend.
- **[n°2] La vignette de GROUPE affirme à moitié** (layers.ts:1882) : le `continue` saute **le
  membre** puis l'union se poursuit — si un autre membre a de l'encre à la racine, la capture a
  lieu et publie un cadre qui **exclut** le membre concerné. Le calque s'abstient, le groupe non,
  sous le commentaire « Même raison qu'au-dessus ».
- **[n°3] L'allocation par frame de `champs()`** : 4 appelants par frame depuis le pli.
- **[n°4] Prose** : « les **cinq** boucles » pour sept appelants ; layers.ts:337 dit encore
  « VIDE en T2a … tant que T2b+T3 ne sont pas là ensemble ».

Ma sonde hostile est au scratchpad (`banc-hostile-nd.mjs`). Je maintiens la recommandation de la
verser au dépôt : elle a attrapé ce que ni le typecheck, ni le banc étage, ni l'auto-test
défensif de l'auteur n'atteignaient, et elle vaut désormais témoin de non-régression.
