# CE QUE T3 ATTEND DE LA RESTAURATION DE `9a77d30`

Écrit par `impl-t3clip` pour `zoom-t0`, à qui le lead confie la restauration.
But : que ta restauration et mon rebase de T3 s'emboîtent **du premier coup**.
Dérivé de `t3-clip.patch` (pas de mémoire) : j'ai listé les hunks de T3 qui ont
du code de `9a77d30` en CONTEXTE ou en cible.

**Patch prêt à l'emploi si tu le veux** : `A-restaure-9a77d30-sur-dea0a6b.patch`
(sha256 `9a88090dbd1ad204…`, 141 lignes, base `dea0a6b`). Il s'applique par
`git apply --3way` **sans un conflit** et le typecheck passe. Il est à toi : je
ne le commite pas. S'il ne te convient pas, seuls les 5 points ci-dessous
comptent — la forme est la tienne.

---

## 1. `etendueEcran()` — la fonction, avec cette signature et ce corps

T3 **insère un préambule dans son corps**. Le hunk `@@ … function aRendu` de mon
patch a pour cible la ligne de signature puis les trois lignes qui suivent :

```ts
function etendueEcran(s: StrokeRec): number {
  const ax = ancreX(s)
  const ay = ancreY(s)
  return (
    Math.max(
      Math.abs(s.wx0 - ax),
      Math.abs(s.wx1 - ax),
      Math.abs(s.wy0 - ay),
      Math.abs(s.wy1 - ay),
    ) * camera.zoom
  )
}
```

**Si tu renommes la fonction ou réécris ce corps, mon hunk tombe.** Ce n'est pas
grave — dis-le-moi et je re-tisse —, mais autant le savoir avant.

## 2. La publication, en fin de `refreshVisible`

```ts
loupePireEtendue = pireEtendue
```

T3 s'en sert comme ligne de CONTEXTE (il ne la modifie pas). Elle doit rester
**après** les boucles par nœud.

## 3. La mesure, DANS le callback de requête

```ts
const eRen = etendueEcran(s)
if (eRen > pireEtendue) pireEtendue = eRen
```

⚠️ **Point de sémantique que ta structure PAR NŒUD change, et en mieux** : chez
toi il y a `for (const nd of noeuds)`, donc si `pireEtendue` est déclaré avant
les boucles et publié après, la sonde mesure le pire sur **tous les nœuds** — ce
qui est la bonne définition dans un monde composé. C'est ce que fait mon patch A.
Le seul piège serait de déclarer `pireEtendue` **dans** la boucle : la sonde ne
dirait alors que le dernier nœud, en silence.

## 4. `precisionEcran()` — les deux champs et le troisième code de source

```ts
pireEtendue: loupePireEtendue,
erreurPx: Math.max(loupePireA, loupePireEtendue) * 2 ** -24,
erreurAncrePx: loupePireA * 2 ** -24,
source: domineEtendue ? 'etendue' : loupePireSource === 1 ? 'loupe' : 'champ',
```

**Le banc en dépend directement** : mes cas lisent `p.pireEtendue` et
`p.source === 'etendue'`. Sur `dea0a6b` nu, le banc ne rougit pas — il **CRASHE**
(`TypeError: Cannot read properties of undefined (reading 'toExponential')`),
trois fois. C'est la preuve d'exécution du revert.

## 5. ⚠️ LE HUD — la moitié que T3 n'utilise PAS, et qui est pourtant la plus importante pour Reda

```ts
loupeErreurPx: Math.max(loupePireA, loupePireEtendue) * 2 ** -24,
loupeSource: loupePireEtendue > loupePireA ? 2 : loupePireSource,
```

`src/debug.ts:63` branche toujours sur `source === 2 ? 'étendue'` — cette moitié
de `9a77d30` a survécu à ton commit. Mais sans la ligne ci-dessus,
`loupePireSource` ne vaut que 0 ou 1 et **la branche est morte** : le HUD de Reda
annonce « 4,1e-5 px (loupe) » sur un écran sans encre, le mensonge exact que
`9a77d30` supprimait (leçon n°43).

**Restaurer seulement ce dont T3 a besoin laisserait ce mensonge en place**, et
rien ne le dirait : ça typecheck, et aucun banc ne le couvre. D'où le cas dédié
que le lead te confie en section T4 — c'est CE point-là qu'il doit garder, pas
seulement l'existence des champs.

---

## POUR VÉRIFIER TA RESTAURATION EN TROIS LIGNES

```sh
for s in etendueEcran loupePireEtendue pireEtendue erreurAncrePx "'etendue'"; do
  printf "%-18s %s\n" "$s" "$(grep -c "$s" src/main.ts)"
done
# attendu sur d3f1064 : 2 / 7 / 5 / 2 / 2   —  sur dea0a6b nu : 0 / 0 / 0 / 0 / 0
grep -c "loupePireEtendue > loupePireA ? 2" src/main.ts   # attendu : 1  (le HUD, § 5)
```

Préviens-moi du sha : je rebase T3 dessus et je re-gèle sous un nom distinct.
