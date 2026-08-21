/**
 * MICROBANC DE COÛT — `ChunkField.layout` seul, en A/B entre deux builds.
 *
 * `__encre.perf().chunks` ne convient PAS ici : c'est un MAXIMUM par frame, et
 * il englobe `stack.maintain`, budgétée à 2,5 ms — la recuisson noierait un
 * gain de quelques dizaines de µs. On appelle donc `stack.layout` en direct :
 * elle est idempotente (elle n'écrit que des transforms de meshes et rend le
 * compte visible), donc la boucler N fois mesure exactement le chemin corrigé.
 *
 * Deux régimes, parce que le coût qu'on retire n'est pas le même :
 *  - RACINE (node 0) : les accesseurs `camera.x/y/zoom` sortent tôt — on ne
 *    retire que des appels et des lectures ;
 *  - ÉTAGE (node ≥ 1, zoom 5·10⁹) : ils COMPOSENT (remontée de la chaîne de
 *    nœuds), et c'est là que la boucle payait le plus.
 *
 * Médiane de lots, jamais une moyenne : un lot peut manger un GC.
 */
import { frame, ouvrir } from './harnais.mjs'

const N = Number(process.env.N ?? 400)
const LOTS = Number(process.env.LOTS ?? 11)
const W = 1200
const H = 800

const dodo = async (page, ms = 500) => {
  await page.evaluate((m) => new Promise((r) => setTimeout(r, m)), ms)
  await frame(page, 6)
}

const mediane = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]

const lot = (page, n) =>
  page.evaluate((nn) => {
    const E = window.__encre
    const cam = E.camera
    for (let k = 0; k < 60; k++) E.stack.layout(cam) // chauffe le JIT
    const t0 = performance.now()
    let vis = 0
    for (let k = 0; k < nn; k++) vis += E.stack.layout(cam)
    const t1 = performance.now()
    return { us: ((t1 - t0) * 1000) / nn, vis: Math.round(vis / nn) }
  }, n)

const regime = async (page, nom) => {
  const us = []
  let vis = 0
  for (let i = 0; i < LOTS; i++) {
    const r = await lot(page, N)
    us.push(r.us)
    vis = r.vis
  }
  const m = mediane(us)
  const node = await page.evaluate(() => window.__encre.camera.node)
  console.log(
    `${nom} | node ${node} | ${vis} entrées visibles | médiane ${m.toFixed(1)} µs/layout | ` +
      `min ${Math.min(...us).toFixed(1)} · max ${Math.max(...us).toFixed(1)} | ${LOTS} lots de ${N}`,
  )
  return m
}

/** Compte les nœuds de la scène Pixi — le layout parcourt TOUTES les entrées,
 * pas seulement les visibles : sans ce chiffre, un « 0,8 µs » ne dit pas sur
 * combien de chunks il porte. */
const nœuds = (page) =>
  page.evaluate(() => {
    const compter = (c) => 1 + c.children.reduce((n, k) => n + compter(k), 0)
    return compter(window.__encre.app.stage)
  })

const { page, fermer } = await ouvrir({ query: '?seed=8000', w: W, h: H })
try {
  await dodo(page, 1500)
  // On PROMÈNE la vue à l'échelle de travail : sans ça la planche dense se rend
  // par les tuiles et presque aucune cellule n'est cuite — on mesurerait un
  // champ vide. Chaque pan monte des chunks, et ils restent.
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, 1 / c.tzoom)
  })
  await dodo(page, 800)
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => window.__encre.camera.panDirect(-260, -160))
    await frame(page, 6)
  }
  await dodo(page, 1200)
  console.log(`scène : ${await nœuds(page)} nœuds Pixi`)
  await regime(page, 'RACINE  ')
  await page.evaluate(() => {
    const c = window.__encre.camera
    c.zoomAtDirect(600, 400, 5e9 / c.tzoom)
  })
  await dodo(page, 600)
  await regime(page, 'ÉTAGE   ')
} finally {
  await fermer()
}
