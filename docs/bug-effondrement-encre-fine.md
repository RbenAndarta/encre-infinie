# BUG MAJEUR — L'ENCRE FINE S'EFFONDRE QUAND LA CAMÉRA S'ÉLOIGNE

**Statut : CORRIGÉ le 2026-09-01 (campagne de finalisation, bloc 1) — voir § 10.**
Le feu vert de Reda a été donné par le GO de la campagne (« l'encre fine
d'abord »).
Session du 2026-09-01 (Opus 5), à partir d'une perte vécue par Reda pendant
une démo. Document concerné : base `encre-doc-dmt95f6bneyjtb`.

> Perte de données RÉELLE et IRRÉVERSIBLE. Ce n'est ni un défaut d'affichage,
> ni un problème de navigation. Le dessin détruit est écrit détruit sur disque.

---

## 1. LE SYMPTÔME, DANS LES MOTS DE REDA

« En créant plusieurs repères j'ai perdu des tracés que j'ai faits sur un
calque avec repère posé, c'est le repère BENLAID », puis : « le contenu du
calque BENLAID n'est pas récupérable ».

Et le geste qu'il désigne lui-même comme responsable — il avait raison :

> « quand on démarre un nouveau canevas on a une surface qui s'affiche et on
> bosse dessus puis si on continue de bosser zoom bosse zoom bosse puis on
> dézoome et **on se décale sur la droite ou plus bas**, puis si je dessine
> dans une autre zone… »

## 2. LA PREUVE (mesurée dans SA base, le 2026-09-01)

Dispersion des origines des traits, par calque :

| calque | traits | zoom de dessin médian | origines **distinctes** | étendue en x |
|---|---|---|---|---|
| DALIA ONE (0) | 60 | ×1 | 60/60 | 5,3×10² |
| FAHIM ONE (7) | 40 | ×99 | 40/40 | 6,9 |
| ANIS ONE (9) | 95 | ×4,8×10⁴ | **89/95** | 1,4×10⁻² |
| **BENLAID ONE (12)** | **97** | **×3,1×10⁷** | **1/97** | **0** |

Les 97 traits du tag BENLAID ont **tous exactement la même origine** : le tag
est empilé en un point unique. La dégradation est **graduelle et strictement
ordonnée par la finesse du dessin** — ANIS, tracé 640× moins fin, ne perd
« que » 6 traits sur 95. C'est la signature d'une perte de précision
numérique, jamais celle d'un effacement.

**Ce qui survit** : la FORME de chaque coup de pinceau (les `points` sont
relatifs à `ox/oy`). **Ce qui est mort** : la position relative entre les
traits d'un même dessin.

## 3. LE MÉCANISME

Trace laissée dans le document : le repère « Repère 10 », posé pendant les
tests, est à **x = −986 165 990** (≈10⁹ unités monde) avec un zoom de
**2,5×10⁻⁷**.

1. Reda dézoome très fort, puis pan très loin, puis dessine là-bas.
2. Le **rebasage d'origine flottante** (`main.ts:18129`, `camera.rebaseIfNeeded`)
   finit par translater tout le monde de la RACINE pour suivre la caméra.
   Les `ox/oy` de tous les traits racine passent à l'ordre de 10⁹.
3. À 10⁹, l'ulp d'un `f64` vaut **2,4×10⁻⁷**. Or un trait de BENLAID mesure
   **3,2×10⁻⁸**, et le tag entier ~10⁻⁶.
   **La grille des nombres devient plus grosse que le dessin.**
   Les 97 origines s'arrondissent toutes sur la même valeur.
4. La boucle de rebasage appelle `persist.markDirty(s.id)` par trait
   (`main.ts:18175`) : l'état écrasé part au disque. **Irréversible.**

## 4. LA CAUSE RACINE

Le rebasage se déclenche sur `|centre| × zoom > 1e12` (`camera.ts`,
`rebaseIfNeeded`). Ce seuil borne l'erreur **à l'écran, pour la caméra** :
`1e12 × 2,2e-16 = 2,2×10⁻⁴ px`. C'est le calcul documenté en tête de
`reperes.ts`, et il est juste — pour ce qu'il couvre.

**Il ne couvre pas l'encre déjà posée.** Le seuil ne connaît que le zoom
COURANT. À un zoom de 2,5×10⁻⁷, il autorise `|centre|` jusqu'à **4×10¹⁸**
sans jamais rien déclencher. Un trait tracé à ×3×10⁷ exige pourtant une
précision relative 10¹⁴ fois meilleure que le pixel du dézoom en cours —
rien dans le code ne le lui dit.

> **La règle manquante, en une phrase : l'origine flottante doit rester près
> de l'encre la plus FINE, pas près de l'œil.**

## 5. LE CORRECTIF PROPOSÉ (non implémenté, à valider par Reda)

1. Borner le rebasage par la finesse du CONTENU : déclencher sur
   `|centre| × drawZoomMax_du_document` au lieu de `|centre| × zoom`, où
   `drawZoomMax` est le plus grand `drawZoom` présent (maintenu à l'ajout
   d'un trait, O(1), hors chemin chaud).
2. Un garde qui REFUSE de s'éloigner au-delà de ce que la précision du
   document supporte — et **qui le dit** (règle UX de Reda : jamais d'état
   sans indicateur ni sortie).
3. Banc de non-régression : poser N traits à `drawZoom` 10⁷, pan à 10⁹, pan
   retour, ASSERTER que les N origines restent distinctes. Le banc échoue
   aujourd'hui.

## 6. FAUSSES PISTES ÉCARTÉES (ne pas les refaire)

- **« Le calque 18 est masqué »** — vrai à un instant (`visible:false`
  persisté) mais SANS RAPPORT avec la perte. Piste morte.
- **« Les repères ne suivent pas le rebasage »** — FAUX. `shiftReperes`
  fonctionne : après rebasage, « BENLAID ONE » est pile sur ses traits.
  L'écart mesuré était un **artefact de méthode** : les repères avaient été
  lus AVANT un rebasage et les traits APRÈS (un rebasage a eu lieu pendant
  l'inspection, déclenché par les tests de Reda en parallèle).
  ⚠️ **Ne jamais comparer deux lectures d'une base VIVANTE prises à des
  instants différents. Une seule transaction, ou rien.**
- **« Le trait noir géant recouvre les calques »** — élucidé par Reda
  lui-même : trait dessiné à petit `drawZoom`, vu de très près. Normal.

## 7. PROBLÈME SECONDAIRE, RÉEL, DISTINCT (à traiter à part)

Le tag blanc du calque 18 (21 traits `#f7f5f0`, ids 292→312) vit dans le
**nœud 3** ; le « Repère 5 » est ancré au **nœud 6**. Deux enfants
DIFFÉRENTS de la racine :

```
nœud 3 : ox = -2⁻²⁰  oy = 0
nœud 6 : ox = 0      oy = -2⁻²⁰
```

`descendre()` (`etage.ts:421`) ancre l'étage enfant sur `ancreDyadique(x)`,
un arrondi sur grille de pas 2⁻²⁰ ; `adopter()` (`etage.ts:204`) ne réutilise
un étage que si `ox` ET `oy` coïncident EXACTEMENT. Deux plongées au même
endroit à l'œil, mais de part et d'autre d'une frontière de cellule,
descendent donc dans deux étages frères — et l'encre née dans l'un est à
2¹² = 4096 unités locales de l'autre. Vu depuis le nœud 6, le tag est à
(−3576, +3896) ; au zoom du Repère 5 (×3,59×10⁷), c'est ~10¹¹ px hors écran.

C'est le mécanisme que le code nomme déjà pour le rechargement (B20, « la
redescente adoptait une chaîne de nœuds SŒURE de celle où l'encre est née »),
mais il frappe ici **en session, en dessinant**.

Piste : à la plongée, adopter l'étage frère existant quand la caméra retombe
dans son voisinage, au lieu d'en créer un nouveau. Et afficher l'étage de
chaque repère dans la liste, pour qu'un écart de référentiel se VOIE.

Pour retrouver le tag du nœud 3 depuis la console :

```js
__encre.camera.allerEtage(3, 520, -200, 1.3, true); __encre.camera.dirty = true
```

## 8. SAUVEGARDE : IL N'Y EN A PAS D'UTILISABLE

Seuls exports `.encre` trouvés : `~/Downloads/encre-2026-08-22-0437.encre` et
`-0439.encre` (+ copie dans `encre-sauvegarde-2026-08-02/encre-exports/`).
Tous du **22/08**. Le tag BENLAID est du **27/08 12:19** (date de pose de son
repère). Le contenu détruit n'est donc pas restaurable.

## 9. MÉTHODE DE MESURE (rejouable)

Onglet neuf sur `http://localhost:5173/?ro=1` — le mode lecture seule de T5a :
`persist.enabled = false`, aucune écriture possible, bandeau explicite. C'est
l'outil qui manquait au protocole d'instrument (une seule transaction
IndexedDB par mesure ; cf. §6).

```js
// dispersion des origines par calque — LE test qui a tout révélé
const db = await new Promise(r => { const q = indexedDB.open('encre-doc-dmt95f6bneyjtb'); q.onsuccess = () => r(q.result) })
const all = await new Promise(r => { const q = db.transaction('strokes','readonly').objectStore('strokes').getAll(); q.onsuccess = () => r(q.result) })
for (const L of [...new Set(all.map(s => s.layerId))]) {
  const g = all.filter(s => s.layerId === L && (s.nd ?? 0) === 0)
  if (!g.length) continue
  const uniq = new Set(g.map(s => s.ox + '|' + s.oy)).size
  console.log(`L${L}: ${uniq}/${g.length} origines distinctes`)
}
```

`uniq < n` = de l'encre a déjà été écrasée. **C'est le détecteur.**

---

## 10. LE CORRECTIF LIVRÉ (2026-09-01, bloc 1 de la campagne de finalisation)

Les trois points du § 5, dans l'ordre, avec ce qui a été mesuré.

1. **La demande séparée de l'exécution.** `camera.rebasePropose()` rend le
   décalage que la caméra voudrait (`{dx, dy}`, ou `null` hors racine / sous
   le seuil) sans rien écrire ; `camera.rebaseAppliquer(dx, dy)` l'exécute.
   `rebaseIfNeeded()` reste comme composition des deux (bancs, sonde
   `__encre.rebaser`). Sans cette séparation, refuser était impossible : la
   caméra avait déjà bougé quand `main.ts` apprenait le décalage.
2. **La garde, au nom de l'encre.** `main.ts` — `rebaseAcceptable(dx, dy)` :
   pour tout trait de racine (effacés compris : ⌘Z les ferait revivre écrasés),
   `max(|ox − dx|, |oy − dy|) × drawZoom ≤ SEUIL_PRECISION_ENCRE = 10¹³`,
   soit 2·10⁻³ px de l'encre à SON zoom de dessin. Balayage O(N) mémorisé une
   seconde (à 1 % près sur la demande, même compte de traits) : jamais un
   balayage par frame. Le seuil est 10× celui de la caméra (10¹²), sans quoi un
   document tracé là où l'on est se verrait refuser tout rebasage à l'instant
   où il le demande (drawZoom = zoom).
3. **Le refus se voit et a une sortie** (règle UX de Reda) : `camera.rebaseRefuse`
   (sonde `__encre.etageCam().rebaseRefuse`), toast une fois « Précision : ton
   encre fine (×10^8) est loin d'ici — le zoom est limité pour la protéger.
   Reviens vers elle : touche f », puis butée de précision dans `zoomAt` :
   `zoom ≤ PRODUIT_MAX_SANS_REBASE / |centre|` avec `10¹⁴` (erreur écran
   2·10⁻² px, invisible), annoncée à son tour (`buteePrecision`). Rien n'est
   écrit : `persist.markDirty` n'est atteint que dans la branche acceptée.

**Banc** : `npm run banc:origines` (`bancs/banc-origines-distinctes.mjs`) —
8 traits à ×10⁸ (1 px d'écart), dézoom à ×10⁴, pose à |centre| = 10⁹
(produit 10¹³ > 10¹²), retour. Arbre nu : **ROUGE**, 8 origines → 2, ox
−6·10⁻⁷ → −10⁹ + 6·10⁻⁷ (la perte de Reda, reproduite). Arbre patché :
**VERT**, origines bit-identiques au retour, refus levé et toast vu.
Contre-preuve permanente : la porte `?rebase=brut` (rite aveugle d'avant)
doit faire s'effondrer les origines — elle le fait (2/8).

**Ce que la garde `hot-path-guard` a corrigé avant le commit** (8 points,
première passe) : seul le REFUS est mémorisé (une acceptation périmée
exécuterait le rite : transformation de sélection, ⌘Z ou import à effectif
constant échappaient à la clef) ; un balayage par seconde au plus, jamais
pendant un geste (le bloc du rite est sous la même condition que
`camera.update`) ; demande sans allocation (`rebaseDemande` → champs) et
refusée quand l'offset rendu est sous le pixel écran (la cible franchit le
seuil avant la pose rendue pendant un voyage : le rite s'exécutait pour un
offset nul, `markDirty` sur chaque trait à chaque frame — gâchis antérieur à
la tranche) ; latches par épisode et hystérésis /2 sur `produitRebase`
(un toast par épisode, pas par front). Résidu nommé dans `camera.ts` : les
poses ABSOLUES (`set tzoom`, `restaurerPose`, `allerEtage`, `fitTo`) ne
passent pas par la butée de précision — une caméra ainsi posée au-delà de
10¹⁴ tremble sans rien détruire.

**Arbitrage laissé à Reda** (garde, note finale) : le veto est GLOBAL — un
seul trait fin lointain plafonne le zoom de tout le document à
`10¹⁴ / |centre|` ; la sortie `f` (cadrer l'encre) rend le rite acceptable
dès que la caméra est revenue sur l'encre, mais rien ne le répare si l'encre
est en deux amas très éloignés tracés très fin. La vraie réponse est la
tranche « rebasage PAR NŒUD » (l'encre fine dans son étage), nommée par
`camera.ts`.

**Ce que ça ne fait pas** : ça ne rend pas l'encre déjà écrasée ; ça ne
déplace pas l'encre fine dans un étage propre (le « rebasage PAR NŒUD »
reste la tranche nommée par `camera.ts`) ; et un téléport (repère, import)
posé au-delà de 10¹⁴ de produit donne une caméra qui tremble sans rien
détruire — le rite y est refusé aussi, seule la butée de `zoomAt` ne s'y
applique pas.
