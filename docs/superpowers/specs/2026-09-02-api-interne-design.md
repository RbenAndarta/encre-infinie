# Sous-projet 1 — API interne d'Encre Infinie (`src/api/`)

Date : 2026-09-02. Cap d'ensemble : `2026-09-02-ia-api-mcp-cap.md`.

## 1. But

Une façade **typée, versionnée, sans UI ni souris** sur le document vivant.
Chaque commande : entrée JSON validée → exécution hors chemin chaud → sortie
JSON ou erreur typée. Les schémas des commandes sont écrits une fois et
servent tels quels de définitions d'outils pour Claude (sous-projet 2) et
pour le serveur MCP (sous-projet 3).

Critère de succès du gate : depuis la console de l'onglet ou un banc
Playwright, on dessine, cadre, capture, gère les calques et annule, **sans
qu'un trait tracé à la main pendant ce temps perde une frame**.

## 2. Ce qui existe déjà et que la façade réutilise

| Besoin | Brique existante | Où |
|---|---|---|
| Poser un trait sans souris | `addStroke(points, ox, oy, drawZoom, brush, color, locked, alpha, layerId, nd)` | `src/main.ts:16861` |
| Générer ligne / ellipse / arc | `linePoints`, `ellipsePoints`, `arcPoints` | `src/quickshape.ts` |
| Calques | `LayerStack` (`addLayer`, `setOpacity`, `setBlend`, `setVisible`, `reorder`…) | `src/layers.ts` |
| Historique, lot | `History.push`, `HistoryOp` dont `batch` | `src/history.ts` |
| Repères, poses | `Repere`, `Pose`, `ajouterRepere`, `etatReperes` | `src/reperes.ts` |
| Capturer une zone en image | `Exporteur.capturer({cadre:'region'|'vue'|'tout'|'selection', …, telecharger:false})` | `src/exporter.ts:454` |
| Exports vectoriels | `ecrireSvg`, PDF | `src/svg.ts`, `src/pdf.ts` |
| Format natif | `ecrireEncre`, `lireEncre` | `src/encre.ts` |
| Brosses | `BrushKind` (16 brosses), `BrushOptions` | `src/types.ts`, `src/tessellate.ts` |
| Texte | module texte | `src/texte.ts` |

Ce qui manque et que ce sous-projet crée : la façade, la validation des
entrées, la conversion de référentiel, la file drainée entre frames, le
badge, l'exposition `window.encre`, les bancs.

## 3. Architecture

```
src/api/
  schema.ts      — les schémas JSON de chaque commande (source unique, exportés
                   tels quels pour Claude et MCP) + types TS dérivés
  valider.ts     — validation d'une entrée contre son schéma (maison, sans
                   dépendance : les schémas sont simples et fermés)
  repere.ts      — conversion local-repère ⇄ monde (+ nœud `nd`)
  file.ts        — la file de commandes drainée entre deux frames
  commandes/     — une famille par fichier : document, calques, dessin,
                   camera, vision, historique, fichiers
  hote.ts        — l'interface `ApiHote` que main.ts implémente (les
                   fonctions du monolithe dont la façade a besoin)
  index.ts       — `creerApi(hote): EncreApi`, exposé sur window.encre
```

### 3.1 L'hôte (`ApiHote`)

`main.ts` ne s'importe pas. La façade reçoit un objet `ApiHote` construit
dans `main.ts` au démarrage, qui expose **uniquement** ce qu'il faut :
`addStroke`, `strokes`, `stack` (LayerStack), `history`, `camera`,
`exporteur`, les fonctions de repères, le module texte, l'import `.encre`, et
un `gesteEnCours(): boolean`. Même motif que `RepereHote`, `ExportHote`,
`RejeuHote` déjà en place.

### 3.2 La file (`file.ts`)

- `soumettre(cmd) → Promise<résultat>`. Rien ne s'exécute au moment de
  l'appel.
- Drainage dans le rAF, **après** le rendu de la frame, sous budget
  (`BUDGET_MS = 3` par frame, ajustable). Une commande qui dépasse est
  reprise à la frame suivante si elle est découpable (trait long découpé en
  tranches de 256 points), sinon exécutée en une fois et comptée.
- **Si `hote.gesteEnCours()`**, la file ne draine pas : un geste réel a la
  priorité absolue. Elle reprend au relâché.
