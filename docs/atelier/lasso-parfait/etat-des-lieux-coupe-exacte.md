# Coupe exacte : état des lieux avant l'allumage par défaut (15/11)

Base : b0172ed, worktree `coupe-v1`. Les numéros de ligne sont ceux de **b0172ed**, vérifiés à la lecture.
Question posée : qu'est-ce qui se dégrade pour l'utilisateur si `coupeExacte` (main.ts:2354) devient vrai par défaut ?
Ordre de travail : ce fichier a été écrit APRÈS le code de 4-export (lectures et bancs faits avant, rédaction après).

## 1. Bancs de la famille, drapeau allumé, sur la base (build servi depuis le worktree, headless)

| Banc | Résultat | Lecture |
|---|---|---|
| `banc:coupe-exacte` | 21 OK · 0 KO · 2 CP · **2 rouges CONNUS** | (7) coupé à ×1, vu à ×10⁶ : le bord quitte le contour (dette f64) ; (5) au champ lointain, la bande de gomme ne troue plus le morceau (dette T4) |
| `banc:coupe-disque` | 34/1 au 1er passage, puis **35/0** au 2e | le KO (R, « perdus 1 px ») ne revient pas. 1er passage joué pendant que a39 tournait : instable, pas un défaut |
| `banc:coupe-cout` | 19 OK · 0 KO | aucune contre-preuve (rc=1 du harnais, n°95) ; mesure le coût CPU du relâché, PAS le GPU de l'Air |
| `banc:coupe-conso` | 75 OK · 0 KO · 3 CP | legacy compris |
| `banc:coupe-biais` (`BANC_COUPE=exacte`) | 2 OK · 10 KO | **prémisses fausses** : le banc juge le chemin TRANSVERSE classique, que la coupe exacte n'emprunte plus. Inapplicable tel quel, pas un défaut |
| `banc:plans-coupe` | non joué | n'a pas de drapeau : classique seul |
| `banc:a39-moteur` (`A39_COUPE=exacte`, stylet) | **303 OK · 33 KO** · 1 CP | même chiffre que la leçon 238. Les 33 KO : **lame ×11** (pas de coupe exacte) et **Surligneur 22 ×22** (translucide, donc REFUSÉ par `refusRegion`, repli classique, 46 à 494 px perdus ou emportés) |

## 2. Consommateurs : qui honore la région ?

Légende : **JUSTE** · **REFUS ANNONCÉ** · **FAUX EN SILENCE**

### Rendu et lectures de pixels
- **Écran** (mesh encadré par le stencil, `coupe-exacte.ts`) : JUSTE à ×1, mais **FAUX EN SILENCE en zoom profond** : coupé à ×1 puis vu à ×10⁶, le bord quitte le contour (`banc:coupe-exacte` cas 7, ROUGE CONNU). Le contour est en f32 local (`types.ts:415`), sans ancre f64 (dette nommée à `refusRegion`, main.ts:14465-14469).
- **Export PNG** : JUSTE. Toutes les cibles connues ont un stencil (`coupe-exacte.ts:60-64`), extraction gardée (`main.ts:2569`, `37562`).
- **Pipette** : JUSTE (`banc:coupe-exacte` cas 6).
- **Vignettes** : JUSTE (extraction gardée, `layers.ts:1546-1560`).
- **Tuiles du champ lointain** : le morceau est refusé à la tuile, son mesh est gardé (`main.ts:4366-4368`). JUSTE à l'image, SAUF la gomme pixel : **FAUX EN SILENCE**, au loin la bande ne troue plus le morceau (`banc:coupe-exacte` cas 5, écart 126). Coût de ce sas (un mesh par morceau en vue dense) non mesuré.
- **Export SVG / PDF** : avant cette tranche, **REFUS ANNONCÉ** pour TOUT document dès qu'un morceau vivait (`main.ts:37086-37103`). Les chemins `__encre.svgTexte`/`pdfOctets`/`svgExporter`/`pdfExporter` (`main.ts:46068-46116`), eux, écrivaient le parent ENTIER : **faux en silence** (surface de banc et d'API, pas de bouton). **Fermé par 4-export** (§ rapport).
- **Rejeu (timelapse)** : **FAUX EN SILENCE**. Les morceaux sont sautés (`main.ts:37274-37275`) et le panneau ne les compte pas (`rejeu.ts:281-322` compte verrouillés, doux, images, aplats, pas les morceaux). Le parent est effacé : le trait coupé DISPARAÎT de la vidéo, sans un mot.

