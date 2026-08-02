# Rapport sharp edges — Endless Paper

## Métadonnées

- Date : 2 août 2026
- Dépôt : `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper`
- Snapshot audité : `22007235c0306ce41214b0ef97e88da4ce88e8b4`
- Rapports recoupés : `codex-review/rapport-review-code-complet.md` et `codex-review/rapport-variant-analysis.md`
- Skill : `sharp-edges:sharp-edges`
- Références du skill appliquées : JavaScript/TypeScript et configuration
- Mode : analyse statique strictement en lecture seule du code ; seule la rédaction de ce rapport a écrit dans le dépôt
- Non exécuté : installation, build, serveur, navigateur, Playwright, scanner, réseau, test ou benchmark

## 1. Résumé exécutif

Cette passe ne cherche pas seulement des bugs ponctuels. Elle cherche les contrats où le chemin le plus simple permet d'oublier un commit, une validation, une cible, une sortie ou une erreur.

**Résultat : 20 sharp edges**, dont **6 high**, **12 medium** et **2 low**. Aucun finding critical n'est démontré.

Les API les plus fragiles sont :

1. l'état d'interaction, représenté par des drapeaux et prédicats partiels plutôt que par une machine d'état exhaustive ;
2. la persistance, dont la sécurité dépend d'un ordre manuel entre `flushNow`, `close`, `init` et `compact`, alors que certaines erreurs sont transformées en succès ;
3. les transitions de document et imports, composés de primitives et de résultats hétérogènes plutôt que de transactions et résultats discriminés ;
4. les surfaces de banc actives en production, qui acceptent les types TypeScript comme s'ils validaient les valeurs à l'exécution.

**Recommandation : no-go** pour considérer les API internes comme robustes ou ouvrir davantage de points d'entrée avant correction de SH-01 à SH-06. Ce verdict confirme celui de la variant analysis, mais les corrections proposées ici portent sur les contrats afin d'éviter la réapparition des mêmes classes de défauts.

## 2. Modèle de menace appliqué

- **Développeur pressé :** attend une `Promise<void>`, appelle une méthode nommée `close`, ou utilise un callback `void` sans relire toutes les conventions.
- **Développeur confus :** passe `NaN`, inverse un booléen de phase, appelle une bascule deux fois, oublie `schedulePending()` ou utilise une union TypeScript depuis du JavaScript.
- **Acteur contrôlant une entrée :** fournit un fichier `.encre` dégradé, un paramètre URL de banc, une valeur IndexedDB ou exploite une exécution same-origin pour atteindre `window.__encre`.

Le dépôt ne contient pas d'authentification, de session serveur ni d'API cryptographique applicative : les catégories algorithmes, clefs, OTP et autorisation ne sont donc pas pertinentes ici. Les actifs concernés sont l'intégrité et la confidentialité locales du dessin, la disponibilité de l'interface et la fiabilité des exports/sauvegardes.

## 3. Blockers high

