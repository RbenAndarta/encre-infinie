# Rapport insecure defaults — Endless Paper

## Métadonnées

- Date : 2 août 2026
- Dépôt : `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper`
- Snapshot audité : `22007235c0306ce41214b0ef97e88da4ce88e8b4`
- Skill : `insecure-defaults:insecure-defaults`
- Périmètre : tous les fichiers suivis au HEAD, avec priorité à `src/`, `index.html`, `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `CLAUDE.md` et aux documents actifs demandés
- Exclusions : `node_modules/`, `dist/`, binaires et photos ignorés, documents historiques sans lien avec une affirmation du code actuel
- Mode : analyse statique strictement en lecture seule du code ; seule la rédaction de ce rapport a écrit dans le dépôt
- Non exécuté : installation, build, serveur, navigateur, Playwright, scanner, réseau, test, benchmark ou écriture de cache

## 1. Résumé exécutif

Cette passe a recherché les comportements de production qui deviennent dangereux sans configuration explicite : replis fail-open, validation permissive, outils de diagnostic actifs, limites absentes et erreurs converties en succès.

**Résultat consolidé : 15 findings**, soit **0 critical, 7 high, 6 medium et 2 low** :

| Statut | High | Medium | Low | Total |
|---|---:|---:|---:|---:|
| Confirmé | 6 | 4 | 1 | 11 |
| Risque plausible | 1 | 2 | 0 | 3 |
| Gap de validation | 0 | 0 | 1 | 1 |
| **Total** | **7** | **6** | **2** | **15** |

Les catégories classiques de ce skill ne sont pas présentes : aucune authentification, aucun compte par défaut, aucun secret de repli, aucun algorithme cryptographique de sécurité et aucun serveur applicatif ne figurent dans le dépôt.

Les blockers sont ailleurs :

1. la persistance IndexedDB transforme certains échecs de commit en succès et peut laisser l'éditeur fonctionner sans durabilité ;
2. les transitions de galerie ne sont pas atomiques et l'ouverture d'une base absente la crée vide ;
3. un import `.encre` peut être accepté avec intégrité incomplète et pertes réparées avant que l'utilisateur voie les avertissements.

**Recommandation : no-go** pour présenter la sauvegarde locale et l'import `.encre` comme des filets fiables. L'application peut rester évaluée en environnement contrôlé, mais une diffusion avec promesse de durabilité devrait attendre la correction des findings ID-01 à ID-07.

## 2. Modèle de menace et actifs

- **Entrées contrôlables :** fichier `.encre`, image, police, hash et query string d'une URL, contenu déjà présent dans IndexedDB.
- **Défaillances normales :** quota, transaction IndexedDB avortée, base bloquée par un autre onglet, index de galerie incomplet ou stockage indisponible.
- **Exécution same-origin :** autre script chargé par la page, extension ou utilisateur de la console atteignant `window.__encre`.
- **Actifs :** intégrité et durabilité du dessin, confidentialité locale, disponibilité de l'onglet, cohérence entre catalogue et bases documentaires.

Cette application est locale et sans comptes. Une compromission distante autonome n'est donc pas supposée sans vecteur supplémentaire ; les sévérités high portent principalement sur la perte de données et la fiabilité du mécanisme de sauvegarde.

## 3. Blockers critical/high

Aucun finding critical n'est démontré.

### ID-01 — Une transaction IndexedDB refusée est acquittée comme un succès

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/persist.ts:402-407`, `src/persist.ts:426-443`, `src/persist.ts:463-531`, `src/main.ts:13730-13745`
- **Preuve et chemin d'exécution :** `flush()` met à jour `lastWriteAt`, incrémente `traitsEcrits` et vide les files `dirty`/métadonnées avant l'événement `complete`. En cas d'`error` ou d'`abort`, `flushNow()` journalise au mieux puis résout sa `Promise<void>`. `changerBaseDocument()` attend cette promesse, ferme la base et poursuit la bascule.
- **Impact concret :** les derniers traits ou métadonnées peuvent être perdus après un faux succès ; les indicateurs internes peuvent affirmer qu'une écriture a eu lieu alors que la transaction a été annulée ; aucune file n'est conservée pour retenter.
- **Correction proposée :** ne retirer les éléments des files et ne mettre à jour les métriques qu'après `tx.oncomplete` ; réinsérer les mutations sur abort ; faire rejeter `flushNow()` ou retourner un résultat discriminé ; interdire la fermeture/bascule tant que le commit n'est pas confirmé ou explicitement compensé.
- **Niveau de confiance :** très élevé.

