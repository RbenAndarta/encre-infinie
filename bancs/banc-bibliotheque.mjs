/**
 * BANC DE LA BIBLIOTHÈQUE VIVANTE (moteur de brosses, tranche L1) — une brosse
 * devient une DÉFINITION qu'on duplique, règle, renomme et supprime, et AUCUN
 * trait posé ne relit jamais sa brosse : il porte son instantané. Joué au vrai
 * Chrome (headless), par les VRAIS contrôles (popover, curseurs, boutons, invite
 * de renommage) et de vrais gestes (CDP, stylet), lu au TAMPON PRÉSENTÉ.
 *
 *  (D) DUPLIQUER : le Stylo réglé hors de son usine sur TOUTES ses familles de
 *      réglages (taille, opacité, lissage, effilage, embout, grain, courbe de
 *      pression, dynamique, stabilisation, inclinaison, couleur) → « Dupliquer »
 *      → la copie « Stylo 2 » est la brosse courante, rangée dans la famille du
 *      Stylo, et son instantané est CELUI de la source, frère pour frère ; la
 *      copie réglée au curseur (taille, opacité) ne touche pas le Stylo ; un
 *      trait tracé avec la copie porte la copie, un trait du Stylo le Stylo ;
 *      récentes, pied du popover ; Renommer / Supprimer grisés sur l'usine.
 *  (P) PERSISTANCE ET INSTANTANÉ (sans `?seed` : la persistance écrit) : un trait
 *      tracé avec la copie ; la copie MODIFIÉE ensuite → l'ancien trait ne change
 *      pas (immédiat, après un aller-retour de zoom ×8, après rechargement) ;
 *      renommée puis rechargée → elle revient, nom et réglages ; supprimée (deux
 *      temps) → le trait reste au pixel, après rechargement aussi, et après un
 *      aller-retour `.encre` ; la base des brosses n'en garde rien ; les trois
 *      sorties de la suppression armée (minuterie, popover, outil).
 *  (X) EXPÉRIMENTAL : une copie de l'Aérographe (`?labo=1`) est rangée sous
 *      « Aérographe » ; rouverte SANS le drapeau, ni sa tuile ni sa récente ne se
 *      montrent (jamais un outil actif sans sa tuile).
 *  (O) À L'OCTET (`ENCRE_TEMOIN_URL`) : un document SANS brosse perso (tracé sur
 *      le TÉMOIN, importé des deux côtés) → IndexedDB et `.encre` réexporté
 *      identiques à l'octet ; et la base des brosses n'est pas créée.
 *  (L) COÛT : `brushParams()` (le seul appel du posé que la tranche touche), en
 *      ns par appel, arbre contre témoin.
 *  (R) RECHARGEMENT NU (garde L1, BLOQUANT) : le dernier réglage d'une perso posé au
 *      curseur du popover — aucun repos, aucun `vider` — puis F5 (deux fois) et
 *      fermeture d'onglet : il revient, comme celui du Stylo (`localStorage`).
 *      ROUGE sans `tx.commit()` : l'écriture du départ mourait avec le document.
 *  (E) LE DRAPEAU EXPÉRIMENTAL TOMBE SOUS LA GOMME (garde L1) : Aérographe → gomme
 *      → drapeau décoché → bouton Brosse : on revient au Stylo, tuile visible (la
 *      base rendait l'Aérographe sans tuile) ; et, invariant FORCÉ (outil =
 *      Aérographe sans tuile), « Dupliquer » refuse et le dit — aucune copie
 *      invisible écrite sur le disque.
 *  (Z) LA DYNAMIQUE À ZÉRO SURVIT (garde L1, préexistant) : le Fusain (usine
 *      +0,25) ramené à 0 dans le Studio est relu 0 après rechargement (la base le
 *      relisait 0,25 : le zéro n'était pas écrit).
 *
 * Le CORPUS au pixel (`?seed=100000` ×3 vues, `?seed=8000`, document de Reda,
 * `legacy`) est le banc existant `banc:couverture-temoin`, joué arbre ↔ témoin.
 *
 * ROUGE SUR LA BASE : jouer ce banc avec `ENCRE_URL` = le témoin (pas de bouton
 * « Dupliquer », pas de brosse perso). CONTRE-PREUVES : un décalage d'un pixel se
 * voit (P) ; un instantané altéré d'un seul frère ne vaut pas l'original (D) ; un
 * document d'UN trait de plus n'est pas l'octet du témoin (O). Le SABOTAGE « le
 * trait relit la définition courante au lieu de son instantané » se joue en
 * servant un arbre saboté sur `ENCRE_URL` : (P) doit y tomber.
 *
 *     ENCRE_URL=http://127.0.0.1:5490/ ENCRE_TEMOIN_URL=http://127.0.0.1:5491/ npm run banc:bibliotheque
 *     BANC_SEUL=D,P …   (sections)
 */

import { gunzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_TEMOIN_URL ?? null
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
/** `ENCRE_MODE=legacy` : (P) en meshes individuels (`?legacy=1`), leçon n°27. */
const MODE = process.env.ENCRE_MODE ?? 'direct'
const joue = (k) => SEUL === null || SEUL.includes(k)
const W = 1200
const H = 800
const R = { x: 150, y: 300, w: 900, h: 200 }

/* ───────────────────────────── instruments ───────────────────────────── */

async function capturer(page, r = R) {
  const b64 = await page.evaluate((r) => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(r.w * r.h * 4)
    gl.readPixels(r.x, gl.drawingBufferHeight - r.y - r.h, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return btoa(s)
  }, r)
  return Buffer.from(b64, 'base64')
}
/** Pixels différents entre deux captures (lignes du tampon), avec un décalage horizontal optionnel. */
function differents(a, b, decalage = 0, r = R) {
  let n = 0
  for (let j = 0; j < r.h; j++) {
    for (let i = decalage; i < r.w; i++) {
      const p = (j * r.w + i) * 4
      const q = (j * r.w + i - decalage) * 4
      if (a[p] !== b[q] || a[p + 1] !== b[q + 1] || a[p + 2] !== b[q + 2]) n++
    }
  }
  return n
}
/** Pixels ENCRÉS (assez loin du papier) — un trait absent ne se compare pas « identique ». */
function encre(a, r = R) {
  const f = [a[0], a[1], a[2]]
  let n = 0
  for (let i = 0; i < r.w * r.h * 4; i += 4) if (Math.abs(a[i] - f[0]) + Math.abs(a[i + 1] - f[1]) + Math.abs(a[i + 2] - f[2]) > 60) n++
  return n
}
async function stable(page, r = R) {
  let prec = null
  for (let k = 0; k < 40; k++) {
    await page.waitForTimeout(120)
    await frame(page, 3)
    const c = await capturer(page, r)
    if (prec !== null && differents(c, prec, 0, r) === 0) return c
    prec = c
  }
  return prec
}

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/** Ouvre la bibliothèque (le popover des brosses) par son bouton, comme la main. */
async function ouvrirBiblio(page) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
}
async function fermerBiblio(page) {
  if (await visible(page, '#brosses')) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (await visible(page, '#brosses')) throw new Error('la bibliothèque de brosses ne se ferme pas')
}
/** Un bouton de la rangée « Gérer » (L1), par son libellé ; `null` s'il n'existe pas (témoin). */
async function boutonGerer(page, texte) {
  return page.evaluate((t) => {
    const b = [...document.querySelectorAll('#brosses .reglage button')].find((x) => x.textContent.trim() === t)
    return b === undefined ? null : { disabled: b.disabled, title: b.title }
  }, texte)
}
async function cliquerGerer(page, texte) {
  const ok = await page.evaluate((t) => {
    const b = [...document.querySelectorAll('#brosses .reglage button')].find((x) => x.textContent.trim() === t)
    if (b === undefined) return false
    b.setAttribute('data-banc-cible', '1')
    return true
  }, texte)
  if (!ok) return false
  await page.click('[data-banc-cible="1"]')
  await page.evaluate(() => document.querySelector('[data-banc-cible="1"]')?.removeAttribute('data-banc-cible'))
  await page.waitForTimeout(100)
  return true
}
/** Un curseur de la bibliothèque, désigné par son LIBELLÉ (« Taille », « Opacité »), par `input` puis `change`. */
async function poserCurseur(page, libelle, v) {
  return page.evaluate(({ libelle, v }) => {
    const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === libelle)
    const c = r?.querySelector("input[type='range']")
    if (!c) return false
    c.value = String(v)
    c.dispatchEvent(new Event('input', { bubbles: true }))
    c.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { libelle, v })
}
/** Le Stylo est l'outil d'OUVERTURE : on le vérifie au lieu de retaper sa tuile — un
 * tap sur la tuile ACTIVE ouvre le Studio (geste Procreate), pas la brosse. */
async function surStylo(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'pen') await choisirOutil(page, 'stylo')
}
/** Tape la tuile `titre` (bibliothèque ouverte) — SEULEMENT si elle n'est pas déjà
 * l'active : un tap sur la tuile active ouvre le Studio. */
async function taperTuile(page, titre) {
  const active = await page.evaluate((t) => document.querySelector(`#brosses .grille button[title="${t}"]`)?.classList.contains('actif') ?? null, titre)
  if (active === null) return false
  if (!active) {
    await page.click(`#brosses .grille button[title="${titre}"]`)
    await page.waitForTimeout(100)
  }
  return true
}
/** Dans le Studio OUVERT : choisit la section (par son libellé EXACT — « Dynamique »
 * n'est pas « Dynamique de couleur ») et pose le curseur `libelle` à `v`, par
 * `input` puis `change` (le lâcher — un repos du Studio). `v === null` : lit
 * seulement la valeur que le Studio affiche. */
async function studioRegler(page, section, libelle, v) {
  return page.evaluate(({ section, libelle, v }) => {
    const s = [...document.querySelectorAll('#studio-sections button')].find((x) => x.textContent.trim() === section)
    if (s === undefined) return null
    const r = s.getBoundingClientRect()
    s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
    const ligne = [...document.querySelectorAll('#studio-reglages .reglage')].find(
      (x) => x.querySelector('label')?.textContent === libelle && x.getBoundingClientRect().height > 0,
    )
    const c = ligne?.querySelector("input[type='range']")
    if (!c) return { titre: document.getElementById('studio-outil')?.textContent ?? null, curseur: false }
    const lu = Number(c.value)
    if (v !== null) {
      c.value = String(v)
      c.dispatchEvent(new Event('input', { bubbles: true }))
      c.dispatchEvent(new Event('change', { bubbles: true }))
    }
    return { titre: document.getElementById('studio-outil')?.textContent ?? null, curseur: true, lu, apres: Number(c.value) }
  }, { section, libelle, v })
}
/** Referme le Studio par sa croix (un repos). */
async function fermerStudio(page) {
  await page.evaluate(() => document.getElementById('studio-fermer')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
  await page.waitForTimeout(150)
}
/** Attend que l'app d'une page (re)chargée soit prête. */
async function pret(page) {
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await frame(page, 3)
}
const toast = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
const outil = (page) => page.evaluate(() => window.__encre.tools.tool)
const biblio = (page) => page.evaluate(() => (typeof window.__encre.tools.bibliotheque === 'function' ? window.__encre.tools.bibliotheque() : null))
const tuiles = (page) => page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
const instantane = (page) => page.evaluate(() => (typeof window.__encre.tools.instantane === 'function' ? window.__encre.tools.instantane() : null))

/** Le dernier trait vivant, lu sur le DOCUMENT (leçon n°48). */
const dernierTrait = (page) =>
  page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    const s = vivants[vivants.length - 1]
    return s ? { id: s.id, n: s.points.length / 3, size: s.brush.size, alpha: s.alpha, clefs: Object.keys(s.brush).sort() } : null
  })