### SH-01 — Le verrou d'interaction n'est pas une machine d'état exhaustive

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:1575`, `src/main.ts:3268`, `src/main.ts:3302`, `src/main.ts:11295`, `src/main.ts:14088`, `src/main.ts:14568`, `src/nav.ts:621`
- **API/choix :** six drapeaux indépendants, un propriétaire sentinelle, `abortGestures(): void` et un prédicat général `gestureActive()` qui omet texte, ajustements, opacité et gestes DOM.
- **Preuve et chemin d'exécution :** une gomme active reçoit un second contact → `cancelStroke()` efface sa portée mais ne termine pas `erasing`. Autre chemin : un ajustement est ouvert → `ouvrirTexte()` consulte seulement `gestureActive()` → une composition texte s'ouvre aussi → l'ajustement garde la priorité pointeur tandis que le texte intercepte le clavier en capture.
- **Impact concret :** modes modaux concurrents, états sans propriétaire/scope, politiques commit/rollback divergentes et omissions répétées dans les verrous d'historique ou de remplacement.
- **Correction proposée :** union discriminée centrale `InteractionState`, propriétaire et ressources inclus ; méthodes exhaustives `canStart`, `finish(reason)` et `canMutateDocument`; aucune liste manuelle cachée derrière un nom global.
- **Niveau de confiance :** très élevé.

### SH-02 — L'opacité expose séparément aperçu et commit

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/layerpanel.ts:14`, `src/layerpanel.ts:235`, `src/layerpanel.ts:240`, `src/layerpanel.ts:245`, `src/main.ts:11800`
- **API/choix :** `onOpacityLive(id, value)` et `onOpacityCommit(id, from, to)` sont deux primitives ; l'UI fournit elle-même la valeur initiale.
- **Preuve et chemin d'exécution :** l'aperçu modifie le modèle → le panneau ferme, une sortie manque ou l'historique bouge → le commit n'arrive pas ou transporte un `from` périmé.
- **Impact concret :** mutation sans persistance/historique, undo incorrect et tuiles non invalidées.
- **Correction proposée :** `beginOpacity(layerId)` retourne une transaction propriétaire avec `preview(value)`, `commit()` et `rollback(reason)` ; le domaine capture lui-même l'état initial et rend toutes les sorties idempotentes.
- **Niveau de confiance :** très élevé.

### SH-03 — Le cycle de vie de persistance est public, ordonné manuellement et fail-open

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/persist.ts:162`, `src/persist.ts:389`, `src/persist.ts:426`, `src/persist.ts:433`, `src/persist.ts:438`, `src/persist.ts:442`, `src/persist.ts:452`, `src/main.ts:13741`
- **API/choix :** `flushNow()`, `close()`, `init()` et `compact()` sont indépendants. `close()` n'impose pas le flush, `compact()` retourne `void`, et `flushNow(): Promise<void>` résout sur `error` et `abort`.
- **Preuve et chemin d'exécution :** `await persist.flushNow(); persist.close()` ressemble à une barrière de durabilité → transaction abort → la promesse résout quand même → l'appelant ferme et bascule de base.
- **Impact concret :** perte d'écritures après faux succès, changement de document non durable et impossibilité pour l'appelant de distinguer « rien à écrire » de « commit refusé ».
- **Correction proposée :** rendre les primitives dangereuses privées ; exposer `flushAndClose()` et `switchDocument()` qui rejettent ou renvoient un `Result` discriminé ; faire de `compact()` une opération attendable et observable.
- **Niveau de confiance :** très élevé.

### SH-04 — Ouvrir et créer une base sont la même opération stringly-typed

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/persist.ts:88`, `src/persist.ts:162`, `src/persist.ts:185`, `src/galerie.ts:61`, `src/main.ts:13730`, `src/main.ts:13745`
- **API/choix :** `init(base: string)` appelle `indexedDB.open`, qui crée une base absente ; identifiant de document et nom de base sont des chaînes interchangeables.
- **Preuve et chemin d'exécution :** une entrée d'index périmée ou une faute dans `base` → `init()` déclenche `onupgradeneeded` → base vide créée → changement présenté comme une ouverture réussie.
- **Impact concret :** document vide inattendu, faux succès et identité logique du document brouillée ; un nouvel enregistrement peut ensuite rendre l'erreur durable.
- **Correction proposée :** types opaques `DocumentId`/`DatabaseName` et méthodes séparées `openExisting()` — qui refuse toute création — et `createFresh()` — qui refuse toute collision.
- **Niveau de confiance :** élevé.

