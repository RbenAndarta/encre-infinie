# Tests manuels différés — vague 10 (Polish & préférences)

> Même régime que les vagues 4→9 (décision Reda 2026-07-29, marathon) :
> aucun arrêt de tranche pour test manuel. CHAQUE tranche committée ajoute
> ici sa section de tests ressentis. Le gate GLOBAL final couvre 4 → N ;
> rien ne merge sur `main` sans le « c'est bon » de Reda.
>
> Branche : `vague10-polish`, chaînée sur `vague9-adjustments`.
> Plan : `docs/vague10-tranches.md`.

<!-- Chaque tranche ajoute : ## Tranche N — <nom> ; puis une liste numérotée
     de gestes à faire et de ce qui doit être ressenti/vu. -->

## Ce que cette vague change pour toi, en une phrase

Neuf vagues ont posé des réglages là où ils tombaient ; la vague 10 leur donne
**une maison unique**, ajoute un **mode clair**, une **interface gaucher**, et
te rend **configurables les gestes** que tu subissais.

Elle ne livre presque aucune fonctionnalité neuve. **Son critère de succès est
donc inversé** : tant que tu n'ouvres pas les Préférences, tu ne dois
strictement RIEN remarquer.

---

## § 0 — À FAIRE AU DÉMARRAGE DE LA VAGUE (avant la tranche 1)

Les chiffres du plan (`docs/vague10-tranches.md`) sont mesurés sur
`vague6-selections`. Les vagues 7, 8 et 9 auront écrit des panneaux d'export, de
texte et d'ajustements — donc **des chaînes et des couleurs en plus**. Les murs
des tranches 10.2 et 10.9 seront plus grands. **Re-mesurer d'abord, re-trancher
ensuite** (risque n°3 du plan).

Les commandes, à rejouer telles quelles :

```sh
# Mur 10.2 — couleurs de chrome en dur
grep -o '#[0-9a-fA-F]\{3,8\}\b' index.html | wc -l          # référence : 36
grep -o 'rgba\?([^)]*)' index.html | wc -l                   # référence : 40
grep -o 'var(--[a-z0-9-]*)' index.html | wc -l               # référence : 168
for f in src/*.ts; do
  echo "$f hex=$(grep -c -o '#[0-9a-fA-F]\{3,8\}\b' "$f")"
done                                     # référence : brushstudio 5, tools 1,
                                         # main 6, layers 3, colordyn 4, seed 5,
                                         # tiles 1 — palette 84 = ENCRE, pas du chrome

# Mur 10.2bis — couleurs GPU de l'OUTILLAGE (famille 3 : dessinées sur le papier)
grep -n "0x[0-9a-fA-F]\{6\}" src/main.ts | grep -i "stroke\|fill\|tint"
                                         # référence : 6 sites — curseur de gomme
                                         # (0x666666), lasso + cadre (0x2662d9),
                                         # nœuds d'échelle, nœud de rotation

# Mur 10.9 — i18n
grep -o '>[^<>]*[A-Za-zÀ-ÿ][^<>]*<' index.html | grep -v '^>[[:space:]]*<' | wc -l   # 71
grep -o 'title="[^"]*"' index.html | wc -l                                          # 27
grep -rho "\.textContent = ['\`\"]" src/*.ts | wc -l                                # 53
grep -rho "\.title = ['\`\"]" src/*.ts | wc -l                                      # 40
grep -rho "toast(['\`\"]" src/*.ts | wc -l                                          # 41
                                                    # → total prouvé : 250

# Mur 10.7 — accessibilité
grep -o 'aria-[a-z]*' index.html | sort | uniq -c    # référence : 1 aria-pressed
grep -o "aria-[a-z]*" src/*.ts | sed 's/.*://' | sort | uniq -c   # référence : 2

# Inventaire des préférences dispersées
grep -rn "'encre-[a-z0-9-]*'" src/*.ts               # référence : 16 clés + 1 base
```

