// FUZZ du lasso exact : lassos aléatoires ENCHAÎNÉS sur deux tags superposés, avec
// déplacements / validations / annulations / nouveaux traits entre deux. ORACLE au pixel,
// après chaque lasso : aucune encre NOIRE dans le lasso (érodé), aucune TEINTE dehors (dilaté).
// usage : ENCRE_URL=… node fuzz-lasso.mjs <dossier> <graine> <tours> [query]
const R = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/bancs/'
const { frame, geste, ouvrir } = await import(R + 'harnais.mjs')
const { choisirModeSelection, choisirOutil, reglerTaille } = await import(R + 'pilote.mjs')
const OUT = process.argv[2], GRAINE = +(process.argv[3] ?? 1), TOURS = +(process.argv[4] ?? 12), Q = process.argv[5] ?? '&coupe=exacte'
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
let g = GRAINE >>> 0
const alea = () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296 }
const entre = (a, b) => a + (b - a) * alea()
const poly = (sommets, pas = 5) => { const o = []; for (let i = 0; i + 1 < sommets.length; i++) { const [x0, y0] = sommets[i], [x1, y1] = sommets[i + 1]; const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / pas)); for (let k = 0; k < n; k++) o.push([x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 0.35 + 0.6 * Math.abs(Math.sin((o.length) / 9))]) } o.push([...sommets[sommets.length - 1], 0.6]); return o }
const DPR = 2
const s = await ouvrir({ base: process.env.ENCRE_URL, w: 1280, h: 800, query: '?seed=1' + Q, dpr: DPR })
const { page: p, cdp } = s
await frame(p, 6)
await p.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1))
await frame(p, 6)
await choisirOutil(p, 'pinceau'); await reglerTaille(p, 24)
const zig = (x0, y0, w, h, n) => { const o = []; for (let i = 0; i <= n; i++) o.push([x0 + (w * i) / n + entre(-20, 20), i % 2 ? y0 + h + entre(-30, 30) : y0 + entre(-30, 30)]); return o }
const dessiner = async () => { await geste(cdp, poly(zig(entre(230, 420), entre(230, 330), entre(300, 560), entre(140, 260), 4 + Math.floor(alea() * 7))), { type: 'pen' }); await frame(p, 3) }
for (let i = 0; i < 5; i++) await dessiner()
await choisirOutil(p, 'selection'); await choisirModeSelection(p, 'lasso')

/** Compte, sur la capture, l'encre noire DANS le lasso érodé et la teinte HORS du lasso dilaté. */
const juger = async (png, lasso) => p.evaluate(async ({ b64, lasso, dpr }) => {
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  const bmp = await createImageBitmap(new Blob([bin], { type: 'image/png' }))
  const c = new OffscreenCanvas(bmp.width, bmp.height); const x = c.getContext('2d'); x.drawImage(bmp, 0, 0)
  const d = x.getImageData(0, 0, bmp.width, bmp.height).data
  const dans = (px, py) => { let n = false; for (let i = 0, j = lasso.length - 1; i < lasso.length; j = i++) { const [xi, yi] = lasso[i], [xj, yj] = lasso[j]; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) n = !n } return n }
  const E = 4 // marge en px CSS
  const VOIS = [[E, 0], [-E, 0], [0, E], [0, -E], [E * .7, E * .7], [-E * .7, E * .7], [E * .7, -E * .7], [-E * .7, -E * .7]]
  let noirDedans = 0, teinteDehors = 0, teinteDedans = 0; let exN = null, exT = null
  for (let Y = 90 * dpr; Y < 598 * dpr; Y += 2) for (let X = 110 * dpr; X < bmp.width - 4; X += 2) {
    const k = (Y * bmp.width + X) * 4, r = d[k], gg = d[k + 1], b = d[k + 2]
    const noir = r < 60 && gg < 60 && b < 60
    const teinte = r > 55 && r < 95 && gg > 125 && gg < 165 && b > 160 && b < 195
    if (!noir && !teinte) continue
    const px = X / dpr, py = Y / dpr
    const cDans = dans(px, py); let tous = true, aucun = true
    for (const [dx, dy] of VOIS) { if (dans(px + dx, py + dy)) aucun = false; else tous = false }
    if (noir && cDans && tous) { noirDedans++; exN ??= [px, py] }
    if (teinte && cDans) teinteDedans++
    if (teinte && !cDans && aucun) { teinteDehors++; exT ??= [px, py] }
  }
  return { noirDedans, teinteDehors, teinteDedans, exN, exT }
}, { b64: png.toString('base64'), lasso, dpr: DPR })

