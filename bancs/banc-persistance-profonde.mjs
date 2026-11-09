/**
 * BANC DE LA PERSISTANCE PROFONDE (T5a — B28).
 *
 * LE DÉFAUT QU'IL ÉPINGLE : un document rechargé dont la table des nœuds a été
 * appauvrie (autosave d'un onglet périmé écrit par-dessus — le mécanisme
 * supposé du B28, rendu impossible ici sans être affirmé, n°101) voyait ses
 * traits profonds RABATTUS à la racine : coordonnées locales réinterprétées en
 * unités de racine, le dessin profond écrasé dans un carré microscopique, puis
 * RÉÉCRIT tel quel au premier autosave — perte définitive en 800 ms, pour un
 * console.warn de trace.
 *
 * CE QUE LA TRANCHE PROMET, ET QUE CE BANC MESURE :
 *   §1    le témoin du bug — les orphelins sont PRÉSERVÉS (hors rendu, annonce
 *         visible, disque intact au bit), plus jamais rabattus ;
 *   §1bis la table des nœuds ne RECULE jamais (l'autosave écrit l'UNION) ;
 *   §2    l'aller-retour sain à deux étages — nd et table intacts, l'encre de
 *         l'étage se revoit au pixel après rechargement ;
 *   §3    le réimport `.encre` profond → base : la table part dans la MÊME
 *         transaction que les traits (la fenêtre des 800 ms est fermée), et la
 *         SORTIE de l'état préservé (réimporter un fichier sain) restaure tout ;
 *   §4    `?ro=1` — l'onglet d'instrument ne laisse AUCUNE écriture (autosave,
 *         caméra, purge du chargement comprises), prouvé par relecture brute
 *         de la base, au bit ;
 *   §5    le verrou d'écriture mono-onglet — le second onglet est lecteur
 *         annoncé, n'écrit rien, et « Recharger » après fermeture du premier
 *         lui rend la main.
 *
 * OÙ IL LIT : la vérité finale est LE DISQUE, relu BRUT (indexedDB depuis la
 * page, jamais par le code mesuré) et EMPREINTÉ au bit (FNV sur les octets des
 * points). Le document (`__encre.strokes`, `__encre.noeuds`) dit ce qui
 * existe ; l'export dit ce qui se voit (n°48, les deux sens ; n°121 : jamais
 * l'écran).
 *
 * ⚠️ Ce banc tourne SANS `?seed=` — seule façon d'avoir une persistance
 * vivante. Le contexte Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE par
 * navigateur : chaque section rouvre un navigateur NEUF (étanchéité des cas,
 * n°102/120 — aucun état ne voyage d'une section à l'autre), et le document de
 * Reda, qui vit dans son profil Chrome, n'est jamais touché.
 *
 * ⚠️ CE BANC JOUE TEL QUEL SUR L'ARBRE NU ET SUR LE PATCHÉ (l'exigence « le
 * rouge devient vert SANS réécriture du cas ») : les sondes T5a absentes du nu
 * (`ecriture`, `flushEcritures`) sont lues défensivement — leur absence fait
 * TOMBER les assertions au lieu de jeter, et `flush` retombe sur l'attente
 * réelle du débounce (800 ms + marge).
 */

import { gunzipSync, gzipSync } from 'node:zlib'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

/* Démonter/remonter un `.encre` SANS le module qui l'écrit — copiés de
 * banc-encre-noeuds (l'import inter-bancs est proscrit : chacun joue son banc
 * au chargement du module). Le §6 s'en sert pour fabriquer le fichier « B »
 * du cas A2 (même id de nœud, AUTRE profondeur). */
const ENTETE = 12
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const lenJson = buf.readUInt32LE(8)
  return { manifeste: JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8')), points: buf.subarray(ENTETE + lenJson) }
}
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write('ENCREDOC', 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

/* ───────────────────────────── helpers ───────────────────────────── */

/** Attente RÉELLE + frames : le fondu de naissance court sur performance.now
 * (n°41/46) — des ticks seuls ne l'avancent pas. */
const dodo = async (page, ms = 400) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

/** LE CLIC D'UN REPÈRE VOLE (A36 + P1) : 0,6 à 3 s. On attend la fin du vol
 * (temps RÉEL) avant de lire la pose d'arrivée — sonde absente (arbre d'avant
 * le vol) : l'ancienne attente fixe. */
const finDuVol = async (page) => {
  await page.waitForFunction(() => typeof window.__encre.vol !== 'function' || !window.__encre.vol().actif, null, { timeout: 5000 }).catch(() => {})
  await dodo(page, 300)
}

/** Pose le zoom SANS geste : `zoomAtDirect` est l'écrivain direct, le seul par
 * lequel la bascule d'étage soit exercée (idiome de banc-naissance-profonde). */
const poserZoom = async (page, z) => {
  await page.evaluate((zz) => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, zz / c.tzoom)
  }, z)
  await dodo(page, 300)
}

/** Vide la file débouncée : la sonde T5a si elle existe, sinon l'attente
 * réelle du débounce (arbre nu) — le banc joue sur les deux arbres. */
const flush = async (page) => {
  const direct = await page.evaluate(async () => {
    if (typeof window.__encre.flushEcritures === 'function') {
      await window.__encre.flushEcritures()
      return true
    }
    return false
  })
  if (!direct) await dodo(page, 1100)
  else await dodo(page, 120)
}

/** L'état d'écriture (sonde T5a) — défensif : absent sur l'arbre nu, et son
 * absence doit faire tomber les assertions, pas jeter. */
const ecriture = (page) =>
  page.evaluate(() =>
    typeof window.__encre.ecriture === 'function'
      ? window.__encre.ecriture()
      : { sondeAbsente: true, enabled: null, lectureSeule: null, preservation: null, ndPreserves: null },
  )

/** Ce que le DOCUMENT dit de ses traits et de ses nœuds (jamais le rendu). */
const etatDoc = (page) =>
  page.evaluate(() => {
    const n = window.__encre.noeuds()
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    const compte = {}
    for (const s of vivants) {
      const k = String(s.nd ?? 0)
      compte[k] = (compte[k] ?? 0) + 1
    }
    return {
      taille: n.taille,
      entrees: n.entrees,
      ndInconnus: n.ndInconnus,
      ndPreserves: n.ndPreserves ?? null, // absent sur l'arbre nu
      compte,
      total: vivants.length,
      dernierNd: vivants.length > 0 ? (vivants[vivants.length - 1].nd ?? 0) : null,
    }
  })

/** Le bandeau d'état de sauvegarde, tel que l'utilisateur le voit. */
const bandeau = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sans-sauvegarde')
    const txt = document.getElementById('sans-sauvegarde-texte')
    return { visible: el !== null && el.hidden === false, texte: txt?.textContent ?? '' }
  })

/**
 * LA BASE RELUE BRUTE — depuis la page mais SANS le code mesuré : indexedDB
 * directement. Rend une empreinte AU BIT (FNV sur les octets des points, JSON
 * stable pour le reste) et les faits utiles aux assertions. `open` sans
 * version : n'écrase rien, n'upgrade rien (la base existe toujours quand on
 * l'appelle — les sections la créent en ouvrant l'app d'abord).
 */
const baseBrute = (page, nom) =>
  page.evaluate(async (base) => {
    const db = await new Promise((res, rej) => {
      const rq = indexedDB.open(base)
      rq.onsuccess = () => res(rq.result)
      rq.onerror = () => rej(rq.error)
    })
    const lire = (store) =>
      new Promise((res, rej) => {
        const tx = db.transaction(store, 'readonly')
        const v = tx.objectStore(store).getAll()
        const k = tx.objectStore(store).getAllKeys()
        tx.oncomplete = () => res({ valeurs: v.result, clefs: k.result })
        tx.onerror = () => rej(tx.error)
      })
    const strokes = await lire('strokes')
    const meta = await lire('meta')
    db.close()
    const fnv = (u8) => {
      let h = 2166136261
      for (let i = 0; i < u8.length; i++) h = Math.imul(h ^ u8[i], 16777619)
      return h >>> 0
    }
    const traits = strokes.valeurs.map((s) => ({
      id: s.id,
      nd: s.nd ?? 0,
      deleted: s.deleted === true,
      ox: s.ox,
      oy: s.oy,
      drawZoom: s.drawZoom,
      pts: s.points instanceof Float32Array
        ? fnv(new Uint8Array(s.points.buffer, s.points.byteOffset, s.points.byteLength))
        : null,
    }))
    const metaObj = {}
    for (let i = 0; i < meta.clefs.length; i++) metaObj[String(meta.clefs[i])] = meta.valeurs[i]
    const noeuds = Array.isArray(metaObj.noeuds) ? metaObj.noeuds : []
    return {
      clefs: strokes.clefs,
      traits,
      noeudsIds: noeuds.map((e) => e?.id),
      noeuds,
      // Les surfaces de meta que les témoins B1 regardent : la PRÉSENCE des
      // clefs (guides a une sémantique d'effacement) et le contenu brut.
      metaClefs: meta.clefs.map((k) => String(k)),
      guides: metaObj.guides ?? null,
      bookmarks: metaObj.bookmarks ?? null,
      // L'empreinte au bit de TOUT (traits + meta) : deux lectures d'une base
      // inchangée rendent la même chaîne ; toute écriture la change.
      empreinte: JSON.stringify({ traits, meta: metaObj }),
    }
  }, nom)

/** Écrit meta['noeuds'] DIRECTEMENT dans la base — le simulateur du B28 : la
 * main de « l'onglet périmé », hors de tout code de l'app. */
