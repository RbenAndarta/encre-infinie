/**
 * BANC DU MAGASIN D'IMAGES (calque-image, tranche T1 ; `docs/calque-image/spec.md`
 * § 5 et § 9 T1).
 *
 * ⚠️ CE QU'IL MESURE, ET OÙ IL LE LIT. T1 ne pose aucun objet et ne rend rien :
 * l'oracle est le DISQUE (la base IndexedDB relue BRUTE, version et magasins
 * compris), les OCTETS d'un `.encre` décodés ici en Node par un lecteur écrit À
 * PART de `encre.ts`, et des empreintes SHA-256 calculées en Node sur les octets
 * d'ORIGINE — jamais une structure de l'app qui prétendrait elle-même avoir
 * réussi (leçon n°48). Images : construites octet par octet
 * (`images-synthetiques.mjs`), aucune image du web.
 *
 * ═══ LES PHASES ═══
 *  A. Base : un document de traits reste v1, à l'octet de ses clefs ; la PREMIÈRE
 *     image le monte en v2 (magasin `images`) sans toucher au trait.
 *  B. Import : JPEG orientation 6 (w/h permutés, texel (0, 0) attendu), opacité
 *     (PNG à alpha, PNG plein, PNG RVB, JPEG), même fichier deux fois — en série
 *     et en même temps — = un original ; octets relus = octets d'origine ;
 *     famille `usages: ['calque']` écrite ; plafond de 200 Mpx lu à l'en-tête
 *     (GIF, WebP) ; décodeur MUET réglé à son échéance de 60 s.
 *  C. `.encre` : aller-retour avec originaux (v3, empreintes égales, `pointsFnv`
 *     sur les seuls points), lecteurs v1/v2 simulés et lecteur de HEAD qui
 *     refusent « version plus récente », empreinte faussée → « manquante »
 *     NOMMÉE et le reste relu.
 *  D. Galerie : la duplication copie les originaux (empreintes recalculées).
 *  E. Quota plein simulé (dans la page : le quota CDP n'y est pas vu) : refus
 *     chiffré, rien d'écrit, pas même la montée de version ; écriture avortée.
 *  F. Purge au rechargement : orphelin de la famille « calque » purgé ; famille
 *     INCONNUE ou absente GARDÉE (bloquant de la garde) ; un original désigné par
 *     un genre que ce build ne lit pas GARDÉ, et rien purgé.
 *  G. Montée et autres onglets (arrêt de la spec, > 3 s) : un lecteur du même
 *     build ; un onglet de `main` (799d752, sans `onversionchange`) ; la borne
 *     d'ouverture expirée SANS `blocked` (« ne répond pas… peut-être ») puis la
 *     base qui répond APRÈS la borne (« répond de nouveau ») ; 799d752 et HEAD
 *     face à une base v2 (refus sans écriture / lecture saine).
 *  H. Corpus sans image : témoin ≡ patch au `.encre` (`?seed=8000` et
 *     `?seed=100000`) et à l'écran.
 *
 * URL de la MÊME origine (même IndexedDB) : `ENCRE_URL` (le build testé),
 * `ENCRE_URL_TEMOIN` (HEAD sans la tranche), `ENCRE_URL_MAIN` (799d752). Sans
 * elles, les cas qui les exigent sont déclarés NON JOUÉS (code 3).
 */

import crypto from 'node:crypto'
import zlib from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle } from './pilote.mjs'
import { COULEURS, jpegBlocs, jpegOrientation, png } from './images-synthetiques.mjs'

const URL_TESTE = process.env.ENCRE_URL ?? 'http://127.0.0.1:5440/patch/'
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const URL_MAIN = process.env.ENCRE_URL_MAIN ?? null
const BASE = 'encre-infinie'
const W = 1280
const H = 800

/* ─────────────── le jeu d'essai, ANNONCÉ avant toute mesure ─────────────── */

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
/** JPEG 24 × 16 stocké, orientation 6 → affiché 16 × 24, texel (0, 0) = COULEURS[3]. */
const O6 = jpegOrientation(6)
/** Le même dessin SANS orientation : 24 × 16, texel (0, 0) = COULEURS[0]. */
const O1 = jpegOrientation(null)
/** PNG 5 × 3 RVBA, UN texel à α 100 (le (4, 2)) : à transparence. */
const PNG_ALPHA = png(5, 3, (x, y) => [10 * x, 20 * y, 90, x === 4 && y === 2 ? 100 : 255])
/** PNG 4 × 4 RVBA dont TOUS les α valent 255 : opaque, MESURÉ au décodage. */
const PNG_PLEIN = png(4, 4, (x, y) => [30 * x, 30 * y, 200, 255])
/** PNG 4 × 2 RVB (sans canal alpha) : opaque. */
const PNG_RVB = png(4, 2, (x) => [200, 30 * x, 40], { alpha: false })
/** Un JPEG d'un seul bloc gris, le plus petit possible. */
const JPEG_GRIS = jpegBlocs(1, 1, () => [128, 128, 128])
const b64 = (buf) => buf.toString('base64')
const proche = (a, b, tol = 3) => Array.isArray(a) && [0, 1, 2].every((k) => Math.abs(a[k] - b[k]) <= tol)

/* ─────────────────────────────── outillage ─────────────────────────────── */

const pret = (page) => page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
const crochet = (page) => page.evaluate(() => typeof window.__encre.images === 'object' && window.__encre.images !== null)
const importer = (page, buf, nom, type = '') =>
  page.evaluate(([b, n, t]) => window.__encre.images.importer(b, n, t), [b64(buf), nom, type])
const fiches = (page) => page.evaluate(() => window.__encre.images.fiches())

/**
 * LA BASE RELUE BRUTE — ouverte SANS numéro (sa version à elle), refermée tout
 * de suite : une connexion laissée ouverte BLOQUERAIT la montée de l'app. Les
 * originaux reviennent en base64 (petits) : leur empreinte se recalcule en Node.
 */
const lireBase = (page, nom = BASE) =>
  page.evaluate(async (n) => {
    const noms = (await indexedDB.databases()).map((d) => d.name)
    if (!noms.includes(n)) return null
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open(n)
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
    try {
      const stores = Array.from(db.objectStoreNames).sort()
      const tout = (s) => new Promise((res, rej) => {
        const tx = db.transaction(s, 'readonly')
        const q = tx.objectStore(s).getAll()
        tx.oncomplete = () => res(q.result)
        tx.onerror = () => rej(tx.error)
      })
      const recs = stores.includes('strokes') ? await tout('strokes') : []
      const imgs = stores.includes('images') ? await tout('images') : []
      const enB64 = async (blob) => {
        const u = new Uint8Array(await blob.arrayBuffer())
        let s = ''
        for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000))
        return btoa(s)
      }
      const images = []
      for (const r of imgs) {
        images.push({
          img: r.img, type: r.type, w: r.w, h: r.h, orientation: r.orientation, opaque: r.opaque, nom: r.nom,
          usages: r.usages ?? null,
          cles: Object.keys(r).sort(),
          octets: r.octets instanceof Blob ? await enB64(r.octets) : null,
          vignette: r.vignette instanceof Blob ? r.vignette.size : null,
        })
      }
      return {
        version: db.version,
        stores,
        recs: recs.map((r) => ({ id: r.id, forme: r.forme ?? null, deleted: r.deleted, cles: Object.keys(r).sort(), n: r.points?.length ?? null })),
        images,
      }
    } finally {
      db.close()
    }
  }, nom)

