/**
 * T0 DU CALQUE-IMAGE — MICRO-BANCS HORS APPLICATION (`docs/calque-image/spec.md`
 * § 9, T0 ; résultats dans `docs/calque-image/t0-verifications.md`).
 *
 * Aucune app : une page vide (`about:blank`) et un Worker né d'un `Blob`. Ce qu'on
 * mesure est la PLATEFORME (Chrome) — ce que le décodeur et le téléversement de
 * l'app auront à leur disposition —, et non le code d'Encre Infinie.
 *
 *  A. Décodage en Worker (`createImageBitmap`) : orientation EXIF (JPEG
 *     orientation 6 fabriqué ici), profil Display P3 converti ou non, réduction
 *     orientée, alpha prémultiplié au téléversement WebGL, HEIC / AVIF / WebP,
 *     temps de décodage d'un JPEG de 12 et 48 Mpx et pic de mémoire du
 *     processus de rendu.
 *  B. Surfaces système (leçon n°170) : renderer WebGL réel ou logiciel ; si
 *     réel, 20 000 textures depuis un ImageBitmap fermé, depuis des octets, et
 *     (contre-preuve) depuis un canvas — la perte de contexte est le compteur.
 *     En HEADLESS le GPU est logiciel (SwiftShader) : la phase B s'y déclare NON
 *     JOUÉE, jamais verte (`ENCRE_HEADED=1` pour la jouer au vrai GPU).
 *
 * Images : `bancs/images-synthetiques.mjs` (construites en Node) ; HEIC et AVIF
 * sont produits par `sips` (macOS) dans un dossier temporaire, hors dépôt. Les
 * gros JPEG sont encodés DANS le Worker (`OffscreenCanvas.convertToBlob`), à
 * partir d'un bruit : le pire cas de l'entropie, rien n'en est écrit sur disque.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'
import { jouer } from './harnais.mjs'
import { COULEURS, jpegOrientation, png } from './images-synthetiques.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const REEL = process.env.ENCRE_HEADED === '1'

/** Le Worker de mesure — UN seul canevas hors écran, réutilisé (leçon n°170). */
const WORKER = `
let cv = null
const ctx2d = (w, h) => {
  if (cv === null) cv = new OffscreenCanvas(w, h)
  if (cv.width !== w) cv.width = w
  if (cv.height !== h) cv.height = h
  return cv.getContext('2d', { willReadFrequently: true })
}
const texel = (bm, x, y) => {
  const c = ctx2d(1, 1)
  c.clearRect(0, 0, 1, 1)
  c.drawImage(bm, -x, -y)
  return Array.from(c.getImageData(0, 0, 1, 1).data)
}
onmessage = async (ev) => {
  const { id, quoi, blob, o } = ev.data
  try {
    if (quoi === 'decoder') {
      const t0 = performance.now()
      const bm = o === null ? await createImageBitmap(blob) : await createImageBitmap(blob, o)
      const ms = performance.now() - t0
      const r = { w: bm.width, h: bm.height, ms, t00: texel(bm, 0, 0) }
      bm.close()
      postMessage({ id, ok: true, r })
    } else if (quoi === 'premul') {
      // Téléverse le bitmap dans une texture WebGL2 et RELIT ses octets par un FBO :
      // c'est la valeur que le shader verra (UNPACK_* ignorés pour un ImageBitmap).
      const bm = await createImageBitmap(blob, o)
      const gl = new OffscreenCanvas(1, 1).getContext('webgl2')
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm)
      const fb = gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      const px = new Uint8Array(4)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      bm.close()
      postMessage({ id, ok: true, r: { px: Array.from(px), renderer: gl.getParameter(gl.RENDERER) } })
    } else if (quoi === 'bruit') {
      // Un JPEG de w × h encodé ICI, à partir d'un bruit (le pire cas de l'entropie).
      const { w, h, q } = o
      const c = new OffscreenCanvas(w, h)
      const g = c.getContext('2d')
      const bande = 256
      const img = g.createImageData(w, bande)
      for (let y = 0; y < h; y += bande) {
        const d = img.data
        let s = (y + 1) * 2654435761 >>> 0
        for (let i = 0; i < d.length; i += 4) {
          s = (s * 1664525 + 1013904223) >>> 0
          d[i] = s & 255; d[i + 1] = (s >>> 8) & 255; d[i + 2] = (s >>> 16) & 255; d[i + 3] = 255
        }
        g.putImageData(img, 0, y)
      }
      const b = await c.convertToBlob({ type: 'image/jpeg', quality: q })
      c.width = 1; c.height = 1
      postMessage({ id, ok: true, r: { blob: b, taille: b.size } })
    }
  } catch (e) {
    postMessage({ id, ok: false, raison: String(e && e.message ? e.message : e) })
  }
}
`

