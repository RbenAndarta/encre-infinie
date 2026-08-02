# Rapport de risque supply-chain — Endless Paper

---

## Metadata

- **Scan Date**: 2026-08-02 12:00:46 CEST
- **Project**: Encre Infinie / Endless Paper
- **Repository**: `/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper`
- **Snapshot**: `22007235c0306ce41214b0ef97e88da4ce88e8b4`
- **Repositories Scanned**: 0 dépôt de dépendance interrogé — réseau et `gh` volontairement exclus
- **Total Dependencies**: 4 directes ; 77 entrées verrouillées hors racine
- **Scan Duration**: non chronométrée, analyse statique locale
- **Manifests**: `package.json` et `package-lock.json` ; aucun autre gestionnaire de dépendances suivi
- **Mode**: lecture seule du code et du lockfile ; seul ce rapport a été créé
- **Not Run**: installation, `npm audit`, build, test, serveur, navigateur, scanner, cache ou réseau
- **Evidence Excluded**: `node_modules/`, caches et artefacts locaux ; aucun finding du rapport n'en dépend
- **Working Tree**: blobs du HEAD audités ; les modifications préexistantes hors `codex-review/` ont été exclues et préservées

---

## Executive Summary

**Verdict de cette passe supply-chain : GO-WITH-CONDITIONS.** Aucune dépendance compromise, vulnérabilité connue, provenance anormale ou résolution non intègre n'est démontrée par les artefacts locaux. Aucun finding critical ou high n'est confirmé.

Ce verdict ne remplace pas le `no-go` fonctionnel des rapports précédents : il signifie seulement que le manifeste et le lockfile ne montrent pas de blocker supply-chain local. La conclusion reste limitée, car cinq des six critères principaux du skill exigent des données externes que le dépôt ne contient pas.

La surface observée est compacte :

| Branche | Directes | Résolutions exactes | Surface transitive |
|---|---|---|---|
| Runtime | `perfect-freehand ^1.2.2`, `pixi.js ^8.19.0` | `perfect-freehand 1.2.3`, `pixi.js 8.19.0` | 11 transitives, soit 13 paquets production |
| Build/dev | `typescript ^5.7.3`, `vite ^6.1.0` | `typescript 5.9.3`, `vite 6.4.3` | 62 transitives, soit 64 paquets dev |
| Optionnelles | — | 26 variantes esbuild, 25 variantes Rollup, `fsevents 2.3.3` | 52 entrées dev-optionnelles ; une installation ne sélectionne que les plateformes compatibles |

Contrôles positifs recoupés :

| Contrôle | Résultat démontré |
|---|---|
| Synchronisation manifeste/lock | nom, version et quatre dépendances identiques entre `package.json:2-17` et `package-lock.json:2-17` |
| Origine | 77/77 résolutions en HTTPS, exclusivement `registry.npmjs.org` |
| Intégrité | 77/77 SRI `sha512` syntaxiquement valides ; aucune entrée sans digest |
| Spécifications atypiques | aucune dépendance `git`, `file`, `link`, `workspace`, SSH, URL directe ou registre alternatif |
| Graphe | 80 arêtes résolues, profondeur maximale 3, aucun orphelin, cycle, sous-arbre imbriqué ou conflit de version |
| Lifecycle | aucun script lifecycle racine ; deux paquets seulement portent `hasInstallScript` |
| Paquets additionnels | aucun sous-module, binaire suivi ou dépendance Python tierce ; le script Python suivi n'utilise que la bibliothèque standard |
| Publication accidentelle | `private: true` dans `package.json:3` |

**SC-01 — Deux dépendances peuvent exécuter du code pendant l'installation**

- **Severity :** medium
- **Statut :** risque — surface confirmée, compromission non démontrée
- **Fichier:ligne :** `package-lock.json:851-892`, `package-lock.json:917-930`, `package-lock.json:1154-1179`
- **Preuve et chemin d'exécution :** `vite 6.4.3` dépend d'`esbuild 0.25.12`. `esbuild` et l'optionnel macOS `fsevents 2.3.3` sont les deux seules entrées marquées `hasInstallScript: true`. Une installation npm autorisant les lifecycle scripts exécute leur code avant le build. Le lockfile ne contient ni le nom ni le corps de ces scripts.
- **Impact concret :** si l'un de ces tarballs ou comptes de publication était compromis, du code s'exécuterait avec les droits du développeur ou du runner CI, avant même la compilation. Aucun signal local n'indique qu'une telle compromission existe actuellement.
- **Correction proposée :** installation via `npm ci` dans un builder isolé, sans secret et à sortie réseau contrôlée ; politique explicite d'allowlist des lifecycle scripts ; valider le fonctionnement d'esbuild avant tout `--ignore-scripts`.
- **Niveau de confiance :** très élevé sur la surface ; indéterminé sur l'innocuité des scripts, absents du périmètre autorisé.