### SH-05 — Une transition de document est assemblée à partir de primitives non atomiques

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:83`, `src/galerie.ts:682`, `src/galerie.ts:723`, `src/galerie.ts:744`, `src/galerie.ts:751`, `src/galerie.ts:865`
- **API/choix :** `GalerieHote` expose séparément verrou gestuel, copie de sécurité, flush, changement de base, vignette et indexation.
- **Preuve et chemin d'exécution :** chaque étape peut réussir indépendamment ; les variantes VA-01, VA-02 et VA-12 démontrent déjà suppression tardive, base détruite avant index et états orphelins.
- **Impact concret :** succès partiel, index et base active désynchronisés, compensations best-effort et restauration difficile après crash ou quota.
- **Correction proposée :** une transaction métier `beginDocumentTransition(target, intent)` possédant verrou, journal, sauvegarde, commits, compensation et réconciliation ; résultat exhaustif `committed | rolledBack | pendingRecovery`.
- **Niveau de confiance :** très élevé.

### SH-06 — Un import `.encre` avec perte est typé comme un succès normal

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/encre.ts:397`, `src/encre.ts:433`, `src/encre.ts:445`, `src/encre.ts:457`, `src/encre.ts:583`, `src/encre.ts:648`, `src/main.ts:13592`, `src/main.ts:13650`
- **API/choix :** le reader ignore certains traits/calques invalides, fabrique un calque par défaut ou accepte un checksum absent, puis retourne `EncreDoc` normalement avec de simples chaînes `avertissements` plafonnées.
- **Preuve et chemin d'exécution :** fichier avec traits invalides → ceux-ci sont ignorés → `lireEncre()` résout → `importerEncre()` remplace immédiatement le document courant → retour `{ok:true}` et avertissements relégués à la console/toast de compte.
- **Impact concret :** import destructif partiel sans confirmation explicite et impossibilité programmatique de distinguer compatibilité bénigne, réparation et perte de données.
- **Correction proposée :** résultat discriminé `exact | repaired | lossy | rejected`, diagnostics typés portant `dataLoss`, et confirmation avant d'appliquer tout résultat `lossy`.
- **Niveau de confiance :** élevé.

## 4. Findings medium

### SH-07 — L'API de banc et les références mutables sont livrées en production

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:15680`, `src/main.ts:15682`, `src/main.ts:15688`, `src/main.ts:15948`, `src/main.ts:16469`, `src/main.ts:16489`, `src/main.ts:16502`, `src/main.ts:16518`, `src/main.ts:16739`
- **API/choix :** affectation inconditionnelle de `window.__encre` avec `camera`, `strokes`, `history`, `stack`, commandes destructrices, sabotage et copies/export en base64 ; aucun garde `import.meta.env.DEV`.
- **Preuve et chemin d'exécution :** script same-origin, extension ou console → mutation directe de `strokes`, `camera.zoom = NaN`, `history.undo()` hors verrou, activation d'un sabotage ou lecture du dernier document exporté.
- **Impact concret :** contournement des invariants, corruption de session, accès simplifié au contenu local et comportements de test persistants dans un build public. Aucun vecteur d'injection indépendant n'est démontré, d'où la sévérité medium.
- **Correction proposée :** build diagnostic séparé ; en production, aucune référence vivante ni sabotage. Si une télémétrie locale reste nécessaire, exposer des snapshots gelés et commandes validées derrière un opt-in explicite.
- **Niveau de confiance :** très élevé.

### SH-08 — Les paramètres URL de banc forment une configuration de production contagieuse

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:523`, `src/main.ts:1012`, `src/main.ts:11501`, `src/main.ts:11682`, `src/seed.ts:27`, `src/reperes.ts:458`, `src/reperes.ts:463`
- **API/choix :** `legacy`/`compact` sont activés par simple présence, `teinte` a priorité sur le stockage, `seed` accepte un nombre non entier, et les liens copiés conservent toute la query string.
- **Preuve et chemin d'exécution :** `?legacy=false` active tout de même le moteur legacy ; `?seed=0.5` atteint `new Array(0.5)` et fait échouer le boot ; `?seed=1000000` génère massivement et coupe la persistance ; un lien de repère recopie ces paramètres.
- **Impact concret :** comportement opposé à l'intention, boot impossible ou gel, non-persistance inattendue et propagation d'un mode de banc dans un lien utilisateur.
- **Correction proposée :** parseur central strict, valeurs explicites et bornées, rejet visible ; exclure ces options du build normal et supprimer la query diagnostic des liens partagés.
- **Niveau de confiance :** très élevé.

