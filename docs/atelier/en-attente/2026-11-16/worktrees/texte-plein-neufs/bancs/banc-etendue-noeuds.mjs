/**
 * BANC DE L'ÉTENDUE DU DESSIN EN ZOOM PROFOND (A116-0b).
 *
 * LE DÉFAUT : `bboxEncreVisible` unissait les bornes `wx0…wy1` de tous les traits
 * telles quelles, alors qu'elles sont dans les unités de LEUR nœud (leçon n°50).
 * Un dessin fait au fond (nœud ≠ 0) était cadré à côté par ses TROIS lecteurs :
 *  - le REJEU vidéo (`etendue`) — une vidéo vide ;
 *  - la touche F (« Ajuster à l'écran ») — un cadrage dans le vide ;
 *  - l'EXPORT « tout le dessin » (`rectangleCadre('tout')`) — une image vide.
 *
 * LA SCÈNE : un document VIDE (aucun semis), la caméra à l'origine, plongée de
 * `étage` × (×5·10⁹) — un nœud par plongée —, puis un pinceau sombre et un
 * surligneur orange qui le croisent. Une scène MIXTE (un trait à la racine, un
 * au nœud 1) garde la non-régression du cas courant.
 *
 * LES TROIS MESURES, lues sur ce qui sort (jamais sur une structure) — pixels
 * d'encre sombre (r, g, b < 90) et orange :
 *  - F : la caméra est d'abord éloignée (×10⁻³ : l'encre tombe sous le pixel),
 *    puis `f`, puis 2 s de glissement ; relevé `gl.readPixels` après le rendu ;
 *  - export « tout » : le PNG de l'exporteur (`exportPixel`) ;
 *  - rejeu : l'image capturée pendant la queue (`gl.readPixels` après le rendu).
 *
 * CONTRE-PREUVE : `__encre.etendueSabotage` (l'étendue forcée à la racine, le
 * palier d'avant) — aux étages ≥ 2, le rejeu (et F loin de l'origine) retombent.
 * ROUGE CONNU : l'export « tout » aux étages ≥ 2 (A116-0c, l'export dans un nœud).
 * Et après chaque rejeu, la vue doit être celle d'avant (pose LOCALE restaurée).
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT node bancs/banc-etendue-noeuds.mjs
 * (`ETENDUE_ETAGES=1,2,3` pour choisir les étages ; défaut 1,2,3.)
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, reglerTaille } from './pilote.mjs'

const XG = 640
const Y_AXE = 400
const ETAGES = (process.env.ETENDUE_ETAGES ?? '1,2,3').split(',').map(Number)

const dodo = async (page, ms = 300) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

async function zoomer(page, x, y, f) {
  await page.evaluate(([a, b, ff]) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(a, b, ff)
  }, [x, y, f])
  await dodo(page, 250)
  for (let i = 0; i < 30; i++) {
    const e = await page.evaluate(() => window.__encre.etageCam())
    if (e.zoomLocal < 2 ** 32 && e.zoomLocal >= 2 ** -4) break
    await frame(page, 4)
  }
}

async function outil(page, nom) {
  await choisirOutil(page, nom)
  const lu = await page.evaluate(() => {
    const T = window.__encre.tools
    T.setFacet('streamline', 0)
    return T.brushParams().streamline
  })
  if (lu !== 0) throw new Error(`lissage de « ${nom} » : ${lu} au lieu de 0`)
}

async function touche(page, k) {
  await page.evaluate(() => document.activeElement?.blur())
  await page.keyboard.press(k)
  await frame(page, 2)
}

const api = (page, nom, e) => page.evaluate(([n, x]) => window.encre.appeler(n, x), [nom, e])

/**
 * Caméra à l'origine, ×1, puis `etages` plongées de ×5·10⁹ (une bascule chacune).
 * LA BUTÉE DU ZOOM (constat n°22) se règle sur l'encre la plus profonde du
 * document : sans encre à l'étage k, on ne descend pas au-delà de k + 1. Chaque
 * étage intermédiaire reçoit donc une « marche » — un court trait sur un calque
 * à part, MASQUÉ à la fin : `bboxEncreVisible` ne lit que les calques visibles,
 * le dessin cadré est donc bien « de l'encre seulement au fond ».
 */