### Outils
- **Lasso sur un morceau (recoupe)** : JUSTE drapeau allumé (`main.ts:18561-18627`). Au-delà de 8 maillons : REFUS ANNONCÉ (`14450-14452`).
- **Lasso / coupe d'un trait REFUSÉ par `refusRegion`** (`main.ts:14448-14471` : encre translucide, trait doux, Alpha Lock, épaisseur verrouillée, gomme, calque à plancher de verrou ou d'écrêtage, zoom profond) : repli sur la coupe CLASSIQUE, compté en sonde (`18632-18633`) sans message. **FAUX EN SILENCE** : c'est A39 classique, mesuré par a39 (Surligneur : 22 KO). Pour un Surligneur, le lasso « parfait » ne l'est donc pas, même allumé.
- **Lame** : le morceau est épargné, compté en sonde seulement (`main.ts:19592-19596`). Aucun toast propre aux morceaux. Si la lame ne croise QUE des morceaux, elle dit « la lame doit traverser un trait du calque ACTIF de part en part », ce qui est un faux motif. **FAUX EN SILENCE** (ou mal annoncé).
- **Ciseaux** : REFUS ANNONCÉ (`main.ts:19158-19161`).
- **Gomme pixel sur un morceau, de près** : JUSTE. La bande est conservée et creuse le morceau par la profondeur (`main.ts:15787-15794`) ; le plan nomme le refus de découpe (`15871-15872`). Au loin : voir les tuiles.
- **Gomme au trait / pioche / sélection au clic** : le centre de la pointe honore la région (`main.ts:16298-16301`). JUSTE au centre ; au bord, le juge est approximatif (dette « bords exacts, tranche 3 », nommée dans le code).
- **Pot de peinture** : **FAUX EN SILENCE**. Le masque de barrière se rastérise depuis la recette (`remplissage/masque.ts:432` `ligneCentrale`, appelé depuis `main.ts:27502-27517`) et ignore la région : la barrière d'un morceau est le PARENT ENTIER. Une moitié déplacée laisse une barrière fantôme là où elle était.
- **Déplacer / transformer / Distort** : JUSTE, la région est transformée avec les points (`main.ts:24492-24511`).
- **Copier / couper vers un calque, dupliquer, supprimer** : JUSTE, région partagée (`main.ts:31018-31020`).
- **Fusion de calques** vers un calque à verrou ou à écrêtage : REFUS ANNONCÉ (`main.ts:33933-33939`, `34291-34298`).
- **Copie d'encre sous Alpha Lock (à plancher) VERS un calque qui porte des morceaux** (`planchersDesCopies`, `main.ts:30866-30880`) : le calque reçoit un plancher de verrou, et ses morceaux sont alors ÉTEINTS (`encadrerMorceau`, `main.ts:3307-3316`, compté `eteintsVerrou`), sans message. **FAUX EN SILENCE**. Lu au code, **non joué**.
- **Alpha Lock posé sur un calque à morceaux** : l'encre neuve sous Alpha Lock ne crée pas de plancher (les planchers ne naissent que par copie, Arranger ou fusion), donc pas d'extinction. JUSTE au code, non joué.

### Document et surfaces
- **`.encre`** (v4, chaînes) et **IndexedDB** (`forme: 'trait-region'`) : JUSTE (`encre.ts:584`, `1026-1032` ; `persist.ts:406-577` ; `main.ts:32962-32966`, `33425`) ; `banc:coupe-disque` F/B.
- **Undo / redo** : JUSTE (op `split`, `banc:coupe-disque` Z).
- **`?legacy=1`** : pas de coupe exacte en legacy (`main.ts:2354` exige `useChunks`). Un document à morceaux rouvert en legacy est rendu encadré : JUSTE (`banc:coupe-conso`, 75/0, legacy compris).
- **MCP / API objets** : la chaîne est exposée (`main.ts:37486`). Un client qui l'ignore lit le parent entier : c'est à lui d'en tenir compte. Il n'y a pas d'export vectoriel par le MCP.
- **Coût de rendu sur un MacBook Air 8 Go** : **NON MESURÉ**. Chaque morceau coûte 3 éventails stencil par frame où il est visible (R4 sans slots, `coupe-exacte.ts`). Codex (§ 13) mesurait 10 grandes régions à ×2 : 12,5 ms GPU médian. `banc:coupe-cout` ne mesure que le CPU du relâché.

