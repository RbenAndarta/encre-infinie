# `window.encre` — la façade de pilotage

*Document destiné à qui APPELLE la façade : un modèle, un serveur MCP, une
console. Il ne cite aucun fichier de code. La source de vérité des entrées est
`encre.schemas()` ; ce document en est la lecture commentée.*

---

## 1. Ce que c'est

`window.encre` est une façade **typée et versionnée** sur le document vivant.
Elle permet de dessiner, de regarder, de nommer, de retoucher et d'écrire le
canevas sans jamais toucher au moteur.

```js
encre.version            // "1"
await encre.appeler('api.version')
await encre.appeler('api.schemas')            // toutes les entrées, prêtes à devenir des outils
await encre.appeler('api.aide', { commande: 'dessin.chemins' })
```

Deux façons d'écrire le même appel — la seconde est dérivée de la première, ce
ne sont pas deux portes :

```js
await encre.appeler('dessin.chemins', { chemins: [{ d: 'M 0 0 L 100 100', style: 'trait' }] })
await encre.dessin.chemins({ chemins: [{ d: 'M 0 0 L 100 100', style: 'trait' }] })
```

`window.__encre` est **autre chose** : la sonde de debug du moteur, sans
contrat, sans version, réservée aux bancs. Ne l'appelle pas.

---

## 2. Le cadre « mille »

**1000 unités de cadre = la largeur du cadre, et une unité de cadre = un pixel
de dessin — et un pixel de capture.**

Toute géométrie, toute taille de brosse, toute boîte rendue est dans ces
unités. `taille: 6` veut donc dire « six millièmes de la largeur du cadre »
sans aucune conversion, et une capture demandée à `largeurPx: 1000` rend une
image où une unité de cadre est un pixel.

La hauteur du cadre n'est pas 1000 : elle vaut `hUnites`, déduite de la forme
du cadre, et `session.cadre` la rend.

### Les trois cadres

| cadre | ce qu'il désigne | quand s'en servir |
|---|---|---|
| `{ type: 'vue' }` | ce que l'utilisateur regarde en ce moment | dessiner « ici », capturer « ce qu'on voit » |
| `{ type: 'repere', id }` | la vue mémorisée d'un repère | revenir travailler au même endroit, à la même échelle, sans y naviguer |
| `{ type: 'boite', x, y, w, h, nd? }` | un rectangle en unités monde | un cadre stable qui ne dépend ni de la caméra ni d'un repère |