### ID-02 — L'éditeur continue silencieusement en mode volatil après l'échec d'IndexedDB

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:11514-11528`, `src/main.ts:13787-13824`, `src/galerie.ts:961-969`, `src/persist.ts:275-280`
- **Preuve et chemin d'exécution :** si l'ouverture de galerie ou `persist.init()` échoue au démarrage, le code place `persist.enabled = false` puis poursuit l'initialisation de l'éditeur. Les méthodes `mark*` deviennent des no-op. L'indication durable se limite au bouton Galerie désactivé et à son titre ; le canvas reste utilisable.
- **Impact concret :** l'utilisateur peut travailler pendant une longue session en pensant que le document est sauvegardé, puis perdre toutes les modifications au rechargement ou à la fermeture.
- **Correction proposée :** afficher un état bloquant et persistant « enregistrement suspendu », empêcher toute promesse implicite d'autosauvegarde, proposer un export immédiat, et permettre une reprise contrôlée de la persistance avec vérification de commit.
- **Niveau de confiance :** très élevé.

### ID-03 — La suppression d'un document peut réussir après avoir été annoncée comme échouée

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/galerie.ts:418-440`, `src/galerie.ts:865-900`
- **Preuve et chemin d'exécution :** `indexedDB.deleteDatabase()` reste actif après `onblocked` ou après le timeout qui résout `false`. L'appelant abandonne alors la mise à jour du catalogue, mais la requête peut supprimer la base plus tard lorsque l'autre onglet libère sa connexion. Dans le chemin normal, la base est également supprimée avant `ecrireIndex()` ; un échec de ce second commit laisse l'entrée de catalogue pointer vers une base détruite.
- **Impact concret :** un document annoncé comme conservé peut disparaître ultérieurement ; ou une entrée visible peut rouvrir une base vide recréée automatiquement.
- **Correction proposée :** enregistrer une intention de suppression durable avant l'opération, distinguer `pending/blocked/committed`, réconcilier le catalogue au prochain démarrage et ne jamais traiter un timeout comme l'annulation d'une requête IndexedDB toujours vivante.
- **Niveau de confiance :** très élevé.

### ID-04 — « Ouvrir » une base absente la crée vide et les replis de catalogue masquent la cible perdue

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/persist.ts:88-97`, `src/persist.ts:162-269`, `src/galerie.ts:210-235`, `src/galerie.ts:253-324`, `src/galerie.ts:722-763`, `src/main.ts:13730-13783`
- **Preuve et chemin d'exécution :** toute chaîne `base` non vide est acceptée. `indexedDB.open(name, DB_VERSION)` déclenche `onupgradeneeded` et crée les stores si la base n'existe pas, sans distinguer ouverture et création. Au démarrage, un index illisible replie vers `BASE_DEFAUT` et un identifiant courant invalide vers la première entrée ouvrable. Après une bascule réussie, l'échec d'enregistrement de la nouvelle cible courante est seulement journalisé tandis que l'UI annonce le succès.
- **Impact concret :** faux document vide, réouverture d'un autre dessin au prochain démarrage, ou divergence durable entre document actif et catalogue.
- **Correction proposée :** séparer `openExisting` de `createFresh` ; vérifier explicitement l'existence et un manifeste de base ; afficher le mode dégradé avant toute mutation ; faire du changement de document et de la mise à jour de `courant` une transaction métier journalisée et récupérable.
- **Niveau de confiance :** élevé.

### ID-05 — Des enregistrements IndexedDB bruts sont appliqués après démontage du document courant

- **Severity :** high
- **Statut :** risque
- **Fichier:ligne :** `src/persist.ts:223-269`, `src/main.ts:10765-10846`, `src/main.ts:11572-11693`, `src/main.ts:13743-13783`
- **Preuve et chemin d'exécution :** les valeurs des stores sont converties par assertions TypeScript en `SavedStroke` et structures de méta, sans validation runtime complète. Une fois la base cible ouverte, `changerBaseDocument()` vide le document puis appelle `appliquerBase()`. Des nombres non finis, champs absents ou formes incompatibles peuvent donc atteindre `addStroke()` et les restaurations après fermeture de l'ancienne base.
- **Impact concret :** exception ou géométrie invalide pendant l'application, session sans document courant cohérent et persistance potentiellement désactivée si la tentative de retour échoue. Le déclencheur suppose une base locale corrompue ou écrite par une autre version/script.
- **Correction proposée :** parser toute la cible dans un modèle validé et borné avant de fermer l'ancienne base ; ne muter qu'après validation complète ; conserver une compensation explicite et remettre l'ancienne base en service sur toute erreur d'application.
- **Niveau de confiance :** élevé sur le chemin ; moyen sur la fréquence réelle du déclencheur.

### ID-06 — L'intégrité `.encre` est facultative et ne couvre pas le manifeste

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/encre.ts:126`, `src/encre.ts:290`, `src/encre.ts:433-444`, `src/main.ts:13614-13650`
- **Preuve et chemin d'exécution :** le writer v1 émet `pointsFnv`, mais le reader accepte son absence avec un avertissement. Lorsqu'elle est présente, l'empreinte ne couvre que la région binaire des points ; origines, brosses, couleurs, calques, visibilité et caméra restent hors contrôle. Le document accepté atteint ensuite le remplacement.
- **Impact concret :** un fichier tronqué/reconstruit par un writer défectueux ou dont le manifeste a été altéré peut restaurer un dessin différent tout en étant traité comme importable. Cela concerne l'intégrité accidentelle, pas l'authenticité contre un attaquant capable de recalculer le fichier.
- **Correction proposée :** rendre l'empreinte obligatoire pour les versions qui la spécifient et couvrir une sérialisation canonique du manifeste plus la zone binaire avec SHA-256. N'annoncer aucune authenticité sans signature ou MAC et gestion de clef.
- **Niveau de confiance :** très élevé.