/** Une vague horizontale à pression montante (le geste du banc, toujours le même). */
const vague = (x0, x1, y, n = 70) => {
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    pts.push([x0 + (x1 - x0) * t, y + 22 * Math.sin(t * Math.PI * 3), 0.35 + 0.6 * t])
  }
  return pts
}
/** Attend (≤ 5 s) que la bibliothèque relue porte une brosse perso nommée `nom` — la base répond en asynchrone. */
async function attendrePerso(page, nom) {
  for (let k = 0; k < 50; k++) {
    const b = await biblio(page)
    const p = b?.find((x) => !x.usine && x.nom === nom)
    if (p) return p
    await page.waitForTimeout(100)
  }
  return null
}
async function recharger(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await frame(page, 3)
}
/** Tout ce qui est en vol part sur le disque : réglages au repos, brosses, document. */
async function vider(page) {
  await page.evaluate(async () => {
    const t = window.__encre.tools
    t.flushTaper()
    if (typeof t.brossesEcrites === 'function') await t.brossesEcrites()
    await window.__encre.flushEcritures()
  })
}
/** La base des brosses, relue BRUTE (refermée aussitôt). `null` = elle n'existe pas. */
const baseBrosses = (page) =>
  page.evaluate(async () => {
    const noms = (await indexedDB.databases()).map((d) => d.name)
    if (!noms.includes('encre-brosses')) return null
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('encre-brosses')
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
    try {
      if (!db.objectStoreNames.contains('brosses')) return { magasins: Array.from(db.objectStoreNames), brosses: [] }
      const recs = await new Promise((res, rej) => {
        const tx = db.transaction('brosses', 'readonly')
        const q = tx.objectStore('brosses').getAll()
        tx.oncomplete = () => res(q.result)
        tx.onerror = () => rej(tx.error)
      })
      return { magasins: Array.from(db.objectStoreNames), brosses: recs.map((r) => ({ id: r.id, nom: r.nom, moteur: r.moteur, taille: r.reglages?.base?.size })) }
    } finally {
      db.close()
    }
  })

