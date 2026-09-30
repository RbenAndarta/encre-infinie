/**
 * BANC « UN REFUS S'ANNONCE » — la lame et le lasso face au corps d'une touche
 * courte (A28, leçons n°64 et n°117).
 *
 * Le trait fini d'une touche courte porte l'échantillon de plateau : une paire
 * doublée de rayon plein, que la lame et le lasso ne savent pas découper juste
 * (`disqueDebordantEntame`, `paires`). Ils la REFUSENT — la lame laisse le trait
 * entier, le lasso le prend entier ou le laisse. Un refus muet est indiscernable
 * d'un bug (n°64), et « pris entier » n'est vrai que là où le trait a été pris
 * (n°117) : ce banc lit le TEXTE du toast (`#toast`), le bilan de la lame
 * (`__encre.lame()`) et le DOCUMENT (traits vivants, sélection, découpes en
 * attente), jamais un pixel.
 *
 * Scène (Pinceau (b) 30, à fuseaux) : une touche de 12 px en 3 points, en haut ;
 * un trait ordinaire de 750 px, en bas. Chaque cas recharge la scène.
 *
 * Témoin : sur HEAD (avant la tranche), les toasts disent « la lame doit
 * traverser un trait » et le lasso se tait — les cas L1, L2, S1, S2 y rougissent.
 * Les cas NEUTRES (L3, S3) doivent y être verts à l'identique.
 *
 *     npm run banc:filet-toast            (ENCRE_URL=… pour un autre serveur)
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, contour, etat, obstacle, recharger, reglerTaille } from './pilote.mjs'

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance — ne jamais « simplifier ». */
const SEMIS = '?seed=1'
const TAILLE = 30
const PRESSION = 0.8
/** La touche courte : 12 px en 3 points (le geste du constat A28). */
const TOUCHE = [[400, 300, PRESSION], [406, 300, PRESSION], [412, 300, PRESSION]]
const CX = 406
const CY = 300
/** Le trait ordinaire, dense, loin de la touche. */
const LONG = segment(250, 520, 1000, 520, 130, 0.7)

const lireToast = (page) => page.evaluate(() => document.getElementById('toast').textContent ?? '')
const viderToast = (page) => page.evaluate(() => { document.getElementById('toast').textContent = '' })
const lame = (page) => page.evaluate(() => window.__encre.lame())
const vivants = (page) => page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))

/** La scène, rechargée : la touche puis le trait ordinaire, au Pinceau (b) 30. */
async function scene(page, cdp) {
  await recharger(page, { query: SEMIS })
  await choisirOutil(page, 'pinceau')
  const taille = await reglerTaille(page, TAILLE)
  // `?seed=1` pose déjà un trait : on compte ce que la scène AJOUTE.
  const avant = (await vivants(page)).length
  for (const pts of [TOUCHE, LONG]) {
    const gene = await obstacle(page, pts)
    if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
    await geste(cdp, pts, { type: 'pen', pression: PRESSION })
    await frame(page, 3)
  }
  const ids = await vivants(page)
  const touche = ids[ids.length - 2]
  // Demi-hauteur de la géométrie de la touche = le rayon de son corps, lu sur le
  // vrai constructeur d'options (`tessGeo`).
  const r = await page.evaluate((id) => {
    const g = window.__encre.tessGeo(id)
    let y0 = Infinity, y1 = -Infinity
    for (let i = 1; i < g.pos.length; i += 2) { y0 = Math.min(y0, g.pos[i]); y1 = Math.max(y1, g.pos[i]) }
    return (y1 - y0) / 2
  }, touche)
  return { taille, ids, ajoutes: ids.length - avant, touche, r }
}