### ID-07 — Un import `.encre` réparé avec perte remplace le document avant présentation des avertissements

- **Severity :** high
- **Statut :** confirmé
- **Fichier:ligne :** `src/encre.ts:349-352`, `src/encre.ts:393-396`, `src/encre.ts:427-485`, `src/encre.ts:488-585`, `src/main.ts:13447-13520`, `src/main.ts:13650-13660`
- **Preuve et chemin d'exécution :** une version absente ou invalide devient implicitement `0` sans parseur v0 distinct. Des traits/calques invalides sont ignorés ou remplacés par des valeurs par défaut ; gomme, calque, origine, zoom, couleur et alpha peuvent être réparés. `remplacerDocument()` s'exécute avant le toast et avant que les avertissements, relégués à la console, soient visibles. Le résultat final reste `ok: true`.
- **Impact concret :** disparition ou transformation silencieuse de traits, révélation de calques et persistance du résultat dégradé. La copie de sécurité préalable protège le document sortant, mais pas la fidélité du fichier entrant ni la compréhension de l'utilisateur.
- **Correction proposée :** versions explicitement supportées seulement ; validation exhaustive de chaque entrée ; résultat `exact | repaired | lossy | rejected` ; prévisualisation du bilan et confirmation obligatoire avant tout remplacement `lossy`.
- **Niveau de confiance :** très élevé.

## 4. Findings medium/low consolidés

### ID-08 — L'import `.encre` n'a aucun plafond de taille ou de décompression

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:13678-13680`, `src/encre.ts:228-239`, `src/encre.ts:380-386`, `src/encre.ts:447-604`
- **Preuve et chemin d'exécution :** `File.arrayBuffer()` matérialise le fichier complet ; `gunzip()` matérialise ensuite toute la sortie via `Response.arrayBuffer()` avant validation. Aucun budget ne borne octets compressés/décompressés, manifeste, traits, calques, groupes, masques ou points.
- **Impact concret :** un gzip fortement expansif ou des collections excessives peuvent bloquer l'onglet ou épuiser sa mémoire. L'utilisateur doit choisir ou déposer le fichier.
- **Correction proposée :** limite sur `File.size`, décompression en flux avec compteur et annulation, plafonds par collection et budget global de points/octets.
- **Niveau de confiance :** très élevé.

### ID-09 — La géométrie et les brosses importées acceptent des nombres hors domaine

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/encre.ts:449-484`, `src/main.ts:10782-10843`, `src/main.ts:13458-13465`
- **Preuve et chemin d'exécution :** les flottants binaires ne sont pas vérifiés par `Number.isFinite`. Une brosse est admise lorsque `typeof size === 'number'`, ce qui accepte `NaN`/`Infinity`, et `drawZoom` n'a pas de domaine métier strict. Ces valeurs atteignent les calculs de bornes et l'index spatial.
- **Impact concret :** traits non rendables, bornes infinies, index spatial incohérent ou erreur GPU dépendante du navigateur.
- **Correction proposée :** validation finie et bornée de chaque coordonnée, pression, taille, zoom et champ de brosse avant construction du document.
- **Niveau de confiance :** élevé.

