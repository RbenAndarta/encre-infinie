/**
 * BANC DU DÉPÔT DES PALETTES (le C1 des palettes) — la palette glissée, dans
 * l'onglet Palettes de Couleurs, atterrit EXACTEMENT là où l'espace de dépôt
 * était affiché au moment du lâcher.
 *
 * Même oracle que `banc-depot-calques` (C1), et il lit le RENDU : juste avant
 * le lâcher, la séquence des rangées affichées (`.pal-rangées`) et la place de
 * l'espace (`.drop-gap`) parmi elles, rangée tenue mise à part ; juste après,
 * la séquence rendue. Il exige :
 *  · que les rangées NON emportées gardent leur ordre (la palette fixe en tête) ;
 *  · que la rangée tenue arrive À LA PLACE de l'espace ;
 *  · que la liste rendue dise la même chose que le DOCUMENT des palettes
 *    (`localStorage['encre-palettes-v2']`, ordre et palette active) ;
 *  · un espace collé à la rangée tenue (dépôt sans effet) = document inchangé.
 *
 * CAS : en DESCENDANT et en MONTANT, lâché en moitié HAUTE et en moitié BASSE ;
 * les VOISINS immédiats (dessus, dessous, deux moitiés) ; les EXTRÉMITÉS (tout
 * en haut sous la palette fixe, tout en bas) ; la palette ACTIVE déplacée (elle
 * reste active) ; l'ORDRE relu après un RECHARGEMENT.
 *
 * CONTRE-PREUVES : l'oracle relu avec l'espace décalé d'un cran (doit tomber) ;
 * l'espace du PRODUIT déplacé d'un cran juste avant le lâcher (doit tomber) ;
 * une palette active lue à la place d'une autre (doit tomber).
 *
 * ROUGE SUR LA BASE (cb5d688) : descendre en moitié haute et monter en moitié
 * basse atterrissent un cran à côté de l'espace (le dépôt ne reçoit que l'index
 * de la rangée la plus proche, sans le côté).
 *
 * DEPUIS COULEURS T9 (B8), les rangées sont des CARTES (`.pal-carte`, saisies
 * par leur en-tête) et la palette se crée par le menu « + » : mêmes cas, même
 * oracle, fenêtre plus haute (six cartes de 116 doivent tenir à l'écran — le
 * glisser ne fait pas défiler la liste). La liste refaite PENDANT le geste
 * (4b) vient d'un thème appliqué d'un second pointeur : le ✕ armé et son
 * désarmement à 4 s ont disparu avec les rangées.
 *
 *   ENCRE_HEADED=0 ENCRE_URL=http://127.0.0.1:4296/ npm run banc:depot-palettes
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-depot-palettes')
if (new URL(BASE).port === '7331') throw new Error('banc-depot-palettes : port protégé')
const W = 1470
const H = 1400
const N = 6

/* ─────────────────────────── outillage ─────────────────────────── */

const ouvertCouleurs = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))

/** Ouvre Couleurs sur l'onglet Palettes (titre de l'onglet, gardé par les deux arbres). */
async function ongletPalettes(page) {
  for (let i = 0; i < 3 && !(await ouvertCouleurs(page)); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(160)
  }
  if (!(await ouvertCouleurs(page))) throw new Error('le panneau Couleurs refuse de s’ouvrir')
  await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
  await frame(page, 2)
}

/** Le DOCUMENT des palettes : ordre des noms (fixe exclue, elle n'est pas
 * écrite) et nom de la palette active. */
const docPal = (page) =>
  page.evaluate(() => {
    const o = JSON.parse(localStorage.getItem('encre-palettes-v2') ?? 'null')
    if (o === null) return { ordre: [], active: null }
    const active = o.palettes.find((p) => p.id === o.active)?.nom ?? (o.active === 'defaut' ? 'Défaut' : null)
    return { ordre: o.palettes.map((p) => p.nom), active }
  })

