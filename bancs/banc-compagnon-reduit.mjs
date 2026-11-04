/**
 * BANC « COLOR COMPANION RÉDUIT » (Calques T11c) —
 * `docs/ui-procreate/2-calques-couleurs.md` § B9.
 *
 * Par la vraie souris et le vrai clavier de Chrome headless, lu AU RENDU
 * (boîtes, styles calculés) et au MODÈLE (la couleur active, lue sur la
 * pastille de la barre) :
 *  (A) dock, témoin : disque 304, Historique et pied visibles, libellés d'onglet ;
 *  (B) détaché (Entrée sur la poignée) : fenêtre 232, barre 28, titre 13/600,
 *      ✕ 20 × 20 ; la ligne de titre ne garde que la paire P/S ;
 *  (C) disque Ø 196 centré ; le PICKING suit l'affichage : un clic au milieu
 *      de l'anneau RÉDUIT, en haut, donne du rouge (0°) ; un clic au centre,
 *      s ≈ 0,5 et v ≈ 0,5 ;
 *  (D) onglets en icônes 40 × 40 sur une rangée, nom à l'ARIA ;
 *  (E) Historique et pied MASQUÉS sur les vues de couleur ; onglet Palettes :
 *      l'Historique EN TÊTE (au-dessus des cartes), pied toujours masqué ;
 *  (F) Classique : champ à 206 de large, coin haut droit = teinte pure ;
 *      pistes ≤ 206 ; Harmonie : roue Ø 196 centrée ; RIEN ne déborde de la
 *      fenêtre sur les cinq onglets ;
 *  (G) rechargé détaché : toujours réduit ; ✕ : le dock retrouve ses tailles.
 *
 * CONTRE-PREUVES (leçon n°95), chacune DOIT tomber : « disque Ø 196 » lu au
 * DOCK ; « Historique masqué » lu au dock ; « onglets en icônes » lus au dock.
 *
 * ROUGE SUR LA BASE (4cb40f3) : la fenêtre fait 362, le disque 304, les
 * libellés et l'Historique restent, le clic à l'anneau réduit tombe dans le
 * disque intérieur.
 *
 *   ( export ENCRE_URL=http://127.0.0.1:4292/; node bancs/banc-compagnon-reduit.mjs )
 *
 * Profil neuf par ouverture ; ports 5173, 4180 et 7331 refusés.
 */

import { frame, jouer, ouvrir, refuserPortProtege } from './harnais.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
refuserPortProtege(BASE, 'banc-compagnon-reduit')
if (new URL(BASE).port === '7331') throw new Error('banc-compagnon-reduit : port protégé')
const W = 1320
const H = 860
const K = 196 / 296
const proche = (a, b, tol = 0.6) => typeof a === 'number' && Math.abs(a - b) <= tol

async function section(j, nom, fn) {
  try {
    await fn()
  } catch (e) {
    j.cas(`${nom} — exception`, 'aucune', String(e?.message ?? e).split('\n').slice(0, 2).join(' ¦ ').slice(0, 300), false)
  }
}

const estOuvert = (page) => page.evaluate(() => document.getElementById('palette').classList.contains('ouvert'))
async function panneau(page, veut) {
  for (let i = 0; i < 3 && (await estOuvert(page)) !== veut; i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(160)
  }
  if ((await estOuvert(page)) !== veut) throw new Error(`le panneau Couleurs refuse de ${veut ? 's’ouvrir' : 'se fermer'}`)
  await frame(page, 2)
}
const detachee = (page) => page.evaluate(() => document.getElementById('couleur-fenetre').contains(document.getElementById('selecteur-couleur'))
  && getComputedStyle(document.getElementById('couleur-fenetre')).display !== 'none')
