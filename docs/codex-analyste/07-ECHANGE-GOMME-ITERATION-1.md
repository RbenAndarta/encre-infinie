# Échange gomme — itération 1/3

**1. Avis et rectifications**

[hypothèse] Oui : réparer la représentation de l’effacement pour tous les outils est préférable. Je recommande le masque attaché, partagé quand possible ; la découpe destructive peut rester une optimisation facultative.
[code] C03 et C12 appartiennent bien à A77 (`docs/atelier/constats.md:84`) ; mon attribution de C03 était incomplète. C11 est déjà commenté (`src/main.ts:29501`).
[code] C02 reste un risque établi par lecture ; [hypothèse] sa reproduction interactive et sa fréquence demandent un banc dédié.
[mesuré] C01 démontre un angle mort, mais ne démontre pas le cas personnel de Reda. Les deux lassos normaux rejoués fonctionnent ; je révise la priorité du document 06.

**2. Classe des consommateurs**

[code] « Ignorée », « traitée séparément » et « prise en compte si sélectionnée » sont trois comportements différents ; le lasso n’ignore pas globalement la gomme.

| Consommateur | Constat et repère |
|---|---|
| Lasso | [code] Bandes incluses, découpées indépendamment ; aperçu de gomme laissé dans le champ : `src/main.ts:13695`, `:17497`. |
| Clic | [code] Désignation excluant les bandes ; sélection du trait seul, sauf extension de groupe : `src/main.ts:14304`, `:14373`. |
| Ciseaux | [code] Même viseur que le clic : coupe le trait désigné, sans sa bande : `src/main.ts:14441`. |
| Sélection automatique | [code] Exclut les bandes par couleur : `src/main.ts:15462`. |
| Même couleur/brosse/calque | [code] Seul « Même calque » emporte les bandes : `src/main.ts:17168`, `:17171`. |
| Déplacement | [code] Déplace seulement la sélection ; une bande sélectionnée porte son depth : `src/main.ts:22493`, `:18184`. |
| Copier/couper vers calque | [code] Copie seulement les membres sélectionnés ; conserve erase et recale les planchers : `src/main.ts:21143`, `:23350`, `:21222`. |
| Duplication/fusion de calques | [code] Bandes recopiées avec leur portée d’ordre ; pas d’attachement au trait : `src/main.ts:23211`. |
| Lame | [code] Bandes tranchées séparément, morceaux pris : `src/main.ts:14826`, `:15104`. |
| Simplifier | [code] Simplifie aussi les bandes sélectionnées, indépendamment : `src/main.ts:20423`, `:20598` ; [hypothèse] incidence sur la frontière à mesurer. |
| Recoller | [code] Peut joindre deux morceaux de même nature, bandes comprises ; aucune dépendance au trait : `src/main.ts:15231`, `:15248`. |
| Arranger | [code] Recale ou refuse les planchers des bandes, selon leur portée d’ordre : `src/main.ts:16689`. |
| Cadrage d’encre/sélection | [code] Ignore les bandes dans les bornes, sans soustraire leur morsure : `src/main.ts:10339`, `:27831`. |
| SVG/PDF | [code] Bandes exclues ; avertissement « NON GOMMÉE » : `src/main.ts:29984`, `src/vectoriel.ts:229`. |
| Rebasage | [code] Bandes ordinaires translatées avec les traits racine ; locaux profonds préservés : `src/main.ts:26936`, `:26951`. |
| Masque d’effets | [code] Omission distincte au rebasage, C11 ; ce n’est pas une bande de gomme : `src/main.ts:29501`. |
| Vignettes calques/groupes | [code] Extraction des racines dans une cible sans profondeur : `src/layers.ts:1050`, `:2221`, `:2364` ; [hypothèse] perte de gomme à reproduire. |
| PNG/vignette galerie | [code] Composite avec profondeur/stencil ; galerie par le même export : `src/exporter.ts:762`, `:824`. |
| API document | [code] Liste excluant les bandes, lecture directe les exposant : `src/api/commandes/document.ts:174`, `:326`, `:382`, `:481`. |
| API objets | [code] Bandes acceptées dans un groupe nommé, déplacement de ses membres ; aucun rattachement implicite : `src/api/commandes/objets.ts:142`, `src/main.ts:32005`, `:32013`. |
| Persistance/.encre/undo | [code] Objets séparés conservés, avec nd/erase/plancher ; split/suppression génériques : `src/main.ts:24849`, `:28143`, `src/history.ts:543`, `:561`. |
| Rendu direct/doux | [code] Bandes rendues par depth ; doux teste aussi ce depth : `src/chunkfield.ts:554`, `src/couverture/maillage.ts:379`. |

**3. Modèles comparés**