/** La liste RENDUE, dans l'ordre du DOM : rangées (nom, fixe, tenue, active) et espace. */
const lire = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('#selecteur-couleur .pal-rangées')
    const out = []
    for (const e of d.children) {
      if (e.classList.contains('drop-gap')) {
        out.push({ gap: true })
        continue
      }
      if (!e.classList.contains('pal-carte')) continue
      out.push({
        cle: e.querySelector('.nom')?.textContent ?? '?',
        fixe: e.classList.contains('fixe'),
        tenue: e.classList.contains('glisse'),
        active: e.classList.contains('actif'),
      })
    }
    return { rangees: out }
  })

/** Juge un dépôt : `pre` lu juste avant le lâcher, `post` juste après, `doc` le
 * document des palettes après le lâcher. `decale` : contre-preuve d'oracle. */
function juger(pre, post, doc, tenue, decale = 0) {
  const seq = pre.rangees.filter((r) => !r.gap)
  const gi = pre.rangees.findIndex((r) => r.gap)
  if (gi < 0) return { ok: false, raison: 'aucun espace affiché avant le lâcher' }
  const p = pre.rangees.slice(0, gi).filter((r) => !r.gap && r.cle !== tenue).length + decale
  const reste = seq.filter((r) => r.cle !== tenue).map((r) => r.cle)
  const postCles = post.rangees.filter((r) => !r.gap).map((r) => r.cle)
  const prev = pre.rangees[gi - 1]
  const next = pre.rangees[gi + 1]
  const collee = (prev && prev.tenue) || (next && next.tenue)
  const ordreGarde = JSON.stringify(postCles.filter((c) => c !== tenue)) === JSON.stringify(reste)
  const auGap = postCles[p] === tenue
  const fixeEnTete = post.rangees[0]?.fixe === true
  const docEgal = JSON.stringify(doc.ordre) === JSON.stringify(post.rangees.filter((r) => !r.gap && !r.fixe).map((r) => r.cle))
  return {
    ok: ordreGarde && auGap && fixeEnTete && docEgal,
    collee,
    mesure: { place: p, arrivee: postCles.indexOf(tenue), ordreGarde, auGap, fixeEnTete, docEgal },
  }
}

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

/** La boîte d'une carte rendue, par son nom. La prise (`x`, `prise`) se fait
 * sur la gauche du nom, dans l'en-tête : loin du « … » et de la grille (un posé
 * sur la grille choisit une couleur). La CIBLE, elle, se vise dans la carte
 * entière (`top`, `h`) : c'est sa moitié qui décide du côté. */
const boite = (page, cle) =>
  page.evaluate((k) => {
    for (const e of document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')) {
      if (e.querySelector('.nom')?.textContent !== k) continue
      const r = e.getBoundingClientRect()
      const n = e.querySelector('.nom').getBoundingClientRect()
      return { x: n.left + Math.min(16, n.width / 2), prise: n.top + n.height / 2, top: r.top, h: r.height, bottom: r.bottom }
    }
    return null
  }, cle)

/**
 * Un glisser réel : prise sur `source`, puis la pointe à la fraction `frac`
 * (0 = haut, 1 = bas) de la rangée `cible`, mesurée AVANT la prise dans le
 * layout naturel (celui que mesure le produit). Lit la liste juste avant le
 * lâcher, lâche, relit. `saboterGap` déplace l'espace du produit d'un cran.
 */
async function glisser(page, source, cible, frac, o = {}) {
  const s = await boite(page, source)
  if (s === null) throw new Error(`source ${source} absente`)
  const t = await boite(page, cible)
  if (t === null) throw new Error(`cible ${cible} absente`)
  const y0 = s.prise
  const y = t.top + t.h * frac
  await page.mouse.move(s.x, y0)
  await page.mouse.down()
  await page.mouse.move(s.x, y0 + Math.sign(y - y0 || 1) * 12, { steps: 3 })
  await page.mouse.move(s.x, y, { steps: 8 })
  await page.mouse.move(s.x, y + 0.5)
  await frame(page, 2)
  if (o.saboterGap) await page.evaluate(() => { const g = document.querySelector('#selecteur-couleur .drop-gap'); const n = g?.nextElementSibling; if (g && n) n.after(g) })
  const pre = await lire(page)
  await page.mouse.up()
  await page.waitForTimeout(160)
  await frame(page, 2)
  const post = await lire(page)
  return { pre, post }
}

