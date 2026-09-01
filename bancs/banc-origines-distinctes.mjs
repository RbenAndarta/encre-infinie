/**
 * BANC « N ORIGINES RESTENT DISTINCTES » — non-régression du bug majeur de
 * l'encre fine (docs/bug-effondrement-encre-fine.md § 5, point 3).
 *
 * Le fait : le rebasage d'origine flottante (`camera.rebaseIfNeeded`,
 * appliqué par `main.ts` dans le ticker) translate TOUTES les origines de
 * racine de `dx`. À |ox| ≈ 10⁹, l'ulp d'un f64 vaut 2,4×10⁻⁷ : une encre
 * tracée à ×10⁸ (1 px = 10⁻⁸ monde) y perd toute position relative — les N
 * origines s'arrondissent sur une seule valeur, et le rite les PERSISTE.
 *
 * Ce que ce banc joue, comme Reda l'a vécu :
 *   1. N traits FINS (drawZoom 10⁸, 1 px d'écart) près de l'origine ;
 *   2. la caméra s'en va : dézoom, puis pose loin (|centre| = 10⁹) à un zoom
 *      tel que |centre| × zoom dépasse le seuil de rebasage (10¹²) ;
 *   3. retour ;
 *   4. ASSERTION : les N origines sont encore N, et bit-identiques à l'aller.
 *
 * Sur l'arbre NU (avant le correctif) ce banc est ROUGE : c'est sa raison
 * d'être. Sur l'arbre patché il est VERT, et la porte `?rebase=brut` (le
 * rebasage aveugle d'avant) sert de CONTRE-PREUVE permanente : sous elle les
 * origines DOIVENT s'effondrer, sans quoi l'instrument ne prouve rien (n°95).
 *
 * La garde doit aussi LE DIRE (règle UX : jamais d'état sans indicateur ni
 * sortie) : `etageCam().rebaseRefuse` levé et un toast visible qui nomme la
 * précision. Les deux sont assertés.
 *
 *   ENCRE_URL=http://localhost:5174 npm run banc:origines
 */
import { ouvrir, geste, segment, frame, jouer } from './harnais.mjs'
import { choisirOutil, obstacle } from './pilote.mjs'

const W = 1280, H = 800, CX = W / 2, CY = H / 2
const N = 8
const ZOOM_ENCRE = 1e8 // < 2^32 : la racine, là où le rite mord
const LOIN = 1e9 // |centre| monde, comme le « Repère 10 » de Reda (−9,86×10⁸)
const ZOOM_LOIN = 1e4 // 10⁹ × 10⁴ = 10¹³ > seuil 10¹² → rebasage demandé

const etatCam = (page) => page.evaluate(() => window.__encre.etageCam())
const origines = (page) =>
  page.evaluate((z) => window.__encre.strokes
    .filter((s) => !s.deleted && s.drawZoom >= z)
    .map((s) => [s.originX, s.originY, s.nd ?? 0]), ZOOM_ENCRE / 2)
const distinctes = (o) => new Set(o.map(([x, y]) => x + '|' + y)).size
const toastVu = (page) => page.evaluate(() => {
  const el = document.getElementById('toast')
  return { visible: el !== null && el.classList.contains('visible'), texte: el === null ? '' : (el.textContent ?? '') }
})

/** Zoom par crans DIRECTS (cible et pose rendue), sans lissage. */
async function zoomer(page, f, crans) {
  for (let i = 0; i < crans; i++) await page.evaluate(([x, y, k]) => window.__encre.camera.zoomAtDirect(x, y, k), [CX, CY, f])
  await frame(page, 3)
}

/** Pose la caméra à (x, y) de racine, cible ET rendu, et laisse le ticker
 * décider du rebasage (c'est LUI qu'on juge, pas un appel direct). */
async function poser(page, x, y) {
  await page.evaluate(([x, y]) => {
    const c = window.__encre.camera
    c.tx = x; c.ty = y; c.x = x; c.y = y; c.dirty = true
  }, [x, y])
  await frame(page, 6)
}

