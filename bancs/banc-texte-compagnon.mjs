/**
 * BANC « LE COMPAGNON DU TEXTE » (étude UI 4 § 5.1-5.2, arbitrage (A) du lead :
 * feuille Style fermée par défaut ; C.3 de Reda gardée — un appui ARME, le tap
 * décide du lieu).
 *
 * Mesuré au RENDU (rectangles écran) et au CLAVIER, par les vrais gestes :
 *  A. ARMÉ : le compagnon est là, en haut au centre, avec sa consigne ; la
 *     feuille Style ne se montre pas ; AUCUN bloc (C.3).
 *  B. le tap pose la boîte LÀ, le compagnon passe en saisie et se pose
 *     AU-DESSUS d'elle (12 px), centré sur elle.
 *  C. FOCUS : un alignement cliqué, puis la police choisie dans sa liste — le
 *     clavier reste à la composition (les lettres s'écrivent dans la boîte,
 *     aucun contrôle du compagnon ne garde le focus).
 *  D. PAN : la boîte bouge, le compagnon la suit du même vecteur.
 *  E. ZOOM : après un zoom sur la boîte, il est encore au-dessus, centré.
 *  F. BASCULE : la boîte près du haut de l'écran, il passe DESSOUS.
 *  G. « Aa Style » ouvre la feuille (au bord bas) sans que le compagnon la
 *     chevauche ; un second appui la referme.
 *  H. LES QUATRE SORTIES : Échap, un toucher hors de la boîte, « Terminé »
 *     (posent), « Annuler » (ne pose rien) — et « Effacer » vide la boîte sans
 *     la fermer.
 *  I. ×10¹² : armé, tapé, posé dans le nœud de la caméra — le compagnon suit la
 *     boîte, et les traits posés tombent DANS la boîte à l'écran.
 *  J. TÉLÉPHONE (390 × 844) : le compagnon reste dans l'écran et ne couvre pas
 *     la boîte.
 *  C3. la police DÉJÀ en vigueur re-choisie au pointeur (aucun `change`) : la
 *     liste se referme et « a b » s'écrit dans la boîte — l'Espace n'est pas
 *     prise par la rangée.
 *  L. AUCUNE LECTURE DE LAYOUT PAR FRAME : feuille Style ouverte, un pan de 12
 *     frames — zéro appel au `getBoundingClientRect` de la feuille (espion posé
 *     sur l'élément), le compagnon ayant bien suivi.
 * Contre-preuves : le témoin (`ENCRE_URL_TEMOIN`, la base sans compagnon) doit
 * tomber sur A ; le compagnon SABOTÉ (`texteOps.saboterFocusCompagnon(true)` :
 * ses boutons reprennent le focus au pointeur) doit tomber sur C ; le premier
 * jet (`ENCRE_URL_TEMOIN_V1`, qui lisait la feuille à chaque placement) doit
 * tomber sur L.
 *
 * Usage : ENCRE_URL=http://localhost:PORT/ [ENCRE_URL_TEMOIN=…] [ENCRE_URL_TEMOIN_V1=…] node bancs/banc-texte-compagnon.mjs
 */
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { appuyerTexte } from './barre-pilote.mjs'
import { choisirOutil, obstacle } from './pilote.mjs'

const BASE = process.env.ENCRE_URL ?? ''
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))
const ECART = 12

/** Rectangles écran : le compagnon, la feuille, la boîte (depuis son nœud). */
const releve = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    const el = document.getElementById('tx-compagnon')
    const rc = el && !el.hidden ? el.getBoundingClientRect() : null
    const f = document.getElementById('texte')
    const rf = f && f.getClientRects().length > 0 ? f.getBoundingClientRect() : null
    const l = E.texte()
    const c = l.composition
    let boite = null
    if (c !== null) {
      const hD = Math.max(c.hauteur, l.etat.taille)
      const xs = []
      const ys = []
      for (const [X, Y] of [[c.bx, c.by], [c.bx + c.bl, c.by], [c.bx, c.by + hD / c.zoomBase], [c.bx + c.bl, c.by + hD / c.zoomBase]]) {
        if (!E.camera.noeudVersEcran(X, Y, c.nd)) return { erreur: 'nœud de la boîte injoignable' }
        xs.push(E.camera.ecrX)
        ys.push(E.camera.ecrY)
      }
      boite = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
    }
    return {
      comp: rc ? { x0: rc.left, x1: rc.right, y0: rc.top, y1: rc.bottom, w: rc.width, h: rc.height, arme: el.classList.contains('arme') } : null,
      feuille: rf ? { y0: rf.top, y1: rf.bottom, x0: rf.left, x1: rf.right } : null,
      panneauOuvert: f?.classList.contains('ouvert') === true,
      boite,
      texte: c?.texte ?? null,
      nd: c?.nd ?? null,
      alignement: l.etat.alignement,
      police: l.etat.policeCle,
      arme: l.arme,
      actif: l.actif,
      focus: document.activeElement?.id || document.activeElement?.tagName || null,
      traits: E.strokes.filter((s) => !s.deleted).length,
      W: innerWidth,
      H: innerHeight,
      node: E.camera.node,
    }
  })