### SH-09 — Les frontières runtime se reposent sur TypeScript et des clamps incomplets

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/camera.ts:148`, `src/guides.ts:293`, `src/guides.ts:1750`, `src/texte.ts:403`, `src/texte.ts:1537`, `src/ajust.ts:2303`, `src/exporter.ts:294`, `src/exporter.ts:657`
- **API/choix :** des fonctions publiques acceptent `number` ou unions de chaînes sans validation runtime ; comparaisons et `Math.min/max` propagent `NaN`, et certains replis transforment un format inconnu en JPEG ou un cadre inconnu en « tout ».
- **Preuve et chemin d'exécution :** appel JavaScript via `__encre` avec `NaN` ou une chaîne hors union → valeur écrite avant validation, géométrie empoisonnée, crash sur table de définition ou sortie d'un autre format sans erreur.
- **Impact concret :** modal bloqué, transformations non finies, état persisté invalide, crash ou export différent de la demande.
- **Correction proposée :** accepter `unknown` aux frontières, parseurs par domaine et `finiteInRange`; ne muter qu'après validation et retourner une erreur structurée pour toute valeur inconnue.
- **Niveau de confiance :** élevé.

### SH-10 — Les imports asynchrones n'ont ni cible ni identité de requête

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/reference.ts:69`, `src/reference.ts:205`, `src/reference.ts:219`, `src/reference.ts:360`, `src/texte.ts:351`, `src/texte.ts:355`, `src/texte.ts:1848`
- **API/choix :** image et police utilisent un hôte singleton ; aucun `documentId`, révision, `requestId` ou `AbortSignal`. Les handlers les lancent en fire-and-forget.
- **Preuve et chemin d'exécution :** décodage lancé dans A → bascule vers B → promesse résolue → résultat appliqué au singleton courant de B. Deux choix concurrents suivent l'ordre de fin, pas l'ordre d'intention.
- **Impact concret :** ressource dans le mauvais document ou choix ancien écrasant le plus récent.
- **Correction proposée :** séparer décodage pur et application ; exiger `{documentId, revision, requestId, signal}` et rejeter/détruire un résultat obsolète.
- **Niveau de confiance :** élevé.

### SH-11 — Les opérations emploient des modèles d'erreur et sentinelles incompatibles

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:1014`, `src/galerie.ts:1017`, `src/reference.ts:205`, `src/texte.ts:191`, `src/texte.ts:351`, `src/texte.ts:1490`, `src/main.ts:13538`, `src/main.ts:13592`
- **API/choix :** selon la fonction, l'échec est exception, `{ok:false}`, `false`, `null`, `void`, `0`, `-1` ou toast interne. `galerieBanc` résout `Promise<void>` même si l'id n'existe pas.
- **Preuve et chemin d'exécution :** `await galerieOps.supprimer('absent')` résout sans action ; `ouvrirTexte()` refuse avec `void` mais l'appelant peut tout de même ouvrir le popover ; `poser()` dépend de `-1` tandis que `0` est un succès spécial.
- **Impact concret :** tests faussement verts, erreurs oubliées, UI et modèle désynchronisés et nouvelles intégrations obligées de connaître des conventions non typées.
- **Correction proposée :** convention unique `Result<T, DomainError>`, erreurs discriminées, aucune notification dans la couche métier ; unions sémantiques pour pose, sauvegarde, import et mutation de meta.
- **Niveau de confiance :** très élevé.

### SH-12 — Les booléens de commande mélangent état, intention, phase et consommation

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:461`, `src/galerie.ts:475`, `src/panneaux.ts:30`, `src/panneaux.ts:32`, `src/tools.ts:513`, `src/tools.ts:538`, `src/ajust.ts:1662`, `src/ajust.ts:2429`, `src/layerpanel.ts:22`
- **API/choix :** `closeGalerie()` retourne `true` même si rien n'est fermé, en contradiction avec le registre ; `togglePopover(id, garderFlottants=true)` est non idempotent ; `final`, `vif` et `engager` donnent des sens différents à `true`; plusieurs commandes de calque ne donnent que `toggle`.
- **Preuve et chemin d'exécution :** galerie occupée → callback enregistré renvoie vrai mais garde le panneau ouvert → un autre panneau peut s'ouvrir après `fermerPanneauxPleins()`. Un événement de toggle rejoué inverse à nouveau l'état.
- **Impact concret :** panneaux superposés, commit/preview inversés, retries non sûrs et état opposé à l'intention.
- **Correction proposée :** méthodes idempotentes et séparées (`open`, `close`, `setVisible`) ; phases en union `'preview'|'commit'|'rollback'`; résultat `{state, consumed, reason}` lorsque ces notions diffèrent.
- **Niveau de confiance :** élevé.

