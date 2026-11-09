/**
 * BANC A67 — UN `.encre` HOSTILE NE GÈLE NI L'IMPORT NI LE PANNEAU CALQUES.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * L'importeur `.encre` recopiait SANS BORNE des chaînes du fichier dans ses
 * messages (`format`, `pointsFnv`, clefs inconnues, modes de fusion… → toasts de
 * millions de caractères, gels de plusieurs secondes) et RANGEAIT brut les noms
 * de calques, de groupes et d'images : un nom de 10 Mo gelait CHAQUE ouverture du
 * panneau Calques. Fichier partageable, et importable à distance (MCP).
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 * Un `.encre` HONNÊTE (un trait, un calque au nom long mais légitime de 200
 * caractères) exporté par l'app, puis des FORGES tirées de lui (manifeste
 * réécrit, région binaire intacte) :
 *  H. aller-retour : l'honnête réimporté puis réexporté rend le MÊME manifeste
 *     (hors horodatage) et la MÊME région binaire, nom de 200 caractères compris ;
 *  N. noms géants — calque de 10 Mo, groupe de 1 Mo, champ de manifeste inconnu à
 *     clef de 1 Mo, mode de fusion de 1 Mo : import ACCEPTÉ, noms rangés ≤ 256,
 *     troncature DITE, aucun message ni toast ni ligne de console de plus de 400
 *     caractères ; puis l'ouverture du panneau Calques : aucune frame de plus de
 *     50 ms ;
 *  F. `format` de 1 Mo : import REFUSÉ, document intact, refus de moins de 400
 *     caractères ;
 *  E. empreinte des points (`pointsFnv`) de 1 Mo : REFUSÉ, refus borné.
 * Contre-preuve : `__encre.citerSabotage.sansBorne` (l'importeur d'avant) — N et F
 * doivent TOMBER.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ node bancs/banc-encre-hostile.mjs
 */