/** Une page vide + le Worker ; `appel(quoi, blobB64|Blob-handle, o)` rend son résultat. */
async function preparer(page) {
  await page.evaluate((code) => {
    const w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    let n = 0
    const attente = new Map()
    w.onmessage = (ev) => {
      const f = attente.get(ev.data.id)
      attente.delete(ev.data.id)
      f?.(ev.data)
    }
    const b64Blob = (b64, type) => {
      const bin = atob(b64)
      const u = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
      return new Blob([u], { type })
    }
    window.t0 = {
      appel: (quoi, blob, o) => new Promise((res) => {
        const id = ++n
        attente.set(id, res)
        w.postMessage({ id, quoi, blob, o })
      }),
      b64Blob,
      blobs: new Map(),
    }
  }, WORKER)
}

/** Décode des octets (base64) dans le Worker, avec les options `o` (`null` = aucune). */
const decoder = (page, b64, type, o) =>
  page.evaluate(([b, t, opt]) => window.t0.appel('decoder', window.t0.b64Blob(b, t), opt), [b64, type, o])

/** Le plus gros RSS (Ko) parmi les processus de RENDU de CE Chrome — leurs pid
 * viennent de CDP (`SystemInfo.getProcessInfo`), pas d'une recherche par nom. */
function rssDe(pids) {
  if (pids.length === 0) return -1
  try {
    const sortie = execFileSync('ps', ['-o', 'rss=', '-p', pids.join(',')]).toString().trim().split(/\s+/)
    return Math.max(...sortie.map(Number).filter(Number.isFinite))
  } catch {
    return -1
  }
}

