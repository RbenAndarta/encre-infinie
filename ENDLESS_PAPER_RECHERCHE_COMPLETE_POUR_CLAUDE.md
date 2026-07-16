# Endless Paper — recherche complète, audit WebXP et recommandations pour Claude

> Date de l'audit : 16 juillet 2026  
> Périmètre : site public Endless Paper, manuel, pages liées, WebXP Vaskange, code public du viewer WebXP et documentation locale du projet.  
> Consigne pour Claude : les mentions **fait vérifié**, **inférence** et **inconnu** ne doivent pas être confondues.

## Verdict

Oui, la préparation actuelle avec Claude est pertinente pour obtenir rapidement un canvas web fonctionnel. Non, l'architecture actuelle ne permet pas encore de recréer sérieusement Fractile, ni sa promesse « millions de traits, rendu vectoriel Retina, 120 fps ».

Le plan mélange encore deux produits techniquement différents :

1. un whiteboard web collaboratif comparable à tldraw ;
2. un moteur graphique natif spécialisé comparable à Fractile.

`perfect-freehand + PixiJS` est une bonne base de prototype. Ce n'est pas, seul, un moteur Fractile. Le produit web et le moteur haute performance doivent être traités comme deux pistes coordonnées mais distinctes.

## Sources principales

- Accueil : <https://www.endlesspaper.app/index.html>
- Manuel : <https://www.endlesspaper.app/manual.html>
- Web Integration : <https://www.endlesspaper.app/web-integration.html>
- Exposition : <https://www.endlesspaper.app/exhibit.html>
- Bêta : <https://www.endlesspaper.app/beta.html>
- Confidentialité : <https://www.endlesspaper.app/privacy.html>
- WebXP analysée : <https://endlesspaper.net/xp?id=GwpMPW7LqROmk>
- App Store : <https://apps.apple.com/app/apple-store/id1294105620>

## Cartographie des surfaces Endless Paper

| Surface | Fonction | Technologie ou comportement observé |
|---|---|---|
| Application iPad | Création, édition, stockage local, export | Application native, Apple Pencil, moteur propriétaire Fractile |
| Site marketing | Présentation du produit | HTML/CSS/vidéos, liens App Store et réseaux sociaux |
| Manuel | Documentation fonctionnelle | Page HTML longue avec table des matières et médias |
| Live Broadcast | Diffusion pilotée par le créateur | Le public suit la caméra du diffuseur ; qualité configurable |
| WebXP | Exploration autonome d'un canvas publié | Viewer WebGL tuilé, pan/zoom, bookmarks et zones interactives |
| Exposition | Sélection d'artistes et d'œuvres | Embeds et liens vers plusieurs WebXP |
| Service WebXP | Transformation commerciale d'un canvas en expérience web | Prix selon vues garanties et durée ; génération annoncée en environ une semaine |

## Inventaire fonctionnel complet de l'application

### Canvas, navigation et organisation spatiale

- Canvas présenté comme pratiquement infini à l'échelle humaine.
- Pan au doigt et zoom par pincement.
- Navigation identique à toutes les échelles.
- Organisation spatiale en lieu et place d'une séparation stricte par pages.
- Galerie de plusieurs canvases.
- Création, renommage, duplication, suppression et sélection multiple de canvases.
- Vue globale calculée pour englober tout le contenu connu.
- Point d'origine permanent et point de début de session.
- Affichage d'une équivalence de surface en mètres carrés/A4 ou pieds carrés/US Letter.
- Sauvegarde de positions dans des bookmarks.
- Dossiers de bookmarks.
- Tri manuel, par titre, date et type.
- Déplacement d'éléments vers le haut ou le bas.
- Recentrage d'un bookmark existant.
- Liens internes ouvrant un canvas à une position déterminée.

### Dessin et encrage