### ID-10 — Un hash partagé peut imposer une caméra extrême

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/reperes.ts:477-505`, `src/main.ts:12519-12545`, `src/main.ts:14942-14955`
- **Preuve et chemin d'exécution :** le parseur du hash exige seulement des nombres finis et `z > 0`. Il n'applique ni les bornes normales de zoom ni un domaine raisonnable pour `x/y/angle`, puis l'hôte écrit directement la caméra. Des coordonnées extrêmes peuvent déclencher le rebasage qui parcourt les traits et les marque sales.
- **Impact concret :** gel proportionnel à la taille du dessin, perte de précision et réécriture massive après ouverture d'un lien construit.
- **Correction proposée :** appliquer les mêmes bornes et normalisations que les commandes de caméra, refuser les poses extrêmes et demander confirmation avant un rebasage exceptionnel.
- **Niveau de confiance :** élevé.

### ID-11 — `window.__encre` expose l'état vivant et les commandes de sabotage dans le build normal

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:15680-15705`, `src/main.ts:15948`, `src/main.ts:16469-16518`, `src/main.ts:16739`, `package.json:8`
- **Preuve et chemin d'exécution :** le hook est installé sans garde `import.meta.env.DEV` et le build standard compile le même point d'entrée. Il rend accessibles caméra, traits, historique, calques, commandes de sabotage et contenus d'import/export en base64.
- **Impact concret :** tout JavaScript same-origin, une extension ou la console peut contourner les invariants, lire le dessin en mémoire ou activer des erreurs de banc. Aucun vecteur d'injection same-origin indépendant n'est démontré dans ce dépôt.
- **Correction proposée :** build diagnostic séparé ; supprimer le hook du build public ou limiter un opt-in local à des snapshots gelés et non sensibles.
- **Niveau de confiance :** très élevé.

### ID-12 — Les paramètres URL de banc restent actifs et se propagent dans les liens

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `src/main.ts:523`, `src/main.ts:1010-1012`, `src/main.ts:11501-11511`, `src/main.ts:11676-11682`, `src/seed.ts:27-29`, `src/reperes.ts:458`, `src/reperes.ts:463`
- **Preuve et chemin d'exécution :** `legacy` et `compact` sont activés par présence, même avec la valeur `false`. `seed` accepte jusqu'à un million et désactive la persistance ; une valeur fractionnaire atteint `new Array(count)`. Les liens de repères recopient `location.search`.
- **Impact concret :** boot impossible, charge synchrone massive, persistance désactivée sans intention claire et propagation du mode de banc à un destinataire.
- **Correction proposée :** parser central strict, valeurs explicites et bornées, options absentes du build public, suppression des paramètres diagnostics dans les liens partagés.
- **Niveau de confiance :** très élevé.

### ID-13 — Les budgets des images, repères, vignettes et polices sont incomplets

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `src/reference.ts:185-202`, `src/reference.ts:205-240`, `src/reperes.ts:154-238`, `src/reperes.ts:710-726`, `src/texte.ts:351-397`, `src/galerie.ts:216-220`, `src/galerie.ts:271-275`, `src/galerie.ts:531-534`
- **Preuve et chemin d'exécution :** l'image est décodée par `createImageBitmap` avant réduction à 2048 px ; repères et avertissements n'ont pas de cardinalité globale et leur normalisation contient des parcours imbriqués ; une police est entièrement chargée avant analyse ; la galerie charge toutes les entrées et conserve les vignettes data-URL. Des gardes existent — MIME image, réduction texture, limites internes du parseur de police — mais pas de budget total de session.
- **Impact concret :** pic mémoire au décodage, blocage CPU ou accumulation mémoire sur une entrée locale volumineuse ou une longue session.
- **Correction proposée :** plafonds d'octets et de pixels avant décodage, quotas par document/session, pagination de galerie, bornes repères/avertissements et annulation des analyses dépassant leur budget.
- **Niveau de confiance :** élevé sur les limites absentes ; moyen sur les seuils de panne, non mesurés en lecture seule.