### SH-13 — `RowDragApi` ne donne ni session annulable ni cible validée

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/rowdrag.ts:23`, `src/rowdrag.ts:32`, `src/rowdrag.ts:41`, `src/rowdrag.ts:51`, `src/rowdrag.ts:119`, `src/rowdrag.ts:155`
- **API/choix :** `begin()` retourne `void`; la cible est un `number` brut avec `-1`/`NaN` possibles depuis `Number(dataset.stack)`.
- **Preuve et chemin d'exécution :** fermeture du panneau pendant le drag → l'appelant n'a aucun `cancel()` ; dataset invalide → `NaN` peut contourner une garde `target < 0` puis atteindre une opération de réorganisation.
- **Impact concret :** listeners/ghost survivants ou index invalide transmis au domaine.
- **Correction proposée :** retourner `DragSession { cancel(reason) }`; cible discriminée ou `null`, validée par `Number.isInteger` et bornée dans le composant.
- **Niveau de confiance :** élevé.

### SH-14 — Marquer un lot sale et programmer son écriture sont deux opérations

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/persist.ts:275`, `src/persist.ts:281`, `src/persist.ts:286`, `src/persist.ts:291`
- **API/choix :** chaque `markDirtyQuiet()` exige un `schedulePending()` séparé ; la documentation est le seul lien entre les appels.
- **Preuve et chemin d'exécution :** un futur chemin boucle sur `markDirtyQuiet()` et retourne avant la planification → rien n'amorce le flush jusqu'à une autre mutation fortuite.
- **Impact concret :** modifications uniquement en mémoire et potentiellement perdues à la fermeture.
- **Correction proposée :** `markBatch(ids)` ou transaction RAII/closure qui programme automatiquement à sa sortie, y compris en cas de retour anticipé.
- **Niveau de confiance :** élevé sur le risque ; aucun appel fautif actuel retenu.

### SH-15 — `ecrireIndex` expose une transaction à un callback `void` permissif

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/galerie.ts:159`, `src/galerie.ts:161`, `src/galerie.ts:163`, `src/galerie.ts:166`
- **API/choix :** le callback reçoit directement les stores ; une fonction `async` est assignable à un callback retournant `void`, sa promesse serait ignorée. Une DB absente produit aussi `Promise.resolve()`.
- **Preuve et chemin d'exécution :** un futur callback fait `await` puis réutilise le store → transaction déjà inactive ; l'appel extérieur a pu se terminer sans rattacher l'erreur. Si `db` est nulle, l'appel ressemble à un commit réussi.
- **Impact concret :** écritures partielles ou inexistantes déclarées terminées.
- **Correction proposée :** méthodes métier d'index sans fuite de stores, refus explicite si DB absente, callback synchrone impossible à confondre avec une fonction async.
- **Niveau de confiance :** élevé sur le risque ; les callbacks actuels sont synchrones.

### SH-16 — Le writer `.encre` peut produire une source que le reader répare ou rejette

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/encre.ts:167`, `src/encre.ts:252`, `src/encre.ts:266`, `src/encre.ts:447`, `src/encre.ts:457`
- **API/choix :** `ecrireEncre(EncreSource)` accepte une structure brute sans factory validante commune avec le reader.
- **Preuve et chemin d'exécution :** un appelant fournit un trait dont `points.length` n'est pas un multiple de trois → writer l'écrit et annonce un succès → reader ignore ensuite ce trait comme mal aligné.
- **Impact concret :** export apparemment réussi mais non réimportable à l'identique.
- **Correction proposée :** factory `validateEncreSource()` produisant un type opaque `ValidatedEncreSource`; round-trip comme invariant d'API, pas comme responsabilité du caller.
- **Niveau de confiance :** élevé sur la possibilité ; les sources internes courantes respectent le triplet.