import { gunzipSync, gzipSync } from 'node:zlib'

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE)) {
  console.error('banc:encre-hostile — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}
const MSG_MAX = 400
const FRAME_MAX = 50
const NOM_HONNETE = 'Calque honnête — ' + 'é'.repeat(183)
const ENTETE = 12

/* ─────────────────────── le format, lu et réécrit en node ─────────────────────── */

function decouper(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const len = buf.readUInt32LE(8)
  const json = buf.subarray(ENTETE, ENTETE + len).toString('utf8')
  return { magie: buf.subarray(0, 8), manifeste: JSON.parse(json), binaire: buf.subarray(ENTETE + len) }
}
/** Réécrit le manifeste : la région binaire garde ses offsets (relatifs à sa base),
 * le JSON est rembourré d'espaces à 4 octets comme le fait l'écrivain. */
function recoller({ magie, binaire }, manifeste) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const tete = Buffer.alloc(ENTETE)
  magie.copy(tete, 0)
  tete.writeUInt32LE(json.length, 8)
  return gzipSync(Buffer.concat([tete, json, binaire])).toString('base64')
}
const sansHeure = (m) => JSON.stringify(m, (k, v) => (/^(exporte|cree|date|ecrit|horodatage)$/i.test(k) ? undefined : v))

/* ─────────────────────────────── la page ─────────────────────────────── */

async function importer(page, b64) {
  return page.evaluate(async (b) => {
    const E = window.__encre
    const r = await E.encreImporter(b)
    const t = document.getElementById('toast')?.textContent ?? ''
    return {
      ok: r.ok, refus: r.refus, cause: r.cause, calques: r.calques,
      avertissements: r.avertissements.length,
      avMax: Math.max(0, ...r.avertissements.map((a) => a.length)),
      tronque: r.avertissements.some((a) => /tronqué/.test(a)),
      refusLong: r.refus === null ? 0 : r.refus.length,
      toast: t.length,
      noms: E.stack.layers().map((l) => l.name.length),
      groupes: E.stack.groupsList().map((g) => g.name.length),
    }
  }, b64)
}

/** Ouvre le panneau Calques par SON bouton (vrai clic) et rend la plus longue
 * frame (ms) entre le clic et 12 frames plus tard ; puis le referme. */
async function ouvrirCalques(page) {
  await page.evaluate(() => {
    const d = (window.__a67Frames = [])
    let t = performance.now()
    let n = 0
    const pas = (now) => {
      d.push(now - t)
      t = now
      if (++n < 40) requestAnimationFrame(pas)
    }
    requestAnimationFrame(pas)
  })
  await page.click('#btn-calques')
  await frame(page, 12)
  const r = await page.evaluate(() => ({
    pire: Math.round(Math.max(...window.__a67Frames)),
    ouvert: document.getElementById('calques')?.classList.contains('ouvert') === true,
  }))
  if (r.ouvert) await page.click('#btn-calques')
  await frame(page, 2)
  return r
}

await jouer('banc:encre-hostile — l’importeur .encre borne ce qu’il cite et ce qu’il range (A67)', async (j) => {
  const s = await ouvrir({ base: URL_TESTE, query: '?seed=1' })
  const { page, cdp } = s
  const consoleLongue = []
  page.on('console', (m) => { const n = m.text().length; if (n > MSG_MAX) consoleLongue.push(n) })
  try {
    await frame(page, 4)
    await geste(cdp, segment(400, 400, 700, 420, 24), { type: 'pen' })
    await page.evaluate((nom) => { const E = window.__encre; E.stack.rename(E.stack.layers()[0].id, nom) }, NOM_HONNETE)
    await frame(page, 2)
    const exporte = async () => page.evaluate(async () => { await window.__encre.encreExporter(false); return window.__encre.encreOctets() })
    const b64H = await exporte()
    const H = decouper(b64H)
    j.cas('prémisse · l’honnête : un calque au nom de 200 caractères, un trait', '200 · ≥ 1 trait',
      { nom: H.manifeste.layers?.[0]?.name?.length, traits: H.manifeste.strokes?.length }, H.manifeste.layers?.[0]?.name === NOM_HONNETE && (H.manifeste.strokes?.length ?? 0) >= 1)

    /* ══ H · aller-retour au bit ══ */
    const rH = await importer(page, b64H)
    const H2 = decouper(await exporte())
    const memeM = sansHeure(H.manifeste) === sansHeure(H2.manifeste)
    const memeB = Buffer.compare(H.binaire, H2.binaire) === 0
    j.cas('H · l’honnête réimporté puis réexporté : MÊME manifeste (hors horodatage) et MÊME région binaire', 'accepté · manifeste = · binaire =',
      { ok: rH.ok, avertissements: rH.avertissements, memeM, memeB, nom: rH.noms[0] }, rH.ok && rH.avertissements === 0 && memeM && memeB && rH.noms[0] === NOM_HONNETE.length)

    /* ══ les forges ══ */
    const geant = (c, n) => c.repeat(n)
    const mN = JSON.parse(JSON.stringify(H.manifeste))
    mN.layers[0].name = geant('N', 10 * 1048576)
    mN.layers[0].blend = geant('B', 1048576)
    mN.groups = [...(mN.groups ?? []), { id: 77, name: geant('G', 1048576), visible: true, collapsed: false }]
    mN.layers[0].groupId = 77
    mN[geant('K', 1048576)] = 1
    const b64N = recoller(H, mN)
    const mF = JSON.parse(JSON.stringify(H.manifeste))
    mF.format = geant('F', 1048576)
    const b64F = recoller(H, mF)
    const mE = JSON.parse(JSON.stringify(H.manifeste))
    mE.pointsFnv = geant('P', 1048576)
    const b64E = recoller(H, mE)

    const jouerN = async (cp) => {
      const r = await importer(page, b64N)
      const p = await ouvrirCalques(page)
      return { r, p }
    }
    const verdictN = ({ r, p }) => r.ok && r.tronque && Math.max(...r.noms) <= 256 && Math.max(0, ...r.groupes) <= 256 &&
      r.avMax <= MSG_MAX && r.toast <= MSG_MAX && p.ouvert && p.pire <= FRAME_MAX
    consoleLongue.length = 0
    const n = await jouerN(false)
    j.cas(`N · noms et champs GÉANTS : accepté, noms rangés ≤ 256 et troncature dite, messages ≤ ${MSG_MAX}, panneau Calques sans frame > ${FRAME_MAX} ms`,
      `ok · noms ≤ 256 · messages ≤ ${MSG_MAX} · frame ≤ ${FRAME_MAX} ms`,
      { ...n.r, panneau: n.p, console: consoleLongue.slice(0, 3) }, verdictN(n) && consoleLongue.length === 0)

    /* ══ garde A67 : la frontière 256/257, l'émoji coupé, la zone à clef géante ══ */
    const avecNom = (nom) => {
      const m = JSON.parse(JSON.stringify(H.manifeste))
      m.layers[0].name = nom
      return recoller(H, m)
    }
    const r256 = await importer(page, avecNom('x'.repeat(256)))
    const r257 = await importer(page, avecNom('y'.repeat(257)))
    j.cas('B · 256 caractères : gardé tel quel, rien n’est dit ; 257 : ramené à 256, troncature dite', '256 · sans note · 256 · note',
      { n256: r256.noms[0], note256: r256.tronque, n257: r257.noms[0], note257: r257.tronque },
      r256.ok && r256.noms[0] === 256 && !r256.tronque && r257.ok && r257.noms[0] === 256 && r257.tronque)
    const EMOJI = 'a'.repeat(255) + '😀' + 'b'.repeat(10)
    const rE = await importer(page, avecNom(EMOJI))
    const lu = await page.evaluate(() => window.__encre.stack.layers()[0].name)
    const reexporte = decouper(await exporte()).manifeste.layers[0].name
    const demi = (s) => /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(s)
    j.cas('U · un émoji À CHEVAL sur la 256e unité : coupé AVANT lui, aucune demi-paire, aucun U+FFFD après réexport', '255 · pas de demi-paire · pas de U+FFFD',
      { long: lu.length, demiPaire: demi(lu), fffd: reexporte.includes('\uFFFD'), reexporte: reexporte.length },
      rE.ok && lu.length === 255 && !demi(lu) && !reexporte.includes('\uFFFD') && reexporte === lu)
    const mZ = JSON.parse(JSON.stringify(H.manifeste))
    mZ.selections = { origineX: 0, origineY: 0, selections: [{ id: 1, nom: 'Z', poly: [0, 0, 100, 0, 0, 100], origineX: 0, origineY: 0, cree: 0, [geant('K', 1048576)]: 1 }] }
    const zR = await page.evaluate(async (b) => {
      const r = await window.__encre.encreImporter(b)
      const zone = r.avertissements.find((a) => /champ inconnu/.test(a)) ?? null
      return { ok: r.ok, zone, long: zone?.length ?? 0 }
    }, recoller(H, mZ))
    j.cas('Z · une zone à clef inconnue de 1 Mo : la clef est CITÉE (40 caractères et sa longueur), pas recopiée', 'ok · « … (1 048 576 caractères) » · ≤ 120',
      zR, zR.ok && zR.zone !== null && /1[\s\u202f\u00a0]048[\s\u202f\u00a0]576 caractères/.test(zR.zone) && zR.long <= 120)
    /* ══ R · la relecture d'un document empoisonné AVANT A67 (disque) : `restoreAll` ══ */
    const rR = await page.evaluate(() => {
      const E = window.__encre
      const ancien = E.stack.layers().map((l) => ({ ...l }))
      const repare = E.stack.restoreAll([{ id: 0, name: 'R'.repeat(5000000), visible: true, opacity: 1, blend: 'normal' }])
      const long = E.stack.layers()[0].name.length
      E.stack.restoreAll(ancien)
      return { repare, long }
    })
    j.cas('R · `restoreAll` (relecture du disque) ramène un nom de 5 Mo à 256 et demande la réparation du disque', '256 · réparer', rR, rR.long === 256 && rR.repare === true)

    const f = await importer(page, b64F)
    j.cas(`F · format de 1 Mo : REFUSÉ, refus de ≤ ${MSG_MAX} caractères`, `refusé (schema) · ≤ ${MSG_MAX}`, { ok: f.ok, cause: f.cause, refus: f.refusLong, toast: f.toast },
      !f.ok && f.cause === 'schema' && f.refusLong <= MSG_MAX && f.toast <= MSG_MAX)
    const e = await importer(page, b64E)
    j.cas(`E · empreinte des points de 1 Mo : REFUSÉ, refus de ≤ ${MSG_MAX} caractères`, `refusé (corrompu) · ≤ ${MSG_MAX}`, { ok: e.ok, cause: e.cause, refus: e.refusLong, toast: e.toast },
      !e.ok && e.cause === 'corrompu' && e.refusLong <= MSG_MAX && e.toast <= MSG_MAX)

    /* ══ contre-preuve : l'importeur d'avant ══ */
    await page.evaluate(() => { window.__encre.citerSabotage.sansBorne = true })
    try {
      consoleLongue.length = 0
      const nS = await jouerN(true)
      j.cas('CP · sansBorne : noms et champs géants, bornés', 'doit tomber', { noms: nS.r.noms, avMax: nS.r.avMax, panneau: nS.p },
        verdictN(nS) && consoleLongue.length === 0, { contrePreuve: true })
      const fS = await importer(page, b64F)
      j.cas('CP · sansBorne : le refus du format de 1 Mo, borné', 'doit tomber', { refus: fS.refusLong }, !fS.ok && fS.refusLong <= MSG_MAX, { contrePreuve: true })
    } finally {
      await page.evaluate(() => { window.__encre.citerSabotage.sansBorne = false })
    }
  } finally {
    await s.fermer()
  }
})