async function plonger(page, cdp, etages, loin = 0) {
  await page.evaluate((L) => {
    const c = window.__encre.camera
    c.stopGlide()
    c.zoomAtDirect(640, 400, 1 / c.tzoom)
    c.x = L
    c.y = L
    c.tx = L
    c.ty = L
  }, loin)
  await dodo(page, 250)
  let marche = null
  for (let e = 0; e < etages; e++) {
    if (e >= 1) {
      if (marche === null) {
        const r = await api(page, 'calques.creer', { nom: 'marche' })
        if (!r.ok) throw new Error(`calque « marche » refusé : ${JSON.stringify(r)}`)
        marche = r.sortie.id
        await api(page, 'calques.modifier', { id: marche, actif: true })
      }
      await outil(page, 'pinceau')
      await touche(page, '1')
      await geste(cdp, segment(600, 650, 700, 650, 10, 0.9), { type: 'pen' })
      await dodo(page, 200)
    }
    for (let k = 0; k < 4; k++) await zoomer(page, XG, Y_AXE, 100)
    await zoomer(page, XG, Y_AXE, 50)
  }
  if (marche !== null) {
    await api(page, 'calques.modifier', { id: 0, actif: true })
    await api(page, 'calques.modifier', { id: marche, visible: false })
    await dodo(page, 200)
  }
}

async function tracerCroix(page, cdp) {
  await outil(page, 'pinceau')
  await touche(page, '1')
  await reglerTaille(page, 30)
  await geste(cdp, segment(200, Y_AXE, 1100, Y_AXE, 45, 0.9), { type: 'pen' })
  await dodo(page, 300)
  await outil(page, 'surligneur')
  await touche(page, '5')
  await reglerTaille(page, 30)
  await geste(cdp, segment(XG, 150, XG, 650, 30, 0.9), { type: 'pen' })
  await dodo(page, 600)
}

/** Compte, dans un tampon RGBA, l'encre sombre et l'orange. */
// « orange » = toute TEINTE ni papier ni sombre : le banc juge le CADRAGE, pas la
// fidélité de couleur (l'export d'un document à un calque rend le surligneur
// terne — défaut séparé, signalé à part).
const COMPTER = `(px) => {
  let sombre = 0, orange = 0
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2]
    if (r < 90 && g < 90 && b < 90) sombre++
    else if (Math.abs(r - 247) + Math.abs(g - 245) + Math.abs(b - 240) > 40) orange++
  }
  return { sombre, orange }
}`

/** Le canvas tel qu'il vient d'être rendu (`gl.readPixels` dans le ticker, après
 * le rendu) — `quand` : prédicat évalué à chaque frame (défaut : la prochaine). */
async function releverEcran(page, quand = null) {
  await page.evaluate(([compter, q]) => {
    const X = window.__encre
    const gl = X.app.renderer.gl
    const f = (0, eval)(compter)
    const pred = q === null ? () => true : (0, eval)(q)
    X.__releve = null
    const releve = () => {
      if (!pred(X)) return
      const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px)
      X.__releve = f(px)
      X.app.ticker.remove(releve)
    }
    X.app.ticker.add(releve, undefined, -100)
  }, [COMPTER, quand])
}
const lireReleve = (page) => page.evaluate(() => window.__encre.__releve)

async function mesurerF(page) {
  await zoomer(page, XG, Y_AXE, 1e-3)
  await releverEcran(page)
  await dodo(page, 200)
  const loin = await lireReleve(page)
  const depart = await page.evaluate(() => window.__encre.camera.poseLocale())
  await touche(page, 'f')
  await dodo(page, 4000)
  await releverEcran(page)
  await dodo(page, 200)
  const apres = await lireReleve(page)
  const cam = await page.evaluate(() => window.__encre.etageCam())
  return { loin, apres, node: cam.node, zoomTotal: cam.zoomTotal, depart }
}
/** Re-taper F : le RETOUR à la vue d'où l'on venait (même nœud, même pose locale). */
async function mesurerRetourF(page, depart) {
  await touche(page, 'f')
  await dodo(page, 4000)
  const p = await page.evaluate(() => window.__encre.camera.poseLocale())
  const ok = p.nd === depart.nd && Math.abs(p.tz - depart.tz) <= 1e-9 * depart.tz &&
    Math.abs(p.tx - depart.tx) * depart.tz <= 0.1 && Math.abs(p.ty - depart.ty) * depart.tz <= 0.1
  return { depart: { nd: depart.nd, x: depart.tx, y: depart.ty, z: depart.tz }, arrivee: { nd: p.nd, x: p.tx, y: p.ty, z: p.tz }, ok }
}
/** F PENDANT le cadrage : un second F 120 ms après le premier est un RETOUR —
 * comme à la racine, où le mémo de F compare les CIBLES pendant le glissement ;
 * au fond, la destination du vol en cours. On finit à la vue de départ. */