⚠️ **Piège de mesure déjà tombé une fois** : compter les littéraux entre
apostrophes attrape les apostrophes des **commentaires français** (« l'ordre ne
survit que comme préférence si l'exclusion… »). Le premier comptage donnait 632
au lieu de 250. Exclure les lignes de commentaire (`grep -v "^\s*\(//\|\*\|/\*\)"`).

---

## LE NEUTRE D'ABORD (à faire avant toute section)

Cette vague est la plus **transversale** du marathon : elle touche la feuille de
style entière, les ancrages, et `nav.ts`. Le neutre n'est pas une formalité,
c'est **le** test.

1. **Ne touche à rien.** N'ouvre pas les Préférences. Dessine 2 minutes : trait,
   pression, zoom, pan, undo, calques, couleurs. **RIEN** ne doit avoir changé
   depuis la vague 9 — ni la sensation, ni une couleur, ni une position.
2. **Regarde l'interface, immobile.** Barre haute, sidebar, popover brosses,
   panneau calques, sélecteur couleur, Studio. La tranche 10.2 a réécrit
   ~46 couleurs : si une seule teinte a bougé, elle a échoué. *(Le banc le
   prouve au pixel, mais ton œil voit des choses qu'un diff cadré rate.)*
3. **Les gestes tactiles, si tu es sur le trackpad.** Tap 2 doigts = annuler,
   tap 3 doigts = rétablir, scrub 3 doigts = vider le calque, 2 doigts = pan +
   pincement. La tranche 10.5 est entrée dans `nav.ts` : **aucun de ces gestes
   ne doit être devenu moins franc, ni déclencher plus tard**.
4. **Recharge la page.** Ton document, ta caméra, ton calque actif, tes réglages
   de brosse : tout est là. Aucune préférence n'a été inventée à ta place.
5. **Le premier trait après rechargement.** Il part sous la pointe, sans
   à-coup — la vague 10 n'a rien mis dans le chemin pointeur→pixel qui coûte
   une frame au réveil.

---

## Les ARBITRAGES de la vague (dire oui / non / plus tard suffit)

<!-- Chaque tranche qui tranche en autonomie ajoute sa ligne ici, avec le
     numéro de la section qui la détaille. -->

Décisions prises en autonomie au cadrage (détail et chiffres :
`docs/vague10-tranches.md`). Elles sont **appliquées**, pas suspendues — tu les
juges à l'usage.

1. **Le mode clair par défaut : Sombre, pas Auto.** (10.3) Si le défaut était
   « suivre le système », un Mac réglé en clair basculerait toute ton interface
   au premier chargement après la mise à jour — un changement que tu n'as pas
   demandé. Auto est un **choix** dans le panneau. **À juger** : tu préfères
   qu'il suive ton système d'emblée ?
2. **Thème de CANVAS ≠ thème d'INTERFACE.** (10.3) Tes 6 thèmes de la vague 5
   changent le papier ; trois sont clairs (Whiteboard, Chill, Warm) et vivent
   aujourd'hui sous une barre noire. Procreate sépare les deux aussi. Retenu :
   **séparés**, plus un quatrième état « Suivre le canvas » si tu le veux lié.
   **À juger** : les deux réglages séparés, ou un seul qui commande tout ?
2bis. **Le curseur de gomme, le lasso et la boîte de transform suivent le thème
   de CANVAS, pas le mode clair.** (10.2) Ils sont dessinés **sur le papier**,
   pas sur les panneaux. Deux précisions : le **bleu des nœuds d'échelle et le
   vert de rotation restent figés** — c'est ta décision de la 3E (« Procreate
   fidèle »), on n'y touche pas ; ce qui s'adapte, c'est leur liseré blanc et le
   gris du cercle de gomme. **À juger** : d'accord pour geler le bleu/vert ?

2ter. ⚠️ **Défaut PRÉ-EXISTANT trouvé en cadrant, à toi de dire s'il te gêne.**
   Le cercle du curseur de gomme est un gris fixe (`0x666666`) et il est **déjà
   presque invisible sur le papier Chalkboard** (`#24352c`) — **avant** cette
   vague, depuis la vague 5 en fait. Test : choisis le thème Chalkboard, prends
   la gomme, promène-la. Tu le vois, ou tu gommes à l'aveugle ? Selon ta
   réponse, 10.2 le corrige ou on le range.

3. **Le miroir gaucher ne déplace PAS ce que tu as posé à la main.** (10.4) Ton
   panneau couleur détaché garde ses coordonnées ; seuls les ancrages **par
   défaut** basculent. **À juger** : ou tu attends que tout bascule ?
4. **Le QuickMenu n'est PAS miroité.** (10.4) Ses 6 secteurs sont mémorisés par
   position ; les inverser changerait ce que fait un geste que ta main a appris.
   **À juger** : c'est bien ce que tu attends en gaucher ?
5. **Gesture Controls ne liste que les gestes qui EXISTENT.** (10.5) Les gestes
   Procreate que notre code ne sait pas produire (4 doigts, swipe 3 doigts bas,
   hover Apple Pencil) apparaissent **grisés avec leur raison**, jamais comme
   des cases qui ne feraient rien. **À juger** : les voir grisés t'informe, ou
   ça t'encombre ?
6. **La courbe de pression globale DÉMÉNAGE du Studio vers les Préférences.**
   (10.6) C'est la question que la vague 4 t'avait laissée ouverte
   (`docs/tests-vague4.md:364-366`). L'onglet « Toutes » du Studio garde un
   raccourci qui *ouvre* les Préférences — jamais deux endroits où écrire la
   même chose. **À juger** : ou tu la veux là où elle est ?
7. **Le verrou d'épaisseur devient persistant.** (10.6) Autre question ouverte
   depuis la 4.12a : aujourd'hui il ne survit pas au rechargement. Retenu : il
   survit. **À juger.**
8. **Deux réglages seulement remontent aux Préférences** (la courbe globale et
   l'horizon de prédiction). Tout le reste est déjà bien rangé — par brosse, par
   palette, ou dans le document. **Ce n'est pas un manque, c'est le résultat.**
9. **i18n : l'infrastructure seule.** (10.9a) Le catalogue + les 98 chaînes
   d'`index.html`. Les ~250 chaînes de `src/` et une seconde langue = 10.9b,
   **non livré sans ta décision** : sans deuxième langue réelle, l'extraction
   coûte sans rien prouver. **À juger** : tu veux l'anglais, ou le français
   suffit à la V1 ?

---

## Réserves dites franchement

<!-- Ce qui n'a PAS été fait, ou fait à moitié, avec le chiffre. -->

- **Time-lapse WebM** (annoncé en vague 10 par `plan-vagues.md`) : **NON fait**,
  et ce n'est pas du polish. C'est un enregistreur — capture par frame,
  encodage, et un replay que `history.ts` ne sait pas fournir (l'historique vit
  en mémoire seule, il ne survit pas à un rechargement). Chantier, pas tranche.
- **Display P3** : **NON fait**. Demande une chaîne colorimétrique de bout en
  bout (contexte WebGL, textures, sélecteur, export). La vague 5 l'avait rangé
  ici, mais c'est un sujet de vague couleur, pas de vague polish.
- **Budget GPU réglable** [EP] : **NON fait, volontairement**. Les budgets sont
  adaptatifs et automatiques ; les exposer, c'est t'offrir de casser la
  sensation. Sur demande explicite seulement.
- **Feedback Sounds, Tap Assistance, Single Touch Companion** (accessibilité
  Procreate) : **NON faits**, nommés avec leur raison en 10.7.
- **L'accessibilité s'arrête au chrome.** Un canvas WebGL est opaque à un
  lecteur d'écran : il n'y a pas d'arbre d'accessibilité du dessin, et cette
  vague n'en fabrique pas. Ce qui est lisible, ce sont les boutons, les
  panneaux et les messages.
- **Les gestes à 2, 3 et 4 doigts ne se gatent pas chez toi** (pas d'écran
  tactile) — même situation que le Quick Pinch to Fit de la 4.12a. La liste
  part dans `docs/tests-tablette.md`.
- (à compléter tranche par tranche)

---

<!-- SECTIONS DE TRANCHES — ajoutées au fil des commits -->

---

## DOSSIER DE GATE — vague 10 (2026-08-01) — la vague est complète, à toi

**Neuf tranches sur neuf**, tip `fde105e` sur `vague10-theme`, `main` intact.
Aucun arrêt pour test manuel, filet technique entier à chaque tranche (garde
adverse bloquante, banc réel, un commit par tranche). **Le gate global couvre
les vagues 4 → 10** ; rien ne merge sans ton « c'est bon ».

**Correctifs du gate en cours** (bugs débusqués par ton test manuel, corrigés
au fil de l'eau sur la branche) :
- 2026-08-01 — panneau Calques ouvert au chargement et infermable : la colonne
  T9 posait `display: flex` sur l'id nu, qui battait le `display: none` de
  `.popover` (un id bat toute classe). Le flex est désormais conditionné à
  `.ouvert` ; banc rejoué (fermé au chargement, ouverture/fermeture au geste,
  380 px, pastille, touche L). Leçon n°89.
- 2026-08-01 — pastille de couleur invisible sur encre sombre : la T9 l'avait
  voulue « sans cerne » ; ton œil a tranché l'arbitrage dans l'autre sens. Le
  cerne d'avant-T9 revient (`--cerne-vif`, un jeton par thème) en ombre interne,
  boîte inchangée à 34 px. Prouvé à la coupe pixel : barre 40 → cerne 221 →
  encre 28.
- 2026-08-01 — sidebar : icônes décalées de −6 px (svg bloc de 22 px sans
  centrage flex dans un bouton de 34 — l'idiome `#topbar button` manquait) et
  bouton réglages INERTE : `toggleStudio` s'ouvrait AVANT d'appeler le registre
  des panneaux pleins, qui contient aussi sa propre fermeture — le Studio se
  refermait lui-même dans le même geste (régression 7.4, leçon n°90). Banc :
  centrage 0,00 sur les cinq boutons, Studio ouvert/fermé/exclusions dans les
  deux sens. Garde RAS + une dette pré-existante notée : `closeGalerie` répond
  « fermé » sans fermer pendant une bascule de document (`occupe`) — fenêtre
  étroite, à reprendre avec la dette du registre.

> ⚠️ **Deux corrections au cadrage ci-dessus**, à lire avant le reste, parce que
> ce fichier a été écrit AVANT la vague et que la vague l'a démenti sur deux
> points. (1) La branche s'appelle `vague10-theme`, pas `vague10-polish`.
> (2) La réserve « Time-lapse WebM : NON fait » est **périmée** : la T8 le livre,
> par un chemin que le cadrage croyait impossible — on ne rejoue pas
> l'historique (il est vide au rechargement), on **reconstruit depuis le
> document**. L'arbitrage n°9 du cadrage (i18n, infrastructure seule) est lui
> aussi périmé : l'i18n est **hors vague**, avec son chiffre (~400 chaînes,
> zéro infrastructure) — elle redevient une question, la n°17 ci-dessous.

**Le fil de la vague, en une phrase.** Neuf vagues avaient posé des réglages là
où ils tombaient ; la dixième leur donne une maison, un mode clair, une
interface gaucher, des gestes configurables — et finit par une **passe design**
dont le cahier des charges est, pour la première fois du projet, un livrable
externe que tu as commandé, revu et arbitré toi-même.

**Son critère de succès reste inversé** : tant que tu n'ouvres pas les
Préférences, tu ne dois rien remarquer — sauf en T9, la seule tranche qui change
délibérément ce que tu vois.

Commits, dans l'ordre : cadrage `b6e417d` · T1 hub + prefs `b1fcdbe` · T2 jetons
`7f09970` · T3 mode clair `5a58641` · T4 gaucher `c122727` · T5 gestes
`a153013` · T6 accessibilité `72e5252` · T7 Canvas Info + plein écran `0ab22c9`
· T8 rejeu vidéo `bffb403` · T9 passe design `fde105e`.

### Le bilan de la garde adverse, sur les neuf tranches

**Zéro défaut dans le chemin pointeur→pixel du dessin**, et pour la première
fois du marathon c'est mesuré instruction par instruction : la T5 est la seule
tranche qui entre dans `nav.ts`, et elle y entre en **compilant** la
configuration à l'écriture des préférences (`tapVers` est un `Int8Array`, le
seuil et le drapeau de frottement sont des variables de module en liaison vive).
Le dispatch d'un tap lit une borne, un index et deux comparaisons d'entiers —
zéro `Map`, zéro allocation, zéro `localStorage` par événement. Budget pendant
un trait de 180 déplacements : **identique à la base, médiane 0,1 ms / p95
0,2 ms**.

**La leçon transverse de la vague, et elle a coûté cher deux fois** :
*le CSS se prouve au RENDU, jamais au texte de la feuille.*

1. **Trois vrais bugs de CASCADE en T6**, qu'aucune lecture de feuille n'aurait
   trouvés : ils vivaient dans ce que le navigateur CALCULE, pas dans ce qui est
   écrit. Depuis, toute sonde de style lit `getComputedStyle`, jamais le texte.
2. **L'incident de la T9**, le plus instructif du marathon : une suppression
   multi-lignes par expression régulière a emporté **1 737 lignes de feuille de
   style** — le mode clair, le gaucher, la barre, la sidebar, les panneaux. Le
   `npm run build` est resté **VERT** (rien ne valide du CSS) ; c'est le banc qui
   l'a dit, tous verdicts retombés à faux. Reconstruit depuis `HEAD` puis
   réappliqué par un script à **assertions strictes** (chaque motif doit exister
   exactement une fois, sinon il n'écrit rien), et re-prouvé identique.
   **Règle qui en sort, désormais tenue : toute édition multi-lignes d'un gros
   fichier passe par une garde d'unicité — un build vert ne prouve rien sur du
   CSS.**

**Deux fausses alertes d'instrument**, produit innocent les deux fois, et toutes
deux de la même famille — *la sonde complice* : (a) une comparaison de couleur
entre un jeton hexadécimal et une valeur calculée en `rgb()`, qui disait
« défaut » quoi qu'il arrive ; (b) une empreinte de cascade **indexée par
position**, qui a cessé de comparer 78 % des cellules à l'instant où la tranche
a ajouté un élément au DOM — **sans rien signaler**. Reclée par sélecteur.

### Ordre de passage conseillé

Du plus **invisible** au plus **visible** : les six premières tranches doivent
te faire dire « je ne vois rien », les trois dernières ont quelque chose à
montrer.

| # | Bloc | Ce que tu cherches |
|---|---|---|
| **0** | **LE NEUTRE** (§ en tête de fichier, 5 points) | Le trait de la vague 9, intact. Si l'existence de la vague change le ressenti du trait, **tout s'arrête là** |
| 1 | **T2 — les jetons** | **RIEN.** C'est un refactor : 105 littéraux portés sur 46 variables, chaque valeur à son chiffre exact. Une seule teinte qui bouge = échec |
| 2 | **T1 — le hub + Rapid Undo** | La clé à molette rouvre **toujours** sur Partager ; la rafale d'annulation aux trois régimes |
| 3 | **T3 — le mode clair** | La bascule, et surtout **zéro flash** au rechargement |
| 4 | **T4 — le gaucher** | Les onze ancres qui passent de l'autre côté, et les popovers qui restent sous leurs boutons |
| 5 | **T5 — les gestes** | Tes gestes d'avant, à l'identique, **puis** un remappage |
| 6 | **T6 — l'accessibilité** | La taille du texte, l'annonce de couleur, le mouvement réduit |
| 7 | **T7 — Information + plein écran** | Des chiffres qui nomment leurs hypothèses ; dessiner en plein écran |
| 8 | **T8 — le rejeu vidéo** | La reconstruction de ton dessin, et **sa fluidité en vue dense — le risque n°1** |
| 9 | **T9 — la passe design** | Le regard global : est-ce que ça ressemble enfin à ce que tu voulais ? |

### Les trois choses à regarder même si tu manques de temps

1. **Le neutre** (5 points). La vague a réécrit la feuille de style entière et
   est entrée dans `nav.ts`. Le banc dit bit-identique sur les trois modes ; ton
   doigt tranche.
2. **La fluidité du rejeu en vue dense** (T8). Mesuré chez moi en rendu
   **logiciel** : 19 images pour 5 s à 8 000 traits, l'écart entre deux images
   atteignant 798 ms — dont **786 sont le rendu de la scène**, pas la
   reconstruction (mon palier est borné à 12 ms, mesuré). Sur ton GPU ce devrait
   être tout autre chose, **mais je ne peux pas le mesurer et je ne l'affirme
   pas**. C'est le seul chiffre de la vague que seule ta machine peut donner.
3. **Le regard design d'ensemble** (T9). C'est ton critère de gate déclaré
   (« je voulais que ça ressemble quasiment à l'interface de Procreate »).

### Le parcours, tranche par tranche

Neutre, sans jugement : ce que tu fais, ce que tu dois voir.

**T1 — Le hub Actions et les préférences.** Ouvre la clé à molette : deux
onglets, Partager et Préférences. Va dans Préférences, reviens, **referme, et
rouvre la clé** — elle doit se reposer sur **Partager**, toujours, même après
un passage par les préférences (c'est la garantie « zéro geste de plus pour une
habitude installée »). Puis le locataire : règle le *Rapid Undo Delay* et
maintiens Annuler aux trois régimes — au défaut (350 ms), au minimum, au
maximum. Le libellé doit dire la grandeur **vraie** quand elle diffère du
réglage : sous le plancher il annonce « immédiate (1er enchaînement à 200 ms) »,
parce que la première répétition ne peut pas tomber plus tôt sans avaler un tap.

**T2 — Les jetons.** *Ne fais rien.* Regarde l'interface immobile : barre,
sidebar, popover brosses, panneau calques, sélecteur, Studio. Cette tranche a
porté 105 littéraux sur 46 variables **sans changer un seul chiffre**. Un seul
littéral de couleur subsiste dans la feuille, délibérément : le fond de la
pastille de couleur, qui est de l'**encre** recopiée de la palette, pas du
chrome.

**T3 — Le mode clair.** Préférences → Apparence : quatre états (Auto, Sombre,
Clair, Papier). Passe en Clair : toute l'interface bascule, **le papier ne bouge
pas** (il appartient au document, c'est le thème de canvas de la vague 5 qui le
gouverne). Regarde les surfaces dessinées en canvas-2D — le graphe de pression
du Studio, les disques d'ajustement : elles suivent aussi. Puis **recharge la
page en mode clair** : il ne doit y avoir **aucun flash sombre**. Enfin choisis
« Papier » et change de thème de canvas : l'interface suit la clarté du papier.

**T4 — Le mode gaucher.** Préférences → Main : bascule. La sidebar passe à
droite, et les **deux zones de la barre haute s'échangent** — sans quoi le
gaucher ne serait qu'un déplacement de sidebar. Vérifie que **l'ordre des
boutons à l'intérieur de chaque zone ne change pas** (on miroite des blocs, on
ne renverse pas une lecture). Ouvre trois ou quatre popovers : chacun doit
s'ouvrir **sous son bouton**, du bon côté. Un seul élément reste délibérément
fixe : la croix du panneau d'aide — un panneau centré n'a pas de main.

**T5 — Les gestes configurables.** D'abord **sans rien régler** : tap 2 doigts =
annuler, 3, 4 et 5 = rétablir, frottement 3 doigts = vider. Ce sont les défauts
d'usine, et ils sont l'ancien code à la lettre. Puis remappe le tap 4 doigts sur
« Annuler » et vérifie au geste. Puis provoque le **seul conflit fabricable** :
assigne « Vider le calque » au tap 3 doigts — un avertissement doit apparaître
(le tap et le frottement partageraient trois doigts, séparés par le seul seuil
de mouvement). Il **avertit sans interdire**. Enfin « Réinitialiser les gestes »
et re-teste les défauts.

**T6 — L'accessibilité.** Préférences → taille du texte : monte à 160 %, toute
l'interface grandit (113 tailles en `rem`). Redescends. Active l'annonce du nom
de couleur et change de pastille. Si ton système est en « mouvement réduit », le
bandeau de message ne doit plus glisser. ⚠️ **Ce que cette tranche a RETIRÉ** :
126 `aria-label` posés en masse ont été **supprimés** après audit — ils étaient
des copies verbatim des `title` (donc zéro information) et leur seul effet net
était de **figer** des noms que ~20 sites réécrivent au runtime. Sept restent,
sur des conteneurs qui nomment un groupe.

**T7 — Canvas Information et le plein écran.** Clé à molette → Information :
nom du document, traits **vivants et effacés séparément** (avec « annulables,
jamais exportés » écrit), étendue en unités monde **avec son équivalence A4 et
ses hypothèses déclarées à l'écran**, et le temps qu'a coûté le calcul. Copie le
diagnostic. Puis le plein écran (⇧F, ou le nouveau « ••• » de la T9) : tout le
chrome disparaît, **dessine dedans**, et ressors par l'indicateur de coin ou
Échap.

**T8 — Le rejeu vidéo.** Clé à molette → Partager → bas du panneau. Sur un
document d'une dizaine de traits, durée **5 s**, « Rejouer et enregistrer ».
L'écran cadre tout le dessin, les traits **réapparaissent dans l'ordre où tu les
as faits**, un bandeau donne le pourcentage. Essaie de dessiner pendant : rien
ne doit se poser. Le `.webm` se télécharge et s'ouvre. Recommence sur 30 s et
appuie sur **Échap à mi-course** : la vue revient exactement où elle était,
aucun fichier n'est écrit. Puis **`?seed=8000`, dézoome jusqu'à voir tout le
dessin, et rejoue 30 s** — c'est là que tu juges la fluidité, le point 2 de la
liste courte. Enfin `?legacy=1` : le rejeu doit refuser en le nommant.

**T9 — La passe design.** Le regard d'ensemble d'abord, les détails ensuite.
Les **deux signes** : prends la gomme (son glyphe se **teinte**, le fond ne
bouge pas), ouvre les Calques (le bouton prend une **pastille ronde pleine**) —
deux états, deux signes, là où nous n'en avions qu'un. Les **curseurs** de la
sidebar : la piste n'est plus remplie de bleu, le pouce est une pilule claire.
La **colonne Calques** : 380 px, la liste défile, le Fond de canvas reste
**épinglé en bas**, et un **caret** pointe le bouton qui l'a ouverte. Fais
glisser une rangée, ouvre le menu d'options au clic droit — rien de ce que tu
faisais n'a changé. Le **« ••• »** au centre de la barre masque l'interface.
Puis **bascule en clair** et refais le tour.

### Les questions d'arbitrage, rassemblées

Dire « oui », « non » ou « plus tard » suffit ; aucune ne bloque le reste.
Les cinq premières engagent une direction.

| # | La question | Siège |
|---|---|---|
| **1** | **La fluidité du rejeu en vue dense.** 19 images pour 5 s à 8 000 traits en rendu logiciel, dont 786 ms des 798 d'écart imputés au **rendu de la scène**. Si c'est aussi lent chez toi, la sortie n'est pas dans le module : ce serait de rendre les **tuiles** utilisables au rejeu (cuisson par palier) — un chantier de champ lointain | T8 |
| **2** | **Les icônes.** Le livrable design en propose **44** (Phosphor ajusté ou dessinées, jamais copiées d'Apple ni de Savage). Elles ne sont **pas** posées : tu es en train d'écrire ta liste de reprises, et poser les 44 pour en remplacer la moitié serait du double travail. **Passe dédiée dès que ta liste arrive** | T9 |
| **3** | **Le rejeu montre l'état FINAL, pas le passé.** Un trait déplacé apparaît déjà à sa place finale, un recoloré de sa couleur finale, un supprimé **jamais**. C'est une *reconstruction de la construction*, et le panneau le dit. Acceptable, ou faut-il renoncer au rejeu ? (Le seul autre chemin — enregistrer « à partir de maintenant » — coûte le chemin pointeur→pixel) | T8, gate n°14 |
| **4** | **La vidéo sort à la taille de la FENÊTRE**, pas en 1080p comme Procreate. Imposer 1080p demanderait de redimensionner le rendu pendant que l'écran affiche, donc un aperçu déformé. J'ai choisi le WYSIWYG | T8, gate n°15 |
| **5** | **Les trois déplacements de structure NON faits** : **A** ramener la zone gauche de 10 boutons à 5 (Texte et Découper dans la barre de sélection, Signet dans le hub, Pipette dans la sidebar) · **D** Sélection et Transform en barre flottante basse · **E** Ajustements en menu à groupes. Le livrable les recommande et chiffre chacun ; ils touchent **ce que tu peux faire**, pas ce que tu vois | T9 |
| 6 | **La réduction des voiles est APPLIQUÉE** : neuf échelons pour trois rôles réels (0,08 / 0,12 / 0,22), les neuf noms restant vivants en alias. Le seul mouvement visible est `0,18 → 0,12` sur 76 cellules, aux bordures de pastilles du sélecteur | T9 |
| 7 | **Le troisième bleu du projet est unifié** (`0x2662d9` → `#0a84ff` côté GPU, 16 sites). Le **vert de rotation et le jaune d'accrochage restent GELÉS**, ta décision de la 3E. Le trio neutre est resté au bit — ces tracés sont vides au repos | T9 |
| 8 | **Les hypothèses non mesurables, appliquées et listées** : toute la **colonne claire** (Procreate n'a pas de mode clair, rien à mesurer), les états de survol (Procreate est tactile, il n'en a aucun), les quatre familles d'état (aucune capture de confirmation destructive), les ombres, et `--curseur` blanc en clair — **sur lequel j'ai un doute de contraste visible sur ma capture** | T9 |
| 9 | **Le bandeau de raccourcis en bas d'écran est RETIRÉ** (le livrable le classe « ce qui casse le plus l'illusion d'app native »). Son information n'est pas perdue : elle a désormais une adresse, l'onglet **Aide** du hub, qui ouvre l'aide-mémoire complet. **À confirmer à l'usage** — c'est un retrait d'information | T9 |
| 10 | **Les étiquettes « T » et « O » de la sidebar sont GARDÉES**, là où le livrable les supprime (« la position suffit »). Même raison qu'au-dessus : je ne retire pas une information sans que tu l'aies vue partir | T9 |
| 11 | **Le pouce en pilule ne concerne que les curseurs VERTICAUX.** Les horizontaux gardent leur remplissage (le livrable le réserve aux pistes horizontales, où il dit une quantité) mais il n'est **plus bleu**. Leur pilule exige de refaire la piste en composant `div` : changement de mécanisme, pas d'habillage | T9 |
| 12 | **Le damier de transparence entre dans la vidéo** quand le fond du canvas est masqué, là où l'export PNG l'interdit. Le supprimer aurait demandé de tenir un drapeau de capture plusieurs secondes contre sa propre doctrine (il n'a pas de durée) | T8 |
| 13 | **Les traits à épaisseur verrouillée n'apparaissent pas dans le rejeu** (ils ne vivent pas dans le champ de chunks). Leur nombre est **compté et annoncé avant le clic**, jamais tu | T8 |
| 14 | **Le mode clair par défaut : Sombre, pas Auto** (arbitrage 1 du cadrage, appliqué). Tu préfères qu'il suive ton système d'emblée ? | T3 |
| 15 | **Thème de CANVAS ≠ thème d'INTERFACE**, avec un quatrième état « Papier » si tu les veux liés (arbitrage 2 du cadrage) | T3 |
| 16 | **Le QuickMenu n'est pas miroité en gaucher** : ses six secteurs sont mémorisés par position, les inverser changerait ce que fait un geste que ta main a appris | T4 |
| 17 | **L'i18n reste HORS vague**, avec son chiffre : ~400 chaînes, zéro infrastructure, et aucune seconde langue réelle pour la prouver. Le cadrage annonçait « l'infrastructure seule » ; le plan de vague l'a retirée. Tu veux l'anglais, ou le français suffit à la V1 ? | mur n°6 |

### Les réserves techniques

- **Le coût compositeur du flou.** La T9 double le rayon du flou d'arrière-plan
  (14/16 → 30 px) et lui ajoute une saturation, sur **douze surfaces**. Notre
  ticker n'est pas touché — mesuré à 8 000 traits, **0,1 ms médian par frame de
  tracé, panneau ouvert comme fermé**. Mais ce coût-là est payé par le
  compositeur du navigateur, que ce harnais **ne sait pas mesurer** (headless en
  rendu logiciel ne serait pas représentatif). **C'est le risque n°1 de la
  vague** avec la fluidité du rejeu, et il se juge sur ta machine.
- **Le rejeu tient un SECOND champ de chunks** le temps de l'enregistrement : la
  mémoire GPU des traits double. Plafond posé à **200 000 traits vivants**, avec
  un refus chiffré au-delà. C'est une **estimation d'allocation**, pas une mesure
  de pic — comme le plafond de pixels de l'export, à rejuger sur ta machine.
- **La durée du rejeu est une durée VISÉE.** Si la reconstruction ne tient pas
  son budget de palier, le rejeu s'allonge et le bilan le **chiffre** (mesuré :
  1 528 ms de retard sur une visée absurde d'une seconde pour 8 000 traits) —
  **aucun trait n'est sauté**, jamais.
- **L'ordre du flux translucide dans le film.** Le rejeu ajoute par ordre de
  création ; l'empilement des translucides suit `order`. Sur un document dont
  les traits ont été découpés, les deux peuvent diverger **dans le film** —
  jamais dans l'état rendu ensuite (les empreintes après rejeu sont identiques).
- **L'accessibilité s'arrête au chrome**, et la T6 l'a rendu plus vrai qu'avant
  en retirant 126 étiquettes qui ne disaient rien. Restent des trous nommés : les
  secteurs du QuickMenu n'ont pas de nom accessible, et les poignées de
  transformation comme le curseur de gomme sont dessinés **dans le canvas** —
  hors de portée d'un lecteur d'écran par construction.
- **Un résidu d'annulation à ±255** subsiste dans la famille des tranches 14/27
  (hérité, non introduit par cette vague) — consigné pour mémoire.
- **Le premier tap tactile est avalé** dans le harnais de banc : artefact
  d'instrument identifié, dit ici pour qu'il ne soit pas re-cherché.
- **Aucun test au stylet réel ni au tactile.** Toute la vague est jouée en
  événements synthétiques. Les gestes à 2, 3, 4 et 5 doigts de la T5, en
  particulier, ne se gatent que sur ton matériel.

### L'outillage, pour les vagues suivantes

Bancs **rejouables** depuis le scratchpad de session (`banc-v10t1` → `t9`,
`banc-neutre`, `banc-r-morts`, `diff-cascade-t9`, `banc-v10t9-budget`,
`largeur-t9`, `banc-t9-gaucher`). Références du trio de pose longue :
`?seed=1` → `6bbc7229 / da351494 / 3873` · `?seed=8000` →
`c66f9c69 / a6a8b81f / 49305` · `?legacy=1` → `6bbc7229 / e76056f3 / 61861`.

**Les règles de banc que cette vague a ajoutées à la doctrine :**

1. **Le rendu prime sur le texte.** Une règle CSS ne se prouve pas en lisant la
   feuille : elle se prouve sur `getComputedStyle`, et quand même celui-ci ne
   répond pas (les pseudo-éléments d'un curseur natif), **au pixel** — capture de
   l'élément, décodée par le navigateur, colonne centrale lue. C'est ainsi que la
   piste uniforme est prouvée : **écart 0/255** au-dessus et au-dessous du pouce.
2. **La sonde complice contre la sonde aveugle.** Une sonde qui compare deux
   notations différentes dit toujours « défaut » ; une sonde dont la clé dépend
   de la position des éléments **cesse de comparer** dès qu'on ajoute un nœud, et
   ne le dit pas. Les deux sont arrivées dans cette vague. Corollaire : **toute
   empreinte de comparaison annonce combien de cellules elle a comparées.**
3. **La garde de prémisse DOM** : une sonde affirme que l'état qu'elle croit
   avoir construit existe **côté produit** avant de mesurer quoi que ce soit.
4. **Les `PointerEvent`, jamais `.click()`** (doctrine leçon n°70), et le geste
   part de l'élément **réellement sur le dessus** (`elementFromPoint`) — sinon on
   prouve un chemin que la main n'emprunte pas. C'est ce qui rend la preuve du
   gel d'entrée du rejeu honnête : au repos l'élément visé est le canvas et le
   témoin dessine ; pendant le rejeu c'est le voile, et le même geste ne pose
   rien.
5. **Le témoin dit « défaut » avant de valoir preuve** : le contraste AA a été
   vu **échouer** (3,65:1 sur l'accent nu) avant d'être accepté (4,91:1 sur
   `--accent-appui`) ; l'encodeur vidéo a été vu **refuser** sous sabotage avant
   que son succès compte.
6. **Toute édition multi-lignes d'un gros fichier passe par une garde
   d'unicité** — chaque motif doit exister exactement une fois, sinon rien n'est
   écrit. La T9 a payé cette règle 1 737 lignes.
7. **Compter les vivants, jamais `strokes.length`** ; et une durée mesurée
   après un fondu attend des millisecondes **réelles**.
