# Bloc 4 — le corpus des bancs, familles E, G, O, Q (138 cas), dettes A3 et 11A-1

Campagne de finalisation, 2026-09-02 06:42 (clos après les correctifs, voir « Les KO et leur sort »). Workflow de
4 agents Opus (un par famille) + un agent de rejeu par KO avant de le retenir (20 agents, 52 min).
Serveur 5174, tout en `?seed=N`. Verdicts : `joue/<ID>.json`, parcours `bancs/parcours/corpus-*.mjs`.

## En une ligne

**138/138 cas joués**, premier passage OK:118 · KO:15 · MAIN:5 ; 1 KO réfuté au rejeu (E30), **14 KO réels** dont 3 méta-cas d'instrument (Q16, Q17, Q24) ; **après correctifs et rejeu final : OK:130 · KO:3 (les 3 parqués) · MAIN:5** (trous assumés du corpus : O17, O18, G34, Q19, Q29 — à la main de Reda).

## Dettes soldées avec chiffre

- **11A-1** (7fb975b) : banc `banc:pannes` rouge 8 OK / 17 KO sur l'arbre nu → 41/41 ; jet unique
  1 pageerror → 0 ; base morte 2 pageerror/cycle et `lastWriteAt` +4 431 ms → 0 et figé ; ouverture
  bloquée promesse pendue > 8 s / Galerie occupée à vie → réglée, bandeau fatal nommé.
- **A3** (cfc0493) : banc `banc:a3` 8/8, fenêtre de clip contient son ancre après le rite (1/1),
  `retessFenetre` 0 → 0 ; le chiffre de l'enquête (0 → 4) non rejoué (masqué par la LOD du cran de zoom).

## Les KO et leur sort