Un cadre de repère peut être **penché** (la vue mémorisée l'était) : les axes du
cadre sont alors ceux de l'écran à cette pose.

`session.cadre` fixe le cadre par défaut de toutes les commandes suivantes ;
chaque commande peut le remplacer avec son propre champ `cadre`.

### De bout en bout

```js
// 1. Un repère de travail, pour revenir ici plus tard sans naviguer.
const rep = await encre.appeler('reperes.creer', { nom: 'atelier' })
await encre.appeler('session.cadre', { cadre: { type: 'repere', id: rep.sortie.id } })

// 2. Un kit de style, une fois pour ce canevas — il est rangé avec le document.
await encre.appeler('style.definir', { nom: 'trait', brosse: 'plume', taille: 4, couleur: '#1b1b20' })

// 3. Une maison en quatre chemins, nommée d'un coup.
await encre.appeler('dessin.chemins', {
  objet: 'maison/murs',
  chemins: [
    { d: 'M 300 700 L 300 450 L 700 450 L 700 700 Z', style: 'trait' },
    { d: 'M 280 450 L 500 300 L 720 450',             style: 'trait' },
    { d: 'M 450 700 L 450 560 L 560 560 L 560 700',   style: 'trait' },
    { d: 'M 330 500 L 420 500 L 420 570 L 330 570 Z', style: 'trait' },
  ],
})

// 4. On regarde ce qu'on a fait, avec une grille et les noms d'objets.
const vu = await encre.appeler('vision.capturer', {
  annoter: { grille: 100, graduations: true, objets: true },
})
// vu.sortie.image est une data-URL — à coller dans un onglet, ou à donner à un modèle de vision.
```

---

## 3. La forme d'un appel

`appeler(nom, entree)` rend **toujours** une enveloppe, et ne jette **jamais** :

```ts
{ ok: true,  sortie: … }
{ ok: false, erreur: { code, message, detail? } }
```

Les entrées sont **fermées** : une clé que la commande n'attend pas est refusée
et nommée, jamais ignorée. Un champ à `undefined` compte comme absent.

### Les six codes d'erreur

| code | ce qu'il veut dire | exemple de message |
|---|---|---|
| `entree-invalide` | l'entrée est mal formée ou hors domaine — **corrige l'appel** | `taille : hors bornes [0.1, 4000] (reçu 9000)` |
| `inconnu` | ce que tu as DÉSIGNÉ par son nom n'existe pas — **va relire la liste** | `style : preset « ocre » inconnu — définis-le avec style.definir. Connus : trait` |
| `verrou` | l'état du moteur s'y oppose en ce moment — **réessaie autrement** | `Calque 3 verrouillé — déverrouille-le pour y poser de l'encre` |
| `budget` | la demande dépasse ce que le document sait faire maintenant — **réduis, ou réessaie** | `cadre trop petit pour ce document : zoom demandé 10^303 > butée 10^15 — élargis le cadre` |
| `annule` | le travail a été interrompu — **le `detail` dit ce qui a déjà été posé** | `file coupée par « Couper » du badge de pilotage` |
| `interne` | la façade n'a pas su faire, et ce n'est pas ta faute | `la capture n'a rien produit, et sans refus` |

`erreur.detail` porte les chiffres : les `ids` déjà posés d'un lot interrompu,
le `reste` de traits non cuits d'une capture refusée, la `cause` d'un import.

---

## 4. Les commandes

### `api.*` — se décrire

| commande | entrée | sortie |
|---|---|---|
| `api.version` | — | `{ version, build }` |
| `api.schemas` | — | la table complète : `{ entree, description, mutante, durable }` par commande — `mutante` : la commande rend un `opId` et entre dans un lot ; `durable` : elle écrit sur le disque **hors historique** (`style.definir`, `style.oublier`, `style.promptDefinir`, `objets.nommer`…), donc `⌘Z` ne la rend pas |
| `api.aide` | `{ commande }` | la description d'une commande |

### `session.*` — le contexte

| commande | entrée | sortie |
|---|---|---|
| `session.cadre` | `{ cadre }` | `{ cadre, mapping }` — le mapping donne la boîte monde, l'unité, le nœud |
| `session.rythme` | `{ rythme: 'instant' \| 'vivant', vitesse? }` | `{ rythme, vitesse }` |
| `session.etat` | — | file, badge, lot ouvert, cadre courant, rythme, clients |

### `dessin.*` — poser de l'encre

```js
await encre.appeler('dessin.chemins', {
  cadre: { type: 'vue' },          // optionnel : le cadre de session par défaut
  calqueId: 2,                     // optionnel : le calque actif par défaut
  objet: 'maison/toit',            // optionnel : nomme d'un coup tout ce qui est posé
  chemins: [{
    d: 'M 100 100 C 200 50 300 150 400 100',
    style: 'trait',                // ou bien : brosse + taille + couleur (+ opacite)
    pression: 'fin>plein>fin',     // un nombre, un raccourci nommé, ou [[t, p], …]
  }],
})
// → { ids, boite, opId, rythme, raison }
```

- **`d` accepte `M L H V C S Q T A Z`**, en majuscules (absolu) et minuscules
  (relatif). Un `M` en milieu de chaîne **coupe** : un `d` rend autant de traits
  que de sous-chemins, et tous se retrouvent dans `ids`.
- `dessin.primitive` pose une **forme parfaite** : `ligne`, `polyligne`,
  `polygone`, `rectangle` (coins arrondis, rotation), `carre`, `ellipse`,
  `cercle`, `arc`, `etoile`, `bezier`. Angles en degrés. Un champ que la forme
  demandée n'utilise pas est **refusé** et nommé.
- `dessin.trait` pose **un** trait à partir de points bruts `[[x, y, p?], …]` —
  le niveau bas, pour le rejeu de gestes.
- `dessin.texte` pose un texte en **contours de glyphes**, en un seul pas
  d'annulation. `x` est le centre horizontal de la colonne, **`y` est la ligne
  de départ** (la hauteur d'un bloc ne se connaît qu'après sa mise en page).

### `vision.*` — regarder

```js
await encre.appeler('vision.capturer', {
  cadre: { type: 'repere', id: 3 },
  largeurPx: 1000,                 // la hauteur se DÉDUIT de la forme du cadre
  fond: true,
  format: 'png',                   // ou 'jpeg'
  annoter: { grille: 100, graduations: true, objets: true },
})
// → { image (data-URL), largeur, hauteur, cadre }
```

`vision.vue` est la même chose sur la vue courante, sans champ `cadre`. Les
annotations sont dessinées **sur l'image**, jamais dans le document.

### `camera.*` et `reperes.*` — se déplacer

`camera.pose`, `camera.allerRepere`, `camera.cadrer`, `camera.zoomer`,
`reperes.lister`, `reperes.creer`. Les angles sont en **degrés** ; `x`, `y` et
`zoom` sont dans les unités du nœud rendu par la pose.

### `historique.*` et `brouillon.*` — un seul pas d'annulation

```js
await encre.appeler('brouillon.ouvrir', { nom: 'maison' })   // calque « Brouillon IA » + lot
// … dessine, capture, corrige …
await encre.appeler('brouillon.valider')                     // fusionne, ferme le lot
// UN SEUL ⌘Z retire tout.
```

`historique.lot.ouvrir` / `.fermer` font la même promesse **sans** calque
dédié. Les lots ne s'imbriquent pas : ouvrir un lot alors qu'un lot est déjà
ouvert **refuse**, il ne referme rien à ta place.

### `objets.*` — nommer et retoucher sans redessiner

`objets.lister`, `objets.nommer`, `objets.modifier` (couleur, déplacement,
échelle, rotation), `objets.supprimer`. Le `/` d'un nom fait une hiérarchie
**plate** : `maison/toit` est une convention de lecture, pas un arbre.

Un trait n'appartient qu'à **un** objet : le nommer ailleurs le retire du
précédent, et la sortie liste les objets amputés dans `retiresDe`.

### `calques.*`

`calques.lister`, `.creer`, `.modifier` (visibilité, opacité, fusion, actif),
`.supprimer`, `.reordonner`.

### `style.*` — le kit du canevas

`style.kit`, `style.definir`, `style.oublier`, `style.prompt`,
`style.promptDefinir`. Presets et prompt système sont rangés **avec le
document** et survivent au rechargement.

### `document.*` — relire

`document.infos` (le contexte en un appel), `document.traits` (résumés),
`document.trait` (**un trait re-exprimé en chemin SVG** — le modèle relit dans
le langage où il écrit), `document.selection`.

### `perf.mesurer` — l'instrument

```js
await encre.appeler('perf.mesurer', { dureeMs: 1000 })
// → { frames, fps, frameMaxMs, framesSautees, commandesDrainees, dureeMs }
```

`commandesDrainees` compte les commandes **sorties de la file** pendant la
fenêtre — rendues ou refusées, les deux. Ce que « Couper » retire n'en fait pas
partie.

Elle **observe pendant que le reste travaille** : elle ne passe pas par la file
(voir § 5). Elle **n'allume pas le badge** — une mesure n'est pas un état : elle
ne change rien, elle n'empêche rien, il n'y a rien à couper. Quinze secondes de
mesure sont donc silencieuses. `dureeMs` va de 100 à **15 000** : au-delà, la fenêtre du chrono
(2 048 frames, soit ~17 s à 120 Hz) déborderait et le `fps` rendu serait faussé
vers le bas sans rien dire.

### `fichiers.*` — écrire et relire le document

```js
const exp = await encre.appeler('fichiers.exporter', { format: 'encre' })
// → { format, nom, octets, traits, base64, tranches, raison }
await encre.appeler('fichiers.importer', { encre: exp.sortie.base64 })
// → { traits, calques, avertissements, copie }
```

`fichiers.exporter` **ne télécharge rien** : le fichier est écrit en mémoire et
ses octets reviennent en base64. `nom` est donc **le nom qu'aurait le fichier**
si tu l'enregistrais — il n'y a pas de fichier sur le disque. L'encodage est **découpé par tranches de
32 ko**, une poignée par frame : d'un seul bloc, 4 Mo coûteraient 78 ms, soit
cinq frames perdues sous la pointe. Au-delà de 4 Mo, `base64` vaut `null` et
`raison` donne les deux chiffres. `tranches` dit en combien de morceaux
l'encodage s'est fait.

Parce que l'encodage s'étale, un **autre export lancé pendant** — un clic sur
« Exporter » dans le panneau, par exemple — fait refuser la commande par un
`verrou` qui le nomme. Rappelle-la : les octets rendus sont toujours ceux d'un
seul fichier.

`fichiers.importer` **REMPLACE** le document courant, historique compris. Une
copie de sécurité du document remplacé est téléchargée d'abord ; si cette copie
échoue, l'import est annulé et rien n'est touché. Le décodage est **découpé
par tranches** comme l'encodage, une poignée par frame : un fichier de 80 Mo
ne bloque pas la pointe.

**Le fichier EST le document, métas comprises.** Un `.encre` porte le registre
d'objets, le kit de style et le prompt du canevas : exporter puis réimporter
rend des noms qui désignent encore leur encre. Et un `.encre` qui **ne porte
pas** ces clés — un fichier d'avant cette version, ou d'une autre application —
les **efface** à l'import : c'est la clé absente qui décide, jamais l'état
d'avant. Sans cela, un registre hérité désignerait l'encre d'un autre dessin.

---

## 5. La file et le budget

**Rien ne s'exécute à l'appel — la validation comprise.** Chaque commande est
mise en file et la promesse revient plus tard.

1. Le drainage a lieu **après le rendu**, sous un budget de **3 ms par frame**.
   Une commande découpable (`dessin.chemins`, `document.traits`,
   `vision.capturer`) reprend à la frame suivante.
2. **Un geste réel en cours ⇒ rien ne draine.** Pas « moins » : rien. C'est la
   seule forme qui tienne la promesse « un trait tracé à la main pendant ce
   temps ne perd pas une frame ». `session.etat().file.framesSautees` le compte.
3. Une commande **asynchrone** (export, import) tient la tête de file jusqu'à ce
   qu'elle soit tenue : rien ne la double, l'ordre est préservé.
4. `perf.mesurer` **ne passe pas par la file** — un FIFO l'aurait fait attendre
   derrière le travail qu'elle mesure, puis mesurer le silence qui suit.

**Le badge « Pilotage »**, en haut à droite, dit qu'une session tourne (file en
attente, lot ouvert). Son bouton **« Couper »** vide la file, rejette le
brouillon et ferme le lot : c'est la sortie, et elle est toujours là.