**SC-02 — Le lockfile étend la confiance à 52 paquets natifs optionnels**

- **Severity :** medium
- **Statut :** risque
- **Fichier:ligne :** `package-lock.json:19-460`, `package-lock.json:864-890`, `package-lock.json:467-816`, `package-lock.json:1075-1101`
- **Preuve et chemin d'exécution :** esbuild référence 26 variantes `@esbuild/*` exactement en `0.25.12` ; Rollup référence 25 variantes `@rollup/*` exactement en `4.62.2` ; `fsevents` complète la surface. Les contraintes `os`/`cpu` limitent l'installation réelle à la plateforme compatible.
- **Impact concret :** une attaque peut cibler une architecture ou un OS précis et ne se manifester que sur certains postes ou runners. Les 52 paquets ne sont pas tous exécutés sur une machine donnée, ce qui écarte le faux positif d'une exposition simultanée.
- **Correction proposée :** fixer les images et plateformes de build, inventorier les paquets effectivement sélectionnés par plateforme et produire ultérieurement un SBOM de l'environnement réel. Ne pas utiliser `--omit=optional` sans solution de remplacement testée pour les binaires requis.
- **Niveau de confiance :** élevé sur le graphe ; moyen sur l'exposition réelle, non inspectée par plateforme.

**SC-03 — Les versions de Node et npm ne sont pas imposées par le dépôt**

- **Severity :** medium
- **Statut :** confirmé
- **Fichier:ligne :** `package.json:1-18`, `package-lock.json:4`, `package-lock.json:861-863`, `package-lock.json:1071-1074`, `package-lock.json:1171-1173`
- **Preuve et chemin d'exécution :** le projet ne déclare ni `engines` ni `packageManager` et ne suit ni `.nvmrc`, ni `.node-version`, ni `.npmrc`, ni workflow CI. Pourtant esbuild et Rollup demandent Node 18+, Rollup npm 8+, et Vite accepte `^18 || ^20 || >=22`.
- **Impact concret :** deux développeurs peuvent interpréter le même lockfile avec des versions différentes de Node/npm, notamment pour scripts, peers et paquets optionnels ; une version Node non couverte par Vite peut être utilisée sans garde projet.
- **Correction proposée :** déclarer les versions Node/npm validées, ajouter `packageManager: "npm@<version exacte>"`, imposer `npm ci` en CI et vérifier que l'installation ne modifie pas le lockfile.
- **Niveau de confiance :** très élevé.

**SC-04 — Le build n'est pas reproductible bit pour bit**

- **Severity :** low
- **Statut :** confirmé
- **Fichier:ligne :** `package.json:6-9`, `vite.config.ts:1-20`
- **Preuve et chemin d'exécution :** le build lance `tsc` puis Vite ; la configuration exécute `git rev-parse` avec des arguments constants et incorpore `new Date().toLocaleString()`. Il ne s'agit pas d'une injection shell, mais deux builds du même commit peuvent différer.
- **Impact concret :** comparaison d'artefacts et attestation reproductible plus difficiles ; le builder dépend aussi de la présence de Git.
- **Correction proposée :** fournir commit et timestamp depuis un environnement CI contrôlé, avec une valeur reproductible telle que `SOURCE_DATE_EPOCH`, puis documenter la recette de build.
- **Niveau de confiance :** très élevé.

**SC-05 — La santé externe des dépendances reste non évaluée**