- Apple Pencil recommandé ; Logitech Crayon documenté.
- Dessin au doigt optionnel.
- Pression du stylet.
- Inclinaison et caractéristiques du Pencil exploitées par les outils selon le matériel.
- Plusieurs brushes configurables.
- Stylo, surligneur et gomme.
- Palette de couleurs et réglages détaillés.
- Pipette, y compris sur les images importées.
- Règle/ligne droite via un bouton modificateur maintenu.
- Option de verrouillage d'épaisseur du trait par rapport à l'échelle du document.
- Épaisseur normalement constante en espace écran lors de l'écriture.
- Quatre calques renommables : bottom, lower, upper et top.
- Visibilité individuelle des calques.
- Gomme ciblant un calque ou tous les calques visibles.
- Undo/redo durant la session ; le site marketing parle d'illimité, mais le manuel précise que l'historique ne survit pas à la fermeture de l'app.
- Raccourcis : double-tap deux doigts pour undo, trois doigts pour redo.
- Actions Apple Pencil double-tap et Pencil Pro squeeze configurables.

### Images et contenus importés

- Drag-and-drop depuis Photos, Files, Safari et d'autres applications.
- Support particulier du drag-and-drop depuis Google Images.
- Placement, déplacement, rotation et redimensionnement d'images.
- Activation par appui long avant manipulation.
- Sélection de plusieurs images.
- Verrouillage automatique après inactivité.
- Transparency Aware Picking : clic à travers les pixels transparents.
- Désactivation possible de cette sélection sensible à l'alpha.
- Pipette sur image importée.
- Le manuel ne confirme pas un outil général de texte tapé : la solution proposée reste l'import de captures/images de texte.

### Interface et accessibilité gestuelle

- Interface volontairement minimale et faible charge cognitive.
- Couleurs orange/rouge pour les actions destructrices.
- Barre d'outils rétractable par geste depuis le bord gauche.
- Tiroir d'outils étendu.
- Mode plein écran.
- Mode gaucher.
- Séparation entre gestes de navigation au doigt et dessin au stylet.
- Préférences relatives au doigt, aux actions du Pencil et à l'interface.

### Bookmarks et présentations

- Bookmark de position avec cadrage et ratio.
- Bookmarks prédéfinis : Origin, Session et Global View.
- Dossiers et présentations composées de bookmarks.
- Ratios de présentation 16:9, device portrait et device landscape.
- Cadre visible représentant la zone qui sera projetée.
- Notes possibles hors cadre pour le présentateur.
- Lecture précédente/suivante entre bookmarks.
- Recentrage sur la slide courante.
- Timer de présentation.
- Modification du canvas pendant la présentation.
- Apple Pencil Pro squeeze utilisable comme clicker.
- Export d'un bookmark, dossier ou présentation vers PDF ; chaque bookmark devient une page.

### Sauvegarde, intégrité et fichiers

- Sauvegarde automatique locale périodique.
- Utilisation principale possible sans compte.
- Écriture d'abord dans un emplacement de sauvegarde, vérification/lecture, puis remplacement de la version précédente.
- Conservation de l'ancien fichier tant que la nouvelle sauvegarde complète n'est pas validée.
- Export d'une archive du canvas complet.
- Import d'archives dans la galerie.
- Export groupé de plusieurs canvases dans une archive.
- Diagnostic de support exposant taille des données, taille des assets, nombre d'Ink Samples, version, matériel et OS.
- En cas de contenu perdu spatialement, le support annonce pouvoir exécuter un outil de recherche et créer un bookmark.

### Exports

- Export d'une zone cadrée en image.
- Ratios prédéfinis ou libres, verrouillage du ratio et dimensions précises.
- Export PDF d'une zone ou d'un ensemble de bookmarks.
- PDF vectoriel ou raster.
- Choix des unités et DPI.
- Détection préventive des exports dépassant les capacités RAM de l'appareil.
- Partage via la feuille de partage iOS.
- Export archive pour conserver la totalité du canvas.
- Export vidéo mentionné dans la documentation publique.
- WebXP : publication comme expérience web interactive et zoomable.
- Limite importante : même un PDF vectoriel ne donne pas un canvas infiniment navigable ; il exporte la zone cadrée.