async function onglet(page, i) {
  await page.locator('#selecteur-couleur .cc-onglets button').nth(i).click()
  await frame(page, 2)
}
const couleurActive = (page) => page.evaluate(() => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
})
function hsv([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min
  let h = 0
  if (d > 0) {
    if (max === r) h = 60 * (((g - b) / d) % 6)
    else if (max === g) h = 60 * ((b - r) / d + 2)
    else h = 60 * ((r - g) / d + 4)
  }
  if (h < 0) h += 360
  return { h: Math.round(h), s: Math.round((max === 0 ? 0 : d / max) * 100) / 100, v: Math.round(max * 100) / 100 }
}

/** Ce que montre le panneau, où qu'il soit, lu AU RENDU. */
const lire = (page) => page.evaluate(() => {
  const vis = (e) => e !== null && e.getClientRects().length > 0
  const boite = (e) => {
    if (!vis(e)) return null
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom, cx: r.x + r.width / 2 }
  }
  const pop = document.getElementById('selecteur-couleur')
  const fen = document.getElementById('couleur-fenetre')
  const barre = fen.querySelector('.cf-barre')
  const titreBarre = barre?.querySelector('span')
  const x = barre?.querySelector('button')
  const ent = pop.querySelector(':scope > .cc-entete')
  const onglets = [...pop.querySelectorAll('.cc-onglets button')]
  const toile = [...pop.querySelectorAll('.cc-vue canvas')].filter(vis)
  const racine = pop.parentElement === fen ? fen : document.getElementById('palette')
  const rr = racine.getBoundingClientRect()
  const deb = [...pop.querySelectorAll('*')].filter(vis).filter((e) => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && (r.right > rr.right + 0.5 || r.left < rr.left - 0.5)
  }).map((e) => e.tagName + '.' + e.className).slice(0, 4)
  return {
    fen: boite(fen),
    barre: boite(barre),
    titre: titreBarre ? { t: titreBarre.textContent, fs: parseFloat(getComputedStyle(titreBarre).fontSize), fw: getComputedStyle(titreBarre).fontWeight } : null,
    x: boite(x),
    titreEntete: vis(ent?.querySelector('.ui-titre') ?? null),
    paire: vis(ent?.querySelector('.cc-paire') ?? null),
    plus: vis(ent?.querySelector('.cc-pal-creer') ?? null),
    entete: boite(ent),
    onglets: onglets.map((b) => ({ ...boite(b), label: b.getAttribute('aria-label'), lib: vis(b.querySelector('span')) })),
    histoire: boite(pop.querySelector(':scope > .cc-history')),
    histoireTitre: boite(pop.querySelector(':scope > .cc-history-titre')),
    pied: boite(pop.querySelector(':scope > .cc-pied')),
    corps: boite(pop.querySelector(':scope > .cc-corps')),
    toile: toile.map((c) => ({ cl: c.className, ...boite(c), bw: c.width })),
    racine: { x: rr.x, r: rr.right, w: rr.width, cx: rr.x + rr.width / 2 },
    deb,
  }
})

