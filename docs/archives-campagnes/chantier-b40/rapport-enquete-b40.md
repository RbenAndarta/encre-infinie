# B40 — ENQUÊTE COULEUR : LA DETTE EST RÉELLE (2026-08-22)

Base : `6bd1aa3`. **Aucune ligne de production touchée** — l'enquête n'a produit
que des sondes et un banc. Livrable : `bancs/banc-uni-sous-loupe.mjs`
(`banc:uni-sous-loupe`), rouge connu B40 — **renommé et recadré** après le
renversement ci-dessous.

## ⚠️ LE VERDICT A ÉTÉ RENVERSÉ — ET C'EST REDA QUI AVAIT RAISON

**Première conclusion, PUBLIÉE PUIS RÉFUTÉE** : « un trait posé quand l'écran
est dans l'uni d'un trait ancien n'est jamais rendu ». Reda l'a contredite,
capture à l'appui (« j'arrive à dessiner dans l'encre »), et la mesure
discriminante lui donne raison.

**LE VERDICT CORRIGÉ : le défaut ne suit PAS l'uni, il suit le RÉGIME du trait
ancien.** Trois montages, tous « écran entièrement dans l'uni » (prémisse
vérifiée : encre 20 000 · papier 0), rejoués AU BIT (`run-regime` =
`run-regime2`, sha `dc98bb9ba4896159`) :

| montage | pivot du zoom | régime de l'ancien | `A` vs seuil 8,4e5 | trait frais |
|---|---|---|---|---|
| M1 | son EXTRÉMITÉ | **LOUPE** | 4,5e8 ≫ | **0 px — INVISIBLE** |
| M2 | son ORIGINE | **CHAMP** | 2,4e2 ≪ | **103 px — VISIBLE** |
| M3 « à la Reda » | posé en profondeur | **CHAMP** | 2,4e5 < | **103 px — VISIBLE** |

M1 et M2 ont le **même uni**, le **même zoomₐ** (10^6), le **même `drawZoom`**,
la **même épaisseur écran** (6e6 px). **La seule variable est le point de pivot
du zoom**, qui décide de `A = |origine − caméra| × zoom`, donc du régime : viser
l'EXTRÉMITÉ éloigne la caméra de l'ancre et déclenche la loupe, viser l'ORIGINE
la garde au champ. C'est cette variable que le premier montage n'isolait pas.

**LE DÉFAUT RÉEL** : un trait cuit dans le CHAMP est invisible quand un trait
ancien passé sur **MESH DE LOUPE** couvre l'écran. Beaucoup plus étroit, et de
la famille n°27 (une règle doit valoir dans TOUS les modes de rendu) — le code
nomme lui-même le piège : « l'`order` est cuit dans TROIS structures (le
`zIndex` d'un mesh individuel, la profondeur par sommet d'un slot de chunk,
l'ordre d'une tuile) ; en oublier une laisserait un mode empiler autrement que
les deux autres ».

**POURQUOI REDA NE LE RENCONTRE PAS** : il pose ses traits À LA PROFONDEUR où il
les regarde (mesuré sur son document, nd 33 : `drawZoom` médian 5,3e8 regardé à
2,47e8, soit zoomₐ ≈ 0,47). Ses traits anciens n'ont aucun besoin de loupe —
c'est la branche (a) de son propre protocole du gate. **La philosophie du projet
n'est pas cassée.**

⚠️ **CE QUE CE RENVERSEMENT A COÛTÉ, ET CE QU'IL A ÉVITÉ** : un rouge permanent
annonçant « on ne peut pas dessiner dans l'uni » serait entré au dépôt et aurait
fait chercher une cause inexistante, tout en usant la confiance dans les rouges
marqués — celle qui fait tenir `banc:mur-f64` et B21. Il a été arrêté par le
JUGE DE PAIX, pas par un instrument : c'est la règle n°1 du projet vérifiée une
fois de plus.

## CE QUE L'ENQUÊTE A ÉCARTÉ (c'est là qu'est sa valeur)

- **Ce n'est pas le ZOOM** : cas B, même zoom, rendu normal.
- **Ce n'est pas une PERTE de document** : `dansChamp true` des deux côtés — le
  trait est cuit dans le champ de son nœud. C'est le RENDU, pas la persistance.
- **Ce n'est pas la TAILLE** : 6,0 px d'épaisseur écran dans les deux cas.
- **Ce n'est pas l'OPACITÉ de la teinte** : la couleur posée diffère de l'uni.
- **Ce n'est pas non plus le CHIFFRE de la dette d'origine** : « px 0 dès 10^6 »
  était un ARTEFACT d'instrument, mesuré (référence papier 5 000 px contre
  référence coin d'écran 0). La dette avait raison sur le fond, tort sur sa preuve.

## ⚠️ CINQ ORACLES ONT MENTI, AUCUN DÉMASQUÉ PAR RELECTURE

C'est le fait le plus utile de cette enquête, et il vaut au-delà d'elle :

1. **`px` avec une référence prise À L'ÉCRAN** — au fond du zoom, l'écran EST
   l'encre : le comparateur compare l'encre à l'encre et rend « 0 » sur une vue
   saturée. Démasqué par l'A/B des deux références (papier 5 000 / coin 0).