[hypothèse] **α — destructif exact :** fermerait les consommateurs géométriques sans dépendance de masque, si le résultat était réellement fidèle.
[code] Le découpeur actuel refuse les morsures partielles (`src/main.ts:11725`) ; D retient des rubans, E est écartée pour coutures translucides et coût (`docs/decoupe-transverse.md:23`, `:97`).
[code] Doux et grain ne sont pas seulement un contour : couverture dédiée et modulation de couleur au shader (`src/couverture/maillage.ts:379`, `src/grain.ts:431`) ; l’export actuel perd déjà le doux (`src/vectoriel.ts:253`).
[hypothèse] α « exacte pour toute brosse » exige donc une autre représentation, éventuellement raster, avec limites de résolution/zoom. Il faudrait soustraire dans chaque nœud local, migrer progressivement les bandes et grouper les conversions en undo ; aucune garantie <10 ms ni conversion légère au relâché n’est acquise.

[hypothèse] **β — masque attaché :** conserve le trait source et son rendu ; chaque trait porte les dépendances d’effacement dans son repère local, avec transformations propres. Chaque morceau découpé hérite de ces dépendances avec son changement de repère. Cela peut fermer clic, déplacement, copie, découpe, API et persistance via un contrat commun.
[hypothèse] Une même géométrie de masque peut être partagée ; déplacer sa référence globale ferait bouger les trous des autres traits. Il faut des instances locales distinctes et des identifiants persistants.
[hypothèse] SVG/PDF peuvent recevoir les masques ; préserver aussi le doux/grain impose un export adapté, parfois une image à résolution choisie. L’attachement seul ne répare ni l’export ni les vignettes.
[hypothèse] Coût principal : rendu, références et accumulation. Un FBO par trait ou une liste de clips rejouée à chaque tessellation serait dangereux sur 8 Go ; caches bornés et ressources partagées restent à mesurer.
[code] β figure déjà avant vente (`docs/plan-v1-testeurs.md:158`) ; les clips géométriques rejoués à la tessellation sont refusés (`docs/decoupe-transverse.md:29`). Un masque au compositing doit être éprouvé comme architecture distincte.

[hypothèse] **γ — β partagé, compacté progressivement :** masque attaché faisant autorité ; suppression/fusion des masques inutiles et matérialisation seulement des cas prouvés fidèles. C’est ma préférence d’implémentation, sans conversion géométrique obligatoire plus tard.
[hypothèse] Pour β/γ : migration transactionnelle hors geste, respect du calque et de l’intervalle [plancher, order[, conversions entre nœuds sans détour par la racine ; reprise idempotente et undo atomique.
[hypothèse] Les anciens fichiers n’enregistrent pas la liste historique des traits touchés : on peut viser la conservation de leur état visible actuel, pas prétendre retrouver toute intention passée.

**4. Rejeu headless**

[mesuré] Build e34fa73, Chrome headless, port 4193, ?seed=1, scènes artificielles ; navigateur/serveur refermés, aucun changement du dépôt.
[mesuré] Pinceau 100 puis gomme 90 parallèle : morsure partielle, bande conservée. Lassos libres irréguliers ~100×50 et ~140×90 px, puis déplacement vertical de 100 px.
[mesuré] Avant déplacement, **selectionIds()=[]** dans les deux cas : les aperçus sont différés. Pour ~100×50, **decoupeEnAttente()** renvoie :
```json
[{"id":1,"arc":576.22,"transverse":true,"pris":null,"largeurs":[{"inside":true,"largeur":16.58},{"inside":false,"largeur":52.48}],"troncons":2},{"id":2,"arc":547.61,"transverse":true,"pris":null,"largeurs":[{"inside":true,"largeur":7.57},{"inside":false,"largeur":74.4}],"troncons":2}]
```
[mesuré] Après déplacement : **selectionIds()=[3,5]**, **decoupeEnAttente()=[]** : morceau d’encre et morceau de gomme déplacés ensemble. Aucun toast au lasso ni au déplacement ; Échap affiche « Sélection fermée ».
[mesuré] Le trou central suit le fragment ; pas de réapparition massive. Dans la région sélectionnée : 5 nouveaux pixels sombres au bord pour ~100×50, zéro pour ~140×90, seuil RGB<150 ; ce n’est pas une preuve d’identité pixel parfaite.
[mesuré] Contrôle au clic : **selectionIds()=[1]**, attente vide, gomme immobile. Le trait déplacé se rebouche : fenêtre centrale 30×61 px, 270 pixels sombres après gomme contre 1 560 à destination.
[mesuré] [Résultats et captures](preuves/iteration-1-gomme/resultats.json) conservés dans ce dossier ; aucun pageerror. Le défaut de Reda reste à confronter à sa scène.

**5. Première tranche proposée**

[hypothèse] Prototype β/γ sur traits entiers : deux traits partageant une morsure, puis clic → déplacement 100 px d’un seul. Son trou suit ; celui du second reste identique ; déplacer un autre trait dans l’ancienne zone ne l’efface pas.
[hypothèse] Inclure opaque, surligneur, Aérographe D1 et grain ; copier, undo/redo et sauvegarder/recharger. Exiger <10 ms sous la pointe et aucun travail lourd au relâché ; mesurer aussi le zoom et la mémoire sur l’Air 8 Go avant de valider le modèle.
[hypothèse] Reporter la découpe partielle au lasso à la tranche suivante, qui transmettra ces dépendances ; garder séparément le correctif d’intersection entre sections. Ne pas reconstruire la gomme dans le seul lasso.
