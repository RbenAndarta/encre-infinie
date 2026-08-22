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

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

/* ───────────────────────────── helpers ───────────────────────────── */

/** Attente RÉELLE + frames : le fondu de naissance court sur performance.now
 * (n°41/46) — des ticks seuls ne l'avancent pas. */
const dodo = async (page, ms = 400) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) return
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) return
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
      if (!premisse) return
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
        'bandeau « préservés » affiché, enabled=false',
        `visible ${bd.visible} · enabled ${String(ecr.enabled)} · « ${bd.texte.slice(0, 60)}… »`,
        bd.visible === true && ecr.enabled === false && bd.texte.includes('préservés'),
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      if (!(await descendre(page, j, 1, 2 ** 33))) return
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) return
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) return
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
      if (!premisse) return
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 260, 900, 260), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) return
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) return
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      // REMONTÉE à l'étage 1, PUIS le trait-pixel : entre son tracé et le
      // flush, la caméra ne bouge plus — la pose sauvée est celle du tracé,
      // le rechargement doit remontrer la même encre au même endroit.
      await poserZoom(page, 2 ** 33)
      const cam = await page.evaluate(() => window.__encre.etageCam())
      if (!j.cas('prémisse · la remontée rend le nœud 1', 'node 1', `node ${cam.node}`, cam.node === 1)) return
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) return
      await tracer(page, cdp, j, 'trait à l’étage 1', segment(300, 300, 900, 300), 1)
      if (!(await descendre(page, j, 2, 2 ** 33 * 2 ** 32))) return
      await tracer(page, cdp, j, 'trait à l’étage 2', segment(300, 300, 900, 300), 2)
      await flush(page)
      // LE FICHIER SAIN — l'archive de secours, prise AVANT le sinistre.
      const b64 = await page.evaluate(async () => {
        const r = await window.__encre.encreExporter(false)
        return r.ok ? window.__encre.encreOctets() : null
      })
      if (!j.cas('prémisse · l’export `.encre` profond sort', 'base64 non nul', b64 === null ? 'REFUS' : `${b64.length} car.`, b64 !== null)) return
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
      if (!premisseB1) return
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
  {
    const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
    try {
      await tracer(page, cdp, j, 'trait de RACINE', segment(300, 300, 900, 300), 0)
      if (!(await descendre(page, j, 1, 2 ** 33))) return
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
  {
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
})