const ecrireTableEnBase = (page, nom, table) =>
  page.evaluate(async ([base, t]) => {
    const db = await new Promise((res, rej) => {
      const rq = indexedDB.open(base)
      rq.onsuccess = () => res(rq.result)
      rq.onerror = () => rej(rq.error)
    })
    await new Promise((res, rej) => {
      const tx = db.transaction('meta', 'readwrite')
      tx.objectStore('meta').put(t, 'noeuds')
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
    db.close()
  }, [nom, table])

/** Écrit meta['camera'] DIRECTEMENT — le simulateur des bases ANCIENNES
 * (§6 : pose composée sans nd) et MIXTES (nd inconnu de la table). */
const ecrireCameraEnBase = (page, nom, cam) =>
  page.evaluate(async ([base, c]) => {
    const db = await new Promise((res, rej) => {
      const rq = indexedDB.open(base)
      rq.onsuccess = () => res(rq.result)
      rq.onerror = () => rej(rq.error)
    })
    await new Promise((res, rej) => {
      const tx = db.transaction('meta', 'readwrite')
      tx.objectStore('meta').put(c, 'camera')
      tx.oncomplete = () => res()
      tx.onerror = () => rej(tx.error)
    })
    db.close()
  }, [nom, cam])

/** Le nom de la base ouverte — dispo sur les deux arbres via galerieDoc. */
const nomBase = (page) => page.evaluate(() => window.__encre.galerieDoc().base)

/** Un tracé + prémisse (n°102) : le geste doit avoir mordu, et le trait né
 * doit porter le nd ATTENDU — sinon tout ce qui suit mesure autre chose. */
async function tracer(page, cdp, j, nom, pts, ndAttendu) {
  const avant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
  await geste(cdp, pts, { type: 'pen' })
  await dodo(page, 350)
  const d = await etatDoc(page)
  return j.cas(
    `prémisse · ${nom}`,
    `1 trait de plus, né à nd=${ndAttendu}`,
    `${avant}→${d.total} traits · dernier nd ${d.dernierNd}`,
    d.total === avant + 1 && d.dernierNd === ndAttendu,
  )
}

/** L'encre à l'écran dans une bande horizontale, via l'EXPORT (n°121 : jamais
 * l'écran — il porte curseurs et HUD). Compte de pixels non-fond. */
const pixelsEncre = (page, y0, y1) =>
  page.evaluate(
    async ([a, b]) => {
      const E = window.__encre
      const r = await E.exporter({ cadre: 'vue', telecharger: false })
      if (!r.ok) return { erreur: `export refusé : ${r.refus}`, n: -1 }
      const fond = E.exportPixel(2, 2)
      let n = 0
      for (let y = a; y < b; y += 2) {
        for (let x = 40; x < 1240; x += 2) {
          const p = E.exportPixel(x, y)
          if (p === null) continue
          if (Math.max(Math.abs(p[0] - fond[0]), Math.abs(p[1] - fond[1]), Math.abs(p[2] - fond[2])) > 24) n++
        }
      }
      return { n }
    },
    [y0, y1],
  )

/** Deux descentes d'étage assorties de leur prémisse : node = 1 puis 2. */
async function descendre(page, j, versEtage, zoomTotal) {
  await poserZoom(page, zoomTotal)
  const cam = await page.evaluate(() => window.__encre.etageCam())
  return j.cas(
    `prémisse · la caméra est descendue au nœud ${versEtage}`,
    `node ${versEtage}`,
    `node ${cam.node} · étage ${cam.etage ?? '?'}`,
    cam.node === versEtage,
  )
}

/* ═══════════════════════════ le banc ═══════════════════════════ */

await jouer('BANC — persistance profonde (T5a, B28)', async (j) => {
  /* ══ §1 — LE TÉMOIN DU BUG : la table appauvrie sous les traits profonds ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      await flush(page)
      const base = await nomBase(page)
      const avant = await baseBrute(page, base)
      const profondsAvant = avant.traits.filter((t) => t.nd > 0)
      // GARDE DE PRÉMISSE (n°101) : sans traits profonds SUR LE DISQUE avec
      // leur table, l'écrasement qui suit ne prouverait rien.
      const premisse = j.cas(
        'prémisse · le disque porte l’encre profonde ET sa table',
        '2 traits nd>0 en base, table à 2 entrées (ids 1, 2)',
        `nd>0 : ${profondsAvant.map((t) => `${t.id}→nd${t.nd}`).join(' ')} · table ${JSON.stringify(avant.noeudsIds)}`,
        profondsAvant.length === 2 && avant.noeudsIds.length === 2,
      )
      if (!premisse) break section
      // LA MAIN DE L'ONGLET PÉRIMÉ : la table écrasée par une table VIDE.
      await ecrireTableEnBase(page, base, [])
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const doc = await etatDoc(page)
      const ecr = await ecriture(page)
      const bd = await bandeau(page)
      j.cas(
        'B28 · les orphelins ne sont PLUS rabattus — préservés hors rendu (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'session à 1 trait (la racine seule), 2 préservés annoncés par la sonde',
        `total ${doc.total} · compte ${JSON.stringify(doc.compte)} · ndPreserves ${String(ecr.ndPreserves)}`,
        doc.total === 1 && (doc.compte['0'] ?? 0) === 1 && ecr.ndPreserves === 2,
      )
      j.cas(
        'B28 · l’état est ANNONCÉ — bandeau visible, écriture coupée (⌛ ROUGE ATTENDU sur l’arbre nu)',
        // Depuis T1b-2b (9a2336c, « sans prose ») le bandeau dit la forme COURTE
        // (`main.ts`, « Document illisible · réimportez un .encre sain ») : c'est
        // sa SORTIE (réimporter) qui est annoncée, plus le mot « préservés ».
        'bandeau visible qui dit la sortie (« préservés » ou « réimporte »), enabled=false',
        `visible ${bd.visible} · enabled ${String(ecr.enabled)} · « ${bd.texte.slice(0, 60)}… »`,
        bd.visible === true && ecr.enabled === false && /préservés|réimporte/.test(bd.texte),
      )
      // AUCUNE ÉCRITURE NE PART : on dessine (le document mémoire vit), on
      // force le flush, on attend le débounce — la base ne bouge pas d'un bit.
      const e0 = (await baseBrute(page, base)).empreinte
      await geste(cdp, segment(300, 500, 900, 500), { type: 'pen' })
      await dodo(page, 350)
      await flush(page)
      await dodo(page, 1100)
      const apres = await baseBrute(page, base)
      j.cas(
        'B28 · le disque est INTACT au bit — nd d’origine conservés, rien n’écrase (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'empreinte de base inchangée, les 2 enregistrements profonds portent nd 1 et nd 2',
        `identique ${apres.empreinte === e0} · nd>0 : ${apres.traits.filter((t) => t.nd > 0).map((t) => `${t.id}→nd${t.nd}`).join(' ')}`,
        apres.empreinte === e0 && apres.traits.filter((t) => t.nd > 0).length === 2,
      )
      j.cas('§1 · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §1bis — LA TABLE NE RECULE JAMAIS : l'autosave écrit l'UNION ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1 (table mémoire = {1})', segment(300, 300, 900, 300), 1)
      await flush(page)
      const base = await nomBase(page)
      const t0 = await baseBrute(page, base)
      // LA BASE S'ENRICHIT SOUS L'ONGLET : un nœud id 9 que sa mémoire ignore
      // (le futur d'un autre écrivain légitime). L'autosave suivant ne doit
      // pas le faire disparaître.
      await ecrireTableEnBase(page, base, [...t0.noeuds, { id: 9, parent: 0, ox: 0.25, oy: 0.25 }])
      await tracer(page, cdp, j, 'second trait à l’étage 1 (ré-arme markNoeuds)', segment(300, 500, 900, 500), 1)
      await flush(page)
      const t1 = await baseBrute(page, base)
      j.cas(
        'fusion · un nœud présent en base SURVIT à un autosave dont la mémoire l’ignore (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'la table en base contient les ids 1 ET 9 après le flush',
        `table ${JSON.stringify(t1.noeudsIds)}`,
        t1.noeudsIds.includes(1) && t1.noeudsIds.includes(9),
      )
      j.cas('§1bis · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §1ter — BASE MIXTE : la suspension est TOTALE, aucune file ne reste armée ══
   * Le témoin du correctif B2 (garde) : quand la table est TRONQUÉE (et non
   * vide), des traits profonds ENCORE CONNUS traversent la boucle de
   * chargement et arment `markNoeuds` AVANT que la coupure tombe. La file
   * `noeudsDirty` restait armée sous la suspension : une bombe différée,
   * prête à partir COLLÉE à la prochaine écriture légitime. NB : l'écriture
   * différée SEULE ne part pas (le guard de `flush` ne liste pas
   * `noeudsDirty` — un accident qui protège), d'où le témoin discriminant :
   * l'état ARMÉ de la file, pas une écriture à 800 ms. */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      await flush(page)
      const base = await nomBase(page)
      const avant = await baseBrute(page, base)
      const premisse = j.cas(
        'prémisse · le disque porte 2 traits profonds et la table [1, 2]',
        'nd 1 et nd 2 en base, table à 2 entrées',
        `nd>0 ${avant.traits.filter((t) => t.nd > 0).length} · table ${JSON.stringify(avant.noeudsIds)}`,
        avant.traits.filter((t) => t.nd > 0).length === 2 && avant.noeudsIds.length === 2,
      )
      if (!premisse) break section
      // LA TABLE TRONQUÉE : le nœud 1 survit, le 2 disparaît — la base MIXTE.
      await ecrireTableEnBase(page, base, [avant.noeuds[0]])
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const doc = await etatDoc(page)
      const ecr = await ecriture(page)
      j.cas(
        'mixte · le connu se charge, l’orphelin est préservé (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'session {0:1, 1:1}, 1 préservé, écriture coupée',
        `compte ${JSON.stringify(doc.compte)} · ndPreserves ${String(ecr.ndPreserves)} · enabled ${String(ecr.enabled)}`,
        (doc.compte['0'] ?? 0) === 1 && (doc.compte['1'] ?? 0) === 1 && ecr.ndPreserves === 1 && ecr.enabled === false,
      )
      j.cas(
        'mixte · AUCUNE file ne reste armée sous la suspension (⌛ ROUGE ATTENDU sur les arbres nu ET avant-corrections — B2)',
        'noeudsEnAttente=false (la boucle a pourtant traversé un nd connu)',
        `noeudsEnAttente ${String(ecr.noeudsEnAttente)}`,
        ecr.noeudsEnAttente === false,
      )
      // Le débounce écoulé EN VRAI : rien n'est parti — ni la table (le guard
      // l'aurait bloquée seule de toute façon, dit ci-dessus), ni rien d'autre.
      // La référence est prise AVANT l'attente (comparer deux lectures faites
      // après coup serait une tautologie, n°109).
      const refMixte = (await baseBrute(page, base)).empreinte
      await dodo(page, 1100)
      const ecr2 = await ecriture(page)
      const rel = await baseBrute(page, base)
      j.cas(
        'mixte · le débounce écoulé, AUCUNE écriture réelle (lastWriteAt=0, base au bit)',
        'lastWriteAt 0 · empreinte inchangée · table encore tronquée [1]',
        `lastWriteAt ${String(ecr2.lastWriteAt)} · identique ${rel.empreinte === refMixte} · table ${JSON.stringify(rel.noeudsIds)}`,
        ecr2.lastWriteAt === 0 && rel.empreinte === refMixte && rel.noeudsIds.length === 1,
      )
      j.cas('§1ter · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §2 — L'ALLER-RETOUR SAIN à deux étages, au pixel ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 260, 900, 260), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      // REMONTÉE à l'étage 1, PUIS le trait-pixel : entre son tracé et le
      // flush, la caméra ne bouge plus — la pose sauvée est celle du tracé,
      // le rechargement doit remontrer la même encre au même endroit.
      await poserZoom(page, 2 ** 33)
      const cam = await page.evaluate(() => window.__encre.etageCam())
      if (!j.cas('prémisse · la remontée rend le nœud 1', 'node 1', `node ${cam.node}`, cam.node === 1)) break section
      await tracer(page, cdp, j, 'trait-PIXEL à l’étage 1 (bande y∈[460,540])', segment(300, 500, 900, 500), 1)
      await flush(page)
      const pxAvant = await pixelsEncre(page, 460, 540)
      const premissePx = j.cas(
        'prémisse · le trait-pixel se voit AVANT rechargement',
        '≥ 200 px d’encre dans la bande',
        `${pxAvant.n} px${pxAvant.erreur ? ` · ${pxAvant.erreur}` : ''}`,
        pxAvant.n >= 200,
      )
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 900)
      const doc = await etatDoc(page)
      j.cas(
        'aller-retour · nd et table INTACTS après rechargement',
        'table taille 3, compte {0:1, 1:2, 2:1}, 0 inconnu, 0 préservé',
        `taille ${doc.taille} · ${JSON.stringify(doc.compte)} · inconnus ${doc.ndInconnus} · préservés ${String(doc.ndPreserves)}`,
        doc.taille === 3 && (doc.compte['0'] ?? 0) === 1 && (doc.compte['1'] ?? 0) === 2 && (doc.compte['2'] ?? 0) === 1 && doc.ndInconnus === 0,
      )
      if (premissePx) {
        const pxApres = await pixelsEncre(page, 460, 540)
        j.cas(
          'aller-retour · l’encre de l’étage se REVOIT au pixel',
          `bande vivante, à ±25 % de ${pxAvant.n} px`,
          `${pxApres.n} px`,
          pxApres.n > 0 && Math.abs(pxApres.n - pxAvant.n) / pxAvant.n < 0.25,
        )
      }
      const bd = await bandeau(page)
      j.cas(
        'CP · une base SAINE rechargée n’allume PAS l’annonce de préservation',
        'bandeau visible (ce qu’une annonce qui crie à tort afficherait)',
        `visible ${bd.visible}`,
        bd.visible === true,
        { contrePreuve: true },
      )
      j.cas('§2 · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §3 — RÉIMPORT `.encre` PROFOND → BASE, et LA SORTIE de la préservation ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      await flush(page)
      // LE FICHIER SAIN — l'archive de secours, prise AVANT le sinistre.
      const b64 = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return r.ok ? window.__encre.encreOctets() : null
      })
      if (!j.cas('prémisse · l’export `.encre` profond sort', 'base64 non nul', b64 === null ? 'REFUS' : `${b64.length} car.`, b64 !== null)) break section
      const base = await nomBase(page)
      /**
       * TÉMOIN B1 (garde) : le document DIVERGE du fichier APRÈS l'export —
       * un repère et un guide que le fichier ne porte pas. Le réimport doit
       * livrer la base du FICHIER : guides EFFACÉS (clef absente), repères
       * vidés. Rallumée APRÈS ces marks, la sortie de préservation livrait
       * une base HYBRIDE (traits du fichier, guides/repères de l'ancien
       * document dégradé — le guide effacé qui REVIENT).
       */
      await page.evaluate(() => {
        window.__encre.reperesOps.ajouter('témoin B1')
        window.__encre.guidesOps.mode('symetrie')
      })
      await flush(page)
      const avantSinistre = await baseBrute(page, base)
      const premisseB1 = j.cas(
        'prémisse · le disque porte le guide et le repère ABSENTS du fichier',
        'meta.guides présent, 1 repère',
        `guides ${avantSinistre.metaClefs.includes('guides') ? 'présent' : 'ABSENT'} · repères ${avantSinistre.bookmarks?.reperes?.length ?? 0}`,
        avantSinistre.metaClefs.includes('guides') && (avantSinistre.bookmarks?.reperes?.length ?? 0) === 1,
      )
      if (!premisseB1) break section
      // LE SINISTRE (rejoué du §1) : table écrasée, rechargement, préservation.
      await ecrireTableEnBase(page, base, [])
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const ecrAvant = await ecriture(page)
      j.cas(
        'sortie · l’état préservé est là avant le réimport (⌛ ROUGE ATTENDU sur l’arbre nu)',
        '2 préservés, écriture coupée',
        `ndPreserves ${String(ecrAvant.ndPreserves)} · enabled ${String(ecrAvant.enabled)}`,
        ecrAvant.ndPreserves === 2 && ecrAvant.enabled === false,
      )
      // LE RÉIMPORT DU FICHIER SAIN — la sortie documentée.
      const imp = await page.evaluate(async (b) => await window.__encre.encreImporter(b), b64)
      await dodo(page, 400)
      // LA TABLE EST EN BASE IMMÉDIATEMENT (même transaction que les traits) :
      // on relit AVANT tout flush — c'est la fenêtre des 800 ms, fermée.
      const t0 = await baseBrute(page, base)
      j.cas(
        'réimport · la TABLE part dans la MÊME transaction que les traits — la base est cohérente AVANT tout flush (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'import ok ; table à 2 entrées et traits nd 1/nd 2 en base, sans attendre le débounce',
        `ok ${imp.ok} · table ${JSON.stringify(t0.noeudsIds)} · nd>0 ${t0.traits.filter((t) => t.nd > 0).length} · clefs ${JSON.stringify(t0.clefs)}`,
        imp.ok === true && t0.noeudsIds.length === 2 && t0.traits.filter((t) => t.nd > 0).length === 2,
      )
      const ecrApres = await ecriture(page)
      const bd = await bandeau(page)
      j.cas(
        'sortie · le réimport RALLUME l’écriture et RETIRE l’annonce (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'enabled=true, 0 préservé, bandeau retiré',
        `enabled ${String(ecrApres.enabled)} · ndPreserves ${String(ecrApres.ndPreserves)} · bandeau ${bd.visible}`,
        ecrApres.enabled === true && ecrApres.ndPreserves === 0 && bd.visible === false,
      )
      j.cas(
        'sortie · AUCUNE clef orpheline ne survit au réimport',
        'les clefs de la base sont exactement 0..N−1',
        `clefs ${JSON.stringify(t0.clefs)}`,
        t0.clefs.every((k, i) => k === i),
      )
      // Et l'aller-retour final : le document restauré se recharge intact.
      await flush(page)
      const apresImport = await baseBrute(page, base)
      j.cas(
        // Guides et repères SEULEMENT : les quatre marks (repères, guides,
        // texte, grain) passent par le MÊME interrupteur (`enabled`, levé par
        // le même bloc) — deux surfaces témoins suffisent, et asserter texte/
        // grain exigerait de les poser non-usine d'abord (le titre dit ce que
        // l'assertion mesure, n°109).
        'sortie · les metas suivent le FICHIER, pas l’ancien document — guides et repères, témoins des quatre marks du même interrupteur (⌛ ROUGE ATTENDU sur l’arbre avant-corrections — B1)',
        'meta.guides ABSENTE (le fichier n’en porte pas), repères VIDÉS',
        `guides ${apresImport.metaClefs.includes('guides') ? 'ENCORE LÀ' : 'absente'} · repères ${apresImport.bookmarks?.reperes?.length ?? 0}`,
        !apresImport.metaClefs.includes('guides') && (apresImport.bookmarks?.reperes?.length ?? 0) === 0,
      )
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const doc = await etatDoc(page)
      j.cas(
        'réimport · le document restauré se RECHARGE intact',
        'compte {0:1, 1:1, 2:1}, 0 inconnu, 0 préservé',
        `${JSON.stringify(doc.compte)} · inconnus ${doc.ndInconnus} · préservés ${String(doc.ndPreserves)}`,
        (doc.compte['0'] ?? 0) === 1 && (doc.compte['1'] ?? 0) === 1 && (doc.compte['2'] ?? 0) === 1 && doc.ndInconnus === 0 && (doc.ndPreserves === 0 || doc.ndPreserves === null),
      )
      j.cas('§3 · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §4 — `?ro=1` : l'onglet d'instrument n'écrit RIEN ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 500, 900, 500), 1)
      await flush(page)
      const base = await nomBase(page)
      // Un enregistrement EFFACÉ factice, posé directement : la purge du
      // chargement est une écriture — en ro elle ne doit pas partir.
      await page.evaluate(async (b) => {
        const db = await new Promise((res, rej) => {
          const rq = indexedDB.open(b)
          rq.onsuccess = () => res(rq.result)
          rq.onerror = () => rej(rq.error)
        })
        await new Promise((res, rej) => {
          const tx = db.transaction('strokes', 'readwrite')
          tx.objectStore('strokes').put({
            v: 3, id: 90, deleted: true, ox: 0, oy: 0, drawZoom: 1, alpha: 1, locked: false,
            color: '#000000', brush: { size: 6, thinning: 0.5, streamline: 0.3, simulatePressure: false },
            points: new Float32Array(0),
          })
          tx.oncomplete = () => res()
          tx.onerror = () => rej(tx.error)
        })
        db.close()
      }, base)
      const e0 = (await baseBrute(page, base)).empreinte
      // CP DE L'INSTRUMENT (n°104 : saboter l'instrument, pas le défaut) : le
      // comparateur doit VOIR une écriture réelle — sinon son « identique »
      // ne prouve rien. L'effacé factice vient d'être posé : l'empreinte
      // d'avant sa pose doit différer.
      const eSans = await page.evaluate(async (b) => {
        const db = await new Promise((res, rej) => {
          const rq = indexedDB.open(b)
          rq.onsuccess = () => res(rq.result)
          rq.onerror = () => rej(rq.error)
        })
        await new Promise((res, rej) => {
          const tx = db.transaction('strokes', 'readwrite')
          tx.objectStore('strokes').delete(90)
          tx.oncomplete = () => res()
          tx.onerror = () => rej(tx.error)
        })
        db.close()
        return true
      }, base)
      const e1 = (await baseBrute(page, base)).empreinte
      j.cas(
        'CP · le comparateur de base SÉPARE deux états différents',
        'empreintes identiques malgré un enregistrement retiré (l’instrument serait aveugle)',
        `retiré ${eSans} · identiques ${e0 === e1}`,
        e0 === e1,
        { contrePreuve: true },
      )
      // On repose l'effacé, on fige l'empreinte de référence, et on passe en ro.
      await page.evaluate(async (b) => {
        const db = await new Promise((res, rej) => {
          const rq = indexedDB.open(b)
          rq.onsuccess = () => res(rq.result)
          rq.onerror = () => rej(rq.error)
        })
        await new Promise((res, rej) => {
          const tx = db.transaction('strokes', 'readwrite')
          tx.objectStore('strokes').put({
            v: 3, id: 90, deleted: true, ox: 0, oy: 0, drawZoom: 1, alpha: 1, locked: false,
            color: '#000000', brush: { size: 6, thinning: 0.5, streamline: 0.3, simulatePressure: false },
            points: new Float32Array(0),
          })
          tx.oncomplete = () => res()
          tx.onerror = () => rej(tx.error)
        })
        db.close()
      }, base)
      const ref = (await baseBrute(page, base)).empreinte
      await page.goto(page.url().replace(/\?.*$/, '') + '?ro=1', { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const ecr = await ecriture(page)
      const bd = await bandeau(page)
      j.cas(
        'ro · l’onglet est en lecture seule ANNONCÉE (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'lectureSeule=true, enabled=false, bandeau visible',
        `lectureSeule ${String(ecr.lectureSeule)} · enabled ${String(ecr.enabled)} · bandeau ${bd.visible}`,
        ecr.lectureSeule === true && ecr.enabled === false && bd.visible === true,
      )
      // La forme COURTE du bandeau (`causeSauvegarde`, main.ts) : la raison longue
      // sert de CLÉ à sa table de motifs — au vouvoiement, « retire ?ro » était
      // devenu « retirez ?ro » et le bandeau retombait en silence sur le générique
      // (« Sauvegarde suspendue · exportez puis rechargez »).
      j.cas(
        'ro · le bandeau dit la sortie de la lecture seule, forme courte (⌛ ROUGE ATTENDU sur l’arbre nu)',
        '« Lecture seule · retirez ?ro puis rechargez »',
        bd.texte,
        typeof bd.texte === 'string' && bd.texte.includes('Lecture seule · retirez ?ro puis rechargez'),
      )
      const avantGeste = await etatDoc(page)
      await geste(cdp, segment(300, 400, 900, 400), { type: 'pen' })
      await dodo(page, 350)
      const apresGeste = await etatDoc(page)
      j.cas(
        'ro · le POSÉ de dessin est refusé (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'aucun trait de plus après le geste',
        `${avantGeste.total}→${apresGeste.total} traits`,
        apresGeste.total === avantGeste.total,
      )
      // Caméra bougée + flush + débounce écoulé : la base n'a pas changé d'un
      // bit — autosave, caméra ET purge du chargement compris (l'effacé
      // factice id 90 doit être ENCORE là).
      await poserZoom(page, 4)
      await flush(page)
      await dodo(page, 1100)
      const rel = await baseBrute(page, base)
      j.cas(
        'ro · AUCUNE écriture — la base est identique AU BIT, purge comprise (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'empreinte inchangée, l’effacé factice (clef 90) toujours présent',
        `identique ${rel.empreinte === ref} · clef 90 ${rel.clefs.includes(90) ? 'présente' : 'ABSENTE'}`,
        rel.empreinte === ref && rel.clefs.includes(90),
      )
      // Et la moitié inverse : SANS ro, la purge repart (le comparateur voit
      // la purge — seconde garde de non-vacuité, jouée en conditions réelles).
      await page.goto(page.url().replace(/\?.*$/, ''), { waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const rel2 = await baseBrute(page, base)
      j.cas(
        'ro · contraste — SANS ?ro=1, la purge du chargement repart',
        'l’effacé factice (clef 90, nd absent donc interprétable) est purgé',
        `clef 90 ${rel2.clefs.includes(90) ? 'ENCORE LÀ' : 'purgée'}`,
        !rel2.clefs.includes(90),
      )
      j.cas('§4 · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §5 — LE VERROU : deux onglets, un seul écrivain ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      const ecrA = await ecriture(page)
      j.cas(
        'verrou · le PREMIER onglet est l’écrivain, et il DÉTIENT le verrou (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'enabled=true, lectureSeule=false, verrou détenu',
        `enabled ${String(ecrA.enabled)} · lectureSeule ${String(ecrA.lectureSeule)} · verrou ${String(ecrA.verrou)}`,
        ecrA.enabled === true && ecrA.lectureSeule === false && ecrA.verrou === true,
      )
      await tracer(page, cdp, j, 'trait de RACINE (onglet A)', segment(300, 300, 900, 300), 0)
      await flush(page)
      const base = await nomBase(page)
      // LE SECOND ONGLET — même contexte, même origine, même IndexedDB.
      const pageB = await page.context().newPage()
      const erreursB = []
      pageB.on('pageerror', (e) => erreursB.push(String(e)))
      await pageB.goto(page.url(), { waitUntil: 'load' })
      await pageB.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await pageB.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await dodo(pageB, 500)
      const ecrB = await ecriture(pageB)
      const bdB = await bandeau(pageB)
      j.cas(
        'verrou · le SECOND onglet s’ouvre LECTEUR annoncé, et NE détient RIEN (⌛ ROUGE ATTENDU sur l’arbre nu — N1 : un lecteur détenteur serait un déni d’écriture)',
        'lectureSeule=true, enabled=false, bandeau visible, verrou non détenu',
        `lectureSeule ${String(ecrB.lectureSeule)} · enabled ${String(ecrB.enabled)} · bandeau ${bdB.visible} · verrou ${String(ecrB.verrou)}`,
        ecrB.lectureSeule === true && ecrB.enabled === false && bdB.visible === true && ecrB.verrou === false,
      )
      const refB = (await baseBrute(pageB, base)).empreinte
      const cdpB = await page.context().newCDPSession(pageB)
      await geste(cdpB, segment(300, 500, 900, 500), { type: 'pen' })
      await dodo(pageB, 350)
      const docB = await etatDoc(pageB)
      await dodo(pageB, 1100)
      const relB = (await baseBrute(pageB, base)).empreinte
      j.cas(
        'verrou · le lecteur n’écrit RIEN, son posé est refusé (⌛ ROUGE ATTENDU sur l’arbre nu)',
        '1 trait (celui de A), base au bit',
        `traits ${docB.total} · identique ${relB === refB}`,
        docB.total === 1 && relB === refB,
      )
      // L'ÉCRIVAIN, lui, écrit toujours.
      await tracer(page, cdp, j, 'second trait (onglet A, toujours écrivain)', segment(300, 500, 900, 500), 0)
      await flush(page)
      const apresA = await baseBrute(page, base)
      j.cas(
        'verrou · l’écrivain n’est PAS gêné',
        '2 traits en base',
        `${apresA.traits.filter((t) => !t.deleted).length} traits`,
        apresA.traits.filter((t) => !t.deleted).length === 2,
      )
      // FERMETURE DE A, puis « Recharger » — la sortie du bandeau : B reprend
      // la main par le chemin que l'utilisateur a sous les yeux.
      await page.close()
      await pageB.click('#sans-sauvegarde-recharger')
      await pageB.waitForLoadState('load')
      await pageB.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(pageB, 700)
      const ecrB2 = await ecriture(pageB)
      const docB2 = await etatDoc(pageB)
      j.cas(
        'verrou · « Recharger » après fermeture de A rend la MAIN à B (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'B écrivain (enabled=true, lectureSeule=false, verrou détenu), les 2 traits de A chargés',
        `enabled ${String(ecrB2.enabled)} · lectureSeule ${String(ecrB2.lectureSeule)} · verrou ${String(ecrB2.verrou)} · traits ${docB2.total}`,
        ecrB2.enabled === true && ecrB2.lectureSeule === false && ecrB2.verrou === true && docB2.total === 2,
      )
      const cdpB2 = await pageB.context().newCDPSession(pageB)
      await geste(cdpB2, segment(300, 600, 900, 600), { type: 'pen' })
      await dodo(pageB, 350)
      const direct = await pageB.evaluate(async () => {
        if (typeof window.__encre.flushEcritures === 'function') { await window.__encre.flushEcritures(); return true }
        return false
      })
      if (!direct) await dodo(pageB, 1100)
      const finB = await baseBrute(pageB, base)
      j.cas(
        'verrou · le nouvel écrivain ÉCRIT',
        '3 traits en base',
        `${finB.traits.filter((t) => !t.deleted).length} traits`,
        finB.traits.filter((t) => !t.deleted).length === 3,
      )
      j.cas(
        '§5 · aucune erreur de page',
        '0 pageerror (A et B)',
        erreurs.length + erreursB.length === 0 ? '0' : [...erreurs, ...erreursB].slice(0, 3).join(' | '),
        erreurs.length === 0 && erreursB.length === 0,
      )
    } finally {
      await fermer()
    }
  }

  /* ══ §6 — LA CAMÉRA RETROUVE SON LIEU (T5b : B20 + A2) ══
   * Le rouge CANONIQUE de B20 est `banc:profondeur` (10^40, étage 4+, écran
   * vide mesuré — ses deux cas ⌛ sont reclassés par T5b). Ce § vérifie les
   * propriétés FINES à deux étages : node et pose locale AU BIT après
   * rechargement, l'encre du fond revisible, la rétro-compat (pose composée
   * sans nd = le monde d'avant), le refus du mixte (nd inconnu → origine,
   * JAMAIS une pose locale en racine), le `.encre` profond, et le mémo de
   * profondeur d'A2 (même id de nœud, autre profondeur → l'étage se
   * RECALCULE). */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 260, 900, 260), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      await tracer(page, cdp, j, 'trait-PIXEL au fond (bande y∈[460,540])', segment(300, 500, 900, 500), 2)
      await flush(page)
      const base = await nomBase(page)
      const poseAvant = await page.evaluate(() => window.__encre.camera.poseLocale())
      const composee = await page.evaluate(() => ({
        x: window.__encre.camera.tx, y: window.__encre.camera.ty, zoom: window.__encre.camera.tzoom,
      }))
      const pxAvant = await pixelsEncre(page, 460, 540)
      const premisse = j.cas(
        'prémisse · au fond (node 2), le trait-pixel se voit, la pose est stable',
        'node 2, ≥ 200 px dans la bande',
        `node ${poseAvant.nd} · ${pxAvant.n} px`,
        poseAvant.nd === 2 && pxAvant.n >= 200,
      )
      if (!premisse) break section

      /* — b. LE TÉMOIN B20 à deux étages : reload → dans l'étage, au bit — */
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 1100)
      const poseApres = await page.evaluate(() => window.__encre.camera.poseLocale())
      const cause = await page.evaluate(() => {
        const E = window.__encre
        const s = E.strokes.filter((x) => !x.deleted).pop()
        const nd = s?.nd ?? 0
        return { nd, joignable: E.camera.poserVue(nd), taille: E.noeuds().taille }
      })
      j.cas(
        'B20 · la caméra ROUVRE DANS SON ÉTAGE — node et pose locale AU BIT, aucune chaîne sœur créée',
        'node 2, pose = les cibles sauvées au bit, dernier trait joignable, table restée à 3',
        `node ${poseApres.nd} · pose ${poseApres.x === poseAvant.tx && poseApres.y === poseAvant.ty && poseApres.z === poseAvant.tz ? 'au bit' : 'DIFFÈRE'} · joignable ${cause.joignable} · table ${cause.taille}`,
        poseApres.nd === 2 &&
          poseApres.x === poseAvant.tx && poseApres.y === poseAvant.ty && poseApres.z === poseAvant.tz &&
          cause.joignable === true && cause.taille === 3,
      )
      const pxApres = await pixelsEncre(page, 460, 540)
      j.cas(
        'B20 · l’encre du FOND se revoit au pixel après rechargement',
        `bande vivante, à ±25 % de ${pxAvant.n} px`,
        `${pxApres.n} px`,
        pxApres.n > 0 && Math.abs(pxApres.n - pxAvant.n) / pxAvant.n < 0.25,
      )

      /* — c. RÉTRO-COMPAT : une base d'AVANT (pose composée, sans nd) — */
      await ecrireCameraEnBase(page, base, composee)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 1200)
      await dodo(page, 1200)
      const retro = await page.evaluate(() => ({
        etage: window.__encre.etageCam().etage,
        traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      }))
      j.cas(
        'rétro-compat · une pose COMPOSÉE sans nd (base d’avant T5b) rouvre comme avant — la redescente rend la profondeur, rien ne jette',
        'étage ≥ 1, 4 traits, aucune exception',
        `étage ${retro.etage} · ${retro.traits} traits`,
        retro.etage >= 1 && retro.traits === 4,
      )

      /* — d. MIXTE : nd caméra INCONNU de la table — */
      await ecrireCameraEnBase(page, base, { x: poseAvant.tx, y: poseAvant.ty, zoom: poseAvant.tz, nd: 9 })
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 700)
      const mixte = await page.evaluate(() => ({
        x: window.__encre.camera.tx, zoom: window.__encre.camera.tzoom, node: window.__encre.camera.node,
      }))
      j.cas(
        'mixte · un nd caméra INCONNU de la table ouvre à l’ORIGINE — JAMAIS la pose locale posée en racine',
        'x=0, zoom=1, node 0 (le zoom local sauvé, lui, vaut ~2 : le lire ici serait le 2^32 d’A2)',
        `x ${mixte.x} · zoom ${mixte.zoom} · node ${mixte.node}`,
        mixte.x === 0 && mixte.zoom === 1 && mixte.node === 0,
      )

      /* — e. LE `.encre` PROFOND : la pose du fichier se restaure dans l'étage — */
      await ecrireCameraEnBase(page, base, { x: poseAvant.tx, y: poseAvant.ty, zoom: poseAvant.tz, nd: 2 })
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 900)
      const b64 = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return r.ok ? window.__encre.encreOctets() : null
      })
      const manif = b64 === null ? null : ouvrirEncre(b64).manifeste
      const premisseE = j.cas(
        'prémisse · le fichier exporté du fond porte la pose LOCALE et son nd',
        'camera.nd 2, zoom local ~2 (pas le composé ~10^19)',
        manif === null ? 'EXPORT REFUSÉ' : `nd ${manif.camera.nd} · zoom ${manif.camera.zoom}`,
        manif !== null && manif.camera.nd === 2 && manif.camera.zoom < 1e6,
      )
      if (!premisseE) break section
      await poserZoom(page, 1) // remonter à la racine : l'import doit REDESCENDRE seul
      const haut = await page.evaluate(() => window.__encre.camera.node)
      j.cas('prémisse · la remontée rend la racine avant l’import', 'node 0', `node ${haut}`, haut === 0)
      await page.evaluate(async (b) => await window.__encre.encreImporter(b), b64)
      await dodo(page, 900)
      const apresImp = await page.evaluate(() => window.__encre.camera.poseLocale())
      const pxImp = await pixelsEncre(page, 460, 540)
      j.cas(
        'B20 · le RÉIMPORT `.encre` restaure la caméra DANS son étage, l’encre du fond revient',
        'node 2, pose du fichier au bit, bande vivante',
        `node ${apresImp.nd} · pose ${apresImp.x === poseAvant.tx && apresImp.z === poseAvant.tz ? 'au bit' : 'DIFFÈRE'} · ${pxImp.n} px`,
        apresImp.nd === 2 && apresImp.x === poseAvant.tx && apresImp.z === poseAvant.tz && pxImp.n > 0,
      )

      /* — f. A2 · LE MÉMO DE PROFONDEUR : même id de nœud, AUTRE profondeur — */
      const A = ouvrirEncre(b64)
      const mB = JSON.parse(JSON.stringify(A.manifeste))
      // Le nd 2 devient enfant DIRECT de la racine (profondeur 1 au lieu de 2).
      mB.noeuds = mB.noeuds.map((n) => (n.id === 2 ? { ...n, parent: 0, ox: 0.25, oy: 0.25 } : n))
      const b64B = fermerEncre(mB, A.points)
      // La caméra est AU FOND (node 2, profondeur 2) : l'import de B recharge
      // la table sous le MÊME id — sans l'invalidation du mémo (A2), l'étage
      // resterait 2 et le zoom total serait faux d'un facteur 2^32.
      await page.evaluate(async (b) => await window.__encre.encreImporter(b), b64B)
      await dodo(page, 700)
      const a2 = await page.evaluate(() => ({
        node: window.__encre.camera.node,
        etage: window.__encre.etageCam().etage,
      }))
      j.cas(
        // Sur l'arbre NU ce cas n'est pas JOUÉ (la prémisse d'export tombe
        // avant — l'écrivain d'avant n'écrit pas de nd) : son rouge se
        // fabrique par le sabotage S-c (viderTable sans racine ni mémo).
        'A2 · la PROFONDEUR du nœud caméra se recalcule à travers un rechargement de table',
        'node 2 mais étage 1 — le nd 2 du fichier B est enfant direct de la racine',
        `node ${a2.node} · étage ${a2.etage}`,
        a2.node === 2 && a2.etage === 1,
      )
      j.cas('§6 · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §6bis — LA CAMÉRA SUR UN NŒUD PROVISOIRE (garde T5b, correctif B-a) ══
   * Le geste d'exploration ordinaire : zoomer PROFOND dans le vide (aucun
   * trait au nœud — il reste provisoire, `entrees()` ne l'écrit jamais),
   * fermer, rouvrir. L'écrivain doit retomber sur la pose COMPOSÉE du monde
   * d'avant — persister le nd provisoire fabriquait une pose que le lecteur
   * refusait : origine + warn « étage inconnu », la vue PERDUE. Rouge sur
   * l'arbre T5b-avant-correctif, vert sur le nu (anti-régression) ET le
   * final. L'assertion porte la POSE ÉCRAN retrouvée, pas seulement
   * l'absence d'annonce (n°124 — deux compteurs, deux causes). */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    const warnsEtage = []
    page.on('console', (m) => {
      if (m.type() === 'warning' && /inconnu de la table|ne sait pas rouvrir/.test(m.text())) warnsEtage.push(m.text())
    })
    try {
      await tracer(page, cdp, j, 'trait de RACINE (le décor de la vue)', segment(300, 300, 900, 300), 0)
      await poserZoom(page, 2 ** 33)
      const prov = await page.evaluate(() => ({
        node: window.__encre.camera.node,
        entrees: window.__encre.noeuds().entrees.length,
      }))
      const premisse = j.cas(
        'prémisse · la caméra est sur un nœud PROVISOIRE (descente dans le vide, rien de persistable)',
        'node 1, 0 entrée persistable',
        `node ${prov.node} · entrees ${prov.entrees}`,
        prov.node === 1 && prov.entrees === 0,
      )
      if (!premisse) break section
      const composee = await page.evaluate(() => ({
        x: window.__encre.camera.tx, y: window.__encre.camera.ty, zoom: window.__encre.camera.tzoom,
      }))
      await flush(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 1200)
      const relue = await page.evaluate(() => ({
        x: window.__encre.camera.tx, y: window.__encre.camera.ty, zoom: window.__encre.camera.tzoom,
      }))
      j.cas(
        'B-a · la VUE d’un étage sans encre est RETROUVÉE au rechargement (⌛ ROUGE ATTENDU sur l’arbre T5b-avant-correctif)',
        'pose écran composée identique au bit, aucun warn « étage inconnu »',
        `pose ${relue.x === composee.x && relue.y === composee.y && relue.zoom === composee.zoom ? 'au bit' : `DIFFÈRE (zoom ${relue.zoom} vs ${composee.zoom})`} · warns ${warnsEtage.length}`,
        relue.x === composee.x && relue.y === composee.y && relue.zoom === composee.zoom && warnsEtage.length === 0,
      )
      // L'aller-retour `.encre` du même état : le fichier ne doit PAS porter
      // de nd provisoire, et le réimport retrouve la vue sans avertissement.
      const b64 = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return r.ok ? window.__encre.encreOctets() : null
      })
      const manifP = b64 === null ? null : ouvrirEncre(b64).manifeste
      const imp = b64 === null ? null : await page.evaluate(async (b) => await window.__encre.encreImporter(b), b64)
      await dodo(page, 900)
      const apresImp = await page.evaluate(() => ({
        x: window.__encre.camera.tx, y: window.__encre.camera.ty, zoom: window.__encre.camera.tzoom,
      }))
      const avertEtage = (imp?.avertissements ?? []).filter((a) => /étage|nœud/.test(a))
      j.cas(
        'B-a · l’aller-retour `.encre` du même état retrouve la vue, sans avertissement (⌛ ROUGE ATTENDU sur l’arbre T5b-avant-correctif)',
        'manifeste SANS camera.nd, pose écran au bit après réimport, 0 avertissement d’étage',
        `nd ${String(manifP?.camera?.nd)} · pose ${apresImp.x === composee.x && apresImp.zoom === composee.zoom ? 'au bit' : 'DIFFÈRE'} · avertissements ${avertEtage.length}`,
        manifP !== null && manifP.camera.nd === undefined &&
          apresImp.x === composee.x && apresImp.y === composee.y && apresImp.zoom === composee.zoom &&
          avertEtage.length === 0,
      )
      j.cas('§6bis · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §7 — LES REPÈRES PROFONDS (T5c : le bug n°1 du gate + B11) ══
   * §7a joue LE GESTE EXACT de Reda sur SA sauvegarde (l'archive COMMITTÉE du
   * dépôt, lue en lecture seule et épinglée au sha en prémisse) : cliquer
   * « bug 3 » (repère composé ×8,4e46, sans nd). §7b/c/d : le repère NEUF
   * profond (ancre + matérialisation + voyage exact), la sonde de
   * téléportation, et B11 (recentrer suit l'étage). */
  section: {
    const { readFileSync } = await import('node:fs')
    const { createHash } = await import('node:crypto')
    const { fileURLToPath } = await import('node:url')
    /**
     * L'ORIGINAL du dépôt, par `fileURLToPath` (chemin à ESPACES — jamais
     * `.pathname`, n°128) : un scratchpad de session meurt au /clear, un banc
     * de garde ne peut pas en dépendre (bloquant de la garde banc T5c). Une
     * LECTURE ne touche pas à l'intégrité de l'archive — et le sha L'ÉPINGLE
     * en prémisse : les chiffres du § décrivent CE contenu, pas un homonyme.
     */
    const FIXTURE = fileURLToPath(
      new URL('../docs/archives-campagnes/chantier-mur-f64/sauvegarde-reda-2026-08-22-0437.encre', import.meta.url),
    )
    const fixtureOctets = readFileSync(FIXTURE)
    const fixtureSha = createHash('sha256').update(fixtureOctets).digest('hex')
    const fixtureB64 = fixtureOctets.toString('base64')
    // Le COMPTE de nœuds du fichier, lu EN NODE (le « 14 » du registre est un
    // compte d'entrées — la sonde `taille`, elle, publie une BORNE, ids épars
    // compris : 36 sur cette fixture, cf. la note B31 de T5a).
    // ⚠️ LA CICATRICE DU B28 ORIGINEL, mesurée sur la fixture : l'entrée
    // {id:12, parent:11} est ORPHELINE (le parent 11 manque — une chaîne
    // amputée par l'écrasement de table du 2026-08-22, la classe que
    // `materialiser`-remonte-la-chaîne de T5a a fermée pour l'avenir).
    // `charger` la REFUSE, aucun trait vivant ne la référence (315/315
    // chargent, 0 préservé) : la session porte donc UNE entrée de moins que
    // le fichier, et c'est le comportement défensif juste. La caméra du
    // fichier est le « zoom composé 1,9e68 » du registre, textuel.
    const nbNoeudsFixture = (ouvrirEncre(fixtureB64).manifeste.noeuds ?? []).length
    const nbChargeables = nbNoeudsFixture - 1
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      /* — §7a. LA FIXTURE : le clic « bug 3 » — */
      const imp = await page.evaluate(async (b) => await window.__encre.encreImporter(b), fixtureB64)
      await dodo(page, 900)
      const doc0 = await etatDoc(page)
      const profonds0 = Object.entries(doc0.compte).filter(([k]) => k !== '0').reduce((a, [, v]) => a + v, 0)
      const reps = await page.evaluate(() => window.__encre.reperes())
      const bug3 = (reps.reperes ?? []).find((r) => /bug ?3/i.test(r.nom))
      const premisseF = j.cas(
        'prémisse · la fixture de Reda est chargée ET ÉPINGLÉE au sha (704 traits, 315 profonds, la table du fichier, « bug 3 » composé sans nd)',
        `sha 4406bd8c… · import ok · ${nbNoeudsFixture} entrées de table chargées`,
        `sha ${fixtureSha.slice(0, 16)} · ok ${imp.ok} · traits ${doc0.total} · profonds ${profonds0} · entrées ${doc0.entrees.length}/${nbChargeables} chargeables (fichier ${nbNoeudsFixture}, l'orpheline 12→11 refusée) · bug3 ${bug3 ? `×${bug3.zoom.toExponential(1)} nd ${String(bug3.nd)}` : 'ABSENT'}`,
        fixtureSha.startsWith('4406bd8ce896154a') &&
          imp.ok === true && doc0.total === 704 && profonds0 === 315 && doc0.entrees.length === nbChargeables &&
          bug3 !== undefined && bug3.nd === undefined && bug3.zoom > 2 ** 52,
      )
      if (!premisseF) break section
      const base = await nomBase(page)
      await flush(page)
      // LA RÉFÉRENCE PIXEL se prend depuis la VUE GLOBALE (la caméra
      // d'ouverture de la fixture est quelque part en profondeur — mesurer
      // depuis là comparerait du vide à du vide, n°101) ; et la prémisse
      // crie si la bande est morte.
      await page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
      await finDuVol(page) // 🌍 VOLE depuis A36 (0,6 à 3 s) : la fin du vol, puis la cuisson
      await dodo(page, 1200)
      const pxRacineAvant = await pixelsEncre(page, 200, 600)
      const premissePx = j.cas(
        'prémisse · la vue globale montre l’encre de la fixture',
        '≥ 200 px dans la bande',
        `${pxRacineAvant.n} px`,
        pxRacineAvant.n >= 200,
      )
      if (!premissePx) break section
      // LE CLIC (le geste du gate), et l'annonce attendue.
      await page.evaluate((id) => window.__encre.reperesOps.aller(id), bug3.id)
      const toastTexte = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      await dodo(page, 1200)
      await dodo(page, 1200)
      const apresClic = await page.evaluate(() => ({
        node: window.__encre.camera.node,
        etage: window.__encre.etageCam().etage,
      }))
      j.cas(
        'gate · le clic « bug 3 » est ANNONCÉ comme approximatif (⌛ ROUGE ATTENDU sur l’arbre nu — aucune annonce avant T5c)',
        'toast « version antérieure — position approximative »',
        `« ${toastTexte.slice(0, 70)} » · après : node ${apresClic.node} · étage ${apresClic.etage}`,
        /version antérieure/.test(toastTexte) && /approximative/.test(toastTexte),
      )
      // AUCUNE écriture parasite : les nœuds sœurs de la redescente restent
      // PROVISOIRES, la caméra ne persiste jamais un nd provisoire.
      await flush(page)
      await dodo(page, 1100)
      const brut1 = await baseBrute(page, base)
      const camEnBase = brut1.traits.length >= 0 ? await page.evaluate(async (b) => {
        const db = await new Promise((res, rej) => { const rq = indexedDB.open(b); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error) })
        const cam = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'); const q = tx.objectStore('meta').get('camera'); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error) })
        db.close()
        return cam ?? null
      }, base) : null
      j.cas(
        'gate · le voyage raté n’écrit RIEN de cassé : table intacte, caméra jamais persistée sur un nœud sœur provisoire',
        `${nbChargeables} ids de nœuds en base (les chargeables du fichier), meta.camera.nd absent OU parmi eux (jamais un sœur neuf)`,
        `table ${brut1.noeudsIds.length} · camera.nd ${String(camEnBase?.nd)}`,
        brut1.noeudsIds.length === nbChargeables &&
          (camEnBase?.nd === undefined || brut1.noeudsIds.includes(camEnBase.nd)),
      )
      /**
       * LA SORTIE : la vue globale (le même appel que F) ramène à la racine.
       * L'oracle est le DOCUMENT (n°48) : `node 0` + les 704 traits intacts.
       * Le PIXEL immédiat n'est PAS asserté ici, et c'est mesuré : après un
       * aller-retour à ~10^46 le voyage a déclenché un REBASAGE (cadre
       * recalculé, légitime) et le champ est en zone froide au-delà de la
       * patience d'un banc (autopsié : node 0, cadre valide, 0 px à 4,5 s —
       * un transitoire de RENDU préexistant, pas une perte). Le pixel se
       * prouve deux cas plus bas, sur le rendu FRAIS d'après reload.
       */
      await page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
      await finDuVol(page) // 🌍 VOLE depuis A36 (0,6 à 3 s) : la fin du vol, puis la cuisson
      await dodo(page, 1200)
      await dodo(page, 1200)
      const retour = await page.evaluate(() => ({
        node: window.__encre.camera.node,
        traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      }))
      const pxRacineApres = await pixelsEncre(page, 200, 600)
      j.note(`sortie F post-voyage : pixels immédiats ${pxRacineApres.n} (informatif — zone froide, cf. le cas)`)
      j.cas(
        'gate · la SORTIE (vue globale = touche F) ramène à la RACINE, le document INTACT (la vérité du document, n°48)',
        'node 0 · 704 traits vivants',
        `node ${retour.node} · ${retour.traits} traits`,
        retour.node === 0 && retour.traits === 704,
      )
      // Les 315 profonds SURVIVENT au voyage + flush + reload — et le rendu
      // FRAIS remontre l'encre racine au pixel.
      await flush(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 900)
      const doc1 = await etatDoc(page)
      const profonds1 = Object.entries(doc1.compte).filter(([k]) => k !== '0').reduce((a, [, v]) => a + v, 0)
      j.cas(
        'gate · les 315 nd profonds sont TOUS là après le voyage + flush + reload',
        '704 traits · 315 profonds · 0 préservé',
        `traits ${doc1.total} · profonds ${profonds1} · préservés ${String(doc1.ndPreserves)}`,
        doc1.total === 704 && profonds1 === 315 && (doc1.ndPreserves === 0 || doc1.ndPreserves === null),
      )
      await page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
      await finDuVol(page) // 🌍 VOLE depuis A36 (0,6 à 3 s) : la fin du vol, puis la cuisson
      await dodo(page, 1500)
      const pxFrais = await pixelsEncre(page, 200, 600)
      j.cas(
        'gate · l’encre racine se REVOIT au pixel sur le rendu frais (vue globale après reload)',
        `bande vivante, à ±25 % de ${pxRacineAvant.n} px`,
        `${pxFrais.n} px`,
        pxFrais.n > 0 && Math.abs(pxFrais.n - pxRacineAvant.n) / Math.max(pxRacineAvant.n, 1) < 0.25,
      )
      j.cas('§7a · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §7b/c/d — REPÈRE NEUF PROFOND · TÉLÉPORTATION · B11 ══ */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE (le décor)', segment(300, 260, 900, 260), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      // Un trait à l'étage 1 AVANT la seconde descente : c'est lui qui élargit
      // la BUTÉE de zoom (le plafond suit l'encre la plus fine — sur un
      // document au seul trait racine, la cible 2^65 serait clampée et la
      // caméra resterait au nœud 1, mesuré au run 3). L'étage du REPÈRE (le
      // 2), lui, reste VIERGE : c'est le témoin.
      await tracer(page, cdp, j, 'trait à l’étage 1 (élargit la butée)', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) break section
      const avantPose = await page.evaluate(() => window.__encre.noeuds().entrees.length)
      // §7b — POSER SUR DU VIDE : la matérialisation est LA raison d'être.
      const pose = await page.evaluate(() => {
        const r = window.__encre.reperesOps.ajouter('profond-T5c')
        return r === null ? null : { id: r.id, nd: r.nd, x: r.x, y: r.y, zoom: r.zoom }
      })
      const apresPose = await page.evaluate(() => ({
        entrees: window.__encre.noeuds().entrees.length,
        node: window.__encre.camera.node,
      }))
      const premisseP = j.cas(
        'T5c · poser un repère sur un étage VIERGE le MATÉRIALISE et l’adresse porte nd (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'avant : 1 entrée (le nœud 1, habité) ; après : 2 (le nœud 2 du repère, né VIERGE), repère nd 2',
        `avant ${avantPose} · après ${apresPose.entrees} · repère ${pose ? `nd ${String(pose.nd)}` : 'REFUSÉ'}`,
        avantPose === 1 && apresPose.entrees === 2 && pose !== null && pose.nd === 2,
      )
      if (!premisseP) break section
      // Le trait-pixel du fond (le témoin visuel de l'arrivée), PUIS flush.
      await tracer(page, cdp, j, 'trait-PIXEL au fond (bande y∈[460,540])', segment(300, 500, 900, 500), 2)
      await flush(page)
      const base = await nomBase(page)
      const camBase = await page.evaluate(async (b) => {
        const db = await new Promise((res, rej) => { const rq = indexedDB.open(b); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error) })
        const cam = await new Promise((res, rej) => { const tx = db.transaction('meta', 'readonly'); const q = tx.objectStore('meta').get('camera'); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error) })
        db.close()
        return cam ?? null
      }, base)
      j.cas(
        'T5c · la POSE CAMÉRA a suivi la matérialisation du repère (la re-marque de T5b joue ici aussi)',
        'meta.camera.nd = 2 en base',
        `camera.nd ${String(camBase?.nd)}`,
        camBase?.nd === 2,
      )
      // §7b — fermer/rouvrir, partir AILLEURS, puis LE CLIC : arrivée exacte.
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
      await dodo(page, 1100)
      await page.evaluate(() => window.__encre.reperesOps.allerPredefini('globale'))
      await finDuVol(page) // 🌍 VOLE depuis A36 (0,6 à 3 s) : la fin du vol, puis la cuisson
      await dodo(page, 1200)
      const loin = await page.evaluate(() => window.__encre.camera.node)
      j.cas('prémisse · la vue globale a quitté l’étage', 'node 0', `node ${loin}`, loin === 0)
      await page.evaluate((id) => window.__encre.reperesOps.aller(id), pose.id)
      // A36 + P1 : le clic INTER-étage VOLE (il sautait) — la DESTINATION du vol
      // est la pose exacte dès le clic, l'arrivée l'est au bout du vol.
      const vise = await page.evaluate(() => window.__encre.vol?.().etat?.arrivee ?? null)
      await finDuVol(page)
      const arrive = await page.evaluate(() => window.__encre.camera.poseLocale())
      const pxFond = await pixelsEncre(page, 460, 540)
      j.cas(
        'T5c · le clic INTER-étage VOLE vers la pose EXACTE — destination au bit dès le clic, arrivée au bit, l’encre du fond au pixel (A36 : il sautait)',
        'vol visant node 2 au bit, puis node 2 et pose au bit, bande vivante',
        `vise ${vise === null ? 'AUCUN VOL' : `nd ${vise.nd} ${vise.x === pose.x && vise.zoom === pose.zoom ? 'au bit' : 'DIFFÈRE'}`} · arrivée node ${arrive.nd} · pose ${arrive.x === pose.x && arrive.z === pose.zoom ? 'au bit' : 'DIFFÈRE'} · ${pxFond.n} px`,
        vise !== null && vise.nd === 2 && vise.x === pose.x && vise.y === pose.y && vise.zoom === pose.zoom &&
          arrive.nd === 2 && arrive.x === pose.x && arrive.y === pose.y && arrive.z === pose.zoom && pxFond.n > 0,
      )
      // §7b — INTRA-étage : le vol aussi (A36 : il glissait par les cibles).
      await page.evaluate(() => window.__encre.camera.panDirect(120, 60))
      await dodo(page, 400)
      await page.evaluate((id) => window.__encre.reperesOps.aller(id), pose.id)
      const glisse = await page.evaluate(() => ({ ...window.__encre.camera.poseLocale(), vise: window.__encre.vol?.().etat?.arrivee ?? null }))
      j.cas(
        'T5c · le clic INTRA-étage VOLE : destination au bit, la pose courante en route (A36 : il glissait)',
        'node 2, destination du vol = la pose, x encore en route (≠ cible) sitôt le clic',
        `node ${glisse.nd} · destination ${glisse.vise !== null && glisse.vise.x === pose.x && glisse.vise.zoom === pose.zoom ? 'au bit' : 'DIFFÈRE'} · en-route ${glisse.x !== pose.x}`,
        glisse.nd === 2 && glisse.vise !== null && glisse.vise.nd === 2 && glisse.vise.x === pose.x && glisse.vise.y === pose.y &&
          glisse.vise.zoom === pose.zoom && glisse.x !== pose.x,
      )
      await finDuVol(page)
      // §7c — LA TÉLÉPORTATION (le prérequis du banc T6).
      const tp = await page.evaluate(() => {
        const E = window.__encre
        if (typeof E.teleporter !== 'function') return { sondeAbsente: true }
        const refus = E.teleporter(9, 0, 0, 1)
        const avant = E.camera.node
        const aller = E.teleporter(0, 10, 20, 4)
        const nodeRacine = E.camera.node
        const retour = E.teleporter(2, 5, 6, 2)
        const p = E.camera.poseLocale()
        return { refus, avant, aller, nodeRacine, retour, pose: { nd: p.nd, x: p.x, y: p.y, z: p.z } }
      })
      j.cas(
        'T5c · `teleporter` : aller-retour EXACT, et le nd inconnu est un refus NOMMÉ qui ne bouge pas la caméra (⌛ ROUGE ATTENDU sur l’arbre nu — sonde absente)',
        'refus(9) nommé sans bouger · racine exacte · retour étage 2 au bit',
        tp.sondeAbsente ? 'SONDE ABSENTE' : `refus ${tp.refus.ok === false && /inconnu/.test(tp.refus.raison ?? '')} (resté ${tp.avant}) · racine ${tp.nodeRacine} · retour ${JSON.stringify(tp.pose)}`,
        tp.sondeAbsente !== true && tp.refus.ok === false && /inconnu/.test(tp.refus.raison ?? '') && tp.avant === 2 &&
          tp.aller.ok === true && tp.nodeRacine === 0 &&
          tp.retour.ok === true && tp.pose.nd === 2 && tp.pose.x === 5 && tp.pose.y === 6 && tp.pose.z === 2,
      )
      // §7d — B11 : RECENTRER suit l'étage, dans les deux sens.
      const b11 = await page.evaluate((id) => {
        const E = window.__encre
        // Au fond (node 2) : un repère RACINE recentré depuis l'étage → nd 2.
        const neuf = E.reperesOps.ajouter('temoin-b11')
        E.teleporter(0, 0, 0, 1)
        E.reperesOps.recentrer(neuf.id)
        const apresRacine = E.reperes().reperes.find((r) => r.id === neuf.id)
        E.teleporter(2, 5, 6, 2)
        E.reperesOps.recentrer(id)
        const apresEtage = E.reperes().reperes.find((r) => r.id === id)
        return {
          racine: { nd: apresRacine?.nd, zoom: apresRacine?.zoom },
          etage: { nd: apresEtage?.nd, zoom: apresEtage?.zoom },
        }
      }, pose.id)
      j.cas(
        'B11 · RECENTRER suit l’étage dans les deux sens — jamais une pose d’un référentiel étiquetée de l’autre (⌛ ROUGE ATTENDU sur l’arbre nu)',
        'recentré à la racine : nd absent · recentré à l’étage 2 : nd 2',
        `racine ${JSON.stringify(b11.racine)} · étage ${JSON.stringify(b11.etage)}`,
        b11.racine.nd === undefined && b11.etage.nd === 2,
      )
      j.cas('§7bcd · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ══ §7e — LE REBASAGE N'ATTEINT PAS LE MONDE PROFOND (garde T5c, B-1) ══
   * Le rite d'origine flottante translate le monde de la RACINE ; le monde
   * profond, exprimé dans ses nœuds, doit être INVARIANT. Avant le correctif,
   * la boucle des traits décalait TOUT : les recs profonds recevaient le
   * vecteur racine (~1,5e12) en unités LOCALES puis étaient PERSISTÉS — le
   * repère profond (filtré, immobile) cliquait ensuite dans le vide : le bug
   * n°1 ressuscité par le moteur. Le témoin prouve LES DEUX moitiés : le rite
   * continue de décaler la racine (au dx exact), et le profond ne bouge pas
   * d'un bit. */
  section: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 260, 900, 260), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) break section
      await tracer(page, cdp, j, 'encre PROFONDE (nd 1)', segment(300, 300, 900, 300), 1)
      await tracer(page, cdp, j, 'trait-PIXEL au fond (bande y∈[460,540])', segment(300, 500, 900, 500), 1)
      const rep = await page.evaluate(() => {
        const r = window.__encre.reperesOps.ajouter('profond-B1')
        return r === null ? null : { id: r.id, nd: r.nd, x: r.x, zoom: r.zoom }
      })
      const avantRecs = await page.evaluate(() =>
        window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, nd: s.nd ?? 0, ox: s.originX, wx0: s.wx0 })),
      )
      const premisseR = j.cas(
        'prémisse · encre racine + encre profonde + repère profond (nd 1) en place',
        '3 traits (1 racine, 2 profonds), repère nd 1',
        `traits ${avantRecs.length} · profonds ${avantRecs.filter((s) => s.nd !== 0).length} · repère ${rep ? `nd ${String(rep.nd)}` : 'REFUSÉ'}`,
        avantRecs.length === 3 && avantRecs.filter((s) => s.nd !== 0).length === 2 && rep !== null && rep.nd === 1,
      )
      if (!premisseR) break section
      // Remonter à la racine (saut net), puis LE REBASAGE : |centre|×zoom ≥ 1e12
      // par une pose à 5·10⁹ ×300 (1,5·10¹²), une frame de ticker. Depuis A90,
      // un rite à 1,5·10¹² de position (l'ancien `rebaser(1,5)`) est REFUSÉ :
      // il arrondirait l'origine du nœud 1, resté près de l'ancienne origine
      // (|ox − dx| ≥ 2³³) — c'est `banc:retour-noeud` (L) qui le prouve.
      await page.evaluate(() => window.__encre.teleporter(0, 0, 0, 1))
      await dodo(page, 300)
      const rb = await page.evaluate(() => {
        const X = window.__encre
        X.teleporter(0, 5e9, 2.5e9, 300)
        const avant = { x: X.camera.x, y: X.camera.y }
        X.app.ticker.update(performance.now())
        return { demande: avant, apres: { x: X.camera.x, y: X.camera.y }, rebase: X.camera.x !== avant.x || X.camera.y !== avant.y }
      })
      const apresRecs = await page.evaluate(() =>
        window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, nd: s.nd ?? 0, ox: s.originX, wx0: s.wx0 })),
      )
      const dx = rb.demande.x - rb.apres.x
      const racineAvant = avantRecs.find((s) => s.nd === 0)
      const racineApres = apresRecs.find((s) => s.id === racineAvant.id)
      const premisseRb = j.cas(
        'prémisse · le rebasage a EU LIEU et le rite fait toujours son travail RACINE (le rec racine décalé du dx exact)',
        'rebase vrai, dx ~5e9, originX racine décalé de dx au bit',
        `rebase ${rb.rebase} · dx ${dx.toExponential(2)} · racine ${racineApres.ox === racineAvant.ox - dx ? 'décalée au bit' : 'PAS décalée du dx'}`,
        rb.rebase === true && Math.abs(dx) >= 1e9 && racineApres.ox === racineAvant.ox - dx,
      )
      if (!premisseRb) break section
      const profondsIntacts = avantRecs
        .filter((s) => s.nd !== 0)
        .every((av) => {
          const ap = apresRecs.find((s) => s.id === av.id)
          return ap !== undefined && ap.ox === av.ox && ap.wx0 === av.wx0
        })
      j.cas(
        'B-1 · le monde PROFOND est INVARIANT par le rite — recs au BIT dans leur nœud (⌛ ROUGE ATTENDU sur l’arbre T5c-avant-B-1)',
        'originX et wx0 des 2 traits profonds identiques avant/après le rebasage',
        profondsIntacts ? 'au bit' : `DÉCALÉS (ex : ${JSON.stringify(apresRecs.find((s) => s.nd !== 0))})`,
        profondsIntacts,
      )
      // Le re-clic du repère profond APRÈS le rebasage : l'encre au pixel — au
      // bout du VOL (A36), plus au bout d'une attente fixe.
      await page.evaluate((id) => window.__encre.reperesOps.aller(id), rep.id)
      await finDuVol(page)
      const arrive = await page.evaluate(() => window.__encre.camera.poseLocale())
      const pxApresRebase = await pixelsEncre(page, 460, 540)
      j.cas(
        'B-1 · le repère profond retrouve son encre APRÈS le rebasage (⌛ ROUGE ATTENDU sur l’arbre T5c-avant-B-1)',
        'node 1, pose au bit, bande vivante',
        `node ${arrive.nd} · pose ${arrive.x === rep.x && arrive.z === rep.zoom ? 'au bit' : 'DIFFÈRE'} · ${pxApresRebase.n} px`,
        arrive.nd === 1 && arrive.x === rep.x && arrive.z === rep.zoom && pxApresRebase.n > 0,
      )
      j.cas('§7e · aucune erreur de page', '0 pageerror', erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
})