async function scenario(j, query, { attendEffondrement }) {
  const s = await ouvrir({ query, w: W, h: H })
  const { page, cdp } = s
  const tag = attendEffondrement ? ' [porte ?rebase=brut]' : ''
  try {
    await choisirOutil(page, 'stylo')
    await zoomer(page, 10, 8) // ×10⁸
    const cam0 = await etatCam(page)
    j.cas('prémisse · la caméra est à ×10⁸ en RACINE' + tag, 'étage 0, zoom 1e8',
      `étage ${cam0.etage} · zoom ${cam0.zoomTotal.toExponential(2)}`,
      cam0.etage === 0 && Math.abs(Math.log10(cam0.zoomTotal) - 8) < 1e-6)

    for (let i = 0; i < N; i++) {
      const pts = segment(CX - 60 + i, CY - 40, CX - 60 + i, CY + 40, 12, 0.7)
      const gene = await obstacle(page, pts)
      if (gene !== null) throw new Error(`trait ${i} : ${gene}`)
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 2)
    }
    const o0 = await origines(page)
    j.cas('prémisse · N traits fins, N origines distinctes, tous en racine' + tag, `${N} / ${N}, nd 0`,
      `${distinctes(o0)} / ${o0.length} · nd ${[...new Set(o0.map((o) => o[2]))].join(',')}`,
      o0.length === N && distinctes(o0) === N && o0.every((o) => o[2] === 0))

    // La caméra s'en va : dézoom jusqu'à ×10⁴, puis pose loin.
    await zoomer(page, 0.1, 4) // 1e8 → 1e4
    await poser(page, LOIN, 0)
    const camLoin = await etatCam(page)
    j.cas('le rite est SOLLICITÉ : |centre| × zoom dépasse le seuil' + tag,
      `produit > ${camLoin.seuilRebase.toExponential(0)} (ou rebasage déjà passé : centre ramené à 0)`,
      `produit ${camLoin.produitRebase.toExponential(2)} · seuil ${camLoin.seuilRebase.toExponential(0)} · refus ${camLoin.rebaseRefuse ?? 'n/a'}`,
      camLoin.produitRebase > camLoin.seuilRebase || camLoin.produitRebase === 0 || camLoin.rebaseRefuse === true)
    await frame(page, 10)

    const oLoin = await origines(page)
    const nLoin = distinctes(oLoin)
    if (attendEffondrement) {
      j.cas('CONTRE-PREUVE · sous ?rebase=brut, les origines s’effondrent (l’instrument sait dire non)',
        `${N} origines distinctes`, `${nLoin} / ${oLoin.length}`, nLoin === N, { contrePreuve: true })
    } else {
      j.cas('loin de l’encre, les N origines sont ENCORE distinctes', `${N} / ${N}`, `${nLoin} / ${oLoin.length}`, nLoin === N)
      j.cas('la garde REFUSE le rebasage et le dit (sonde)', 'etageCam().rebaseRefuse === true',
        `rebaseRefuse ${camLoin.rebaseRefuse}`, camLoin.rebaseRefuse === true)
      const t = await toastVu(page)
      j.cas('la garde le dit à Reda (toast visible nommant la précision / l’encre fine)',
        'toast visible, texte ∋ « précision » ou « encre fine »', `visible ${t.visible} · « ${t.texte.slice(0, 90)} »`,
        t.visible && /pr[ée]cision|encre fine/i.test(t.texte))
    }

    // Retour vers l'encre.
    await poser(page, 0, 0)
    await zoomer(page, 10, 4)
    const o1 = await origines(page)
    const identiques = o1.length === o0.length && o1.every((o, i) => o[0] === o0[i][0] && o[1] === o0[i][1])
    if (!attendEffondrement) {
      j.cas('au retour, les origines sont BIT-IDENTIQUES à l’aller (rien n’a été écrit)', 'identiques',
        identiques ? 'identiques' : `diff : ${o0[0]} → ${o1[0]}`, identiques)
    }
    j.cas('aucune erreur de page' + tag, 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

/**
 * LA RAFALE DE MOLETTE (troisième passe de garde, point 1) : une caméra qui ne
 * se pose jamais ne doit PAS laisser filer le produit rendu. Document ordinaire
 * (le rite est acceptable), caméra posée loin de l'origine sous le seuil, puis
 * 60 crans de ×1,25 à raison d'un par frame — la cible monte à 10¹⁶, la pose
 * rendue la suit avec 90 ms de retard et ne se pose jamais. La soupape en vol
 * doit rebaser dès 10¹⁴ : on assert le MAXIMUM du produit rendu sur la rafale.
 */
async function rafale(j) {
  const s = await ouvrir({ query: '?seed=1', w: W, h: H })
  const { page } = s
  try {
    await page.evaluate(([x]) => {
      const c = window.__encre.camera
      c.tx = x; c.ty = 0; c.x = x; c.y = 0; c.tzoom = 100; c.zoom = 100; c.dirty = true
    }, [LOIN])
    await frame(page, 4)
    const avant = await etatCam(page)
    j.cas('rafale · prémisse : caméra posée loin, SOUS le seuil (aucun rite)', 'produit 1e11 < 1e12',
      `produit ${avant.produitRebase.toExponential(2)}`, avant.produitRebase < avant.seuilRebase)
    const mesure = await page.evaluate(([cx, cy]) => new Promise((r) => {
      const c = window.__encre.camera
      let maxRendu = 0, rites = 0, i = 0, dernierX = c.x
      const pas = () => {
        if (i < 60) c.zoomAt(cx + 300, cy, 1.25)
        const rendu = Math.max(Math.abs(c.x), Math.abs(c.y)) * c.zoom
        if (rendu > maxRendu) maxRendu = rendu
        if (Math.abs(c.x - dernierX) > 1e6) rites++
        dernierX = c.x
        if (++i < 80) requestAnimationFrame(pas)
        else r({ maxRendu, rites, tzoom: c.tzoom })
      }
      requestAnimationFrame(pas)
    }), [CX, CY])
    j.cas('rafale · le produit RENDU reste borné pendant le vol (soupape à 100 × seuil)', '≤ 1,3 × 1e14',
      `max ${mesure.maxRendu.toExponential(2)} · rites ${mesure.rites} · tzoom ${mesure.tzoom.toExponential(1)}`,
      mesure.maxRendu <= 1.3e14 && mesure.rites >= 1)
    j.cas('rafale · aucune erreur de page', 0, s.erreurs.length, s.erreurs.length === 0)
  } finally {
    await s.fermer()
  }
}

await jouer('BANC ORIGINES DISTINCTES — l’encre fine survit au départ de la caméra', async (j) => {
  await scenario(j, '?seed=1', { attendEffondrement: false })
  await scenario(j, '?seed=1&rebase=brut', { attendEffondrement: true })
  await rafale(j)
})