let ko = 0
const NOM_SEL = await p.evaluate(() => window.__encre.tools.tool)
console.log('outil de sélection :', NOM_SEL)
for (let t = 0; t < TOURS; t++) {
  // Une sélection restée ouverte ferait du geste suivant un DÉPLACEMENT : on la ferme.
  await p.keyboard.press('Escape'); await frame(p, 3)
  if ((await p.evaluate(() => window.__encre.tools.tool)) !== NOM_SEL) { await choisirOutil(p, 'selection'); await frame(p, 3) }
  // lasso : patate aléatoire
  const cx = entre(300, 800), cy = entre(280, 520), rx = entre(70, 260), ry = entre(70, 220), ph = entre(0, 6.28)
  const N = 36, som = []
  for (let i = 0; i <= N; i++) { const a = ph + (i / N) * 6.2832; const k = 1 + 0.18 * Math.sin(3 * a + ph) + 0.08 * Math.sin(7 * a); som.push([Math.max(120, Math.min(1240, cx + rx * k * Math.cos(a))), Math.max(100, Math.min(585, cy + ry * k * Math.sin(a)))]) }
  const pts = poly(som, 7)
  await geste(cdp, pts, { type: 'pen' }); await dodo(350); await frame(p, 6)
  const png = await p.screenshot()
  const v = await juger(png, pts.map((q) => [q[0], q[1]]))
  const mauvais = v.noirDedans > 12 || v.teinteDehors > 12
  const etatR = await p.evaluate(() => { const r = window.__encre.regions(); return { vivants: r.vivants, coupes: r.coupes, genre: r.replisGenre, plafond: r.boitesPlafond } })
  const toastTxt = await p.evaluate(() => { const m = document.body.innerText.match(/[^\n]*(pris entier|laissé|trop de traits)[^\n]*/); return m ? m[0].slice(0, 90) : '' })
  console.log(`tour ${t}`, mauvais ? 'KO' : 'ok', JSON.stringify(v), JSON.stringify(etatR), toastTxt ? `[toast : ${toastTxt}]` : '')
  if (mauvais) { ko++; const fs = await import('node:fs'); fs.writeFileSync(`${OUT}/fuzz-g${GRAINE}-t${t}.png`, png) }
  // suite : une action au hasard
  const a = alea()
  let quoi
  if (a < 0.2) { quoi = 'échap'; await p.keyboard.press('Escape') }
  else if (a < 0.4) { quoi = 'valider'; await p.keyboard.press('Enter') }
  else if (a < 0.7) { quoi = 'bouger+valider'; const n = 2 + Math.floor(alea() * 5); const fl = ['Shift+ArrowUp', 'Shift+ArrowLeft', 'Shift+ArrowRight', 'Shift+ArrowDown'][Math.floor(alea() * 4)]; for (let i = 0; i < n; i++) await p.keyboard.press(fl); await p.keyboard.press('Enter') }
  else if (a < 0.82) { quoi = 'bouger+⌘Z+échap'; for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowUp'); await p.keyboard.press('Meta+z'); await p.keyboard.press('Escape') }
  else { quoi = 'dessiner'; await p.keyboard.press('Escape'); await choisirOutil(p, 'pinceau'); await dessiner(); await choisirOutil(p, 'selection') }
  await dodo(250); await frame(p, 4)
  console.log('   puis', quoi)
}
console.log(`FUZZ graine ${GRAINE} : ${TOURS} tours, ${ko} KO`)
await s.fermer()