- `annulerTout()` vide la file (bouton du badge).
- Compteurs exposés pour les bancs : commandes en attente, drainées, temps
  max d'une exécution, frames sautées pour geste.

### 3.3 Référentiel (`repere.ts`)

Toute commande géométrique porte `ref` :
- `{ type: 'monde' }` — coordonnées monde de la session courante, `nd` de
  la racine ;
- `{ type: 'repere', id }` — origine = centre du repère, unité = 1 px à son
  zoom, angle du repère appliqué, `nd` du repère.

La conversion produit `originX/originY/drawZoom/nd` tels que `addStroke` les
attend. Un repère profond (nd ≠ 0) est accepté sans traitement spécial : c'est
tout l'intérêt de dessiner en local.

## 4. Les commandes (v1)

Convention : `nom` → entrée → sortie. Tous les identifiants sont numériques.
Toute commande mutante rend `{ ok: true, opId }` en plus de sa sortie propre,
`opId` = identifiant de l'entrée d'historique créée.

### document
- `document.infos` → `{ nom, version, calques: [...], reperes: [...], bornes: {x0,y0,x1,y1} | null, nbTraits }`
- `document.traits` → `{ ref, boite: {x,y,w,h}, calqueId?, max? }` → liste de résumés `{ id, calqueId, couleur, brosse, boite, nbPoints }` (jamais les points : trop lourd ; `document.trait` les rend pour UN id)
- `document.trait` → `{ id }` → `{ …résumé, points: [[x,y,p],…] en ref demandée }`
- `document.selection` → `{ ids }`

### calques
- `calques.lister` → `[{ id, nom, visible, opacite, fusion, verrou, actif }]`
- `calques.creer` → `{ nom?, index? }` → `{ id }`
- `calques.modifier` → `{ id, nom?, visible?, opacite?, fusion?, actif? }`
- `calques.supprimer` → `{ id }`
- `calques.reordonner` → `{ ordre: ids }`