/** Un enregistrement posé BRUT (comme l'aurait fait un build futur). */
const ecrireBrut = (page, store, rec, nom = BASE) =>
  page.evaluate(async ([s, r, n]) => {
    if (r.octetsB64 !== undefined) {
      const bin = atob(r.octetsB64)
      const u = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
      r.octets = new Blob([u])
      r.vignette = new Blob([u])
      delete r.octetsB64
    }
    if (Array.isArray(r.pointsTab)) {
      r.points = Float32Array.from(r.pointsTab)
      delete r.pointsTab
    }
    const db = await new Promise((res, rej) => {
      const q = indexedDB.open(n)
      q.onsuccess = () => res(q.result)
      q.onerror = () => rej(q.error)
    })
    try {
      await new Promise((res, rej) => {
        const tx = db.transaction(s, 'readwrite')
        tx.objectStore(s).put(r)
        tx.oncomplete = () => res()
        tx.onerror = () => rej(tx.error)
      })
    } finally {
      db.close()
    }
  }, [store, rec, nom])

/** Le centre écran d'un point MONDE, relu à chaque appel (leçon n°46). */
const ecran = (page, wx, wy) =>
  page.evaluate(([x, y]) => [window.__encre.camera.worldToScreenX(x, y), window.__encre.camera.worldToScreenY(x, y)], [wx, wy])

/** Un trait de stylo, par le vrai chemin de la main (CDP). */
async function tracer(page, cdp, [wx0, wy0], [wx1, wy1]) {
  await choisirOutil(page, 'stylo')
  const [x0, y0] = await ecran(page, wx0, wy0)
  const [x1, y1] = await ecran(page, wx1, wy1)
  const pts = segment(x0, y0, x1, y1, 20, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`le trait ne va pas au canvas : ${gene}`)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 4)
}

async function recharger(page, url = null) {
  if (url === null) await page.reload({ waitUntil: 'load' })
  else await page.goto(url, { waitUntil: 'load' })
  await pret(page)
  await frame(page, 4)
}

/* ────────────── le lecteur `.encre` ÉCRIT À PART (jamais `lireEncre`) ────────────── */

function decoderEncre(b64s) {
  const brut = zlib.gunzipSync(Buffer.from(b64s, 'base64'))
  const len = brut.readUInt32LE(8)
  const manifeste = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  const region = brut.subarray(12 + len)
  const images = manifeste.images ?? []
  const finPoints = images.length === 0 ? region.length : Math.min(...images.map((i) => i.off))
  let h = 2166136261
  for (let i = 0; i < finPoints; i++) h = Math.imul(h ^ region[i], 16777619)
  return {
    magie: brut.subarray(0, 8).toString('latin1'),
    manifeste,
    region,
    finPoints,
    fnvPoints: (h >>> 0).toString(16),
    octetsImage: (i) => region.subarray(i.off, i.off + i.n),
  }
}

/** Réécrit un `.encre` : `muter(manifeste, region)` peut changer l'un et l'autre. */
function reecrireEncre(b64s, muter) {
  const brut = zlib.gunzipSync(Buffer.from(b64s, 'base64'))
  const len = brut.readUInt32LE(8)
  const m = JSON.parse(brut.subarray(12, 12 + len).toString('utf8'))
  const region = Buffer.from(brut.subarray(12 + len))
  muter(m, region)
  let json = Buffer.from(JSON.stringify(m), 'utf8')
  const bourre = (4 - ((12 + json.length) % 4)) % 4
  json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const tete = Buffer.alloc(12)
  tete.write('ENCREDOC', 0, 'latin1')
  tete.writeUInt32LE(json.length, 8)
  return zlib.gzipSync(Buffer.concat([tete, json, region])).toString('base64')
}