### Live Broadcast et partage

- Démarrage/arrêt d'une diffusion en direct.
- Les spectateurs suivent la navigation du diffuseur.
- Lien copiable ou partage direct vers une application.
- Qualité de diffusion configurable selon la connexion.
- Indicateur rouge pendant une diffusion.
- Différence fondamentale avec WebXP : le broadcast est piloté par l'auteur ; WebXP permet une exploration autonome.

### Confidentialité et compte

- Le cœur de l'app peut être utilisé sans compte.
- Les canvases sont annoncés comme stockés localement sur l'iPad.
- Le support ne voit le contenu que si l'utilisateur lui transmet une archive.
- Compte optionnel nécessaire pour le service WebXP.
- Le service WebXP collecte notamment email et informations d'authentification nécessaires.
- Données d'usage anonymisées annoncées pour statistiques produit.
- La politique s'applique aux services Epiphanie et exclut les sites tiers liés.

### Limites ou absences documentées

- Pas de texte natif tapé au moment du manuel consulté.
- L'historique undo/redo est perdu à la fin de la session.
- Le PDF n'est pas un remplacement du canvas infini.
- Les images raster restent pixelisées dans un PDF vectoriel.
- WebXP est un service distinct, préparé et hébergé, pas un simple fichier HTML local produit instantanément.

## Analyse page par page

### `index.html` — accueil

Présente le canvas infini, la prise de notes, l'art à zoom infini, l'organisation spatiale, l'import d'images, l'interface minimale et Fractile. Contient des vidéos de démonstration, un lien App Store, le support, la newsletter et les réseaux sociaux.

Destinations externes : App Store, email support, LinkedIn, Instagram, Twitter/X, TikTok, Discord, YouTube, Mailchimp et Google Analytics.

### `manual.html` — manuel utilisateur

Source fonctionnelle la plus riche. Elle documente l'interface, les brushes, images, bookmarks, présentations, galerie, archives, exports, diffusion, réglages, raccourcis, sauvegarde et FAQ. Certaines affirmations peuvent être en retard ou entrer en tension avec le marketing ; en cas de conflit, conserver les deux et demander une validation sur appareil/version courante.

### `web-integration.html` — Web Experience

Décrit WebXP comme une représentation en ligne interactive d'un canvas. Le visiteur peut pan/zoom librement ; l'expérience peut contenir des interactions et être embarquée sur un autre site. Le prix dépend des vues garanties et de la durée. Le délai annoncé est d'environ une semaine après configuration.

Destinations observées : exemple `endlesspaper.net/webxp/?id=7nrrzK7`, intégration `vaskange.world`, Instagram d'artistes, Brunello Cucinelli, John Doe Hub et une racine `xp.endlesspaper.app` servant actuellement une page placeholder.

### `exhibit.html` — Drawn by infinity

Expose Gregcicle, Vaskange, The Ogarno, Ty Tyler, Codie Simpson et Pablo. La page démontre plusieurs usages : histoires imbriquées, exploration multidirectionnelle, composition à échelles progressives, cadres dans les cadres, gradients guidant l'utilisateur et détails cachés.

Certaines WebXP historiques référencées renvoient aujourd'hui une page d'erreur dans le crawler :

- Gregcicle : `https://endlesspaper.net/gregcicle/?id=e3pLZ36&showNavBar=false`
- Vaskange : `https://endlesspaper.net/vaskange/?id=3Z00lVj&showNavBar=false`
- The Ogarno : `https://endlesspaper.net/the.ogarno/?id=xENNMq3&showNavBar=false`

Elles doivent être classées comme liens historiques/cassés à revérifier manuellement, pas comme démos opérationnelles garanties.

### `beta.html` — bêta

Présente l'accès aux fonctions expérimentales via l'app et TestFlight. Lors de l'audit, la page indique qu'aucune nouvelle bêta n'est disponible. Ce contenu est temporel et doit être revalidé avant toute utilisation produit.

### `privacy.html` — confidentialité