2. **Le DELTA de pixels avant/après le tracé** — ne sépare pas « non rendu » de
   « rendu de la même couleur ». L'encre est OPAQUE (`alpha 1`) : quatre traits
   superposés rendent `28,28,30` CONSTANT à zoom 1, là où tout est manifestement
   affiché. Cet oracle dirait « invisible » sur un moteur parfait.
3. **La RECOLORATION** (`field.recolor` + `touch`) — AVEUGLE : 0 pixel changé à
   zoom 1. Démasqué par sa garde de non-vacuité, sans laquelle « B40 est
   RÉELLE » aurait été publié sur un instrument mort.
4. **« Le trait apparaît-il au DÉZOOM ? »** — INVALIDE : né à `drawZoom 10^6`,
   son épaisseur écran tombe à ~6·10⁻⁴ px quatre décades plus bas. Son
   invisibilité y est LÉGITIME. Démasqué en calculant l'épaisseur, pas en
   regardant le chiffre.
5. **Un cas « sur le papier » qui ne déplaçait PAS la caméra** (écriture directe
   de `camera.y`) — sa propre prémisse affichée l'a dit : « papier 0 » avant le
   tracé, donc toujours dans l'uni. Refait avec `teleporter`.

Et un sixième, dans le banc lui-même : le **trait rouge de la garde**, tracé à
zoom 1 donc épais de 6 unités MONDE, couvrait tout l'écran à 10^6 — les trois
mesures rendaient « rouge 20 000 » partout. **Ce sont les prémisses qui l'ont
dit** (`encre 0 · papier 0`), pas la relecture. Le montage se fait désormais à
10^5 unités des traits de garde.

## L'ORACLE QUI TIENT

Le trait frais est posé dans une COULEUR DIFFÉRENTE de l'uni, **par le geste
réel** (clic sur `#btn-couleur`, onglet « Palettes », clic sur la swatch —
événements de confiance CDP). **Aucune API n'a été exposée pour le banc.**
L'oracle compte les pixels **de cette teinte**, jamais « non-fond » : ce dernier
sature (`px 20000` = 100 × 200 échantillons) et ne distinguerait pas le trait
frais de l'uni qui l'entoure.
⚠️ Le panneau s'ouvre sur l'onglet « Disque » : les swatches n'existent dans le
DOM qu'une fois « Palettes » ouvert. La garde de non-vacuité l'a dit au premier
essai (« 0 swatch vue ») — un geste qui ne mord pas est indistinguable d'un
moteur qui refuse.

## PISTES POUR LA TRANCHE CORRECTIVE (non mesurées, dans l'ordre)

1. Le trait ANCIEN prend une LOUPE à ce zoom (son `A` est énorme) et quitte le
   champ de chunks — le rendu du champ pourrait s'en trouver affecté.
2. Le DEPTH BUFFER : le trait ancien est opaque et couvre tout l'écran.
3. Le CULLING du chunk du trait frais (famille n°45 : « culler par l'emprise,
   pas par le rangement »).

## PORTÉE PRODUIT

Le commentaire de `COULEURS[5]` dit « blanc papier (**utile pour dessiner dans
l'encre**) » : la fonctionnalité est explicitement prévue, et elle est cassée.
Formulation pour le gate de Reda : *dessiner par-dessus un trait quand on est
zoomé DANS ce trait ne marche pas encore — le trait est enregistré, il ne
s'affiche pas.*

## MANIFESTE

- **BANC** `bancs/banc-uni-sous-loupe.mjs` (v2, recadrée)
- **SRC** : `6bd1aa3` non modifié (aucune ligne de `src/` touchée)
- **IDLE** : 83,95 % à la prise du jeton
- **CWD** : le dépôt (chemin à ESPACES) ; serveur 5372 ; 5173 jamais piloté
- **SORTIES** (sha pris APRÈS fermeture, n°130) :

```
2689b792f798c72b  run-1.log        premier oracle couleur — garde passée, verdict provisoire
36c228adff9d0cda  run-ou.log       balayage par décade (montre le rendu à 10^5-10^7)
a8406f0a596a2624  run-tranche.log  un seul trait dans l'uni + dézoom (fausse piste n°4)
9c078763101f0f07  run-sep.log      A/B — cas B INVALIDE (la caméra n'avait pas bougé)
d79e5038a77f76ba  run-sep2.log     A/B VALIDE : 0 dans l'uni, 104 sur le papier
d79e5038a77f76ba  run-sep3.log     REJEU — identique au bit
4dbc1716e9b24d52  run-banc-1.log   banc v1 — montage cassé, dit par ses prémisses
c99e58f7e59074ed  run-banc-2.log   banc v2 — 7 OK · 0 KO · 1 CP tombée · 1 ROUGE CONNU (B40)
```
`run-sep2` et `run-sep3` portent le MÊME sha : l'A/B décisif est reproduit à
l'octet.

## LES RUNS DU TEST DISCRIMINANT (ajoutés après le renversement)

```
dc98bb9ba4896159  run-regime.log    M1 loupe → 0 px · M2 champ → 103 px · M3 « à la Reda » → 103 px
dc98bb9ba4896159  run-regime2.log   REJEU — IDENTIQUE AU BIT
                  run-banc-v2-1.log banc recadré : 7 OK · 0 KO · 1 CP tombée · 1 ROUGE CONNU (B40)
```