- **Severity :** medium
- **Statut :** gap de validation
- **Fichier:ligne :** `package-lock.json:1-1226`
- **Preuve et chemin d'exécution :** le lockfile encode versions, URLs, intégrités et quelques métadonnées, mais pas la liste actuelle des mainteneurs, l'activité Git, l'archivage, les téléchargements, les advisories/CVE, la politique de sécurité ni les attestations de provenance npm. Le réseau et `gh` étaient interdits.
- **Impact concret :** impossible d'exclure une reprise de compte, un paquet abandonné, un CVE publié après le lock ou l'absence de canal de signalement. Les zéros de ce rapport ne doivent donc pas être lus comme « aucune vulnérabilité connue ».
- **Correction proposée :** dans une passe séparée et explicitement autorisée au réseau, interroger les dépôts et advisories pour les quatre directes, les deux paquets à lifecycle et la chaîne de parseurs transitive de Pixi ; conserver les résultats datés.
- **Niveau de confiance :** très élevé sur le gap.

### Counts by Risk Factor

| Risk Factor | Dependencies | Total |
|-------------|--------------|-------|
| Mainteneur unique/petite équipe | Non vérifiable hors ligne | N/V |
| Non maintenu/archivé | Non vérifiable hors ligne | N/V |
| Faible popularité | Non vérifiable hors ligne | N/V |
| Fonction à risque — code d'installation | `esbuild`, `fsevents` | 2 |
| Fonction à risque — parseurs transitifs à valider | `@xmldom/xmldom`, `gifuct-js`, `js-binary-schema-parser`, `parse-svg-path` via `pixi.js` | 5 candidats, portée runtime non démontrée |
| CVE high/critical passés ou actuels | Non vérifiable hors ligne | N/V |
| Contact sécurité absent | Non vérifiable hors ligne | N/V |
| **Total local vérifié** | **`esbuild`, `fsevents`** | **2 dépendances distinctes** |

### High-Risk Dependencies

Selon la définition large du skill, les dépendances portant au moins une fonction à risque sont inscrites ci-dessous. Aucune ne cumule deux facteurs localement vérifiés, et aucune compromission n'est démontrée.

| Dependency Name | Risk Factors | Notes | Suggested Alternative |
|-----------------|--------------|-------|-----------------------|
| `esbuild 0.25.12` | Lifecycle d'installation ; binaire natif par plateforme | Dev-only via Vite, mais exécuté avant et pendant le build. Provenance, mainteneurs et CVE non vérifiés. | **Aucun remplacement drop-in justifié hors ligne** — conserver si nécessaire, isoler l'installation et autoriser explicitement le hook revu. |
| `fsevents 2.3.3` | Lifecycle d'installation ; composant natif optionnel Darwin | Dev-only et optionnel ; sélectionné sur macOS. Provenance, mainteneurs et CVE non vérifiés. | **Omission optionnelle contrôlée** — l'omettre sur les builders qui n'ont pas besoin du watcher natif, après validation du fallback. |

## Suggested Alternatives

Le dépôt seul ne démontre pas qu'un remplacement serait plus maintenu, plus populaire ou plus sûr ; recommander un autre package comme vérité actuelle serait spéculatif. Les alternatives opérationnelles retenues sont donc :

- **Pour esbuild :** pas de substitution immédiate ; builder isolé, `npm ci`, allowlist de scripts et environnement sans secrets.
- **Pour fsevents :** ne pas l'installer sur les plateformes non-Darwin ; envisager l'omission sur les builders statiques après test explicite.
- **Pour les variantes esbuild/Rollup :** images de build fixées et inventaire par OS/architecture, plutôt qu'une suppression globale des dépendances optionnelles.
- **Pour la chaîne Pixi :** l'application importe l'API racine `pixi.js` dans `src/main.ts:1-13` mais son chemin d'image utilisateur passe par `createImageBitmap` dans `src/reference.ts:185-202`. Une analyse de bundle ultérieure devra confirmer si les parseurs GIF/XML/SVG transitifs sont réellement livrés ; s'ils sont absents ou inatteignables, ne pas les classer comme exposition runtime.
- **Pour la reproductibilité :** épingler Node/npm, employer `npm ci`, rendre le build déterministe et conserver le lockfile inchangé.
- **Pour compléter le skill :** une passe réseau séparée devra vérifier mainteneurs, activité, popularité, CVE, `SECURITY.md` et provenance. Elle n'a pas été exécutée ici.

## Report Generated By

Supply Chain Risk Auditor Skill

Analyse locale recoupée sur dépendances directes, toolchain transitive et hygiène du lockfile

Generated: 2026-08-02 12:00:46 CEST

Code applicatif modifié : non
