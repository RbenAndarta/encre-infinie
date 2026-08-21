# ERRATA — la « réserve composite » du verdict T3-clip est RÉFUTÉE (2026-08-21)

> Les archives ne se réécrivent pas : `verdict-garde-t3clip.md` reste tel qu'il
> a été rendu. Ce fichier corrige sa lecture. Réfutation établie par la tranche
> de réparation du banc (commit `a3a1ebd`, audit post-campagne ZOOM∞, GO Reda),
> vérifiée par garde adverse (chiffres recoupés ligne à ligne aux sorties
> brutes de la ligne de base rejouée).

## Ce que le verdict archivé affirmait (§ 6, « réserve composite »)

« `composite : bord 10^-1, structure 10^-1` contre `direct : bord 10^13,
structure 10^15` » — le chemin composite semblait EFFONDRÉ au zoom profond, et
la réserve a été rangée en « chantier nommé » (le « mur composite » des
réserves de campagne).

## Ce qui était vraiment en cause : l'instrument, pas le moteur

La section MUR de `bancs/banc-zoom-profond.mjs` relevait sa pose `avant`
AVANT le pan de `PAN_AVANT = (777, 333)` px et le tracé, puis les blocs
contre-preuve et composite restauraient cette pose SANS ré-appliquer le pan :
la fenêtre de mesure tombait à 333 px du trait de référence. L'instrument
d'écran rendait 0/200 colonnes vivantes — il était mort, et son zéro a été lu
comme un effondrement du composite. (Constat BLOQUANT de l'audit ; le
commentaire du banc affirmait l'inverse du code, motif de la leçon n°116.)

## La mesure, fenêtre remise sur le trait (ligne de base rejouée, `a3a1ebd`)

| grandeur                  | publié (fenêtre à 333 px) | mesuré (fenêtre sur le trait) |
|---------------------------|---------------------------|-------------------------------|
| enveloppe COMPOSITE       | bord 10^-1 · structure 10^-1 | **bord 10^13 · structure 10^15** |
| enveloppe DIRECTE         | bord 10^13 · structure 10^15 | bord 10^13 · structure 10^15 (inchangée) |
| accord stage/écran        | non mesurable (instrument mort) | **12 paliers jugés · écart max 0,0000 px** |
| colonnes vivantes         | 0/200                     | **200/200 à tous les paliers** |
| section MUR               | 7 OK · 6 KO               | 12 OK · 3 KO                  |

**Direct et composite sont identiques.** Le cas de verdict reste KO, mais parce
que son prédicat exige un bord tenu à 10^15 alors qu'AUCUN des deux chemins ne
le tient au-delà de 10^13 (résidu +5,332 px écran à 10^14) : c'est le défaut du
zoom profond phase 2 (T2b-2), compté une seconde fois — pas un défaut du
compositeur.

## Conséquences

- La réserve « mur composite » des dossiers et mémoires de campagne est LEVÉE.
- Trois des six rouges publiés par la section MUR de la campagne étaient des
  faux (l'instrument mesurait la barre d'outils) ; les rouges restants sont
  documentés au message du commit `a3a1ebd` et au rapport de tranche.
- `docs/zoom-profond.md` § « Le compositeur par FBO est hors de cause » avait
  déjà mesuré direct = composite sur dix paliers (constat n°22) — les deux
  mesures concordent désormais.

Sources : message de commit `a3a1ebd` ; rapport de tranche
`audit-2026-08-21/rapport-fix-zoom-profond.md` § 0 (archivé au dépôt, table
recoupée aux bruts par la garde delta) ; l'accusation d'origine :
`verdict-garde-t3clip.md` § 6.
