# Images — T0 : vérifications et micro-bancs (et ce que T1 en a tiré)

> 01/10/2026, tranches T0 + T1 de `docs/calque-image/spec.md` § 9. Base : `vague10-theme` à 75b4deb, rebasée sur
> 4c4cd2d après la garde (§ 10). Machine : le
> MacBook Air M2 8 Go de Reda, Chrome 154 HEADLESS (aucune fenêtre visible), charge 4 à 12 (d'autres agents
> tournaient : les temps sont indicatifs, la charge est notée). Scripts : `bancs/t0-images.mjs` (plate-forme, hors
> app) et `bancs/banc-images-magasin.mjs` (le magasin de T1, phases G et H = les points 6 et 7 de T0). Builds de
> PRODUCTION servis sur UNE origine (`127.0.0.1:5440`, même IndexedDB) : `/patch/` (T1), `/base/` (le témoin : 75b4deb,
puis 4c4cd2d après le rebasage),
> `/main/` (799d752 + découpe `pixi` imposée, sans laquelle son build ne démarre pas — A20). Images : construites
> octet par octet en Node (`bancs/images-synthetiques.mjs`), HEIC/AVIF par `sips` dans un dossier temporaire ;
> aucune image du web.

## 0. Les deux arrêts de la spec — en tête, comme demandé