Une commande coupée en pleine reprise **ne revient pas en arrière** : ce qu'elle
a posé reste au document, `⌘Z` le défait comme n'importe quel trait, et
`erreur.detail.ids` le nomme.

Et **« Couper » ne rattrape pas une commande déjà partie**. `fichiers.exporter`
et `fichiers.importer` rendent la main au moteur (compression, IndexedDB) : une
fois lancées, elles vont au bout. Le refus est alors un `verrou` qui le dit,
pas un `annule` — annoncer « annulé » pendant qu'un import remplace le document
dans la seconde qui suit serait pire que les deux.

---

## 6. Le rythme vivant

```js
await encre.appeler('session.rythme', { rythme: 'vivant', vitesse: 900 })
await encre.appeler('dessin.chemins', { chemins: [{ d: 'M 120 850 C 400 780 620 900 900 830', style: 'trait' }] })
```

Le trait **se dessine sous les yeux**, à `vitesse` unités de cadre par seconde
(1500 par défaut, bornes 50 à 20000). Il emprunte le ruban provisoire de la
main : ce n'est pas un trait « comme » un trait de la main, c'en est un.

**Deux conditions, et chacune est une impossibilité :**

- le cadre doit être **dans le nœud de la caméra** — la fin de trait convertit
  l'écran vers le nœud du regard, et poser un ruban d'un autre nœud écrirait
  l'encre très loin de sa place ;