async function trancher(page, cdp, a, b) {
  await choisirOutil(page, 'cutter')
  const pts = segment(a[0], a[1], b[0], b[1], 24, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lame masquée : ${gene}`)
  await viderToast(page)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 8)
}

async function lasser(page, cdp, x0, y0, x1, y1) {
  await choisirOutil(page, 'selection')
  const pts = contour([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], 14)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`lasso masqué : ${gene}`)
  await viderToast(page)
  await geste(cdp, pts, { type: 'pen' })
  await frame(page, 8)
}

await jouer('UN REFUS S’ANNONCE — lame et lasso face au corps d’une touche courte (A28)', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  try {
    /* ── prémisse : la scène ── */
    const sc0 = await scene(page, cdp)
    j.cas('prémisse : Pinceau (b) 30, deux traits posés, la touche a un CORPS visible', `taille ${TAILLE} · 2 traits ajoutés · rayon ≥ 12 px`,
      `taille ${sc0.taille} · ${sc0.ajoutes} traits ajoutés · rayon ${sc0.r.toFixed(1)} px`,
      sc0.taille === TAILLE && sc0.ajoutes === 2 && sc0.r >= 12)

    /* ── L1 : la lame ne traverse QUE la touche ── */
    {
      const { ids } = await scene(page, cdp)
      await trancher(page, cdp, [CX, CY - 90], [CX, CY + 90])
      const b = await lame(page)
      const t = await lireToast(page)
      const apres = await vivants(page)
      j.cas('L1 · lame à travers la touche seule : rien de tranché, document intact', `${ids.join(',')}`, apres.join(','),
        apres.join(',') === ids.join(','))
      j.cas('L1 · le bilan compte la touche laissée entière', 'plateaux 1 · traits 0', `plateaux ${b.plateaux} · traits ${b.traits}`,
        b.plateaux === 1 && b.traits === 0)
      j.cas('L1 · le toast NOMME la cause', 'Rien de tranché — 1 trait trop court pour être tranché ici : gommez-le ou coupez plus loin du bout', t,
        t === 'Rien de tranché — 1 trait trop court pour être tranché ici : gommez-le ou coupez plus loin du bout')
      j.cas('contre-preuve L1 : le toast dirait encore « la lame doit traverser un trait »', 'contient « doit traverser »', t,
        t.includes('doit traverser'), { contrePreuve: true })
    }

    /* ── L2 : la lame traverse la touche ET le trait ordinaire ── */
    {
      const { touche } = await scene(page, cdp)
      await trancher(page, cdp, [CX, CY - 90], [CX, 620])
      const b = await lame(page)
      const t = await lireToast(page)
      const apres = await vivants(page)
      j.cas('L2 · lame à travers la touche et le trait : le trait est tranché, la touche reste', 'touche vivante · traits 1 · plateaux 1',
        `touche ${apres.includes(touche) ? 'vivante' : 'DISPARUE'} · traits ${b.traits} · plateaux ${b.plateaux}`,
        apres.includes(touche) && b.traits === 1 && b.plateaux === 1)
      j.cas('L2 · le toast dit la coupe ET la touche laissée entière', '1 trait tranché — 2 morceaux · 1 trait laissé entier (trop court pour être tranché ici)', t,
        t === '1 trait tranché — 2 morceaux · 1 trait laissé entier (trop court pour être tranché ici)')
    }

    /* ── L3 (NEUTRE) : la lame ne traverse que le trait ordinaire ── */
    let tL3 = ''
    {
      await scene(page, cdp)
      await trancher(page, cdp, [700, 440], [700, 620])
      const b = await lame(page)
      tL3 = await lireToast(page)
      j.cas('L3 · neutre : lame sur le trait ordinaire seul — toast et bilan inchangés', '1 trait tranché — 2 morceaux · traits 1',
        `${tL3} · traits ${b.traits} · plateaux ${b.plateaux ?? '—'}`, tL3 === '1 trait tranché — 2 morceaux' && b.traits === 1)
    }
    j.cas('contre-preuve L3 : le toast neutre nommerait un trait trop court', 'contient « trop court »', tL3,
      tL3.includes('trop court'), { contrePreuve: true })

    /* ── S1 : le bord du lasso entame le corps, la médiane est DEDANS ── */
    {
      const { ids, r } = await scene(page, cdp)
      await lasser(page, cdp, CX - 0.3 * r, CY - 90, 640, CY + 90)
      const e = await etat(page)
      const t = await lireToast(page)
      j.cas('S1 · lasso qui entame la touche (médiane dedans) : prise ENTIÈRE, rien en attente', 'sélection 1 · en attente 0',
        `sélection ${e.selection} · en attente ${e.enAttente} · traits ${e.traits}`, e.selection === 1 && e.enAttente === 0 && e.traits === ids.length)
      j.cas('S1 · le toast le DIT', '1 trait pris entier — trop court pour être découpé au bord du lasso', t,
        t === '1 trait pris entier — trop court pour être découpé au bord du lasso')
    }

    /* ── S2 : le bord entame le corps, TOUS les points bruts sont dehors ── */
    {
      const { r } = await scene(page, cdp)
      const bord = Math.max(TOUCHE[2][0] + 1, CX + 0.5 * r)
      j.cas('prémisse S2 : le bord passe DANS le corps et laisse les trois points bruts dehors', `${TOUCHE[2][0]} < bord < ${CX} + r − 2`,
        `bord ${bord.toFixed(1)} · r ${r.toFixed(1)}`, bord > TOUCHE[2][0] && bord < CX + r - 2)
      await lasser(page, cdp, bord, CY - 90, 640, CY + 90)
      const e = await etat(page)
      const t = await lireToast(page)
      j.cas('S2 · lasso qui entame la touche (points dehors) : RIEN de pris, rien en attente', 'sélection 0 · en attente 0',
        `sélection ${e.selection} · en attente ${e.enAttente}`, e.selection === 0 && e.enAttente === 0)
      j.cas('S2 · le toast le DIT', '1 trait laissé hors de la sélection — trop court pour être découpé au bord du lasso', t,
        t === '1 trait laissé hors de la sélection — trop court pour être découpé au bord du lasso')
    }

    /* ── S3 (NEUTRE) : lasso à cheval sur le trait ordinaire seul ── */
    {
      await scene(page, cdp)
      await lasser(page, cdp, 500, 440, 700, 620)
      const e = await etat(page)
      const t = await lireToast(page)
      j.cas('S3 · neutre : lasso à cheval sur le trait ordinaire — découpe en attente, aucun mot de trait court', 'en attente 1 · toast sans « trop court »',
        `en attente ${e.enAttente} · toast « ${t} »`, e.enAttente === 1 && !t.includes('trop court'))
    }

    /* ── NON COUVERT (dit, pas asserté) : le tap d'UN point brut ── */
    {
      await recharger(page, { query: SEMIS })
      await choisirOutil(page, 'pinceau')
      await reglerTaille(page, TAILLE)
      await geste(cdp, [[CX, CY, PRESSION]], { type: 'pen', pression: PRESSION })
      await frame(page, 3)
      await trancher(page, cdp, [CX, CY - 90], [CX, CY + 90])
      j.note(`hors filet : lame à travers un tap d’UN point brut (écarté avant le filet, \`n < 2\`) → « ${await lireToast(page)} »`)
    }

    j.cas('aucune erreur de page', '0', erreurs.length ? erreurs.join(' / ').slice(0, 200) : '0', erreurs.length === 0)
  } finally {
    await fermer()
  }
})