### SH-17 — Les assertions DOM convertissent une dérive locale en crash de boot

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/exporter.ts:790`, `src/exporter.ts:792`, `src/exporter.ts:796`, `src/exporter.ts:797`, `src/exporter.ts:814`, `src/exporter.ts:927`, `src/main.ts:13142`
- **API/choix :** le helper signale un élément absent, puis caste tout de même `null` en élément obligatoire et poursuit l'installation au chargement.
- **Preuve et chemin d'exécution :** renommage d'un id dans `index.html` → warning → accès `.value` ou `.addEventListener` sur `null` → initialisation globale interrompue.
- **Impact concret :** une modification du panneau Partager peut rendre toute l'application inutilisable au lieu de dégrader uniquement ce panneau.
- **Correction proposée :** résolution atomique avec `instanceof`; soit erreur structurée immédiate et précise, soit désactivation propre du module avant toute installation partielle.
- **Niveau de confiance :** très élevé ; les contrôles existent au HEAD.

### SH-18 — Un invariant de configuration reconnu n'est qu'un avertissement

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/ajust.ts:1182`, `src/ajust.ts:1190`, `src/ajust.ts:1202`, `src/ajust.ts:1207`
- **API/choix :** un canal discret à bornes fractionnaires est reconnu comme capable d'écrire hors bornes, mais la validation fait seulement `console.warn`.
- **Preuve et chemin d'exécution :** ajout d'un canal fractionnaire sans `continu:true` → build et boot continuent → arrondi sous le minimum → valeur hors contrat dans historique, stockage et `.encre`.
- **Impact concret :** zone morte du contrôle et données hors domaine livrées malgré une garde existante.
- **Correction proposée :** constructeurs discriminés `continuousChannel`/`discreteChannel` et validation fatale au build ou à l'initialisation.
- **Niveau de confiance :** élevé ; les définitions actuelles respectent l'invariant.

## 5. Findings low

### SH-19 — `perf()` ressemble à un getter mais détruit sa fenêtre de mesure

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:16409`, `src/main.ts:16411`
- **API/choix :** lecture et reset sont réunis sous un nom de getter.
- **Preuve et chemin d'exécution :** deux observateurs appellent `__encre.perf()` → le premier remet les compteurs à zéro → le second obtient une mesure dépendante de l'ordre.
- **Impact concret :** diagnostics et tests faussement rassurants ou instables.
- **Correction proposée :** séparer `perfSnapshot()` et `perfReset()`, ou nommer explicitement `perfReadAndReset()`.
- **Niveau de confiance :** très élevé.

### SH-20 — La version Node compatible n'est pas déclarée à la racine

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `package.json:1`, `package-lock.json:1171`
- **API/choix :** Vite verrouillé impose une plage Node, mais `package.json` n'a ni `engines.node` ni `packageManager`.
- **Preuve et chemin d'exécution :** installation sous une version non supportée → avertissement éventuellement toléré → échec seulement au lancement d'un script.
- **Impact concret :** environnement apparemment installé mais non exécutable et onboarding dépendant de la machine.
- **Correction proposée :** déclarer `engines.node`, `packageManager` et, si retenu par le projet, un fichier de version aligné sur le lockfile.
- **Niveau de confiance :** élevé.

## 6. Couverture démontrée

- Interfaces et hôtes d'interaction : `main.ts`, `nav.ts`, `tools.ts`, `layerpanel.ts`, `rowdrag.ts`, `ajust.ts`, `texte.ts`.
- Persistance et transitions : `persist.ts`, `galerie.ts`, `panneaux.ts` et assemblage dans `main.ts`.
- Entrées et formats : `encre.ts`, `reference.ts`, `texte.ts`, `exporter.ts`, repères/hash et paramètres URL.
- Configuration : `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `index.html`.
- Cas sondés : zéro/vide/null, négatifs, `NaN`/infini, valeurs hors union, sentinelles, erreurs/abort, callbacks async, retry et concurrence de requêtes.
- Trois profils évalués : acteur contrôlant une entrée, développeur pressé et développeur confus.