### dessin
- `dessin.trait` → `{ ref, points: [[x,y,p?],…], brosse: BrushKind, taille, couleur, opacite?, calqueId? }` → `{ id }`
  Passe par `addStroke` avec les `BrushOptions` de la brosse nommée (mêmes
  réglages que l'outil, `tools.ts`). `p` absent ⇒ 1.
- `dessin.primitive` → `{ ref, forme: ligne | polyligne | ellipse | rectangle | arc | bezier, …paramètres, brosse, taille, couleur, calqueId?, pression? }` → `{ id }`
  Convertie en points par les générateurs de QuickShape ; `bezier` et
  `rectangle` sont échantillonnés par la façade (nouveau, petit).
- `dessin.texte` → `{ ref, x, y, texte, police?, taille, couleur, calqueId? }` → `{ ids }`

### camera
- `camera.pose` → `{ x, y, zoom, angle, nd }`
- `camera.allerRepere` → `{ id }`
- `camera.cadrer` → `{ ref, boite, marge? }` (zoom pour contenir la boîte)
- `camera.zoomer` → `{ facteur, versX?, versY? }`

### reperes
- `reperes.lister` → `[{ id, nom, x, y, zoom, angle, nd, dossierId? }]`
- `reperes.creer` → `{ nom? }` (pose courante) → `{ id }`

### vision
- `vision.capturer` → `{ ref, boite, largeurPx (≤ 2048), fond? }` → `{ png: base64, largeur, hauteur, boite }`
  Via `Exporteur.capturer({cadre:'region', telecharger:false, silencieux:true})`.
- `vision.vue` → `{ largeurPx? }` → même sortie, pour la vue courante.

### historique
- `historique.annuler` / `historique.retablir` → `{ ok, restant }`
- `historique.lot.ouvrir` → `{ nom }` → `{ lotId }` ; `historique.lot.fermer` → `{ lotId }`
  Entre les deux, toutes les entrées poussées sont fusionnées dans une seule
  opération `batch`. Un lot laissé ouvert est fermé par `annulerTout()`.

### fichiers
- `fichiers.exporter` → `{ format: png | svg | pdf | encre, cadre, taille?, fond? }` → `{ octets: base64, nom }`
- `fichiers.importer` → `{ encre: base64 }` → `{ nbTraits }` (remplace, comme l'import v1)

### api
- `api.version` → `{ version: 1, commandes: [...] }`
- `api.schemas` → les schémas JSON de toutes les commandes (c'est ce que Claude et MCP consomment)

## 5. Erreurs

Classe `ApiErreur { code, message, detail? }`. Codes v1 : `entree-invalide`,
`inconnu` (id de calque/repère/trait), `verrou` (calque verrouillé, document en
lecture seule), `budget` (capture trop grande, trait trop long), `annule`
(file vidée par l'utilisateur), `interne`. Jamais d'exception brute qui
traverse la façade : elle deviendrait un `is_error` illisible pour Claude.

## 6. Le badge « pilotage »

Petit badge fixe (coin haut-droit, hors des panneaux existants) qui apparaît
dès que la file n'est pas vide ou qu'un client (agent, pont) est déclaré
connecté, et disparaît sinon. Texte : « Pilotage · N commandes » + bouton
« Couper » = `annulerTout()` + déconnexion des clients. Thème clair/sombre
comme le reste. C'est la seule pièce d'UI de ce sous-projet.

## 7. Exposition

`window.encre = { version, appeler(nom, entree), schemas(), etat() }` +
un raccourci par famille (`window.encre.dessin.trait(...)`). `__encre` reste
inchangée.

## 8. Chemin chaud — ce que la garde vérifiera

- Aucun appel de la façade dans les handlers pointeur ni dans `endStroke`.
- Le drainage se fait après le rendu, sous budget, et **saute la frame** si
  un geste est en cours.
- Aucune canonicalisation, aucun clone du document, aucune reconstruction
  de scène : `dessin.trait` fait exactement ce que fait le semis `?seed=`.
- `vision.capturer` passe par l'exporteur (drain + restauration au bit
  déjà prouvés) et n'est jamais appelée pendant un geste.
- Le module `src/api/` n'est importé par `main.ts` qu'à travers `creerApi` ;
  le bundle du dessin ne grossit que de la façade (mesuré au build).

## 9. Bancs (Playwright, harnais existant)

`bancs/banc-api.mjs`, une ligne par cas, contre-preuves obligatoires :
1. `dessin.trait` de 2 000 points pendant un geste CDP réel de 3 s : aucune
   frame > 16,7 ms attribuable à la file (compteur « frames sautées » > 0).
2. Le même trait via l'API et via le semis donne des `StrokeRec`
   bit-identiques (points, origine, order relatif).
3. Primitive `ellipse` en ref repère profond (nd ≠ 0) : rendue au bon
   endroit à la capture (comparaison de pixels sur `vision.capturer`).
4. Lot : 20 traits dans un lot → un seul `annuler` les retire tous ;
   contre-preuve : hors lot, un `annuler` n'en retire qu'un.
5. `calques.*` : créer, modifier, réordonner, supprimer ; l'état lu par
   `calques.lister` = l'état du panneau.
6. Erreurs : entrée invalide, id inconnu, calque verrouillé → `ApiErreur`
   avec le bon code, jamais d'exception brute.
7. Badge : apparaît pendant le drainage, disparaît après, « Couper » vide la
   file (contre-preuve : commandes restantes = 0).
8. Taille du bundle principal avant/après (seuil : +30 ko max gzip).

## 10. Découpage en tranches (une = un commit)

1. **T1 squelette** : `schema.ts`, `valider.ts`, `file.ts`, `hote.ts`, `index.ts`, `api.version`, `window.encre`, badge. Rien ne dessine encore.
2. **T2 dessin** : `repere.ts`, `dessin.trait`, `dessin.primitive` ; banc cas 1-3.
3. **T3 lot + calques + historique** ; banc cas 4-6.
4. **T4 vision + caméra + repères** ; complète le cas 3.
5. **T5 fichiers + texte + document.traits** ; cas 7-8 ; passe de doc.

Gate ressenti de Reda après T5 (ou après T2 si il veut sentir tôt).

## 11. Ce que ce sous-projet ne fait pas

Pas de réseau, pas de serveur, pas d'appel à Claude, pas de MCP. Pas de
refonte de `main.ts` au-delà de l'extraction de `ApiHote`. Pas de gomme
programmatique ni de sélection/transformation par l'API (v2 : l'API de
sélection attend le chantier sélection/cutter parqué).