await jouer('T0 CALQUE-IMAGE — DÉCODAGE ET SURFACES (hors app)', async (j) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't0-images-'))
  const navigateur = await chromium.launch({
    executablePath: CHROME,
    headless: !REEL,
  })
  try {
    const contexte = await navigateur.newContext()
    const page = await contexte.newPage()
    await page.goto('about:blank')
    await preparer(page)
    j.note(`Chrome ${navigateur.version()} · ${REEL ? 'FENÊTRE RÉELLE' : 'headless'}`)

    /* ── A1. orientation EXIF ── */
    const o6 = jpegOrientation(6).toString('base64')
    const o1 = jpegOrientation(null).toString('base64')
    const proche = (a, b, tol = 3) => a.length >= 3 && [0, 1, 2].every((k) => Math.abs(a[k] - b[k]) <= tol)
    const dDef = await decoder(page, o6, 'image/jpeg', null)
    const dFrom = await decoder(page, o6, 'image/jpeg', { imageOrientation: 'from-image' })
    const dFlip = await decoder(page, o6, 'image/jpeg', { imageOrientation: 'flipY' })
    let dNone = await decoder(page, o6, 'image/jpeg', { imageOrientation: 'none' })
    j.cas('A1 · JPEG orientation 6, `imageOrientation: \'from-image\'` : w/h permutés, texel (0, 0) = bloc bas-gauche stocké',
      `16 × 24 · ${JSON.stringify(COULEURS[3])}`,
      dFrom.ok ? `${dFrom.r.w} × ${dFrom.r.h} · ${JSON.stringify(dFrom.r.t00)}` : dFrom.raison,
      dFrom.ok && dFrom.r.w === 16 && dFrom.r.h === 24 && proche(dFrom.r.t00, COULEURS[3]))
    j.note(`A1 · sans option : ${dDef.ok ? `${dDef.r.w} × ${dDef.r.h} · ${JSON.stringify(dDef.r.t00)}` : dDef.raison}` +
      ` · 'none' : ${dNone.ok ? `${dNone.r.w} × ${dNone.r.h} · ${JSON.stringify(dNone.r.t00)}` : dNone.raison}` +
      ` · 'flipY' : ${dFlip.ok ? `${dFlip.r.w} × ${dFlip.r.h} · ${JSON.stringify(dFlip.r.t00)}` : dFlip.raison}`)
    const d1 = await decoder(page, o1, 'image/jpeg', { imageOrientation: 'from-image' })
    j.cas('A1 · contre-preuve : le même JPEG SANS orientation garde 24 × 16 et son texel (0, 0) d’origine',
      '16 × 24',
      d1.ok ? `${d1.r.w} × ${d1.r.h} · ${JSON.stringify(d1.r.t00)}` : d1.raison,
      d1.ok && d1.r.w === 16 && d1.r.h === 24, { contrePreuve: true })

    /* ── A2. réduction orientée (la vignette) ── */
    const dRed = await decoder(page, o6, 'image/jpeg', { imageOrientation: 'from-image', resizeWidth: 8, resizeHeight: 12, resizeQuality: 'high' })
    j.cas('A2 · réduction + orientation : `resizeWidth/Height` désignent l’image ORIENTÉE (8 × 12 demandé)',
      '8 × 12, texel (0, 0) ≈ bloc bas-gauche',
      dRed.ok ? `${dRed.r.w} × ${dRed.r.h} · ${JSON.stringify(dRed.r.t00)}` : dRed.raison,
      dRed.ok && dRed.r.w === 8 && dRed.r.h === 12 && proche(dRed.r.t00, COULEURS[3], 12))

    /* ── A3. profil Display P3 ── */
    const icc = (() => {
      try { return fs.readFileSync('/System/Library/ColorSync/Profiles/Display P3.icc') } catch { return null }
    })()
    if (icc === null) {
      j.nonJoue('A3 · profil Display P3', 'profil introuvable (/System/Library/ColorSync/Profiles/Display P3.icc)')
    } else {
      const p3 = png(2, 2, () => [200, 100, 50, 255], { alpha: false, icc }).toString('base64')
      const conv = await decoder(page, p3, 'image/png', { colorSpaceConversion: 'default' })
      const brut = await decoder(page, p3, 'image/png', { colorSpaceConversion: 'none' })
      j.cas('A3 · PNG Display P3 (200, 100, 50) : `colorSpaceConversion: \'default\'` CONVERTIT vers sRGB, `\'none\'` rend les octets',
        "default ≠ (200,100,50) · none = (200,100,50)",
        `default ${conv.ok ? JSON.stringify(conv.r.t00) : conv.raison} · none ${brut.ok ? JSON.stringify(brut.r.t00) : brut.raison}`,
        conv.ok && brut.ok && !proche(conv.r.t00, [200, 100, 50], 2) && proche(brut.r.t00, [200, 100, 50], 1))
    }

    /* ── A4. alpha prémultiplié au téléversement ── */
    const demi = png(1, 1, () => [200, 100, 50, 128]).toString('base64')
    const pre = await page.evaluate((b) => window.t0.appel('premul', window.t0.b64Blob(b, 'image/png'), { premultiplyAlpha: 'premultiply' }), demi)
    const non = await page.evaluate((b) => window.t0.appel('premul', window.t0.b64Blob(b, 'image/png'), { premultiplyAlpha: 'none' }), demi)
    j.cas('A4 · texel (200, 100, 50, α 128) téléversé en WebGL2 : `premultiply` rend ≈ (100, 50, 25, 128), `none` ≈ (200, 100, 50, 128)',
      'prémultiplié / brut',
      `premultiply ${pre.ok ? JSON.stringify(pre.r.px) : pre.raison} · none ${non.ok ? JSON.stringify(non.r.px) : non.raison} · renderer ${pre.r?.renderer ?? '?'}`,
      pre.ok && non.ok && proche(pre.r.px, [100, 50, 25], 2) && pre.r.px[3] === 128 && proche(non.r.px, [200, 100, 50], 2) && non.r.px[3] === 128)

    /* ── A5. formats ── */
    const source = path.join(tmp, 'src.png')
    fs.writeFileSync(source, png(16, 16, (x) => (x < 8 ? [220, 40, 40, 255] : [40, 60, 220, 255]), { alpha: false }))
    for (const [fmt, mime] of [['heic', 'image/heic'], ['avif', 'image/avif'], ['jpeg', 'image/jpeg']]) {
      const out = path.join(tmp, `src.${fmt}`)
      try {
        execFileSync('sips', ['-s', 'format', fmt, source, '--out', out], { stdio: 'ignore' })
      } catch {
        j.nonJoue(`A5 · ${fmt}`, 'sips n’a pas su produire ce format sur cette machine')
        continue
      }
      const d = await decoder(page, fs.readFileSync(out).toString('base64'), mime, { imageOrientation: 'from-image' })
      j.note(`A5 · ${fmt.toUpperCase()} (sips, ${fs.statSync(out).size} o) : ${d.ok ? `décodé ${d.r.w} × ${d.r.h}, texel (0, 0) ${JSON.stringify(d.r.t00)}` : `REFUSÉ (${d.raison})`}`)
    }
    const webp = await page.evaluate(async () => {
      const c = new OffscreenCanvas(4, 4)
      c.getContext('2d').fillRect(0, 0, 4, 4)
      const b = await c.convertToBlob({ type: 'image/webp' })
      return b.type
    })
    j.note(`A5 · WebP : encodage par le canevas → ${webp} (Chrome le décode nativement)`)

    /* ── A6. temps de décodage et pic de mémoire ── */
    const cdpNav = await navigateur.newBrowserCDPSession()
    const pid = await cdpNav.send('SystemInfo.getProcessInfo')
      .then((info) => info.processInfo.filter((p) => p.type === 'renderer').map((p) => p.id))
      .catch(() => null)
    for (const [nom, w, h, reduire] of [['12 Mpx', 4032, 3024, null], ['48 Mpx', 8064, 6048, null], ['48 Mpx → 4 096', 8064, 6048, 4096]]) {
      const enc = await page.evaluate(async ([ww, hh]) => {
        const r = await window.t0.appel('bruit', null, { w: ww, h: hh, q: 0.9 })
        if (!r.ok) return r
        window.t0.blobs.set('gros', r.r.blob)
        return { ok: true, taille: r.r.taille }
      }, [w, h])
      if (!enc.ok) { j.note(`A6 · ${nom} : encodage impossible (${enc.raison})`); continue }
      let pic = 0
      const base = pid !== null ? rssDe(pid) : -1
      const sonde = setInterval(() => { if (pid !== null) pic = Math.max(pic, rssDe(pid)) }, 25)
      const o = reduire === null
        ? { imageOrientation: 'from-image' }
        : { imageOrientation: 'from-image', resizeWidth: reduire, resizeHeight: Math.round((reduire * h) / w), resizeQuality: 'high' }
      const ms = []
      for (let k = 0; k < 3; k++) {
        const d = await page.evaluate((opt) => window.t0.appel('decoder', window.t0.blobs.get('gros'), opt), o)
        ms.push(d.ok ? +d.r.ms.toFixed(0) : d.raison)
      }
      clearInterval(sonde)
      j.note(`A6 · JPEG ${nom} (${w} × ${h}, ${(enc.taille / 1048576).toFixed(1)} Mo) : createImageBitmap ${JSON.stringify(ms)} ms` +
        (pid !== null ? ` · RSS rendu ${Math.round(base / 1024)} → pic ${Math.round(pic / 1024)} Mo` : ' · RSS non mesuré'))
    }

    /* ── C. coût d'une BANDE de 256 lignes et des mipmaps d'un niveau 4 096² ── */
    // Synchronisé par la relecture d'UN pixel (les minuteries GPU mentent, spike
    // D0′) ; une texture à stockage immuable (`texStorage2D`, 13 niveaux), la
    // forme que T3 donnera à un niveau. Indicatif : la charge de la machine
    // (autres agents) pèse sur ces chiffres, le RENDERER est noté à côté.
    const cout = await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 4; c.height = 4
      const gl = c.getContext('webgl2')
      const fb = gl.createFramebuffer()
      const sync = () => { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texStorage2D(gl.TEXTURE_2D, 13, gl.RGBA8, 4096, 4096)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      const bande = new Uint8Array(4096 * 256 * 4)
      for (let i = 0; i < bande.length; i++) bande[i] = (i * 2654435761) >>> 24
      sync()
      const bandes = []
      for (let k = 0; k < 16; k++) {
        const t0 = performance.now()
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, k * 256, 4096, 256, gl.RGBA, gl.UNSIGNED_BYTE, bande)
        sync()
        bandes.push(+(performance.now() - t0).toFixed(2))
      }
      // Trois fois : la première paie la mise en route du pipeline (ANGLE), les
      // suivantes le travail seul.
      const mip = []
      for (let k = 0; k < 3; k++) {
        const t1 = performance.now()
        gl.generateMipmap(gl.TEXTURE_2D)
        sync()
        mip.push(+(performance.now() - t1).toFixed(1))
      }
      gl.deleteTexture(t)
      return { bandes, mip }
    })
    const tri = [...cout.bandes].sort((a, b) => a - b)
    j.note(`C · bande 4 096 × 256 (4 Mo, texSubImage2D + relecture d’un pixel) : médiane ${tri[8]} ms, max ${tri[15]} ms (${JSON.stringify(cout.bandes)}) · generateMipmap 4 096² ×3 : ${JSON.stringify(cout.mip)} ms`)

    /* ── B. surfaces système ── */
    const rend = await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2')
      const ext = gl?.getExtension('WEBGL_debug_renderer_info')
      return gl === null ? 'aucun' : ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    })
    j.note(`B · renderer WebGL2 : ${rend}`)
    // ⚠️ MESURÉ LE 01/10 (Chrome 154) : le headless rend désormais par le VRAI GPU
    // (ANGLE Metal, Apple M2) — la note « headless = logiciel » des bancs d'A30
    // date d'une version antérieure. C'est le RENDERER qui décide, pas le mode.
    if (/swiftshader|software|llvmpipe/i.test(rend)) {
      j.nonJoue('B · 20 000 textures depuis un ImageBitmap fermé / des octets / un canvas',
        `GPU logiciel (${rend}) : la limite de 16 384 IOSurfaces n’existe pas ici — rejouer avec ENCRE_HEADED=1 (Chrome visible, GPU réel, fenêtre au premier plan)`)
    } else {
      /**
       * Chaque source dans une PAGE NEUVE (un contexte perdu ne contamine pas la
       * suivante). Le compteur est la perte de contexte : la limite est de 16 384
       * IOSurfaces par processus GPU, 20 000 textures VIVANTES la franchissent si
       * chacune en consomme une. `bitmap-blob` est la source réelle de T3 (un
       * original décodé par `createImageBitmap(Blob)`, fermé aussitôt téléversé).
       */
      const pngBlob = png(4, 4, () => [200, 120, 40, 255]).toString('base64')
      const res = {}
      for (const src of ['octets', 'bitmap-imagedata', 'bitmap-blob', 'canvas']) {
        const p = await contexte.newPage()
        await p.goto('about:blank')
        const t0 = Date.now()
        const r = await p.evaluate(async ([s, b64]) => {
          const bin = atob(b64)
          const u = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
          const blob = new Blob([u], { type: 'image/png' })
          const c = document.createElement('canvas')
          const gl = c.getContext('webgl2')
          let n = 0
          let perdu = -1
          c.addEventListener('webglcontextlost', () => { if (perdu < 0) perdu = n })
          const octets = new Uint8Array(4 * 4 * 4).fill(200)
          const cv = document.createElement('canvas'); cv.width = 4; cv.height = 4
          cv.getContext('2d').fillRect(0, 0, 4, 4)
          const garde = []
          for (; n < 20000 && perdu < 0; n++) {
            const t = gl.createTexture()
            garde.push(t)
            gl.bindTexture(gl.TEXTURE_2D, t)
            if (s === 'octets') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, octets)
            else if (s === 'canvas') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv)
            else {
              const bm = s === 'bitmap-blob'
                ? await createImageBitmap(blob)
                : await createImageBitmap(new ImageData(new Uint8ClampedArray(64).fill(200), 4, 4))
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bm)
              bm.close()
            }
            if (n % 500 === 0) { gl.finish(); await new Promise((r) => setTimeout(r, 0)) }
          }
          gl.finish()
          await new Promise((r) => setTimeout(r, 3000))
          return { n, perdu, ctxPerdu: gl.isContextLost(), vivantes: garde.length }
        }, [src, pngBlob]).catch((e) => ({ n: -1, perdu: -1, ctxPerdu: null, erreur: String(e) }))
        res[src] = r
        j.note(`B · ${src} : ${r.n} textures vivantes en ${Date.now() - t0} ms, contexte ${r.ctxPerdu === null ? `? (${r.erreur})` : r.ctxPerdu ? `PERDU (à ~${r.perdu})` : 'intact'}`)
        await p.close()
      }
      /**
       * ⚠️ L'ÉTALONNAGE DÉCIDE SI LA PHASE A UN SENS (mesuré le 01/10) : en
       * headless, même au VRAI GPU (ANGLE Metal), 20 000 textures depuis des
       * CANVAS gardent le contexte et le journal de macOS ne dit RIEN des
       * IOSurfaces — le canevas 2D du headless n'est pas adossé à une IOSurface.
       * Le compteur y est donc AVEUGLE : les verdicts des autres sources ne
       * prouveraient rien, ils sont déclarés NON JOUÉS (leçon n°95), et leurs
       * temps restent en note.
       */
      if (res.canvas?.ctxPerdu !== true) {
        j.nonJoue('B · surfaces système par source (octets, ImageBitmap d’ImageData, ImageBitmap d’un Blob décodé)',
          `étalonnage aveugle : 20 000 textures depuis des CANVAS n’ont pas perdu le contexte (${rend}) — la limite d’IOSurface ne s’exerce pas dans ce mode ; rejouer avec ENCRE_HEADED=1 (Chrome visible, fenêtre au premier plan)`)
      } else {
        j.cas('B · contre-preuve : le compteur voit la limite (20 000 textures depuis des CANVAS perdent le contexte)',
          'contexte intact', `PERDU à ~${res.canvas.perdu}`, false, { contrePreuve: true })
        for (const src of ['octets', 'bitmap-imagedata', 'bitmap-blob']) {
          j.cas(`B · ${src} : 20 000 textures VIVANTES sans perte de contexte (aucune surface système par texture)`,
            'contexte intact', res[src]?.ctxPerdu ? `PERDU à ~${res[src].perdu}` : 'intact', res[src]?.ctxPerdu === false)
        }
      }
    }
  } finally {
    await navigateur.close()
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