const exporterB64 = async (page) => {
  await page.evaluate(() => window.__encre.encreExporter(false))
  return page.evaluate(() => window.__encre.encreOctets())
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DU MAGASIN D’IMAGES (calque-image, T1)', async (j) => {
  const bundles = await fetch(new URL('/__bundles', URL_TESTE)).then((r) => r.json()).catch(() => null)
  j.note(`build testé ${URL_TESTE} · témoin ${URL_TEMOIN ?? '—'} · main ${URL_MAIN ?? '—'} · bundles ${JSON.stringify(bundles)}`)
  j.note(`jeu d’essai : O6 ${sha(O6).slice(0, 12)} (${O6.length} o) · O1 ${sha(O1).slice(0, 12)} · PNG α ${sha(PNG_ALPHA).slice(0, 12)} · PNG plein ${sha(PNG_PLEIN).slice(0, 12)} · PNG RVB ${sha(PNG_RVB).slice(0, 12)} · JPEG gris ${sha(JPEG_GRIS).slice(0, 12)}`)

  // Contre-preuve d'instrument, hors page : le lecteur à part VOIT un octet
  // d'original retourné (sinon le cas « empreinte faussée » ne prouverait rien).
  {
    const a = Buffer.from(O6)
    const b = Buffer.from(O6)
    b[b.length - 3] ^= 0x01
    j.cas('contre-preuve d’instrument · un octet retourné dans un original garde son SHA-256',
      'les empreintes diffèrent', `${sha(a).slice(0, 12)} / ${sha(b).slice(0, 12)}`, sha(a) === sha(b), { contrePreuve: true })
  }

  /** Le `.encre` à originaux écrit en session 1, réutilisé par les lecteurs. */
  let fichier = null
  let idDoc = null

  /* ═════════ SESSION 1 — profil neuf, persistance ALLUMÉE (A, B, C, D, F) ═════════ */
  sessionUn: {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const aCrochet = await crochet(page)
      j.cas('prémisse · le crochet de banc `__encre.images` existe (rouge sur HEAD : module absent)', 'présent',
        aCrochet ? 'présent' : 'ABSENT', aCrochet)
      if (!aCrochet) break sessionUn

      /* ── A. un document de traits reste v1 ── */
      await tracer(page, cdp, [-300, 220], [-40, 260])
      await page.evaluate(() => window.__encre.flushEcritures())
      const baseA = await lireBase(page)
      const trait = baseA?.recs.find((r) => r.forme === null && !r.deleted) ?? null
      await recharger(page)
      const baseA2 = await lireBase(page)
      j.cas('A · une base de TRAITS reste en v1 après un rechargement, sans magasin d’images',
        'v1 · [meta, strokes]',
        baseA2 === null ? 'base absente' : `v${baseA2.version} · ${JSON.stringify(baseA2.stores)}`,
        baseA2 !== null && baseA2.version === 1 && JSON.stringify(baseA2.stores) === '["meta","strokes"]')

      /* ── B. la première image monte la base ── */
      const r6 = await importer(page, O6, 'photo-o6.jpg', 'image/jpeg')
      const baseB = await lireBase(page)
      const traitB = baseB?.recs.find((r) => r.id === trait?.id) ?? null
      j.cas('A · la PREMIÈRE image monte la base en v2 (magasin `images`), le trait d’avant intact (mêmes clefs, mêmes points)',
        'v2 · [images, meta, strokes] · trait identique',
        baseB === null ? 'base absente' : `import ${r6.ok ? 'ok' : r6.raison} · v${baseB.version} · ${JSON.stringify(baseB.stores)} · trait ${traitB === null ? 'DISPARU' : `${traitB.cles.length} clefs, ${traitB.n} flottants`}`,
        r6.ok === true && baseB !== null && baseB.version === 2 && JSON.stringify(baseB.stores) === '["images","meta","strokes"]' &&
          traitB !== null && JSON.stringify(traitB.cles) === JSON.stringify(trait.cles) && traitB.n === trait.n)
      const rec6 = baseB?.images.find((i) => i.img === sha(O6)) ?? null
      j.cas('B · l’original est rangé sous l’empreinte SHA-256 de ses octets, octets relus = octets d’origine',
        `img ${sha(O6).slice(0, 16)}… · octets identiques · clefs du schéma`,
        rec6 === null ? 'absent du disque' : `img ${rec6.img.slice(0, 16)}… · octets ${rec6.octets === null ? '—' : Buffer.compare(Buffer.from(rec6.octets, 'base64'), O6) === 0 ? 'identiques' : 'DIFFÉRENTS'} · clefs ${rec6.cles.join(',')}`,
        r6.ok === true && r6.img === sha(O6) && rec6 !== null && rec6.octets !== null &&
          Buffer.compare(Buffer.from(rec6.octets, 'base64'), O6) === 0 &&
          JSON.stringify(rec6.cles) === '["h","img","nom","octets","opaque","orientation","type","usages","vignette","w"]' &&
          JSON.stringify(rec6.usages) === '["calque"]')
      const tex = r6.ok ? await page.evaluate((i) => window.__encre.images.texel(i, 0, 0), r6.img) : null
      j.cas('B · JPEG orientation 6 : w/h PERMUTÉS (16 × 24), orientation 6 gardée, texel (0, 0) = bloc bas-gauche stocké',
        `16 × 24 · orientation 6 · texel ≈ ${JSON.stringify(COULEURS[3])}`,
        r6.ok ? `${r6.w} × ${r6.h} · orientation ${r6.orientation} · texel ${JSON.stringify(tex)}` : r6.raison,
        r6.ok === true && r6.w === 16 && r6.h === 24 && r6.orientation === 6 && proche(tex, COULEURS[3]))
      const r1 = await importer(page, O1, 'photo-o1.jpg', 'image/jpeg')
      const tex1 = r1.ok ? await page.evaluate((i) => window.__encre.images.texel(i, 0, 0), r1.img) : null
      j.cas('B · témoin : le même dessin SANS orientation reste 24 × 16, texel (0, 0) = premier bloc',
        `24 × 16 · orientation 1 · texel ≈ ${JSON.stringify(COULEURS[0])}`,
        r1.ok ? `${r1.w} × ${r1.h} · orientation ${r1.orientation} · texel ${JSON.stringify(tex1)}` : r1.raison,
        r1.ok === true && r1.w === 24 && r1.h === 16 && r1.orientation === 1 && proche(tex1, COULEURS[0]))
      const vig = r6.ok ? await page.evaluate((i) => window.__encre.images.vignette(i), r6.img) : null
      j.cas('B · la vignette est un PNG ORIENTÉ (16 × 24, ≤ 256 px de côté)', '16 × 24 · image/png',
        JSON.stringify(vig), vig !== null && vig.w === 16 && vig.h === 24 && vig.type === 'image/png')

      /* ── B. opacité ── */
      const ra = await importer(page, PNG_ALPHA, 'alpha.png')
      const rp = await importer(page, PNG_PLEIN, 'plein.png')
      const rr = await importer(page, PNG_RVB, 'rvb.png')
      j.cas('B · `opaque` : PNG à un texel α 100 → faux ; PNG RVBA tout à 255 → vrai (MESURÉ) ; PNG RVB → vrai ; JPEG → vrai',
        'faux · vrai · vrai · vrai',
        `${ra.ok ? ra.opaque : ra.raison} · ${rp.ok ? rp.opaque : rp.raison} · ${rr.ok ? rr.opaque : rr.raison} · ${r6.ok ? r6.opaque : '—'}`,
        ra.ok && ra.opaque === false && rp.ok && rp.opaque === true && rr.ok && rr.opaque === true && r6.ok && r6.opaque === true)
      j.cas('B · le genre se lit aux OCTETS, pas au type annoncé (PNG importé sans type)', 'image/png',
        ra.ok ? ra.type : ra.raison, ra.ok && ra.type === 'image/png')

      /* ── B. dé-duplication ── */
      const avantDoublon = (await lireBase(page)).images.length
      const rd = await importer(page, O6, 'autre-nom.jpg', 'image/jpeg')
      const [c1, c2] = await page.evaluate(([b]) => Promise.all([
        window.__encre.images.importer(b, 'gris-1.jpg', 'image/jpeg'),
        window.__encre.images.importer(b, 'gris-2.jpg', 'image/jpeg'),
      ]), [b64(JPEG_GRIS)])
      const apresDoublon = await lireBase(page)
      j.cas('B · le même fichier deux fois (en série, puis deux en MÊME TEMPS) = UN original sur le disque',
        `série : déjà vu, même empreinte · simultanés : une seule pose · ${avantDoublon} + 1 originaux`,
        `série ${rd.ok ? `déjà=${rd.deja}, même=${rd.img === r6.img}` : rd.raison} · simultanés ${c1.ok ? c1.deja : c1.raison}/${c2.ok ? c2.deja : c2.raison} · ${apresDoublon.images.length} originaux`,
        rd.ok && rd.deja === true && rd.img === r6.img && c1.ok && c2.ok && c1.img === c2.img && (c1.deja !== c2.deja) &&
          apresDoublon.images.length === avantDoublon + 1)
      const rien = await importer(page, Buffer.from('ceci n’est pas une image'), 'texte.jpg', 'image/jpeg')
      const apresRien = await lireBase(page)
      j.cas('B · un fichier qui n’est pas une image : refus NOMMÉ, rien d’écrit', 'refus · originaux inchangés',
        `${rien.ok ? 'ACCEPTÉ' : rien.raison} · ${apresRien.images.length} originaux`,
        rien.ok === false && /texte\.jpg/.test(rien.raison) && apresRien.images.length === apresDoublon.images.length)

      /* ── C. `.encre` avec originaux ── */
      const ecrit = await page.evaluate((imgs) => window.__encre.images.encre(imgs), [r6.img, ra.img])
      fichier = ecrit.b64
      const f = decoderEncre(fichier)
      const imgsF = f.manifeste.images ?? []
      const octA = imgsF[0] ? f.octetsImage(imgsF[0]) : Buffer.alloc(0)
      const octB = imgsF[1] ? f.octetsImage(imgsF[1]) : Buffer.alloc(0)
      j.cas('C · le `.encre` à originaux est un v3 : manifeste `images` (empreinte, type, w, h, orientation, opaque, nom, usages, off, n), octets alignés sur 4',
        'v3 · 2 originaux · off % 4 = 0 · usages [calque] · octets = SHA du manifeste = SHA d’origine',
        `v${f.manifeste.version} · ${imgsF.length} originaux · off ${imgsF.map((i) => i.off).join(',')} · SHA ${sha(octA) === sha(O6) ? 'O6 ok' : 'O6 FAUX'} / ${sha(octB) === sha(PNG_ALPHA) ? 'α ok' : 'α FAUX'}`,
        f.manifeste.version === 3 && imgsF.length === 2 && imgsF.every((i) => i.off % 4 === 0) &&
          imgsF.every((i) => JSON.stringify(i.usages) === '["calque"]') &&
          imgsF[0].img === sha(O6) && sha(octA) === sha(O6) && imgsF[1].img === sha(PNG_ALPHA) && sha(octB) === sha(PNG_ALPHA) &&
          imgsF[0].w === 16 && imgsF[0].h === 24 && imgsF[0].orientation === 6 && imgsF[0].opaque === true && imgsF[1].opaque === false &&
          imgsF[0].nom === 'photo-o6.jpg' && imgsF[0].type === 'image/jpeg')
      j.cas('C · `pointsFnv` couvre les SEULS points (jusqu’au premier original), recalculé en Node',
        `fnv(points) = manifeste`, `${f.fnvPoints} / ${f.manifeste.pointsFnv} · points ${f.finPoints} o`,
        f.fnvPoints === f.manifeste.pointsFnv && f.finPoints > 0)
      const relu = await page.evaluate((b) => window.__encre.images.lireEncre(b), fichier)
      const shasRelus = relu.ok ? relu.images.map((i) => sha(Buffer.from(i.b64, 'base64'))) : []
      j.cas('C · ALLER-RETOUR : le lecteur rend les 2 originaux, octets dont le SHA-256 (Node) = l’empreinte d’origine, le trait relu',
        '2 originaux · empreintes égales · 1 trait · 0 manquante',
        relu.ok ? `${relu.images.length} originaux · ${shasRelus.map((s) => s.slice(0, 8)).join(',')} · ${relu.traits} trait(s) · ${relu.manquantes.length} manquante(s)` : relu.refus,
        relu.ok && relu.images.length === 2 && shasRelus[0] === sha(O6) && shasRelus[1] === sha(PNG_ALPHA) &&
          relu.images.every((i) => i.img === sha(Buffer.from(i.b64, 'base64'))) && relu.traits === 1 && relu.manquantes.length === 0 &&
          relu.images.every((i) => JSON.stringify(i.usages) === '["calque"]'))

      // Lecteurs SIMULÉS : d'avant les genres (« version > 1 → refus ») et d'avant
      // T1 (« version > 2 → refus », d046684 → 4c4cd2d) — la règle de leur `lireEncre`.
      j.cas('C · un lecteur v1 ET un lecteur v2 (règle « version > N → refus ») REFUSENT le fichier à originaux « version plus récente »',
        'v3 > 1 et v3 > 2 → refus', `version ${f.manifeste.version} → v1 ${f.manifeste.version > 1 ? 'refuse' : 'LIT'} · v2 ${f.manifeste.version > 2 ? 'refuse' : 'LIT'}`,
        f.manifeste.version > 2)

      // Empreinte faussée : un octet de l'original O6 retourné, le reste intact.
      const faux = reecrireEncre(fichier, (m, region) => { region[m.images[0].off + 7] ^= 0x01 })
      const reluFaux = await page.evaluate((b) => window.__encre.images.lireEncre(b), faux)
      j.cas('C · EMPREINTE FAUSSÉE (un octet de l’original retourné) : image « manquante » NOMMÉE, l’autre et le trait relus',
        'ok · 1 original (α) · 1 manquante « photo-o6.jpg » (empreinte fausse) · 1 trait · avertissement qui la nomme',
        reluFaux.ok ? `${reluFaux.images.length} original(aux) · manquantes ${JSON.stringify(reluFaux.manquantes)} · ${reluFaux.traits} trait(s) · avert. ${reluFaux.avertissements.filter((a) => /photo-o6/.test(a)).length}` : reluFaux.refus,
        reluFaux.ok && reluFaux.images.length === 1 && reluFaux.images[0].img === sha(PNG_ALPHA) &&
          reluFaux.manquantes.length === 1 && reluFaux.manquantes[0].nom === 'photo-o6.jpg' && reluFaux.manquantes[0].img === sha(O6) &&
          /empreinte fausse/.test(reluFaux.manquantes[0].raison) && reluFaux.traits === 1 &&
          reluFaux.avertissements.some((a) => /photo-o6\.jpg/.test(a)))
      const faux2 = reecrireEncre(fichier, (m) => { m.images[1].img = 'f'.repeat(64) })
      const reluFaux2 = await page.evaluate((b) => window.__encre.images.lireEncre(b), faux2)
      j.cas('C · empreinte du MANIFESTE faussée : « manquante » nommée (alpha.png), le reste relu',
        '1 manquante « alpha.png » · O6 relu · 1 trait',
        reluFaux2.ok ? `manquantes ${JSON.stringify(reluFaux2.manquantes.map((x) => x.nom))} · ${reluFaux2.images.length} relu(s) · ${reluFaux2.traits} trait(s)` : reluFaux2.refus,
        reluFaux2.ok && reluFaux2.manquantes.length === 1 && reluFaux2.manquantes[0].nom === 'alpha.png' &&
          reluFaux2.images.length === 1 && reluFaux2.images[0].img === sha(O6) && reluFaux2.traits === 1)
      const pointsAbimes = reecrireEncre(fichier, (_m, region) => { region[0] ^= 0x01 })
      const reluPA = await page.evaluate((b) => window.__encre.images.lireEncre(b), pointsAbimes)
      j.cas('C · un octet de POINTS abîmé reste un refus « corrompu » du fichier entier (l’empreinte des points n’a pas faibli)',
        'refus corrompu', reluPA.ok ? 'LU' : `${reluPA.cause}`, reluPA.ok === false && reluPA.cause === 'corrompu')

      /* ── D. duplication de Galerie ── */
      const g0 = await page.evaluate(() => window.__encre.galerie())
      idDoc = g0.courant
      const baseAvantDup = await lireBase(page)
      await page.evaluate((id) => window.__encre.galerieOps.dupliquer(id), idDoc)
      const g1 = await page.evaluate(() => window.__encre.galerie())
      const copie = g1.docs.find((d) => d.id !== idDoc && !g0.docs.some((x) => x.id === d.id)) ?? null
      const baseCopie = copie === null ? null : await lireBase(page, copie.base)
      const shasCopie = baseCopie === null ? [] : baseCopie.images.map((i) => (i.octets === null ? null : sha(Buffer.from(i.octets, 'base64')) === i.img))
      j.cas('D · DUPLIQUER (Galerie) copie le magasin : mêmes originaux, empreinte recalculée = clef, base v2',
        `${baseAvantDup.images.length} originaux · tous vérifiés · v2`,
        baseCopie === null ? 'copie introuvable' : `${baseCopie.images.length} originaux · vérifiés ${JSON.stringify(shasCopie)} · v${baseCopie.version} · ${JSON.stringify(baseCopie.stores)}`,
        baseCopie !== null && baseCopie.version === 2 && baseCopie.images.length === baseAvantDup.images.length &&
          baseCopie.images.length > 0 && shasCopie.every((x) => x === true) &&
          JSON.stringify(baseCopie.images.map((i) => i.img).sort()) === JSON.stringify(baseAvantDup.images.map((i) => i.img).sort()))

      /* ── F. purge au rechargement ── */
      const avantPurge = await lireBase(page)
      await recharger(page)
      const apresPurge = await lireBase(page)
      const index = await fiches(page)
      j.cas('F · ORPHELINS PURGÉS au rechargement (aucun objet ne désigne d’original avant T2) — index vide, trait intact',
        `${avantPurge.images.length} → 0 originaux · index 0 · trait présent · v2`,
        `${avantPurge.images.length} → ${apresPurge.images.length} · index ${index.length} · traits ${apresPurge.recs.filter((r) => !r.deleted).length} · v${apresPurge.version}`,
        avantPurge.images.length > 0 && apresPurge.images.length === 0 && index.length === 0 &&
          apresPurge.recs.filter((r) => !r.deleted).length === 1 && apresPurge.version === 2)
      // LE BLOQUANT DE LA GARDE : un original d'une FAMILLE que ce build ne connaît pas
      // (une forme de brosse-image posée par un build futur, désignée par un TRAIT
      // dont ce build ne lit pas la brosse) — et un original SANS famille — ne
      // désignés par rien que ce build sache lire : GARDÉS. Celui de la famille
      // « calque », orphelin, part.
      const rc = await importer(page, JPEG_GRIS, 'calque-orphelin.jpg', 'image/jpeg')
      const octetsForme = png(2, 2, () => [1, 2, 3, 255])
      const octetsSans = png(3, 1, () => [4, 5, 6, 255])
      await ecrireBrut(page, 'images', {
        img: sha(octetsForme), type: 'image/png', octetsB64: b64(octetsForme), w: 2, h: 2, orientation: 1, opaque: true,
        nom: 'forme-de-brosse.png', usages: ['forme'],
      })
      await ecrireBrut(page, 'images', {
        img: sha(octetsSans), type: 'image/png', octetsB64: b64(octetsSans), w: 3, h: 1, orientation: 1, opaque: true,
        nom: 'sans-famille.png',
      })
      const logsF = []
      const ecouteF = (m) => logsF.push(m.text())
      page.on('console', ecouteF)
      await recharger(page)
      page.off('console', ecouteF)
      const apresUsages = await lireBase(page)
      const noms = apresUsages.images.map((i) => i.nom).sort()
      j.cas('F · purge par FAMILLE : « calque » orphelin purgé ; famille INCONNUE (« forme ») et SANS famille GARDÉS, et nommés en console',
        'calque-orphelin parti · forme-de-brosse et sans-famille gardés · avertissement « usage que ce build ne connaît pas »',
        `${rc.ok ? 'import ok' : rc.raison} · restent ${JSON.stringify(noms)} · avert. ${logsF.filter((l) => /usage que ce build ne connaît pas/.test(l)).length}`,
        rc.ok === true && JSON.stringify(noms) === '["forme-de-brosse.png","sans-famille.png"]' &&
          logsF.some((l) => /2 original\(aux\) d’image d’un usage que ce build ne connaît pas/.test(l)))
      // Un original DÉSIGNÉ par un enregistrement d'un genre que CE build ne lit pas
      // (un genre posé par un build futur — depuis calque-image T2 l'image est un genre CONNU,
      // d'où un genre inventé) : préservé, et RIEN n'est purgé.
      const rg = await importer(page, PNG_PLEIN, 'garde.png')
      const ro = await importer(page, PNG_RVB, 'orphelin.png')
      await page.evaluate(() => window.__encre.flushEcritures())
      await ecrireBrut(page, 'strokes', {
        forme: 'genre-futur', v: 5, id: 9000, order: 9000, layerId: 0, ox: 0, oy: 0, drawZoom: 1, deleted: false,
        img: rg.img, w: 4, h: 4, m: [1, 0, 0, 0, 1, 0, 0, 0, 1], filtre: 'lisse',
      })
      await recharger(page)
      const apresFutur = await lireBase(page)
      const ecr = await page.evaluate(() => window.__encre.ecriture())
      j.cas('F · un genre INCONNU (posé par un build futur) dans la base : AUCUN original purgé (ni le désigné, ni l’autre), document préservé',
        'garde.png et orphelin.png gardés · préservation active · écriture coupée',
        `${apresFutur.images.map((i) => i.nom).join(', ')} · genre inconnu ${ecr.genreInconnuVu} · écriture ${ecr.enabled ? 'ALLUMÉE' : 'coupée'}`,
        rg.ok && ro.ok && apresFutur.images.some((i) => i.img === rg.img) &&
          apresFutur.images.some((i) => i.img === ro.img) && ecr.genreInconnuVu === true && ecr.enabled === false)
      j.cas('aucune erreur de page pendant la session', '0', erreurs.join(' | ').slice(0, 200) || '0', erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═════════ SESSION 2 — quota plein simulé (E) ═════════ */
  sessionDeux: {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      if (!(await crochet(page))) {
        j.cas('E · prémisse · crochet `__encre.images`', 'présent', 'ABSENT', false)
        break sessionDeux
      }
      await tracer(page, cdp, [-200, 100], [100, 140])
      await page.evaluate(() => window.__encre.flushEcritures())
      /**
       * LE QUOTA SIMULÉ PAR LA PAGE, ET POURQUOI PAS PAR CDP (mesuré le 01/10,
       * Chrome 154) : `Storage.overrideQuotaForOrigin` se dit actif
       * (`getUsageAndQuota` : quota 149 504 o, `overrideActive`) mais ni
       * `navigator.storage.estimate()` de la page (10,7 Go) ni une écriture réelle
       * de 4 Mo ne le voient — le quota du contexte de banc n'est pas celui qu'on
       * surcharge. On simule donc ce que l'app LIT : `estimate()` rend un quota
       * plein (usage + 2 Ko) ; et, plus bas, l'écriture qui avorte.
       */
      const quotaPlein = () => page.evaluate(() => {
        const sm = navigator.storage
        window.__estimateReel ??= sm.estimate.bind(sm)
        sm.estimate = async () => {
          const e = await window.__estimateReel()
          return { ...e, quota: e.usage + 2048 }
        }
      })
      const quotaRendu = () => page.evaluate(() => { delete navigator.storage.estimate })
      await quotaPlein()
      const r = await importer(page, PNG_PLEIN, 'trop.png')
      const b = await lireBase(page)
      const idx = await fiches(page)
      j.cas('E · QUOTA PLEIN : refus chiffré, RIEN d’écrit — pas d’original, pas même la montée en v2, index vide',
        'refus « il faut … Mo, il en reste … » · base v1 · [meta, strokes] · index 0',
        `${r.ok ? 'ACCEPTÉ' : r.raison} · v${b.version} · ${JSON.stringify(b.stores)} · index ${idx.length}`,
        r.ok === false && /il faut \d[\d,]* [KM]o, il en reste \d[\d,]* [KM]o/.test(r.raison) && b.version === 1 &&
          JSON.stringify(b.stores) === '["meta","strokes"]' && idx.length === 0)
      await quotaRendu()
      const r2 = await importer(page, PNG_PLEIN, 'trop.png')
      const b2 = await lireBase(page)
      j.cas('E · quota rendu : la même image passe (le refus n’a rien laissé derrière lui)', 'ok · v2 · 1 original',
        `${r2.ok ? 'ok' : r2.raison} · v${b2.version} · ${b2.images.length} original(aux)`,
        r2.ok === true && r2.deja === false && b2.version === 2 && b2.images.length === 1)
      await quotaPlein()
      const r3 = await importer(page, PNG_RVB, 'encore.png')
      const b3 = await lireBase(page)
      await quotaRendu()
      j.cas('E · quota plein sur une base DÉJÀ v2 : refus, le magasin garde exactement son original', 'refus · 1 original',
        `${r3.ok ? 'ACCEPTÉ' : r3.raison} · ${b3.images.length} original(aux)`,
        r3.ok === false && b3.images.length === 1 && b3.images[0].img === r2.img)
      // L'ÉCRITURE QUI AVORTE (le disque se remplit entre l'estimation et le `put`) :
      // la transaction du magasin est rendue — rien d'écrit, rien d'indexé.
      await page.evaluate(() => {
        const put0 = IDBObjectStore.prototype.put
        window.__put0 = put0
        IDBObjectStore.prototype.put = function (...a) {
          const q = put0.apply(this, a)
          if (this.name === 'images') this.transaction.abort()
          return q
        }
      })
      const r4 = await importer(page, PNG_ALPHA, 'avorte.png')
      await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put0 })
      const b4 = await lireBase(page)
      const idx4 = await fiches(page)
      j.cas('E · écriture AVORTÉE après l’estimation : refus nommé, aucun original de plus, index inchangé',
        'refus · 1 original · index 1',
        `${r4.ok ? 'ACCEPTÉ' : r4.raison} · ${b4.images.length} original(aux) · index ${idx4.length}`,
        r4.ok === false && b4.images.length === 1 && idx4.length === 1)
    } finally {
      await fermer()
    }
  }

  /* ═════════ SESSION 2 bis — mode d'essai (`?seed=`) : rien ne s'écrit ═════════ */
  sessionDeuxBis: {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, query: '?seed=1', w: W, h: H })
    try {
      await frame(page, 6)
      if (!(await crochet(page))) {
        j.cas('B · prémisse · crochet `__encre.images` (mode d’essai)', 'présent', 'ABSENT', false)
        break sessionDeuxBis
      }
      const r = await importer(page, O6, 'essai.jpg', 'image/jpeg')
      const idx = await fiches(page)
      const relu = r.ok ? await page.evaluate((i) => window.__encre.images.octets(i), r.img) : null
      const b = await lireBase(page)
      j.cas('B · mode d’essai (`?seed=`, persistance coupée) : l’original vit en MÉMOIRE (indexé, relu au bit), la base n’est ni créée ni montée',
        'ok · index 1 · octets identiques · base absente ou v1 sans magasin',
        `${r.ok ? 'ok' : r.raison} · index ${idx.length} · octets ${relu === null ? '—' : Buffer.compare(Buffer.from(relu, 'base64'), O6) === 0 ? 'identiques' : 'DIFFÉRENTS'} · base ${b === null ? 'absente' : `v${b.version} ${JSON.stringify(b.stores)}`}`,
        r.ok === true && idx.length === 1 && relu !== null && Buffer.compare(Buffer.from(relu, 'base64'), O6) === 0 &&
          (b === null || (b.version === 1 && !b.stores.includes('images'))))

      // PLAFOND DE 200 Mpx LU À L'EN-TÊTE, AVANT décodage : GIF 20 000 × 20 000
      // (400 Mpx) et WebP VP8X 16 384 × 16 384 (268 Mpx) — des en-têtes seuls, le
      // reste du fichier est du bourrage que le décodeur ne doit jamais toucher.
      const gif = Buffer.concat([Buffer.from('GIF89a', 'latin1'), Buffer.from([0x20, 0x4e, 0x20, 0x4e]), Buffer.alloc(32)])
      const vp8x = Buffer.alloc(30)
      vp8x.write('RIFF', 0, 'latin1')
      vp8x.writeUInt32LE(22, 4)
      vp8x.write('WEBPVP8X', 8, 'latin1')
      vp8x.writeUInt32LE(10, 16)
      vp8x.writeUIntLE(16383, 24, 3)
      vp8x.writeUIntLE(16383, 27, 3)
      const rg = await importer(page, gif, 'immense.gif')
      const rw = await importer(page, vp8x, 'immense.webp')
      const idx2 = await fiches(page)
      j.cas('B · plafond de 200 Mpx lu à l’EN-TÊTE d’un GIF (400 Mpx) et d’un WebP VP8X (268 Mpx) : refus chiffré, rien d’indexé',
        'refus « 400 Mpx annoncés » · refus « 268 Mpx annoncés » · index inchangé (1)',
        `${rg.ok ? 'ACCEPTÉ' : rg.raison} · ${rw.ok ? 'ACCEPTÉ' : rw.raison} · index ${idx2.length}`,
        rg.ok === false && /400 Mpx annoncés : 200 Mpx au plus/.test(rg.raison) &&
          rw.ok === false && /268 Mpx annoncés : 200 Mpx au plus/.test(rw.raison) && idx2.length === 1)

      // L'ÉCHÉANCE DU DÉCODEUR : une demande qui n'atteint jamais le Worker (message
      // avalé) se règle quand même — refus nommé à 60 s, Worker terminé — et
      // l'import suivant repart sur un décodeur NEUF.
      await page.evaluate(() => {
        const pm0 = Worker.prototype.postMessage
        window.__pm0 = pm0
        Worker.prototype.postMessage = function (m, ...rest) {
          if (m !== null && typeof m === 'object' && m.quoi === 'analyser') return undefined
          return pm0.call(this, m, ...rest)
        }
      })
      const t0 = Date.now()
      const rmuet = await importer(page, PNG_RVB, 'muet.png')
      const dtMuet = Date.now() - t0
      await page.evaluate(() => { Worker.prototype.postMessage = window.__pm0 })
      const rApres = await importer(page, PNG_RVB, 'muet.png')
      j.cas('B · décodeur MUET : l’import se RÈGLE à l’échéance (refus « ne répond plus », ~60 s), puis un décodeur neuf sert l’import suivant',
        'refus nommé en 60-65 s · import suivant ok',
        `${rmuet.ok ? 'ACCEPTÉ' : rmuet.raison} · ${Math.round(dtMuet / 100) / 10} s · après : ${rApres.ok ? 'ok' : rApres.raison}`,
        rmuet.ok === false && /ne répond plus/.test(rmuet.raison) && dtMuet >= 59000 && dtMuet < 65000 && rApres.ok === true)
    } finally {
      await fermer()
    }
  }

  /* ═════════ SESSION 3 — la montée face aux autres onglets (G, arrêt > 3 s) ═════════ */
  sessionTrois: {
    const { page, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      if (!(await crochet(page))) {
        j.cas('G · prémisse · crochet `__encre.images`', 'présent', 'ABSENT', false)
        break sessionTrois
      }
      const ctx = page.context()
      // G1 — un LECTEUR du même build sur la même base (`?ro=1`).
      const lecteur = await ctx.newPage()
      await lecteur.goto(URL_TESTE + '?ro=1', { waitUntil: 'load' })
      await pret(lecteur)
      const t0 = Date.now()
      const r = await importer(page, O6, 'montee.jpg', 'image/jpeg')
      const dt = Date.now() - t0
      const b = await lireBase(page)
      j.cas('G · montée v1 → v2 avec un AUTRE onglet du même build ouvert (lecteur) : l’import aboutit en moins de 3 s',
        'ok · v2 · < 3 000 ms', `${r.ok ? 'ok' : r.raison} · v${b.version} · ${dt} ms`, r.ok === true && b.version === 2 && dt < 3000)
      const t1 = Date.now()
      const nouveau = await ctx.newPage()
      await nouveau.goto(URL_TESTE + '?ro=1', { waitUntil: 'load' })
      await pret(nouveau)
      const dtNeuf = Date.now() - t1
      j.cas('G · après la montée, un onglet NEUF de la même base s’ouvre sans attendre (< 3 s)', '< 3 000 ms',
        `${dtNeuf} ms`, dtNeuf < 3000)
      await lecteur.close()
      await nouveau.close()
    } finally {
      await fermer()
    }
  }

  if (URL_MAIN === null) {
    j.nonJoue('G · un onglet de `main` (799d752, sans `onversionchange`) pendant la montée', 'ENCRE_URL_MAIN absent')
    j.nonJoue('G · 799d752 face à une base v2', 'ENCRE_URL_MAIN absent')
  } else {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      if (await crochet(page)) {
        const ctx = page.context()
        await tracer(page, cdp, [-150, 50], [150, 80])
        await page.evaluate(() => window.__encre.flushEcritures())
        // G2 — un onglet de MAIN tient la base v1, sans écouter `versionchange`.
        const ancien = await ctx.newPage()
        await ancien.goto(URL_MAIN, { waitUntil: 'load' })
        await pret(ancien)
        await frame(ancien, 4)
        const t0 = Date.now()
        const r = await importer(page, O6, 'bloquee.jpg', 'image/jpeg')
        const dt = Date.now() - t0
        const idx = await fiches(page)
        // ⚠️ PAS de lecture de la base ici : TOUTE ouverture de cette base attend
        // derrière la montée bloquée (leçon n°187) — la relire pendrait le banc
        // (mesuré : c'est ce qui l'a figé au premier jet). Elle se relit plus bas,
        // l'onglet ancien fermé.
        j.cas('G · montée BLOQUÉE par un onglet de 799d752 : l’import REFUSE vite, nomme la fenêtre, n’indexe rien',
          'refus « une autre fenêtre … » en < 3 s · index 0',
          `${r.ok ? 'ACCEPTÉ' : r.raison} · ${dt} ms · index ${idx.length}`,
          r.ok === false && /autre fenêtre/.test(r.raison) && dt < 3000 && idx.length === 0)
        // Un onglet NEUF du build testé pendant que la montée attend : jusqu'où pend-il ?
        const t1 = Date.now()
        const neuf = await ctx.newPage()
        await neuf.goto(URL_TESTE, { waitUntil: 'load' })
        await pret(neuf)
        const etatNeuf = await neuf.evaluate(() => window.__encre.ecriture())
        const dtNeuf = Date.now() - t1
        j.note(`G · onglet NEUF ouvert pendant la montée bloquée : prêt en ${dtNeuf} ms, écriture ${etatNeuf.enabled ? 'allumée' : 'coupée'} (verrou ${etatNeuf.verrou})`)
        j.cas('G · ARRÊT de la spec : la montée bloquée ne bloque pas un autre onglet NEUF plus de 3 s',
          '< 3 000 ms', `${dtNeuf} ms`, dtNeuf < 3000,
          { dette: 'n°187 — borne d’ouverture gardée à 10 s ; passer à 3 s après mesure au démarrage sur le document de l’atelier en Chrome visible sur l’Air' })
        await neuf.close()
        await ancien.close()
        await page.waitForTimeout(1500)
        const apres = await lireBase(page)
        j.cas('G · rien n’a été écrit par l’import refusé : la base, montée APRÈS coup, n’a aucun original', 'v2 · 0 original',
          `v${apres.version} · ${apres.images.length} original(aux)`, apres.version === 2 && apres.images.length === 0)
        const r2 = await importer(page, O6, 'apres.jpg', 'image/jpeg')
        j.cas('G · l’onglet de 799d752 fermé : la montée passe, l’import suivant aboutit', 'v2 · ok',
          `v${apres.version} · ${r2.ok ? 'ok' : r2.raison}`, apres.version === 2 && r2.ok === true)

        // 799d752 FACE À UNE BASE V2 : refus sans écriture.
        const avant = await lireBase(page)
        const vieux = await ctx.newPage()
        const logs = []
        vieux.on('console', (m) => logs.push(m.text()))
        await vieux.goto(URL_MAIN, { waitUntil: 'load' })
        await pret(vieux)
        await frame(vieux, 6)
        const nVieux = await vieux.evaluate(() => (Array.isArray(window.__encre.strokes) ? window.__encre.strokes.length : -1))
        await vieux.close()
        const apresVieux = await lireBase(page)
        j.cas('G · 799d752 face à une base v2 : il REFUSE (VersionError) et n’ÉCRIT RIEN (base identique : version, magasins, enregistrements, originaux)',
          'refus · base identique',
          `${logs.find((l) => /persistance indisponible/.test(l)) ? 'refus « persistance indisponible »' : 'pas de refus vu'} · ${JSON.stringify(apresVieux) === JSON.stringify(avant) ? 'identique' : 'MODIFIÉE'} · ${nVieux} trait(s) montrés`,
          logs.some((l) => /persistance indisponible/.test(l)) && JSON.stringify(apresVieux) === JSON.stringify(avant))
        j.cas('G · 799d752 face à une base v2 : il ne montre pas un document VIDE sans un mot',
          'un message à l’écran', `${nVieux} trait(s), message seulement en console`, nVieux > 0,
          { dette: 'main 799d752 — refus muet (console seule), hors de portée de cette tranche' })
      } else j.cas('G · prémisse · crochet', 'présent', 'ABSENT', false)
    } finally {
      await fermer()
    }
  }

  /* ═════════ SESSION 3 ter — la borne d'ouverture expirée SANS `blocked`, puis la base qui revient ═════════ */
  if (URL_MAIN === null) {
    j.nonJoue('G · borne d’ouverture expirée sans `blocked` / base qui répond de nouveau', 'ENCRE_URL_MAIN absent')
  } else {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      const ctx = page.context()
      await tracer(page, cdp, [-150, 50], [150, 80])
      await page.evaluate(() => window.__encre.flushEcritures())
      // Un onglet de MAIN tient la base v1 ; la montée de l'onglet A reste EN FILE…
      const ancien = await ctx.newPage()
      await ancien.goto(URL_MAIN, { waitUntil: 'load' })
      await pret(ancien)
      const r = await importer(page, O6, 'zombie.jpg', 'image/jpeg')
      // … et SURVIT à la fermeture de A (n°187) : le verrou d'écriture, lui, est rendu.
      await page.close()
      const bandeau = (p) => p.evaluate(() => {
        const el = document.getElementById('sans-sauvegarde')
        return el === null || el.hidden ? '' : (document.getElementById('sans-sauvegarde-texte')?.textContent ?? '')
      })
      const t0 = Date.now()
      const b = await ctx.newPage()
      await b.goto(URL_TESTE, { waitUntil: 'load' })
      await pret(b)
      const dtB = Date.now() - t0
      const etatB = await b.evaluate(() => window.__encre.ecriture())
      const texteA = await bandeau(b)
      const titreA = await b.locator('#sans-sauvegarde-texte').getAttribute('title') ?? ''
      const aideA = await b.locator('#aide').innerText().catch(() => '')
      const motifLisible = `${texteA}\n${titreA}\n${aideA}`
      j.cas('G · borne EXPIRÉE SANS `blocked` (onglet B, écrivain, derrière une montée en file) : le bandeau dit « ne répond pas depuis 10 s (… peut-être) », sans affirmer la cause',
        'refus à ~10 s · écriture coupée · « la base ne répond pas depuis 10 s (une autre fenêtre la tient peut-être) »',
        `import A ${r.ok ? 'ACCEPTÉ' : 'refusé'} · B prêt en ${dtB} ms · écriture ${etatB.enabled ? 'allumée' : 'coupée'} · bandeau « ${texteA.slice(0, 170)} » · titre « ${titreA} »`,
        r.ok === false && dtB >= 9500 && etatB.enabled === false && etatB.lectureSeule === false &&
          /la base ne répond pas depuis 10 s \(une autre fenêtre la tient peut-être\)/i.test(motifLisible) && !/tient encore/.test(texteA))
      // L'onglet ancien se ferme : la montée d'une page morte est abandonnée, la
      // requête de B — refusée par la borne — aboutit EN RETARD.
      await ancien.close()
      const revenu = await b.waitForFunction(() => /répond de nouveau|Base revenue/.test(document.getElementById('sans-sauvegarde-texte')?.textContent ?? ''),
        null, { timeout: 15000 }).then(() => true, () => false)
      const texteB = await bandeau(b)
      j.cas('G · la base RÉPOND APRÈS la borne : le bandeau le DIT au lieu de refermer en silence',
        'base revenue · sortie recharge', `${revenu ? 'dit' : 'SILENCE'} · « ${texteB.slice(0, 170)} »`,
        revenu && /répond de nouveau|Base revenue/.test(texteB) && /recharg/i.test(texteB))
      await recharger(b)
      const etatR = await b.evaluate(() => window.__encre.ecriture())
      const texteR = await bandeau(b)
      j.cas('G · « Recharger » réussit : écriture rallumée, bandeau retiré', 'écriture allumée · bandeau vide',
        `écriture ${etatR.enabled ? 'allumée' : 'coupée'} · « ${texteR.slice(0, 80)} »`, etatR.enabled === true && texteR === '')
    } finally {
      await fermer()
    }
  }

  if (URL_TEMOIN === null) {
    j.nonJoue('G · HEAD (témoin) face à une base v2 à originaux', 'ENCRE_URL_TEMOIN absent')
    j.nonJoue('C · lecteur de HEAD (témoin) face à un `.encre` à originaux', 'ENCRE_URL_TEMOIN absent')
  } else if (fichier !== null) {
    const { page, cdp, fermer } = await ouvrir({ base: URL_TESTE, w: W, h: H })
    try {
      await frame(page, 6)
      await tracer(page, cdp, [-100, 0], [100, 30])
      const r = await importer(page, O6, 'head.jpg', 'image/jpeg')
      await page.evaluate(() => window.__encre.flushEcritures())
      const avant = await lireBase(page)
      await recharger(page, URL_TEMOIN)
      await tracer(page, cdp, [-100, 60], [100, 90])
      await page.evaluate(() => window.__encre.flushEcritures())
      const apres = await lireBase(page)
      const n = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('G · HEAD (témoin, sans T1) face à une base v2 à originaux : il la lit, il écrit ses traits, le magasin reste INTACT',
        '2 traits · originaux identiques',
        `${n} trait(s) · originaux ${JSON.stringify(apres.images.map((i) => i.img.slice(0, 8)))} / ${JSON.stringify(avant.images.map((i) => i.img.slice(0, 8)))} · import ${r.ok}`,
        r.ok && n === 2 && JSON.stringify(apres.images) === JSON.stringify(avant.images))
      const imp = await page.evaluate((b) => window.__encre.encreImporter(b), fichier)
      const nApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
      j.cas('C · le lecteur de HEAD (témoin, un lecteur v2) REFUSE un `.encre` à originaux « version plus récente » (v3), et garde le document',
        'refus version · 2 traits gardés', `${imp.ok ? 'ACCEPTÉ' : `refus ${imp.cause}`} · ${nApres} trait(s)`,
        imp.ok === false && imp.cause === 'version' && nApres === 2)
      j.note(`C · cause du refus côté HEAD : « ${imp.refus ?? '—'} »`)
    } finally {
      await fermer()
    }
  }

  /* ═════════ SESSION 4 — corpus SANS image : témoin ≡ patch, au bit (H) ═════════ */
  if (URL_TEMOIN === null) {
    j.nonJoue('H · témoin ≡ patch sur un document sans image', 'ENCRE_URL_TEMOIN absent')
  } else {
    for (const graine of [8000, 100000]) {
      const lire = async (url) => {
        const { page, fermer } = await ouvrir({ base: url, query: `?seed=${graine}`, w: W, h: H })
        try {
          await frame(page, 30)
          await page.waitForTimeout(1200) // fondu de naissance : des ms RÉELLES (leçon n°41)
          await frame(page, 10)
          const b = await exporterB64(page)
          const capture = await page.screenshot({ type: 'png' })
          return { b, capture }
        } finally {
          await fermer()
        }
      }
      const t = await lire(URL_TEMOIN)
      const p = await lire(URL_TESTE)
      const ft = decoderEncre(t.b)
      const fp = decoderEncre(p.b)
      const sansDate = (m) => JSON.stringify({ ...m, date: '', build: '' })
      j.cas(`H · \`?seed=${graine}\` : le \`.encre\` du patch est celui du témoin À L’OCTET (manifeste hors date/build, région, v1, sans clef images)`,
        'manifestes égaux · régions égales · v1',
        `v${ft.manifeste.version}/v${fp.manifeste.version} · manifeste ${sansDate(ft.manifeste) === sansDate(fp.manifeste) ? 'égal' : 'DIFFÉRENT'} · région ${Buffer.compare(ft.region, fp.region) === 0 ? 'égale' : 'DIFFÉRENTE'} (${fp.region.length} o)`,
        ft.manifeste.version === 1 && fp.manifeste.version === 1 && sansDate(ft.manifeste) === sansDate(fp.manifeste) &&
          Buffer.compare(ft.region, fp.region) === 0 && !('images' in fp.manifeste))
      j.cas(`H · \`?seed=${graine}\` : l’écran du patch est celui du témoin AU PIXEL (capture PNG identique)`,
        'octets identiques', `${t.capture.length} / ${p.capture.length} o · ${Buffer.compare(t.capture, p.capture) === 0 ? 'identiques' : 'DIFFÉRENTS'}`,
        Buffer.compare(t.capture, p.capture) === 0)
    }
  }
})
