# PHASE 2, T1 — LA CAMÉRA COMPOSÉE (rapport AU FIL DE L'EAU)

Worktree `wt-p2t1` sur `2506a9a`. **Ce rapport s'écrit pendant le travail** :
les sections datées sont acquises, la dernière dit où j'en suis.

⚠️ **Charge machine à l'arrivée : 6,84 en 1 min, 59,6 en 5 min.** J'ai codé
sans mesurer jusqu'à ce qu'elle retombe, et chaque relevé ci-dessous porte
l'`uptime` de son instant (1,7 à 3,3).

---

## ÉTAPE 0 — UNE QUESTION DE CONCEPTION POSÉE AVANT D'ÉCRIRE ✅

*(en attente d'arbitrage du lead)*

Relecture du § 6.3-6.5 et du T0 (`etage.ts`, que j'avais écrit). **Un fait
change la taille de la tranche** : en T1 tous les traits restent au nœud 0 et le
garde-fou est `log₂ zoomₐ ≤ 48`. Or une descente d'un étage (E = 32) atterrit à
un zoom local dans [1, 2), soit `log₂ zoomₐ ≈ 32-33` depuis le nœud 0 —
**très en dessous de 48, donc `vue(0).zoom` est un f64 ordinaire et fini**.

**En T1, `vue(0).zoom` EST numériquement ce que `camera.zoom` valait**, et
comme tout objet est au nœud 0, chaque consommateur de classe A demande
exactement `vue(0)`. D'où deux routes :

| | périmètre | ce que ça coûte |
|---|---|---|
| **(a) la lettre** — câbler `vue(nd)` aux 3 sites | `camera.ts` + `main.ts` + `chunkfield.ts` | on écrit et on teste un chemin dont `nd` vaut **toujours 0** en T1 |
| **(b) la caméra composée** — état interne `(node, x, y, zoom local)`, `camera.x/y/zoom` = la vue depuis le nœud 0 | `camera.ts` seul (+ HUD et sonde) | refactor interne de 520 l., risque concentré dans MON fichier |

**Ma recommandation : (b)** — le neutre devient *prouvable* au lieu d'être
vérifié site par site, on n'écrit pas un chemin `nd ≠ 0` que rien n'exerce
(n°58), et `main.ts`/`chunkfield.ts` restent hors de portée des autres fronts.

## ÉTAPE 1 — LE BANC DE NEUTRALITÉ, ET SA LIGNE DE BASE ✅

*(acquis — la ligne de base est prise sur le build NON MODIFIÉ, tant qu'il l'est
encore : c'est la seule fenêtre où elle est capturable)*

Le banc doit prouver que **la bascule est invisible** au zoom ordinaire, dans
les quatre régimes. Il a deux instruments, et aucun n'est déductible de l'autre :

- **l'IMAGE**, par l'EXPORT (`exporter({cadre:'vue'})`) et jamais par
  `extract.pixels` sur le stage — l'écran porte l'interface, et l'anneau du
  curseur de gomme m'a fait accuser à tort un correctif il y a quelques heures ;
- **les BITS de la caméra** — `x`, `y`, `zoom`, `tx`, `ty`, `tzoom` lus en
  hexadécimal IEEE, jamais en décimal : un `toFixed` masquerait exactement les
  derniers bits que cette tranche pourrait faire bouger.

### ⚠️ TROIS DÉFAUTS DE MON PROPRE BANC, TROUVÉS PAR LA LIGNE DE BASE

Aucun n'aurait été visible sans elle, et les trois sont de la même famille — un
banc qui croit mesurer ce qu'il ne mesure pas :

1. **Trois régimes rendaient la MÊME empreinte.** `direct`, `composite` et
   `legacy` donnaient `1388/5634a19` à l'identique : rien ne prouvait que les
   régimes étaient seulement ENGAGÉS. Un banc qui aurait joué quatre fois le
   chemin direct se serait déclaré vert. **Chaque régime a maintenant sa
   PRÉMISSE mesurée** — `composite: true` · `mounted ≥ 1` (le trait vit sur un
   mesh individuel) · `farMode: true`.
2. **La fenêtre SATURE dès `z8`.** Elle rend alors `72541 px`, c'est-à-dire ses
   301 × 241 pixels : entièrement dans l'encre, et `z64` comme `z1024` rendent
   la même empreinte `5b9bdcfb`. Une fenêtre saturée ne dit plus rien — c'est le
   défaut qu'une garde adverse a trouvé dans mon banc de la gomme ce matin. La
   liste s'arrête donc à **`z4`, dernier zoom qui discrimine** (65 % de
   remplissage) ; le zoom profond est couvert par l'autre instrument, les bits,
   que rien ne sature.
3. **`farMode` ne tenait PAS pendant son propre balayage.** Je vérifiais la
   prémisse une fois à `z = 0,05` puis balayais de 0,25 à 8 — où le régime était
   déjà retombé : le banc annonçait « farMode » et mesurait le chemin ordinaire.
   Chaque régime balaie désormais SES zooms, et **la prémisse est relue à
   CHACUN**. Borne mesurée, pas choisie : **à `z = 0,1` la planche dense rend
   déjà `farMode: false`**, donc la liste est `[0,02 · 0,05]`.

### LA LIGNE DE BASE — `2506a9a` nu

Prémisses tenues à **chaque** zoom de **chaque** régime.

| régime | empreintes d'image |
|---|---|
| direct | z0,25 `1388/5634a19` · z0,5 `5074/bc6f49a` · z1 `11438/dd9c8898` · z2 `23478/e2d11630` · z4 `46956/79611375` |
| composite | **identiques à direct** (le calque ajouté est vide : l'image ne doit pas bouger, seul le CHEMIN change — et c'est la prémisse qui le prouve) |
| legacy | **identiques à direct** |
| farMode | z0,02 `262/6b8bbce8` · z0,05 `28/146fca70` |

Plus 8 relevés de bits par régime (2 pour farMode), de `z0,25` à `z1e9`.

## ÉTAPE 2 — `camera.ts`, ROUTE (b) ✅

*(acquis — route (b) validée par le lead)*

### Ce qui est écrit

- **La pose LOCALE devient l'état autoritaire** : `_x _y _z _tx _ty _tz`, en
  unités du nœud courant. Les 51 usages internes sont renommés mécaniquement.
- **`x y zoom tx ty tzoom` deviennent des ACCESSEURS** qui composent jusqu'à la
  racine. **Quand `node === 0` la chaîne est vide et ils rendent le champ tel
  quel** — sans une opération flottante, donc au bit. C'est ce qui rend le
  neutre prouvable par construction au lieu de vérifiable site par site.
- **Les six SETTERS ramènent à la racine.** Les écrivains externes (`fitMemo`,
  restauration de caméra, repères, rejeu, export, sondes) restaurent tous une
  pose ABSOLUE en unités de racine — en T1 il n'en existe pas d'autre. Écrire
  une telle pose sans remettre `node` à 0 laisserait la caméra prétendre être à
  un étage dont elle ne porte plus les coordonnées.
- **`node`, `bascules`, `profondeur()`**, la `TableNoeuds`, et la bascule
  descente/montée déléguée à `descendre`/`monter` du T0.
- **Le garde-fou `log₂ zoomₐ ≤ 48`** conditionne la descente.

### TROIS DÉFAUTS TROUVÉS EN COURS DE ROUTE, DONT UN QUI TUAIT LA TRANCHE

1. ⚠️ **LA BASCULE ÉTAIT MORT-NÉE.** Je l'avais placée en FIN d'`update()`,
   ce qui semblait le bon endroit (« après que la pose a convergé »). Elle n'a
   **jamais** été atteinte : `update` sort tôt dès que la pose est stabilisée,
   et `zoomAtDirect` — le chemin du pincement et de toutes les sondes — pose
   justement `x = tx`. **Mesuré : zoom local porté à 5·10⁹, au-dessus de 2³², et
   `bascules` restait à 0.** Rien à l'écran ne l'aurait dit : une bascule est
   invisible par construction. **Seul le compteur exposé pouvait le montrer** —
   c'est exactement pourquoi il existe, et c'est `f9b7305` évité de justesse.
   Elle tourne désormais à chaque frame, après la glisse et avant tout
   court-circuit.
2. ⚠️ **LA BUTÉE AURAIT ÉTÉ MISE HORS SERVICE PAR LE PREMIER PLONGEON.**
   `zoomAt` comparait `nz` — le zoom LOCAL — à `plafondZoom`/`MAX_ZOOM`, qui
   sont des grandeurs de la RACINE. Après une descente, `nz` est divisé par 2³²
   et ne dépasse plus jamais le plafond. La comparaison porte maintenant sur le
   TOTAL composé. (Point d'attention n°2 du lead — il avait raison de le
   nommer.)
3. ⚠️ **`fitTo` écrivait des coordonnées MONDE dans des champs LOCAUX.** Il vise
   une pose absolue : il ramène donc à la racine avant d'écrire, comme les six
   setters. Sans ça, « Ajuster » aurait envoyé le document 2³² fois trop loin
   après le premier plongeon.

Dans les trois cas, `facteurRacine === 1` à la racine : les expressions
retombent au bit sur celles d'avant la tranche.

### LES MESURES

**LE NEUTRE — 173 comparaisons, 0 écart**, contre la ligne de base de
`2506a9a` : 4 régimes × (5 empreintes d'image + 8 relevés de bits), prémisses
tenues à chaque zoom. Et `node === 0` partout dans le domaine ordinaire, jusqu'à
`z = 1e9` inclus (2³² ≈ 4,29·10⁹ n'est pas atteint).

**LA BASCULE A LIEU, ET AU BON ENDROIT** :

| zoom total visé | node | bascules | log₂ | butée |
|---|---|---|---|---|
| 4·10⁹ *(sous 2³²)* | **0** | 0 | 31,90 | non |
| **5·10⁹** *(au-dessus)* | **1** | **1** | 32,22 | non |
| 2·10¹⁰ | 1 | 1 | 34,22 | non |
| 10¹¹ | 1 | 1 | 36,54 | non |
| **10¹²** | 1 | 1 | 36,54 | **OUI** — clampé à 10¹¹ |

Le zoom TOTAL reste juste à chaque palier (la composition marche), et **la butée
tire encore APRÈS la bascule** — c'est la vérification du point n°2.

**L'HYSTÉRÉSIS, EN CRANS** (un cran = ×1,3) :

- atterrissage après descente : zoom local **1,1278** — dans la bande [1, 2)
  annoncée par la conception ;
- **remontée : 12 crans** consécutifs ;
- **re-descente : 12 crans** consécutifs.

⟹ **pire cas du cycle mesuré : 12 crans**, contre les **≥ 11 annoncés**. La
conception tient, et elle est maintenant mesurée au lieu d'être raisonnée.

## ÉTAPE 3 — LE HUD : une question que je n'avais pas prévue

⚠️ **Le HUD n'est pas dans `main.ts`, il est dans `src/debug.ts`**
(`formatZoom`, l. 9, et la ligne `zoom ×…` l. 188). Le lead m'a réservé
`main.ts` pour « la ligne HUD profondeur composée + la sonde » ; la sonde y est
(`__encre.etageCam()`), **le HUD demanderait `debug.ts`, que je n'ai pas**.

Je ne l'écris pas. La sonde suffit au banc, et le HUD est cosmétique pour T1 —
mais c'est au lead de dire s'il me réserve `debug.ts` ou s'il verse la ligne
ailleurs.

---

## Étape 4 — la ligne HUD (débloquée : `debug.ts` réservé le 18/08)

`src/debug.ts` : un formateur `formatEtage` + quatre champs à `DebugFrameInfo` +
une ligne insérée JUSTE SOUS `zoom ×…` (la ligne existante n'est pas touchée —
elle reste bit-pour-bit celle d'avant).

```
étage      2 · zoom local ×1.13 · total 2^65.2 · 3 bascules
```

Quatre choix, chacun pour une raison nommée dans le code :

- **deux zooms côte à côte, étiquetés.** `zoom ×` (au-dessus) est en unités de
  la RACINE ; `zoom local ×` est dans le référentiel de l'étage. Sans étiquette,
  le « ×1,13 » d'un plongeon profond se relit « je suis à peine zoomé » (n°50).
- **le total en `2^n`, pas en `×`.** Un exposant s'additionne et ne sature
  jamais ; le nombre finit par déborder en profondeur.
- **`0 (racine)`** plutôt que `0` seul : l'état neutre se nomme.
- **le compteur de bascules.** Aucune décision ne le lit. Il existe parce qu'une
  bascule est invisible PAR CONSTRUCTION : sans lui, « elle n'a pas basculé » et
  « elle a basculé sans rien changer » sont le même écran — et un compteur qui
  grimpe main immobile, c'est l'hystérésis qui lâche (n°33), que rien d'autre
  ne peut montrer.

Coût par frame : `camera.profondeur()` appelé UNE fois dans le ticker (un petit
objet, dans une fonction qui en construit déjà un). Recopier son arithmétique
dans main.ts aurait fait un jumeau qui dérive (n°66). Aucune chaîne n'est formée
tant que l'overlay est fermé (`frame()` sort à sa première ligne).

## Étape 5 — rebasage × bascule : la grandeur que lit le seuil

**Réponse à la question du lead** : le seuil lit `|centre| × zoom` sur les
champs **LOCAUX** — et c'est juste **uniquement grâce au refus** placé au-dessus
(`if (this.node !== 0) return null`). Hors racine, ces champs ne sont pas des
unités de racine ; le seuil les lirait depuis l'ancre du NŒUD au lieu de
l'origine du monde, et l'offset rendu serait soustrait d'origines de traits en
unités de racine → 2³² d'erreur. Le refus n'est donc pas une prudence : c'est ce
qui rend la formule correcte.

**Et le refus ne cache rien** — chiffré, pas supposé : au sortir d'une descente,
`|centre|` local vaut au plus `2^-(Q+1) · 2^E ≈ 2·10³` (l'ancre dyadique est
sous la caméra) et le zoom local est dans [1, 2) → produit ≈ 4·10³, contre un
seuil de 10¹². Le produit croît ensuite d'environ **1 par pixel écran parcouru**,
donc atteindre le seuil sans changer d'étage demanderait 10¹² px de pan.

Deux ajouts d'instrument, pour que ce ne soit pas une affirmation :

- `camera.produitRebase` (getter) — **la** formule, lue par la décision ET par
  la sonde. `rebaseIfNeeded` l'appelle au lieu de recalculer (n°66).
- `camera.seuilRebase` — le seuil annoncé par le code, pas recopié dans le banc.
- tous deux versés dans `__encre.etageCam()`.

**Pourquoi il fallait exposer le produit** : `rebaseIfNeeded` rend `null` de
DEUX façons — « refusé hors racine » et « rien à faire ». Un cas qui ne lit que
le `null` ne les distingue pas ; il passerait au vert sur un seuil jamais
atteint en croyant prouver le refus (n°117). Le banc lit maintenant le produit
et le seuil.

### Les cas ajoutés

**Cas 7 — le croisement**, cinq assertions :
1. témoin POSITIF à la racine : `rebaser()` mord toujours (un `node` resté non
   nul par accident éteindrait TOUT le rebasage de la session sans symptôme) ;
2. le produit surveillé reste dans son unité après la bascule — **et cette
   assertion est falsifiable par la version fausse** : composer la coordonnée
   locale avec le zoom TOTAL (le glissement d'unité exact de la butée n°2)
   rendrait ≈ 1,2·10¹³, au-dessus du seuil, donc rouge ;
3. pan LONG **à l'étage** (120 × 400×250 px) : `rebaseIfNeeded` rend null ET le
   produit est resté sous le seuil ;
4. le pan seul ne fait basculer personne (bascules et node inchangés) ;
5. aller-retour à l'étage puis remontée : le dessin revient au même pixel ; et
   une fois remonté, le rebasage REMORD (le refus tient à l'étage, pas à un
   interrupteur resté baissé).

**Cas 8 — chaque écrivain, des deux côtés.** Une `batterie()` de 8 contrats
écrits en **px d'écran** — la seule unité que la racine et l'étage partagent —
jouée à zoom 1 (node 0) puis à 6·10⁹ (node 1) : `panDirect`, `panBy` (après
convergence du lissage), `zoomAtDirect`, `zoomAt` (après convergence),
`setAngleAround`, l'aller-retour `screenToWorld∘worldToScreen` sur 4 coins,
`viewWorldBounds` (contient le centre de sa propre vue), `stopGlide`. Tolérance
annoncée : 0,05 px. Plus une prémisse (« la seconde passe est bien à un étage,
sinon on compare la racine à elle-même »), plus la vérification qu'aucun d'eux
n'a ramené la caméra à la racine en chemin — et le cas de `fitTo`, qui LUI
ramène à 0 et dont c'est le contrat (pose absolue), dit au lieu d'être tu.

## Étape 6 — le 4ᵉ défaut de la famille : les fonctions-frontière lisaient le local

**Trouvé par le cas qui n'existait pas.** Tous mes cas mesuraient un pixel APRÈS
la remontée à la racine ; aucun ne regardait ce que la caméra rend PENDANT le
séjour à l'étage. En écrivant « chaque écrivain des deux côtés » (demande du
lead), j'ai dû écrire ce cas — et il tombe.

`screenToWorld`, `worldToScreenX/Y`, `screenVecToWorld`, `viewWorldBounds`,
`viewQuad`, `setAngleAround` lisaient encore `_x/_y/_z` (LOCAL) alors que le
document est en unités de RACINE. À un étage : le culling interroge l'index avec
un cadre exprimé dans le mauvais référentiel, ne trouve rien, l'écran se vide.

**Pourquoi rien ne le disait** : ces lecteurs étaient faux **entre eux de façon
cohérente**. `worldToScreen(screenToWorld(p))` boucle parfaitement en local ;
`viewWorldBounds` contient bien le `screenToWorld` du centre. Mon cas 8 testait
exactement ces aller-retours — il passait au vert en étant aveugle. C'est le
motif du cas infalsifiable, une deuxième fois dans la même tranche.

**La correction** : les frontières lisent les accesseurs composés (à `node === 0`
ils rendent le champ local mot pour mot → neutre bit-identique) ; les accesseurs
sont hissés en tête de `worldToScreenX/Y` (elles tournent par chunk et par
frame) ; `setAngleAround` reçoit un point du MONDE, donc `racine()` d'abord,
comme `fitTo`.

**Et la règle est écrite UNE fois** en tête de classe, parce que c'est le 4ᵉ
défaut du même motif (butée, `fitTo`, puis ces six) :
- arithmétique interne (deltas, ancres dérivées de la pose) → champs LOCAUX ;
  y composer serait FAUX (`dPx/zoomLocal` en unités de nœud **est**
  `dPx/zoomTotal` en unités de racine) ;
- frontières (elles rendent ou reçoivent du MONDE) → accesseurs composés ;
- écrivains de pose ABSOLUE → `racine()` d'abord ;
- comparaisons à une borne de racine → grandeur TOTALE.

Avec une note explicite : **la précision ne vient PAS de là en T1**. Composer
jusqu'à la racine rend exactement l'arithmétique d'avant la tranche ; le gain de
précision est en T2, quand les traits porteront leur `nd`. Le ré-ancrage de la
phase 1 tient la précision d'ici là.

### Cas 9 — la vérité du document, lue depuis l'étage

Quatre assertions, chacune fausse avant le correctif :
1. prémisse : on mesure bien pendant le séjour (`node ≠ 0`) ;
2. un point de `strokes[]` tombe sous le centre de l'écran à 2 px près, et
   `screenToWorld` rend ce même point ;
3. **contrôle d'unité** : `(x1−x0) × zoomTotal` = la largeur de la fenêtre
   (avec le zoom local il rendrait 2³² fois plus) ;
4. **le bout de la chaîne, le rendu** : à ce zoom la fenêtre est forcément
   SATURÉE, et c'est la bonne polarité — saturée d'ENCRE si le culling trouve
   le trait, saturée de PAPIER s'il ne le trouve plus. Seuil ≥ 90 % d'encre.

### Trois KO qui étaient des défauts de BANC, pas de caméra

- `stopGlide` : j'avais inventé son contrat (« la cible rejoint la valeur
  rendue »). Il annule la VITESSE d'inertie, rien d'autre. Le banc mesure
  maintenant ça : après l'arrêt, la caméra n'avance plus toute seule.
- `panBy` / `zoomAt` : j'attendais 400-500 ms. Le lissage n'a pas de durée
  garantie — il SNAPPE sous 0,01 px écran. Reste mesuré : 0,12 px. Le banc
  attend maintenant l'ÉVÉNEMENT (`x === tx && zoom === tzoom`), pas une durée.
- `fitTo` : n'écrit que la CIBLE. Je mesurais la pose d'AVANT (3,5·10¹² px).

## Étape 7 — la composition allouait par appel (trouvé en relisant mon correctif)

Conséquence du correctif précédent : `worldToScreenX/Y` appellent maintenant les
accesseurs, et elles tournent **par chunk et par frame**. La composition
`local → racine` rendait un couple `[x, y]` — donc **deux allocations par appel**
dès qu'on est à un étage. De la pression GC dans le chemin pointeur→pixel,
exactement là où la tranche promet d'être invisible.

`composer(lx, ly)` écrit désormais dans `_cx/_cy` et ne rend rien. À `node === 0`
les accesseurs sortent avant tout appel : le neutre reste un test, pas une
composition.

Note écrite dans le code : `_cx/_cy` ne sont pas un état au sens de la classe
n°49 — pas de cycle de vie, pas de branche qui les monte ou les démonte, écrits
puis lus dans la même expression, sans rappel intercalé.

## Journal de charge (jeton de mesure)

Les mesures sont bloquées, pas le code. Relevé : 5,1 → 77 → 6,1 → 5,2 → 19 →
112 → 212 → 333 → 405. Le pilote (`p2t1-run.sh`) attend < 6 **avant chaque
banc** et écrit la charge à côté de chaque résultat, pour qu'aucun rouge ne soit
à nouveau inattribuable. Rien ne sera annoncé vert sans une passe sous jeton.

## Deux propriétés à dire, pas à taire

**1. Le garde-fou `log₂ zoomₐ ≤ 48` n'est exercé par AUCUNE entrée atteignable
en T1** — et je préfère le dire que le compter comme prouvé. Déroulé : la
première descente a lieu à `log₂ = 32` (le garde-fou passe) ; la seconde
exigerait `log₂ = 64`, or `MAX_ZOOM = 1e15` (log₂ ≈ 49,8) clampe avant, et sur
un document encré la butée mord bien plus tôt (plafond mesuré 10¹¹, log₂ ≈ 36,5).
**Conséquence utile** : en T1 `node ∈ {0, 1}`, donc Δ ≤ 1 — exactement ce que le
commentaire de la tranche annonce, mais par la BUTÉE, pas par le garde-fou. Le
garde-fou devient porteur quand le plafond montera (T2/T3) ; c'est là qu'il
faudra un cas. Aucun banc ne peut l'atteindre aujourd'hui : `MAX_ZOOM` est une
constante de module.

**2. `basculer()` fait AU PLUS une bascule par frame.** Un pincement qui
franchirait deux étages d'un coup prendrait deux frames. Sans effet visible (le
zoom rendu est celui du lissage), et à re-regarder si le plafond monte.

## Étape 8 — cas 10 : l'invisibilité AU BIT (et non au pixel)

Les cas 6 et 7 ne prouvaient que « le dessin revient au même pixel » — plus
faible que ce que la tranche promet, et une composition à peu près juste y
passerait. L'exactitude est pourtant démontrable :

- un zoom ancré au CENTRE EXACT de la fenêtre laisse `ax = ay = 0`, donc
  `zoomAt` écrit `_tx = wx` : la position ne bouge pas d'un bit ;
- la descente calcule `(x − ox) · 2³²` avec `ox` DYADIQUE, et recompose par
  `ox + x · 2⁻³²` — soustraction de voisins puis puissances de deux, deux
  opérations EXACTES en f64.

Donc le point du monde sous le centre de l'écran doit traverser la bascule
**octet pour octet**. Le banc le lit en hexadécimal IEEE. Un arrondi de
composition se voit là, et nulle part ailleurs. 29 cas au total.

## Incident — le worktree supprimé sous moi

`wt-p2t1` a été SUPPRIMÉ pendant le travail (git : « prunable »). Rien de perdu :
c'est précisément ce que le protocole achète en figeant patch + blobs.
Reconstruction VÉRIFIÉE : `wt-p2t1b` à `2506a9a`, `p2t1.patch` appliqué
(`--check` puis apply), les 5 fichiers comparés **octet à octet** aux blobs →
identiques, `node_modules` cloné en APFS depuis un worktree du même commit,
**typecheck vert** sur l'arbre reconstruit.

---

## LA RÈGLE (à vérifier site par site par la garde, et à emporter en T2)

Qui a le droit de lire `_x/_y/_z` — quatre lignes, écrites en tête de classe
`Camera` **et ici**, parce que c'est elle qui a produit cinq défauts et que
c'est elle qui protégera T2 :

| catégorie | référentiel | sites | pourquoi |
|---|---|---|---|
| **arithmétique interne** (deltas, ancres dérivées de la pose) | champs **LOCAUX** | `panBy`, `panDirect`, `zoomAt`, `zoomAtDirect`, `update`, `startGlide` | `dPx / zoomLocal` en unités de nœud **est** `dPx / zoomTotal` en unités de racine — y composer serait FAUX |
| **frontières** (rendent ou reçoivent du MONDE) | accesseurs **COMPOSÉS** | `screenToWorld`, `worldToScreenX/Y`, `screenVecToWorld`, `viewWorldBounds`, `viewQuad`, `worldRectToScreen` | le document est en unités de RACINE ; lire un champ local mélangerait deux référentiels dans une même soustraction (n°50) |
| **écrivains de pose ABSOLUE** | `racine()` **d'abord** | les 6 setters, `fitTo`, `setAngleAround` | on leur donne un point du monde ; ils ne peuvent pas l'écrire dans un champ de nœud |
| **comparaisons à une borne de racine** | grandeur **TOTALE** | butée de `zoomAt` (`plafondZoom`, `MAX_ZOOM`) ; seuil de `rebaseIfNeeded` | une borne de racine contre un zoom local est hors service dès le premier plongeon — et `rebaseIfNeeded` s'y soustrait en REFUSANT hors racine |

Le motif commun des cinq défauts : **des lecteurs faux entre eux de façon
COHÉRENTE**. Tous les aller-retours écran↔monde bouclaient parfaitement pendant
que l'écran se serait vidé à l'étage. D'où la contre-mesure de méthode : un cas
qui mesure **pendant** le séjour à l'étage, et non après la remontée.

---

## Étape 9 — les deux bloquants de la garde de lecture, pliés

### B1 — le neutre n'était mesuré par personne

La garde a raison, et en creusant j'ai trouvé pire : `capture-etage.mjs`
**importait** `banc-etage.mjs`, qui exécute `await jouer(...)` au chargement — la
capture rejouait donc le banc entier avant de capturer, et son JSON partait sur
stdout sans lecteur.

Refait : la capture est repliée DANS le banc derrière `--capture`, et
`capture-etage.mjs` est supprimé.

- `npm run banc:capture-etage` sur l'arbre **nu** → écrit
  `bancs/ligne-de-base-etage.json` ;
- `npm run banc:etage` sur l'arbre patché → **relit** ce fichier et le diffe,
  champ par champ, dans les 4 régimes ;
- **une seule fonction** (`releverLes4`) relève les deux côtés : deux balayages
  écrits séparément auraient dérivé, et la comparaison aurait porté sur la
  différence des deux CODES et non des deux builds (n°66) ;
- le témoin enregistre son identité — commit ET propreté de `src`. La prémisse
  crie si le fichier manque, si le commit n'est pas la base, ou si `src` était
  modifié au relevé (un témoin pris sur l'arbre patché comparerait le build à
  lui-même) ;
- propreté sur `src` **seul**, pas `bancs` : l'instrument doit forcément être
  présent des deux côtés (le banc n'existe pas sur le commit de base). Un
  critère inatteignable n'est pas un critère ;
- le seul écart admis est `node`, `'absent'` → 0. Tout le reste — empreintes,
  comptes de pixels, six champs de caméra en hexadécimal IEEE, états de régime
  — doit être identique ;
- l'ancien § 2 tautologique est retitré « **le mécanisme d'étage DORT** dans le
  domaine ordinaire », avec un commentaire disant qu'il ne parle pas du neutre.

### B2 — cas 7(e) s'auto-satisfaisait

`rebaser()` écrit par les setters, qui appellent `racine()` en tête : `node`
était remis à 0 **avant** que `rebaseIfNeeded` ne tourne, et l'évidence était lue
après. La remontée vient maintenant de la **bascule** : on lit `node` AVANT, on
dézoome, on relit (`node ≠ 0 → 0` **et** un compteur de bascules incrémenté —
c'est lui qui prouve que c'est la bascule et non un setter), et seulement
ensuite on appelle la sonde.

### Parqués pris

- **P4** — deux comptes faux corrigés (« QUATRE défauts » → cinq ; « Douze
  fonctions » retiré).
- **P3, à moitié** — mémo de profondeur + facteur **clé sur `node`**, donc
  auto-invalidante : la clé EST l'état, il n'y a pas d'invalidation à oublier
  (n°49). Je n'ai PAS mémoïsé la composition des origines : sa forme fermée
  ferait UN arrondi au lieu de `d`, ce qui change le dernier bit dès la
  profondeur 2 — inatteignable en T1 (`node ∈ {0, 1}`), mais je ne change pas
  une sémantique d'exactitude pour un gain qui n'existe pas encore.
- **P2** — la contre-preuve qui redisait le défaut est remplacée par une qui
  **sabote l'instrument** : on plonge pour que le nœud 1 existe, on remonte, puis
  on ment à la caméra (`node = 1` sur une pose de racine — exactement le 4ᵉ
  défaut) et on vérifie que la chaîne frontière→rendu le VOIT. Plus un cas qui
  vérifie que la caméra est rendue intacte après le sabotage.

### P1 — noté, non corrigé, et je dis pourquoi

La garde a raison sur la grandeur : `produitRebase` est LOCAL et repart de ≈ 0 à
chaque descente (l'ancre dyadique est sous la caméra) — il est petit **par
construction**, pas par mérite. La grandeur qui gouverne la précision est la
**composée**. Son inoffensivité est chiffrée par la garde et je la reprends :
l'erreur d'écran vaut `produitComposé · 2⁻⁵²`, donc ≈ 4,5·10¹⁵ px de pan **à un
seul étage** pour 1 px d'erreur. Le refus est donc sain ; c'est ma prose et ma
mesure qui portaient sur la mauvaise grandeur. Non corrigé dans ce diff : ce
serait une mesure de plus sur une grandeur qui ne peut pas rougir en T1, et le
bon moment est T2, quand le document vivra à plusieurs étages.

---

# GELÉ — P2-T1, résultats finaux

`p2t1.patch` · 2 500 l. · `sha256 5cc563b3c7116d8e89f2717f6283759abfb75940a040330401182acbb210a5e0`
base `2506a9a` · `tsc --noEmit` exit 0 · `chunkfield.ts` intouché.

| banc | résultat | idle |
|---|---|---|
| **banc étage** | **33 OK · 0 KO · 2 CP · 0 ratée** | 82→85 % |
| ├ NEUTRE vs témoin, 4 régimes | **327 comparaisons · 0 écart** (99/99/99/30) | |
| └ rendu profond vs témoin | **72541 → 72541 px** à 10⁹ (node 0), 5·10⁹ et 5·10¹⁰ (node 1) | |
| zoom-profond passe 1 | **51 OK · 0 KO** · 5 CP | 89 % |
| zoom-profond passe 2 | **51 OK · 0 KO** · 5 CP | 92 % |
| clamp-zoom | 12 OK · 0 KO · 2 CP | 85 % |
| visee | 10 OK · 0 KO · 2 CP | 93 % |
| t3 | 11 OK · 0 KO · 3 CP | 94 % |
| cout-lasso | NON JOUÉ — coût, en attente de fenêtre calme | — |

## Ce que la charge machine a coûté, et ce qu'elle a appris

Les 3 KO de 19h11 (et le 1 KO de la passe d'avant) étaient **intégralement des
artefacts de charge** : farMode ne s'engageait pas, et l'un des cas rendait son
sentinel `-1`. À froid : **51/0 deux fois**. Un rouge pris sous charge n'est ni
rouge ni vert — il est irrecevable, et la seule façon de le savoir est de
rejouer à froid DEUX fois.

Le critère qui marche n'est pas le `load` (macOS y compte les threads en attente
disque : 170 avec un CPU à moitié inoccupé) mais **l'idle CPU**.

## Les quatre défauts de BANC de la campagne (aucun n'était dans camera.ts)

1. **contrats inventés** — `stopGlide` annule la VITESSE, il ne rapproche pas la
   cible ; `fitTo` n'écrit que la CIBLE. Je les avais supposés au lieu de les lire.
2. **attendre une durée au lieu d'un événement** — `sleep 400 ms` sur un lissage
   qui n'a pas de durée garantie (reste mesuré : 0,12 px). Le banc attend
   maintenant `x === tx && zoom === tzoom`. Même erreur retrouvée dans mon
   PILOTE (`sleep 6` pour un serveur vite qui pré-bundle) : il chauffe désormais
   par une vraie requête.
3. **compteur ABSOLU dans un banc qui grandit** — j'ai ajouté une sonde profonde
   au § 2 ; elle fait 4 bascules avant les cas qui exigeaient `bascules === 0`.
   Ils ne mesuraient plus le domaine ordinaire mais **l'ordre des cas du banc**.
   Tous passés en relatif.
4. **le cadrage qui accuse le moteur** — j'ai signalé « 0 px d'encre à 5·10⁹ ».
   C'était mon `fitTo` sur `wx0/wy0`, c'est-à-dire la **pointe** du trait : à ce
   zoom on est juste à côté de l'encre. Le témoin, relevé au centre, rend
   **72541/72541 aux trois zooms**. La bonne question n'était pas « le moteur
   rend-il ? » mais « la tranche change-t-elle ce rendu ? » — et la réponse,
   mesurée des deux côtés, est non.

## Restes assumés

- le garde-fou `log₂ zoomₐ ≤ 48` n'est atteignable par aucune entrée en T1 :
  `node ∈ {0, 1}` est tenu par la BUTÉE. Il devient porteur quand le plafond
  montera (T2/T3) ;
- P1 de la garde : le refus de rebasage est sain, mais ma mesure porte sur la
  grandeur LOCALE quand c'est la composée qui gouverne la précision. Inoffensif
  (≈ 4,5·10¹⁵ px de pan à un seul étage pour 1 px d'erreur), à reprendre en T2 ;
- `cout-lasso` non joué.
