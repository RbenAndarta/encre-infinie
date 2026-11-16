# A117 — l'aperçu d'un long texte ne se retrace plus à chaque pan ni à chaque clignement

Worktree `texte-plein`, rebasé sur **31ef684** (A108 reporté). Rien n'est committé.
Patch figé : `…/texte-plein/a117.patch`, sha1 **34ca80e62f455398349607a68de74aadcd0230a1** (= `git diff | shasum`).
Il touche 4 fichiers : `src/texte.ts`, `src/main.ts`, `bancs/texte-plein-partie.mjs` et `bancs/banc-overlays-zoom.mjs`
(+433 −134).
(`…` = `/private/tmp/claude-501/-Users-redabenlaid-Bureau---MacBook-Air-de-Reda-Encre-infinie/2d7e4223-2943-4fba-8bbb-09992b62e570/scratchpad`.)

## Ce qui change

L'aperçu du texte vit désormais dans **trois Graphics** au lieu d'un seul.

- **Le corps (`gfxCorps`, nouveau, label `texte-corps`).** Il porte le voile du mot d'accueil, les glyphes (pleins
  ou en contour) et le souligné.
  - Sa géométrie est construite **une fois par état du texte**, en px de dessin, avec pour origine le coin de la
    boîte. C'est son **transform** (position, échelle, rotation du canevas) qui suit la caméra.
  - Il n'est retracé que si son contenu change : texte, réglages, crénages, colonne, fonte, couleur ou voile.
  - Le mode local ne s'applique que si la boîte, élargie d'une lettre, tient dans la garde du tracé (±10⁶ px) : la
    garde borne alors l'erreur Float32 au bord à 10⁶ × 2⁻²⁴ ≈ 0,06 px.
  - Au-delà, par exemple une boîte ouverte à ×1 et regardée à ×10⁸ (A53), on retombe sur le chemin d'avant :
    coordonnées écran retracées à chaque frame et rognées (`corpsMode = 'ecran'`).
- **La boîte (`gfx`, inchangé, label `texte`).** Elle porte le cadre, le repère de largeur d'encre et les nœuds. Son
  mémo ne contient plus ni le curseur ni le clignement. `battre` ne l'invalide plus.
- **Le curseur (`gfxCurseur`, nouveau, label `texte-curseur`).** Il est AU-DESSUS de la boîte et a son propre mémo.
  Un clignement ne redessine que lui.
- **La mise en page de l'aperçu est en cache** (`miseDessin`). La clé couvre tout ce dont `composer` dépend : texte,
  réglages, VALEUR des crénages, colonne, objet fonte. Une frame de pan ne recompose donc plus le bloc.
- **Branchements dans `main.ts`.** L'ordre dans le groupe des surcouches est corps → boîte → curseur, soit l'ordre de
  tracé d'avant (voile → glyphes → boîte → curseur). Les deux nouveaux Graphics sont aussi dans la liste de
  visibilité, donc absents des captures et exports, et dans `__encre.surcouches()` (`texteCorps`, `texteCurseur`).
- **Épaisseurs en mode local.** Ce sont celles de la POSE : `etat.epaisseur` pour le contour,
  `max(épaisseur de la fonte × s, 1)` pour le souligné, la valeur d'`aplatsDuBloc`. Au zoom de pose, le rendu est
  identique au pixel près à celui d'avant (voir les mesures).

## Mesures — base 31ef684 (127.0.0.1:4204) et diff (4203), ALTERNÉS, 2 tours chacun

Charge de la machine : load average **2,6 à 3,5** (19:27 → 19:35), d'autres agents actifs.

Méthode :
- une frame = `app.ticker.update()` suivi d'un `readPixels` de 1 px qui force la fin du GPU ;
- 40 frames par mesure, une frame toutes les 20 ms ;
- clignement : 1,6 s de frames immobiles, **ticker automatique arrêté**, pour que la frame du battement soit
  forcément une des nôtres ; on retient la pire frame.

Script : `…/texte-plein/a117/diag/.cout-a117.mjs`. Médianes en ms (p90 entre parenthèses), 2ᵉ tour. Le 1ᵉʳ tour
donne les mêmes ordres de grandeur.