const r1 = (v) => Math.round(v * 10) / 10
const dessus = (r) => r.comp !== null && r.boite !== null && r.comp.y1 <= r.boite.y0 - ECART + 1 && r.comp.y1 >= r.boite.y0 - ECART - 1
const dessous = (r) => r.comp !== null && r.boite !== null && r.comp.y0 >= r.boite.y1 + ECART - 1 && r.comp.y0 <= r.boite.y1 + ECART + 1
const centre = (r) => {
  if (r.comp === null || r.boite === null) return false
  const voulu = Math.max(8, Math.min((r.boite.x0 + r.boite.x1) / 2 - r.comp.w / 2, r.W - r.comp.w - 8))
  return Math.abs(r.comp.x0 - voulu) <= 1
}
const dansEcran = (r) => r.comp !== null && r.comp.x0 >= 8 - 0.5 && r.comp.x1 <= r.W - 8 + 0.5 && r.comp.y0 >= 52 - 0.5 && r.comp.y1 <= r.H - 8 + 0.5
const couvre = (a, b) => a !== null && b !== null && a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0
const resume = (r) => ({
  comp: r.comp && { x0: r1(r.comp.x0), y0: r1(r.comp.y0), y1: r1(r.comp.y1), w: r1(r.comp.w), arme: r.comp.arme },
  boite: r.boite && { x0: r1(r.boite.x0), x1: r1(r.boite.x1), y0: r1(r.boite.y0), y1: r1(r.boite.y1) },
})

/** Arme le mode et ouvre une boîte au tap (x, y), prête à taper. */
async function boiteAu(page, cdp, x, y) {
  if (!(await page.evaluate(() => window.__encre.texte().arme))) await appuyerTexte(page)
  await dodo(150)
  const g = await obstacle(page, [[x, y, 0.5]])
  if (g !== null) throw new Error(`tap masqué en (${x}, ${y}) : ${g}`)
  await geste(cdp, [[x, y, 0.5]])
  await frame(page, 3)
}