await jouer('BANC DE LA BIBLIOTHÈQUE VIVANTE (L1) — dupliquer, renommer, supprimer ; le trait porte son instantané', async (j) => {
  /* ─────────────── (D) dupliquer : la copie reçoit TOUT, la source ne bouge pas ─────────────── */
  if (joue('D')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      const dup = await boutonGerer(page, 'Dupliquer')
      j.cas('(D) la bibliothèque porte « Dupliquer » (actif sur une brosse)', 'présent, actif', dup, dup !== null && dup.disabled === false)
      if (dup === null) {
        j.cas('(D) une brosse se duplique', 'bouton « Dupliquer »', 'absent — la bibliothèque est une liste fermée', false)
      } else {
        const ren = await boutonGerer(page, 'Renommer')
        const sup = await boutonGerer(page, 'Supprimer')
        j.cas('(D) sur une brosse d’USINE, Renommer et Supprimer sont grisés et disent pourquoi', 'grisés, infobulle « usine »',
          { ren, sup }, ren?.disabled === true && sup?.disabled === true && /usine/.test(ren.title) && /usine/.test(sup.title))
        // Le Stylo réglé hors de son usine sur CHAQUE famille de réglages.
        const ref = await instantane(page)
        const essai = {
          ...ref,
          base: { ...ref.base, size: 9, opacity: 0.8, streamline: 0.5, taperStart: 1, taperEnd: 1.5, taperTip: 0.2, taperLie: false, tip: 'flat', grain: 0.3 },
          courbe: [[0, 0], [0.4, 0.7], [1, 1]],
          dyn: 0.3,
          stab: [0.2, 0.3, 0.1],
          tilt: [0.4, 30],
          couleur: [0.1, 0.15, 0, 0, 0.05, 0],
        }
        const pose = await page.evaluate((p) => window.__encre.tools.poserInstantane(p), essai)
        const avant = await instantane(page)
        j.cas('(D) prémisse : le Stylo porte l’essai sur ses SIX familles (base, courbe, dynamique, stabilisation, inclinaison, couleur)',
          'posé, ≠ usine', { pose, dyn: avant?.dyn, stab: avant?.stab, tilt: avant?.tilt, couleur: avant?.couleur, courbe: avant?.courbe },
          pose === true && JSON.stringify(avant) !== JSON.stringify(ref) && avant.dyn === 0.3 && avant.courbe.length === 3)
        await cliquerGerer(page, 'Dupliquer')
        const id = await outil(page)
        const b = await biblio(page)
        const entree = b?.find((x) => x.id === id) ?? null
        j.cas('(D) « Dupliquer » : la copie est la brosse courante, « Stylo 2 », famille du Stylo, moteur Stylo',
          'perso-…, Stylo 2, encrage, pen', entree,
          typeof id === 'string' && id.startsWith('perso-') && entree?.nom === 'Stylo 2' && entree.famille === 'encrage' && entree.moteur === 'pen' && entree.usine === false)
        const t = await tuiles(page)
        j.cas('(D) sa tuile est dans la grille (titre = son nom), les 16 d’usine aussi', '17 tuiles dont « Stylo 2 »', { n: t.length, copie: t.includes('Stylo 2') },
          t.length === 17 && t.includes('Stylo 2') && t.includes('Stylo (p)'))
        const copie = await instantane(page)
        j.cas('(D) l’instantané de la copie EST celui de la source, frère pour frère', 'égaux (JSON)', { egal: JSON.stringify(copie) === JSON.stringify(avant) },
          JSON.stringify(copie) === JSON.stringify(avant))
        j.cas('(D) contre-preuve : un seul frère altéré (dynamique) ne vaut pas l’original', 'égaux (JSON)', 'comparé',
          JSON.stringify({ ...copie, dyn: -0.3 }) === JSON.stringify(avant), { contrePreuve: true })
        // La copie réglée aux CURSEURS du popover (le chemin de la main).
        const c1 = await poserCurseur(page, 'Taille', 11)
        const c2 = await poserCurseur(page, 'Opacité', 0.6)
        const regle = await instantane(page)
        j.cas('(D) la copie se règle aux curseurs (taille 11, opacité 0,6)', '11 · 0.6', { c1, c2, taille: regle?.base?.size, opacite: regle?.base?.opacity },
          c1 && c2 && regle?.base?.size === 11 && regle?.base?.opacity === 0.6)
        j.cas('(D) le pied du popover nomme la copie', 'Stylo 2', await page.evaluate(() => document.querySelector('#brosses .nom-outil')?.textContent),
          (await page.evaluate(() => document.querySelector('#brosses .nom-outil')?.textContent)) === 'Stylo 2')
        // Le Stylo n'a pas bougé.
        await page.click('#brosses .grille button[title="Stylo (p)"]')
        await page.waitForTimeout(100)
        const stylo = await instantane(page)
        j.cas('(D) régler la copie ne touche pas le Stylo (instantané d’avant, au champ près)', 'égaux', { outil: await outil(page), egal: JSON.stringify(stylo) === JSON.stringify(avant) },
          JSON.stringify(stylo) === JSON.stringify(avant))
        const rec = await page.evaluate(() => ({
          liste: window.__encre.tools.brossesRecentes(),
          puces: [...document.querySelectorAll('#brosses .recentes button')].map((x) => x.textContent),
        }))
        j.cas('(D) récentes : le Stylo puis la copie, en tête, et leurs puces', '[pen, perso-…], puces Stylo · Stylo 2', rec,
          rec.liste[0] === 'pen' && rec.liste[1] === id && rec.puces.includes('Stylo') && rec.puces.includes('Stylo 2'))
        // Tracer avec la copie puis avec le Stylo : chaque trait porte SA brosse.
        await page.click('#brosses .grille button[title="Stylo 2"]')
        await page.waitForTimeout(100)
        await fermerBiblio(page)
        await geste(cdp, vague(250, 900, 360), { type: 'pen' })
        await frame(page, 3)
        const tc = await dernierTrait(page)
        await choisirOutil(page, 'stylo')
        await geste(cdp, vague(250, 900, 460), { type: 'pen' })
        await frame(page, 3)
        const ts = await dernierTrait(page)
        j.cas('(D) le trait de la copie porte la copie (taille 11, opacité 0,6), celui du Stylo le Stylo (9, 0,8)', '11/0.6 · 9/0.8',
          { copie: tc && [tc.size, tc.alpha], stylo: ts && [ts.size, ts.alpha] },
          tc?.size === 11 && tc?.alpha === 0.6 && ts?.size === 9 && ts?.alpha === 0.8)
        j.cas('(D) un trait ne porte AUCUNE référence de brosse (clefs de `BrushOptions` seules)', 'pas de clef perso/id',
          tc?.clefs, tc !== null && !tc.clefs.some((k) => /perso|brosse|^id$/i.test(k)))
        // « Réinitialiser » une perso la ramène à son POINT DE RETOUR (l'état de sa
        // création), jamais à l'usine de son moteur.
        await ouvrirBiblio(page)
        await page.click('#brosses .grille button[title="Stylo 2"]')
        await page.waitForTimeout(100)
        const resetAvant = await boutonGerer(page, 'Réinitialiser')
        const okReset = await cliquerGerer(page, 'Réinitialiser')
        const apresReset = await instantane(page)
        const resetApres = await boutonGerer(page, 'Réinitialiser')
        j.cas('(D) « Réinitialiser » une perso : retour à son point de retour (l’instantané à la duplication, pas l’usine du Stylo), puis grisé',
          'actif → retour exact → grisé', { avant: resetAvant?.disabled, clic: okReset, egal: JSON.stringify(apresReset) === JSON.stringify(avant), apres: resetApres?.disabled },
          resetAvant?.disabled === false && okReset && JSON.stringify(apresReset) === JSON.stringify(avant) && resetApres?.disabled === true)
      }
      j.cas('(D) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (P) persistance, et le trait qui ne relit jamais sa brosse ─────────────── */
  if (joue('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: MODE === 'legacy' ? '?legacy=1' : '', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(P) une brosse perso se crée', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        // RÉGLÉE DANS LE STUDIO (le chemin de la main) : un second tap sur la tuile
        // ACTIVE ouvre le Studio, section « Propriétés », curseur « Taille » ; la
        // croix le referme — un point de repos, où la brosse part sur le disque.
        await page.click('#brosses .grille button[title="Stylo 2"]')
        await page.waitForTimeout(200)
        const studio = await studioRegler(page, 'Propriétés', 'Taille', 10)
        await fermerStudio(page)
        // Attendre les écritures DÉJÀ parties (aucune n'est déclenchée ici) : c'est le
        // repos du Studio qui doit l'avoir écrite, pas le banc.
        await page.evaluate(() => window.__encre.tools.brossesEcrites())
        const ecriteAuRepos = await baseBrosses(page)
        j.cas('(P) la copie s’ouvre et se règle dans le STUDIO (titre = son nom), et le repos de fermeture l’écrit sur le disque', 'Stylo 2, taille 10 sur le disque',
          { studio, disque: ecriteAuRepos }, studio?.titre === 'Stylo 2' && studio.curseur === true && ecriteAuRepos?.brosses?.[0]?.taille === 10)
        await fermerBiblio(page)
        await geste(cdp, vague(250, 950, 400), { type: 'pen' })
        const t0 = await dernierTrait(page)
        const img0 = await stable(page)
        j.cas('(P) prémisse : un trait tracé avec la copie, taille 10, encré', 'taille 10, > 2 000 px d’encre', { taille: t0?.size, encre: encre(img0) },
          t0?.size === 10 && encre(img0) > 2000)
        // MODIFIER la brosse APRÈS avoir tracé — l'ancien trait vu à ×1, puis à ×4 et
        // ×8 : deux paliers jamais visités avant la modification, donc une
        // RECUISSON de LOD qui relit le trait (le ×8 de référence vient d'une page
        // jumelle, même geste, sans modification).
        const pose = await page.evaluate(() => window.__encre.pose())
        await ouvrirBiblio(page)
        await poserCurseur(page, 'Taille', 4)
        await poserCurseur(page, 'Opacité', 0.5)
        await fermerBiblio(page)
        const img1 = await stable(page)
        const vues = {}
        for (const z of [4, 8]) {
          await page.evaluate(({ p, z }) => window.__encre.teleporter(0, p.x, p.y, p.zoom * z), { p: pose, z })
          vues[z] = await stable(page)
        }
        await page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), pose)
        const img2 = await stable(page)
        // La page JUMELLE : même brosse (Stylo réglé à 10, copie), même geste, jamais modifiée.
        const J = await ouvrir({ base: BASE, query: '?seed=0' + (MODE === 'legacy' ? '&legacy=1' : ''), w: W, h: H })
        const refs = {}
        try {
          await surStylo(J.page)
          await ouvrirBiblio(J.page)
          await cliquerGerer(J.page, 'Dupliquer')
          await poserCurseur(J.page, 'Taille', 10)
          await fermerBiblio(J.page)
          await geste(J.cdp, vague(250, 950, 400), { type: 'pen' })
          const pj = await J.page.evaluate(() => window.__encre.pose())
          refs[1] = await stable(J.page)
          for (const z of [4, 8]) {
            await J.page.evaluate(({ p, z }) => window.__encre.teleporter(0, p.x, p.y, p.zoom * z), { p: pj, z })
            refs[z] = await stable(J.page)
          }
        } finally {
          await J.fermer()
        }
        const d = { immediat: differents(img0, img1), retour: differents(img0, img2), x4: differents(refs[4], vues[4]), x8: differents(refs[8], vues[8]), jumelle: differents(refs[1], img0), encreX8: encre(refs[8]) }
        j.cas('(P) modifier la brosse APRÈS avoir tracé : l’ancien trait ne change pas à l’écran — immédiat, et au retour à ×1 après ×4 et ×8', '0 px · 0 px',
          { immediat: d.immediat, retour: d.retour }, d.immediat === 0 && d.retour === 0)
        /*
         * La RECUISSON : ×4 et ×8 sont des paliers jamais visités avant la
         * modification, donc le trait y est RE-tessellé — depuis son instantané,
         * ou depuis la brosse modifiée si un défaut la relisait. La référence vient
         * d'une page JUMELLE (même brosse, même geste, jamais modifiée). Deux
         * exécutions d'un trait NEUF ne sont pas égales au pixel (horloge des
         * gestes au grain de Chrome, harnais) : mesuré 8 px à ×1, 8 à ×4, 4 à ×8
         * sur l'arbre (sur ~10 000 px d'encre à ×8). La tolérance de 64 px se juge
         * contre le défaut qu'elle doit voir : le sabotage « le trait relit sa
         * brosse » rend des MILLIERS de pixels (la taille passe de 10 à 4).
         */
        j.cas('(P) …et RECUIT à ×4 et ×8 (paliers jamais visités) : identique à la page jumelle non modifiée, au bruit de l’horloge des gestes près (≤ 64 px)',
          '≤ 64 px · ≤ 64 px', { x4: d.x4, x8: d.x8, bruitX1: d.jumelle, encreX8: d.encreX8 }, d.x4 <= 64 && d.x8 <= 64 && d.encreX8 > 2000)
        // RENOMMER par le vrai bouton (invite système).
        await ouvrirBiblio(page)
        page.once('dialog', (d) => void d.accept('Encre fine'))
        await cliquerGerer(page, 'Renommer')
        const apresNom = await page.evaluate((id) => ({
          nom: window.__encre.tools.nomDe(id),
          tuile: !!document.querySelector('#brosses .grille button[title="Encre fine"]'),
          pied: document.querySelector('#brosses .nom-outil')?.textContent,
        }), id)
        j.cas('(P) « Renommer » : nom, tuile et pied du popover suivent', 'Encre fine ×3', apresNom,
          apresNom.nom === 'Encre fine' && apresNom.tuile && apresNom.pied === 'Encre fine')
        page.once('dialog', (d) => void d.accept('   '))
        await cliquerGerer(page, 'Renommer')
        await page.waitForTimeout(80)
        const refus = { nom: await page.evaluate((id) => window.__encre.tools.nomDe(id), id), toast: await toast(page) }
        j.cas('(P) un nom VIDE est refusé, et c’est dit', 'nom gardé, « vide »', refus, refus.nom === 'Encre fine' && /vide/.test(refus.toast))
        // La MÉMOIRE de la perso (Brush Size Memory) : l'emplacement 1 enregistre
        // l'état courant (« − » = c'est l'état courant) ; il doit revenir du disque.
        const memoire = () =>
          page.evaluate(() => {
            const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === 'Mémoire')
            return r ? [...r.querySelectorAll('button')].map((b) => b.textContent) : null
          })
        await page.evaluate(() => {
          const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === 'Mémoire')
          r?.querySelector('button')?.setAttribute('data-banc-mem', '1')
        })
        await page.click('[data-banc-mem="1"]')
        await page.waitForTimeout(100)
        const memAvant = await memoire()
        await fermerBiblio(page)
        // RECHARGER.
        await vider(page)
        await recharger(page)
        const relue = await attendrePerso(page, 'Encre fine')
        const img3 = await stable(page)
        const reglee = relue === null ? null : await page.evaluate((id) => {
          const t = window.__encre.tools
          t.choisirBrosse(id)
          const f = t.facets()
          return { taille: f.size.value, opacite: f.opacity.value, nom: f.nom }
        }, relue.id)
        j.cas('(P) rechargée : la brosse perso revient — même id, nom, moteur, et ses DERNIERS réglages (4 · 0,5)', 'Encre fine, pen, 4, 0.5',
          { relue, reglee }, relue !== null && relue.id === id && relue.moteur === 'pen' && reglee?.taille === 4 && reglee?.opacite === 0.5 && reglee?.nom === 'Encre fine')
        await ouvrirBiblio(page)
        const memApres = await memoire()
        await fermerBiblio(page)
        j.cas('(P) rechargée : sa MÉMOIRE revient (emplacement 1 = l’état courant, « − »)', '− + + + des deux côtés', { avant: memAvant, apres: memApres },
          JSON.stringify(memAvant) === '["−","+","+","+"]' && JSON.stringify(memApres) === JSON.stringify(memAvant))
        j.cas('(P) rechargée : l’ancien trait est identique au pixel (relu depuis son instantané)', '0 px', differents(img0, img3), differents(img0, img3) === 0)
        j.cas('(P) contre-preuve : décalée d’un pixel', '0 px', differents(img0, img3, 1), differents(img0, img3, 1) === 0, { contrePreuve: true })
        const bb = await baseBrosses(page)
        j.cas('(P) la base des brosses (à part du document) porte la brosse, à jour', '1 brosse, Encre fine, taille 4', bb,
          bb !== null && bb.brosses.length === 1 && bb.brosses[0].nom === 'Encre fine' && bb.brosses[0].taille === 4)
        // Les TROIS sorties de la suppression armée.
        await ouvrirBiblio(page)
        await cliquerGerer(page, 'Supprimer')
        const arme1 = await boutonGerer(page, 'Confirmer')
        await page.waitForTimeout(4300)
        const apresMinuterie = await boutonGerer(page, 'Supprimer')
        await cliquerGerer(page, 'Supprimer')
        await fermerBiblio(page)
        await ouvrirBiblio(page)
        const apresPopover = await boutonGerer(page, 'Supprimer')
        await cliquerGerer(page, 'Supprimer')
        await page.click('#brosses .grille button[title="Stylo (p)"]')
        await page.waitForTimeout(100)
        await page.click('#brosses .grille button[title="Encre fine"]')
        await page.waitForTimeout(100)
        const apresOutil = await boutonGerer(page, 'Supprimer')
        j.cas('(P) suppression armée : « Confirmer », puis désarmée par la minuterie (4 s), la fermeture du popover, le changement d’outil',
          'armé ; Supprimer ×3', { arme1: arme1 !== null, apresMinuterie: apresMinuterie !== null, apresPopover: apresPopover !== null, apresOutil: apresOutil !== null },
          arme1 !== null && apresMinuterie !== null && apresPopover !== null && apresOutil !== null)
        j.cas('(P) rien n’a été supprimé par les gestes désarmés', 'toujours là', await page.evaluate((id) => window.__encre.tools.nomDe(id), id),
          (await biblio(page))?.some((x) => x.id === id) === true)
        // SUPPRIMER (deux temps).
        await cliquerGerer(page, 'Supprimer')
        await cliquerGerer(page, 'Confirmer')
        const apresSuppr = { outil: await outil(page), existe: (await biblio(page))?.some((x) => x.id === id), toast: await toast(page), tuile: (await tuiles(page)).includes('Encre fine') }
        j.cas('(P) « Supprimer » puis « Confirmer » : la brosse disparaît, l’outil revient au Stylo, et c’est dit', 'pen, absente, toast',
          apresSuppr, apresSuppr.outil === 'pen' && apresSuppr.existe === false && !apresSuppr.tuile && /supprimée/.test(apresSuppr.toast) && /Stylo/.test(apresSuppr.toast))
        await fermerBiblio(page)
        const img4 = await stable(page)
        j.cas('(P) supprimée : le trait déjà posé avec elle est identique au pixel', '0 px', differents(img0, img4), differents(img0, img4) === 0)
        await vider(page)
        await recharger(page)
        await page.waitForTimeout(600)
        const img5 = await stable(page)
        const bb2 = await baseBrosses(page)
        const b2 = await biblio(page)
        j.cas('(P) supprimée puis rechargée : absente de la bibliothèque et de la base, le trait identique au pixel', '0 perso, base vide, 0 px',
          { perso: b2?.filter((x) => !x.usine).length, base: bb2, px: differents(img0, img5) },
          b2?.filter((x) => !x.usine).length === 0 && bb2 !== null && bb2.brosses.length === 0 && differents(img0, img5) === 0)
        j.cas('(P) les récentes n’ont pas gardé la brosse supprimée', 'sans perso-…', await page.evaluate(() => window.__encre.tools.brossesRecentes()),
          !(await page.evaluate(() => window.__encre.tools.brossesRecentes())).some((x) => x.startsWith('perso-')))
        // ALLER-RETOUR .encre (le document ne porte aucune trace de la brosse).
        const poseF = await page.evaluate(() => window.__encre.pose())
        await page.evaluate(() => window.__encre.encreExporter(false))
        const b64 = await page.evaluate(() => window.__encre.encreOctets())
        const brut = gunzipSync(Buffer.from(b64, 'base64'))
        const man = brut.subarray(12, 12 + brut.readUInt32LE(8)).toString('utf8')
        j.cas('(P) le .encre ne nomme aucune brosse perso (le trait porte son instantané)', 'aucun « perso- »', { perso: man.includes('perso-') }, !man.includes('perso-'))
        const B = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
        try {
          const imp = await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
          await B.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), poseF)
          const img6 = await stable(B.page)
          j.cas('(P) aller-retour .encre (brosse supprimée) : le trait identique au pixel', '0 px', { import: imp?.ok, px: differents(img0, img6) },
            imp?.ok === true && differents(img0, img6) === 0)
          j.cas('(P) aucune erreur de page (import)', '[]', B.erreurs, B.erreurs.length === 0)
        } finally {
          await B.fermer()
        }
      }
      j.cas('(P) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (X) une copie de l'Aérographe suit le drapeau expérimental ─────────────── */
  if (joue('X')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(X) une copie de l’Aérographe', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        const e = (await biblio(page))?.find((x) => x.id === id)
        const section = await page.evaluate(() => {
          const s = [...document.querySelectorAll('#brosses .famille')].find((x) => x.querySelector('.famille-titre')?.textContent === 'Aérographe')
          return s ? [...s.querySelectorAll('.grille button')].map((b) => b.title) : null
        })
        j.cas('(X) la copie de l’Aérographe est rangée sous « Aérographe », moteur à couverture', 'Aérographe 2, aerographe',
          { e, section }, e?.nom === 'Aérographe 2' && e?.moteur === 'aerographe' && section?.includes('Aérographe 2') === true)
        await fermerBiblio(page)
        await vider(page)
        await page.goto(new URL('?seed=0', BASE).href, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 3)
        await page.waitForTimeout(500)
        const b = await biblio(page)
        await ouvrirBiblio(page)
        const t = await tuiles(page)
        const puces = await page.evaluate(() => [...document.querySelectorAll('#brosses .recentes button')].map((x) => x.textContent))
        const sectionVisible = await page.evaluate(() => {
          const s = [...document.querySelectorAll('#brosses .famille')].find((x) => x.querySelector('.famille-titre')?.textContent === 'Aérographe')
          return s ? s.style.display !== 'none' : null
        })
        j.cas('(X) sans le drapeau : la copie est connue, mais ni sa tuile, ni sa puce récente, ni la section ne se montrent', '16 tuiles, aucune « Aérographe »',
          { connue: b?.some((x) => x.id === id), tuiles: t.length, aero: t.filter((x) => x.startsWith('Aérographe')), puces, sectionVisible },
          b?.some((x) => x.id === id) === true && t.length === 16 && !t.some((x) => x.startsWith('Aérographe')) && !puces.some((x) => x.startsWith('Aérographe')) && sectionVisible === false)
      }
      j.cas('(X) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (O) un document SANS brosse perso : identique à l'octet ─────────────── */
  if (joue('O')) {
    if (TEMOIN === null) {
      j.nonJoue('(O) à l’octet', 'ENCRE_TEMOIN_URL absent : servir un export de la base (git archive) sur un second port')
    } else {
      // Le document est tracé sur le TÉMOIN (un trait tracé sur l'arbre serait un trait neuf, horodaté autrement).
      const T = await ouvrir({ base: TEMOIN, query: '?seed=0', w: W, h: H })
      let b64 = null
      let b64plus = null
      try {
        await surStylo(T.page)
        await geste(T.cdp, vague(250, 900, 340), { type: 'pen' })
        await choisirOutil(T.page, 'surligneur')
        await geste(T.cdp, vague(250, 900, 420), { type: 'pen' })
        await choisirOutil(T.page, 'fusain')
        await geste(T.cdp, vague(250, 900, 500), { type: 'pen' })
        await frame(T.page, 3)
        await T.page.evaluate(() => window.__encre.encreExporter(false))
        b64 = await T.page.evaluate(() => window.__encre.encreOctets())
        await choisirOutil(T.page, 'stylo')
        await geste(T.cdp, vague(250, 900, 560), { type: 'pen' })
        await frame(T.page, 3)
        await T.page.evaluate(() => window.__encre.encreExporter(false))
        b64plus = await T.page.evaluate(() => window.__encre.encreOctets())
      } finally {
        await T.fermer()
      }
      const baseBrute = (page) =>
        page.evaluate(async () => {
          await window.__encre.flushEcritures()
          const noms = (await indexedDB.databases()).map((d) => d.name).sort()
          const db = await new Promise((res, rej) => {
            const r = indexedDB.open('encre-infinie')
            r.onsuccess = () => res(r.result)
            r.onerror = () => rej(r.error)
          })
          try {
            const recs = await new Promise((res, rej) => {
              const tx = db.transaction('strokes', 'readonly')
              const q = tx.objectStore('strokes').getAll()
              tx.oncomplete = () => res(q.result)
              tx.onerror = () => rej(tx.error)
            })
            return {
              bases: noms,
              version: db.version,
              stores: Array.from(db.objectStoreNames).sort(),
              recs: recs.filter((r) => !r.deleted).sort((x, y) => x.id - y.id).map((r) => `${r.v}:${Object.keys(r).sort().join(',')}:${JSON.stringify(r.brush)}`),
            }
          } finally {
            db.close()
          }
        })
      const fichier = async (page) => {
        await page.evaluate(() => window.__encre.encreExporter(false))
        const brut = gunzipSync(Buffer.from(await page.evaluate(() => window.__encre.encreOctets()), 'base64'))
        const lm = brut.readUInt32LE(8)
        const m = JSON.parse(brut.subarray(12, 12 + lm).toString('utf8'))
        delete m.date
        delete m.build
        return { manifeste: JSON.stringify(m), region: brut.subarray(12 + lm).toString('base64') }
      }
      const A = await ouvrir({ base: BASE, query: '', w: W, h: H })
      const B = await ouvrir({ base: TEMOIN, query: '', w: W, h: H })
      let fb = null
      try {
        await A.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        const ba = await baseBrute(A.page)
        const bb = await baseBrute(B.page)
        j.cas('(O) IndexedDB du document : arbre ≡ témoin (version, magasins, v, clefs et brosse de chaque trait)', 'identiques, 3 traits',
          { egal: JSON.stringify({ ...ba, bases: null }) === JSON.stringify({ ...bb, bases: null }), n: ba.recs.length, version: ba.version },
          JSON.stringify({ ...ba, bases: null }) === JSON.stringify({ ...bb, bases: null }) && ba.recs.length === 3)
        j.cas('(O) sans brosse perso, la base des brosses N’EST PAS créée (mêmes bases que le témoin)', 'bases identiques, sans encre-brosses',
          { arbre: ba.bases, temoin: bb.bases }, JSON.stringify(ba.bases) === JSON.stringify(bb.bases) && !ba.bases.includes('encre-brosses'))
        const fa = await fichier(A.page)
        fb = await fichier(B.page)
        j.cas('(O) .encre réexporté : manifeste (hors date et build) et région binaire identiques à l’octet', 'identiques',
          { manifeste: fa.manifeste === fb.manifeste, region: fa.region === fb.region }, fa.manifeste === fb.manifeste && fa.region === fb.region)
        j.cas('(O) aucune erreur de page', '[] []', [A.erreurs, B.erreurs], A.erreurs.length + B.erreurs.length === 0)
      } finally {
        await A.fermer()
        await B.fermer()
      }
      const C = await ouvrir({ base: BASE, query: '', w: W, h: H })
      try {
        await C.page.evaluate((b) => window.__encre.encreImporter(b), b64plus)
        const fc = await fichier(C.page)
        j.cas('(O) contre-preuve : un document d’UN trait de plus n’est pas l’octet du témoin', 'identiques', { manifeste: fc.manifeste === fb.manifeste, region: fc.region === fb.region },
          fc.manifeste === fb.manifeste && fc.region === fb.region, { contrePreuve: true })
      } finally {
        await C.fermer()
      }
    }
  }

  /* ─────────────── (R) le dernier réglage survit à un rechargement NU ─────────────── */
  if (joue('R')) {
    const { page: p0, erreurs, fermer } = await ouvrir({ base: BASE, query: '', w: W, h: H })
    try {
      let page = p0
      const ctx = page.context()
      await surStylo(page)
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(R) une brosse perso se crée', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        const nom = await page.evaluate((id) => window.__encre.tools.nomDe(id), id)
        // La CRÉATION est sur le disque (elle n'est pas l'objet du cas).
        await page.evaluate(() => window.__encre.tools.brossesEcrites())
        const essais = []
        const lire = (p, idLu) =>
          p.evaluate((idLu) => {
            const t = window.__encre.tools
            const o = { perso: null, usine: null }
            if (t.choisirBrosse(idLu)) o.perso = t.facets().size.value
            t.choisirBrosse('pen')
            o.usine = t.facets().size.value
            return o
          }, idLu)
        for (const [k, depart] of ['reload', 'reload', 'close'].entries()) {
          const vPerso = [3, 5, 8][k]
          const vUsine = [4.5, 7.5, 10.5][k]
          // L'usine (le Stylo) puis la perso, AUX CURSEURS du popover — le DERNIER
          // geste est un cran sur la perso, qui reste l'outil courant. Aucun repos.
          await ouvrirBiblio(page)
          await taperTuile(page, 'Stylo (p)')
          await poserCurseur(page, 'Taille', vUsine)
          await taperTuile(page, nom)
          await poserCurseur(page, 'Taille', vPerso)
          if (depart === 'reload') {
            await page.reload({ waitUntil: 'load' })
            await pret(page)
          } else {
            await page.close({ runBeforeUnload: true })
            await new Promise((r) => setTimeout(r, 300))
            page = await ctx.newPage()
            await page.goto(BASE, { waitUntil: 'load' })
            await pret(page)
          }
          const relue = await attendrePerso(page, nom)
          const lu = relue === null ? { perso: null, usine: null } : await lire(page, relue.id)
          essais.push({ depart: depart === 'reload' ? 'F5' : 'onglet fermé', attendu: [vPerso, vUsine], lu: [lu.perso, lu.usine] })
        }
        j.cas('(R) le DERNIER réglage d’une perso (curseur, sans repos) survit au F5 ×2 et à la fermeture de l’onglet — comme celui du Stylo',
          '3/3 perso · 3/3 usine', essais, essais.every((e) => e.lu[0] === e.attendu[0] && e.lu[1] === e.attendu[1]))
      }
      j.cas('(R) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (E) le drapeau expérimental tombe sous la gomme ─────────────── */
  if (joue('E')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      // La case des Préférences, par son `change` (le chemin du réglage).
      const drapeau = (v) =>
        page.evaluate((v) => {
          const e = document.getElementById('pref-experimental')
          if (e === null) return false
          e.checked = v
          e.dispatchEvent(new Event('change', { bubbles: true }))
          return true
        }, v)
      const okD = await drapeau(true)
      await page.waitForTimeout(80)
      await ouvrirBiblio(page)
      const okA = await taperTuile(page, 'Aérographe')
      await fermerBiblio(page)
      await page.keyboard.press('e')
      await page.waitForTimeout(80)
      const avant = await outil(page)
      await drapeau(false)
      await page.waitForTimeout(80)
      await page.click('#btn-brosse')
      await page.waitForTimeout(150)
      const apres = await page.evaluate(() => {
        const t = window.__encre.tools
        const b = [...document.querySelectorAll('#brosses .grille button')]
        return { outil: t.tool, tuileActive: b.some((x) => x.classList.contains('actif') && x.isConnected) }
      })
      j.cas('(E) Aérographe → gomme → drapeau décoché → bouton Brosse : retour au Stylo, sa tuile active est dans la bibliothèque',
        'eraser → pen, tuile active visible', { okD, okA, avant, apres }, okD && okA && avant === 'eraser' && apres.outil === 'pen' && apres.tuileActive)
      // DÉFENSE : l'invariant FORCÉ (l'état que la garde atteignait avant le correctif).
      const defense = await page.evaluate(async () => {
        const t = window.__encre.tools
        if (typeof t.dupliquerBrosse !== 'function') return null
        t.tool = 'aerographe'
        const r = t.dupliquerBrosse()
        const perso = t.bibliotheque().filter((x) => !x.usine).length
        t.choisirBrosse('pen')
        await t.brossesEcrites()
        const bases = (await indexedDB.databases()).map((d) => d.name)
        return { r, perso, base: bases.includes('encre-brosses'), toast: document.getElementById('toast')?.textContent ?? '' }
      })
      j.cas('(E) défense, invariant FORCÉ (outil = Aérographe sans tuile) : « Dupliquer » refuse et le DIT — aucune copie, aucune base',
        'null, 0 perso, pas de base, toast « Expérimental »', defense,
        defense !== null && defense.r === null && defense.perso === 0 && defense.base === false && /Expérimental/.test(defense.toast))
      j.cas('(E) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (Z) la dynamique ramenée à zéro survit au rechargement ─────────────── */
  if (joue('Z')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '', w: W, h: H })
    try {
      // Le Studio du Fusain : la tuile choisie, puis un second tap sur la tuile
      // ACTIVE ; section « Dynamique », curseur « Vitesse → taille » (lu, ou posé).
      const studioFusain = async (v) => {
        await ouvrirBiblio(page)
        await taperTuile(page, 'Fusain')
        await page.click('#brosses .grille button[title="Fusain"]')
        await page.waitForTimeout(200)
        const r = await studioRegler(page, 'Dynamique', 'Vitesse → taille', v)
        await fermerStudio(page)
        return { outil: await outil(page), ...r }
      }
      const pose = await studioFusain(0)
      await vider(page)
      await recharger(page)
      const relu = await studioFusain(null)
      j.cas('(Z) Fusain (dynamique d’usine +0,25) ramené à 0 dans le Studio : relu 0 après rechargement', 'usine 0.25 → posé 0 → relu 0',
        { pose, relu }, pose.lu === 0.25 && pose.apres === 0 && relu.outil === 'fusain' && relu.titre === 'Fusain' && relu.lu === 0)
      j.cas('(Z) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (L) le coût du posé : `brushParams()` ─────────────── */
  if (joue('L')) {
    const mesure = async (base) => {
      const P = await ouvrir({ base, query: '?seed=0', w: W, h: H })
      try {
        return await P.page.evaluate(() => {
          const t = window.__encre.tools
          let acc = 0
          for (let i = 0; i < 20000; i++) acc += t.brushParams().size
          const tours = []
          for (let k = 0; k < 7; k++) {
            const t0 = performance.now()
            for (let i = 0; i < 50000; i++) acc += t.brushParams().size
            tours.push(((performance.now() - t0) * 1e6) / 50000)
          }
          tours.sort((a, b) => a - b)
          return { nsMedian: Math.round(tours[3]), nsMin: Math.round(tours[0]), acc: acc > 0 }
        })
      } finally {
        await P.fermer()
      }
    }
    const a = await mesure(BASE)
    if (TEMOIN === null) {
      j.note(`(L) brushParams() arbre : ${a.nsMedian} ns/appel (médiane de 7 × 50 000) — témoin absent, pas de comparaison`)
      j.nonJoue('(L) coût arbre ↔ témoin', 'ENCRE_TEMOIN_URL absent')
    } else {
      const b = await mesure(TEMOIN)
      j.cas('(L) brushParams() — un appel par trait posé — reste du même ordre que le témoin (≤ ×1,5 + 100 ns, médiane)', '≤ ×1,5 + 100 ns',
        { arbre: a, temoin: b }, a.nsMedian <= b.nsMedian * 1.5 + 100)
    }
  }
})