## 7. Non-findings et déduplication

- `tsconfig.json` active `strict` et `noUncheckedIndexedAccess`; aucune assertion TypeScript n'a été promue sans chemin concret.
- Aucun `eval`, constructeur `Function`, timer sous forme de chaîne, insertion HTML dynamique non maîtrisée ou comparaison lâche JavaScript pertinente n'a été trouvé. Les `==` de `blendmodes.ts` appartiennent au shader GLSL.
- Le hash partagé utilise des expressions ancrées, vérifie les nombres finis et un zoom positif ; les domaines extrêmes sont déjà couverts par les rapports précédents.
- Le lockfile fixe versions, URLs HTTPS et intégrités. Les deux paquets marqués `hasInstallScript` sont `esbuild` et l'optionnel macOS `fsevents`; aucun lifecycle script applicatif n'est déclaré.
- Les appels actuels à `ecrireIndex()` sont synchrones et aucun oubli actuel de `schedulePending()` après un lot quiet n'a été retenu.
- `EncreErreur` possède une union utile pour ses causes ; les versions futures, structures principales absentes et checksum incorrect présent sont refusés.
- Les définitions d'ajustement actuelles respectent l'invariant discret/continu ; `reglerUn()` valide et borne ses canaux.
- Les contrôles DOM cités par SH-17 existent au snapshot audité.
- L'absence de CSP reste le gap L1 du rapport initial et n'est pas recomptée.

## 8. Limites de la preuve en lecture seule

- Aucun misuse minimal n'a été exécuté dans un navigateur ; les effets événementiels et IndexedDB sont établis par flux statique.
- Aucun artefact Vite de production n'a été construit pour confirmer sa surface finale ; l'affectation et les branches sont toutefois inconditionnelles dans les sources.
- Aucun crash/reload, quota, multi-onglet, fichier hostile, URL de banc ou dérive DOM n'a été injecté.
- Aucune mesure ne chiffre la fréquence réelle d'utilisation de `window.__encre` ou des paramètres diagnostic hors banc.

## 9. Ordre de correction recommandé

1. Remplacer `gestureActive` et les drapeaux dispersés par un coordinateur d'interaction exhaustif ; migrer l'opacité vers une vraie transaction.
2. Fermer l'API de cycle de vie IndexedDB derrière des opérations atomiques et un modèle d'erreur unique.
3. Séparer ouvrir/créer, journaliser les transitions de document et exiger une décision explicite sur les imports avec perte.
4. Isoler toutes les surfaces de banc dans un build diagnostic ; centraliser validation runtime et parsing URL.
5. Remplacer sentinelles, booléens de phase, toggles et callbacks de transaction par des types sémantiques et résultats discriminés.

## 10. Annexe — rapports individuels consolidés

### Interaction et API UI

- 3 high, 6 medium, 2 low avant consolidation.
- Findings retenus dans SH-01, SH-02, SH-09, SH-11 à SH-13, SH-18 et SH-19.
- Non-findings principaux : plusieurs gestes internes possèdent bien un propriétaire et un finaliseur idempotent ; `AjustHote.refusDOuverture()` transporte une raison sémantique.

### Persistance, galerie et import/export

- 5 high, 6 medium, 1 low avant consolidation.
- Findings retenus dans SH-03 à SH-06, SH-10, SH-11 et SH-14 à SH-16.
- Non-findings principaux : les callbacks actuels d'index sont synchrones ; la copie de base attend son commit ; les erreurs de décodage image/police sont interceptées.

### Configuration et entrées exposées

- 6 medium, 2 low avant consolidation.
- Findings retenus dans SH-07 à SH-09 et SH-17 à SH-20.
- Non-findings principaux : TypeScript est strict, le lockfile porte des intégrités, aucun code dynamique dangereux n'a été trouvé.
