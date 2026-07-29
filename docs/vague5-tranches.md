# Vague 5 — Couleurs avancées : plan de tranches

> **Régime marathon (décision Reda, 2026-07-29)** : la vague s'enchaîne en loop
> AUTONOME, comme la vague 4. Pas d'arrêt pour test manuel entre les tranches —
> tous les tests ressentis de Reda sont regroupés dans un gate GLOBAL de fin de
> marathon, qui absorbe celui de la vague 4 (liste tenue dans
> `docs/tests-vague5.md`, à dérouler après `docs/tests-vague4.md`). Le filet
> technique par tranche reste ENTIER : `docs/protocole-modif.md` (auto-checklist
> §2), `hot-path-guard` BLOQUANT (relancer pour obtenir le verdict), banc mesuré
> A/B au stash, UN commit par tranche sur `vague5-couleurs` (branche chaînée sur
> `vague4-sensation`). **Rien ne touche `main` avant le feu vert ressenti.**

Périmètre-source : `docs/comparatif-procreate.md` (§2 rangée vague 5, §1.6 en
entier, §1.1/§1.5/§1.7 pour les rangées qui touchent la couleur, §3 arbitrage B),
`docs/plan-vagues.md` § vague 5, `docs/procreate-handbook/colors.md` (7
sous-sections), `analyse-endlesspaper-app.md` §1.6 et §1.13, et le code existant
(`src/palette.ts`, `src/tools.ts` § popovers/Preset, `src/layers.ts` § background,
`src/tiles.ts` § `mixToBg`, `src/main.ts` § pipette / fond de canvas). Ce fichier
est l'état d'avancement VIVANT de la vague : mettre à jour la colonne Statut à
chaque tranche committée.

## Ce qui EXISTE déjà (le point de départ réel, lu dans le code)

Chaque tranche part de là, pas d'une page blanche :

- **Un seul sélecteur, sans onglets** (`palette.ts:132-158`) : carré
  saturation/luminosité 200×150 en canvas 2D, curseur de teinte, champ hexa,
  aperçu, bouton « + palette ». C'est **exactement le mode « Classic » de
  Procreate amputé de ses 3 curseurs HSB** — donc l'onglet Classique est presque
  déjà là, et le Disque est la seule géométrie vraiment neuve.
- **Un modèle de couleur déjà unique** : `hue` / `sat` / `val` en état de module
  (`palette.ts:135-137`), un seul chemin de commit (`applyPicker(final)` →
  `setColor`), et la sémantique aperçu/engagement (`final=false` pendant le
  glissement, `true` au relâcher) déjà écrite et déjà exploitée par le ciblage du
  fond (`main.ts:4437-4441`).
- **Le porteur de pointeur du carré, durement acquis** (`palette.ts:197-253`,
  tranches 4.2bis/4.2ter) : `svPointer`, `try/catch` sur `setPointerCapture`,
  filets `window` pointerup/pointercancel/blur filtrés par `pointerId`. C'est
  quatre corrections de bugs réels condensées en cinquante lignes.
- **6 pastilles fixes** `COULEURS` + touches 1-6 (`palette.ts:8-15`, `:330-341`),
  **≤ 12 pastilles perso** en localStorage `encre-palette-v1` (`palette.ts:17`,
  `:272-282`).
- **`pickFor(label, apply, initial)`** : ciblage temporaire du sélecteur vers une
  autre destination, avec bandeau visible tout du long (`palette.ts:310-328`) —
  livré en 3B.2 pour le fond de canvas, réutilisable tel quel.
- **Fond de canvas** : `stack.background = { color, visible }` (`layers.ts:122`),
  persisté en meta `'background'` (`persist.ts:55`, `:113`, `:247-249`), damier de
  transparence quand masqué (`layers.ts:1225`), aperçu gratuit
  (`previewBackgroundColor`) et engagement coûteux (`commitBackgroundColor`,
  `main.ts:4461-4468`).
- **Pipette** : alt+clic ou armement, `extract.pixels` 1×1 sur `app.stage`
  (`main.ts:3318-3338`), curseur dédié réparé en 4.3bis. Aucune loupe.
- **Une couleur par TRAIT** : `StrokeRec.color: string` (`types.ts:47`) rendue par
  une texture unie 2×2 mise en cache par hex (`textureFor`, `main.ts:139-153`).
  C'est la contrainte structurelle de toute la vague — voir T9 et les murs.

## Tranches, dans l'ordre

