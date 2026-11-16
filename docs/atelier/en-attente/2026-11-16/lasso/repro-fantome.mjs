// ENCRE FANTÔME : un trait coupé au lasso exact, la moitié déplacée (morceaux à région),
// puis un second lasso à cheval sur le morceau resté — ANNULÉ par Échap. Le morceau
// doit rester ce qu'il était ; s'il retourne au champ SANS sa région, le trait ENTIER
// reparaît à sa place d'origine.
// usage : ENCRE_URL=… node repro-fantome.mjs <dossier> <nom>
const R = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie/bancs/'
const { frame, geste, ouvrir, segment } = await import(R + 'harnais.mjs')
const { choisirModeSelection, choisirOutil, reglerTaille } = await import(R + 'pilote.mjs')
const OUT = process.argv[2], NOM = process.argv[3]
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await ouvrir({ base: process.env.ENCRE_URL, w: 1280, h: 800, query: '?seed=1&coupe=exacte', dpr: 2 })
const { page: p, cdp } = s
await frame(p, 6)
await p.evaluate(() => window.__encre.teleporter(0, 90000, 90000, 1))
await frame(p, 6)
await choisirOutil(p, 'pinceau'); await reglerTaille(p, 24)
await geste(cdp, segment(300, 300, 900, 300, 80, 0.7), { type: 'pen' }); await frame(p, 4)
const rect = (x0, y0, x1, y1) => [...segment(x0, y0, x1, y0, 20), ...segment(x1, y0, x1, y1, 20), ...segment(x1, y1, x0, y1, 20), ...segment(x0, y1, x0, y0, 20)]
/** Encre noire dans une boîte (px CSS) de la capture. */
const noir = async (x0, y0, x1, y1) => {
  const png = await p.screenshot()
  return p.evaluate(async ({ b64, x0, y0, x1, y1 }) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const bmp = await createImageBitmap(new Blob([bin], { type: 'image/png' }))
    const c = new OffscreenCanvas(bmp.width, bmp.height); const x = c.getContext('2d'); x.drawImage(bmp, 0, 0)
    const d = x.getImageData(x0 * 2, y0 * 2, (x1 - x0) * 2, (y1 - y0) * 2).data
    let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60 && d[i + 1] < 60 && d[i + 2] < 60) n++
    return n
  }, { b64: png.toString('base64'), x0, y0, x1, y1 })
}
await choisirOutil(p, 'selection'); await choisirModeSelection(p, 'lasso')
// 1. lasso sur la moitié GAUCHE (x < 600), descendue de 120 px, validée
await geste(cdp, rect(240, 240, 600, 360), { type: 'pen' }); await dodo(300); await frame(p, 4)
for (let i = 0; i < 12; i++) await p.keyboard.press('Shift+ArrowDown')
await p.keyboard.press('Escape'); await dodo(300); await frame(p, 6)
await p.screenshot({ path: `${OUT}/${NOM}-1-coupe.png` })
const videAvant = await noir(320, 280, 580, 320) // la place d'origine de la moitié partie : VIDE
// 2. second lasso à cheval sur le morceau RESTÉ (x de 700 à 800), puis ÉCHAP
if ((await p.evaluate(() => window.__encre.tools.tool)) !== 'lasso') await choisirOutil(p, 'selection')
await geste(cdp, rect(700, 240, 800, 360), { type: 'pen' }); await dodo(300); await frame(p, 4)
await p.screenshot({ path: `${OUT}/${NOM}-2-recoupe-en-attente.png` })
await p.keyboard.press('Escape'); await dodo(400); await frame(p, 8)
await p.screenshot({ path: `${OUT}/${NOM}-3-apres-echap.png` })
const videApres = await noir(320, 280, 580, 320)
const r = await p.evaluate(() => { const r = window.__encre.regions(); return { vivants: r.vivants, coupes: r.coupes } })
console.log(NOM, JSON.stringify({ videAvant, videApres, ...r }), videApres > 50 ? 'KO — ENCRE FANTÔME' : 'OK')
await s.fermer()
