BLOQUANT: oui

# Garde adverse — tranche B1 (garde de complétude typée)

Worktree jetable `scratchpad/wt-gb1` détaché sur `2506a9a`, `node_modules` lié depuis le
dépôt, retiré à la fin. Aucun fichier du dépôt modifié.

---

## 1. Ce qui est VRAI dans le rapport (reproduit, pas cru sur parole)

| Affirmation de l'auteur | Vérifié | Résultat |
|---|---|---|
| patch = blob `1c5b7ea7` | `git hash-object b1.patch` | `1c5b7ea7cde53287ad457417ccc6d6b149f3cf6d` ✅ |
| `pressure.ts e669d6c6` | `git hash-object` après application | `e669d6c61298f557…` ✅ |
| `dynamics.ts 20606b2a` | idem | `20606b2a058fce33…` ✅ |
| `stabilize.ts c1fdc87c` | idem | `c1fdc87c5a83f34e…` ✅ |
| `tilt.ts f0c5120b` | idem | `f0c5120bb5d2ffaf…` ✅ |
| `colordyn.ts 3ad07113` | idem | `3ad07113e8680eb3…` ✅ |
| 5 fichiers touchés, rien d'autre | `git status --porcelain` | exactement 5 `M` ✅ |
| `npx tsc --noEmit` vert | joué | exit 0, 0 erreur ✅ |
| `git apply --reverse --check` vert | joué | OK ✅ |
| sabotage → **16 erreurs** | rejoué par moi | **16** exactement ✅ |
| les 5 témoins neufs rougissent **tous** | rejoué | `pressure:92` `dynamics:58` `stabilize:74` `tilt:90` `colordyn:101` — **5/5**, aux lignes exactes annoncées ✅ |
| restauration → 0 erreur | rejoué | 0 ✅ |
| 11 `Record` préexistants (6 modules + 5 `tools.ts`) | compté | 6 (`colordyn:126` `dynamics:117` `pressure:118` `pressure:128` `stabilize:118` `tilt:122`) + 5 (`tools.ts:123,155,436,655,738`) = **11** ✅ |

**Garde de prémisse** (non demandée, mais sans elle les 5 témoins pourraient être
redondants) : sabotage rejoué **sans** le patch, sur `2506a9a` nu → **11 erreurs**,
et **aucune sur les listes plates**. Les 5 témoins apportent donc bien 5 sites neufs
et non redondants. La prémisse de la tranche est réelle.

**Ordre (mandat §3) — RAS.** Ancien ordre des 5 listes : `pen, paint, tech,
highlight, eraser`. Ordre du littéral `TOUTES` : identique dans les 5 modules.
`Object.keys` sur clefs non numériques rend l'ordre d'insertion (vérifié à
l'exécution : `["pen","paint","tech","highlight","eraser"]`, égal à l'ancienne liste).
Et de toute façon **aucun consommateur ne dépend de l'ordre** — audit site par site,
11 consommateurs au total, tous des `for … of`, aucun index, aucun `.length`,
aucun `[0]`, aucun `indexOf`, aucun `join`. `CLES` n'est exporté par aucun des
5 modules (grep hors-module : vide).