| # | Tranche | Contenu | Statut |
|---|---------|---------|--------|
| 1 | Coquille à onglets + modèle unique | Le panneau couleur devient la maison Procreate : **5 onglets en bas** (Disque · Classique · Harmonie · Valeur · Palettes), **en-tête commun** (Active Color, carrés de comparaison actuel/précédent — l'ancien devient vivant en T5), **palette active en pied, présente sur tous les onglets** (handbook §1). UN seul modèle `(h, s, v)` et UN seul chemin de commit conservés ; les vues ne font que le lire et l'écrire. **La surface de picking est FACTORISÉE** : porteur de pointeur, `try/catch` de `setPointerCapture`, 3 filets `window` (pointerup/pointercancel/blur filtrés par id) et sémantique aperçu/engagement remontés dans un helper unique — chaque vue ne fournit plus que `hitToHSV(x, y)` et `draw()`. **Argument de fond : ces cinquante lignes sont quatre bugs déjà payés (4.2bis, 4.2ter, leçons 49 et 55) ; les recopier dans quatre géométries, c'est les réintroduire quatre fois.** L'onglet Classique = le carré existant + ses **3 curseurs HSB** (handbook §3), à dégradé. Onglet actif persisté (`encre-couleur-ui-v1`, défensif : onglet inconnu → Disque). **Divergence à écrire et à gater** : chez Procreate le champ hexa vit dans l'onglet Valeur ; chez nous il reste dans l'en-tête COMMUN, visible sur tous les onglets — le juge est au clavier, l'hexa y est l'entrée la plus rapide, l'enterrer d'un onglet serait une régression d'accès. Aucune vue neuve ici : **c'est la maison, pas les meubles** (modèle = tranche 4.3, le Studio). Livré avec 4 divergences écrites (sélecteur toujours déplié, hexa en en-tête, adoption par le modèle, largeur fixe 200 px) + 2 corrections de garde (geste soldé à la fermeture/bascule de vue, Retina à garde deux membres — leçon n°85) | committée |
| 2 | Disque (le mode par défaut) | **Anneau de teinte externe + disque saturation/luminosité interne** (handbook §2 : S de gauche à droite, B de bas en haut), réticules déplaçables, branché sur la surface factorisée de T1. Géométrie NEUVE : polaire bornée pour l'anneau, cartésienne clampée au disque inscrit pour l'intérieur ; le rendu reste un canvas 2D redessiné **à l'entrée seulement** (jamais par frame, comme `drawSv()` aujourd'hui). **Snapping double-tap aux valeurs pures** (blanc, noir, gris moyen, saturations rondes) avec toast nommant la valeur atteinte — sans lecture, un snap raté est indiscernable d'un snap réussi (leçon n°64). **Le Disque devient le mode par défaut** : c'est le défaut de Procreate ET celui d'Endless Paper. **Divergence nommée** : la roue EP à **119 couleurs DISCRÈTES** n'est pas un modèle de couleur mais une cible de doigt pour le plein soleil ; notre disque continu la contient strictement, et offrir les deux ferait deux vérités pour un même choix → arbitrage, pas tranche. **Le zoom au pincement du disque** (handbook §2) est INJUGEABLE sur la machine du juge → versé à `docs/tests-tablette.md`, comme le scrub de la 4.15. Livré : couches cuites hors écran (recuisson par move éteinte, ×82 sur le geste principal, convention de comptage au dossier), snap sur la grille du quart + toast, réticule en pointillés hors cercle (le disque ne ment pas sur les coins du carré), teinte 0 en haut sens horaire (divergence écrite) | committée (commit commun T2-T4) |
| 3 | Harmonie (5 modes) | Roue **teinte/saturation combinée** (bord = saturation max, centre = désaturé) + **curseur de luminosité dessous** — handbook §4. ⚠️ **Ce n'est PAS la géométrie du Disque de T2** (là : H sur l'anneau, S/B dans le disque ; ici : H et S dans le disque, B au curseur) ; le dire dans le panneau, sinon les deux onglets passent pour un doublon. **5 modes** : Complémentaire (défaut, 180°), Complémentaire divisé (±150°), Analogue (±30°), Triade (±120°), Tétrade (±90°). Réticules LIÉS : le primaire tire les secondaires ; taper un secondaire en fait la couleur active (handbook : « taper un réticule pour peindre »), et un ⌥clic l'envoie au **Secondary** de T5 — un seul chemin d'écriture, celui de T1. Mode persisté (« préférences persistantes », handbook §4). **Pur calcul géométrique : zéro coût moteur, zéro allocation par frame** — c'est la tranche la moins chère de la vague pour ce qu'elle rend. Livré : 5/5 modes prouvés par table croisée (chacun échoue contre la table du voisin), roue cuite par clé (dpr, w×h, val), tap d'un secondaire = couleur active ; ⌥clic→Secondary DIFFÉRÉ à la T5 (emplacement commenté) ; cible de 22 px = question de gate | committée (commit commun T2-T4) |
| 4 | Valeur (précision numérique) | **HSB** 0-360 (une décimale) / 0-100 / 0-100, **RGB** 0-255, **hexa** — tous synchronisés bidirectionnellement sur le modèle unique de T1, curseurs à piste dégradée (la piste montre le résultat) doublés de champs numériques. **Les refus s'annoncent** (règle UX Reda) : aujourd'hui une saisie hexa invalide échoue en SILENCE (`palette.ts:263-270` — `if (hsv)` sans branche `else`, la valeur fautive reste affichée et rien ne se passe) ; elle doit désormais se voir refusée et se restaurer. **Les chiffres disent leurs hypothèses** : le modèle est en flottant et l'affichage arrondit ; l'aller-retour hexa → HSB → hexa doit être **stable au bit**, prouvé par un auto-test `__encre.colorRoundTrip()` sur les 6 pastilles + les 16 sommets du cube RGB + 1 000 tirages. Espace **sRGB implicite** : écrit en clair, pas mesuré, et Display P3 reste rangé en vague 10. Livré : 6 curseurs + 6 champs + hexa (même modèle que l'en-tête, prouvé), refus annoncés qui nomment la SAISIE fautive et restaurent, `__encre.colorRoundTrip()` 1 022 cas / 0 échec avec contre-preuve à 188 (échantillons indépendants de la fonction testée — leçon n°79 rejouée dans l'auto-test neuf et corrigée avant livraison) | committée (commit commun T2-T4) |
| 5 | Primary / Secondary, History, comparaison | **Deux rectangles** (primaire à gauche, secondaire à droite, handbook §1), **bascule par `X`** — touche vérifiée LIBRE (`main.ts:5011` n'utilise `x` que sous ⌘ pour couper une sélection : la garde de modificateur est obligatoire) — et permutation par ⌥clic sur l'Active Color. **History 10 couleurs + Clear** (handbook §1). **Sémantique de capture TRANCHÉE, et c'est le point de conception de la tranche** : une couleur entre dans l'History **au premier USAGE ENGAGÉ** (trait terminé, remplissage appliqué, fond posé), jamais au mouvement d'un réticule — un seul glissement de réticule émet des dizaines de valeurs et viderait les 10 créneaux d'un geste (à chiffrer au banc, c'est la contre-preuve de la tranche). Dédupliquée (ré-utiliser une couleur la remonte en tête au lieu de la dupliquer). Le handbook ne donne PAS l'instant exact : **divergence assumée et écrite**, mais elle est corroborée par sa propre UI — le réticule scindé compare « nouvelle couleur » à « dernière de l'History », ce qui n'a de sens que si la couleur en cours d'édition n'y est pas encore. **Carrés de comparaison actuel/précédent** [EP §1.6] et **réticule scindé** dans le Disque. Persistance `encre-couleur-history-v1` défensive (hexa validé, plafond 10, entrée illisible ignorée sans casser la liste). Le Secondary est le **prérequis dur des Color Dynamics** (T9). Livré : capture à l'usage engagé prouvée par contre-preuve chiffrée (25 valeurs/glissement → 0 entrée ; capture au geste = 10/10 créneaux inondés), 3 chemins d'engagement (trait, fond, Fill Layer — ce dernier posé mais non exercé au banc, réserve au dossier), X gardé par modificateurs, secondaire persisté, paire GELÉE sous ciblage (décision écrite), permuter/X soldent le geste en cours | committée |
| 6 | Palettes multiples (Compact / Cards) | Le modèle passe de « ≤ 12 pastilles perso à plat » à des **palettes NOMMÉES de swatches** : créer / renommer / dupliquer / supprimer (avec confirmation, handbook §6) / réordonner par appui long + glisser — **en réutilisant `beginRowDrag` de la 3D** (fantôme qui suit le curseur + espace pointillé à la destination, leçon n°55), jamais un second mécanisme de glissement. **Palette ACTIVE** marquée d'une coche dans un rond bleu, en pied de TOUS les onglets. **Deux vues** : Compact (rangées de 10, défaut) et **Cards** (rangées de 3, gros carrés, **nom approximatif de la couleur** — « Bleu vert » — renommable) ; le nom de couleur est aussi le pont d'accessibilité vers les Color Cards de la vague 10. **Migration de données, et c'est le vrai risque de la tranche** : `encre-palette-v1` (liste plate d'hexas) → schéma versionné `encre-palettes-v2`, lecture des DEUX formats, écriture du neuf, **auto-test d'aller-retour prouvant zéro couleur perdue** — ce projet a déjà perdu un trait de Reda sur une migration silencieuse (leçon n°36). **Défaut PRÉ-EXISTANT à nommer au passage** : au 13ᵉ ajout, la pastille perso la plus ancienne est jetée sans le dire (`palette.ts:277-279`, `customColors.shift()`) — le plafond disparaît avec les palettes multiples, mais ce qui a déjà été jeté ne se récupère pas, et il faut l'écrire plutôt que le taire. Les 6 pastilles rapides et les touches 1-6 survivent : elles deviennent la **palette par défaut**, fournie par le thème (T8). Livré : `beginRowDrag` extrait en `src/rowdrag.ts` et le glisser des CALQUES re-prouvé identique au relevé complet (10 831 octets des deux côtés) avant de brancher les palettes dessus ; palette « Défaut » FIXE mais duplicable (sa sortie), suppression de l'active = bascule annoncée vers la voisine, confirmation en deux temps qui se désarme seule ; migration v1→v2 avec `__encre.palettesMigration()` (11 cas, 0 échec, 3 sabotages qui font crier) et **v2 corrompu NI lu NI écrasé**, alerte persistante ; défaut pré-existant du plafond de 12 nommé et fermé ; second défaut pré-existant mesuré (la barre d'onglets débordait déjà : 251 px pour 180 utiles) et corrigé au minimum, sans quoi le 5ᵉ onglet était hors écran | committée |
| 7 | Panneau détachable (Color Companion) | Le panneau couleur se **détache en fenêtre flottante** et se rattache : poignée grise de déplacement en haut, bouton **X** = retour au dock (handbook §1). **Contraintes dures, non négociables** : (a) **zéro DOM dans le chemin pointeur→pixel** — la fenêtre est un FRÈRE de `#palette` en `position: fixed`, jamais un enfant de la surface, et elle n'ajoute aucun écouteur sur `surface` ; (b) son glissement porte son PROPRE porteur de pointeur avec les 3 filets `window` (doctrine 2ter) — une fenêtre restée collée au curseur serait un état sans sortie ; (c) **rien par frame** : le picker ne se redessine qu'à l'entrée, et les reflets s'abonnent à `onPopoverChange` (`tools.ts:363`) pour ne travailler que visibles ; (d) position persistée et **RECADRÉE au chargement** dans la fenêtre courante — une fenêtre mémorisée hors écran est un état sans sortie, et ça se répare en une ligne à condition d'y penser avant ; (e) le bouton `C`, le bouton de barre et l'action QuickMenu « ◍ Couleurs » doivent **RÉVÉLER la fenêtre détachée** au lieu d'ouvrir un second panneau (deux vérités). **Note d'architecture** : ce n'est PAS un troisième panneau plein écran — la factorisation d'un gestionnaire commun évoquée en fin de vague 4 (aide + Studio) ne se déclenche pas ici, et le dire évite de la faire à tort. Livré : la fenêtre ne DUPLIQUE rien — c'est le même sous-arbre `#selecteur-couleur` qui change de parent, donc « deux panneaux » est structurellement impossible et `C`/bouton/QuickMenu n'ont eu aucune ligne à changer ; porteur propre + 3 filets prouvés (relâcher, annulation, perte de focus, second doigt refusé) ; 0 appel de dessin pendant un tracé (contre-preuve 1 484) ; position 5 000×5 000 recadrée à 1 028×304 ET la clé réparée ; exception d'exclusivité écrite (un panneau détaché survit à l'ouverture d'un autre, Échap ferme toujours tout) ; défaut attrapé au banc : le recadrage mesurait la hauteur du panneau AVANT que l'History ne le peuple, 18 px de trop | committée (commit commun T7-T8) |
| 8 | Les 6 thèmes de canvas EP | **Whiteboard · Carbon · Chill · Warm · Chalkboard · Blueprint · Custom** (`analyse-endlesspaper-app.md:172-174`). Un thème = `{ fond, 6 couleurs par défaut, encre par défaut }`. La source EP donne les **noms** et la **règle** (« change fond et palettes par défaut, **pas les traits existants** ») mais **AUCUNE valeur hexadécimale** : nos six jeux sont donc les NÔTRES, dérivés des noms, et c'est une divergence à écrire et à faire trancher à l'œil par le juge. Contraintes : (a) **les traits posés ne changent JAMAIS** — règle d'EP et invariant du projet ; (b) les palettes PERSO sont préservées (EP : « la restauration des défauts préserve les palettes custom ») ; (c) un thème sombre DOIT fournir une encre par défaut claire, sinon le premier trait est invisible et l'échec est indiscernable du succès (leçon n°64) ; (d) le damier (fond masqué) reste orthogonal au thème ; thème persisté en meta à côté de `'background'`. **COÛT MOTEUR NOMMÉ — c'est la seule tranche de la vague qui touche le moteur** : changer le fond appelle `tiles.clear()` (`main.ts:4465`) parce que l'encre translucide est PRÉ-MÉLANGÉE vers le fond dans les tuiles cuites (`mixToBg`, `tiles.ts:118`) ; **un changement de thème sur un document dense recuit tout le champ lointain**. C'est le coût déjà validé en 3B.2 pour la couleur de fond, budgété et incrémental (`BakeJob` collecte et rend par tranches), donc pas une nouveauté — mais la tranche doit (i) garder l'aperçu GRATUIT (aucun `tiles.clear()` par `pointermove`, la discipline est déjà écrite), (ii) **no-op si la couleur ne change pas** (re-choisir le thème courant ne doit rien recuire — sinon un tap distrait coûte une recuisson complète), (iii) **mesurer au banc dense** (`?seed=8000` puis 100 000 traits, vue dézoomée) le temps de re-couverture du champ lointain et l'écrire dans les tests. Livré : 6 thèmes (Whiteboard = l'état d'origine, donc un document neuf est déjà dans un thème et rien ne bouge sans choix), vignettes qui montrent fond + 3 couleurs, `__encre.themes()` prouve le contraste encre/fond des 6 (0,77 à 0,90) avec contre-preuve à 3 échecs ; traits posés inchangés prouvés DEUX fois (document `2ef50ec7` et pixels d'encre `4e2263a9`) ; no-op à **0 recuisson** contre 1 pour un thème différent ; dense `?seed=8000` dézoomé : **1 recuisson, 18 frames ≈ 300 ms à 60 fps**, une frame quasi vide puis remplissage progressif — et **A/B : le fond changé à la main coûte exactement pareil**, donc le clignotement est le coût pré-existant de 3B.2, pas celui de la tranche ; thème persisté en `localStorage` (divergence argumentée : la palette Défaut doit exister avant le premier affichage, IndexedDB est asynchrone) ; palettes perso intactes octet pour octet | committée (commit commun T7-T8) |
| 9 | Color Dynamics par TRAIT (petite tranche assumée) | Débloquée par le Secondary de T5 — c'est une dette de la vague 4 (`comparatif §1.3` la rangeait en 4, elle n'a pas pu s'y faire faute de seconde couleur). **Ce que notre modèle permet** : une couleur par TRAIT (`StrokeRec.color`, `textureFor`), donc **jitter H/S/L par trait** (chaque trait tire sa couleur entre Primary et Secondary, ou dans un voisinage réglé) et **Color Pressure / Color Tilt par trait** (la grandeur MOYENNE du geste choisit la couleur). **Ce qu'il ne permet pas, et c'est le 6ᵉ mur de la même famille** : le jitter **par TAMPON** — la couleur qui varie LE LONG du trait — exigerait la **couleur par sommet**, exactement la famille « attribut par sommet + compositing ordonné » qui compte déjà cinq instances (vitesse→opacité 4.5, opacité d'effilage 4.7, gomme partielle 4.8, tilt→opacité 4.13, AlphaFilter), et rouvrirait les coutures des leçons 40-42. **Garde de mémoire à CHIFFRER AVANT de livrer** : `textureCache` (`main.ts:139`) est une `Map` NON BORNÉE indexée par hexa — un jitter continu créerait une texture 2×2 par trait. Deux issues : quantifier la couleur sur une grille (5 bits par canal = 32 768 entrées au pire) ou borner le cache en LRU. Mesurer 1 000 traits jitterés : combien d'entrées, combien de Mo ? **Si la mesure est mauvaise, on livre le mur écrit et rien d'autre** — pas de remplissage (modèle : tranches 4.8 et 4.16). Réglage PAR BROSSE ⇒ il **rejoint obligatoirement** `Preset` / `PRESET_COMPLET` typé `Required<Preset>` (`tools.ts:221`, `:250`) et le balayage nommé de `relirePreset`, donc les 4 emplacements de mémoire de la 4.9 — c'est le SEUL réglage par brosse de toute la vague. **Livré** : les CINQ canaux de *Stroke Color Jitter* du handbook (Teinte, Saturation, Clarté, Obscurité, Secondaire) + *Color Pressure* → Secondaire, par brosse, dans `src/colordyn.ts` (modèle dérivé de `CANAUX`, persistance `encre-colordyn-v1`, aléa seedable). **La mesure a tranché la garde de mémoire** : `textureCache` coûte 0,5-1,0 kB l'entrée → sans borne, 100 000 traits jitterés = 53-100 Mo, donc **quantification 5 bits/canal** (plafond 32 768 entrées ; mesuré 16 064 pour 100 000 traits = 15,7 Mo, et 209 entrées pour 1 000 traits à réglage réaliste ; contre-preuve sans grille : 39 122 distinctes sur 50 000). Neutre = court-circuit prouvé (`__encre.colorDyn()` : rendu identique AU BIT, 0 tirage consommé ; contre-preuve à 5 tirages et couleur déplacée). Coût armé 0,34 µs/appel, au plus 1 appel/frame. Divergences écrites : jitter par TAMPON impossible (6ᵉ mur), Color Pressure limité à Secondary (budget), pression = MOYENNE du geste, grille de 32 niveaux quand un canal est armé | committée (commit commun T9-T10) |
| 10 | Pipette pro (le seul point chaud de la vague) | Aujourd'hui : alt+clic ou armement, `extract.pixels` 1×1 sur `app.stage` (`main.ts:3320-3336`), aucune loupe. Livrable : **loupe à cercle scindé** (nouvelle couleur en haut, courante en bas — handbook §1) suivant le curseur, **maintien = pipette** (touch-and-hold puis glisser-relâcher, la sémantique de Procreate ET d'EP), et **bascule calque actif ↔ composite** (chez Procreate c'est un second doigt ; chez nous une touche modificatrice, puisque le juge n'a pas d'écran tactile — divergence écrite). ⚠️ **RISQUE DE CHEMIN CHAUD, à mesurer avant tout** : `extract.pixels` est une lecture GPU→CPU **synchrone** (stall du pipeline) ; une loupe naïve l'appellerait à CHAQUE `pointermove`, soit jusqu'à 120 fois par seconde. Trois bornes obligatoires : (a) **seulement pipette armée** (zéro coût sinon, mesuré à l'identique), (b) **au plus une lecture par frame**, réarmée en tête de boucle et jamais dans le gestionnaire d'événement, (c) coût par appel CHIFFRÉ au banc et écrit dans les tests, avec le régime où il dépasse le budget de 8,33 ms s'il existe. Si la mesure condamne la loupe temps réel, la livrer **au relâcher** (prélèvement ponctuel, comme aujourd'hui) et écrire pourquoi — le budget prime sur la parité. **Livré** : loupe à cercle scindé (visée en haut, courante en bas) + hexadécimal, `⌥` tenu ou pipette armée, bascule de portée par `Maj` (composite ↔ calque actif, `LayerStack.activeRoot`), « rien ici » sur alpha nul (leçon n°48 — on ne prélève pas le noir du tampon). **Les trois bornes sont CÂBLÉES, pas promises** : (a) compteur `__encre.pipette().lectures` à 0 désarmée ; (b) lecture unique en fin de ticker, après `compose`, jamais dans un gestionnaire — contre-preuve `__encre.pipetteSabotage(true)` ; (c) **le coût se mesure LUI-MÊME et se replie** : médiane des 8 premières lectures d'un armement, et au-delà de 4 ms la loupe passe en régime « au repos » (relecture après 90 ms d'immobilité), sans jamais remonter toute seule (leçon n°33). Garde ajoutée après relecture : `⌥` pressé EN PLEIN TRAIT n'arme plus rien (`!gestureActive()`). ⚠️ **Le chiffre `ms` ne peut PAS être obtenu hors navigateur** — `extract.pixels` re-rend la scène — donc la case reste à remplir par Reda (point 6 du dossier) | livrée (structure prouvée, chiffre de stall à relever au navigateur) |

## Ordre voulu, et pourquoi

**1 d'abord — la maison avant les meubles.** T1 ne livre aucune vue neuve, et
c'est exactement le modèle de la tranche 4.3 (le Studio) : les quatre onglets qui
suivent s'y branchent sans rien réinventer. Surtout, T1 factorise le porteur de
pointeur du carré sat/val, qui est quatre bugs déjà payés — le faire APRÈS aurait
signifié le recopier dans le Disque, dans la roue d'Harmonie et dans les curseurs
de Valeur, donc réintroduire les mêmes fuites trois fois (leçons 49 et 55).

**2-3-4 ensuite — les trois vues, du moins risqué au plus visible.** Ce sont des
géométries de picking en canvas 2D et des champs numériques : aucune ligne dans
le chemin pointeur→pixel, chacune autonome, chacune immédiatement jugeable à
l'œil. Elles produisent le gros du ressenti de la vague pour le coût le plus bas.

**5 avant 6 — l'en-tête avant le pied.** Primary/Secondary et l'History changent
le MODÈLE que la gestion de palettes doit connaître (une swatch tapée alimente le
primaire ; l'History se compare au réticule). Livrer les palettes d'abord
imposerait de refaire l'en-tête deux fois.

**6 avant 7 — on ne détache pas un panneau qui bouge encore.** Le Color Companion
détache un panneau FINI ; l'inverse, c'est deux refontes de mise en page.

**7 avant 8 — le thème a besoin d'une palette à remplacer.** La moitié « palettes
par défaut » d'un thème EP n'a pas de sens tant que le modèle de palettes de T6
n'existe pas, et elle se montre dans la fenêtre de T7.

**8-9-10 en dernier — les trois seules tranches qui touchent le moteur, par
risque croissant sur le chemin chaud.** T8 déclenche une recuisson complète du
champ lointain, mais sur un événement DISCRET et déjà validé en 3B.2. T9 touche
l'ingestion et le cache de textures, mais seulement par trait. T10 est la seule
qui puisse lire le GPU par `pointermove` — c'est le point le plus dangereux de la
vague, et il passe en dernier pour ne pas fragiliser le reste, exactement comme
les tranches 13-14 de la vague 4.

## Murs documentés (PAS dans cette vague)

Nommés, chiffrés quand c'est possible, et rattachés à leur vague d'accueil s'ils
sont retenus. **Aucun n'est à forcer.**

1. **ColorDrop et SwatchDrop — remplissage de RÉGION (arbitrage B, comparatif
   §3).** « Glisser une couleur pour remplir la zone entre mes traits. » C'est le
   **seul besoin de tout le projet qui exige vraiment Clipper2** — les booléens de
   SÉLECTION de la vague 6 n'en ont aucun besoin, et confondre les deux ferait
   payer un portage WASM pour rien. Chantier réel : détection de régions fermées
   dans un document où **rien n'est fermé**, plus l'invalidation de ces régions
   quand un trait bouge, est découpé ou effacé. Le **Threshold de Procreate**
   (mémorisé à 97,6 % max) n'a même pas d'équivalent : c'est un seuil de flood
   PIXEL, notre modèle n'a pas de pixels à inonder. **Question à poser telle
   quelle à Reda** : *veux-tu pouvoir remplir la zone délimitée par tes traits ?*
   Si non, on raye pour de bon ColorDrop, SwatchDrop, Live Paint, Shape Builder,
   Pathfinder-géométrie et tracés fermés.
2. **Reference layer.** Elle n'existe QUE pour fournir ses frontières au
   ColorDrop. Sans remplissage de région, c'est une case à cocher sans effet
   observable — le pire genre d'état. Suit l'arbitrage B, jamais avant.
3. **Recolor + Flood slider.** Sa forme Procreate est un flood pixel par
   proximité de teinte. Notre équivalent vectoriel existe, il est plus précis et
   il est déjà planifié ailleurs : **sélection par attribut** (« tous les traits
   de cette couleur ») + recoloration, rangée en vague 6 (comparatif §1.7). Le
   livrer ici créerait un second chemin de sélection à deux vagues d'écart, donc
   deux vérités — la raison exacte pour laquelle le Ruler Snap a été reporté.
4. **Jitter de couleur par TAMPON** (Color Dynamics complet) : 6ᵉ instance de la
   famille « attribut par sommet + compositing ordonné ». Détail et chiffres en
   T9. Un seul chantier lèverait les six.
5. **Palette depuis photo / fichier / caméra, et import-export
   `.swatches` / `.ASE` / `.ACO`.** Ce serait le **premier code de lecture de
   fichier de l'application** : aujourd'hui il n'existe aucun `toBlob`, aucun
   `download`, aucun `DataTransfer` dans `src/` (comparatif §1.8), et rien ne
   sort du navigateur. Ça appartient à la vague 7, avec les entrées-sorties, pas
   éparpillé dans la vague couleur.
6. **Profils colorimétriques (Display P3, CMYK, ICC).** Déjà rangés en vague 10 ;
   la vague 5 est en sRGB implicite et l'écrit.
7. **Gestes tactiles de la section couleur** : zoom au pincement du disque
   (handbook §2), pipette touch-hold à deux doigts pour basculer
   calque/composite, appui long sur l'Active Color en tactile. **Injugeables sur
   la machine du juge** → `docs/tests-tablette.md`, comme le scrub à trois doigts
   de la 4.15 et le tap à quatre doigts de la 4.10.
8. **La roue EP à 119 couleurs DISCRÈTES.** Ce n'est pas un modèle de couleur
   mais une cible de doigt conçue pour la lisibilité en plein soleil. Notre
   disque continu la contient strictement ; l'offrir EN PLUS donnerait deux
   vérités pour un même choix. → arbitrage à soumettre, pas tranche. S'il la
   veut, c'est une grille de snapping posée sur le disque de T2, quelques lignes.
9. **Accessibilité complète des couleurs** (Color Cards, VoiceOver/ARIA, Dynamic
   Type) : la vague 5 en livre le pont utile — les **noms de couleur** de la vue
   Cards (T6) — et laisse le reste en vague 10, où il est déjà rangé.
10. **Roue d'Harmonie cuite UNE SEULE FOIS, à luminosité 1** (piste de la garde,
    T3) : la roue serait cuite à `v = 1` puis reportée à `globalAlpha = val` sur
    un fond noir, ce qui rendrait `hsv(h, s, val)` à un arrondi ≤ 1/255 près — le
    curseur de luminosité cesserait alors de la recuire. Non fait : aujourd'hui
    seul ce curseur déclenche une recuisson (734 opérations, mesurées), et
    personne ne s'en plaint. À sortir du placard **le jour où le glissement de
    luminosité gênera à la main**, pas avant.

## Règle UX de Reda — à vérifier dans CHAQUE tranche

Trois questions, systématiquement, avant de déclarer une tranche finie :

1. **Jamais d'état sans indicateur ni sortie.** Onglet actif, palette active,
   mode d'harmonie, thème courant, panneau détaché, pipette armée, ciblage
   `pickFor` : chacun se VOIT et se quitte. Le cas piégeux de cette vague est la
   fenêtre flottante mémorisée hors écran (T7) et le panneau détaché qu'un
   bouton rouvrirait en double.
2. **Les refus s'annoncent.** Une saisie hexa invalide (T4), un thème
   re-sélectionné qui ne fait rien (T8), une palette qu'on ne peut pas supprimer
   parce qu'elle est active, un snap qui n'a pas accroché (T2) : chacun dit ce
   qui s'est passé. Un refus muet est indiscernable d'un bug — c'est la leçon
   n°64, et c'est ce qui a fait croire que le cutter ne coupait pas.
3. **Les chiffres affichés disent leurs hypothèses.** Un « 0-360 » dit s'il
   arrondit, un temps de recuisson de thème (T8) dit sur quel document il a été
   mesuré, un coût de pipette (T10) dit à quelle cadence.

## En fin de vague

1. La vague 5 **ne se gate pas seule** : ses tests rejoignent le gate GLOBAL du
   marathon, après ceux de la vague 4 (`docs/tests-vague4.md` puis
   `docs/tests-vague5.md`).
2. Les arbitrages accumulés se soumettent groupés, dans la même conversation que
   les 21 de la vague 4 — en particulier l'arbitrage **B** (remplissage de
   région), qui commande à lui seul cinq lignes du comparatif.
3. Merge de `vague5-couleurs` **seulement après le « c'est bon » de Reda**, et
   jamais avant celui de la vague 4 dont elle dépend.