async function mesurerFPendantVol(page) {
  await zoomer(page, XG, Y_AXE, 1e-3)
  const depart = await page.evaluate(() => window.__encre.camera.poseLocale())
  await touche(page, 'f')
  await page.waitForTimeout(120)
  const enVol = await page.evaluate(() => window.__encre.camera.volActif)
  await touche(page, 'f')
  await dodo(page, 4000)
  const p = await page.evaluate(() => window.__encre.camera.poseLocale())
  const ok = p.nd === depart.nd && Math.abs(p.tz - depart.tz) <= 1e-9 * depart.tz &&
    Math.abs(p.tx - depart.tx) * depart.tz <= 0.1 && Math.abs(p.ty - depart.ty) * depart.tz <= 0.1
  return { enVol, depart: { nd: depart.nd, z: depart.tz }, arrivee: { nd: p.nd, z: p.tz }, ok }
}

async function mesurerExport(page) {
  return page.evaluate(async (compter) => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'tout', telecharger: false })
    if (!b.ok) return { refus: b.raison ?? b.erreur ?? 'refusé' }
    const t = E.exportTaille()
    const px = new Uint8Array(t.w * t.h * 4)
    for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) px.set(E.exportPixel(x, y), (y * t.w + x) * 4)
    return { w: t.w, h: t.h, ...(0, eval)(compter)(px) }
  }, COMPTER)
}

async function mesurerRejeu(page) {
  const avant = await page.evaluate(() => window.__encre.camera.poseLocale())
  await releverEcran(page, `(X) => { const p = X.rejeuProgres(); return p !== null && p.actif && p.traits >= p.total }`)
  const dem = await page.evaluate(() => window.__encre.rejouer(2, false))
  let fini = false
  for (let i = 0; i < 120 && !fini; i++) {
    await dodo(page, 250)
    fini = await page.evaluate(() => window.__encre.rejeuProgres()?.actif === false)
  }
  await dodo(page, 300)
  const apres = await page.evaluate(() => window.__encre.camera.poseLocale())
  return { demarre: dem?.ok ?? dem, image: await lireReleve(page), vue: { avant, apres } }
}
/** La vue d'après le rejeu est celle d'avant : même nœud, même zoom local à
 * 10⁻⁹ près, et un centre à moins d'un DIXIÈME DE PIXEL (écart × zoom local) —
 * la tolérance de ce que l'œil verrait, pas celle d'un arrondi. */
const memeVue = (v) => v.avant.nd === v.apres.nd &&
  Math.abs(v.avant.z - v.apres.z) <= 1e-9 * v.avant.z &&
  Math.abs(v.avant.x - v.apres.x) * v.avant.z <= 0.1 && Math.abs(v.avant.y - v.apres.y) * v.avant.z <= 0.1

const present = (m) => m !== null && m !== undefined && m.sombre >= 200 && m.orange >= 200

