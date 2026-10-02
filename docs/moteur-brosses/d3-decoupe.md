# D3′ — LES TUILES DE CALQUE : plan de découpe

> Écrit le 01/10 sur `vague10-theme` (HEAD `b535093`), avant la première ligne de code de D3′. Source de vérité :
> `spec.md` § 6 ter (« D devient un CUISEUR »), critères de D3′ (fin du § 6 ter), prix nommé (couture du ruban
> sous masque = gate ressenti de Reda). Chaque tranche se committe seule, avec son banc rouge → vert, sa garde
> bloquante et son ressenti ; aucune ne suppose la suivante.

## Ce que le code impose (lu avant de découper)

- **Le sas de D1** : un trait doux posé = un `MaillageCouverture` individuel, rangé dans le flux du champ RACINE à
  `STREAM_Z + order + ½/ORDER_UNIT`, monté par la file comme une loupe, purgé hors vue. Son fragment évalue M à
  chaque frame : 50 grands traits doux = 21-25 ms au p95 (dpr 2) — le rouge de `banc:couverture-charge`.
- **Une tuile de calque REMPLACE** (blend `none`) le composite du calque jusqu'à `k_max` sous son masque : elle exige
  une cible à fond transparent, donc le COMPOSITE (leçon n°52 : une fonction qui repose sur une ressource du render
  target déclare son exigence). En direct, elle effacerait le papier et l'image de référence.
- **Son exactitude ne dépend pas de l'absorption** : un mesh doux plus ancien que `k_max` est dessiné AVANT la tuile
  (zIndex) et remplacé sous le masque ; cacher le mesh n'est qu'un gain de temps, décidé de façon conservatrice. C'est
  ce qui rend chaque frame juste pendant une cuisson (le sas reste l'image tant que la tuile n'est pas prête).