**Comportement (mandat §4) — RAS.** Éléments strictement identiques dans les 5
modules : 5 clefs, ni faute de frappe ni doublon ni membre en trop (le typage
`Record<Cle, true>` l'interdit dans les deux sens). Aucune ligne exécutable
changée hors la dérivation. Chemin pointeur→pixel non traversé.

Le choix de **5 témoins séparés plutôt qu'un partagé** (rapport §2) est le bon et
je ne le re-litige pas : souder les 5 alias supprimerait le degré de liberté qui
justifie leur existence séparée.

---

## 2. CE QUI BLOQUE

### La garde de complétude est elle-même incomplète — et le dépôt affirme le contraire

Le commentaire ajouté **dans les 5 fichiers** dit, en dur :

> « c'est la garde au TYPE de `types.ts` (`OUTILS_SELECTION`, leçon n°80),
> **appliquée à la dernière famille qui ne l'avait pas**. »

C'est faux. Il reste **quatre** listes plates de brosses non gardées, toutes dans
`src/tools.ts`, toutes de la même famille — `tools.ts:285` la rattache lui-même
explicitement aux modules convertis (« même domaine que `CleCourbe`, `CleDyn` et
`CleStab`, chacun déclaré chez lui ») :

| site | forme | ce qu'il pilote |
|---|---|---|
| `tools.ts:287` | `const CLES_PRESET: ClePreset[] = ['pen','paint','tech','highlight','eraser']` | `savePresets()` / `loadPresets()` — **persistance des 4 emplacements de presets par brosse** |
| `tools.ts:1721` | `for (const k of ['pen','paint','tech','highlight'] as BrushKind[])` | `saveTaper()` — **persistance de l'effilage** (taperStart/End/Tip/Lie/tip) |
| `tools.ts:1761` | idem | `loadTaper()` — **relecture de l'effilage** |
| `tools.ts:1140` | idem | construction de la **grille de boutons du popover brosses** |

Les trois derniers sont pires que la liste plate : le `as BrushKind[]` sur un
littéral inline éteint le typage **et** échappe à toute recherche par nom.

**Preuve qu'ils restent muets**, établie et pas déduite :
1. run sans patch : une liste plate ne rougit **jamais** au sabotage (`X[]` accepte
   tout sous-ensemble de `X`) — c'est précisément la raison d'être de B1 ;
2. run avec patch : les 16 erreurs sont nommées une par une ; `tools.ts` rougit à
   `123, 155, 436, 655, 738` — **jamais à 287, 1140, 1721, 1761**.

Donc, après réparation des 16 sites que `tsc` nomme, ces quatre-là restent
silencieusement incomplets.

### Pourquoi c'est bloquant maintenant, et pas un simple parqué

La tranche suivante annoncée est **B2 — 12 brosses**, soit 8 brosses neuves. Le
rapport §3 conclut :

> « ajouter une brosse fait aujourd'hui rougir **16 sites**, tous nommés par le
> compilateur. **C'est la liste de courses de B2, et elle ne peut plus être
> incomplète.** »

Cette phrase est fausse et, contrairement aux deux inexactitudes parquées plus bas,
elle est **opératoire** : elle dit à l'auteur de B2 de suivre `tsc` et de s'arrêter
quand il est vert. S'il le fait, les 8 brosses neuves sortiront **sans bouton dans
le popover** (1140), **sans effilage persisté** (1721/1761) et **sans presets
persistés** (287) — `tsc` vert. C'est mot pour mot le scénario que B1 dit fermer :
« compile, se dessine, et perd ses réglages au rechargement — le défaut ne se voit
qu'après un rechargement, loin du diff qui l'a causé. »

Une garde de complétude dont l'unique livrable est l'exhaustivité, qui couvre 5 des
9 sites de sa propre famille, qui **écrit dans le dépôt** qu'elle les a tous pris, et
dont les 4 sites manqués sont exactement ceux que la tranche suivante va traverser :
je ne peux pas la laisser passer. Le correctif est de la même forme que le reste du
diff, dans un fichier que le commentaire nomme déjà.

**Ce que j'attends pour lever le blocage** — au choix, mais explicitement :
- soit les 4 sites de `tools.ts` sont convertis au même idiome (`CLES_PRESET` par
  témoin ; les 3 littéraux inline `as BrushKind[]` dérivés d'un témoin `BrushKind`
  ou de `Object.keys(BRUSHES)`), et le sabotage rejoué doit alors rendre **20**
  erreurs, pas 16 ;
- soit ils sont laissés en l'état pour une raison assumée, et alors **la phrase
  « la dernière famille qui ne l'avait pas » sort des 5 fichiers** et le rapport
  cesse de présenter les 16 comme une liste de courses complète — avec les 4 sites
  nommés noir sur blanc dans le brief de B2.

---

## 3. [PARQUÉ] — réels, non bloquants

**[PARQUÉ n°1] « les quatre usages sont des `for … of` » — chiffre faux, répété 5 fois.**
Écrit à l'identique dans les 5 commentaires (5 occurrences dans les lignes ajoutées)
et deux fois dans le rapport (§2 « vérifié site par site », §4 « ses quatre lecteurs »).
Comptage réel des consommateurs de `CLES` : `pressure` **3** · `dynamics` **2** ·
`stabilize` **2** · `tilt` **2** · `colordyn` **2**. Aucun module n'en a quatre.
La **conclusion** que le chiffre sert (« aucun lecteur ne dépend de l'ordre ») est
vraie — je l'ai vérifiée moi-même sur les 11 sites. Seul l'inventaire est faux.
Non bloquant : aucun effet à l'exécution. À corriger quand même — c'est un
commentaire permanent qui donne un dénombrement précis jamais compté, et un futur
lecteur le prendra pour un audit fait.

**[PARQUÉ n°2] la réserve §6.2 du rapport décrit un commentaire qui n'existe pas.**
Le rapport écrit : « si quelqu'un remplace un jour le littéral par une valeur
calculée, la garde tombe sans bruit. **Le commentaire le dit à chaque site.** »
Il ne le dit à aucun site : `grep -i calcul` sur les lignes **ajoutées** du patch
rend **0**. Le commentaire explique pourquoi le `as` est sûr (« les clefs de l'objet
SONT l'union »), jamais à quelle condition il cesse de l'être. L'en-tête « LA LISTE
EST DÉRIVÉE D'UN TÉMOIN, PAS ÉCRITE À LA MAIN » va dans ce sens mais ne dit pas
cela. Non bloquant : le danger décrit est réel et lointain. Une phrase à ajouter,
puisque le rapport la facture déjà comme livrée.

---

## 4. Nettoyage

Worktree `wt-gb1` retiré (`git worktree remove --force`), lien `node_modules` retiré,
`git worktree list` ne mentionne plus rien. `types.ts.orig`, `sabotage-tsc.txt` et
`sabotage-sans-patch.txt` laissés au scratchpad comme pièces (aucun dans le dépôt).
Le dépôt n'a jamais été touché : tout s'est passé dans le worktree détaché.