| | 5 signes | 300 signes | 1 000 signes |
|---|---|---|---|
| **pan** base | 1,9 (3,4) | 7,6 (10,1) | 18,2 (21,5) |
| **pan** diff | 1,5 (2,6) | **1,7 (2,6)** | **1,6 (2,2)** |
| **zoom** base | 1,7 | 7,3 | 17,7 |
| **zoom** diff | 1,5 | **1,5** | **1,6** |
| **curseur déplacé** base | 1,6 | 7,1 | 16,8 |
| **curseur déplacé** diff | 1,5 | **1,5** | **1,6** |
| **clignement, pire frame** base | 5,1 | 21,9 | 43,3 |
| **clignement, pire frame** diff | 4,1 | **3,0** | **3,9** |
| frame au repos, base / diff | 1,5 / 1,4 | 1,4 / 1,5 | 2,5 / 1,5 |

Le critère « rien de mesurable au-dessus d'un mot » **tient** : à 300 et à 1 000 signes, le diff coûte ce que coûte
un texte de 5 signes. Une frappe retrace le corps une fois, comme avant ; le coût d'une frappe n'a pas été mesuré
séparément.

**Identité au pixel de l'aperçu, base contre diff** (script `…/texte-plein/a117/diag/.pix-a117.mjs`) : boîte ouverte
sur « Bébé @8 ! » à 90 px, souligné, curseur visible ; écran entier comparé.