Politique mise à jour le 1er novembre 2025. Responsable : EPIPHANIE SAS, Strasbourg. Elle distingue usage principal sans compte et compte WebXP optionnel. Elle décrit les données fournies au support, l'email/authentification WebXP, les données techniques/usage et le rôle des tiers.

### Sous-domaines et services reliés

- `endlesspaper.net` : viewer et données WebXP.
- `xp.endlesspaper.app` : racine/placeholder observé ; ne pas la confondre avec une WebXP active.
- `live.endlesspaper.app` : version/réplique du manuel et surface associée au live.
- `support.endlesspaper.app` : chatbot/support chargé par le site.
- `apps.apple.com` : distribution de l'app.

## Redirections, liens et interactions

### Navigation interne du site

Toutes les pages principales partagent une navigation vers accueil, Web Integration, Exhibit, Manual et Beta. La politique de confidentialité est publiquement accessible mais n'apparaît pas forcément dans la navigation principale observée.

### Redirections marketing

- App Store avec paramètres d'attribution `pt`, `ct` et `mt`.
- Le paramètre `ct` reçu par l'accueil est recopié dans le lien App Store.
- Newsletter vers Mailchimp.
- Réseaux sociaux vers LinkedIn, Instagram, Twitter/X, TikTok, Discord et YouTube.
- Email vers `support@endlesspaper.app`.

### Redirections WebXP Vaskange analysée

Les zones cliquables sont des polygones définis dans `shapes.json`, associés à `_epWeblinkUrl`. Les destinations observées dans l'œuvre incluent :

- campagne Kickstarter Vaskange Dream World ;
- page Kickstarter des récompenses ;
- Buy Me a Coffee de Vaskange.

Le viewer n'utilise donc pas seulement des liens HTML superposés fixes : il effectue du hit-testing dans le référentiel de la tuile et ouvre l'URL attachée à la forme.

### API d'intégration WebXP

Le viewer expose une API `postMessage` permettant notamment :

- visite de bookmark ;
- définition des bookmarks et shapes ;
- écoute d'événements sur les formes ;
- lecture de l'ancre du viewport ;
- affichage/masquage de la navbar et des boutons de voyage ;
- plein écran ;
- réglage de la couleur du loader ;
- navigation animée vers une ancre avec easing ou vitesse ;
- zones de navigation restreintes ;
- filtre/proximité de bookmarks ;
- position du logo ;
- vitesse de scroll personnalisée ;
- contrôleur de barre de navigation personnalisé ;
- instructions de navigation personnalisables.

Les paramètres URL observés incluent `id`, `showTravelButtons`, `showNavBar` et `showNavInstructions`.

## Analyse technique de la WebXP Vaskange

### Gestes attendus

Depuis la capture fournie : dézoomer fortement pour révéler le niveau global, suivre les flèches, revenir vers le petit passage signalé, puis zoomer profondément et continuer à suivre les indications à chaque échelle. Le contenu n'est pas une seule immense image plane : le viewer change de référentiel spatial pendant le zoom.

### Faits vérifiés dans le code public

- Un `<canvas>` principal.
- WebGL 1 avec `powerPreference: "high-performance"`.
- Antialias WebGL désactivé et alpha non prémultiplié.
- Depth test activé.
- Textures RGBA.
- Tuiles dessinées comme quads via deux triangles et `drawElements`.
- Boucle `requestAnimationFrame`.
- Chargement asynchrone d'images/tuiles visibles.
- Cache de textures et suivi des chargements.
- Réduction de résolution si les tuiles actives dépassent les capacités disponibles.
- Hiérarchie de référentiels dont l'identifiant courant est `centerMost`.
- Passage parent/enfant lorsque le zoom local sort de sa plage stable.
- Bookmarks chargés depuis `bookmarks.json`.
- Zones interactives chargées depuis `shapes.json`.
- Instructions différenciées mouse/trackpad/mobile.
- Navigation bookmark précédente, suivante et home.
- Mode plein écran et barre qui se masque après inactivité.