## 2 bis. Compléments du lead (scène de Reda, modes, lame) — ajoutés après la livraison de 4-export

### Modes de sélection et opérations, drapeau allumé (lu au code b0172ed, mesuré quand c'est indiqué)
- **Main levée** (`lasso`) : `selectByLasso` → morceaux à région. **Mesuré** (scène ci-dessous) : 0 / 0.
- **Rectangle** et **Ellipse** (marquee, `main.ts:32526-32528` → `selectByLasso(lassoPts)` ; ellipse polygonisée à 0,5 px près, `main.ts:16822-16834`) : morceaux à région. **Mesuré** : 0 / 0 (ellipse, rectangle).
- **Polygone** (`appliquerChemin`, `main.ts:21984-21986`) et **rappel d'une zone nommée** (`main.ts:35162`) : même `selectByLasso`, donc même chemin exact. **Non mesuré** : la pose au tap n'est pas pilotée par mon script.
- **Automatique** (seuil, `lassoMode === 'auto'`) : désigne des traits ENTIERS, sans géométrie. Rien n'est coupé, il n'y a donc rien à rendre exact : JUSTE.
- **Ajouter / Retirer / Intersecter / Inverser** (`appliquerBooleen`, `main.ts:20640-20790` ; Inverser = Retirer contre « tout le calque », `21524-21528`) : une attente PAR RÉGION est **reprise ENTIÈRE** (`runsRegion`, `20677-20692`). **REFUS ANNONCÉ** : toast « N à coupe exacte repris entiers » (`20772-20775`). Le bord ne suit donc PAS le lasso dès qu'on compose :
  - Ajouter prend le trait entier, et emporte sa partie hors lasso ;
  - Retirer, Intersecter et Inverser sortent le trait entier de la sélection.

  Composer deux contours demande des booléens de polygones, ou une chaîne de régions (dedans A ∩ dehors B…). C'est **indispensable pour « parfait »** si Reda compose ses sélections.

