# RAPPORT — réparation des bancs brosses + vignettes + boucle-ronde

Patch gelé : `<scratchpad>/fix-bancs-brosses.patch` (1 344 lignes, sha256
`20d93045faa8962269295daed0e23a80ee7b4e75279eaaec1894e417b4170cf6`), empreintes dans
`fix-bancs-brosses.SHAS.txt`. **AUCUNE ligne de `src/`** (vérifié : `git status -- src/` vide au gel).
Base = worktree sur 1f19740 ; le patch a été vérifié applicable en dry-run sur le HEAD actuel du dépôt
(**e72686d**, arrivé sous moi, qui ne touche ni `bancs/banc-*` ni `package.json`).

## 1. Résumé du diff

| fichier | ce que ça fait |
|---|---|
| `package.json` (+1) | `banc:vignettes` — le banc de 1 032 lignes avait une commande dans AUCUN fichier du dépôt |
| `bancs/banc-brosses.mjs` (+168/−…) | le NEUTRE sans témoin devient **NON JOUÉ** nommé (avec le mode d'emploi exact du témoin `be986ff^`) au lieu d'un rouge permanent ; code de sortie 0/1/3 ; le cas 3 confronte les **16 × 9 réglages d'usine** à une table gelée au lieu de ne compter que des empreintes distinctes |
| `bancs/banc-vignettes.mjs` (+282/−…) | cas 4 : la spécificité s'asserte aussi au **coût** (`coutVignettes().n` avant/après, prémisse anti-rémanence) ; cas 8 : **4 portes** au lieu d'1, chacune avec son propre témoin ; CP n°1 et n°2 reçoivent la garde de prémisse de la n°3 ; réserves écrites (chevauchement de lots, 3 portes d'opacité) ; NON JOUÉ + code 3 |
| `bancs/banc-boucle-ronde.mjs` (+479/−…) | `cas()` sépare **mesure** et **lecture** — au rouge la prose affirmative n'est plus imprimée ; `exit` porte le troisième état (0/1/3) ; cas 6a ré-attribué + **cas 6a bis** falsifiable ; 11c passe en `casNonJoue` |
| `bancs/pilote.mjs` (+21/−…) | sélection de brosse par titre **exact** (3 titres commencent par « Stylo », 3 par « Pinceau ») |

## 2. Auto-checklist §2 — adaptée (diff 100 % hors `src/`, donc hors chemin pointeur→pixel)

1. **Unités (n°50)** — comparaisons ajoutées : `coutVignettes().n` (nombre de TUILES, comparé à 1 et à
   « ≠ 1 », jamais à des ms) ; `anneau px` d'une même capture 80 × 80 comparée à elle-même par porte ;
   `écart des bouts` / `longueur lissée` en px de dessin, tous deux face au même `seuil = tStart+tEnd`
   en px de dessin ; `cos` sans dimension ; `degrés` du crochet contre des degrés. La table gelée
   compare champ à champ **du même champ** (tolérance 1e-9 sur les nombres, `===` sur chaînes/booléens).
2. **État transitoire (n°49)** — deux drapeaux ajoutés, tous deux dans les BANCS : `nonJoues`
   (compteur, monté au seul site qui saute un cas, lu une fois après `jouer()` ; n'écrase jamais un
   rouge — vérifié par sabotage : rouge + non joué ⇒ RC=1) et `window.__b4n` (compteur de porte,
   **remis à 0 avant CHAQUE porte**, sinon la 2ᵉ porte aurait lu la notification de la 1ʳᵉ).
   Rien n'est laissé dans le produit : le banc 8 restaure `tools.changed` à la CP n°3, comme avant.
3. **TDZ (n°11)** — sans objet côté `main.ts` (aucun `src/`). Côté bancs : `iTraceur`/`iStylo` ont été
   REMONTÉS au cas 4 (ils étaient déclarés dans les contre-preuves) ; vérifié par `node --check` + par
   exécution que la seule déclaration précède tous les usages.
4. **Boucle de fond (n°33/50)** — sans objet : aucun code de production touché. Le seul ajout à coût
   non nul est le balayage du cas 6a bis, borné (≤ 39 itérations, sortie au premier basculement, mesuré
   3 itérations en pratique) et hors du cas COÛT.
5. **Fondu et geste (n°47/41)** — le cas 8 attend des frames RÉELLES (`frame(page, 3)`) entre la pose de
   l'anneau, la porte et la capture ; l'anneau est REPOSÉ par un vrai `mouseMoved` avant chaque porte,
   jamais recyclé d'une porte à l'autre (leçon n°120). Aucun geste de souris entre la pose et la
   mesure : un `page.click` redessinerait l'anneau ailleurs et ferait accuser le produit.
6. **Vérité document vs rendu (n°48/43)** — les verdicts ajoutés se prouvent sur le DOCUMENT ou sur le
   RENDU, jamais sur un cache : la table d'usine est lue sur `tools.settings` (le modèle), l'anneau
   dans une CAPTURE, les vignettes dans `getImageData`. Le seul compteur de structure interne
   (`coutVignettes().n`) n'est utilisé qu'en CONJONCTION avec l'empreinte de pixels du Fusain qui
   change, et il porte sa garde de rémanence (`avant ≠ 1`). Seuils atteignables : re-mesurés (voir §4).

## 3. `npm run build`

**VERT** — `tsc` sans erreur puis `vite build` : `✓ 772 modules transformed. ✓ built in 2.09s`
(rejoué après restauration de tous les sabotages, `src/` propre).

## 4. Rouges vus (chaque cas réparé a vu son rouge, puis a été restauré)

Tous joués sous jeton, idle 90 % (min 64,96 % sur le run vignettes+témoin).

| sabotage | avant ce diff | après ce diff |
|---|---|---|
| `crayonGras def: 10 → 11` | ligne de bilan **identique** à l'arbre sain | cas 3 **KO** : « 143/144 champs conformes — ÉCARTS : `crayonGras.size` attendu 10, lu 11 », RC=1 |
| `highlight defTip: flat → round` (S7) | invisible sans témoin (7 OK · 1 KO, le KO permanent) | cas 3 **KO sans témoin** (« `highlight.tip` attendu flat, lu round ») ; avec témoin, le neutre KO aussi (`highlight 1233367792/1720168271`) |
| `defTaperTip` des 6 brosses → 0 | 11c **VERT** littéral, RC=0 | 11c **⊘ NON JOUÉ**, `30 verts · 0 rouges · 1 NON JOUÉS`, **RC=3** |
| `Math.max(fEcart, fCourt, fAngle)` → sans `fAngle` | 6a **vert** (aucun cas ne mordait sur ce facteur) | 6a reste vert **et le dit** ; **6a bis KO** (bascule mesurée à 283°), 6c et 11b KO, RC=1 ; la prose affirmative n'est plus imprimée sous la croix |
| cache par signature retiré (`vignetteSig … continue`) | bilan **identique au caractère près** | cas 4 **KO** : « tuiles PEINTES par la passe : **16 → 16** », RC=1 |
| `onChange()` remis dans la porte **Lissage** | passait inaperçu (seule la porte Taille était jouée) | cas 8 **KO** en nommant la porte : « popover Lissage : porte 1× · anneau 244 → **0** px » |
| `clearRect` après la peinture (16 toiles vides) | CP n°1 « PASSE — **BANC COMPLAISANT** », 1 ratée | CP n°1 « **PRÉMISSE ROMPUE** : pas d'encre à discriminer (fusain 0 px, traceur 0 px) — TOMBE (bon) », **0 ratée** |

## 5. Lignes de base finales (arbre 1f19740, `src/` propre, sous jeton)

| banc | invocation | résultat | RC |
|---|---|---|---|
| `banc:boucle-ronde` | `npm run banc:boucle-ronde` | **31 verts · 0 rouge · 0 NON JOUÉ** (dont 6a bis : crochet 282°, écart 17,6 px, longueur lissée 69 px, cos 0,154, bascule à **285°**, marge 3°) ; COÛT joué : plume +6,1 %, témoin bruit +4,7 %, signal propre **+1,3 %** (seuil 3 %) | **0** |
| `banc:brosses` | sans témoin | **7 OK · 0 KO · 2 CP, 0 ratée · 1 NON JOUÉ** (144/144 champs d'usine conformes) | **3** |
| `banc:brosses` | `ENCRE_TEMOIN` = 8c81f00 | **8 OK · 0 KO** — neutre bit-identique : pen 1519254299, paint 725364404, tech 1986769398, highlight 1233367792 | **0** |
| `banc:vignettes` | sans témoin | **11 OK · 0 KO · 3 CP, 0 ratée · 2 NON JOUÉS** (cas 4 : passe 2 → 1 tuile ; cas 8 : 4 portes, 1× chacune, anneaux 192/296/244/244 intacts) | **3** |
| `banc:vignettes` | `ENCRE_TEMOIN` = 559904d | **13 OK · 0 KO** — pad Studio 2026017131 (encre 3691/3691), canvas 1519254299 (160 000 px) | **0** |

Convention de sortie appliquée aux trois bancs et documentée dans leurs en-têtes :
**0** = tout vert et tout joué · **1** = au moins un rouge · **3** = zéro rouge mais ≥ 1 non joué
(2 reste l'échec de construction des bundles dans `banc-boucle-ronde`). Grep du dépôt :
aucun consommateur automatique de `$?` (pas de CI, pas de `.sh`, pas de wrapper npm) — rien ne casse.

## 6. Besoins `src/` à remonter au lead (je n'ai rien touché)

1. **Les trois portes d'OPACITÉ restent non gardées.** `sideOpacity`, `opacitySlider` et `opacityStep`
   sortent tôt sous la gomme (`if (!this.isBrush()) return`) : il faut une BROSSE pour les exercer, or
   les trois effets du rappel sont inobservables sous une brosse (`updateEraserCursor` n'y dessine
   rien ; `clearSelection` n'y a jamais de sélection ; `syncSelectionBar` est mémoïsé) — et l'anneau ne
   peut pas voyager depuis la gomme parce que `select()` appelle `onChange()` **en direct**, pas
   `this.changed()`. Besoin exact : un compteur incrémenté **dans la flèche `onChange` passée à
   `tools.install`** (`main.ts`, hors chemin pointeur→pixel), lisible depuis `window.__encre` ; il
   vaudrait 2 avant le correctif B4 et 1 après, ce que le témoin par l'absence ne peut pas distinguer.
2. **Le chevauchement d'un triangle entre lots** (`src/brushstudio.ts`, « sous peine de cheveu clair
   sur l'arête ») reste **non gardé** : supprimé, et même avec `LOT_TRIANGLES = 8`, le NEUTRE n°1 est
   bit-identique et le banc sort vert, alors que sa sonde voit un demi-pixel. Le banc qu'invoque le
   commentaire (`banc-3d`) n'a jamais existé dans l'historique. J'ai écrit la réserve dans l'en-tête et
   au bloc du NEUTRE n°1 ; la **décision de couverture** (inventer une géométrie à arête partagée, ou
   retirer la garantie du commentaire) t'appartient.
3. **Deuxième défaut vu, PAS corrigé** (diff mono-sujet) : `bancs/banc-gestes-interrompus.mjs:340`
   utilise encore `[title^="Retire le trait entier"]` — c'est un bouton de mode de gomme, pas une
   brosse, donc sans doute unique aujourd'hui ; à trancher séparément.

## 7. Risques et réserves

- **Je n'ai pas rejoué les bancs sur `e72686d`.** Mes lignes de base sont mesurées sur 1f19740, comme
  le brief l'imposait. `e72686d` touche `src/chunkfield.ts` et `src/camera.ts` : si son diff déplaçait
  un pixel du rendu, le NEUTRE de `banc:brosses` (qui compare l'arbre courant au témoin B2) le dirait
  — c'est son rôle, mais ce n'est PAS mesuré ici.
- **Le harnais imprime encore « ✓ vert, contre-preuves jouées » juste avant l'avertissement des non
  joués.** `harnais.mjs` ne connaît que deux états et je ne l'ai pas touché (30 bancs en dépendent) ;
  mon avertissement suit immédiatement, sur la ligne d'après. À arbitrer si tu veux le troisième état
  dans le harnais lui-même.
- **Le cas 8 n'a pas été rejoué sous un sabotage de la porte `sizeStep`** (clavier) : les trois autres
  portes l'ont été (Taille en direct par S8 historique, Lissage ici, popover Taille par construction
  identique). Le clavier est joué et rend « porte 1× · anneau intact » dans la ligne de base.
- **Le cas 6a bis dépend d'une marge de 3°** entre la forme du cas (282°) et le basculement (285°).
  C'est voulu (une fenêtre non saturée est une fenêtre étroite), mais un changement délibéré de la
  rampe d'angle le fera rougir — ce qui est le but, et ce que son texte annonce.
- **La table `USINES` est un doublon assumé de `src/tools.ts`.** Elle porte sa source (commit 1f19740,
  blob 5caa9b9) et la règle de re-gel. Si une valeur d'usine change volontairement, ce cas rougira :
  c'est la question « l'ai-je voulu ? », pas un faux positif.
- **Je n'ai ni committé, ni mergé, ni touché `src/`.** Suite : garde `hot-path-guard`, puis Reda.

---

# DELTA v2 (2026-08-21 13:12) — les trois constats de la garde + la CP n°3

Patch v2 gelé, **sha256 `527eb2d1f7dcb8d50a7528518fdb79af853fb7267c9ab1c47b1b44195975bc3c`**
(1 403 lignes ; le v1 `20d9304…` est remplacé). `src/` toujours intact (0 fichier). Build **vert**.
Applicable en dry-run sur le HEAD du moment, **fb9c1a4** — deux commits sont arrivés sous moi
(`e72686d`, `fb9c1a4`), aucun ne touche mes cinq fichiers (`git log 1f19740..HEAD -- <mes fichiers>` vide).

## Ce qui change

- **A — les deux nombres de l'en-tête de `banc-vignettes`.** « 12 cas sur 14 » et « 14 cas sur 14 »
  ne correspondaient à aucune de mes mesures : c'est **« 11 cas sur 13 »** et **« 13 cas sur 13 »**,
  et une ligne dit désormais que ces comptes sont ceux des cas NOMMÉS (verts + non joués), les trois
  contre-preuves se comptant à part — la convention de `banc-brosses`.
- **B — une prémisse rompue passe par le canal machine.** `nonJoues++` dans les branches de prémisse
  rompue des **trois** contre-preuves (n°1, n°2, et la n°3 comme tu l'as tranché : même défaut
  préexistant, même remède, même fichier). Le verdict de la n°3 passe par `cp3Prem` au lieu de
  répéter `anneauRepose > 50` deux fois. Le message final devient « cas ou contre-preuve(s) NON
  JOUÉ(S) », puisque le compteur couvre maintenant les deux.
- **C — le repère perd son nombre.** « six cents lignes plus haut » (écart réel ~765) devient
  « plus haut (§ LE RAPPORT) — un repère par SYMBOLE et non par nombre de lignes, qui périmerait au
  premier hunk ».
- **D — le serveur sous test est nommé comme tel.** Les deux en-têtes disent que `ENCRE_URL` est un
  serveur **à monter** (`(cd <l'arbre à mesurer> && npx vite --port 5313 --strictPort)`, jamais 5173),
  les deux commandes de témoin gagnent `--strictPort`, et les deux notes NON JOUÉ rappellent qu'il
  faut nommer **les deux** serveurs (`ENCRE_URL=<l'arbre sous test> ENCRE_TEMOIN=…`).

## Rouges de preuve du point B (sous jeton, idle 93-95 %)

| exécution | v1 | v2 |
|---|---|---|
| **avec témoin, tout sain** | 13 OK · 0 KO · 3 CP, **RC 0** | identique : 13 OK · 0 KO · 3 CP, **RC 0** |
| **avec témoin + prémisse de la CP n°3 rompue** (forcée dans le banc) | aurait rendu **RC 0** — le texte disait « PRÉMISSE ROMPUE », le canal disait « tout va bien » | **RC 3** + « ⚠️ 1 cas ou contre-preuve(s) NON JOUÉ(S) », mêmes 13 OK · 0 KO · 3 CP |
| **sans témoin + prémisse de la CP n°1 rompue** (forcée) | RC 3 (masqué par les neutres) | RC 3, compteur **2 → 3** non joués |
| **toiles vides** (sabotage produit, `clearRect` déplacé) | RC 1 | **RC 1** + « 4 non joués » imprimés — le rouge prime toujours sur le troisième état |

Les deux sabotages de prémisse sont des sabotages d'**instrument** (`cp1Prem`/`cp3Prem` forcés à faux),
et je le dis parce que ça compte : je n'ai pas trouvé de sabotage PRODUIT qui rompe une de ces
prémisses **sans** faire rougir un autre cas (vider une seule tuile fait tomber le cas 2, qui compte
les seize encrées dès la première passe). Ils prouvent donc le CÂBLAGE du canal, pas l'atteignabilité ;
la fenêtre de silence que tu décris reste théorique mais réelle, et elle est refermée.

## Lignes de base v2 (arbre 1f19740, `src/` propre, sous jeton)

- `banc:vignettes` sans témoin : **11 OK · 0 KO · 3 CP, 0 ratée · 2 NON JOUÉS · RC 3** (inchangé).
- `banc:vignettes` avec témoin `559904d` : **13 OK · 0 KO · 3 CP · RC 0** (pad 2026017131, canvas
  1519254299 — mêmes empreintes qu'en v1).
- `banc:brosses` sans témoin : **7 OK · 0 KO · 2 CP · 1 NON JOUÉ · RC 3**, verdicts identiques à la
  v1 ; seule dérive : `pinceauSouple 1175 → 1174` points d'encre, soit le bruit de ±2 points déjà
  documenté par le saboteur, très au-dessus du plancher de 100.
- `banc:boucle-ronde` : non rejoué (aucun de ses cas n'est touché par la v2 ; seuls un commentaire
  et sa formulation changent). Ligne de base v1 : 31 verts · 0 rouge · 0 non joué, RC 0.