### Modèle de rendu déduit

```text
caméra
  → référentiel spatial courant
  → tuiles visibles
  → chargement asynchrone
  → cache textures GPU
  → rendu des seuls quads visibles
  → changement de référentiel en cas de zoom extrême
```

Les coordonnées restent petites dans un référentiel local. Cela évite la perte de précision qui apparaîtrait avec d'immenses coordonnées globales en `float`. Les `centerMost` observés vont de `2` à plus de `800 000` et ressemblent à des identifiants de nœuds hiérarchiques, pas à des distances.

La WebXP analysée contient environ 82 Ko de bookmarks et 8 Ko de zones interactives. Elle utilise vraisemblablement surtout des tuiles raster pré-calculées pour la diffusion web. Elle ne prouve donc pas que le navigateur rerend en direct les millions de strokes vectoriels du fichier natif.

## Fractile : faits, inférences et inconnues

### Faits vérifiés publiquement

- Moteur nommé Fractile.
- Rendu vectoriel ultra-net/Retina revendiqué.
- 120 fps revendiqués pendant pan, zoom et écriture.
- Millions de strokes simultanément à l'écran revendiqués.
- Diagnostic du manuel montrant `1 356 487 Ink Samples` et `fractile-bc95ade-dirty`.
- Export PDF vectoriel.
- Application spécifiquement conçue pour iPad et Apple Pencil.

### Inférences fortes, non confirmées par l'éditeur

- Backend Metal.
- Index spatial hiérarchique.
- Coordonnées locales ou origine flottante.
- Culling par viewport.
- Représentations LOD des strokes.
- Cache disque/RAM/GPU.
- Rendu incrémental pendant l'encrage.
- Stockage compact et segmenté des samples.
- Tessellation limitée au contenu visible.

### Inconnues

- Format exact des strokes et samples.
- Algorithme de lissage/prédiction.
- Anti-aliasing vectoriel exact.
- Structure exacte de l'index spatial.
- Règles de subdivision des strokes.
- Nature du cache de tuiles dans l'app native.
- Tessellation CPU, compute shader ou autre stratégie.
- Mesure exacte derrière « millions de strokes simultanément on screen ».

## Architecture recommandée iOS et Windows

| Couche | iOS/iPadOS | Windows |
|---|---|---|
| UI | SwiftUI/UIKit | WinUI 3 |
| Entrées | UIKit coalesced/predicted touches, Pencil | Windows Pointer API |
| GPU | Metal | Direct3D 12 |
| Shaders | MSL | HLSL |
| Cœur partagé | C++20 ou Rust | même cœur |
| Stockage | SQLite + blobs compressés | SQLite + blobs compressés |

Le cœur partagé doit posséder un document canonique, des samples compressés, des coordonnées hiérarchiques, un quadtree, la subdivision des strokes par cellule, plusieurs LOD, trois niveaux de cache, du culling strict, une tessellation visible seulement, un rendu incrémental, une reconstruction asynchrone et un budget par frame.

### Pipeline d'encrage

1. Recevoir événements coalescés et prédits.
2. Lisser position, pression, tilt et azimut.
3. Afficher un ruban provisoire à très faible latence.
4. Segmenter le stroke.
5. Construire plusieurs LOD.
6. Insérer les segments dans l'index spatial.
7. Remplacer le provisoire par la géométrie définitive.
8. Persister en arrière-plan.

Ne jamais retesseller le document entier à chaque frame.

### Budget 120 Hz

Une frame à 120 Hz dure 8,33 ms. Budget initial recommandé : entrée/prédiction < 0,5 ms ; caméra/culling < 0,7 ms ; préparation CPU < 1,5 ms ; encodage GPU < 1 ms ; GPU < 4–5 ms ; environ 1 ms de marge.

« Un document contenant des millions de strokes » est atteignable. « Dessiner chaque stroke brut à chaque frame » ne l'est pas. Les performances viennent du culling, du LOD, du cache et de la représentation adaptée à l'échelle.

## Évaluation de la préparation actuelle avec Claude