### Mesure sur une scène comme la sienne (geste réel, à l'écran, méthode d'a39)
Script : `…/scratchpad/coupe/mesure-tag.mjs`, joué sur le build b0172ed (headless, 1280×1050, DPR 1).
- **Scène** : le tag du lead (4 zigzags), plus deux traits presque TANGENTS au bord de la forme (un vertical qui longe le bord droit de l'ellipse, un horizontal qui longe son bord haut).
- **Geste** : forme de sélection, ⇧↓ ×32 (320 px, dans le vide), Échap, attente du fondu.
- **Lecture** : chaque pixel est lu dans le seul morceau qui le possède (origine ou destination). Papier du document (n°131), bande de 2 px exclue, chute > 0,5.
- **Garde de l'instrument** : une contre-preuve relit la destination à D + 3 px, et doit voir des pertes.

| Scène | Classique : perdus / emportés / laissés | **Exact** : perdus / emportés / laissés / gagnés | Contre-preuve (D + 3) |
|---|---|---|---|
| Stylo 22, pression constante, **ellipse** | 7 / 0 / 1 | **0 / 0 / 0 / 0** (8 morceaux à région) | 2 757 px vus |
| Pinceau 34, pression variable, **ellipse** | 100 / 1 323 / 1 340 | **0 / 0 / 0 / 0** (12 morceaux) | 1 412 |
| Pinceau 40, pression variable, **main levée** en biais | 232 / 2 308 / 273 | **0 / 0 / 0 / 0** (12 morceaux) | 1 915 |
| Stylo 22, pression variable, **rectangle** | 53 / 251 / 21 | **0 / 0 / 0 / 0** (12 morceaux) | 3 410 |

Encre lue par scène : 60 000 à 148 000 px. Logs : `tag-classique.log`, `tag-exacte.log`. Sur cette scène, le critère de Reda (0 perdu, 0 emporté hors bande) est **tenu en exact, et raté en classique**. Limites de la mesure :
- headless, DPR 1, un seul calque ;
- un seul tag par scène (moins de 64 traits à cheval, voir ci-dessous) ;
- le polygone n'est pas joué.

### En exact, où le bord ne suit-il PAS le lasso ? (lu au code b0172ed)
1. **Plus de 64 traits à cheval dans un même lasso** : `PREVIEW_MAX` est testé AVANT la branche exacte (`main.ts:18442-18448`). Au-delà, le trait à cheval est **pris ENTIER** (toast « pris entiers — trop de traits à découper d'un coup », `18819-18822`). REFUS ANNONCÉ, mais de l'encre est emportée. Un tag dense peut dépasser 64. **Indispensable pour « parfait »** : relever ce plafond pour les attentes par région, dont le coût est un mesh du parent ×2 et non des tronçons. C'est à mesurer.
2. **Traits refusés par `refusRegion`** (`main.ts:14448-14471`) — translucide (Surligneur, opacité < 1), doux, Alpha Lock, épaisseur verrouillée, gomme, calque à plancher de verrou ou d'écrêtage, zoom profond (A > `LOUPE_A_BAS`), chaîne ≥ 8 : chemin CLASSIQUE, compté sans message → **A39 classique, faux en silence**. a39 allumé : Surligneur 22 KO.
3. **Traits doux** : jamais découpés, pris entiers si leur médiane entre (`douxPris`). Annoncé.
4. **Aplats (pot de peinture), images, et donc le texte rendu en aplats** (agent `texte-plein`) : pris ENTIERS ou pas du tout, selon la moitié des sommets du contour ou les coins du quadrilatère (`main.ts:18197-18215`). La règle est la spec actuelle (§ 3.4), mais le bord ne suit pas le lasso.
5. **Verrouillés (verrou par trait ou de calque, `estVerrouille`)** : hors sélection (`main.ts:18193`). C'est voulu.
6. **Morsure de largeur < 1 px** (`MORSURE_MIN_PX`, `main.ts:17266`) : médiane toute dedans (ou toute dehors), largeur qui dépasse d'au plus 1 px. Le trait est pris entier, ou laissé. Tout reste DANS la bande de 2 px : conforme au critère.
7. **Budgets du juge** (n°236) : un doute part EN ATTENTE PAR RÉGION, exacte par construction. Un morceau n'est « sauté » que si sa boîte visible ne rencontre pas le lasso. Pas d'écart.
8. **Garde d'arc près du départ** et **filet du tap (A28)** : seulement sur le chemin CLASSIQUE (après la branche exacte). Un trait non refusé ne les traverse pas : pas d'écart en exact.
9. **Booléens** (ci-dessus) : repris entiers, annoncé.
10. **Zoom profond APRÈS la coupe** : le bord quitte le contour (dette f64, cas 7 de `banc:coupe-exacte`).

### La lame dans le chantier (tranche 5 de la conception § 9)
**Ce qu'elle exige que le lasso n'exige pas** :
- **Une région OUVERTE.** La lame est une polyligne, pas un contour. Il faut en faire un polygone : prolonger ses deux bouts au-delà de la boîte du trait, puis fermer d'un côté. On obtient deux morceaux complémentaires, côté A (dedans) et côté B (dehors), par `couperParRegion` (`main.ts:14817`, déjà utilisé par `__encre.coupeExacte`).
- **Des pièces non connexes.** Une lame qui traverse le trait 3 fois donne au classique 4 tronçons. Avec deux régions, on aurait 2 morceaux, chacun en plusieurs îlots. C'est une divergence visible : le clic prend un morceau à plusieurs îlots. Le remède : une région par tronçon, ce qui revient à découper le côté A en composantes le long de l'arc. À trancher.
- **Pas d'attente** : `performCut` (`main.ts:19456`) tranche immédiatement par `cutBakedByLine` (`17586`) et `splitStroke`. La lame exacte remplace ce couple par `couperParRegion`, plus un pas `split`. Il n'y a ni aperçu ni matérialisation : c'est plus simple que le lasso.
- **Les refus actuels à reprendre** :
  - plan oblique refusé, tranché à angle droit (`planDeLame`, `17545` ; `planFaisable`) ;
  - garde d'arc et paire du tap (« trop court pour être tranché ») ;
  - lame qui ne traverse pas, refusée ;
  - morceaux à région épargnés sans message (`19592-19596`) — ici la recoupe par chaîne du lasso suffit ;
  - **translucides épargnés** (« arbitrage en attente », `19762`, `19827`) et doux épargnés : comme au lasso, ils restent hors coupe exacte tant que R4 n'est pas dans le flux ordonné.
- **Ciseaux** (`couperAuxCiseaux`, `19124`) : couper EN UN POINT de l'arc n'est pas une région plane dès que le trait repasse sur lui-même (un demi-plan trancherait aussi l'autre passage). Deux voies : un demi-plan borné par un disque de quelques rayons autour du point (exact localement), ou bien garder le découpage classique PERPENDICULAIRE, qu'a39 mesure exact à 90° (0 perdu). Ma recommandation : la seconde pour la V1, avec un banc qui le prouve. Elle sort les Ciseaux du chantier si le banc est vert.

**Avant ou après l'allumage du lasso ?** **Après** (plus sûr) :
- (a) le lasso exact est mesuré et prêt ; la lame introduit du code neuf (polygone ouvert fermé, îlots), avec ses propres inconnues ;
- (b) la lame sur un morceau a besoin de la recoupe par chaîne, qui n'existe et n'est mesurée que sous le drapeau du lasso ;
- (c) allumer d'abord réduit le nombre de régimes à garder (allumé/éteint × lame classique/exacte) au moment de l'allumage, où la batterie a39 complète se compare cas par cas (n°238).

En attendant, l'item 6 de la découpe (un message juste quand la lame épargne un morceau) est indispensable dès l'allumage.

## 3. Découpe proposée jusqu'à l'allumage par défaut (la plus courte)

**INDISPENSABLE** (sinon de l'encre fausse sans un mot, ou un export perdu) :
1. **4-export** : SVG/PDF justes. **FAIT dans ce diff** (garde à passer).
2. **Zoom profond (f64)** : le contour garde son bord à ×10⁶ et au-delà (ancre f64 + contour relatif, comme la loupe), ou bien un repli dit. Reda zoome profond à chaque séance : c'est le défaut le plus visible. Cas 7 de `banc:coupe-exacte` au vert.
3. **Rejeu** : rejouer les morceaux (mesh encadré au lieu du champ). À défaut, les COMPTER au panneau comme les verrouillés : petit, et ça devient un refus annoncé.
4. **Pot de peinture** : un masque de barrière qui honore la région (le morceau rastérisé puis écrêté par `gardeParRegion`/parité par empan, ou son contour coupé par la région). Faux en silence aujourd'hui.
5. **Repli classique dit** : quand `refusRegion` renvoie la coupe au classique, le DIRE (toast « coupe approchée : encre translucide… »). C'est petit. À trancher avec Reda : le Surligneur coupé exactement (R4 dans le flux ordonné, § 5) est un vrai chantier. Sans lui, le « lasso parfait » exclut les encres translucides et douces.
6. **Lame et copie verrouillée** : un message juste sur la lame face à un morceau, et un refus annoncé (ou une extinction dite) quand une copie à plancher arrive dans un calque à morceaux. Deux petits diffs.
7. **Mesure du coût GPU sur l'Air** (Chrome visible, document dense de morceaux) avant d'allumer. Un plafond ou des slots si ça dépasse.
8. **Plafond de 64 traits à cheval** (`PREVIEW_MAX`) relevé pour les attentes par région, son coût mesuré. Sinon, sur un tag dense, des traits partent entiers (refus annoncé, mais de l'encre est emportée).
9. **Booléens** (Ajouter / Retirer / Intersecter / Inverser) : composer en chaînant les régions, sans booléens de polygones :
- Retirer = dedans A ∩ dehors B ;
- Intersecter = dedans A ∩ dedans B ;
- Inverser = dehors A ;
- Ajouter = DEUX morceaux sélectionnés, dedans A et (dedans B ∩ dehors A).

Le parent est découpé en trois au plus, et tout reste exact par construction. Ils sont annoncés aujourd'hui : **indispensable pour « parfait »** si Reda compose. À lui demander.
10. **Allumage** : `coupeExacte` vrai par défaut, sortie de secours `?coupe=classique`, batterie a39 allumée ET éteinte comparée cas par cas (n°238), scène du tag (`mesure-tag.mjs`, à faire entrer au dépôt comme banc), garde.
11. **Lame exacte** (tranche 5), APRÈS l'allumage : polygone ouvert fermé du côté A, îlots, recoupe des morceaux, refus repris (voir 2 bis). Ciseaux : prouver au banc que le perpendiculaire classique est exact, sinon un demi-plan borné.

**REPORTABLE** (refus annoncés acceptables pour la V1) : translucides et doux à la lame comme au lasso, si Reda accepte le repli dit (5) ; fusion vers calque verrouillé ; recoupe au-delà de 8 maillons ; gomme pixel sur un morceau AU LOIN (faux en silence mais borné au champ lointain : à faire accepter nommément ou à traiter avec 2) ; la couture pâle de deux morceaux recollés dans les fichiers lus par Quartz (cf. rapport).