await jouer('banc:etendue-noeuds — A116-0b, l’étendue du dessin au fond du zoom', async (j) => {
  // LOIN de l'origine (×1 à 5 000 unités de racine) : là où le f64 de la racine
  // n'a plus les chiffres d'un dessin profond — la mesure de « où ça casse ».
  const scenes = [
    { nom: 'RACINE (témoin)', etages: 0, mixte: false, loin: 0 },
    ...ETAGES.map((e) => ({ nom: `ÉTAGE ${e}`, etages: e, mixte: false, loin: 0 })),
    ...ETAGES.map((e) => ({ nom: `ÉTAGE ${e} LOIN`, etages: e, mixte: false, loin: 5000 })),
    { nom: 'MIXTE racine + nœud 1', etages: 1, mixte: true, loin: 0 },
  ]
  // DEUX BRANCHES sans ancêtre commun profond : une croix au nœud 1 près de
  // l'origine, une autre dans un nœud FRÈRE à 5 000 unités — l'ancêtre commun
  // est la racine, et F s'y comporte comme avant (cadrage à la racine, sans vol).
  {
    const { page, cdp, fermer, erreurs } = await ouvrir({ query: '' })
    try {
      await plonger(page, cdp, 1, 0)
      await tracerCroix(page, cdp)
      await plonger(page, cdp, 1, 5000)
      await tracerCroix(page, cdp)
      const e = await page.evaluate(() => {
        const X = window.__encre
        return { nds: [...new Set(X.strokes.filter((s) => !s.deleted).map((s) => s.nd ?? 0))], etendueNd: X.etendue()?.nd ?? null }
      })
      await zoomer(page, XG, Y_AXE, 1e-3)
      await touche(page, 'f')
      await dodo(page, 2000)
      const apres = await page.evaluate(() => ({ node: window.__encre.etageCam().node, vol: window.__encre.camera.volActif }))
      j.cas('BRANCHES sans ancêtre commun profond · l’étendue est à la RACINE et F y cadre sans vol (comportement d’avant)',
        'deux nœuds d’encre distincts · étendue nœud 0 · après F caméra à la racine, aucun vol · zéro erreur page',
        { ...e, apres, erreurs: erreurs.length },
        e.nds.length === 2 && !e.nds.includes(0) && e.etendueNd === 0 && apres.node === 0 && apres.vol === false && erreurs.length === 0)
    } finally {
      await fermer()
    }
  }
  for (const sc of scenes) {
    const { page, cdp, fermer } = await ouvrir({ query: '' })
    try {
      if (sc.mixte) {
        // Un pinceau à la racine (en haut de l'écran), puis la croix au nœud 1.
        await plonger(page, cdp, 0)
        await outil(page, 'pinceau')
        await touche(page, '1')
        await reglerTaille(page, 30)
        await geste(cdp, segment(200, 200, 1100, 200, 45, 0.9), { type: 'pen' })
        await dodo(page, 300)
        await plonger(page, cdp, 1)
      } else await plonger(page, cdp, sc.etages, sc.loin)
      await tracerCroix(page, cdp)
      const doc = await page.evaluate(() => {
        const X = window.__encre
        return { node: X.etageCam().node, etage: X.etageCam().etage, nds: X.strokes.filter((s) => !s.deleted && !s.erase && s.layerId === 0).map((s) => s.nd ?? 0), etendueNd: X.etendue?.()?.nd ?? null }
      })
      // Le nœud où F, la Vue globale et le rejeu CADRENT : celui de la croix (la
      // « marche » du calque masqué n'y entre pas) ; la racine pour la scène mixte.
      if (doc.etendueNd !== null || sc.etages > 0) {
        j.cas(`${sc.nom} · l’étendue est cadrée dans le nœud du dessin VISIBLE (calque masqué exclu)`,
          sc.mixte ? 'nœud 0 (racine + nœud 1)' : `le nœud de la croix (${doc.node})`, { etendueNd: doc.etendueNd, node: doc.node },
          sc.mixte ? doc.etendueNd === 0 : doc.etendueNd === doc.node)
      }
      j.cas(`prémisse · ${sc.nom} · le dessin est où on l’a tracé`,
        sc.mixte ? 'calque 0 : un trait nd 0 puis deux nd 1' : `calque 0 : deux traits au nœud de la caméra, étage ${sc.etages}`, doc,
        sc.mixte ? doc.nds.length === 3 && doc.nds[0] === 0 && doc.nds[1] === 1 && doc.nds[2] === 1
          : doc.nds.length === 2 && doc.nds.every((n) => n === doc.node) && doc.etage === sc.etages)
      const f = await mesurerF(page)
      // MIXTE : le pinceau de la racine domine le cadrage (la croix du nœud 1 y est
      // sous le pixel) — l'encre sombre doit revenir ; l'orange n'est pas attendu.
      j.cas(`${sc.nom} · touche F : de loin (encre sous le pixel), F ramène le dessin à l’écran`,
        sc.mixte ? 'après F : ≥ 200 px d’encre sombre' : 'après F : ≥ 200 px sombres ET orange',
        f, sc.mixte ? f.apres !== null && f.apres.sombre >= 200 : present(f.apres))
      if (!sc.mixte) {
        const rf = await mesurerRetourF(page, f.depart)
        j.cas(`${sc.nom} · re-taper F : retour à la vue d’avant (même nœud, même pose locale)`,
          'même nœud · même zoom local · centre à < 0,1 px', rf, rf.ok)
        const fv = await mesurerFPendantVol(page)
        j.cas(`${sc.nom} · F PENDANT le cadrage : c’est un retour (comme à la racine), on finit à la vue de départ`,
          sc.etages === 0 ? 'retour à la vue de départ (à la racine F glisse, sans vol)' : 'vol en cours au second F · retour à la vue de départ', fv,
          (sc.etages === 0 || fv.enVol === true) && fv.ok)
      }
      const ex = await mesurerExport(page)
      // L'export « tout » cadre encore à la RACINE (palier 1) : au-delà de
      // l'étage 1, c'est la tranche suivante (A116-0c, l'export dans un nœud).
      j.cas(`${sc.nom} · export « tout le dessin » : l’image contient le dessin`,
        sc.mixte ? '≥ 200 px sombres' : '≥ 200 px sombres ET orange', ex,
        ex.refus === undefined && (sc.mixte ? ex.sombre >= 200 : present(ex)), sc.etages >= 2 ? { dette: 'A116-0c' } : {})
      const rj = await mesurerRejeu(page)
      j.cas(`${sc.nom} · rejeu : la dernière image (queue) contient le dessin`,
        sc.mixte ? '≥ 200 px sombres' : '≥ 200 px sombres ET orange', { demarre: rj.demarre, image: rj.image },
        rj.demarre === true && (sc.mixte ? rj.image !== null && rj.image.sombre >= 200 : present(rj.image)))
      j.cas(`${sc.nom} · rejeu : après lui, la vue est celle d’avant (même nœud, même pose locale)`,
        'même nœud · même zoom local · centre à < 0,1 px', rj.vue, memeVue(rj.vue))
      // SÉLECTION ACTIVE (étage 2, près) : ⌘A sur la croix, puis F de loin — le
      // dessin revient à l'écran et la sélection est intacte.
      if (sc.etages === 2 && sc.loin === 0) {
        await page.evaluate(() => document.activeElement?.blur())
        await page.mouse.move(640, 700)
        await page.keyboard.press('Meta+a')
        await dodo(page, 300)
        const avantSel = await page.evaluate(() => window.__encre.selectionIds().length)
        const fs = await mesurerF(page)
        const apresSel = await page.evaluate(() => window.__encre.selectionIds().length)
        j.cas(`${sc.nom} · F avec une SÉLECTION active : le dessin revient, la sélection reste`,
          '2 sélectionnés avant et après · dessin à l’écran (≥ 400 px d’encre, la teinte de sélection la colore)', { avantSel, apresSel, apres: fs.apres },
          avantSel === 2 && apresSel === 2 && fs.apres !== null && fs.apres.sombre + fs.apres.orange >= 400)
      }
      // CONTRE-PREUVE (scènes d'étage ≥ 2) : l'étendue forcée à la racine — le
      // rejeu et F au fond doivent retomber (vidéo vide, F dans le vide).
      if (sc.etages >= 2 && !sc.mixte) {
        await page.evaluate(() => window.__encre.etendueSabotage(true))
        const rjS = await mesurerRejeu(page)
        j.cas(`CP · ${sc.nom} · sabotage « étendue à la racine » — « le rejeu montre le dessin »`, '≥ 200 px sombres ET orange',
          rjS.image, present(rjS.image), { contrePreuve: true })
        if (sc.loin > 0) {
          const fS = await mesurerF(page)
          j.cas(`CP · ${sc.nom} · sabotage « étendue à la racine » — « F ramène le dessin »`, '≥ 200 px sombres ET orange',
            fS.apres, present(fS.apres), { contrePreuve: true })
        }
        await page.evaluate(() => window.__encre.etendueSabotage(false))
      }
    } finally {
      await fermer()
    }
  }
})