async function scene(base, j, temoin) {
  const s = await ouvrir({ base, query: '?seed=1', w: 1280, h: 800 })
  const { page, cdp } = s
  const out = {}
  try {
    await page.evaluate(() => window.__encre.texteOps.pretes())
    // A. armé
    await appuyerTexte(page)
    await dodo(200)
    out.A = await releve(page)
    out.A.consigne = await page.evaluate(() => document.querySelector('#tx-compagnon .txc-consigne')?.textContent ?? null)
    if (temoin) return out
    // B. le tap
    await boiteAu(page, cdp, 640, 430)
    for (const ch of 'Bon') await page.keyboard.press(ch)
    await frame(page, 3)
    out.B = await releve(page)
    // C. focus : un alignement cliqué, la police choisie dans sa liste, puis des lettres
    await page.click('#tx-c-al-centre')
    await frame(page, 2)
    await page.keyboard.press('j')
    await frame(page, 2)
    out.C1 = await releve(page)
    const avantPolice = out.C1.police
    await page.click('#tx-c-police-menu')
    await dodo(150)
    // Le choix au POINTEUR, par un vrai clic sur la ligne de la liste.
    const choisie = await page.evaluate(() => {
      const opts = [...document.querySelectorAll('.ui-menu-liste [role="option"]')]
      const autre = opts.find((o) => !/DejaVu Sans$/.test(o.textContent.trim()))
      if (!autre) return null
      autre.dataset.banc = 'choix'
      return autre.textContent.trim()
    })
    if (choisie !== null) await page.click('.ui-menu-liste [data-banc="choix"]')
    await frame(page, 2)
    await page.keyboard.press('o')
    await page.keyboard.press(' ')
    await frame(page, 2)
    out.C2 = {
      ...(await releve(page)),
      choisie,
      avantPolice,
      listeOuverte: await page.evaluate(() => document.getElementById('tx-c-police-menu')?.getAttribute('aria-expanded') === 'true'),
    }
    // C3. la MÊME police re-choisie au pointeur : pas de `change`, la liste se ferme.
    await page.click('#tx-c-police-menu')
    await dodo(150)
    const meme = await page.evaluate(() => {
      const o = document.querySelector('.ui-menu-liste [role="option"][aria-selected="true"]')
      if (!o) return null
      o.dataset.banc = 'meme'
      return o.textContent.trim()
    })
    if (meme !== null) await page.click('.ui-menu-liste [data-banc="meme"]')
    await frame(page, 2)
    const policeAvantC3 = (await releve(page)).police
    for (const k of ['a', ' ', 'b']) await page.keyboard.press(k)
    await frame(page, 2)
    out.C3 = {
      ...(await releve(page)),
      meme,
      policeAvantC3,
      listeOuverte: await page.evaluate(() => document.getElementById('tx-c-police-menu')?.getAttribute('aria-expanded') === 'true'),
    }
    // D. pan
    const avantPan = await releve(page)
    await page.evaluate(() => window.__encre.camera.panDirect(-60, 45))
    await frame(page, 4)
    out.D = { avant: avantPan, apres: await releve(page) }
    // E. zoom sur la boîte
    await page.evaluate(() => {
      const b = document.getElementById('tx-compagnon')
      void b
    })
    const bx = (out.D.apres.boite.x0 + out.D.apres.boite.x1) / 2
    const by = (out.D.apres.boite.y0 + out.D.apres.boite.y1) / 2
    await page.evaluate(([x, y]) => window.__encre.camera.zoomAtDirect(x, y, 1.4), [bx, by])
    await frame(page, 4)
    out.E = await releve(page)
    // F. la boîte près du haut : on pane pour la monter sous la barre
    const haut = out.E.boite.y0
    // `panDirect` déplace la CAMÉRA : un dy positif fait MONTER le dessin
    await page.evaluate((dy) => window.__encre.camera.panDirect(0, dy), haut - 70)
    await frame(page, 4)
    out.F = await releve(page)
    // revenir au milieu pour G
    await page.evaluate((dy) => window.__encre.camera.panDirect(0, dy), -260)
    await frame(page, 4)
    // G. Aa Style
    await page.click('#tx-c-style')
    await frame(page, 4)
    await dodo(100)
    out.G1 = await releve(page)
    out.L = await panEspionne(page)
    await page.click('#tx-c-style')
    await frame(page, 3)
    out.G2 = await releve(page)
    // H. les sorties
    const sortie = async (nom, faire) => {
      await page.evaluate(() => window.__encre.texteOps.annuler())
      await boiteAu(page, cdp, 640, 430)
      for (const ch of 'AB') await page.keyboard.press(ch)
      await frame(page, 2)
      const t0 = (await releve(page)).traits
      await faire()
      await frame(page, 3)
      const r = await releve(page)
      return { nom, ajoutes: r.traits - t0, actif: r.actif, texte: r.texte, arme: r.arme }
    }
    out.H = []
    out.H.push(await sortie('Échap', () => page.keyboard.press('Escape')))
    out.H.push(await sortie('toucher hors de la boîte', () => geste(cdp, [[640, 700, 0.5]])))
    out.H.push(await sortie('Terminé', () => page.click('#tx-c-termine')))
    out.H.push(await sortie('Annuler', () => page.click('#tx-c-annuler')))
    out.H.push(await sortie('Effacer', () => page.click('#tx-c-effacer')))
    await page.evaluate(() => window.__encre.texteOps.annuler())
    // I. ×10¹² — plongée par la molette pilotée, la caméra dans un nœud
    if (await page.evaluate(() => window.__encre.texte().arme)) await appuyerTexte(page)
    // Des crans ×10 avec un REPOS entre chacun (la descente d'étage se fait au
    // ticker). LA BUTÉE DU DOCUMENT (constat n°22) borne le zoom à l'encre la plus
    // fine : à chaque butée, un court trait au stylo, loin du point de texte, la
    // rouvre — le geste de l'artiste qui descend en dessinant.
    let stylo = false
    for (let i = 0; i < 60 && (await page.evaluate(() => window.__encre.camera.zoom)) < 2e12; i++) {
      if (await page.evaluate(() => window.__encre.etageCam().butee)) {
        if (!stylo) {
          await choisirOutil(page, 'stylo')
          stylo = true
        }
        await geste(cdp, [[300, 650, 0.5], [330, 660, 0.5], [360, 650, 0.5]], { type: 'pen' })
        await frame(page, 3)
      }
      await page.evaluate(() => window.__encre.camera.zoomAtDirect(640, 430, 10))
      await dodo(250)
      await frame(page, 4)
    }
    await frame(page, 4)
    const zoomI = await page.evaluate(() => ({ node: window.__encre.camera.node, zoom: window.__encre.camera.zoom }))
    await boiteAu(page, cdp, 640, 430)
    for (const ch of 'AB') await page.keyboard.press(ch)
    await frame(page, 3)
    const avantI = await releve(page)
    const t0 = avantI.traits
    const nT = await page.evaluate(() => window.__encre.strokes.length)
    await page.click('#tx-c-termine')
    await frame(page, 4)
    const poses = await page.evaluate((n) => {
      const E = window.__encre
      const neufs = E.strokes.slice(n).filter((s) => !s.deleted)
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
      const nds = new Set()
      for (const s of neufs) {
        nds.add(s.nd ?? 0)
        for (let i = 0; i < s.points.length; i += 3) {
          if (!E.camera.noeudVersEcran(s.originX + s.points[i] / s.drawZoom, s.originY + s.points[i + 1] / s.drawZoom, s.nd ?? 0)) continue
          x0 = Math.min(x0, E.camera.ecrX); x1 = Math.max(x1, E.camera.ecrX)
          y0 = Math.min(y0, E.camera.ecrY); y1 = Math.max(y1, E.camera.ecrY)
        }
      }
      return { n: neufs.length, nds: [...nds], x0, x1, y0, y1 }
    }, nT)
    out.I = { zoom: zoomI, avant: avantI, poses, ajoutes: (await releve(page)).traits - t0 }
    out.erreurs = s.erreurs.slice(0, 3)
  } catch (e) {
    out.exception = String(e?.message ?? e).split('\n')[0]
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
  return out
}

/** L. Feuille Style OUVERTE : un espion sur le `getBoundingClientRect` de la
 * feuille (propriété de l'élément, qui masque celle du prototype), puis un pan
 * de 12 frames. Rend le compte d'appels et le déplacement du compagnon. */
async function panEspionne(page) {
  // Le relevé lit lui-même la feuille : il se fait HORS de la fenêtre espionnée.
  const avant = await releve(page)
  await page.evaluate(() => {
    const f = document.getElementById('texte')
    const orig = Element.prototype.getBoundingClientRect
    window.__lecturesFeuille = 0
    f.getBoundingClientRect = function () {
      window.__lecturesFeuille++
      return orig.call(this)
    }
  })
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => window.__encre.camera.panDirect(-6, 0))
    await frame(page, 1)
  }
  await frame(page, 2)
  const lectures = await page.evaluate(() => {
    const n = window.__lecturesFeuille
    delete document.getElementById('texte').getBoundingClientRect
    return n
  })
  const apres = await releve(page)
  await page.evaluate(() => window.__encre.camera.panDirect(72, 0))
  await frame(page, 3)
  return { lectures, dx: apres.comp && avant.comp ? apres.comp.x0 - avant.comp.x0 : null, feuille: apres.feuille !== null }
}

