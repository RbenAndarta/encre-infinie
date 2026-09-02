# Sous-projet 1 — API interne d'Encre Infinie (`src/api/`) — v2

Date : 2026-09-02 (v1 le matin, v2 le soir après « je veux quelque chose
d'incroyable, pas seulement une API »). Cap d'ensemble :
`2026-09-02-ia-api-mcp-cap.md`.

## 0. Ce qui change en v2, et pourquoi

Une API « une commande = un trait en JSON » marche, mais elle est médiocre
pour un modèle de langage : elle coûte cher en tokens, elle force le modèle à
raisonner en flottants dans un repère qu'il ne voit pas, et elle ne lui donne
aucun moyen de **retoucher** ce qu'il a dessiné. La v2 est conçue pour la
façon dont un modèle dessine bien :

| Principe | Ce que ça donne |
|---|---|
| **Le modèle parle SVG** | Un trait = un chemin `d` (`M L C Q A Z`), pas une liste de points. Claude est extrêmement fluide en SVG ; 5 à 10× moins de tokens ; courbes natives. |
| **Ce qu'il voit = ce qu'il dessine** | Le cadre de travail est une image de 1000 unités de large ; les captures sont rendues dans ce même cadre. Pixel de l'image = unité de dessin. Zéro conversion mentale. |
| **Captures annotées** | Grille et graduations optionnelles sur la capture (jamais sur le document) : la précision spatiale d'un modèle de vision grimpe nettement avec des repères visibles. |
| **Objets nommés** | Un groupe de traits porte un nom (`maison/toit`). Le modèle retouche (« agrandis le toit ») sans redessiner. |
| **Kit de style par canevas** | Des presets nommés (`trait-fin` = plume 2 px noir 100 %) rangés avec le document. Un chemin dit `style: "trait-fin"` au lieu de quatre paramètres. Cohérence et économie. |
| **Encre vivante** | Les traits apparaissent au fil de la génération (flux d'arguments d'outil) et peuvent être posés à un rythme humain : on **regarde** l'IA dessiner. |
| **Brouillon → critique → validation** | Le dessin IA naît sur un calque brouillon, le modèle se relit sur capture, corrige, puis l'utilisateur garde ou refait. Un seul lot d'annulation. |
| **Instrument de mesure** | `perf.mesurer` rend fps, frame max, frames sautées pendant une action : Claude Code peut affirmer « ça tient » avec des chiffres. |

Tout le reste de la v1 (file drainée entre frames, hôte, référentiel, badge,
erreurs typées, bancs) est conservé.

## 1. But

Une façade **typée, versionnée, sans UI ni souris** sur le document vivant.
Chaque commande : entrée JSON validée → exécution hors chemin chaud → sortie
JSON ou erreur typée. Les schémas sont écrits une fois et servent tels quels
de définitions d'outils pour Claude (sous-projet 2) et pour le MCP (3).

Critère de succès du gate : depuis la console ou un banc, on dessine un
petit dessin complet en chemins SVG dans un cadre, on le capture annoté, on
le nomme, on le retouche, on l'annule d'un coup, **sans qu'un trait tracé à
la main pendant ce temps perde une frame**.

## 2. Briques existantes réutilisées

| Besoin | Brique | Où |
|---|---|---|
| Poser un trait sans souris | `addStroke(points, ox, oy, drawZoom, brush, color, locked, alpha, layerId, nd)` | `src/main.ts:16861` |
| Ligne / ellipse / arc | `linePoints`, `ellipsePoints`, `arcPoints` | `src/quickshape.ts` |
| Calques | `LayerStack` | `src/layers.ts` |
| Historique, lot | `History`, `HistoryOp` dont `batch`, `group`, `recolor`, `move`, `transform` | `src/history.ts` |
| Groupes de traits | `StrokeRec.groupId` (vague 6 T14) | `src/types.ts:271` |
| Repères | `Repere`, `Pose`, `ajouterRepere` | `src/reperes.ts` |
| Capture d'une zone | `Exporteur.capturer({cadre:'region', telecharger:false, silencieux:true})` | `src/exporter.ts:454` |
| Exports | SVG, PDF, `.encre` | `src/svg.ts`, `src/pdf.ts`, `src/encre.ts` |
| Brosses | `BrushKind` ×16, `BrushOptions`, `BRUSHES` | `src/types.ts`, `src/tessellate.ts`, `src/tools.ts:180` |
| Texte | module texte, polices embarquées | `src/texte.ts` |
| Ruban provisoire à faible latence | chemin du trait en cours | `src/main.ts` |

Nouveau : la façade, la validation, le **parseur de chemins SVG et son
échantillonneur**, le cadre « mille », la file, le badge, les objets, le kit
de style, l'annotation des captures, `perf.mesurer`, `window.encre`, bancs.

## 3. Architecture

```
src/api/
  schema.ts       — schémas JSON de chaque commande (source unique) + types TS
  valider.ts      — validation maison (schémas fermés, pas de dépendance)
  cadre.ts        — le cadre « mille » : repère/boîte monde ⇄ unités 0..1000, nd
  chemin.ts       — parseur SVG path (M L H V C S Q T A Z) + échantillonnage
                    adaptatif en points (x, y, p) + profil de pression
  file.ts         — file de commandes drainée entre deux frames, rythme
  objets.ts       — objets nommés (groupId + nom + tags), rangés avec le doc
  style.ts        — kit de style par canevas (presets nommés), rangé avec le doc
  annoter.ts      — grille/graduations dessinées sur un PNG de capture
  perf.ts         — mesure fps / frame max / frames sautées sur une fenêtre
  commandes/      — une famille par fichier
  hote.ts         — interface `ApiHote` implémentée par main.ts
  index.ts        — `creerApi(hote): EncreApi`, exposé sur window.encre
```

### 3.1 L'hôte (`ApiHote`)

Même motif que `RepereHote` / `ExportHote` / `RejeuHote` : `main.ts` construit
un objet qui expose uniquement `addStroke`, `strokes`, `stack`, `history`,
`camera`, `exporteur`, repères, texte, import `.encre`, **le ruban provisoire**
(pour l'encre vivante), `gesteEnCours()`, et la lecture/écriture des méta du
document (objets, kit de style, prompt du canevas).

### 3.2 La file (`file.ts`)

- `soumettre(cmd) → Promise`. Rien ne s'exécute à l'appel.
- Drainage dans le rAF **après** le rendu, sous budget `BUDGET_MS = 3`.
  Commande découpable (chemins longs, lots de chemins) reprise à la frame
  suivante ; sinon exécutée d'un bloc et comptée.
- **Geste réel en cours ⇒ la file ne draine pas.** Reprise au relâché.
- **Rythme** : `instant` (défaut) pose chaque chemin d'un bloc ;
  `vivant` alimente le ruban provisoire point par point sur plusieurs frames
  à une vitesse humaine (≈ 1 500 unités/s, réglable), puis termine le trait
  par le chemin normal. C'est le même pipeline que la main : ruban → trait.
- `annulerTout()` vide la file, ferme un lot ouvert. Compteurs pour les
  bancs : en attente, drainées, exécution max, frames sautées.

### 3.3 Le cadre « mille » (`cadre.ts`)

Toute commande géométrique porte `cadre` :
- `{ type: 'repere', id }` — origine = coin haut-gauche de la vue au
  repère, **1000 unités = la largeur de la vue** à son zoom, hauteur selon
  l'aspect de la fenêtre courante, angle du repère appliqué, `nd` du repère ;
- `{ type: 'boite', x, y, w, h, nd? }` — boîte monde explicite, 1000 unités
  = `w` ;
- `{ type: 'vue' }` — la vue courante.

`vision.capturer` rend TOUJOURS l'image dans le cadre demandé, à
`largeurPx` = 1000 par défaut : **une unité = un pixel de la capture**. La
conversion produit `originX/originY/drawZoom/nd` pour `addStroke`. Un cadre
profond (nd ≠ 0) ne demande rien de spécial.

### 3.4 Chemins (`chemin.ts`)

- Grammaire SVG path complète, absolue et relative. `A` converti en arcs
  de Bézier. Erreur `entree-invalide` avec position sur un `d` mal formé.
- Échantillonnage adaptatif : pas d'échantillon proportionnel à la taille de
  brosse et à la courbure, borné (min 2 pts, max 4 096 pts par chemin ;
  au-delà → `budget`).
- **Profil de pression** : `pression` = nombre (constant), ou tableau de
  paires `[t, p]` avec `t` ∈ 0..1 le long du chemin (interpolé), ou un
  raccourci nommé `"fin>plein>fin"` = `[[0,0.3],[0.5,1],[1,0.3]]`. Les
  brosses sans pression l'ignorent.
- Un `Z` ferme le chemin sur son premier point.

## 4. Les commandes (v2)

Identifiants numériques. Toute commande mutante rend `{ ok, opId }` en plus
de sa sortie. `cadre` omis ⇒ le cadre courant de la session (voir
`session.cadre`).

### session
- `session.cadre` → `{ cadre }` → fixe le cadre par défaut ; rend son
  mapping (boîte monde, unités, nd).
- `session.rythme` → `{ rythme: 'instant' | 'vivant', vitesse? }`.
- `session.etat` → file, badge, lot ouvert, cadre, rythme, clients connectés.

### document
- `document.infos` → nom, version, calques, repères, objets, kit de style,
  prompt du canevas, bornes, nbTraits.
- `document.traits` → `{ cadre?, boite?, calqueId?, objet?, max? }` →
  résumés `{ id, calqueId, objet?, couleur, brosse, boite (unités), nbPoints }`.
- `document.trait` → `{ id }` → résumé + `d` (le trait **re-exprimé en chemin
  SVG** dans le cadre) + profil de pression approché. Symétrie lecture/
  écriture : le modèle relit dans le langage où il écrit.
- `document.selection` → `{ ids }`.

### calques
- `calques.lister` / `calques.creer` / `calques.modifier` / `calques.supprimer`
  / `calques.reordonner` — comme en v1.

### dessin
- `dessin.chemins` → `{ cadre?, calqueId?, objet?, chemins: [ { d, style? |
  (brosse, taille, couleur, opacite?), pression? } ] }` → `{ ids, boite }`.
  **La commande principale.** Plusieurs chemins par appel ; `objet` nomme
  d'un coup tout ce qui est posé. Découpable par la file.
- `dessin.trait` → `{ cadre?, points: [[x,y,p?]…], style?|…, calqueId? }` →
  `{ id }` — le niveau brut (rejeu de gestes, bancs bit-identiques au semis).
- `dessin.primitive` → `{ cadre?, forme: ligne | polyligne | polygone |
  rectangle | carre | ellipse | cercle | arc | etoile, …, style?|…, coins? }` →
  `{ ids }`. **Mêmes générateurs que QuickShape** (leçon n°66) : ce qui est
  ajouté ici (rectangle, carré, polygone régulier, étoile) est branché sur la
  reconnaissance de geste dans le même commit.
- `dessin.texte` → `{ cadre?, x, y, texte, police?, taille, style?|couleur,
  alignement?, calqueId?, objet? }` → `{ ids }`.

### objets
- `objets.lister` → `[{ nom, ids, boite, calqueId, tags }]`.
- `objets.nommer` → `{ ids, nom, tags? }` (groupe + nom ; `nom` avec `/`
  pour une hiérarchie plate `maison/toit`).
- `objets.modifier` → `{ nom, couleur?, opacite?, deplacer?: {dx,dy},
  echelle?: {k, cx?, cy?}, rotation?: deg, calqueId? }` → via `recolor`,
  `move`, `transform` de l'historique.
- `objets.supprimer` → `{ nom }` (gomme logique : `erase`, annulable).

### style
- `style.kit` → le kit du canevas `{ presets: { nom: { brosse, taille,
  couleur, opacite } }, palette: [...] }`.
- `style.definir` → `{ nom, brosse, taille, couleur, opacite? }` ;
  `style.oublier` → `{ nom }`. Persisté avec le document.
- `style.prompt` → lire ; `style.promptDefinir` → `{ texte }` : le prompt
  système du canevas, persisté avec le document.

### camera / reperes
- `camera.pose`, `camera.allerRepere`, `camera.cadrer { cadre, marge? }`,
  `camera.zoomer` ; `reperes.lister`, `reperes.creer`.

### vision
- `vision.capturer` → `{ cadre?, largeurPx? (≤ 2048, défaut 1000),
  fond?, annoter?: { grille?: 100, graduations?: true, objets?: true },
  format?: 'png' | 'jpeg' }` → `{ image: base64, largeur, hauteur, cadre }`.
  `objets: true` dessine le nom et la boîte de chaque objet sur l'image.
- `vision.vue` → la vue courante, mêmes options.

### historique
- `historique.annuler` / `.retablir` ; `historique.lot.ouvrir { nom }` /
  `.fermer` — fusion en une opération `batch`.

### brouillon
- `brouillon.ouvrir { calqueCible, nom? }` → crée un calque « Brouillon IA »
  au-dessus de la cible, fixe le calque courant de la session, ouvre un lot.
- `brouillon.valider` → fusionne dans la cible (`layer-merge`), ferme le lot
  (**un seul undo pour tout**), supprime le brouillon.
- `brouillon.rejeter` → annule le lot, supprime le brouillon.

### fichiers
- `fichiers.exporter { format, cadre, taille?, fond? }` → `{ octets, nom }` ;
  `fichiers.importer { encre }`.

### perf
- `perf.mesurer { dureeMs }` → `{ frames, fps, frameMaxMs, framesSautees,
  commandesDrainees }` sur la fenêtre. Un banc en une commande.

### api
- `api.version`, `api.schemas` (ce que Claude et MCP consomment),
  `api.aide { commande }` (doc courte d'une commande, la même que le
  `description` de l'outil).

## 5. Erreurs

`ApiErreur { code, message, detail? }`. Codes : `entree-invalide` (avec
position pour un chemin), `inconnu`, `verrou`, `budget`, `annule`,
`interne`. Jamais d'exception brute à travers la façade.

## 6. Badge « pilotage »

Apparaît dès que la file n'est pas vide, qu'un lot/brouillon est ouvert ou
qu'un client est connecté. « Pilotage · N » + « Couper » (= `annulerTout()`
+ rejet du brouillon ouvert + déconnexion). Thème clair/sombre. Seule UI de
ce sous-projet.

## 7. Exposition

`window.encre = { version, appeler(nom, entree), schemas(), aide(nom),
etat() }` + raccourcis par famille. `__encre` (sonde) inchangée.

## 8. Chemin chaud — ce que la garde vérifiera

- Aucun appel de la façade dans les handlers pointeur ni dans `endStroke`.
- Drainage après rendu, sous budget, **frame sautée** si geste en cours.
- Le rythme `vivant` alimente le ruban provisoire exactement comme la main
  (mêmes fonctions), jamais un second chemin de rendu.
- Pas de canonicalisation, pas de clone du document, pas de reconstruction
  de scène. `dessin.trait` = le semis `?seed=`.
- Captures via l'exporteur (drain + restauration au bit prouvés), jamais
  pendant un geste ; l'annotation se fait sur le canvas 2D de sortie, pas
  dans la scène.
- `src/api/` importé par `main.ts` seulement via `creerApi` ; bundle
  principal mesuré au build (+30 ko gzip max).

## 9. Bancs (`bancs/banc-api.mjs`, harnais existant, contre-preuves obligatoires)

1. `dessin.chemins` de 40 chemins (≈ 6 000 points) pendant un geste CDP réel
   de 3 s : aucune frame > 16,7 ms attribuable à la file ; frames sautées > 0.
2. Même trait via `dessin.trait` et via le semis ⇒ `StrokeRec` bit-identiques.
3. Un chemin `M 100 100 L 900 100` dans un cadre repère profond (nd ≠ 0) :
   capture annotée, le trait est sur la ligne 100 ± 1 px.
4. Parseur : les 10 commandes SVG, relatif/absolu, `Z`, `A` ; contre-preuve
   `d` malformé ⇒ `entree-invalide` avec position.
5. `document.trait` rend un `d` qui, rejoué par `dessin.chemins`, redonne
   un trait à ≤ 0,5 unité près (aller-retour).
6. Lot / brouillon : 20 chemins puis `brouillon.valider` ⇒ **un** `annuler`
   retire tout ; `rejeter` ne laisse ni trait ni calque ; contre-preuve hors
   lot.
7. Objets : nommer, `modifier` couleur/déplacer/échelle, `supprimer`,
   annuler chacun ; capture `objets: true` montre le nom au bon endroit.
8. Style : preset défini, utilisé, persisté (recharger la page), oublié.
9. Rythme `vivant` : 1 chemin de 2 000 unités posé en ≈ 1,3 s ± 20 %, le
   ruban provisoire est bien passé par là (compteur).
10. Calques, erreurs typées, badge (apparition/disparition, « Couper »),
    `perf.mesurer` cohérent avec le HUD, taille du bundle.

## 10. Tranches (une = un commit, garde bloquante + banc)

Ordre RÉVISÉ le soir du 02/09 après l'analyse
`2026-09-02-ameliorations-fonctionnalites.md` (tas 1) : le dépôt a déjà trois
producteurs des mêmes formes, et le parseur de chemins a besoin d'un
aplatissement de Bézier qui doit être LE générateur commun (leçon n°66). Le
module `src/primitives.ts` (sans unité, px de dessin, jamais la caméra) précède
donc le squelette de l'API.

0. **P1 primitives, extraction pure** : `linePoints`, `ellipsePoints`,
   `arcPoints`, `polyPoints` sortent de `quickshape.ts` vers `primitives.ts`
   sans changer une opération flottante ; banc `banc:primitives` cas 1
   (empreinte bit-identique du semis et d'un tracé témoin).
0. **P2 primitives neuves** : `rectPoints`, `polygonePoints`, `etoilePoints`
   (densité alignée sur `linePoints`) ; cas 2.
0. **P3 Bézier** : `bezierPoints` quadratique/cubique, aplatissement à
   tolérance (`TOL_DESSIN`) ; cas 3.
1. **T1 squelette** : `schema.ts`, `valider.ts`, `file.ts`, `hote.ts`,
   `index.ts`, `session.*`, `api.*`, `window.encre`, badge.
2. **T2 cadre + chemins** : `cadre.ts`, `chemin.ts` (consomme
   `bezierPoints`, `A` → cubiques), `dessin.chemins`, `dessin.trait` ; bancs
   1-5 (sans le 3 profond).
3. **T3 primitives partagées** : P4 `marqueePoly` consomme `primitives.ts`
   (banc marquee : mêmes ids qu'avant), P5 `quickShape` consomme
   `primitives.ts` (banc quickshape : empreinte inchangée), puis
   `dessin.primitive` (ligne | polyligne | polygone | rectangle | carre |
   ellipse | cercle | arc | etoile | bezier).
4. **T4 vision** : `vision.*`, `annoter.ts`, `camera.*`, `reperes.*` ; banc 3.
5. **T5 lot, brouillon, objets** : `historique.*`, `brouillon.*`,
   `objets.*` ; bancs 6-7.
6. **T6 style + texte + document.trait** : `style.*`, `dessin.texte`,
   `document.*` ; bancs 8, 5.
7. **T7 rythme vivant + perf** : `session.rythme`, `perf.mesurer`, fichiers ;
   bancs 9-10 ; passe de doc (`docs/api.md`).

Puis, AVANT le sous-projet 2 : les tranches P6 → P15 du tas 2 (crans 15°,
contrainte carré/cercle, indicateur QuickShape, seuils en préférences,
annonce du refus texte, dossiers de repères, écriture vérifiée, Select Layer
Contents, sélections nommées, gomme par niveau de zoom), telles que
découpées au § F de l'analyse.

## 11. Hors périmètre du sous-projet

Réseau, serveur, appel à Claude, MCP. Gomme au passage programmatique et
sélection/transformation libre par l'API (les objets couvrent le besoin
de retouche ; la sélection attend le chantier cutter parqué).
