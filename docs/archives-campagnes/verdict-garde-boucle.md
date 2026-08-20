BLOQUANT: oui

> **Passe 2 (re-vérification du pli du lead).** Le bloquant de la passe 1 est
> **CONFIRMÉ FERMÉ** : `src/tessellate.ts` est correct et vérifié. Ce qui
> bloque encore ne tient plus au moteur — **le banc part ROUGE** (`exit 1`), pour
> deux raisons d'une ligne chacune, toutes deux corrigées et prouvées ci-dessous.
> Le verdict de la passe 1 est conservé en fin de fichier pour la traçabilité.

---

# PASSE 2 — ce que vaut le pli du lead

Vérifié sur l'arbre du dépôt (`src/tessellate.ts` modifié + `bancs/banc-boucle-ronde.mjs`
non suivi), plus un worktree jetable à moi pour les contre-épreuves. Tout sous
jeton. **Aucun fichier du dépôt modifié par moi.** Worktrees retirés.

## ✅ LE BLOQUANT EST FERMÉ

Ma sonde `gb-probe-degenere.mjs`, rejouée sur l'arbre du dépôt : **6/6 OK**.

| entrée | passe 1 (patch d'origine) | pli du lead |
|---|---|---|
| **UN seul point, brosse à fuseau** | **`TypeError`** | **OK — 30 sommets, 78 index** |
| vide · 2 confondus · 2 écartés · F32 1pt · F32 2pt | OK | OK |

Le pli est conforme à la prescription, et pour les bonnes raisons : les lectures
de voisins vivent **dans** le bloc (après `fEcart`/`fCourt`), et le garde compte
`nBrut` — `rawPoints.length` pour un tableau, `(length / 3) | 0` pour un
`Float32Array`, c'est-à-dire **le tableau que les tangentes lisent vraiment**.
Le commentaire cite la preuve au TypeError et explique pourquoi 2 points bruts
ne suffisent pas (les deux tangentes seraient le même segment).

**Et rien d'autre n'a bougé.** Diff de la sortie du banc contre ma passe 1 :
les seules lignes qui changent sont le cas 0 ajouté, les deux intitulés 7 et 8
réécrits, et le cas de coût passé de non-joué à joué. **Aucun chiffre géométrique
n'a bougé d'un caractère** — les tracés ≥ 3 points bruts rendent exactement la
même géométrie, comme annoncé.

Mes deux autres parqués sont pliés aussi : le point 3 du grand commentaire dit
bien « geste BRUT », « boucles de 0,75 à 0,97 (sonde adverse jusqu'à 0,707) » et
« marge d'au moins 0,10 […] pas 0,31 » [PARQUÉ 1 clos] ; les cas 7 et 8 assèrent
désormais leur prémisse au lieu d'un littéral `true` [PARQUÉ 4 clos].

---

## ❌ CE QUI BLOQUE — le banc part ROUGE, et le rouge est un faux

```
29 verts · 1 rouges · 0 NON JOUÉS sur 30 cas          exit=1
✗ ÉCHEC  0 — un POINT POSÉ (1 point, brosse à fuseau) se tessellise sans jeter
      JETTE — ReferenceError: M is not defined
```

**`bancs/banc-boucle-ronde.mjs:422` appelle `M.tessellateStroke(...)`.** Or `M`
n'existe pas au niveau module : c'est le **paramètre** de la fonction
`empreinte(M, pts, opts)` (l. 304). Le cas 0 ne tessellise donc **jamais rien** —
il lève un `ReferenceError`, que son propre `try` attrape, et il imprime
« **JETTE — …** », c'est-à-dire *mot pour mot la formule du vrai plantage qu'il
est censé détecter*. C'est le pire des faux rouges : celui qui ressemble au vrai.
Le cas ajouté pour fermer mon bloquant ne l'exerce pas.

**Correctif d'un mot, joué et prouvé** (arbre jetable, même `src/tessellate.ts`
au sha) : `M.tessellateStroke` → `APRES.tessellateStroke` ⇒
**`✓ 0 — un POINT POSÉ (1 point, brosse à fuseau) se tessellise sans jeter`**.

**Second point, à faire avant le commit :** `package.json` **n'a pas** la ligne
`"banc:boucle-ronde": "node bancs/banc-boucle-ronde.mjs"`. La commande que le
dossier cite partout (`npm run banc:boucle-ronde`) échoue en l'état ; j'ai dû
appeler `node bancs/banc-boucle-ronde.mjs` directement.

Rien d'autre. Ces deux lignes posées, le banc part vert et la boucle est
committable de mon point de vue.

---

## ⚠️ RÉSERVE NEUVE, ET ELLE COMPTE POUR LE DOSSIER DE GATE

**[PARQUÉ 5 — révisé] Le cas de COÛT mesure le RÉPERTOIRE, pas le code.**
La bonne nouvelle d'abord : la machine s'est calmée et le cas s'est **joué**
(il était non-joué en passe 1). La mauvaise : son verdict n'est pas attribuable.

Douze exécutions, deux arbres, **alternées dans le même bloc** et rejouées **dans
les deux ordres** pour écarter un effet de rang :

| ronde | arbre du DÉPÔT | mon worktree |
|---|---|---|
| ordre dépôt→wt, 1 / 2 / 3 | 1,008 · 1,005 · 1,008 | 1,068 · 1,063 · 1,060 |
| ordre wt→dépôt, 1 / 2 / 3 | 1,006 · 1,003 · 1,003 | 1,063 · 1,061 · 1,058 |

Soit **+0,3 à +0,8 %** d'un côté et **+5,8 à +6,8 %** de l'autre — le seuil du cas
est à +3 %, donc **vert d'un côté, rouge de l'autre**, machine calme des deux
(idle 80 à 84 %, load 1 min ~3).

Or **tout ce qui est mesuré est identique au bit** :
- `src/tessellate.ts` : même sha256 (`baaa3632bb6ab584…`) dans les deux arbres ;
- le **bundle `apres` compilé** : même sha256 (`e3631b6e1481d576…`), `diff` vide ;
- le blob `avant` (`git show 2506a9a:src/tessellate.ts`) : même sha dans les deux ;
- `perfect-freehand` de `node_modules` : même sha.

Le détail qui interdit de conclure « c'est la machine » : la version **AVANT**
mesure la même chose dans les deux arbres (~0,0970 ms) ; c'est **APRES seule** qui
ralentit chez moi (0,0975 → 0,1030 ms). Deux bundles identiques, chargés dans le
même processus, alternés — et l'un des deux voit son ratio bouger de six points
selon le répertoire d'où le banc est lancé. **Je n'ai pas le mécanisme**, et je ne
le devine pas.

**Ce qu'il faut en retenir pour le gate :** le « pire médiane 1,010 · le surcoût
est sous le plancher de bruit » du § 8/§ 9 **ne peut pas être présenté à Reda
comme une propriété du code**. Le mien ne le peut pas davantage. Le surcoût réel
est *inconnu*, encadré par ces deux lectures. Ce n'est pas bloquant — le pli du
lead ne touche ni au coût ni au chemin chaud, et la passe 1 avait déjà relevé que
les six passes du § 8 straddlaient zéro — mais l'annonce doit être **retirée ou
requalifiée**, exactement comme le § 8 avait retiré le « +1,7 % » d'avant la
tempête, et pour la même raison : un instrument qui rend deux verdicts opposés
sur les mêmes octets ne certifie rien.

**[PARQUÉ 2 — inchangé, au dossier comme réserve nommée]** Rien dans le banc ne
lie la VALEUR de `PAS_REFERENCE` : mon sabotage `34 → 340` laissait
**28 verts · 0 rouge**. Le cas 2 dérive son pas de la constante lue à la source,
donc il vérifie l'invariant, jamais le nombre.

---

## Conclusion de la passe 2

Le moteur est bon : le plantage du point posé est fermé, proprement et pour les
bonnes raisons, et aucune géométrie n'a bougé. Il reste **deux lignes** avant que
ce soit committable — `APRES` au lieu de `M` au cas 0 (sinon le banc part rouge
sur un faux qui imite le vrai bug), et la ligne de script dans `package.json`.
Les deux sont prouvées ci-dessus. Et **une phrase du dossier est à requalifier**
avant qu'elle n'arrive devant Reda : le coût n'est pas mesuré à +1 %, il n'est
pas mesuré du tout.

---
---

# PASSE 1 — verdict d'origine (conservé pour la traçabilité)

Worktree `wt-garde-boucle` détaché sur HEAD `9a77d30`. Patch appliqué
`--exclude=package.json` + la ligne `banc:boucle-ronde` posée à la main.
**Les deux blobs src reproduisaient au condensat exact**
(`tessellate.ts` = `4d09a3be…`, `banc-boucle-ronde.mjs` = `50aa55f6…`),
`tsc --noEmit` vert, `npm run build` vert (22,1 s).

## LE BLOQUANT D'ORIGINE — la tranche faisait JETER la tessellation sur un tracé d'UN point

Preuve A/B, même sonde, même bundle, deux versions de `src/tessellate.ts` :

| entrée | HEAD `9a77d30` (sans le patch) | avec le patch |
|---|---|---|
| **UN seul point, brosse à fuseau** | **OK — 30 sommets, 78 index** | **`TypeError: Cannot read properties of undefined (reading '0')`** |

Cause : les lectures de voisins (`tessellate.ts:1032-1041`, `rawPoints[1]`)
précédaient de 21 lignes le garde `n >= 3` (l. 1062), lequel comptait de surcroît
les points **lissés** quand les lectures indexaient le tableau **brut**. Sur un
point posé, perfect-freehand fabrique n = 2 et `total ≈ 1,41`, donc
`tStart = 0,57 > 0` : le bloc était entré et lisait `rawPoints[1]`, inexistant.

Chemin réel : `main.ts:13728` (`livePoints = [ingerer(…)]` au pointerdown),
`13753` (`liveDirty = true`), `16150`/`16210` (le ticker tessellise, sans garde de
longueur, `try` sans `catch`). 11 des 16 brosses ont un fuseau.

## Ce qui tenait déjà en passe 1

Les 6 plis de la première garde : (a) en-tête conforme, (b) `mesureSauts`
supprimée et `6d′` prouvée au bit, (c) `6c` assère `porteuses >= 2` (joué : 2),
(d) section temporelle balayée et bornée (pire saut 17,0 pts), (e) `n >= 3`
présent *mais sur la mauvaise grandeur*, (f) aucune prose périmée dans le banc.
Banc rejoué 3 fois : `28 verts · 0 rouge · 1 NON JOUÉ`, identiques au caractère.
Chiffres du dossier reproduits : plume 24,8 → **10,7 %** et 2,48 → **5,71 px**,
filet **0,0 %**, balayage § 7 **0,343 % avant ET après** à r ≈ 3,20.
Porte `?pression=v1` : une seule branche sur le dénominateur, documentée
« instrument de gate, à retirer », cas 10a-d sains.
Sabotages : `PAS_REFERENCE → opts.size` ⇒ 3 rouges ; `fAngle → 0` ⇒ 2 rouges.
Hypothèse à moi **réfutée** : `cos` ne s'effondre pas avec la densité
d'échantillonnage (0,940 à 18 points, 0,707 à 8 — tous au-dessus de la rampe).