/** C sous SABOTAGE : les boutons du compagnon reprennent le focus au pointeur. */
async function sceneSabotage(base) {
  const s = await ouvrir({ base, query: '?seed=1', w: 1280, h: 800 })
  const { page, cdp } = s
  try {
    await page.evaluate(() => window.__encre.texteOps.pretes())
    await page.evaluate(() => window.__encre.texteOps.saboterFocusCompagnon(true))
    await boiteAu(page, cdp, 640, 430)
    for (const ch of 'Bon') await page.keyboard.press(ch)
    await frame(page, 2)
    await page.click('#tx-c-al-centre')
    await frame(page, 2)
    await page.keyboard.press('j')
    await frame(page, 2)
    return await releve(page)
  } catch (e) {
    return { exception: String(e?.message ?? e).split('\n')[0] }
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
}

/** L sur le premier jet : la feuille ouverte, le même pan espionné. */
async function sceneLayout(base) {
  const s = await ouvrir({ base, query: '?seed=1', w: 1280, h: 800 })
  const { page, cdp } = s
  try {
    await page.evaluate(() => window.__encre.texteOps.pretes())
    await boiteAu(page, cdp, 640, 330)
    for (const ch of 'Bon') await page.keyboard.press(ch)
    await frame(page, 2)
    await page.click('#tx-c-style')
    await frame(page, 4)
    return await panEspionne(page)
  } catch (e) {
    return { exception: String(e?.message ?? e).split('\n')[0] }
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
}

/** J. Téléphone : Actions est replié dans le menu de la barre étroite — la porte
 * « Ajouter du texte » est jouée par son bouton (`#act-texte`, le même chemin). */
async function telephone(base) {
  const s = await ouvrir({ base, query: '?seed=1', w: 390, h: 844 })
  const { page, cdp } = s
  try {
    await page.evaluate(() => window.__encre.texteOps.pretes())
    await page.evaluate(() => document.getElementById('act-texte')?.click())
    await dodo(200)
    const g = await obstacle(page, [[200, 460, 0.5]])
    if (g !== null) return { exception: `tap masqué : ${g}` }
    await geste(cdp, [[200, 460, 0.5]])
    await frame(page, 3)
    for (const ch of 'Bonjour') await page.keyboard.press(ch)
    await frame(page, 3)
    const r = await releve(page)
    return { ...r, erreurs: s.erreurs.slice(0, 3) }
  } catch (e) {
    return { exception: String(e?.message ?? e).split('\n')[0] }
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
}

await jouer(`banc:texte-compagnon — ${BASE}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  if (BASE === '' || /:(5173|4180)\b/.test(BASE)) throw new Error('ENCRE_URL requis, jamais 5173 ni 4180')
  const o = await scene(BASE, j, false)
  if (o.exception) j.cas('exception', 'aucune', o.exception, false)
  const A = o.A
  j.cas('A · armé : le compagnon est là, en haut au centre, avec sa consigne ; la feuille Style cachée ; AUCUN bloc (C.3)',
    'visible · mode armé · y = 52 · centré · consigne · feuille masquée · armé sans composition',
    { comp: A?.comp && { y0: r1(A.comp.y0), x0: r1(A.comp.x0), w: r1(A.comp.w), arme: A.comp.arme }, consigne: A?.consigne, feuille: A?.feuille, arme: A?.arme, actif: A?.actif },
    A?.comp !== null && A.comp.arme && Math.abs(A.comp.y0 - 52) <= 1 && Math.abs((A.comp.x0 + A.comp.x1) / 2 - A.W / 2) <= 1 &&
      /Touchez le canevas/.test(A.consigne ?? '') && A.feuille === null && A.panneauOuvert && A.arme && !A.actif)
  const B = o.B
  if (B) {
    j.cas('B · le tap pose la boîte ; le compagnon passe en saisie, AU-DESSUS d’elle (12 px), centré sur elle', 'saisie · dessus · centré · « Bon »',
      { ...resume(B), texte: B.texte }, B.comp !== null && !B.comp.arme && dessus(B) && centre(B) && B.texte === 'Bon')
    j.cas('C · un alignement cliqué : appliqué, et la lettre qui suit va DANS la boîte (aucun bouton ne garde le clavier)',
      'alignement centre · « Bonj » · focus hors du compagnon', { al: o.C1.alignement, texte: o.C1.texte, focus: o.C1.focus },
      o.C1.alignement === 'centre' && o.C1.texte === 'Bonj' && !/^tx-c-/.test(o.C1.focus ?? ''))
    // Le focus revient à la RANGÉE de la liste (contrat des menus, T3b) : la preuve
    // que le clavier va à la boîte est donc la frappe elle-même — une lettre ET une
    // Espace, que la rangée aurait prise pour se rouvrir si elle gardait le clavier.
    j.cas('C · la police choisie dans la liste du compagnon : appliquée, et la frappe qui suit (lettre ET Espace) va DANS la boîte',
      'police changée · « Bonjo » + espace · liste refermée', { choisie: o.C2.choisie, avant: o.C2.avantPolice, apres: o.C2.police, texte: o.C2.texte, focus: o.C2.focus, liste: o.C2.listeOuverte },
      o.C2.choisie !== null && o.C2.police !== o.C2.avantPolice && o.C2.texte === 'Bonjo ' && o.C2.listeOuverte === false)
    j.cas('C3 · la police déjà en vigueur re-choisie au pointeur : la liste se referme, et « a b » s’écrit dans la boîte (l’Espace n’est pas prise par la rangée)',
      'même police · texte finit par « a b » · liste refermée · focus hors du compagnon',
      { meme: o.C3.meme, police: [o.C3.policeAvantC3, o.C3.police], texte: o.C3.texte, focus: o.C3.focus, liste: o.C3.listeOuverte },
      o.C3.meme !== null && o.C3.police === o.C3.policeAvantC3 && /a b$/.test(o.C3.texte ?? '') && !o.C3.listeOuverte && !/^tx-c-/.test(o.C3.focus ?? ''))
    const dA = o.D.avant
    const dB = o.D.apres
    const vb = [dB.boite.x0 - dA.boite.x0, dB.boite.y0 - dA.boite.y0]
    const vc = [dB.comp.x0 - dA.comp.x0, dB.comp.y0 - dA.comp.y0]
    j.cas('D · au pan, le compagnon suit la boîte du même vecteur (±1 px) et reste au-dessus', 'Δ compagnon = Δ boîte · dessus',
      { boite: vb.map(r1), compagnon: vc.map(r1) }, Math.abs(vb[0] - vc[0]) <= 1 && Math.abs(vb[1] - vc[1]) <= 1 && Math.abs(vb[0]) > 20 && dessus(dB))
    j.cas('E · après un zoom ×1,4 sur la boîte, le compagnon est encore au-dessus, centré', 'dessus · centré', resume(o.E), dessus(o.E) && centre(o.E))
    j.cas('F · la boîte montée sous la barre du haut : le compagnon passe DESSOUS (12 px)', 'dessous · centré', resume(o.F),
      o.F.boite.y0 < 52 + ECART + o.F.comp.h && dessous(o.F) && centre(o.F))
    j.cas('G · « Aa Style » ouvre la feuille au bord bas ; le compagnon ne la chevauche pas', 'feuille visible, bas = H · compagnon au-dessus d’elle',
      { feuille: o.G1.feuille, comp: resume(o.G1).comp, H: o.G1.H }, o.G1.feuille !== null && Math.abs(o.G1.feuille.y1 - o.G1.H) <= 1 && o.G1.comp.y1 <= o.G1.feuille.y0 + 0.5)
    j.cas('G · un second appui la referme', 'feuille masquée', o.G2.feuille, o.G2.feuille === null)
    j.cas('L · feuille Style ouverte, pan de 12 frames : AUCUNE lecture de layout de la feuille (le compagnon a suivi)',
      '0 appel · compagnon déplacé de +72 px ± 1', o.L, o.L.feuille && o.L.lectures === 0 && o.L.dx !== null && Math.abs(o.L.dx - 72) <= 1)
    const h = Object.fromEntries(o.H.map((x) => [x.nom, x]))
    j.cas('H · Échap POSE le bloc et sort de la saisie', 'traits ajoutés · plus de composition', h['Échap'], h['Échap'].ajoutes > 0 && !h['Échap'].actif)
    j.cas('H · un toucher hors de la boîte POSE le bloc', 'traits ajoutés · plus de composition', h['toucher hors de la boîte'], h['toucher hors de la boîte'].ajoutes > 0 && !h['toucher hors de la boîte'].actif)
    j.cas('H · « Terminé » POSE le bloc', 'traits ajoutés · plus de composition', h['Terminé'], h['Terminé'].ajoutes > 0 && !h['Terminé'].actif)
    j.cas('H · « Annuler » ne pose RIEN et sort', '0 trait · plus de composition', h['Annuler'], h['Annuler'].ajoutes === 0 && !h['Annuler'].actif)
    j.cas('H · « Effacer » vide la boîte sans la fermer', '0 trait · composition vivante, vide', h['Effacer'], h['Effacer'].ajoutes === 0 && h['Effacer'].actif && h['Effacer'].texte === '')
    const I = o.I
    if (I) {
      j.cas('I · prémisse — la caméra est plongée à ≥ ×10¹² (dans un nœud)', 'zoom ≥ 1e12 · nœud > 0', I.zoom, I.zoom.zoom >= 1e12 && I.zoom.node > 0)
      j.cas('I · ×10¹² : la boîte naît dans le nœud de la caméra, le compagnon AU-DESSUS d’elle', `nd = ${I.zoom.node} · dessus · centré`, { nd: I.avant.nd, ...resume(I.avant) },
        I.avant.nd === I.zoom.node && dessus(I.avant) && centre(I.avant))
      const b = I.avant.boite
      j.cas('I · ×10¹² : « Terminé » pose les traits dans le nœud de la boîte, DANS la boîte à l’écran (±2 px)', `nd ${I.zoom.node} · bbox dans la boîte`,
        { poses: { ...I.poses, x0: r1(I.poses.x0), x1: r1(I.poses.x1), y0: r1(I.poses.y0), y1: r1(I.poses.y1) }, boite: resume(I.avant).boite },
        I.poses.n > 0 && I.poses.nds.length === 1 && I.poses.nds[0] === I.zoom.node && I.poses.x0 >= b.x0 - 2 && I.poses.x1 <= b.x1 + 2 && I.poses.y0 >= b.y0 - 2 && I.poses.y1 <= b.y1 + 2)
    }
  }
  j.cas('aucune erreur de page', '0', JSON.stringify(o.erreurs ?? []), (o.erreurs ?? []).length === 0)
  const t = await telephone(BASE)
  if (t.exception) j.cas('J · téléphone — exception', 'aucune', t.exception, false)
  else {
    j.cas('J · téléphone (390 × 844) : le compagnon reste DANS l’écran (8 px de marge, sous la barre)', 'dans l’écran', { ...resume(t), W: t.W, H: t.H }, dansEcran(t))
    j.cas('J · téléphone : il ne couvre PAS la boîte', 'aucun recouvrement', resume(t), t.comp !== null && t.boite !== null && !couvre(t.comp, t.boite))
  }
  {
    const sab = await sceneSabotage(BASE)
    j.cas('contre-preuve · C sous sabotage (les boutons du compagnon reprennent le focus au pointeur) : l’alignement garde le clavier', 'doit tomber',
      sab.exception ? { exception: sab.exception } : { al: sab.alignement, texte: sab.texte, focus: sab.focus },
      !sab.exception && sab.alignement === 'centre' && sab.texte === 'Bonj' && !/^tx-c-/.test(sab.focus ?? ''), { contrePreuve: true })
  }
  if (process.env.ENCRE_URL_TEMOIN_V1 === undefined) {
    j.nonJoue('contre-preuve · L sur le premier jet (lecture de la feuille à chaque placement)', 'ENCRE_URL_TEMOIN_V1 absent')
  } else {
    const l = await sceneLayout(process.env.ENCRE_URL_TEMOIN_V1)
    j.cas('contre-preuve · L sur le premier jet : la feuille est lue pendant le pan', 'doit tomber', l,
      !l.exception && l.feuille && l.lectures === 0, { contrePreuve: true })
  }
  if (TEMOIN === null) {
    j.nonJoue('contre-preuve · le témoin (sans compagnon) passe A', 'ENCRE_URL_TEMOIN absent')
  } else {
    const w = await scene(TEMOIN, j, true)
    const okA = !w.exception && w.A?.comp !== null && w.A?.comp?.arme === true && w.A?.feuille === null
    j.cas('contre-preuve · le témoin (la colonne d’avant, sans compagnon) passe A', 'doit tomber', { comp: w.A?.comp ?? null, feuille: w.A?.feuille ?? null, exception: w.exception ?? null }, okA, { contrePreuve: true })
  }
})