await jouer('COLOR COMPANION RÉDUIT (T11c)', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ base: BASE, w: W, h: H, query: '?seed=1' })
  try {
    /* ───────── (A) le dock, témoin ───────── */
    await section(j, '(A) dock', async () => {
      await panneau(page, true)
      await onglet(page, 0)
      const d = await lire(page)
      const disque = d.toile.find((t) => t.cl === 'cc-disque')
      j.cas('(A) dock : disque 304, Historique et pied visibles, libellés d’onglet visibles', '304 · visibles · libellés',
        { disque: disque?.w, histoire: d.histoire !== null, pied: d.pied !== null, lib: d.onglets.map((o) => o.lib) },
        proche(disque?.w, 304) && d.histoire !== null && d.pied !== null && d.onglets.every((o) => o.lib))
      j.cas('CONTRE-PREUVE — « disque Ø 196 » lu au DOCK', 'doit tomber : 201,3', disque?.w, proche(disque?.w, 304 * K), { contrePreuve: true })
      j.cas('CONTRE-PREUVE — « Historique masqué » lu au dock', 'doit tomber : masqué', d.histoire !== null, d.histoire === null, { contrePreuve: true })
      j.cas('CONTRE-PREUVE — « onglets en icônes » lus au dock', 'doit tomber : 5 × 40', d.onglets.map((o) => Math.round(o.w)),
        d.onglets.every((o) => proche(o.w, 40, 1) && !o.lib), { contrePreuve: true })
    })

    /* ───────── (B) détaché : la fenêtre et sa barre ───────── */
    await section(j, '(B) fenêtre', async () => {
      await page.evaluate(() => document.querySelector('#palette .cc-poignee').focus({ focusVisible: true }))
      await page.keyboard.press('Enter')
      await frame(page, 3)
      if (!(await detachee(page))) throw new Error('prémisse : Entrée sur la poignée n’a pas détaché')
      const d = await lire(page)
      j.cas('(B) fenêtre de 232 (liseré compris)', '232', d.fen?.w, proche(d.fen?.w, 232, 0.6))
      j.cas('(B) barre de 28, titre « Couleurs » 13/600, ✕ 20 × 20', '28 · 13 · 600 · 20×20',
        { barre: d.barre?.h, titre: d.titre, x: d.x && [d.x.w, d.x.h] },
        proche(d.barre?.h, 28, 0.5) && d.titre?.t === 'Couleurs' && d.titre.fs === 13 && Number(d.titre.fw) === 600 && proche(d.x?.w, 20, 0.5) && proche(d.x?.h, 20, 0.5))
      j.cas('(B) vues de couleur : ni ligne de titre ni paire P/S (la barre porte le titre, comme le Companion de Procreate)', 'ligne masquée · paire masquée',
        { entete: d.entete, paire: d.paire }, d.entete === null && !d.paire)
    })

    /* ───────── (C) disque Ø 196 et picking ───────── */
    await section(j, '(C) disque', async () => {
      const d = await lire(page)
      const t = d.toile.find((x) => x.cl === 'cc-disque')
      j.cas('(C) disque Ø 196 (toile 304 × 196/296 = 201,3), centré dans la fenêtre', '201,3 · centre ±1',
        { w: t?.w, h: t?.h, cx: t?.cx, fenCx: d.racine.cx }, proche(t?.w, 304 * K) && proche(t?.h, 304 * K) && proche(t?.cx, d.racine.cx, 1))
      // Milieu de l'anneau : rayon (148 + 108) / 2 = 128 en géométrie de dessin,
      // affiché × K. En haut = 0° = rouge.
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2
      await page.mouse.click(Math.round(cx), Math.round(cy - 128 * K))
      await frame(page, 2)
      const c1 = await couleurActive(page)
      const h1 = c1 ? hsv(c1) : null
      j.cas('(C) clic au milieu de l’anneau RÉDUIT, en haut : teinte 0° (rouge)', 'h ≤ 4 ou ≥ 356', { c1, h1 },
        h1 !== null && (h1.h <= 4 || h1.h >= 356) && h1.s > 0.05)
      await page.mouse.click(Math.round(cx), Math.round(cy))
      await frame(page, 2)
      const c2 = await couleurActive(page)
      const h2 = c2 ? hsv(c2) : null
      j.cas('(C) clic au CENTRE du disque intérieur : s ≈ 0,5, v ≈ 0,5, teinte gardée', 's 0,5 ±0,04 · v 0,5 ±0,04 · rouge',
        h2, h2 !== null && proche(h2.s, 0.5, 0.04) && proche(h2.v, 0.5, 0.04) && (h2.h <= 4 || h2.h >= 356))
    })

    /* ───────── (D) onglets en icônes ───────── */
    await section(j, '(D) onglets', async () => {
      const d = await lire(page)
      const o = d.onglets
      j.cas('(D) 5 onglets 40 × 40 en icônes seules, sur une rangée, dans la fenêtre', '5 × 40×40 · sans libellé · même y',
        o.map((b) => [Math.round(b.w), Math.round(b.h), b.lib]),
        o.length === 5 && o.every((b) => proche(b.w, 40, 0.5) && proche(b.h, 40, 0.5) && !b.lib && proche(b.y, o[0].y, 0.5) && b.x >= d.fen.x && b.r <= d.fen.r))
      j.cas('(D) le nom reste à l’ARIA (aria-label)', 'Disque · Classique · Harmonie · Valeur · Palettes', o.map((b) => b.label),
        o.map((b) => b.label).join('·') === 'Disque·Classique·Harmonie·Valeur·Palettes')
    })

    /* ───────── (E) Historique et pied ───────── */
    await section(j, '(E) historique', async () => {
      const masques = []
      for (const i of [0, 1, 2, 3]) {
        await onglet(page, i)
        const d = await lire(page)
        masques.push(d.histoire === null && d.histoireTitre === null && d.pied === null)
      }
      j.cas('(E) Disque, Classique, Harmonie, Valeur : Historique et pied MASQUÉS', '4 × masqués', masques, masques.every(Boolean))
      await onglet(page, 4)
      const d = await lire(page)
      j.cas('(E) Palettes : l’Historique EN TÊTE (sous la ligne du « + », au-dessus des cartes), pied masqué', 'titre · barre · corps · pied masqué',
        { hT: d.histoireTitre?.y, h: d.histoire?.y, corps: d.corps?.y, ent: d.entete?.b, plus: d.plus, pied: d.pied },
        d.histoireTitre !== null && d.histoire !== null && d.plus && d.pied === null
          && d.entete.b <= d.histoireTitre.y + 0.5 && d.histoireTitre.b <= d.histoire.y + 0.5 && d.histoire.b <= d.corps.y + 0.5)
      j.cas('(E) la barre de la fenêtre dit « Palettes » sur l’onglet Palettes ; la ligne ne garde que le « + », sur 28', 'Palettes · + · 28 · sans titre ni paire',
        { titre: d.titre?.t, plus: d.plus, h: d.entete?.h, titreEntete: d.titreEntete, paire: d.paire },
        d.titre?.t === 'Palettes' && d.plus && proche(d.entete?.h, 28, 0.5) && !d.titreEntete && !d.paire)
    })

    /* ───────── (F) Classique, Harmonie, Valeur ───────── */
    await section(j, '(F) vues', async () => {
      await onglet(page, 1)
      let d = await lire(page)
      const champ = d.toile.find((x) => x.cl === 'cc-champ')
      const pistes = d.toile.filter((x) => x.cl === 'cc-piste')
      const marge = 10 * (206 / 336)
      j.cas('(F) Classique : champ 206 de large (toile 356 × 206/336), pistes ≤ 206', 'champ 206 · pistes ≤ 206',
        { champ: champ && champ.w - 2 * marge, pistes: pistes.map((p) => Math.round(p.w)) },
        champ !== undefined && proche(champ.w - 2 * marge, 206, 0.8) && pistes.length === 3 && pistes.every((p) => p.w <= 206.5 && p.w > 150))
      // Coin haut droit du champ (à 3 px dedans) : saturation 1, valeur 1.
      const fx = champ.x + marge + 206 - 3 * (206 / 336), fy = champ.y + marge + 3 * (206 / 336)
      await page.mouse.click(Math.round(fx), Math.round(fy))
      await frame(page, 2)
      const c = await couleurActive(page)
      const h = c ? hsv(c) : null
      j.cas('(F) Classique : clic au coin haut droit du champ réduit = teinte pure (s ≥ 0,97, v ≥ 0,97)', 's ≥ 0,97 · v ≥ 0,97', h,
        h !== null && h.s >= 0.97 && h.v >= 0.97)
      const debords = { classique: d.deb }
      await onglet(page, 2)
      d = await lire(page)
      const roue = d.toile.find((x) => x.cl === 'cc-roue-harmonie')
      j.cas('(F) Harmonie : roue Ø 196 (toile 332 × 196/296), centrée', '219,8 · centre ±1', { w: roue?.w, cx: roue?.cx, fenCx: d.racine.cx },
        proche(roue?.w, 332 * K) && proche(roue?.cx, d.racine.cx, 1))
      debords.harmonie = d.deb
      for (const [i, n] of [[0, 'disque'], [3, 'valeur'], [4, 'palettes']]) {
        await onglet(page, i)
        debords[n] = (await lire(page)).deb
      }
      j.cas('(F) rien ne déborde de la fenêtre, sur les cinq onglets', '0 partout', debords, Object.values(debords).every((x) => x.length === 0))
    })

    /* ───────── (G) rechargé, puis rattaché ───────── */
    await section(j, '(G) recharge et ✕', async () => {
      await onglet(page, 0)
      // Fenêtre COLLÉE À DROITE (bord 8 compris), panneau fermé : au chargement,
      // le recadrage se fait sans mesure (fenêtre masquée) — la largeur qu'il
      // suppose doit être 232, sinon la fenêtre recule et la clé est réécrite.
      const xDroite = W - 8 - 232
      await panneau(page, false)
      await page.evaluate((x) => localStorage.setItem('encre-couleur-fenetre-v1', JSON.stringify({ detache: true, x, y: 60 })), xDroite)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => window.__encre)
      await frame(page, 2)
      const cle = await page.evaluate(() => JSON.parse(localStorage.getItem('encre-couleur-fenetre-v1') ?? '{}').x)
      await panneau(page, true)
      const fx = (await lire(page)).fen?.x
      j.cas('(G) fenêtre collée à droite, rechargée panneau fermé : elle reste où on l’a laissée', `x ${xDroite} (clé et rendu)`, { cle, fx },
        proche(cle, xDroite, 0.5) && proche(fx, xDroite, 0.5))
      await panneau(page, false)
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => window.__encre)
      await panneau(page, true)
      await frame(page, 2)
      const det = await detachee(page)
      let d = await lire(page)
      let t = d.toile.find((x) => x.cl === 'cc-disque')
      j.cas('(G) rechargé détaché : fenêtre 232, disque Ø 196', 'détachée · 232 · 201,3', { det, fen: d.fen?.w, disque: t?.w },
        det && proche(d.fen?.w, 232, 0.6) && proche(t?.w, 304 * K))
      await page.click('#couleur-fenetre .cf-barre button')
      await frame(page, 2)
      await panneau(page, true)
      d = await lire(page)
      t = d.toile.find((x) => x.cl === 'cc-disque')
      j.cas('(G) ✕ : le dock retrouve disque 304, Historique, pied et libellés', 'dock · 304 · visibles',
        { det: await detachee(page), disque: t?.w, histoire: d.histoire !== null, pied: d.pied !== null, lib: d.onglets.every((o) => o.lib) },
        !(await detachee(page)) && proche(t?.w, 304) && d.histoire !== null && d.pied !== null && d.onglets.every((o) => o.lib))
    })
    j.cas('aucune erreur de page', 0, erreurs.slice(0, 3), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