| KO | famille | ce qui casse | sort |
|---|---|---|---|
| E21 / E22 / E23 | E | après un lasso à main levée, les booléens partent d'un mémo vide (⇧ remplace, Intersecter → [], ⌥ ne retire jamais) | **CORRIGÉ** 0737cc0 (main.ts `handlePointerDown` : une seule question « ce posé ouvre-t-il un geste neuf ? » — `if (!lassoReprise \|\| selMemo === null)`) ; rejoués OK, banc:t3 cas 6 vert |
| E17 | E | mode Automatic armé, le seuil n'est affiché nulle part avant le geste | **CORRIGÉ** 0737cc0 (l'onglet lit « Automatic N % », écrit une fois par fin de geste dans `finAutoGeste`, chasse fixe + min-width) ; rejoué OK |
| E42 | E | le popover Simplifier reste ouvert après Appliquer | **CORRIGÉ** 0737cc0 (`togglePopover(null)` sur le seul chemin de succès ; les refus le laissent ouvert, contre-preuve) ; rejoué OK |
| E30 | E | fourmis : frontière reconstruite 11-13×/400 ms caméra immobile | RÉFUTÉ au rejeu (mémo de frontière) |
| G20 | G | une rangée lâchée hors du panneau est déposée quand même | **CORRIGÉ** bf805f0 (rowdrag.ts `surLaListe` : rect des rangées ∩ host ± 6 px, hors liste = annulation) ; rejoué OK, banc:drag-rangees 30/30 |
| G30 | G | dupliquer un calque perd ses effets raster | **CORRIGÉ** 0737cc0 (fx engagés + masque recopiés par `setFx`/`setMasque` avant le `history.push`) ; **G30bis** trouvé par la garde : la copie perdait aussi opacité, fusion, visibilité, Alpha Lock, écrêtage, verrou → corrigé dans la tranche suivante ; G30 rejoué OK avec ⌘Z/⌘⇧Z |
| O09 | O | deux doigts posés pendant un trait stylet détruisent le trait en cours (le corpus attend « le trait continue ») | **PARQUÉ** : c'est le contrat de la vague 4 (paume brève = le trait EN COURS meurt, le précédent survit — pupitre D81, décision de Reda du 19/08) ; la ligne du corpus contredit le pupitre, à trancher par Reda |
| O13 | O | `window.blur` avec deux doigts posés ne purge pas la table des contacts | **CORRIGÉ** a5ad386 (nav.ts : le `blur` purge `touches`) ; rejoué OK |
| O28 | O | aucun `dragover`/`drop` : un fichier lâché fait NAVIGUER Chrome hors du document | **CORRIGÉ** a5ad386 (nav.ts : `dragover`/`drop` avec `preventDefault`, hook `importerFichier` optionnel NON câblé — l'import par dépôt reste un arbitrage) ; rejoué OK (.png et .exe) |
| O30 | O | ⌘V sans ⌘C est muet | **CORRIGÉ** 0737cc0 (toast « Rien à coller », sans preventDefault ni pas d'undo) ; rejoué OK |
| Q06 | Q | Échap pendant un drag avec un popover ouvert annule le drag et laisse le popover | **PARQUÉ** : un Échap ne fait qu'une chose (N30 : en vol, il annule le geste) ; depuis N32 un popover ancré ne survit pas au posé qui démarre le drag — le cas ne concerne que le compagnon détaché |
| Q16 | Q | le harnais ne refuse pas une fenêtre occluse | **CORRIGÉ** (bancs/harnais.mjs : garde `visibilityState`, inerte en headless) |
| Q17 | Q | le harnais ne détecte pas un cas transitoire joué sans `ticker.stop()` | **PARQUÉ** : c'est une discipline par banc (docs/corpus-bancs.md § Doctrine), pas un garde générique possible sans connaître le cas |
| Q24 | Q | prémisse de la leçon n°22 fausse (Chrome quantifie en float32, n'arrondit pas à l'entier) | **CORRIGÉ** (docs/lecons-erreurs.md n°22 + ligne Q24 de docs/corpus-bancs.md ; le parcours teste désormais la prémisse VRAIE : quantification float32 aux deux instruments) ; rejoué OK |

## Arbitrages rendus à la place de Reda pendant les correctifs (réversibles)

| # | Question | Décision prise | Pourquoi | Pour Reda |
|---|---|---|---|---|
| A1 | Après une composition (⇧/⌥/Intersecter), l'armement `selBool` survit tant que le chemin du lasso reste ouvert, alors que le toast promet « le prochain geste ». | GARDÉ. Sortie = Échap (assertion ajoutée en E23). | Le relâcher casserait la reprise « lever puis reposer » d'un lasso armé : le mémo et l'armement vont ensemble. Un drapeau « armement consommé » serait un état transitoire neuf avec toute sa checklist. | Si un second lasso qui compose sans qu'il l'ait redemandé le surprend → tranche à part. |
| A2 | ⌘V sans rien de copié parle (toast) ; un « Coller » système (clic droit) reste muet (O29 : aucun toast trompeur). | Asymétrie GARDÉE. | Le geste clavier est intentionnel, l'événement `paste` système est ambigu. | Choix, pas évidence. |
| A3 | Pendant une composition de texte, ⌘V affiche le toast « Rien à coller — copie d'abord une sélection », hors sujet. | GARDÉ tel quel, noté. | Aucun collage de texte n'existe ; conditionner le toast mélangerait deux sujets. À reprendre le jour où « coller du texte » existera. | — |
| A4 | E18/E39/E40 (puis G32 au rejeu final) étaient rouges à l'arrivée du correcteur : leurs boutons vivent désormais sous « Plus ⋯ » / barre Transformation (d91f755, deux barres). | Dette d'INSTRUMENT : parcours reroutés par `cliquerBarreSelection` (pilote.mjs), aucun code produit touché. | Même leçon que N32 : un changement de contrat d'entrée casse les parcours qui cliquaient en direct. | — |
| A5 | G30bis : la copie d'un calque VERROUILLÉ doit-elle être verrouillée ? | OUI, verrouillée (652b142). | Procreate duplique le calque entier, réglages compris ; « la même chose, en double ». Les deux refus du posé de pinceau parlent, rien n'est muet. | Si dupliquer sert surtout à « faire une copie de travail », déverrouiller la copie serait l'autre lecture. |
| A6 | Le collage-en-calque (⌘V en calque) ne reprend qu'opacité, fusion et écrêtage ; dupliquer reprend désormais tout. | Asymétrie LAISSÉE, versée au suivi. | Hors périmètre du diff ; deux gestes qui ne promettent pas exactement la même chose (coller = de l'encre venue d'ailleurs). | À aligner si Reda veut que « coller en calque » clone aussi visibilité/Alpha Lock/assistance/verrou. |

Contre-preuves complaisantes préexistantes signalées, non touchées : E16 et E29 auto-testent leurs propres oracles (« PASSE — BANC COMPLAISANT ») ; E09/E10 ont un NON JOUÉ chacun (chemin de sélection illisible en coordonnées). Banc `banc:vignettes` : 2 NON JOUÉS = comparaison `ENCRE_TEMOIN` non montée, condition préexistante.

## Table complète (une ligne par cas)

Rejeu FINAL sur l'arbre committé (652b142) : 138 cas — OK:130 · KO:3 · MAIN:5. Les KO restants sont les trois parqués (O09, Q06, Q17). Verdicts dans `joue/<ID>.json`, captures dans `captures/`.

| id | verdict | mode | preuve | date |
|---|---|---|---|---|
| E01 | OK | SCRIPTÉ | haricot concave 20 sommets / 6 traits : prévu [1,2,3] — pris [1,2,3] ; 0 découpe armée | 2026-09-02 07:54 |
| E02 | OK | SCRIPTÉ | 2 sabotages de l’oracle TOMBENT (inversion → [0,4,5,6], ×0,5 → []) contre pris [1,2,3] | 2026-09-02 07:54 |
| E03 | OK | SCRIPTÉ | lasso en 8 (2 lobes opposés) : [1,2] — identique aux 3 rejeux ; règle déclarée « OK — 40 cas : simple ≡ pair-impair, inclusion re » | 2026-09-02 07:54 |
| E04 | OK | SCRIPTÉ | 49 points, 8 recroisements du départ : pris [1,2] / dedans [1,2] — 0 fuite, 0 oubli | 2026-09-02 07:54 |
| E05 | OK | SCRIPTÉ | lasso 200×150 px dans le vide : 0 pris, barre fermée, undo 1→1 | 2026-09-02 07:54 |
| E06 | OK | SCRIPTÉ | down/up sans move sur le trait 1 : sélection [1], cheminOuvert null | 2026-09-02 07:54 |
| E07 | OK | SCRIPTÉ | 2 sommets dans le vide : 0 pris, 0 erreur ; le chemin reste ouvert (régime « reposer pour continuer »), un lasso ailleurs ne s’y raccroche pas, Échap  | 2026-09-02 07:54 |
| E08 | OK | SCRIPTÉ | ?seed=100000, 300 sommets : 36 pris, 34 dedans, 23 à cheval, fuite 0 %, 5154 ms | 2026-09-02 07:55 |
| E09 | OK | SCRIPTÉ | drag 400×250 : témoins ±10 px des 4 bords → dedans [1,3,5,7], fuite [] ; poignées undefined | 2026-09-02 07:55 |
| E10 | OK | SCRIPTÉ | drag 400×250 en Ellipse : 8/8 témoins à 0,94 r pris, 0/8 à 1,06 r pris — frontière conforme à l’équation à ±6 % | 2026-09-02 07:55 |
| E11 | OK | SCRIPTÉ | down/up au même pixel en mode Rectangle, sur du papier : 0 pris (2 traits vivants) | 2026-09-02 07:55 |
| E12 | OK | SCRIPTÉ | 5 taps → 5 sommets, pause 700 ms → 5, +3 taps → 8, ⏎ → null et 1 trait(s) pris | 2026-09-02 07:56 |
| E13 | OK | SCRIPTÉ | 5 taps + Échap : cheminOuvert null, 0 sélection, undo 1→1, tap suivant = 1 sommet | 2026-09-02 07:56 |
| E14 | OK | SCRIPTÉ | 5 taps puis touche B : outil brosse, cheminOuvert null, 0 sélection | 2026-09-02 07:56 |
| E15 | OK | SCRIPTÉ | réf #1c1c1e : seuil 20 → 1 traits, seuil 60 → 6 ; ensembles ≡ distanceRgb recalculée | 2026-09-02 07:56 |
| E16 | OK | SCRIPTÉ | sain : 3000 cas, 0 échec ; saboté(1) : {"e":1511,"i":0,"nb":100} — chiffré rouge | 2026-09-02 07:56 |
| E17 | OK | SCRIPTÉ | Automatic armé (onglet .actif) : le seuil 15 % est porté par le libellé de l’onglet avant le geste (1 élément(s)) et après extinction du toast (1) — l | 2026-09-02 07:56 |
| E18 | OK | SCRIPTÉ | couleur: pris 4 / prévu 4 · brosse: pris 6 / prévu 6 · calque: pris 6 / prévu 6 | 2026-09-02 07:56 |
| E19 | OK | SCRIPTÉ | ⌘A → 5 pris (prévu 5, calque actif), barre ouverte ; ⇧⌘A → 0, barre fermée | 2026-09-02 07:56 |
| E20 | OK | SCRIPTÉ | calque actif masqué, ⌘A × 10 → [0,0,0,0,0,0,0,0,0,0] : comportement unique, 0 trait(s) pris | 2026-09-02 07:56 |
| E21 | OK | SCRIPTÉ | 3 pris + ⇧-lasso sur 2 → [1,2,3,4,5] = union exacte | 2026-09-02 07:56 |
| E22 | OK | SCRIPTÉ | 5 pris − ⌥-lasso sur 2 → [1,2,3] (mémo frais) et [1,2,3] (après lasso à main levée) ; tessGeo identique au bit ; ⌥ dès le POSÉ = pipette (0→13), diver | 2026-09-02 07:56 |
| E23 | OK | SCRIPTÉ | A(4) ∩ B(4) → [3,4] | 2026-09-02 07:57 |
| E24 | OK | SCRIPTÉ | 3/11 → Inverser 8 → re-Inverser [1,2,3] (identique au départ) | 2026-09-02 07:57 |
| E25 | OK | SCRIPTÉ | ⇧-lasso sur sélection vide → [1,2] (= lasso simple), 0 erreur | 2026-09-02 07:57 |
| E26 | OK | SCRIPTÉ | pile [1,2,3,4] : clic → [4] (dessus) ; ⌘clic ×4 → [3,2,1,4] | 2026-09-02 07:57 |
| E27 | OK | SCRIPTÉ | 1 pris → clic dans le vide → 0 pris, barre fermée | 2026-09-02 07:57 |
| E28 | OK | CHROME-RÉEL | zone 60×12 px au cœur d’un trait opaque : ΔRVB 142.62 pour un seuil dMax 24 ; teinteSel() sans échec (pireOpaque dMax 66) | 2026-09-02 07:59 |
| E29 | OK | SCRIPTÉ | sain 1808 cas / 0 échec ; saboté(1) 12 échec(s) ; saboté(2) 0 | 2026-09-02 07:57 |
| E30 | OK | SCRIPTÉ | fourmis armées : ΔRVB cœur 146.00 (liseré exclu, marge 30 px) ; mémo de frontière : 0 reconstruction en 400 ms fourmis ÉTEINTES (26 frames), 12 pour 2 | 2026-09-02 07:57 |
| E31 | OK | SCRIPTÉ | ⌘Z sans lâcher : mounted 0→1→0, 2 traits vivants, déplacement final 200.0 px, papier (640,640) [0,0,0,0] | 2026-09-02 07:57 |
| E32 | OK | SCRIPTÉ | Suppr pendant le drag : deleted=true, mounted 0→0, ΔRVB(couloir, papier) 0.00 | 2026-09-02 07:57 |
| E33 | OK | SCRIPTÉ | Échap en plein drag (parti de 286 px) : mounted 0→3→0→0 ; centroïdes revenus à 0.0/0.0/0.0/0.0 px | 2026-09-02 07:57 |
| E34 | OK | SCRIPTÉ | ?seed=100000 : 2 traits pris, déplacés de 300…300 px, encre rendue à l’arrivée | 2026-09-02 07:57 |
| E35 | OK | SCRIPTÉ | 8 étapes de 55 px, boîte saisie en son centre : ΔRVB 76.68/77.77/76.68/76.68/76.68/76.68/76.68/76.68 — 8/8 visibles, alpha min 111 | 2026-09-02 07:58 |
| E36 | OK | SCRIPTÉ | trait pression 25 pts, déplacé → re-sélectionné → redéplacé : 387→387 sommets, écart de forme max 0.00000 | 2026-09-02 07:58 |
| E37 | OK | SCRIPTÉ | 20 × → = 20.00 u, ⇧→ = 10.00 u ; nudge retombé à faux avant mesure | 2026-09-02 07:58 |
| E38 | OK | SCRIPTÉ | salve de 6 → clic ailleurs : nudge false, done 2→3→3→4 ; ancien trait immobile (0.00 px) | 2026-09-02 07:58 |
| E39 | OK | SCRIPTÉ | distance centre→sélection 463 → 0 unités après Recentrer ; encre rendue au centre (pin() non appelé avant mesure) | 2026-09-02 07:58 |
| E40 | OK | SCRIPTÉ | verrou : 0 pris et 0 px de déplacement ; après « Tout déverrouiller » → [1] (leurre 2 ignoré) | 2026-09-02 07:58 |
| E41 | OK | SCRIPTÉ | ⌘G → groupe 0, clic → 4 pris, dx 200/200/200/200 ; ⇧⌘G → null, empreinte d’ordre identique | 2026-09-02 07:58 |
| E42 | OK | SCRIPTÉ | simplify() : −10.3 % prévu, déviation 0.2407 px ; appliqué 39→35 pts (−10.3 %) ; popover après Appliquer : {"classe":false,"visible":false,"style":"no | 2026-09-02 07:58 |
| G01 | OK | SCRIPTÉ | fermé « none » → ouvert « flex » → refermé « none » | 2026-09-02 07:45 |
| G02 | OK | SCRIPTÉ | bouton OK · touche L OK · QuickMenu flex puis none | 2026-09-02 07:45 |
| G03 | OK | SCRIPTÉ | 1→2 calques, actif=1 (né 1), rang 1 | 2026-09-02 07:45 |
| G04 | OK | SCRIPTÉ | dernier calque : menu ouvert, « Supprimer » DÉSACTIVÉ ; onDelete inerte (1→1) ; à 2 calques 2→1 | 2026-09-02 07:45 |
| G05 | OK | SCRIPTÉ | vide → « Calque 1 » (initial « Calque 1 ») ; 36 car. → 24 car. | 2026-09-02 07:45 |
| G06 | OK | SCRIPTÉ | plein : 528/5280 px encrés ; calque vide né : 0 px | 2026-09-02 07:45 |
| G07 | OK | SCRIPTÉ | vignette 528px/hash 945124173 → 528px/hash 945124173 ; vue vidée (0/420000) | 2026-09-02 07:45 |
| G08 | OK | SCRIPTÉ | A visFrac 0.587 → 1232 px ; B visFrac 0.626 → 1170 px ; C (hors vue) visFrac 0/screenFrac 0 → vignette gardée | 2026-09-02 07:46 |
| G09 | OK | SCRIPTÉ | collage ×3 : immédiat 0/0/0 px (3 ms) → après repos 572/572/572 px | 2026-09-02 07:46 |
| G10 | OK | SCRIPTÉ | masqué (⌘Z sous le masque) : hash inchangé 847314132 ; ré-affiché : 838→810 px, hash 978689086 ; solo : gardée | 2026-09-02 07:46 |
| G11 | OK | SCRIPTÉ | visible : 18231 → 0 → 18231 px ; blendMode multiply : 18231 px (inchangé) | 2026-09-02 07:46 |
| G12 | OK | SCRIPTÉ | Cb #1c1c1e · Cs #2e9245 — écarts à l’oracle : normal 0, multiply 0, screen 0, add 0, overlay 0 | 2026-09-02 07:46 |
| G13 | OK | SCRIPTÉ | Cb #1c1c1e Cs #2e9245 — 100 % 46/146/69 · 50 % 37/87/49 (oracle 37/87/50) · retour identique true | 2026-09-02 07:46 |
| G14 | OK | SCRIPTÉ | sur encre Δ=175 · à côté Δ=0 | 2026-09-02 07:46 |
| G15 | OK | SCRIPTÉ | solo 1 : bas 3120→0→3120 px, chip « block », 1 pastille S | 2026-09-02 07:46 |
| G16 | OK | SCRIPTÉ | 2→1 calques ; encre A 8840→8840, B 8012→8012 ; trou 35→35 px ; ordre relatif préservé | 2026-09-02 07:46 |
| G17 | OK | SCRIPTÉ | 2 calques composite=true → 1 calque composite=false → +Alpha Lock composite=true | 2026-09-02 07:46 |
| G18 | OK | SCRIPTÉ | [0,1,2] → [2,0,1] (attendu [2,0,1]), résidus 0/0/0 | 2026-09-02 07:46 |
| G19 | OK | SCRIPTÉ | 2 glissers (souris + tactile) : gaps 1→0 · résidus 0/0/0 · ordre [1,0,2] | 2026-09-02 07:46 |
| G20 | OK | SCRIPTÉ | latéral (x 120, y 216) [0,1,2]→[0,1,2] · sous le panneau (y 601) [0,1,2]→[0,1,2] · à l’aplomb (y 601) [0,1,2]→[0,1,2] · sorti puis rentré [0,1,2]→[2,0 | 2026-09-02 07:46 |
| G21 | OK | SCRIPTÉ | fermé none → ouvert block (11 items) → Échap none → clic dehors none | 2026-09-02 07:47 |
| G22 | OK | SCRIPTÉ | 5 sélectionnés → calque masqué → sélection 5 (stable 5/5/5) | 2026-09-02 07:47 |
| G23 | OK | SCRIPTÉ | verrou posé pendant le glisser : 2 → 3 traits, mounted 0, refus ensuite OK, 0 erreur(s) | 2026-09-02 07:47 |
| G24 | OK | SCRIPTÉ | 4 traits → 0 après scrub (4 demi-tours) → 4 après ⌘Z | 2026-09-02 07:47 |
| G25 | OK | SCRIPTÉ | cercle 3 doigts : 4 → 4 traits ; dérive 1.543/0.35, refus 2 | 2026-09-02 07:47 |
| G26 | OK | SCRIPTÉ | hachures 4→4 · DEUX 4→4 · TAP 4→4 · PINCEMENT 4→4 · FAIBLE 4→4 · LENT 4→4 ; franc 4→0 | 2026-09-02 07:47 |
| G27 | OK | SCRIPTÉ | 2 passes franches + 1 demi-tour à 45° : 4 → 4 traits, demi-tours 0→2 | 2026-09-02 07:47 |
| G28 | OK | SCRIPTÉ | fond Δ=379 · encre Δ=0 · calques 1→1, traits 2→2 | 2026-09-02 07:47 |
| G29 | OK | SCRIPTÉ | 20 calques : frame 16.6→16.6 ms (p90 18), composite true, compose 6.5 | 2026-09-02 07:47 |
| G30 | OK | SCRIPTÉ | flou sur 0 → copie 1 : 2/2 traits suivis, effets [{"passe":"flou","r":{"rayon":18}}] (source [{"passe":"flou","r":{"rayon":18}}]) ; réglages {"id":1," | 2026-09-02 07:48 |
| G31 | OK | SCRIPTÉ | absente → présente (« ≈ », fxDoc [{"layerId":0,"passes":[{"passe":"flou","r":{"rayon":18}}]}]) → absente (fxDoc []) | 2026-09-02 07:48 |
| G32 | OK | SCRIPTÉ | 4 traits de 2 calques → « Copier » : [5,6,7,8] dans 2 calque(s) neuf(s) (sources [1,2,3,4]) | 2026-09-02 07:55 |
| G33 | OK | SCRIPTÉ | simulation : {"simule":true,"avant":5,"apres":5,"gagne":0,"traits":5} — strokes 5→5, nextOrder 5→5, empreinte identique | 2026-09-02 07:48 |
| G34 | MAIN | SCRIPTÉ | INERTIE prouvée ({"simule":false,"avant":7,"apres":7,"gagne":0,"traits":7,"ms":0.2}, empreinte identique, rendu 48128→48128 px) — mais un document ?se | 2026-09-02 07:48 |
| G35 | OK | SCRIPTÉ | repos {"simule":false,"avant":2,"apres":2,"gagne":0,"traits":2,"ms":0.2} · pendant le geste {"refus":"geste ou sélection en cours — recompacter recons | 2026-09-02 07:48 |
| G36 | OK | SCRIPTÉ | nextOrder 5→5, strokes 5→6, plancherOrdre 0→0 (absolu) | 2026-09-02 07:48 |
| O01 | OK | SCRIPTÉ | table [0,0,1,2,2,2,2,2,2,2,2] ; gestes(1) fait rougir exactement les 2 cas de queue (6 et 10 doigts) | 2026-09-02 07:43 |
| O02 | OK | SCRIPTÉ | 4 → 3 traits sur un tap 2 doigts (60 ms) ; tap 1 doigt inerte (4) | 2026-09-02 07:43 |
| O03 | OK | SCRIPTÉ | 4 → 3 → 4 (undo par 2 doigts, redo par 3), ids identiques | 2026-09-02 07:43 |
| O04 | OK | SCRIPTÉ | 4 doigts 2→3, 5 doigts 3→4 (Rétablir) ; table[2]=1 ≠ table[4]=table[5]=2 | 2026-09-02 07:43 |
| O05 | OK | SCRIPTÉ | 6 contacts brefs : 3 → 4 (Rétablir) ; gestes(1) fait rougir le cas 6 doigts | 2026-09-02 07:43 |
| O06 | OK | SCRIPTÉ | 800 ms inerte au seuil 350 ; seuil réglé à 800 → 500 ms devient un tap (4→3) ; 1100 ms reste inerte | 2026-09-02 07:43 |
| O07 | OK | SCRIPTÉ | le contrôle borne à [120; 800] ms — 0 est inatteignable et l’étiquette annonce « 120 ms » ; à 120 ms un tap bref passe, 320 ms non | 2026-09-02 07:44 |
| O08 | OK | SCRIPTÉ | 3 taps réassignés → table [0,0,2,1,0,2,2,2,2,2,2] ; Réinitialiser rend [0,0,1,2,2,2,2,2,2,2,2] et les 4 <select> le montrent | 2026-09-02 07:44 |
| O09 | KO | SCRIPTÉ | témoin apparié (même chemin, 0 doigt) = 4→5 ; avec 2 doigts le trait EN COURS est ABANDONNÉ (5 → 5, attendu 6), aucun undo | 2026-09-02 07:44 |
| O10 | OK | SCRIPTÉ | 10/10 essais identiques : le stylet trace (1 trait) ET le pinch continue de zoomer sous lui (ratio 1.48) ; la molette, elle, est bloquée pendant le tr | 2026-09-02 07:44 |
| O11 | OK | SCRIPTÉ | doigt levé à x=1400 : pose {"x":-325.61,"y":0,"z":7.25,"a":0} inchangée après 2 moves innocents ; tap 2 doigts remarche (4→3) | 2026-09-02 07:44 |
| O12 | OK | SCRIPTÉ | sortie de secours filtrée par porteur : pointerup étranger → trait entier (412 px monde, 21 pts) ; pointerup du porteur 2 → trait tronqué (172 px, 9 p | 2026-09-02 07:44 |
| O13 | OK | SCRIPTÉ | blur avec 2 contacts : pose gelée, doigt suivant dessine | 2026-09-02 07:44 |
| O14 | OK | SCRIPTÉ | pointerout sans up : rien de perdu (3) ; filet blur referme ; trait suivant né (5) et tap 2 doigts vivant (4) | 2026-09-02 07:44 |
| O15 | OK | SCRIPTÉ | le geste garde son type d’origine : posé pen → 1 point à p=0.9, les 14 moves `touch` (p=0,2) sont ignorés et ne créent aucun trait ; témoin tout-pen = | 2026-09-02 07:44 |
| O16 | OK | SCRIPTÉ | 1 doigt → +1 trait, caméra fixe ; 2 doigts → 0 trait, caméra {"x":0,"y":0,"z":1,"a":0} → {"x":-130.9,"y":0,"z":1,"a":0} | 2026-09-02 07:44 |
| O17 | MAIN | MAIN | MAIN — TROU ASSUMÉ du corpus (§3 « Ce que Chrome fausse par construction ») : `getCoalescedEvents` dépend du PILOTE et de la fenêtre. Le harnais dispa | 2026-09-02 07:44 |
| O18 | MAIN | MAIN | MAIN — Même trou (§3) : la chute de fréquence d’échantillonnage quand le curseur SORT de la fenêtre est une propriété du système de fenêtrage et du pi | 2026-09-02 07:44 |
| O19 | OK | SCRIPTÉ | frottement franc (+60/−60/+60/−30 px, 3 doigts) : 4 → 0 traits, toast « Calque vidé — ⌘Z pour annuler », 3 demi-tours / 0 refus ; ⌘Z rend les 4 | 2026-09-02 07:44 |
| O20 | OK | SCRIPTÉ | 7 contre-preuves INERTES (hachures courtes (±18 px):4 · va-et-vient à DEUX doigts:4 · tap 3 doigts (sans mouvement):4 · pincement à 3 doigts:4 · cercl | 2026-09-02 07:44 |
| O21 | OK | SCRIPTÉ | cercle 3 doigts : deriveVue 1.631 (seuil 0.35), 5 refus, 0 trait perdu ; le rectiligne, lui, passe sans refus et vide | 2026-09-02 07:45 |
| O22 | OK | SCRIPTÉ | pinch sur 2 rangées du panneau Calques : 2 → 2 calques (pinch-to-merge n’existe pas), caméra 0.00∣1.00000 inchangée | 2026-09-02 07:45 |
| O23 | OK | SCRIPTÉ | Espace + pan à 2 doigts, 4 essais : Δx [-80,-80,-80,-80] (stable), Δzoom [0,0,0,0], aucun trait parasite, pas de latch d’Espace | 2026-09-02 07:45 |
| O24 | OK | SCRIPTÉ | 5 crans de molette en plein trait : zoom 1 intact, trait de 19 points sans recul (saut max 20 px monde) ; hors tracé la même molette zoome 1 → 0.23730 | 2026-09-02 07:45 |
| O25 | OK | SCRIPTÉ | wheel sans ctrl (Δ 12,5/7,5 ×8) : PAN 0,0 → 100,60, zoom 1 intact ; avec ctrl : zoom 1 → 1.12306 | 2026-09-02 07:45 |
| O26 | OK | SCRIPTÉ | souris à crans : ×1.25/événement (formule EP 1 − 0,0025 × −100 = 1,25) ; trackpad ctrl : ×1.01953/événement — rapport 1.23 | 2026-09-02 07:45 |
| O27 | OK | SCRIPTÉ | contextmenu sur le canvas : defaultPrevented=true (menu natif supprimé, comportement UNIQUE) ; hors canvas il passe ; aucun trait ni menu maison | 2026-09-02 07:45 |
| O28 | OK | SCRIPTÉ | dépôt sur le canvas intercepté (.png et .exe), document intact | 2026-09-02 07:45 |
| O29 | OK | SCRIPTÉ | paste système (texte) : aucune erreur page, 3 traits inchangés, pile d’undo inchangée, aucun écouteur `paste` dans src/ (grep) — inerte et sans effet  | 2026-09-02 07:45 |
| O30 | OK | SCRIPTÉ | ⌘V et ⌃V sans ⌘C : 3 traits inchangés, pile d’undo intacte, 0 erreur, keydown ⌘V non empêché (defaultPrevented false) ; témoin ⌘Z dépile bien (2) ; té | 2026-09-02 07:45 |
| Q01 | OK | SCRIPTÉ | 6 gestes interrompus par un reload (trait, gomme, lasso, drag, nudge, texte) : 32 assertions OK, 0 KO — aucune erreur de page, aucun état de geste rém | 2026-09-02 07:49 |
| Q02 | OK | SCRIPTÉ | visibilitychange hidden→visible pendant les 6 gestes : 30 OK, 0 KO — pose de caméra identique au bit les 6 fois, latchs retombés, 0 erreur de page | 2026-09-02 07:49 |
| Q03 | OK | SCRIPTÉ | resize 1280×800 → 1024×680 pendant les 6 gestes, DANS LES DEUX modes de composition : 36 OK, 0 KO — alignement pointe↔pixel vérifié au rendu après cha | 2026-09-02 07:49 |
| Q04 | OK | SCRIPTÉ | drag de rangée de calque + second appui au canvas sans lâcher : 6 OK, 0 KO — .drop-gap nettoyé (0), pile de calques permutation valide, 0 erreur de pa | 2026-09-02 07:50 |
| Q05 | OK | SCRIPTÉ | drag de sélection + ouverture de Couleur par 'C' : 7 OK, 0 KO — popover ouvert sous le drag, mounted 0→0 (aucun mesh orphelin), 5 traits intacts | 2026-09-02 07:50 |
| Q06 | KO | SCRIPTÉ | Échap sous drag+popover fait L’INVERSE de N25 : le popover reste OUVERT (true→true) et c’est le DRAG qui est annulé (positions REVENUES au départ, toa | 2026-09-02 07:50 |
| Q07 | OK | SCRIPTÉ | 8 outils, geste en cours + raccourci d’un autre : l’outil courant est CONSERVÉ sur les 7 outils qui tiennent un geste (7 refus annoncés au toast) ; le | 2026-09-02 07:50 |
| Q08 | OK | SCRIPTÉ | 18 boutons actifs de la barre, 2 clics à 60 ms chacun : aucun écart classe/modèle, interface masquée puis revenue par Échap, 0 erreur(s) de page | 2026-09-02 07:50 |
| Q09 | OK | SCRIPTÉ | 20 Échap à vide sur 4 traits : empreinte d’empilement identique (0,1,2,3,4), 5 traits, caméra au bit, historique intact, 0 erreur | 2026-09-02 07:50 |
| Q10 | OK | SCRIPTÉ | 100 alternances rapides sur 5 traits : empreinte finale identique à l’initiale (0,1,2,3,4,5), 0 divergence sur 5 relevés intermédiaires, 0 erreur ; un | 2026-09-02 07:50 |
| Q11 | OK | SCRIPTÉ | A→Z sur canvas nu : 0 action destructive, document intact (0 trait, 1 calque), 0 erreur, interface revenue. Inventaire dans les lignes du journal. | 2026-09-02 07:51 |
| Q12 | OK | SCRIPTÉ | A→Z avec 5 traits sélectionnés : 0 lettre mordante, empreinte intacte ; ⌫ retire bien la sélection (6→1) — le seul destructif, et la contre-preuve le  | 2026-09-02 07:51 |
| Q13 | OK | SCRIPTÉ | 1 champ(s) numérique(s) recensé(s) (exp-dpi) × 6 valeurs hostiles : aucune valeur hors bornes acceptée ; aucun NaN dans tessGeo / bake / plan d’export | 2026-09-02 07:51 |
| Q14 | OK | SCRIPTÉ | 4 entrées corrompues (.encre tronqué, .ttf invalide, image 3 o, JSON hors schéma) : 4/4 refus annoncés, document intact les 4 fois (5 traits, empreint | 2026-09-02 07:51 |
| Q15 | OK | SCRIPTÉ | ?seed=100000 (et non 500000 : quatre agents en parallèle sur le 8 Go plancher — l’échelle est dite) : 100000 traits chargés, farMode s’enclenche au dé | 2026-09-02 07:51 |
| Q16 | OK | SCRIPTÉ | le harnais porte un garde d’occlusion | 2026-09-02 07:51 |
| Q17 | KO | SCRIPTÉ | MÉTA-CAS KO (garde absent, risque MESURÉ) : ni harnais.mjs, ni pilote.mjs, ni parcours.mjs ne portent de garde de ticker, et 0 des 66 fichiers de banc | 2026-09-02 07:51 |
| Q18 | OK | SCRIPTÉ | piège L57a TENDU puis RETIRÉ : après un pan non épinglé la dérive rendu/cible vaut 967.0 px et la zone d’encre lit 0 d’alpha au lieu de 255 ; épinglag | 2026-09-02 07:51 |
| Q19 | MAIN | SCRIPTÉ | PROUVÉ : sonder à la 1ʳᵉ frame après ⇧⌘Z lit 255 là où une sonde tardive lit 255 (le piège « mesure trop tôt » est réel, et attendre de vraies millise | 2026-09-02 07:51 |
| Q20 | OK | SCRIPTÉ | commande « ajuster à l’encre » (F) mesurée deux fois : avec pin() posé juste après, la caméra ne bouge que de 0.0 ; sans pin, de 3748.1. L’aide de L57 | 2026-09-02 07:51 |
| Q21 | OK | SCRIPTÉ | un run qui échoue sort en 2 SANS toucher au JSON précédent (mtime identique, « exécution PRÉCÉDENTE » relu tel quel) : le code de sortie est la seule  | 2026-09-02 07:51 |
| Q22 | OK | SCRIPTÉ | grep « endless paper » sur src/ + index.html : 16 occurrence(s), toutes ouvertes au site — 16 en commentaire, 0 en code/UI. Un grep qui matche NE conc | 2026-09-02 07:51 |
| Q23 | OK | SCRIPTÉ | hauteur de fenêtre 800→744 (les ~56 px du bandeau) : la sonde figée en px écran passe de 255 à 102 d’alpha au même (640,500) ; re-dérivée du monde ell | 2026-09-02 07:51 |
| Q24 | OK | SCRIPTÉ | L22 corrigée VÉRIFIÉE aux DEUX instruments : 400,37 / 401,5 / 402,99 envoyés par CDP arrivent à [[400.3699951171875,300.6199951171875],[401.5,300.5],[ | 2026-09-02 07:55 |
| Q25 | OK | SCRIPTÉ | QuickShape : contour du cercle ⇒ {"forme":"ellipse","verrou":true} ; départ au CENTRE ⇒ {"forme":null,"verrou":true}. La donnée de test change le verd | 2026-09-02 07:51 |
| Q26 | OK | SCRIPTÉ | trois gardes vérifiés : seed<1 refusé (« _Q26-sonde : seed doit être ≥ 1 (jamais le documen »), port 5173 refusé en exit(2), persistance éteinte sous  | 2026-09-02 07:51 |
| Q27 | OK | SCRIPTÉ | fuzz graine 4242, 200 opérations (undo×21 trait×76 pan×10 outil×28 lasso×10 zoom×18 redo×10 panneau×13 calque+×4 suppr×7 calque-×3) : 0 exception, ord | 2026-09-02 07:51 |
| Q28 | OK | SCRIPTÉ | fuzz graine 777 × 120 opérations rejoué deux fois : empreinte identique (10 traits, 2 calques), somme des coordonnées identique au centième (8040.52)  | 2026-09-02 07:52 |
| Q29 | MAIN | SCRIPTÉ | NON JOUÉ À L’ÉCHELLE : « 30 min de fuzz continu » n’est pas jouable avec quatre agents en parallèle sur le MacBook Air 8 Go (on mesurerait leur conten | 2026-09-02 07:53 |
| Q30 | OK | SCRIPTÉ | boot + tour d’app écoutés dès le premier message : 0 erreur(s), 0 warn(s) ; agrégation des 30 JSON de la famille Q : 0 erreur de page. Portée = famill | 2026-09-02 07:54 |