### ID-14 — Certains champs de repères invalides sont remplacés sans avertissement

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `src/reperes.ts:142-145`, `src/reperes.ts:164-171`, `src/reperes.ts:192-200`
- **Preuve et chemin d'exécution :** nom, zoom, angle, date et état replié utilisent des sentinelles ou valeurs par défaut, contrairement au contrat documentaire selon lequel un champ douteux doit être signalé.
- **Impact concret :** nom, pose ou présentation d'un repère peuvent changer sans diagnostic ; le dessin lui-même n'est pas altéré.
- **Correction proposée :** diagnostic par champ et refus du repère lorsque sa pose ne peut pas être reconstruite fidèlement.
- **Niveau de confiance :** élevé.

### ID-15 — La politique CSP et les en-têtes de déploiement ne sont pas démontrables dans le dépôt

- **Severity :** low
- **Statut :** gap de validation
- **Fichier:ligne :** `index.html:3613-3627`, `vite.config.ts:1-22`
- **Preuve et chemin d'exécution :** aucun manifeste d'hébergement ni configuration d'en-têtes n'est suivi. `index.html` contient du style et un script inline, qui imposeraient nonce, hash ou externalisation avec une CSP stricte. Un hébergeur peut toutefois ajouter ces en-têtes hors dépôt.
- **Impact concret :** impossible d'affirmer en lecture seule que le build déployé limite les scripts same-origin ou le framing ; ce n'est pas la preuve d'une CSP absente en production.
- **Correction proposée :** versionner la politique de déploiement, vérifier CSP/`frame-ancestors`/`nosniff` sur l'artefact servi, et adapter les blocs inline.
- **Niveau de confiance :** élevé sur le gap, faible sur l'état réel du déploiement.

## 5. Défauts recherchés mais non trouvés

- **Secrets et identifiants :** aucun mot de passe, token, clef API, compte administrateur ou secret de repli détecté dans les fichiers suivis.
- **Authentification/autorisation :** aucune surface serveur, session, rôle ou middleware d'autorisation n'existe dans cette application frontend locale ; les catégories « admin par défaut » et « auth désactivée » ne s'appliquent pas.
- **Cryptographie :** FNV-1a sert de checksum de durabilité, pas de primitive de sécurité. Il ne doit pas être présenté comme « crypto faible ». Aucune clef, IV, nonce, signature ou chiffrement applicatif n'est utilisé.
- **Réseau et confidentialité :** aucun script distant, formulaire, iframe ou exfiltration du document n'est visible. Le seul `fetch` applicatif observé charge une fonte packagée same-origin dans `src/texte.ts:304`. L'affirmation « 100 % local » de `index.html:4188-4190` est cohérente avec ce code.
- **DOM/export :** aucun `eval`, `Function` ou insertion `innerHTML` contrôlée n'a été trouvé. SVG et PDF sont des sorties générées ; les chaînes y sont échappées et les exports ont des budgets propres.
- **Serveur de développement :** les scripts de `package.json` n'ajoutent pas `--host` ; Vite n'est donc pas explicitement exposé au réseau par défaut.
- **Lockfile :** les résolutions inspectées sont en HTTPS avec intégrité. Les seuls paquets marqués avec script d'installation sont `esbuild` et `fsevents`, cohérents avec leur fonctionnement ; aucun lifecycle script racine n'est déclaré.

## 6. Couverture réellement démontrée

- Inventaire des **116 fichiers suivis** au snapshot indiqué.
- Lecture ciblée des chemins d'initialisation, de persistance, de galerie, d'import/export, de caméra/hash, d'images, de fontes, de repères et des hooks diagnostics.
- Inspection de `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts` et `index.html`.
- Recherches transversales sur secrets/credentials, variables d'environnement, auth, CORS, appels réseau, scripts distants, API DOM dangereuses, paramètres URL, hooks globaux, IndexedDB/localStorage, compression et limites de taille.
- Comparaison des affirmations actives de `CLAUDE.md` et `docs/protocole-modif.md` avec le code : les bancs `__encre`/`seed`/`legacy` y sont documentés, mais les commentaires « hook de dev » et « hors production » ne correspondent pas à leur inclusion inconditionnelle dans le bundle normal.
- Recoupement indépendant par trois reviewers spécialisés, puis déduplication et relecture des chemins retenus par le lead.