- **L'invalidation existe déjà** : `TileField.invalidate` / `clear` sont appelés à TOUTE modification du document qui
  change l'image (≈ 60 sites, éprouvés par le champ lointain). Une tuile de calque les écoute ; seuls manquent ce que le
  champ lointain ne montre pas (teinte de sélection, glisser, aperçus de découpe, aperçus d'ajustement, loupe) — d'où,
  en D3′a, des tuiles MASQUÉES dans ces états (repli : le sas, exact).

## Les tranches

| # | Tranche | Banc rouge → vert | Ressenti / gate |
|---|---|---|---|
| **D3′a** | **La tuile de calque au palier courant** (cette tranche). Champ racine d'un calque visible sans plancher : tuiles 512² (+ gouttière 4) au niveau `L = ⌈log₂(zoom·dpr)⌉` (texel ≤ pixel d'appareil), cuites DEPUIS LE DOCUMENT (traits du calque d'`order` ≤ `k_max`, insérés triés dans un `ChunkField` temporaire au détail de la tuile ; traits doux par le MÊME constructeur que le sas, au texel de la tuile) dans une cible MSAA×4 + profondeur partagée, copiée dans la texture de la tuile ; masque = blocs de 16 texels couvrant les cellules douces. Affichage : quads des blocs, `blend none`, profondeur testée à `depthFor(k_max)` sans écriture, `zIndex = STREAM_Z + k_max + ¾/ORDER_UNIT`. Absorption des meshes doux couverts (`renderable`). Composite EXIGÉ tant qu'une tuile à masque est montrée, rendu sinon (le sas garde le chemin direct d'avant sur un calque). Append au relâché : le nouveau trait doux reste dessiné par son mesh au-dessus des tuiles valides, qui se recuisent en coulisse (bascule atomique par tuile). Masquées (sas D1) : legacy, champ lointain, vol, loupe/2b, nœud profond, sélection et gestes de sélection, menu Ajustements, calques à planchers, captures (export, rejeu, vignettes, pipette de calque). PLAFOND de 64 textures, tous calques (garde de D3′a, n°33) : une tuile neuve ne naît que sur la place d'une tuile moins demandée (la vue avant l'anneau) ; si la VUE seule en demande plus de 64 (décidé au repos), aucune tuile — le sas, la frame de HEAD. | `banc:tuiles-doux` (`bancs/banc-tuiles-doux.mjs`) : remplissage 50 grands doux, p95 au repos ET au pan < 8 ms (sas : 21-25 ms) ; bascule mesh → tuile ≤ 1/255 de moyenne sans trou ni flash (planche-contact) ; annuler → blanc → rétablir au pixel (n°41) ; 24 paires d'`order` consécutifs doux / surligneur / opaque contre le sas ; couture d'un ruban sous masque CHIFFRÉE à ×1, ×1,4, ×6 ; document sans trait doux identique au pixel et au même coût que HEAD ; convergence (n°33) ; contre-preuves. | Couture et « mise au point » par palier (gate Reda) ; peindre un ciel à l'aérographe puis l'encrer. |
| D3′b | **Paliers et mise au point** : au changement de niveau, la tuile du niveau voisin reste affichée (agrandie ou réduite) au lieu du sas, recuisson au palier ×2 en coulisse ; résolution de cuisson adaptative (rampe de bord la plus étroite) ; alignement au pixel d'appareil au palier ; append INCRÉMENTAL (seuls les traits de `]k_ancien, k_nouveau]` peints sur la tuile existante, gommes en dst-out) au lieu de la recuisson complète ; LRU adaptatif en pool commun avec le champ lointain ; cuisson pendant le zoom. | Écran net après un palier < 250 ms à ×1 et < 1 s au point dense à ×100 ; p95 < 8 ms PENDANT un zoom continu sur la scène du spike (2 000 doux) ; mémoire bornée (Air 8 Go). | La mise au point (flou → net) au zoom. |
| D3′c | **Les exclusions levées** : sélection et gestes (seules les tuiles sous la sélection se masquent ; un doux sélectionné sort de ses tuiles en mesh teinté), aperçus d'ajustement (recuisson à l'engagement seulement), calques à planchers (une tuile par ère), champs de nœud et loupe (repère local du nœud, ancre de tuile). | Les gestes au pixel (8 étapes de drag, Échap, Suppr, ⌘Z) avec tuiles, normal + dense ; zoom profond ×10⁹ sur un halo. | Sélectionner et déplacer dans une peinture douce sans chute de cadence. |
| D3′d | **A44, seconde moitié** : le champ lointain composé PAR CALQUE depuis les tuiles de calque (opacité de calque, Multiplier et effets de calque exacts, plus de pré-mélange vers le papier) ; les doux du champ lointain par le shader de couverture (fin de la masse perçue, tuile v2 de D4). | `banc:tuiles-calques` (champ lointain) : Multiplier et opacité de calque contre la formule, effets présents ; bascule chunks ↔ tuiles sans saut de teinte. | Dézoom d'une peinture multi-calques : rien ne change de couleur. |

**Pré-requis, hors D3′ (défaut PRÉEXISTANT de D1, relevé par le banc de D3′a) — FAIT : `c717d75`, leçon n°196** : dans le chemin DIRECT (un calque),
le mesh d'un trait doux termine la frame à `depthMask` faux ; le clear de profondeur de la frame suivante ne vide alors
rien (leçon n°173) et l'encre OPAQUE plus ancienne échoue contre sa propre profondeur périmée — elle disparaît (sonde :
une ligne de stylo puis un trait d'Aérographe, HEAD `b535093`, tampon = papier, `DEPTH_WRITEMASK` faux en fin de
frame). Un diff à part (un état `depthMask` vrai posé avant le rendu de la scène, comme `ETAT_CAPTURE` de l'export).
Corrigé, il ouvre aussi le levier de D3′b ci-dessous.

**Le plancher de D3′a** : une tuile montrée exige le composite (+≈ 3 ms par frame à dpr 2 sur l'Air M2 : rendu MSAA du
calque, résolution, accumulateur, sprite). Le remplissage y tient ≈ 7 ms au p50 et 8,3-9,7 ms au p95 (contre 20-23 ms
pour le sas) — au-dessus des 8 ms d'un millimètre. Levier pour D3′b : sur un document à UN calque sans image de
référence sous l'encre, cuire la tuile SUR LE PAPIER et la montrer dans le chemin direct (plus de bascule de mode,
plus de coût fixe), une fois le défaut ci-dessus corrigé.

Ordre : D3′a → D3′b → D3′c → D3′d, puis H1 (la tuile humide de H EST la tuile de calque, les lecteurs en coupures
d'intervalle). Le critère de 6 ter « p95 < 8 ms au repos ET au pan sur la scène du spike (2 000 doux) » se lit à la
fin de D3′b (la cuisson complète de 2 000 doux à froid se compte en secondes de coulisse en D3′a, le sas tenant
l'image pendant ce temps).