- le cadre doit être **à l'écran** — le rythme vivant existe pour être regardé.

Sinon la commande **retombe sur `instant` et le dit** : la sortie porte
`rythme: 'instant'` et une `raison` en clair. Elle ne refuse pas, elle pose.

**La main gagne toujours.** Tout **posé** de l'utilisateur sur le canevas arrête
le trait vif : une pointe, un lasso, une gomme, un pan ou une rotation au
pointeur. La commande rend alors `annule` en nommant la cause, et le geste de
l'utilisateur est intact. La **molette**, elle, est neutralisée pendant un trait
vif comme pendant un trait de la main : elle ne l'arrête pas parce qu'elle ne
fait rien.

**Un simple survol, lui, est ignoré.** Promener la souris ou un stylet au-dessus
du canevas pendant qu'un trait vif se dessine ne l'arrête pas et n'y écrit rien :
le trait est son propre propriétaire, et les mouvements de pointeur qui ne lui
appartiennent pas sont refusés. Il en va de même d'un relâché ou d'une
annulation système venant d'un autre pointeur.

**La caméra doit rester immobile — et la fenêtre aussi.** Le ruban est en pixels
d'écran et la fin de trait le convertit avec la caméra de la fin : un pan, un
zoom, une rotation ou un **redimensionnement de la fenêtre** au milieu mettrait
une marche dans l'encre. Le trait vif refuse donc dès que l'un des six change. Et il ne **démarre pas** sur une caméra qui glisse encore : la commande
retombe alors sur `instant` et le dit.