**Arrêt T0 (« toute source de téléversement consomme une surface système ») : NON ATTEINT, mais NON PROUVÉ ici.**
En headless, le compteur est AVEUGLE : l'étalonnage (20 000 textures WebGL depuis des CANVAS) garde son contexte,
et le journal de macOS ne dit rien des IOSurfaces — alors même que le headless rend désormais par le VRAI GPU
(`ANGLE Metal Renderer: Apple M2`, la note « headless = logiciel » des bancs d'A30 est périmée). Le canevas 2D du
headless n'est pas adossé à une IOSurface : la limite de 16 384 ne s'y exerce pas. Ce qui tient l'arrêt à distance
est la mesure d'A30 en fenêtre réelle (`docs/atelier/journal-seance-2.md`) : **depuis des OCTETS, 20 000 textures sans
perte** ; depuis des canvas, perte à ~16 500. R2′ reste donc ouvert par la source « octets » (le défaut écrit de la
spec, § 3.6). La source « ImageBitmap d'un Blob décodé, fermé » reste INCONNUE : `ENCRE_HEADED=1 npm run
banc:t0-images` la tranche en Chrome visible (script prêt, phase B).

**Arrêt T1 (« une montée qui échoue ou bloque un autre onglet plus de 3 s ») : ATTEINT dans UN scénario.**
- Onglets du même build (avec `onversionchange`) : import de la 1re image, montée comprise, **17 ms** ; un onglet
  neuf ouvert après, **174 ms**. Rien ne bloque.
- Un onglet d'un build antérieur à 7fb975b (dont **`main` 799d752**) tient la base v1 : l'import REFUSE en **17 ms**
  (« une autre fenêtre de ce canvas tient encore la base… », rien d'écrit, rien d'indexé), le bandeau fatal dit la
  vérité ; MAIS un **onglet neuf** ouvert pendant ce temps attend **10,2 s** (l'ouverture bornée de T2) puis démarre
  en lecture seule. À la fermeture de l'onglet ancien, la montée passe et l'import suivant aboutit.
- C'est la machinerie de ColorDrop T2 (leçon n°187) — T1 n'ajoute qu'un déclencheur (le 1er original), comme D2 en a
  ajouté un (le 1er trait à canal). **Arbitrage de la garde (01/10)** : la borne RESTE à 10 s (à 3 s, un fil principal
  pris au démarrage ferait un faux refus) ; dette nommée : « passer à 3 s après mesure au démarrage sur le document
  de l'atelier en Chrome visible sur l'Air ». En revanche les deux phrases de T2 ont été RETOUCHÉES (§ 10) : la borne
  expirée sans `blocked` ne prétend plus savoir qui tient la base, et une base qui répond après la borne le DIT.

## 1. Décodage en Worker (`createImageBitmap`, Chrome 154)

| Mesure | Résultat |
|---|---|
| JPEG orientation 6 (24 × 16 stockés), `imageOrientation: 'from-image'` | **16 × 24**, texel (0, 0) = (231, 210, 41) = bloc bas-gauche stocké ✓ |
| … sans option, et sous `'none'` | **16 × 24 aussi** : Chrome 154 applique l'EXIF par défaut ET sous `'none'` (déprécié) ; seul `'flipY'` diffère. L'app écrit `'from-image'` EXPLICITE (spec § 6.2) |
| Réduction + orientation (`resizeWidth/Height` 8 × 12) | les dimensions demandées sont celles de l'image **ORIENTÉE** ✓ |
| PNG Display P3 (200, 100, 50), `colorSpaceConversion` | `'default'` → **(215, 93, 31)** (converti sRGB) ; `'none'` → (200, 100, 50) ✓ |
| Téléversement WebGL2 d'un texel (200, 100, 50, α 128) | `premultiplyAlpha: 'premultiply'` → **(100, 50, 25, 128)** ; `'none'` → (200, 100, 50, 128) ; `UNPACK_*` ignorés pour un ImageBitmap ✓ |
| HEIC (sips) | **refusé** (« The source image could not be decoded ») → refus nommé de la spec (Q11) |
| AVIF (sips), WebP | décodés ✓ |
| JPEG 12 Mpx (4 032 × 3 024, 9,5 Mo, bruit q 0,9) | **93-131 ms** (charge 4-8), 253-315 ms (charge 12) ; pic RSS du rendu **+50 à +57 Mo** |
| JPEG 48 Mpx (8 064 × 6 048, 37 Mo) | **389-768 ms** ; pic **+225 à +290 Mo** |
| JPEG 48 Mpx réduit à 4 096 au décodage | **590-1 570 ms** (PLUS lent qu'un décodage plein) ; pic **+290 à +320 Mo** |
| Safari | **non joué** (aucun Safari piloté sans fenêtre) — orientation, P3 et HEIC Safari restent à relever à la main |

**Conséquences.** Le budget « décodage transitoire ≤ 110 Mo (un 12 Mpx) » tient ; un 48 Mpx le dépasse de 3× : T3
doit le dire (ou réduire DEPUIS le bitmap décodé, ce que fait déjà le décodeur de T1 pour la vignette —
`createImageBitmap(bitmap, { resize… })` ne redécode pas l'original). La réduction au décodage ne fait rien gagner
en temps ni en pic sur Chrome : la file de niveaux de T3 réduira depuis UN décodage plein, pas N.

## 2. Pixi 8.19 au source (`node_modules/pixi.js/lib/rendering/renderers/gl/texture/`)

- **Pas de téléversement partiel.** `glUploadBufferImageResource.upload` fait `texSubImage2D` de l'image ENTIÈRE
  (même taille) ou `texImage2D` (sinon). Une bande de 256 lignes = GL brut sur la texture de Pixi
  (`renderer.texture.getGlSource(source)`, `bindSource`, `texSubImage2D(…, 0, y0, w, 256, …)`), avec la discipline
  d'état de `tiles.ts` (`resetState` dans un `finally`, n°175).
- **Mipmaps.** `autoGenerateMipmaps` → `generateMipmap` à CHAQUE `onSourceUpdate` : appeler `source.update()` par
  bande régénérerait 16 fois les mipmaps. Une seule génération, à la dernière bande, en GL brut.
- **`TextureStyle`** : `applyStyleParams(source.style, …)` par source — un style explicite (filtres, mipmap) par niveau.
- **Restauration** : une `BufferImageSource` garde sa `resource` et se re-téléverse seule au `contextChange` ; garder
  une copie CPU d'un niveau 4 096 coûterait 64 Mo → seule la vignette garde sa copie (spec § 3.7), les niveaux se
  redemandent.
- **Coûts (GPU réel M2, relecture d'un pixel)** : bande 4 096 × 256 (4 Mo) **médiane 1,5-2,7 ms, max 3,5-7,8 ms**
  (charge 8-12) ; `generateMipmap` 4 096² **242-382 ms au PREMIER appel** (mise en route du pipeline ANGLE Metal),
  puis **~3 ms**. ⚠️ T3 doit faire ce premier `generateMipmap` À VIDE au démarrage (un préchauffage, comme le grain
  8.9), jamais à la première photo vue.

## 3. Profondeur en chemin direct

Non remesurée ici (question partagée avec le pot de peinture, `remplissage/t0-verifications.md` § 1.4, toujours
OUVERTE) : T3 doit soit déclarer l'exigence du composite par un compteur d'images (spec § 2.3-4), soit mesurer.

## 4. `dataTransfer` au dépôt et `paste`

**Non joué** : un glisser depuis le Finder, Photos ou un onglet, et un ⌘V après une capture d'écran, ne se
fabriquent pas en headless (un `DataTransfer` synthétique ne prouve que ce qu'on y met). Protocole pour Reda (2 min,
Chrome puis Safari) : sur une page de test qui journalise `dataTransfer.types`, `files[i].type/size` et
`items[i].kind/type`, déposer (a) un JPEG du Finder, (b) une photo de Photos, (c) une image d'un onglet ; puis
`⇧⌘4` → ⌘V. La spec § 6.3 suppose `text/uri-list` / `text/html` pour un onglet : à confirmer en T5.

## 5. 799d752 (`main`) et HEAD face à une base v2 (`banc-images-magasin`, phase G)

- **799d752** : `VersionError` → `persistance indisponible` en CONSOLE, écriture coupée — et la base reste
  **identique à l'octet** (version, magasins, enregistrements, originaux). Mais l'écran montre un document **VIDE
  sans un mot** (`main` n'a pas de bandeau) : le cas « que le message ne soit pas document vide » est FAUX sur
  `main` (rouge connu, hors de portée : `main` ne se corrige pas ici, et rien n'est déployé).
- **HEAD** (75b4deb puis 4c4cd2d, sans T1) : ouvre la v2, lit et écrit ses traits, ne touche PAS au magasin (ni
  lecture ni purge) ; sa duplication de Galerie copie déjà le magasin (`copierBase` énumère). Son lecteur `.encre`
  REFUSE un fichier à originaux : au premier jet sous « corrompu » (son `pointsFnv` couvre toute la région) ;
  depuis la garde, le conteneur porteur d'originaux est en **v3** et HEAD dit « version plus récente » (mesuré).

## 6. Inventaire des lecteurs et des copieurs (pour T2)

- **`switch` exhaustifs** (témoin `genreInattendu`) — ils rougiront au genre « image » : `copierObjet` (`main.ts`,
  LE copieur par genre de T2 : duplication, copie vers un calque, fusion vers le bas), `geometrieSource` et
  `metaSeule` (`encre.ts`), `originauxDesignes` (`persist.ts`, T1).
- **Copieurs par énumération de champs** : plus aucun hors `copierObjet` pour les objets EXISTANTS ; 13 appels
  `addStroke(` restent (pose vive, symétrie, texte, semis, relecture disque et `.encre`, façade, découpe) — tous
  créent des TRAITS, aucun ne recopie un objet quelconque.
- **Tests de genre** : 44 `s.forme !== undefined`, 18 `=== undefined`, 7 `=== 'aplat'` (dont 57 dans `main.ts`).
  ⚠️ LE PIÈGE DE T2 : `forme !== undefined` veut dire aujourd'hui « c'est un aplat ». Le compilateur rougira les sites
  qui LISENT un champ d'aplat derrière ce test (`anneaux`, `debutsAnneaux`, `peinture`) ; il ne verra RIEN des sites
  qui SAUTENT les non-traits (`if (s.forme !== undefined) return|continue`, ~25 sites : pioche, gomme, découpe,
  vignettes, ruban, rendu `tiles.ts:1354`, `chunkfield.ts:478/972`) — chacun doit être relu à la main en T2 (une
  image doit-elle être sautée, ou rendue, ou mordue ?).
- **Rejeu** : `rejeu.ts:293` compte les aplats (`forme !== undefined`) — une image y serait comptée aplat.
- **Pot de peinture** : `remplissage/` ne lit pas `forme` ; son lot (T4 du pot) devra ignorer les `ImageRec`.

## 7. Le magasin : décisions de T1 (et la validation de ColorDrop T2)

- **`keyPath: 'img'` (clef en ligne) VALIDÉ.** La clef EST l'empreinte des octets : un `put` du même fichier réécrit
  le même enregistrement (dé-duplication par construction), et `copierBase`/la copie de secours/la restauration savent
  déjà recréer un magasin à clef en ligne (`put(valeur)`). Une clef externe n'apportait rien ; deux magasins
  (fiches / octets) non plus — l'index se charge par curseur, les `Blob` ne sont que des poignées (128 au plus).
- **La purge au chargement** passe dans la transaction des effacés (une seule `tx2` sur `strokes` + `images`) et
  ne purge que CE QU'ELLE SAIT LIRE, aux deux bouts : aucune purge si un enregistrement est d'un genre inconnu ; et
  (bloquant de la garde) un original n'est purgeable que si ce build connaît TOUTES ses **familles de désignateurs**
  (`usages`, écrites à l'import : `'calque'` = un objet image de calque). Famille inconnue (une forme de brosse-image
  d'un build futur, désignée par un TRAIT dont ce build ne lit pas la brosse) ou absente → GARDÉ et nommé en
  console. En T1 aucun genre ne désigne d'original → tout original « calque » est orphelin au rechargement
  (mesuré : 6 → 0) ; T2 ajoute `case 'image'` à `originauxDesignes`. Règle qui va avec : ajouter une famille à
  `USAGES_CONNUS` et ses désignateurs à `originauxDesignes` dans le MÊME diff.
- **Place sur le disque estimée AVANT toute écriture, montée comprise** (amende § 5.3-2 : la spec ne l'exigeait
  qu'au-delà de 10 Mo) : un refus de place ne laisse pas une base passée en v2 pour rien — irréversible pour les
  builds antérieurs. Coût : un `estimate()` (~1 ms) par import, hors chemin chaud.
- **Instrument** : `Storage.overrideQuotaForOrigin` (CDP) se dit actif mais ni `estimate()` ni une écriture réelle
  de 4 Mo ne le voient dans un contexte de banc — le quota plein est simulé DANS la page (`estimate` surchargé, puis
  une transaction avortée).

## 8. Amendements à la spec (proposés, à reporter par l'orchestrateur)

1. § 6.2 : `'from-image'` explicite reste juste, mais la raison change : Chrome 154 applique l'EXIF par défaut ET
   sous `'none'`.
2. § 3.5 : réduire DEPUIS le bitmap décodé ; la réduction au décodage est plus LENTE et plus gourmande sur Chrome.
3. § 3.5 / T3 : préchauffer `generateMipmap` (242-382 ms au 1er appel, ~3 ms ensuite).
4. § 3.6 / T0 : le micro-banc des surfaces exige Chrome VISIBLE (le headless au vrai GPU reste aveugle aux IOSurfaces).
5. § 5.3-2 : `estimate()` avant TOUT original (et avant la montée), pas seulement au-delà de 10 Mo.
6. § 5.5 : `pointsFnv` ne couvre que les POINTS (fin = premier original) ; chaque original a son SHA-256 ; un `off`
   d'original qui mentirait vers les points fait refuser le fichier (« corrompu »), jamais lire des points faux. Et le
   conteneur à originaux est en **v3** (pas v2) : un lecteur v2 dit « version plus récente ».
7. § 5.2 « Filet » (copie de secours avant la montée) : PAS fait par ColorDrop T2 ni par T1 — reste ouvert.
8. § 5.1 : `ImageStockee` gagne `usages: string[]` (familles de désignateurs) ; § 5.4 : la purge ne touche que les
   originaux dont TOUTES les familles sont connues et qui ne sont pas désignés.
9. § 1.5 : le plafond de 200 Mpx se lit à l'en-tête pour PNG, JPEG, GIF, BMP et WebP, et APRÈS décodage pour AVIF,
   HEIC et tout en-tête menteur ; une demande au décodeur a une échéance de 60 s (Worker terminé, refus nommé).

## 9. Dettes nommées pour T2-T9

- **T2** : `case 'image'` dans `originauxDesignes` (et le banc « désigné gardé » par SON genre — T1 ne peut le
  prouver que par un genre inconnu) ; relire à la main les ~25 sites « saute les non-traits » (§ 6) ; `remplacerDocument`
  doit verser `doc.images` au magasin AVANT la compaction et nommer `imagesManquantes` au bilan (aujourd'hui un `.encre`
  à originaux se relit, ses originaux sont ignorés) ; `documentPourEncre` doit joindre les originaux DÉSIGNÉS ; le
  plafond de 128 images ; le repli de bascule (`persist.init(precedente)`) purge EN SESSION les originaux de
  l'historique — à garder par une liste « désignés en session ».
- **T3** : source de téléversement tranchée en Chrome visible ; bandes en GL brut ; préchauffage des mipmaps ;
  exigence du composite ; un panorama de plus de 32 767 px de large échoue au balayage d'alpha (canevas trop large)
  — refus nommé aujourd'hui, à découper en tuiles si un document le réclame.
- **T5** : `dataTransfer`/`paste` relevés à la main (§ 4) ; `crypto.subtle` n'existe que sur une adresse sûre (https,
  localhost) : servi sur l'IP du réseau local, l'import REFUSE (nommé) — un SHA-256 en JS serait le repli.
- **Arrêt T1** (§ 0) : la borne de 10 s d'un onglet neuf derrière une montée bloquée par un onglet ancien — passer à
  3 s après mesure au démarrage sur le document de l'atelier en Chrome visible sur l'Air.
- **`main` 799d752** : un document v2 y paraît VIDE sans un mot (console seule).
- **Familles (T2 et le moteur de brosses)** : toute RÉUTILISATION d'un original déjà rangé par une autre famille
  doit lui AJOUTER sa famille (une écriture). Exemple du danger : un original `['calque']` repris comme forme de
  brosse sans y écrire `'forme'` serait, aux yeux d'un build T1…T(n−1) qui ne lit pas les brosses, une image de
  calque non désignée — donc PURGÉ. Le dé-doublonnage de T1 (`deja`) n'écrit rien : il ne connaît qu'une famille.

## 10. Après la garde (01/10) — le delta

Garde T0 + T1 : RAS sur le chemin chaud, la région `.encre`, les courses, l'estimation de place, la purge face au
genre inconnu et au mode d'essai — sauf UN bloquant et trois retouches, tous faits :

| Point | Ce qui change | Cas de banc |
|---|---|---|
| **Bloquant** — la purge jugeait orphelin tout original qu'aucun enregistrement LISIBLE ne désignait, alors qu'un genre CONNU (un trait à brosse-image d'un build futur) peut désigner sans que ce build le sache | `ImageStockee.usages` (famille écrite à l'import, `'calque'`), `USAGES_CONNUS`, purge seulement si toutes les familles sont connues ; inconnue ou absente → gardé, nommé | F · « calque » orphelin purgé, « forme » et sans famille gardés (sabotage 5 : tombe) |
| Échéance du décodeur | 60 s par demande ; Worker terminé ; refus nommé ; décodeur neuf à l'import suivant | B · décodeur muet réglé en 60 s, l'import suivant passe |
| Plafond 200 Mpx | en-tête GIF, BMP, WebP (VP8, VP8L, VP8X) ; après décodage pour tous | B · GIF 400 Mpx et WebP 268 Mpx refusés à l'en-tête |
| `.encre` v3 | conteneur à originaux en v3 ; v2 pour les genres sans original ; le lecteur accepte jusqu'à v3 | C · v3 écrit ; lecteurs v1/v2 simulés et HEAD refusent « version plus récente » |
| `openDb` — borne sans `blocked` | « la base ne répond pas depuis 10 s (une autre fenêtre la tient peut-être) » ; `blocked` garde sa phrase | G · onglet écrivain derrière une montée en file ; `banc-aplat-document` I retouché (son contrat changeait) |
| `openDb` — succès après la borne | dit « la base répond de nouveau — « Recharger » rouvre le document… » (rappel `onBaseRevenue`, jamais en lecture seule, jamais après une autre ouverture) | G · le bandeau change ; « Recharger » rallume l'écriture |
