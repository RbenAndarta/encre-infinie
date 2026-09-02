# Bloc 2 — tous les KO du pupitre et les constats n°28-32 corrigés, chaque ligne rejouée OK

Campagne de finalisation, 2026-09-02 04:34. Branche `vague10-theme`, `main` intact. Un commit par tranche,
deux passes de garde `hot-path-guard` (Opus) par tranche, bancs verts, `npm run build` 0.

## Le résultat en une ligne

**7 KO / constats sur 7 corrigés et rejoués OK**, plus un constat NEUF trouvé et corrigé (n°33).
Aucun « parqué ». Rejeu complet du pupitre sur l'arbre final : `73/73, 0 sans preuve`.

| KO | commit | ce qui a été corrigé | ligne rejouée |
|---|---|---|---|
| D111 pointe effilée hors lasso | 2ffbcab | T2 honore la continuité de T1 à rayon nul (`dedans.length === 0`) | D111 | OK | 6 découpes, 18 morceaux, encre 2.35 %, 0 résidu(s) de pointe (2 pts, x ≈ 833) + 4 copeaux légitimes ; oracle : |
| V9 Échap avalé sous un curseur | 0d558ba | `src/champs.ts` : un contrôle qui se règle n'est pas un champ de saisie ; les 3 jumeaux remplacés | V9 | OK | HSB : aperçu vivant, ⌘Z refusé (« Ajustement en cours — Appliquer, Annuler »), Échap ok / au bit focus documen |
| J9 = dette B54 export PNG | 1e59910 | cible d'extraction avec depth + stencil, depthMask forcé ; B54 SOLDÉE | J9 | OK | montage B54 (ancien sous loupe, zoom ×1.0e+6, papier #f7f5f0) : trait frais rouge (order 3 > 2) → ÉCRAN 109 px |
| n°29 (a) Alpha Lock perdu au glisser | f191b52 | mesh individuel : blend alpha-lock + opacité directe (porte unique) | N29 | OK | repos : couleur 30.3 % de la fenêtre · PENDANT : 23.4 % (confinée), centre dx 148 px (suit) · après : 23.4 % |
| **n°33 (neuf)** trait invisible sous Alpha Lock à opacité < 1 | f191b52 | ruban vif : opacité directe, alpha remis à 1, répliques copient l'alpha | banc alpha-lock 12/12 |
| n°30 Entrée valide | eb3507f | ⏎ valide dès qu'un geste a modifié, vide, rend la brosse ; Échap en vol annule et garde | N30 | OK | ⏎ : sélection 0, outil paint (bouton brosse), déplacement conservé — demande CODÉE |
| n°32 popovers | d664bf5 | le premier posé ferme le panneau non flottant et est consommé | N32 | OK | brosses : trait +0, popover fermé · couleur : trait +0, popover fermé · contre-preuve sans popover : trait +1 |
| n°28 nœud jaune | 6da69d9 | jaune sous la boîte, cadre orienté englobant, marqueur « Cadre », mémo de coût | N28 | OK | vert : encre -7°→-32° (attendu -32°), boîte 0°, champ 0, vignette changée · jaune SOUS la boîte : boîte -25°,  |

Bloc 1 (rappel) : encre fine, cb929ec, banc rouge nu / vert patché.

## Arbitrages rendus à la place de Reda (tous réversibles, tous nommés)

1. **Plafond d'export gardé à 12 Mpx** malgré +24 o/px de profondeur (1,3 Go transitoires au pire) :
   10 Mpx aurait refusé le preset 4096 en 3:2. À rejuger sur ta machine.
2. **Trait translucide sous Alpha Lock : visible pendant le geste, un peu plus dense aux jointures**,
   plutôt qu'invisible puis apparaissant d'un coup. « Verrou d'épaisseur + Alpha Lock + 50 % » porte
   cet assombrissement en permanence — à juger au ressenti.
3. **⏎ ferme le chemin ouvert du lasso tant que rien n'a bougé, valide dès qu'un geste a modifié** ;
   ⏎ pendant un geste est refusé avec toast (le commettre en vol : ta décision).
4. **Popovers : Guides et Calques se ferment aussi au premier trait** (Procreate fait pareil). Si tu
   veux garder Calques ouvert en dessinant : `setPopoverFlottant('calques', true)`, une ligne.
5. **Nœud jaune sous la boîte, cadre englobant sur les bbox des traits** (un peu lâche sur un trait
   fin en diagonale) ; Échap pointe posée sans mouvement désarme et garde la sélection.

## Instruments corrigés (dettes créées par les correctifs eux-mêmes)

La fermeture des popovers (n°32) a cassé trois parcours qui laissaient un panneau ouvert avant un
geste (N28, N29, V8 guides, M3 surface floutée) : c'est le contrat d'entrée qui a changé, pas
l'app. Les parcours ferment maintenant le panneau avant chaque trait, avec une prémisse qui le dit
(leçon n°126 : rejouer TOUT le pupitre après un changement de contrat d'entrée).

## Reste ouvert, nommé (hors campagne)

- vignettes de calque extraites sans profondeur (src/layers.ts, même classe que B54) ;
- aperçu de DÉCOUPE (`buildPreviewHost`) qui n'honore pas alphaLocked ;
- contour pointillé du lasso resté à l'ancien endroit après un déplacement ;
- rotation du cadre au nœud jaune : O(sélection) par pointermove (enveloppe convexe = tranche) ;
- `src/nav.ts:157` (Espace) sans prédicat de champ ; `banc-gestes-interrompus` instable sous charge.