| Scène | Écart base/diff | Témoin de bruit base/base |
|---|---|---|
| ×1 | **0 valeur différente** | — |
| ×1,7 et canevas tourné de 0,5 rad | **0** | — |
| Attribut Contour à ×1 | **0** | — |
| Contour à ×1,7, tourné | 17 160 valeurs, pire écart 24, toutes dans la zone y 51-85 (la pastille de zoom en haut, un fondu d'interface) | le même bruit (17 160 / 24) |

Le texte est identique au pixel dans toutes les scènes.

**Défaut trouvé par cette comparaison et corrigé avant le gel.** Après le déplacement du code de tracé dans
`tracerCorps`, deux appels visaient encore l'ancien Graphics :
- `segmentGarde(gfx, …)` pour le souligné ;
- `tracerPolyligneRognee(gfx, …)` pour le contour hors garde.

Conséquence : le souligné de l'aperçu DISPARAISSAIT (7 203 valeurs différentes, pire écart 219). C'est corrigé, et
la partie H du banc sonde désormais le souligné après chaque mouvement de caméra.

## Bancs sur l'état figé (34ca80e62f45, build statique 4203)

| Banc | Résultat |
|---|---|
| `ENCRE_URL=… node bancs/banc-texte.mjs` | **126 OK · 0 KO** · 16 CP, 0 ratée (partie H neuve comprise) |
| `ENCRE_URL=… node bancs/banc-overlays-zoom.mjs` | **110 OK · 0 KO** · 3 CP · 1 NON JOUÉ, préexistant : (d), sans témoin |
| `banc:texte-colonne` | 20/0 |
| `banc:stage-repos` | 91/0 · 2 NON JOUÉS, préexistants (témoin absent) |
| `banc:ui-p0b` | 49/0 |
| `banc:echap-champs` | 9/0 |
| `npx tsc --noEmit` | rc 0 |

**Partie H, nouvelle, de `banc:texte`** (`bancs/texte-plein-partie.mjs`). Un « o » souligné, au corps 160 :
1. 30 frames de pan : `corpsRebuilds` inchangé, mode `local`. Aux sondes RECALCULÉES : encre sur la lettre, papier
   dans le trou, souligné encré.
   - **CP** : les sondes d'AVANT le pan ne voient plus l'encre. Elle TOMBE.
2. Zoom ×1,7 et canevas tourné de 30° autour du trou : pas de retracé, encre et trou là où la caméra les met. Cela
   prouve le sens de la rotation du transform.
3. 1,6 s de clignement, boîte immobile : le curseur est vu TRACÉ puis VIDE dans son propre Graphics, et ni le corps
   ni la boîte ne sont retracés.
4. Garde de prémisse : une frappe retrace le corps (+1), ce qui montre que le compteur n'est pas aveugle.
5. Aucune erreur de page.

La partie F (aperçu hors garde, ×5·10⁴) lit maintenant la boîte ET le corps par leur nom.

**`banc:overlays-zoom` adapté.** Il sonde désormais aussi `texteCorps` et `texteCurseur`, par leur nom, tout au long
du balayage ×1 → ×10³⁰⁸ (nombre d'instructions, |coordonnées| ≤ 10⁶, valeurs finies). Les prémisses comptent
`NOMS.length` Graphics, soit 8, au lieu de 6. Ce qu'il prouve n'est pas affaibli : il voit deux Graphics de plus.
Revers : sur un arbre d'avant A117, la prémisse rougit par construction, et c'est écrit dans le banc.

## Auto-checklist des 6 classes

1. **Unités.**
   - Corps local : px de DESSIN, origine = la boîte. Transform : position = `px(0, 0)` (écran, depuis le nœud de la
     boîte, A53), échelle = `tvZ / zoomBase` (écran par px de dessin), rotation = `cam.angle`, dans la convention de
     `ecranTexteX/Y` = celle de Pixi. Le sens est prouvé par la partie H, 2.
   - Critère de garde : 4 coins de la boîte élargie, en px ÉCRAN, comparés à `TRACE_BORNE_PX` (px écran).
   - Épaisseurs locales en px de dessin (celles de la pose).
2. **État transitoire.**
   - Mémos neufs : `miseCle/miseCache`, `corps` (clé de contenu, mode, et pose caméra en mode écran) et
     `curseurMemo`.
   - Écrivains : `miseDessin`, `majCorps`, `majCurseur`.
   - Sortie commune : `viderApercu` (`fermerComposition`, composition nulle, nœud injoignable). Elle vide les trois
     Graphics et les trois mémos.
   - Les clés sont de CONTENU, pas des drapeaux à invalider, ce qui ferme la classe n°51 sans nouvel écrivain.
     Les 15 `memo = null` existants ne concernent que la boîte.
   - Ce que le corps lit : `etat.*` (via `empreinteReglages`), `couleurLue`, `c.vierge`, la mise et la fonte (via
     la mise). Tout est dans sa clé.
   - Mode écran : `bx`, `by`, `nd`, `zoomBase` et la pose caméra sont dans le mémo.
   - Cas de `poserTexteApi`, qui met la composition de côté sans `fermerComposition` : en mode local la géométrie
     ne dépend pas de `zoomBase` ; le mémo écran et celui du curseur comparent `zoomBase`.
3. **TDZ.** Les variables neuves de `texte.ts` sont lues seulement par des fonctions appelées après l'évaluation du
   module. `main.ts` n'appelle `texteCorpsOverlay()` et `texteCurseurOverlay()` qu'à côté de `texteOverlay()`, aux
   mêmes trois sites.
4. **Boucle de fond.** Aucune : pas de travail différé, les mémos se stabilisent dès la première frame.
5. **Fondu et geste.** Sans objet : l'aperçu n'a pas de fondu, et le corps ne quitte pas la scène pendant un geste.
6. **Vérité document.** Sans objet. Le document n'est pas touché ; les compteurs neufs sont des compteurs de travail
   de l'aperçu.

**Chemin pointeur→pixel.** `texteSaisir` consomme tout posé pendant la composition. Le dessin ne court pas. Le
ticker fait 4 comparaisons de mémo par frame. Une seule allocation : la signature des crénages, et seulement si le
bloc en a.

## Ce qui n'a PAS été joué

- Le ressenti dans un vrai Chrome visible sur l'Air. Les chiffres sont en headless, GPU logiciel.
- Une frappe dans un long texte (1 000 signes) : le corps se retrace à chaque lettre, comme avant. Coût non mesuré
  séparément.
- Le passage local ↔ écran PENDANT un zoom continu, frame par frame. La partie F couvre l'état écran et la partie H
  l'état local.

## Hors sujet, signalé (règle « aucun KO »)

1. **`banc:overlays-zoom` cas (d) « ×1 identique au bit »** n'est PAS déterministe : témoin 31ef684 contre LUI-MÊME,
   il rend 5 KO (écarts « sélection » et « image » dans les trois scènes). Sa sélection est tracée au geste, et
   relève donc du même grain de 100 µs de Chrome qu'A107. Il est « NON JOUÉ » par défaut, ce qui cache le défaut.
   Remède probable : poser la sélection sans geste, comme le zigzag brut d'A107.
2. **`banc:stage-repos` avec un témoin = HEAD** : 2 KO identiques sur les deux arbres (« référence AU-DESSUS »,
   ref 2 < surcouches 3) et 2 CP complaisantes. Le banc attend un témoin d'AVANT son correctif, pas HEAD. À cadrer :
   quel témoin, et pourquoi la prémisse de la référence rougit aussi sur HEAD.

---

## REGEL après garde (15/11, ~21:35) — les quatre mineurs

- **Patch complet regelé** : `…/texte-plein/a117-regel.patch`, sha1 `f8f44b82b06e4bc4122a5774b2638ed52a0eab71` (base 31ef684, 4 fichiers, +720 −136).
- **Delta à relire**, depuis A117 figé `34ca80e…` : `…/texte-plein/a117-regel-delta.patch`, sha1 `74712463ccbe2316955a05d081f499e3a0f7f031`. Il ne touche que `src/texte.ts` et `bancs/texte-plein-partie.mjs` ; `src/main.ts` et `bancs/banc-overlays-zoom.mjs` sont inchangés depuis le figé.

### 1. Coût de repos, boîte ouverte

- `majCorps` : les deux fermetures `px`/`py` sont remplacées par `pxBoite`/`pyBoite` (module, caméra et composition posées par l'appelant), et les fonctions identité `idX`/`idY` sont créées une seule fois.
- Nouveau CHEMIN DE REPOS en tête de `majCorps` : si le contenu, la pose de la caméra et la boîte sont inchangés, la fonction sort après des comparaisons. Les 4 coins ne sont plus projetés, et le transform n'est plus réécrit. La pose est désormais retenue dans les deux modes.
- `miseDessin` : `crenVersion`, plus l'identité de la table, remplacent la chaîne des crénages. Les écrivains en place de la table incrémentent la version (`setCrenageTexte`, `viderAccueil`, `resetTexte`) ; `decalerCrenages` l'incrémente aussi et remplace la table.
- `empreinteReglages` (allouée à chaque frame, avant A117 déjà) : `Object.keys` est figé au chargement ; la chaîne n'est reconstruite que si une valeur a changé (comparaison par identité).
- `poserVueTexte` : mémo `tvCle` (nœud de la boîte, nœud de la caméra, pose locale). Hors du nœud de la caméra, `poserVue(nd)` ne parcourt plus, et n'alloue plus, la chaîne au repos.
- MESURE (échantillonnage du tas CDP, build non minifié, 300 signes, chauffe 4 000 frames puis 4 000 frames mesurées, octets attribués à `dessinerTexte` et à ses appelés) :
  - A117 figé : 130 à 270 o/frame au même nœud, ~250 au nœud ancêtre. Dont `empreinteReglages` 60 à 132, plus `keys` 14 à 26 ; les fermetures `px2/py2` ; `poserVue > chaine > push` au nœud ancêtre.
  - Regel : 19 à 60 o/frame au même nœud, ~65 au nœud ancêtre. `empreinteReglages` ≈ 0,3 ; plus de fermeture ; plus de `chaine`.
- RÉSIDU, NON ÉLIMINÉ ET NON EXPLIQUÉ AVEC CERTITUDE : 19 à 65 o/frame restent attribués à `dessinerTexte`, `majCorps`, `majCurseur` et `poserVueTexte`, dont le chemin de repos ne contient plus que des comparaisons et des passages de nombres.
  - Hypothèse NON PROUVÉE : V8 met en boîte des doubles (HeapNumber).
  - Un essai (lire la pose dans la clef au lieu de la passer en arguments) n'a rien changé de mesurable. Il a été retiré.
  - Instrument exact (Δ `Runtime.getHeapUsage` sans GC, boîte ouverte moins boîte fermée) : figé 28 à 32 o/frame, regel 5 à 17 o/frame. Le bruit entre essais d'un même build est de ±30 o/frame.
  - **Le « zéro allocation » strict n'est donc pas démontré.**

### 2. Banc H, rotation

- Le glyphe est un « B » (asymétrique, deux trous inégaux).
- Le pivot du zoom et de la rotation est HORS du glyphe (150 px à droite).
- Le souligné est relu après la rotation.
- Le retour à l'angle 0 se fait autour du même pivot, ce qui garde le glyphe dans la vue.
- PREUVE que le cas voit un signe faux : build de diag avec `gfxCorps.rotation = -cam.angle` (source restaurée ensuite, sha1 de `texte.ts` identique avant/après). Le cas rotation est **KO** (encre au papier, souligné au papier).

### 3. Contre-preuve du défaut

- `sabotageTexte.corpsSansTransform` (`texteOps.sabotage`) : le corps garde la pose de son dernier tracé.
  - CP pan : tombe (encre au papier, souligné au papier).
  - CP rotation : tombe (trous à l'encre).
- Prémisse ajoutée : les sondes des deux CP (encre, trous, souligné) sont DANS la vue. Un premier essai les avait hors de la vue, ce qui faisait tomber les CP à vide, et la prémisse l'a attrapé.

### 4. Plancher à l'écran

- Contour 0,5 px et souligné 1 px, comme le chemin d'avant. En local, la largeur vaut `max(largeur de pose, plancher / q)`, avec `q` la puissance de 2 juste sous `ech` (marge 10⁻⁹).
- À l'écran, la largeur reste entre le plancher et son double, jamais dessous. Le corps n'est retracé qu'au changement d'octave, et seulement là où le plancher l'emporte.
- À ×1 et au-delà, aucune différence avec le figé.
- Le chemin écran (hors garde, A53) est inchangé.
- Partie H2 (apostrophes soulignées, en Contour, souligné de la pose amené à 0,25 px) :
  - instructions × échelle monde : contour 0,569 px, souligné 1,138 px ;
  - épaisseur du souligné MESURÉE à l'écran (corps seul, cadre de la boîte caché dans les deux captures) : 1,25 px ;
  - 3 retracés sur 40 frames de dézoom (≤ 6 octaves) ;
  - CP `sansPlancher` : 0,071 et 0,25 px, mesure 0,25 px. Les deux CP tombent.

### Bancs sur l'état regelé (build statique servi par moi ; charge 3,0 à 3,5)

- `banc:texte` complet : **130 OK · 0 KO · 20 CP, 0 ratée** (code 0).
- `banc:overlays-zoom` : **110 OK · 0 KO · 3 CP · 1 NON JOUÉ**. C'est le cas (d) sans témoin, préexistant et déjà dans la file.
- Identité au pixel, base 31ef684 contre regel, sur la toile (y ≥ 100 ; la barre du haut porte un HUD qui varie d'un chargement à l'autre, base contre base comprise) :
  - aperçu plein et Contour, ×1 ;
  - ×1,7 tourné de 0,5 rad ;
  - **0 pixel différent** dans les quatre cas.
- Coût par frame, base et regel ALTERNÉS sur 2 tours, médianes en ms :

  | Cas | Base | Regel |
  |---|---|---|
  | Pan, 300 signes | 7,8 et 8,2 | 1,8 et 1,5 |
  | Pan, 1 000 signes | 19,6 et 19,3 | 2,4 et 1,6 |
  | Pire frame du clignement, 300 signes | 13,1 et 7,2 | 3,9 et 3,8 |
  | Pire frame du clignement, 1 000 signes | 17 et 18 | 2,7 et 3,8 |

  Les gains d'A117 sont intacts.
- `npx tsc --noEmit` : rc 0.

### Auto-checklist §2 du delta

1. **Unités** : le plancher est en px d'ÉCRAN et la largeur locale en px de DESSIN. Le passage se fait par `ech = tvZ / zb` (px d'écran par px de dessin de la boîte), une seule fois, via `q ≤ ech`, donc la largeur à l'écran reste ≥ plancher. `wS0` est l'expression de la pose, opérande pour opérande.
2. **État transitoire** :
   - `sabotageTexte` (banc seul) : posé et levé par `texteOps.sabotage`, qui annule `corps.cle` ; le banc le remet à faux.
   - `tvCle` : remis à NaN par `viderApercu` (fermeture, nœud injoignable).
   - `crenVersion` : les 5 écrivains de `crenages` sont listés en commentaire.
   - Pose de `corps` : invalidée par `corps.cle = null` (`viderApercu`, sabotage).
3. **TDZ** : rien dans le couloir `tools.install`. Les consts de module sont déclarées avant tout appel ; `CLES_REGLAGES` est évalué après `VALIDE`.
4. **Boucle de fond** : sans recuisson. Le retracé du plancher s'arrête une fois sa clef `wC`/`wS` atteinte (stable). Mesuré : 3 retracés sur 40 frames.
5. **Fondu** : sans objet (surcouche, pas de fondu).
6. **Vérité document contre rendu** : H2 lit ce qui part au GPU (instructions × transform) ET l'écran. Les CP ont leur prémisse « sondes dans la vue ».
