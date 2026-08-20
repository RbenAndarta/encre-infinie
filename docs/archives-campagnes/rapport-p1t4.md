# ZOOM PROFOND — PHASE 1, TRANCHE T4 : seuils, hystérésis, `precisionEcran()`, HUD

*Rapport au fil de l'eau. Branche `vague10-theme`, sur `146b1a3` (la loupe est
committée en `0fa5d4e`). Rien n'est commité par moi.*

## 1. LE RÉSULTAT EN CINQ LIGNES

Les deux seuils de la loupe étaient des nombres sans mesure ; ils sont
maintenant **encadrés par leur propre A/B** — et ce balayage a **refusé les deux
changements que la tranche proposait**. `A_HAUT` reste à 8,4·10⁵, `A_BAS` à
1,0·10⁵, non par prudence mais parce que la mesure ne distingue pas les
alternatives. La tranche livre en plus la sonde `precisionEcran()` (une BORNE
haute, dont le pessimisme est chiffré : 3 décades) et **la ligne de HUD sous `d`
qui rend visible un état qui n'en avait aucun**.

## 2. LE DIFF

| fichier | lignes | ce que ça fait |
|---|---|---|
| `src/main.ts` | +213 −11 | `nombreDUrl()` (levier de balayage `?loupeHaut=`/`?loupeBas=`), `loupePireA`/`loupePireSource`/`loupeVus` tenus dans `refreshVisible`, compteurs `loupePoses`/`loupeRendus`, `precisionEcran()`, quatre champs de HUD, sonde étendue (`hysteresis`, `precision`, `poses`, `rendus`) |
| `src/debug.ts` | +55 | `formatLoupe()` et quatre champs de `DebugFrameInfo` — la ligne `loupe` de l'overlay |
| `bancs/banc-zoom-profond.mjs` | +386 −? | section 7quater (4 cas T4), `recentrerParLeMonde()`, et **deux corrections d'instrument** (cf. §5) |

`npm run build` : **vert**.

## 3. CE QUE LA MESURE A REFUSÉ — les deux propositions de la tranche

### (a) Élargir l'hystérésis de ×8,4 à ×84 : REFUSÉ par le banc

L'argument était bon sur le papier — relâcher tard ne coûte rien (un mesh
individuel vaut **×0,87** du champ, mesuré en T2 à 24 loupes), donc autant
relâcher très tard pour ne jamais battre. J'ai codé `A_BAS = 10⁴`, puis mesuré :

| bande | molette (20 allers-retours ×1,3) | + saut (10 allers-retours ×10) |
|---|---|---|
| ×8,4 (T2) | 0 prise, 0 rendu | 0 prise, 0 rendu, 10 re-tess |
| ×84 (la proposition) | 0 prise, 0 rendu | 0 prise, 0 rendu, 10 re-tess |
| ×1 (bande nulle) | **20** (10 prises, 10 rendus) | **30** (15 prises, 15 rendus) |

**Identiques.** Les 10 re-tessellations du saut sont le prix de la GRILLE
dyadique (`g` double, `P` bouge d'un pas), pas un battement — les compteurs de
prises et de rendus le disent, tous deux à zéro. La raison de fond est
mesurable : le facteur de zoom **par frame** d'un geste réel ne dépasse pas ~1,5
(la molette vaut ×1,3), très loin dans une bande de 8,4 ; la traverser demande un
saut DISCRET de plus de ×8, qu'aucun chemin d'entrée du produit ne produit.
**`A_BAS` est donc remis à la valeur de T2**, et le bras `large` reste au banc
pour que la prochaine tentative trouve la réponse au lieu de la refaire.

### (b) Desserrer `A_HAUT` : NON CONCLU, et je dis pourquoi

Le balayage sur quatre décades (`?loupeHaut=`) rend, à 10^8 :

| `A_HAUT` | y−CY | σ | colonnes | sonde | re-tess de la descente | loupes au zoom ORDINAIRE |
|---|---|---|---|---|---|---|
| 8,4·10⁴ | −0,064 px | 0 | 200/200 | 3,6·10⁻⁵ px | 5 | **0** |
| **8,4·10⁵** | −0,064 px | 0 | 200/200 | 3,6·10⁻⁵ px | 4 | **0** |
| 8,4·10⁶ | −0,064 px | 0 | 200/200 | 3,6·10⁻⁵ px | 3 | **0** |
| 8,4·10⁷ | −0,064 px | 0 | 200/200 | 3,6·10⁻⁵ px | 2 | **0** |

**Le balayage ne discrimine pas sur la fidélité** : au fond, toutes les valeurs
ont déjà pris leur loupe, donc toutes rendent la même image. Il ne discrimine que
sur le TRAVAIL (5 → 2 ré-ancrages sur une descente de 8 décades — négligeable).

Ma règle de décision écrite d'avance (« le plus GRAND seuil dont l'erreur pire
reste sous 0,02 px et qui ne pose aucune loupe au zoom ordinaire ») élirait donc
8,4·10⁷ par défaut de discrimination. **Je ne l'applique pas, et c'est un
arbitrage que je rends au lieu de le prendre** : ce que la table dit vraiment,
c'est que l'instrument ne voit pas la différence, pas que le seuil le plus lâche
est le bon. Ce qui déciderait vraiment : le PESSIMISME de la borne, mesuré
ci-dessous, et il dépend de la géométrie du trait.