/** Fabrique N palettes « Ma palette », « Ma palette 2 »… par le menu « + » du produit. */
async function decor(page) {
  await ongletPalettes(page)
  for (let i = 0; i < N; i++) {
    await page.click('#selecteur-couleur .cc-pal-creer')
    await page.waitForTimeout(40)
    await page.click('#pal-menu button:has-text("Créer une palette")')
    await page.waitForTimeout(60)
  }
  await frame(page, 2)
  const d = await docPal(page)
  if (d.ordre.length !== N) throw new Error(`prémisse : ${d.ordre.length} palettes au lieu de ${N}`)
  return d.ordre
}

/* ─────────────────────────── le banc ─────────────────────────── */

await jouer('DÉPÔT DES PALETTES — le lâcher atterrit où l’espace est affiché (C1 des palettes)', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  try {
    /** Un cas : glisse `source` sur `cible` à `frac`, juge au rendu et au document. */
    const cas = async (nom, source, cible, frac, o = {}) => {
      const d0 = await docPal(page)
      const { pre, post } = await glisser(page, source, cible, frac, o)
      const d1 = await docPal(page)
      const r = juger(pre, post, d1, source)
      if (o.saboterGap) return j.cas(`CONTRE-PREUVE — ${nom}`, 'atterrit où l’espace est affiché', r.mesure ?? r.raison, r.ok, { contrePreuve: true })
      if (r.collee) {
        return j.cas(`${nom} — espace contre la rangée tenue : dépôt SANS effet`, 'document inchangé',
          JSON.stringify(d1.ordre) === JSON.stringify(d0.ordre) ? 'inchangé' : `CHANGÉ ${d0.ordre} → ${d1.ordre}`, JSON.stringify(d1.ordre) === JSON.stringify(d0.ordre))
      }
      const ok = j.cas(`${nom} — atterrit à la place de l’espace`, 'ordre gardé · à l’espace · fixe en tête · document = liste', r.mesure ?? r.raison, r.ok)
      if (o.contrePreuve) {
        const rd = juger(pre, post, d1, source, 1)
        j.cas(`CONTRE-PREUVE — ${nom}, oracle relu un cran plus bas`, 'atterrit', rd.mesure, rd.ok, { contrePreuve: true })
      }
      return ok
    }

    let P = []
    void P
    await section(j, '1. deux sens × deux moitiés', async () => {
      P = await decor(page)
      // Chaque cas relit l'ORDRE COURANT (le précédent l'a changé) et vise par
      // rang : 1re → 4e en descendant, 6e → 2e en montant — jamais des voisins.
      const rang = async () => (await docPal(page)).ordre
      let L = await rang()
      await cas('1a · DESCENDRE la 1re → moitié HAUTE de la 4e (le C1)', L[0], L[3], 0.25, { contrePreuve: true })
      L = await rang()
      await cas('1b · DESCENDRE la 1re → moitié BASSE de la 4e', L[0], L[3], 0.75)
      L = await rang()
      await cas('1c · MONTER la 6e → moitié HAUTE de la 2e', L[5], L[1], 0.25)
      L = await rang()
      await cas('1d · MONTER la 6e → moitié BASSE de la 2e (le jumeau du C1)', L[5], L[1], 0.75)
    })

    await section(j, '2. voisins', async () => {
      const L = (await docPal(page)).ordre
      await cas('2a · voisin du DESSOUS, moitié haute', L[2], L[3], 0.25)
      const L2 = (await docPal(page)).ordre
      await cas('2b · voisin du DESSOUS, moitié basse', L2[2], L2[3], 0.75)
      const L3 = (await docPal(page)).ordre
      await cas('2c · voisin du DESSUS, moitié basse', L3[3], L3[2], 0.75)
      const L4 = (await docPal(page)).ordre
      await cas('2d · voisin du DESSUS, moitié haute', L4[3], L4[2], 0.25)
    })

    await section(j, '3. extrémités', async () => {
      const L = (await docPal(page)).ordre
      await cas('3a · tout en HAUT (moitié haute de la première palette, sous la fixe)', L[3], L[0], 0.25)
      const L2 = (await docPal(page)).ordre
      await cas('3b · tout en BAS (moitié basse de la dernière palette)', L2[1], L2[N - 1], 0.75)
      const L3 = (await docPal(page)).ordre
      await cas('l’espace du produit déplacé d’un cran avant le lâcher', L3[0], L3[3], 0.25, { saboterGap: true })
      // La pointe sur la rangée FIXE « Défaut » elle-même : rien ne se dépose
      // au-dessus d'elle — l'espace s'ouvre sous elle, la palette y arrive.
      const L4 = (await docPal(page)).ordre
      const { pre, post } = await glisser(page, L4[3], 'Défaut', 0.5)
      const d4 = await docPal(page)
      const r4 = juger(pre, post, d4, L4[3])
      const gi = pre.rangees.findIndex((r) => r.gap)
      j.cas('3c · pointe sur la rangée FIXE : espace SOUS elle, la palette arrive en tête des déplaçables', 'espace 2ᵉ · fixe en tête · à l’espace',
        { espace: gi, premiere: pre.rangees[0]?.cle, ...(r4.mesure ?? { raison: r4.raison }) },
        gi === 1 && pre.rangees[0]?.fixe === true && r4.ok && d4.ordre[0] === L4[3])
    })

    await section(j, '4. palette active déplacée', async () => {
      const L = (await docPal(page)).ordre
      const vise = L[1]
      const b = await boite(page, vise)
      await page.mouse.click(b.x, b.prise)
      await page.waitForTimeout(120)
      const d0 = await docPal(page)
      j.cas('4 · PRÉMISSE — un clic active la palette visée', vise, d0.active, d0.active === vise)
      await cas('4 · la palette ACTIVE descendue en moitié haute', vise, L[4], 0.25)
      const d1 = await docPal(page)
      const rendue = (await lire(page)).rangees.filter((r) => r.active).map((r) => r.cle)
      j.cas('4 · elle reste ACTIVE (document et rendu)', `${vise} · [${vise}]`, { doc: d1.active, rendue }, d1.active === vise && rendue.length === 1 && rendue[0] === vise)
      // CONTRE-PREUVE : l'activité qui suivrait la PLACE au lieu de la palette
      // (un id d'active relu par son rang) — la palette arrivée au rang que
      // l'active occupait avant le geste. Elle n'est jamais l'active : si elle
      // l'était, l'activité aurait suivi le rang.
      const auRang = d1.ordre[L.indexOf(vise)]
      j.cas('CONTRE-PREUVE — l’active lue au RANG qu’elle avait avant le geste', auRang, { doc: d1.active, rendue }, d1.active === auRang || rendue[0] === auRang, { contrePreuve: true })
      // CONTRE-PREUVE : l'indicateur du DOM saboté — l'aplat `actif` déplacé sur
      // une AUTRE palette ; la même assertion (document ET rendu) doit tomber.
      await page.evaluate((nom) => {
        const rs = [...document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')]
        for (const e of rs) e.classList.toggle('actif', e.querySelector('.nom')?.textContent === nom)
      }, d1.ordre.find((n) => n !== vise))
      const rendueSab = (await lire(page)).rangees.filter((r) => r.active).map((r) => r.cle)
      j.cas('CONTRE-PREUVE — aplat « actif » du DOM posé sur une autre palette, lu « elle reste active »', `${vise} · [${vise}]`, { doc: d1.active, rendue: rendueSab },
        d1.active === vise && rendueSab.length === 1 && rendueSab[0] === vise, { contrePreuve: true })
      // le rendu saboté est refait par un vrai rendu des palettes : la
      // présentation re-choisie (depuis T9, rouvrir l'onglet ne reconstruit plus
      // des cartes inchangées)
      await page.click('#selecteur-couleur .cc-segment button.actif')
      await frame(page, 2)
    })

    for (const [ou, cibleX] of [['sur la TOILE (loin à gauche du panneau)', async () => ({ x: 200, y: null })],
      ['AILLEURS DANS LE PANNEAU (sur les vignettes de thèmes)', async () => page.evaluate(() => { const r = document.querySelector('#selecteur-couleur .cc-themes').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })]]) {
    await section(j, `4c. lâcher HORS de la liste, ${ou}`, async () => {
      // Le geste s'annule, rien ne bouge.
      const L = (await docPal(page)).ordre
      const s = await boite(page, L[1])
      const t = await boite(page, L[4])
      const y0 = s.prise
      await page.mouse.move(s.x, y0)
      await page.mouse.down()
      await page.mouse.move(s.x, y0 + 12, { steps: 3 })
      await page.mouse.move(s.x, t.top + t.h * 0.25, { steps: 6 })
      await frame(page, 2)
      const gapPendant = (await lire(page)).rangees.some((r) => r.gap)
      const dehors = await cibleX()
      await page.mouse.move(dehors.x, dehors.y ?? t.top + t.h * 0.25, { steps: 10 })
      await frame(page, 2)
      await page.mouse.up()
      await page.waitForTimeout(160)
      await frame(page, 2)
      const d = await docPal(page)
      const apres = (await lire(page)).rangees
      j.cas(`4c · lâché ${ou} : annulé, document et liste inchangés, aucun espace restant`, `espace pendant · [${L}]`,
        { gapPendant, ordre: d.ordre, espaceApres: apres.some((r) => r.gap) },
        gapPendant && JSON.stringify(d.ordre) === JSON.stringify(L) && !apres.some((r) => r.gap) &&
          JSON.stringify(apres.filter((r) => !r.fixe).map((r) => r.cle)) === JSON.stringify(L))
    })
    }

    await section(j, '4b. liste refaite PENDANT le geste', async () => {
      // Un thème appliqué d'un SECOND pointeur pendant le glisser REFAIT la liste
      // (`majPalettes`) : la carte tenue est alors détachée. On repasse contre
      // sa propre place (dépôt sans effet), puis on lâche sur une vraie cible.
      const L = (await docPal(page)).ordre
      const n0 = erreurs.length
      const s = await boite(page, L[0])
      const t = await boite(page, L[3])
      await page.evaluate((nom) => {
        for (const e of document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')) if (e.querySelector('.nom')?.textContent === nom) e.__tenue = true
      }, L[0])
      const y0 = s.prise
      const yCible = t.top + t.h * 0.25
      await page.mouse.move(s.x, y0)
      await page.mouse.down()
      await page.mouse.move(s.x, y0 + 12, { steps: 3 })
      await page.mouse.move(s.x, yCible, { steps: 6 })
      await page.evaluate(() => {
        const b = document.querySelector('#selecteur-couleur .cc-theme')
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 77, pointerType: 'touch', isPrimary: false, button: 0, buttons: 1 }))
      })
      await frame(page, 2)
      const refaite = await page.evaluate(() => ![...document.querySelectorAll('#selecteur-couleur .pal-rangées > .pal-carte')].some((e) => e.__tenue === true))
      // contre sa propre place (sans effet), puis la vraie cible
      await page.mouse.move(s.x, y0, { steps: 4 })
      await page.mouse.move(s.x, y0 + 0.5)
      await page.mouse.move(s.x, yCible, { steps: 6 })
      await page.mouse.move(s.x, yCible + 0.5)
      await frame(page, 2)
      const pre = await lire(page)
      await page.mouse.up()
      await page.waitForTimeout(160)
      await frame(page, 2)
      const post = await lire(page)
      const d = await docPal(page)
      const r = juger(pre, post, d, L[0])
      j.cas('4b · PRÉMISSE — liste refaite pendant le geste (thème appliqué d’un second pointeur)', 'refaite', { refaite }, refaite)
      j.cas('4b · liste refaite pendant le geste : 0 erreur de page, le dépôt arrive à l’espace', '0 erreur · à l’espace',
        { erreurs: erreurs.slice(n0, n0 + 2), ...(r.mesure ?? { raison: r.raison }) }, erreurs.length === n0 && r.ok)
    })

    await section(j, '5. rechargement', async () => {
      const avant = (await lire(page)).rangees.map((r) => r.cle)
      const docAvant = await docPal(page)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null)
      await ongletPalettes(page)
      const apres = (await lire(page)).rangees.map((r) => r.cle)
      const docApres = await docPal(page)
      j.cas('5 · RECHARGEMENT : même ordre rendu, même document, même active', JSON.stringify(avant), { apres, active: docApres.active },
        JSON.stringify(apres) === JSON.stringify(avant) && JSON.stringify(docApres) === JSON.stringify(docAvant))
    })

    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
