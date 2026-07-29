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
