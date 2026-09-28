# Sûreté du disque — plan d'implémentation (étape 1 de `docs/plan-v1-testeurs.md`)

> **Pour les agents :** SOUS-SKILL REQUIS : superpowers:subagent-driven-development (un
> implémenteur `implementeur-canvas` par tâche, garde `hot-path-guard` BLOQUANTE avant chaque
> commit, relue par l'orchestrateur). Cases `- [ ]` pour le suivi.

**But :** plus aucune façon de perdre du travail sans que Reda le voie — fermeture d'onglet,
éviction du navigateur, compaction ratée, gomme dans un repère profond, suppression depuis
un autre onglet.

**Architecture :** cinq correctifs courts et indépendants, chacun avec son cas de banc ROUGE
sur HEAD puis VERT, un commit par tâche. Aucun ne touche le chemin pointeur→pixel : ce sont
des écouteurs de cycle de vie, des gardes d'écriture et un refus au relâché de la gomme.

**Stack :** Vite + TypeScript strict, PixiJS v8, IndexedDB, Web Locks ; bancs Playwright
(`playwright-core` + Chrome système) contre `npm run dev` sur http://localhost:5173.

**Spec :** revue en équipe du 28/09 (mémoire `encre-revue-equipe-2026-09-28`), constats
vérifiés au code par l'orchestrateur ; feuille de route `docs/plan-v1-testeurs.md`.

## Contraintes globales

- Branche `vague10-theme`. **JAMAIS de merge sur `main`.** Un commit par tâche, message en français.
- `docs/protocole-modif.md` à la lettre : auto-checklist des 6 classes, `hot-path-guard`
  BLOQUANT (prompt-type du §4) avant chaque commit touchant `src/`, banc joué et chiffré.
- Rien dans le chemin pointeur→pixel, rien par frame.
- Leçon n°11 : tout `let` de module est DÉCLARÉ au-dessus de son premier lecteur (le bloc
  de démarrage s'exécute à l'évaluation du module).
- Les bancs tournent SANS `?seed=` (la persistance y est coupée) : contexte Playwright à
  IndexedDB vierge, le document de Reda n'est jamais touché. Ne JAMAIS `pkill -f serveur/mcp.js`.
- Taille : mesurer le gzip du chunk principal à la tâche 6. Référence 369,51 ko, plafond
  369,80. Un dépassement causé par ces correctifs est ACCEPTÉ et écrit (sûreté > taille) ;
  la décision de fond sur le budget est à l'étape 3.
- Commentaires : l'invariant et le pourquoi en 3 à 8 lignes, pas de récit ; leçon = 5 lignes max.

---

### Tâche 1 : écrire sur le disque quand l'onglet se ferme ou passe en arrière-plan

**Constat :** seuls `prefs.ts:1040` et `tools.ts:2522` écoutent `pagehide` ; la file débouncée
du document (800 ms, plafond 5 s) n'est vidée que par la bascule de Galerie
(`main.ts:23022`). Un ⌘W/⌘R juste après un trait perd ce trait. Défense en profondeur :
`flush()` (`persist.ts:1137`) ne teste pas `enabled`.

**Fichiers :**
- Modifier : `src/persist.ts` (classe `Persistence` : nouvelle méthode `ecrireMaintenant`, garde dans `flush`)
- Modifier : `src/main.ts` (deux écouteurs, juste après la construction de `persist`, ~ligne 19650, avant le bloc `{ const params = … seed … }`)
- Créer : `bancs/banc-surete-disque.mjs` (§1) ; Modifier : `package.json` (script `banc:surete`)

**Interfaces :**
- Produit : `Persistence.ecrireMaintenant(): void` — vide la file TOUT DE SUITE, sans promesse ni annonce.

- [ ] **Étape 1 : écrire le banc (§1), rouge attendu**

Créer `bancs/banc-surete-disque.mjs`. Recopier depuis `bancs/banc-pannes-persistance.mjs` les
aides `ouvrirPersistant` (sans `INSTRUMENT`, ou avec un `INSTRUMENT` vide `() => { window.__m = {} }`),
`doc`, `tracer`, `relire`, et l'en-tête d'imports (`chromium`, `frame`, `jouer`, `CHROME`, `BASE`).
Puis :

```js
/** Nombre d'enregistrements VIVANTS lus DIRECTEMENT sur le disque, par une
 * seconde connexion — l'oracle qui ne dépend pas de la mémoire de la page. */
const vivantsSurDisque = (page, base) =>
  page.evaluate(
    (b) =>
      new Promise((res, rej) => {
        const req = indexedDB.open(b)
        req.onsuccess = () => {
          const db = req.result
          const all = db.transaction('strokes', 'readonly').objectStore('strokes').getAll()
          all.onsuccess = () => {
            db.close()
            res(all.result.filter((r) => !r.deleted).length)
          }
          all.onerror = () => rej(all.error)
        }
        req.onerror = () => rej(req.error)
      }),
    base,
  )

await jouer('BANC SÛRETÉ DU DISQUE — rien ne se perd à la fermeture, rien ne s’efface en silence', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ §1a — onglet masqué : la file part AVANT le débounce ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        const base = await s.page.evaluate(() => window.__encre.ecriture().base)
        await tracer(s.page, 3, 200)
        await s.page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
          document.dispatchEvent(new Event('visibilitychange'))
        })
        // 250 ms < 800 ms de débounce : seule l'écriture immédiate peut avoir écrit.
        await s.page.waitForTimeout(250)
        const n = await vivantsSurDisque(s.page, base)
        j.cas('§1a · 3 traits puis onglet masqué : les 3 sont sur le disque AVANT le débounce', '3', String(n), n === 3)
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ §1b — rechargement 100 ms après un trait (⌘R réel) ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        await tracer(s.page, 3, 200)
        await s.page.waitForTimeout(100)
        const apres = await relire(s.page)
        j.cas('§1b · 3 traits puis ⌘R à 100 ms : les 3 sont relus après rechargement', '3 vivants', String(apres.vivants), apres.vivants === 3)
      } finally {
        await s.ctx.close()
      }
    }
    /* ══ contre-preuve — sans masquage ni départ, le débounce tient toujours ══ */
    {
      const s = await ouvrirPersistant(nav)
      try {
        const base = await s.page.evaluate(() => window.__encre.ecriture().base)
        await tracer(s.page, 3, 200)
        await s.page.waitForTimeout(250)
        const n = await vivantsSurDisque(s.page, base)
        j.cas('contre-preuve · onglet VISIBLE : rien d’écrit à 250 ms (le débounce n’a pas été court-circuité)', '0', String(n), n === 0)
      } finally {
        await s.ctx.close()
      }
    }
  } finally {
    await nav.close()
  }
})
```

Ajouter dans `package.json`, à côté de `banc:pannes` : `"banc:surete": "node bancs/banc-surete-disque.mjs",`

- [ ] **Étape 2 : lancer le banc sur HEAD** — `npm run dev` en ARRIÈRE-PLAN, puis
  `npm run banc:surete` (en arrière-plan s'il dépasse 30 s). Attendu : §1a ROUGE (0), §1b
  ROUGE (0), contre-preuve VERTE. Si §1a est déjà vert, s'arrêter et le signaler (prémisse fausse).

- [ ] **Étape 3 : implémenter**

Dans `src/persist.ts`, classe `Persistence`, juste après `flushNow()` :

```ts
  /**
   * ÉCRIRE AVANT DE PARTIR (revue du 28/09) : `visibilitychange` → caché et
   * `pagehide` appellent ceci. Ni promesse ni annonce : la page s'en va peut-être,
   * et une panne déjà constatée a son propre bandeau. `commit()` demande au
   * navigateur de ne pas attendre la fin de la tâche pour valider la transaction.
   */
  ecrireMaintenant(): void {
    if (!this.enabled || this.db === null) return
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    this.premiereMarque = 0
    this.flush()?.commit()
  }
```

Dans `flush()`, remplacer la première ligne :

```ts
    if (!this.db || this.rienAEcrire()) return null
```
par
```ts
    // `enabled` ici aussi (revue du 28/09) : c'est le SEUL passage vers le disque,
    // donc la garde qui couvre les chemins d'écriture qu'on aurait oubliés.
    if (!this.db || !this.enabled || this.rienAEcrire()) return null
```

AVANT de garder cette ligne, lister tous les sites `persist.enabled = false` / `= true` de
`src/main.ts` (19657, 19703, 19924, 22592, 23063, et `passerEnLectureSeule` 6878) et vérifier
qu'aucun ne compte sur un `flush` APRÈS avoir coupé `enabled`. Si l'un en dépend, NE PAS
ajouter la garde et l'écrire dans le compte-rendu.

Dans `src/main.ts`, juste après la fermeture `)))` de `const persist = new Persistence(…)` :

```ts
/**
 * ÉCRIRE AVANT DE PARTIR (revue du 28/09, bloquant n°1). La file débouncée ne
 * partait qu'à la bascule de Galerie : un ⌘W ou ⌘R juste après un trait le
 * perdait. `visibilitychange` (onglet masqué, et aussi avant une fermeture) puis
 * `pagehide` (dernier événement fiable, y compris sur mobile).
 */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') persist.ecrireMaintenant()
})
window.addEventListener('pagehide', () => persist.ecrireMaintenant())
```

- [ ] **Étape 4 : `npx tsc --noEmit` puis `npm run banc:surete`** — attendu : §1a VERT, contre-preuve VERTE.
  §1b : si ROUGE malgré §1a vert, c'est le navigateur qui jette la transaction au
  déchargement — le noter tel quel au compte-rendu (§1a couvre le cas ⌘W/changement
  d'onglet, qui passe par `visibilitychange`), ne PAS le maquiller.

- [ ] **Étape 5 : non-régression** — `npm run banc:pannes`, `npm run banc:ecriture-refusee`,
  `npm run banc:persistance-profonde` (en arrière-plan). Tous aux mêmes chiffres qu'avant.

- [ ] **Étape 6 : garde + commit**

`hot-path-guard` BLOQUANT sur le diff (prompt-type §4 de `docs/protocole-modif.md`), puis :

```bash
git add src/persist.ts src/main.ts bancs/banc-surete-disque.mjs package.json
git commit -m "Persistance — écrire avant de partir : visibilitychange/pagehide vident la file (ecrireMaintenant), garde enabled dans flush ; banc:surete §1"
```

---

### Tâche 2 : demander au navigateur de garder les documents, et le dire

**Constat :** aucun appel à `navigator.storage.persist()` ; sans lui, le navigateur peut
évincer toute l'origine (documents ET copie de secours) sous pression disque ou après une
période sans visite, sans message.

**Fichiers :**
- Modifier : `src/main.ts` (un `let` près de `let lectureSeule`, ~ligne 4065 ; une fonction ;
  un appel avant `installGalerie` ~ligne 23104 ; le champ dans l'hôte de Galerie ; le champ dans la sonde `ecriture()` ~27640)
- Modifier : `src/galerie.ts` (`GalerieHote` ligne 86 ; `rendre()` ligne 854)
- Modifier : `bancs/banc-surete-disque.mjs` (§2)

**Interfaces :**
- Produit : `GalerieHote.stockagePersistant(): boolean | null` (`null` = API absente ou en erreur).
- Produit : sonde `window.__encre.ecriture().stockagePersistant`.

- [ ] **Étape 1 : banc §2, rouge attendu**

Dans `banc-surete-disque.mjs`, avant la fermeture de `jouer`, ajouter :

```js
    /* ══ §2 — le stockage persistant est DEMANDÉ, et un refus se VOIT dans la Galerie ══ */
    for (const accorde of [false, true]) {
      const stub = (ok) => {
        window.__persistAppels = 0
        const st = navigator.storage
        st.persisted = async () => false
        st.persist = async () => {
          window.__persistAppels++
          return ok
        }
      }
      const s = await ouvrirPersistant(nav, { avantBoot: `(${stub})(${accorde})` })
      try {
        await s.page.waitForTimeout(300)
        const etat = await s.page.evaluate(() => ({
          appels: window.__persistAppels,
          persistant: window.__encre.ecriture().stockagePersistant,
        }))
        await s.page.click('#btn-galerie')
        await frame(s.page, 3)
        const note = await s.page.evaluate(() => document.getElementById('gal-note')?.textContent ?? '')
        const alerte = /peut les effacer/i.test(note)
        j.cas(
          `§2 · navigateur qui ${accorde ? 'ACCORDE' : 'REFUSE'} : demande faite, état exposé, Galerie ${accorde ? 'muette' : 'qui prévient'}`,
          `appels ≥ 1, persistant ${accorde}, alerte ${!accorde}`,
          `appels ${etat.appels}, persistant ${etat.persistant}, alerte ${alerte}`,
          etat.appels >= 1 && etat.persistant === accorde && alerte === !accorde,
        )
      } finally {
        await s.ctx.close()
      }
    }
```

(`ouvrirPersistant` accepte `avantBoot` : une chaîne passée à `page.addInitScript` fonctionne.)

- [ ] **Étape 2 : lancer sur HEAD** — attendu : les deux cas §2 ROUGES (appels 0, persistant `undefined`).

- [ ] **Étape 3 : implémenter**

`src/main.ts`, juste sous `let lectureSeule = false` (~4065) :

```ts
/** Le navigateur a-t-il promis de ne pas évincer nos bases ? `null` tant qu'on ne
 * sait pas (API absente, erreur, mode banc). Revue du 28/09. */
let stockagePersistant: boolean | null = null
```

Près des autres fonctions de persistance (au-dessus de `if (persist.enabled) { installGalerie(…`, ~23104) :

```ts
/**
 * DEMANDER À GARDER NOS DOCUMENTS (revue du 28/09, bloquant n°2). Sans cette
 * demande, le navigateur peut évincer toute l'origine — documents ET copie de
 * secours ensemble — s'il manque de place. Un refus n'empêche rien : il se DIT
 * dans la Galerie, qui conseille d'exporter.
 */
async function demanderStockagePersistant(): Promise<void> {
  const st = navigator.storage
  if (st === undefined || typeof st.persist !== 'function') return
  try {
    stockagePersistant = (await st.persisted()) || (await st.persist())
  } catch {
    stockagePersistant = null
  }
}
```

Juste avant `if (persist.enabled) {` qui installe la Galerie :

```ts
if (persist.enabled && !lectureSeule) void demanderStockagePersistant()
```

Dans l'objet passé à `installGalerie({…})`, à côté de `derniereEcriture` :

```ts
    stockagePersistant: () => stockagePersistant,
```

Dans la sonde `ecriture: () => ({ … })` (~27640), ajouter `stockagePersistant,`.

`src/galerie.ts`, dans `GalerieHote` après `traits(): number` :

```ts
  /** Le navigateur a-t-il promis de garder nos bases ? `null` = on ne sait pas. */
  stockagePersistant(): boolean | null
```

Dans `rendre()`, juste après le bloc `if (!indexVivant) { … }` :

```ts
  if (hote?.stockagePersistant() === false) {
    lignes.push(
      "⚠ Ton navigateur n'a pas promis de garder tes documents : s'il manque de place, il peut les effacer. Exporte régulièrement en .encre.",
    )
  }
```

- [ ] **Étape 4 : `npx tsc --noEmit` puis `npm run banc:surete`** — §1 et §2 VERTS.
- [ ] **Étape 5 : non-régression** — `npm run banc:secours` (la Galerie) aux mêmes chiffres.
- [ ] **Étape 6 : garde + commit**

```bash
git add src/main.ts src/galerie.ts bancs/banc-surete-disque.mjs
git commit -m "Persistance — demander au navigateur de garder nos bases (storage.persist), un refus se dit dans la Galerie ; banc:surete §2"
```

---

### Tâche 3 : une compaction qui échoue EN ASYNCHRONE se voit

**Constat :** `compact()` (`persist.ts:966`) ne rattrape que le jet synchrone ; sa transaction
n'a ni `abort` ni `error` écoutés. Un quota plein pendant la réécriture laisse des clés ≥ N
sur le disque, et les ids denses de la session les écrasent ensuite (leçon n°36).

**Fichiers :**
- Modifier : `src/persist.ts` (fin de `compact`)
- Modifier : `bancs/banc-pannes-persistance.mjs` (instrument + §5bis)

- [ ] **Étape 1 : banc §5bis, rouge attendu**

Dans `INSTRUMENT` (le wrapper de `IDBDatabase.prototype.transaction`, à côté du test
`compactJette`), ajouter AVANT le `return origTx.apply(this, a)` :

```js
    if (window.__m.compactAvorte && Array.isArray(a[0]) && a[0].length === 1 && a[0][0] === 'strokes') {
      const tx = origTx.apply(this, a)
      // Les `put` sont mis en file de façon synchrone par `compact` ; l'abandon
      // tombe juste après, EN ASYNCHRONE — le cas d'un quota plein.
      queueMicrotask(() => {
        try {
          tx.abort()
        } catch {
          /* déjà finie */
        }
      })
      return tx
    }
```

Puis, juste après le bloc `§5`, un bloc `§5bis` qui en est la copie (même trou d'ids creusé,
même rechargement), avec `window.__m.compactAvorte = true` au lieu de `compactJette`, et ces cas :

```js
        const b = await bandeau(s.page)
        j.cas(
          '§5bis · une compaction ABANDONNÉE en asynchrone est FATALE et se voit',
          'bandeau visible, « n’est plus sauvegardé »',
          JSON.stringify(b),
          b.visible === true && /n'est plus sauvegardé/i.test(b.texte),
        )
```

- [ ] **Étape 2 : lancer `npm run banc:pannes` sur HEAD** — §5bis ROUGE (aucun bandeau), le reste inchangé.

- [ ] **Étape 3 : implémenter** — à la fin de `compact()`, après
  `if (noeuds !== undefined) tx.objectStore('meta').put(noeuds, 'noeuds')` :

```ts
    // L'échec ASYNCHRONE (quota plein pendant la réécriture) était muet : même
    // conséquence que le jet synchrone ci-dessus, donc même verdict FATAL.
    // `addEventListener`, jamais `tx.onabort =` (voir `flush`).
    const echec = (): void => {
      console.warn('[encre] compaction abandonnée par la base', tx.error)
      this.perteConnexion('la base a abandonné la compaction du chargement', true)
    }
    tx.addEventListener('abort', echec)
    tx.addEventListener('error', echec)
```

(`perteConnexion` est idempotente : `error` puis `abort` ne l'annoncent qu'une fois.)

- [ ] **Étape 4 : `npx tsc --noEmit` puis `npm run banc:pannes`** — tout VERT, §5 inchangé.
- [ ] **Étape 5 : garde + commit**

```bash
git add src/persist.ts bancs/banc-pannes-persistance.mjs
git commit -m "Persistance — une compaction abandonnée en asynchrone est fatale et se voit (abort/error écoutés) ; banc:pannes §5bis"
```

---

### Tâche 4 : la gomme pixel dans un repère profond garde la bande

**Constat :** `planifierGomme` (`main.ts:8195`) interroge `index` (la RACINE, ligne 8284) avec
des coordonnées exprimées dans le nœud de naissance (`wx`, `wy`, `zoomNaissance` issus de
`camera.ecranVersNoeud(fx, fy, ndNe)`, appel ligne 18823). Dès que `camera.node ≠ 0`, elle
trouve 0 candidat (l'aperçu effacé réapparaît au relâché) ou mord un trait de racine sans
rapport. Remède de l'étape 1 : refuser la découpe hors racine → la bande est gardée, et la
bande porte `ndNe`, elle est donc juste. (Viser `indexFor(nd)` proprement = étape 5.)

**Fichiers :**
- Modifier : `src/main.ts` (appel de `planifierGomme`, ~18823)
- Modifier : `bancs/banc-naissance-profonde.mjs` (aide `gommePixel` + cas 7quater)

- [ ] **Étape 1 : banc, rouge attendu**

Sous `gommeAuTrait` (ligne ~295), ajouter :

```js
const TITRE_GOMME_PIXEL = 'Efface au passage, comme un pinceau (façon Procreate)'

/** Choisit la gomme PIXEL par la barre — le geste de l'utilisateur. */
async function gommePixel(page) {
  await choisirOutil(page, 'gomme')
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await page.click(`button[title="${TITRE_GOMME_PIXEL}"]`)
  await page.waitForTimeout(120)
  await page.click('#btn-gomme')
  await page.waitForTimeout(150)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.eraserMode)
}
```

Après le cas `7ter` (le trait profond est revenu par ⌘Z), ajouter :

```js
    // 7quater — la gomme PIXEL, au même endroit, à la même profondeur.
    const bandesAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => s.erase && !s.deleted).length)
    const modePx = await gommePixel(page)
    const obsPx = await tracer(page, cdp, segment(600, CY + 120, 660, CY + 120, 10, 0.9))
    const bilan = await page.evaluate(() => window.__encre.gomme())
    const bandesApres = await page.evaluate(() => window.__encre.strokes.filter((s) => s.erase && !s.deleted).length)
    cas(
      '7quater · la gomme PIXEL dans un repère profond GARDE la bande (elle ne vise pas la racine)',
      'mode pixel · refus « repère profond » · rien matérialisé · une bande de plus',
      obsPx !== null
        ? `OBSTACLE : ${obsPx}`
        : `mode ${modePx} · refus ${bilan.refus} · materialisee ${bilan.materialisee} · candidats ${bilan.candidats} · bandes ${bandesAvant}→${bandesApres}`,
      obsPx === null &&
        modePx === 'pixel' &&
        typeof bilan.refus === 'string' &&
        /repère profond/.test(bilan.refus) &&
        bilan.materialisee === false &&
        bandesApres === bandesAvant + 1,
    )
    await page.keyboard.press('Meta+z')
    await dodo(page, 350)
```

(Si la numérotation ou l'état des cas suivants dépend de ce qui précède, placer 7quater en
dernier cas du bloc 7 et vérifier que les cas suivants restent aux mêmes chiffres.)

- [ ] **Étape 2 : lancer `npm run banc:naissance-profonde` sur HEAD** — 7quater ROUGE
  (`refus null`, ou `materialisee true` avec 0 candidat).

- [ ] **Étape 3 : implémenter** — remplacer l'appel ligne ~18823 :

```ts
      const plan = planifierGomme(pts, liveBrush, wx, wy, zoomNaissance, eraseScope, stack.activeId)
```
par
```ts
      /**
       * HORS RACINE, LA DÉCOUPE EST REFUSÉE (revue du 28/09) : `planifierGomme`
       * interroge l'index de la RACINE, avec des coordonnées du nœud `ndNe`. La
       * bande, elle, naît dans `ndNe` : la garder rend exactement l'aperçu.
       * Viser `indexFor(ndNe)` est le vrai correctif (étape 5 du plan V1).
       */
      const plan: PlanGomme =
        ndNe === 0
          ? planifierGomme(pts, liveBrush, wx, wy, zoomNaissance, eraseScope, stack.activeId)
          : { candidats: 0, mordus: 0, coupes: [], avales: [], refus: 'repère profond (la découpe ne vise encore que la racine)' }
```

- [ ] **Étape 4 : `npx tsc --noEmit` puis `npm run banc:naissance-profonde`** — tout VERT.
- [ ] **Étape 5 : non-régression** — `npm run banc:gomme-destructive` (76/0/6 attendu, inchangé : tous ses cas sont à la racine).
- [ ] **Étape 6 : garde + commit**

```bash
git add src/main.ts bancs/banc-naissance-profonde.mjs
git commit -m "Gomme pixel — hors racine, la découpe est refusée et la bande gardée (planifierGomme visait l'index racine) ; banc:naissance-profonde 7quater"
```

---

### Tâche 5 : la Galerie refuse de supprimer un document ouvert dans un autre onglet

**Priorité : défense.** Le scénario est difficile à atteindre par l'interface (un second
onglet sur le même document passe en lecture seule, et un lecteur n'a pas de Galerie) ;
le correctif est gardé parce qu'il est court et ferme la classe.

**Constat :** `supprimerDoc` (`galerie.ts:1117`) ne refuse que le document courant de SON
onglet. L'autre onglet tient une connexion dont `onversionchange` (`persist.ts:520`) la ferme
elle-même : `deleteDatabase` aboutit, l'autre onglet affiche un faux motif, et ses dernières
secondes non écrites manquent à la copie de secours.

**Fichiers :**
- Modifier : `src/persist.ts` (nouvelle fonction exportée, à côté de `prendreVerrouEcriture` ~1302)
- Modifier : `src/galerie.ts` (`supprimerDoc` scindé : `supprimerDoc` + `detruireDoc`)
- Modifier : `bancs/banc-secours.mjs` (un cas)

**Interfaces :**
- Produit : `sousVerrouEcriture(base: string, fn: () => Promise<void>): Promise<boolean>` —
  `false` (et `fn` jamais lancée) si un autre onglet écrit dans `base`.

- [ ] **Étape 1 : banc, rouge attendu**

Dans `bancs/banc-secours.mjs`, juste après le bloc « UNE SUPPRESSION QUI ÉCHOUE NE TOUCHE PAS
LA RÉSERVE », ajouter (même motif : `documentJetable`, `toastVu`, `etatGalerie`, `aRanger`) :

```js
    /* ══ UN DOCUMENT QU'UN AUTRE ONGLET ÉCRIT NE SE SUPPRIME PAS (revue du 28/09) ══ */
    const galAvantVerrou = await etatGalerie(page)
    const ouvertAilleurs = await documentJetable(page, cdp, TRAITS_BLOQUE, galAvantVerrou.courant, j, 'document ouvert ailleurs')
    aRanger.push(ouvertAilleurs)
    // Ce que fait l'onglet qui l'a ouvert : il tient le VERROU d'écriture (pas une
    // connexion nue — la sienne se ferme d'elle-même sur `versionchange`).
    await page.evaluate((b) => {
      window.__verrouTenu = new Promise((pris) => {
        navigator.locks.request(`encre-ecrivain:${b}`, () => {
          pris(true)
          return new Promise((relache) => {
            window.__relacherVerrou = relache
          })
        })
      })
      return window.__verrouTenu
    }, ouvertAilleurs.base)
    await page.evaluate((id) => window.__encre.galerieOps.supprimer(id), ouvertAilleurs.id)
    await frame(page, 3)
    const galVerrou = await etatGalerie(page)
    const refusVerrou = await toastVu(page)
    j.cas(
      'la suppression d’un document OUVERT DANS UN AUTRE ONGLET est refusée, et le dit',
      'toast « ouvert dans un autre onglet », entrée toujours au catalogue',
      `${refusVerrou.visible ? `« ${refusVerrou.texte} »` : 'aucun toast'} · encore listé ${galVerrou.docs.some((d) => d.id === ouvertAilleurs.id)}`,
      refusVerrou.visible === true &&
        /ouvert dans un autre onglet/i.test(refusVerrou.texte) &&
        galVerrou.docs.some((d) => d.id === ouvertAilleurs.id),
    )
    await page.evaluate(() => window.__relacherVerrou?.())
```

(Si `documentJetable` ou `TRAITS_BLOQUE` portent d'autres noms, reprendre ceux du bloc
précédent, à l'identique.)

- [ ] **Étape 2 : lancer `npm run banc:secours` sur HEAD** — le nouveau cas ROUGE (supprimé, ou toast différent).

- [ ] **Étape 3 : implémenter**

`src/persist.ts`, sous `detientVerrouEcriture` :

```ts
/**
 * DÉTRUIRE UN DOCUMENT SOUS SON VERROU D'ÉCRITURE (revue du 28/09). `fn` ne tourne
 * que si AUCUN onglet n'écrit dans `base`, et le verrou est gardé pendant toute la
 * destruction : personne ne peut l'ouvrir en écriture entre-temps. Sans Web Locks,
 * repli permissif, comme `prendreVerrouEcriture`.
 */
export async function sousVerrouEcriture(base: string, fn: () => Promise<void>): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) {
    await fn()
    return true
  }
  let libre = false
  await navigator.locks.request(`encre-ecrivain:${base}`, { ifAvailable: true }, async (verrou) => {
    if (verrou === null) return
    libre = true
    await fn()
  })
  return libre
}
```

`src/galerie.ts` : ajouter `sousVerrouEcriture` à l'import depuis `./persist`. Scinder
`supprimerDoc` : tout ce qui est aujourd'hui entre `let copiePrise = false` et la fin du
`catch (err) { hote?.toast(\`Suppression impossible — …\`) }` part tel quel (commentaires
compris, AUCUNE ligne changée) dans

```ts
/** Le corps de la suppression, inchangé — appelé SOUS le verrou d'écriture. */
async function detruireDoc(e: DocEntree): Promise<void> {
  let copiePrise = false
  try {
    // … corps actuel, à l'identique …
  } catch (err) {
    hote?.toast(`Suppression impossible — ${err instanceof Error ? err.message : String(err)}`)
  }
}
```

et `supprimerDoc` devient, à partir de `occupe = true` :

```ts
  occupe = true
  rendre()
  try {
    // Base vide = rien à verrouiller (entrée sans base) : chemin d'avant.
    const libre = e.base === '' ? (await detruireDoc(e), true) : await sousVerrouEcriture(e.base, () => detruireDoc(e))
    if (!libre) {
      hote?.toast(`« ${e.nom} » est ouvert dans un autre onglet — ferme-le, puis réessaie`)
    }
  } finally {
    // DANS LE `finally`, donc sur TOUTES les sorties : le cache de la ligne de
    // secours ne doit jamais survivre d'un geste au suivant.
    await relireSecours()
    occupe = false
    rendre()
  }
```

- [ ] **Étape 4 : `npx tsc --noEmit` puis `npm run banc:secours`** — tout VERT, anciens cas aux mêmes chiffres.
- [ ] **Étape 5 : garde + commit**

```bash
git add src/persist.ts src/galerie.ts bancs/banc-secours.mjs
git commit -m "Galerie — refuser de supprimer un document qu'un autre onglet écrit (verrou d'écriture tenu pendant la destruction) ; banc:secours"
```

---

### Tâche 6 : clôture de l'étape

- [ ] `npm run build` (en arrière-plan) : typecheck + build verts. Mesurer le gzip du chunk
  principal ; l'écrire dans le compte-rendu (référence 369,51, plafond 369,80 ; dépassement
  accepté et écrit, décision de budget à l'étape 3).
- [ ] Rejouer ensemble : `banc:surete`, `banc:pannes`, `banc:ecriture-refusee`,
  `banc:persistance-profonde`, `banc:secours`, `banc:naissance-profonde`,
  `banc:gomme-destructive`, `banc:api` — chiffres au compte-rendu.
- [ ] `docs/lecons-erreurs.md` : UNE leçon de 5 lignes max — « un débounce sans vidage au
  départ de la page est une perte programmée ; un verrou qui protège l'écriture doit aussi
  protéger la destruction ».
- [ ] `docs/plan-v1-testeurs.md` : étape 1 marquée faite (shas), et la liste de vérification de Reda :
  1. dessiner un trait, ⌘R tout de suite : le trait est là ;
  2. ouvrir la Galerie : pas d'alerte de stockage (ou, si elle y est, la lire) ;
  (La tâche 5 n'a pas de geste de vérification : son scénario n'est pas atteignable
  simplement par l'interface — un second onglet sur le même document passe en lecture
  seule, sans Galerie. C'est une défense à 15 lignes, tenue par le banc.)
- [ ] Commit docs : `Docs — étape 1 (sûreté du disque) close : shas, bancs, leçon, vérif de Reda`.