**Ce qu'une interruption laisse.** Une perte de focus ou un `pointercancel`
système **finalisent** le demi-trait au lieu de le jeter : l'encre déjà
dessinée reste au document. Elle est alors listée dans `erreur.detail.ids`, et
`⌘Z` la retire comme n'importe quel trait. Une pointe posée, un pan ou
« Couper », eux, **abandonnent** le demi-trait : il n'en reste rien.

**Le calque visé devient ACTIF le temps du trait**, puis le calque de départ est
rendu — sélection multiple comprise. Si tu vises un autre calque que celui de
l'utilisateur, il verra donc le panneau des calques changer sous ses yeux
pendant le trait, puis revenir. C'est le chemin du bouton, et il n'y en a pas
d'autre : la fin de trait pose l'encre dans le calque actif.

Un trait vif hérite des réglages de matière de la main — Thickness Lock, Alpha
Lock du calque, symétrie — puisqu'il passe par le même chemin. Trois exceptions
délibérées : **QuickShape**, le **Ruler Snap** et le **Drawing Assist** ne
s'appliquent pas. Ce sont des aides qui devinent une intention ou contraignent
le trait sur un guide, et un chemin SVG dit déjà la sienne.

**La molette est morte pendant un trait vif**, comme pendant un trait de la
main. À vitesse lente sur un long chemin, cela peut durer : la sortie est
« Couper », sur le badge Pilotage.

---

## 7. Le brouillon

```js
await encre.appeler('brouillon.ouvrir', { nom: 'maison' })
await encre.appeler('dessin.chemins', { … })
const vu = await encre.appeler('vision.capturer', { annoter: { objets: true } })
await encre.appeler('objets.modifier', { nom: 'maison/murs', echelle: { k: 1.2 } })
await encre.appeler('brouillon.valider')   // ou 'brouillon.rejeter'
```