### Bons choix

- Local-first.
- Séparation produit/moteur.
- Volonté d'un format canonique indépendant de tldraw.
- Pressure Pointer Events pour prototype web.
- Tests iPad matériels distincts de Playwright.
- Protection du build public contre les imports tldraw.
- Reconnaissance de l'écart entre navigateur et Metal.

### Corrections nécessaires

1. Remplacer l'abstraction impérative `CanvasEngine.mount()` par une surface React déclarative plus un contrôleur.
2. Ne pas décrire `perfect-freehand + PixiJS` comme un échange trivial de moteur.
3. Spécifier taille/hiérarchie des cellules, découpage des strokes, LOD, coordonnées, budgets mémoire, éviction, sérialisation et changement d'échelle.
4. Remplacer le critère « 500 traits » par 10 000, 100 000 puis 1 million stocké, avec frametime p50/p95/p99, mémoire et temps d'ouverture.
5. Considérer PixiJS comme moteur MVP/WebXP, pas nécessairement comme renderer vectoriel final.
6. Pour le web haute performance, prévoir un prototype WebGPU dédié.
7. Ne pas synchroniser chaque sample Pointer Event dans Yjs ; synchroniser strokes/segments immuables et opérations de haut niveau.
8. Séparer le schéma documentaire, l'index spatial, le renderer et la collaboration ; aucun ne doit dépendre du snapshot tldraw.
9. Tester explicitement précision numérique et navigation sur 30–40 niveaux de zoom.
10. Ajouter une stratégie d'export WebXP tuilé distincte du document vectoriel éditable.

## Stratégie recommandée

Deux pistes :

- **Produit web** : Next.js + tldraw pour valider usages, UX et collaboration.
- **Moteur Fractile-like** : prototype natif étroit démontrant 100 000 puis 1 million de strokes, zoom extrême et encrage sous 8,33 ms.

Le prototype moteur doit prouver : coordonnées hiérarchiques, quadtree, LOD, caches, zoom extrême, encrage 120 Hz et ouverture du même document sur iOS/Windows.

L'interface abstraite peut protéger une partie de l'UI, mais elle ne rend pas gratuits la sélection, l'undo, l'export, la sérialisation, la collaboration et l'index spatial. Une migration tardive de tldraw vers un moteur propriétaire resterait une réécriture importante.

## Priorités proposées pour Claude

### Immédiat

1. Conserver le MVP tldraw comme validation produit.
2. Corriger les affirmations de licence/prix en les revalidant officiellement.
3. Définir un `CanvasDoc` canonique minimal et versionné.
4. Implémenter une surface React réelle et éviter le faux seam `mount()`.
5. Créer un benchmark synthétique reproductible.

### Spike moteur parallèle

1. Générateur d'un million de strokes déterministes.
2. Quadtree et coordonnées locales.
3. Culling/LOD.
4. Renderer Metal minimal.
5. Port D3D12 du même document.
6. Capture frametime/mémoire.

### Après validation

1. Sélection et gomme sur segments indexés.
2. Undo transactionnel borné/persistable.
3. Export vectoriel.
4. Export WebXP raster tuilé.
5. Collaboration par opérations documentaires.

## Conclusion opérationnelle

Le projet Claude est pertinent comme lancement d'un produit web indépendant inspiré d'Endless Paper. Il n'est pas encore une reproduction technique de Fractile. Pour approcher Fractile, il faut ajouter une véritable architecture de moteur : coordonnées hiérarchiques, index spatial, strokes segmentés, LOD, caches, budgets de frame et backends Metal/D3D12.

La meilleure stratégie n'est ni « tout tldraw » ni « réécrire Fractile avant d'avoir un produit ». Il faut valider rapidement le produit avec tldraw tout en lançant un spike moteur mesurable et isolé. La WebXP publique fournit un indice architectural précieux : l'échelle extrême est obtenue par hiérarchie de référentiels et rendu tuilé à la demande, pas par un canvas plat contenant naïvement toutes les primitives.