## 4. LE PESSIMISME DE LA SONDE — mesuré sur cinq géométries

`precisionEcran()` majore l'erreur par `|origine du trait − caméra| × zoom ×
2⁻²⁴`. Le champ, lui, rend depuis l'ancre de CELLULE, bien plus proche de
l'encre. L'écart est le pessimisme, et il décide de ce qu'on peut desserrer.

| document | la sonde passe 1 px | le bord se perd (pixel) | pessimisme |
|---|---|---|---|
| trait de 800 px, pan (777, 333) | 10^5 | 10^8 | **3 décades** |
| idem, pan (77 777, 33 333) | 10^5 | — | invariant |
| idem, pan (7 777 777, 3 333 333) | 10^5 | — | invariant |
| trait de 80 px | 10^6 | — | 2 décades |
| trait de 8 px | 10^6 | — | 2 décades |

Deux enseignements : le pessimisme **ne dépend pas de la position du document**
(l'origine d'un trait est son propre premier point, pas une coordonnée absolue) ;
il dépend de **la longueur du trait**, et se resserre à 2 décades sur un trait
court. Desserrer `A_HAUT` de trois décades sur la foi du cas le plus favorable
serait un sur-ajustement à cette planche : le trait court est celui qui a le
moins de marge, et **je n'ai pas mesuré où son bord cède** (seulement où sa sonde
crie). C'est la mesure manquante, et c'est elle qui rouvrirait la question.

## 5. DEUX DE MES INSTRUMENTS ÉTAIENT FAUX — trouvés par leurs propres cas

1. **`panDirect` prend des px ÉCRAN** (`camera.ts`). Le cas de coût 24-loupes de
   T2 commandait `panDirect(1 / zoom, 0)` en croyant convertir en unités monde :
   au fond d'une plongée cela vaut 10⁻⁵ px, **c'est-à-dire rien**. Le cas
   mesurait donc l'absence de livelock d'une caméra IMMOBILE, et il a tenu deux
   passes au vert. Corrigé en `panDirect(1, 0)` ; le cas reste vert (0 re-tess),
   mais il prouve maintenant ce qu'il annonce. Leçon n°50 dans sa forme la plus
   banale.
2. **Le balayage mesurait le vide.** Neuf crans de molette zooment vers le CENTRE
   DE L'ÉCRAN, pas vers le trait : le bord quittait la fenêtre de mesure, et
   toute la table rendait « 0/200 colonnes » — sans que rien ne le dise, puisque
   l'instrument de pixel ne rend que `NaN`. Corrigé par `recentrerParLeMonde()`,
   un recentrage GROSSIER lu sur la bbox monde (le DOCUMENT, leçon n°48) qui
   POSITIONNE sans MESURER, le pixel gardant le dernier mot.

Et un troisième, côté produit celui-là : **le compteur `retess` de T2 regardait à
côté.** Il ne compte que les ré-ancrages d'une loupe DÉJÀ posée ; un battement au
seuil ne ré-ancre rien, il PREND et REND. À bande nulle, T2 aurait lu « 0
re-tess » et conclu au calme pendant que le mécanisme battait 30 fois. D'où
`poses`/`rendus`, et c'est la leçon n°33 au second degré : le compteur qui
dénonce doit compter le travail RÉEL.

## 6. AUTO-CHECKLIST §2

1. **Unités (n°50)** — `A` et les deux seuils sont en px ÉCRAN, une seule unité,
   nommée dans le doc-comment ET dans la ligne de HUD (« px écran »). Les deux
   erreurs du §5 sont exactement de cette classe et sont corrigées, pas
   contournées. `erreurPx = pireA × 2⁻²⁴` reste dans la même unité.
2. **État transitoire (n°49)** — **aucun drapeau neuf**. `loupePireA`,
   `loupePireSource`, `loupeVus` sont RECALCULÉS à chaque passe de
   `refreshVisible` (donc rien à remettre à faux : ils ne survivent pas à leur
   frame) ; `loupePoses`/`loupeRendus` sont des compteurs cumulatifs de session,
   comme `loupeRetess` et `gestureRefusals`. Les seuls écrivains de `s.loupe`
   restent `poserLoupe`/`retirerLoupe`, inchangés.
3. **TDZ (n°11)** — `nombreDUrl` est une **déclaration de fonction** (hoistée)
   parce qu'elle est appelée par des initialiseurs de module placés PLUS HAUT
   dans le fichier ; une `const` fléchée serait morte à l'initialisation, et le
   typecheck ne le voit pas. Les `let` ajoutés rejoignent le bloc déjà déclaré
   au-dessus de `tools.install` (le couloir). *(Et la même faute m'a mordu côté
   banc : `lireLigne` déclarée après son premier appel — remontée.)*
4. **Boucle de fond (n°33/50)** — c'est le sujet même de la tranche. Le cycle
   « convergence + 1 zoom » est déroulé dans le doc-comment AVEC ses mesures, et
   les trois compteurs (`poses`, `rendus`, `retess`) sont assertés au banc dans
   trois régimes de bande. Le seul travail restant au saut ×10 est celui de la
   grille (10 re-tess pour 10 sauts, jamais deux par saut).
5. **Fondu et geste (n°47/41)** — sans objet : T4 ne touche à aucun chemin de
   montage. Aucun `mountStroke`, aucun fondu, aucune mesure post-fondu.
6. **Vérité document vs rendu (n°48/43)** — deux fois. `recentrerParLeMonde` lit
   la bbox du DOCUMENT et non une structure de rendu. Et la ligne de HUD affiche
   **« — »** quand `loupeVus === 0` : « 0 px » se lirait « rien n'est mal placé »
   quand la vérité est « rien n'a été regardé » — le défaut s'est présenté au
   banc (« 1/24 active · pire écart 0 px » sur une vue sans encre) avant d'être
   corrigé, et le cas le vérifie maintenant sur trois lectures.

## 7. LES BANCS

| banc | verdict |
|---|---|
| `banc:zoom-profond` | **51 OK · 0 KO · 5 contre-preuves, 0 ratée** (4 cas T4 neufs) |
| `banc:cout-lasso` | 6 OK · 0 KO · 2 CP |
| `banc:gestes` | 23 OK · 0 KO · 3 CP |
| `banc:paume` | 16 OK · 0 KO · 3 CP |
| bit-identité `?seed=100000`, `?seed=8000`, `?seed=100000&legacy=1` | **BIT-IDENTIQUE** contre le témoin `22b69d1` (pré-loupe), octet par octet, 1200×800 |

Les quatre cas T4 et ce qu'ils disent :

- **le seuil retenu tient ses deux colonnes** : 3,6·10⁻⁵ px de borne au fond,
  bord à −0,064 px du centre, 200/200 colonnes, **0 loupe au zoom ordinaire** ;
- **la bande suffit et l'élargir n'achète rien** : le tableau du §3 (a), avec la
  bande nulle en contre-preuve intégrée ;
- **la sonde est une borne haute** : elle crie à 10^5, le pixel cède à 10^8 —
  jamais optimiste, pessimisme publié ;
- **la ligne de HUD** sur trois lectures : armée (`1/24 active · pire écart …`),
  désarmée (`DÉSARMÉE (?reancrage=0)` **avec** la précision, qui montre alors le
  mur : 23,8 px), et vue vide (`— px écran (aucun trait vu)`).

**Hygiène de mesure, apprise à mes dépens** : trois `SyntaxError` de page sont
apparues dans une passe, puis ont disparu à la suivante sans qu'aucun code ne
change. Cause : j'éditais `src/` pendant que le banc tournait contre le serveur
de dev — le HMR sert un module à moitié invalidé. **Ne pas éditer les sources
pendant une passe.**

## 8. RISQUES & QUESTIONS OUVERTES

1. **`A_HAUT` : TRANCHÉ PAR LE LEAD — il reste à `8,4·10⁵`** (2026-08-19), sur
   les colonnes rendues au §3 (b). Motif : le desserrage n'achèterait que trois
   ré-ancrages de moins sur huit décades — négligeable —, et la mesure manquante
   ne servirait qu'à justifier ce gain-là. **Le conservateur sourcé bat le lâche
   justifiable.** RÉSERVE PARQUÉE, écrite pour qui la rouvrira : si un jour le
   ré-ancrage coûte, la mesure à faire est « où le bord d'un trait COURT cède
   réellement » (je n'ai mesuré que sa borne : elle crie à 10^6, deux décades
   avant le pixel sur un trait long).
2. **La ligne de HUD dit « (champ) » quand le pire vaut exactement 0** — cas
   réel : à ancre dyadique, `P` tombe pile sur une caméra entière et `A = 0`. Le
   mot n'est pas faux (l'égalité ne met pas à jour la source), il est vide de
   sens. Cosmétique, non corrigé.
3. **`precisionEcran()` n'est branché sur RIEN** dans le produit — c'est
   délibéré (un diff, un sujet) : le clamp de la lame 1 pourra s'y raffiner, et
   son doc-comment le dit. Tant que ce branchement n'est pas fait, la sonde n'a
   que des clients de banc.
4. **Les deux leviers `?loupeHaut=` / `?loupeBas=` sont du code de produit qui
   n'existe que pour le banc** — assumé, même idiome que `?legacy=1` et
   `?reancrage=0`, mais c'est une troisième porte de query.
5. **Le HUD n'est pas testé au ressenti** : je ne juge ni sa place dans l'overlay
   ni sa formulation. C'est le gate de Reda.

## 9. FIGÉ

- patch : `scratchpad/p1t4.patch` (790 l., blob `1da198ee`), `git apply
  --reverse --check` vert contre l'arbre ;
- blobs : `src/main.ts fc1ce350`, `src/debug.ts 4a07f800`,
  `bancs/banc-zoom-profond.mjs e4b8ace2`.