Un calque « Brouillon IA » naît au-dessus de la cible et devient actif ; un lot
s'ouvre. `valider` fusionne vers la cible et ferme le lot — **un seul pas
d'annulation pour tout le dessin**. `rejeter` annule le lot : il ne reste ni
trait ni calque.

Deux réserves :

- un « Rétablir » juste après un `rejeter` remet tout, calque compris, mais
  sans son lot : le brouillon n'est alors plus ouvert et son calque se referme
  à la main ;
- un rechargement de la page pendant qu'un brouillon est ouvert laisse son
  calque dans le document — le lot ne vit qu'en mémoire.

**Un lot ouvert avale aussi les traits de la main.** Si l'utilisateur dessine
pendant qu'un lot est ouvert, ses traits entrent dans le même pas d'annulation.

---

## 8. Les plafonds

| ce qui est borné | plafond |
|---|---|
| chemins par appel de `dessin.chemins` | 64 |
| sous-chemins d'un même `d` | 64 |
| caractères d'un `d` | 20 000 |
| points d'échantillonnage d'un chemin | 4 096 |
| points de `dessin.trait` | 4 096 |
| caractères de `dessin.texte` | 400 |
| largeur d'une capture | 2 048 px |
| lignes de grille d'une annotation | 256 |
| étiquettes d'objets sur une annotation | 256 |
| membres d'un objet | 2 048 |
| membres d'un objet pour une **échelle ou une rotation** | 256 |
| traits d'un calque supprimable en un pas | 2 048 |
| calques | 64 |
| presets d'un kit | 64 — le plafond refuse une entrée **neuve**, jamais la mise à jour d'un preset existant |
| octets d'un `.encre` importé | 80 Mo (base64) |
| octets d'un `.encre` rendus en ligne à l'export | 4 Mo |

Ces bornes ne sont pas de la prudence : la validation d'une entrée n'est pas
découpable, donc c'est la taille bornée des schémas qui la garde sous les 3 ms.

---

## 9. Ce que l'API ne fait pas encore, et pourquoi

- **`objets.modifier` n'accepte ni `opacite` ni `calqueId`.** Aucun des deux
  n'a de pas d'annulation dans le moteur d'aujourd'hui : les livrer mettrait le
  document et sa pile en désaccord. Ils sont refusés en étant nommés. Pour les
  changer, redessine.
- **`dessin.texte` est refusé dans un cadre profond**, avec un code `budget` :
  le module de texte vit en repère de racine. Le message le dit.
- **`fichiers.exporter` ne connaît ni SVG ni PDF.** Leurs planificateurs
  prennent un cadre **nommé** (vue, sélection, document) et non un rectangle
  monde : leur apprendre le cadre de la façade est une tranche à part. Pour une
  **image**, passe par `vision.capturer` — la façade n'a qu'un producteur
  d'images.
- **Pas de gomme programmatique ni de sélection libre.** Hors périmètre de ce
  sous-projet.

## 10. Les surprises connues

- **Une capture coûte quatre à cinq frames** et refuse en `budget` tant que la
  cuisson d'une zone jamais visitée n'a pas convergé. Le bon geste est de
  **rappeler** une frame plus tard : le ticker ordinaire cuit pendant ce temps.
- **La brosse n'est pas restituable.** `document.traits` et `document.trait`
  rendent la couleur, l'opacité et la taille, mais pas le nom de la brosse — le
  document ne le garde pas. Redonne-la au rejeu.
- **`objets.supprimer` oublie le nom**, et `⌘Z` ne le rend pas : l'encre revient,
  le nom non. Renomme-le si tu en as besoin.
- **Le kit n'a pas de `palette`.** Aucune commande n'en écrit une, donc
  `style.kit` ne la rend pas et le fichier ne la porte pas ; une clé `palette`
  lue dans un vieux `.encre` est tolérée et ignorée. Seuls les presets et le
  prompt vivent dans le kit.