## 7. Angles non vérifiables en lecture seule

- En-têtes effectivement servis par l'hébergeur, isolation d'origine et politique CSP réelle.
- CVE actuelles, paquets compromis, provenance de registre et réputation des mainteneurs : aucune consultation réseau ni scanner n'était autorisé.
- Seuils réels de mémoire, durée de décompression, comportement GPU et réactivité selon navigateur/matériel.
- Ordonnancement exact de `deleteDatabase` entre plusieurs onglets, quota IndexedDB et reprise après crash ; le défaut de protocole est visible dans le code, mais aucun scénario navigateur n'a été exécuté.
- Compatibilité de fichiers `.encre` historiques réels et éventuel contrat v0 externe non suivi dans le dépôt.
- Extensions navigateur, scripts injectés par l'hébergement ou autres acteurs same-origin absents du code audité.

## 8. Recommandation et ordre de correction

### Verdict

**NO-GO** pour une diffusion qui présente autosauvegarde, galerie et import `.encre` comme fiables.

### Conditions minimales

1. Rendre les commits IndexedDB observables, retentables et bloquants pour les transitions de document.
2. Afficher sans ambiguïté le mode volatil et fournir une sortie de secours avant de laisser l'utilisateur travailler.
3. Journaliser et réconcilier création, changement et suppression de document ; distinguer ouverture d'une base existante de création.
4. Valider une cible IndexedDB complète avant démontage du document actif.
5. Rendre le format `.encre` strict, borné et transactionnel ; distinguer exact, réparé et lossy avant remplacement.
6. Borner hash, query string et ressources locales ; retirer hooks et modes de banc du build public.

Après ces corrections, les validations dynamiques prioritaires seraient : abort/quota IndexedDB, suppression bloquée multi-onglets, corpus `.encre` malformé/bombes gzip, hash extrême, image à dimensions massives et longue session de galerie.

## 9. Annexe — rapports individuels

### T1 — Configuration, modes production et dépendances

- **Périmètre :** `package*.json`, TypeScript/Vite, HTML, surfaces globales, paramètres URL, réseau et scripts.
- **Findings transmis :** hook `window.__encre` et modes URL de banc actifs dans le build normal.
- **Gaps transmis :** CSP/en-têtes externes et vulnérabilités de dépendances impossibles à confirmer hors ligne.
- **Non-findings transmis :** pas de secrets, auth, scripts distants, `eval`, exposition Vite par `--host` ou lifecycle racine suspect.

### T2 — Persistance et galerie

- **Périmètre :** `src/persist.ts`, `src/galerie.ts` et transitions dans `src/main.ts`.
- **Findings transmis :** faux succès des transactions, boot volatil, ouverture-création permissive, repli de catalogue, mise à jour `courant` masquée, suppression tardive et ordre base/index non atomique.
- **Risque transmis :** données IndexedDB brutes appliquées après fermeture de la base précédente.
- **Faux positifs retirés après recoupement :** écriture d'index sans handle déjà gardée ; copie de sécurité de bascule refusée annule bien l'opération ; adoption initiale d'un index vide est intentionnelle.

### T3 — Imports et entrées locales

- **Périmètre :** `src/encre.ts`, références image, fontes, repères et points d'application dans `src/main.ts`.
- **Findings transmis :** checksum facultatif/incomplet, réparation destructive avant avertissement, version implicite, absence de budgets, nombres non finis, décodage image avant plafond et repères non bornés.
- **Non-findings transmis :** version future refusée, checksum présent mais incorrect fatal, magie/troncature/JSON structurel refusés, copie de sécurité créée avant remplacement, erreurs image/police capturées.

### Consolidation du lead

- Les variantes d'une même cause ont été regroupées dans ID-01 à ID-15.
- Les sévérités reflètent le modèle local et l'interaction nécessaire ; l'absence d'un vecteur distant autonome empêche de classer les problèmes de disponibilité en critical.
- Les constats de sécurité ont été séparés des défauts de durabilité et des simples gaps de validation.
- Aucune correction n'a été appliquée au code.