- **`encre.pont` n'existe QUE dans un onglet piloté.** Quand l'adresse porte
  `?pont=1` et qu'un jeton est disponible, le module de pilotage se charge et
  pose une poignée : `encre.pont.connecte()` dit si la socket est ouverte,
  `encre.pont.fermer()` la ferme comme le bouton « Couper » — en 4005, donc
  DÉFINITIVEMENT : l'onglet ne se rebranche qu'après un rechargement de page.
  Dans un onglet ordinaire, `encre.pont` est `undefined`, et le lire est la
  façon de savoir si ce document est piloté.
- **`session.etat` rend `clients`, et il vaut `0` dans un onglet ordinaire** :
  seul un client externe le fait monter — aujourd'hui le pont MCP, quand
  l'adresse porte `?pont=1`. Le badge affiche alors « agent connecté », et son
  bouton « Couper » déconnecte l'agent AVANT de vider la file.
- **Un message qui passe par le pont MCP est plafonné à 16 Mio**, dans les
  deux sens. Le cas réel est **`fichiers.importer`** d'un gros `.encre` : la
  façade en accepte jusqu'à 80 Mo en base64, le pont non, et il refuse en
  donnant les deux chiffres. Dans l'autre sens le plafond ne mord pas : un
  export en ligne s'arrête déjà à 4 Mo et une capture à 2 048 px de large.
- **Un `arc` d'ouverture nulle (`a0 === a1`) est refusé**, en `entree-invalide`
  et en nommant la sortie : il ne poserait qu'un point. Cercles, ellipses et
  arcs sont échantillonnés **selon leur rayon** (un point par demi-axe garanti,
  compte borné) — deux cercles de même rayon ont exactement les mêmes points.
- **L'autosave a un plafond d'attente.** Un modèle qui écrit une méta plus
  souvent que toutes les 800 ms ne repousse plus l'écriture du disque
  indéfiniment : elle a lieu au plus tard ~6 s après la première marque.
- **`camera.allerRepere` sans `instantane` GLISSE** sur plusieurs frames. La
  pose rendue est alors la pose **visée**, et `enCoursDAtteinte` vaut vrai.
  Rappelle `camera.pose` pour lire la pose réellement atteinte.
- **`dessin.chemins` mesure `taille` en unités de cadre**, comme tout le reste.
  Un cadre deux fois plus petit fait des traits deux fois plus fins à l'écran —
  c'est la convention, pas un bug.
- **Un onglet MASQUÉ ne répond pas, et le dit.** Quand l'onglet passe en
  arrière-plan (ou que sa fenêtre est entièrement recouverte), le navigateur
  gèle sa boucle de rendu : la file n'est plus drainée, et AUCUNE commande ne
  peut s'exécuter, pas même une lecture. Par le pont MCP, l'onglet annonce sa
  visibilité au serveur (message `visibilite` à l'appairage et à chaque
  `visibilitychange`) et tout appel est refusé tout de suite en `verrou`
  « onglet masqué », au lieu d'attendre les 60 s du budget ; `encre_pont_etat`
  dit « connecté mais MASQUÉ ». Le geste : remettre l'onglet au premier plan.
- **L'`opId` d'un lot est le MÊME pour toutes ses commandes** — c'est voulu.
  `brouillon.ouvrir`, chaque `dessin.*` posé dedans et `brouillon.valider`
  rendent le même `opId`, parce qu'un lot EST un seul pas d'annulation ;
  `historique.annuler` le défait d'un coup. L'`opId` est un compteur propre à
  la page : il repart de zéro quand l'onglet est rechargé (pas au
  réappairage), et deux onglets n'ont pas la même suite.
- **Un `d` qui ne produit aucun sous-chemin** (`M 100 100` seul) pose zéro
  trait, rend `ids: []`, et ne crée aucun objet même si `objet` était donné.
