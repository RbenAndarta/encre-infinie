/**
 * PARCOURS « durcissement » — les quatre questions de RESSENTI encore ouvertes
 * du bloc C (C2, C4, C6, C8). Aucune n'a de réponse mécanique : chacune demande
 * « acceptable ? gênant ? assez visible ? ». Le scripté ne tranche donc pas le
 * ressenti — il PROUVE LES FAITS que la question suppose (le repère est bien à
 * 35 %, il est bien absent/présent selon le nombre de lignes, le texte neuf est
 * bien exact et l'ancien bien arrondi, le booléen est bien perdu au second
 * doigt), pose les captures sous les yeux de Reda, et rend MAIN. Si un fait
 * supposé par la question est FAUX, la ligne rend KO : une question posée sur
 * une prémisse morte n'est plus un arbitrage, c'est un bug ou une doc périmée.
 *
 * Techniques reprises : `banc-texte-colonne.mjs` (bloc par `texteOps`, lecture
 * `texte().overlay.repereEncre`), `banc-texte.mjs` + `oracle-fonte.mjs` (écart
 * ligne centrale rendue / points posés, identification des lettres par leur
 * nombre de sommets), `banc-gestes-interrompus.mjs` (second doigt tactile par
 * `Input.dispatchTouchEvent`, garde `obstacle` avant chaque pose).
 */

import { ecartMax, ligneCentraleSonde } from '../oracle-fonte.mjs'
import { appuyerTexte } from '../barre-pilote.mjs'

export const ONGLET = 'durcissement'

/* ───────────────────────────── décor commun ───────────────────────────── */

/** Centre du bloc de texte, en px ÉCRAN (converti en monde dans la page). La
 * colonne de 460 px tient alors dans x ∈ [270, 730] sur 1280. */
const POSE_ECRAN = [500, 300]

/** L'alpha du repère (`REPERE_ALPHA = 0,35`, src/texte.ts) n'est pas relu : il
 * est VÉRIFIÉ au rendu, par la couverture du trait extrait du stage. */

/** Le trait témoin des gestes de sélection (C8) : horizontal, canvas nu. */
const TRAIT_A = [400, 460, 1000, 460]
const TRAIT_B = [400, 380, 1000, 380]
/** Lasso qui englobe TRAIT_B seul (y ∈ [340, 410]), aucun trait à cheval. */
const LASSO_B = [[350, 340], [1050, 340], [1050, 410], [350, 410], [350, 340]]
/** Lasso qui englobe TRAIT_A seul. */
const LASSO_A = [[350, 430], [1050, 430], [1050, 500], [350, 500], [350, 430]]
/** Le second doigt, loin du geste — même point que le banc des gestes. */
const INTRUS = [250, 620]

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Un bloc de texte NEUF, par `texteOps` (technique de banc-texte-colonne :
 * `annuler` d'abord, seule remise à zéro réelle), après avoir activé l'OUTIL
 * par son vrai bouton. Rend la lecture après frame. */
async function ouvrirBloc(ctx, { taille = 64 } = {}) {
  const { page } = ctx
  await appuyerTexte(page)
  await page.waitForTimeout(120)
  await page.evaluate(async ([t, pose]) => {
    const E = window.__encre
    await E.texteOps.pretes()
    E.texteOps.annuler()
    E.texteOps.reset()
    E.texteOps.taille(t)
    const [wx, wy] = E.camera.screenToWorld(pose[0], pose[1])
    E.texteOps.ouvrir(wx, wy)
  }, [taille, POSE_ECRAN])
  await ctx.harnais.frame(page, 3)
}

async function taper(ctx, s) {
  await ctx.page.evaluate((m) => window.__encre.texteOps.taper(m), s)
  await ctx.harnais.frame(ctx.page, 3)
}

async function touche(ctx, k) {
  await ctx.page.evaluate((m) => window.__encre.texteOps.touche(m), k)
  await ctx.harnais.frame(ctx.page, 3)
}

/** Lecture d'état du texte : composition + overlay, court. */
function lireTexte(page) {
  return page.evaluate(() => {
    const t = window.__encre.texte()
    const c = t.composition
    const lignes = c === null ? [] : c.lignesPos
    return {
      actif: t.actif,
      lignes: lignes.length,
      lignesEncre: lignes.filter((l) => l.largeur > 0).length,
      colonne: c === null ? null : c.bl * c.zoomBase,
      maxFin: lignes.length === 0 ? null : Math.max(...lignes.map((l) => l.x0 + l.largeur)),
      repere: t.overlay.repereEncre,
      caret: c === null ? null : c.caret,
      longueur: c === null ? null : c.texte.length,
    }
  })
}

/** Le fond du canvas tel que le moteur le rend (Pixi v8 : `background.color`). */
function lireFond(page) {
  return page.evaluate(() => {
    const bg = window.__encre.app.renderer.background
    const c = bg.color
    try { return typeof c.toHex === 'function' ? c.toHex() : String(c) } catch { return String(c) }
  })
}

/**
 * APPLIQUE UN THÈME DE CANVAS par les VRAIS contrôles : bouton Couleur → onglet
 * « Palettes » → vignette du thème (`.cc-theme[title^="Carbon"]`, palette.ts
 * ~2469-2492, écouteur `pointerdown`). Referme par Échap. Rend le fond lu.
 */
async function appliquerTheme(ctx, nom) {
  const { page } = ctx
  const ouvert = () => page.evaluate(() => {
    const el = document.getElementById('selecteur-couleur')
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  })
  for (let i = 0; i < 3 && !(await ouvert()); i++) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(150)
  }
  if (!(await ouvert())) throw new Error('le sélecteur de couleur ne s’ouvre pas')
  // L'onglet des palettes porte le titre `Onglet Palettes` (palette.ts ~1455).
  await page.click('#selecteur-couleur .cc-onglets button[title="Onglet Palettes"]')
  await page.waitForTimeout(120)
  await page.click(`#selecteur-couleur .cc-theme[title^="${nom}"]`)
  await page.waitForTimeout(150)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(120)
  if (await ouvert()) {
    await page.click('#btn-couleur')
    await page.waitForTimeout(120)
  }
  await ctx.harnais.frame(page, 3)
  return lireFond(page)
}

/**
 * COUVERTURE D'UN TRAIT VERTICAL à la colonne `x`, ligne `y` : somme des alphas
 * (0..1) des pixels x−3..x+3, lue par `extract` de Pixi sur le STAGE — qui est
 * rendu SANS le fond (le fond est celui du renderer, pas un enfant du stage),
 * donc l'alpha extrait EST la couverture du trait, quelle que soit sa position
 * à cheval sur deux colonnes. Un trait de 1 px à alpha 0,35 couvre 0,35 ; le
 * cadre (1,5 px à 0,9) couvre ~1,35. Rend aussi la teinte dominante
 * dé-prémultipliée du pixel le plus couvrant.
 */
function couverture(page, x, y) {
  return page.evaluate(async ([px, py]) => {
    const E = window.__encre
    const r = E.app.renderer
    const cv = await r.extract.canvas(E.app.stage)
    const g = cv.getContext('2d')
    const res = r.resolution ?? 1
    const x0 = Math.round((px - 3) * res)
    const d = g.getImageData(x0, Math.round(py * res), Math.round(7 * res), 1).data
    let somme = 0
    let meilleur = [0, 0, 0, 0]
    for (let i = 0; i < d.length; i += 4) {
      somme += d[i + 3] / 255
      if (d[i + 3] > meilleur[3]) meilleur = [d[i], d[i + 1], d[i + 2], d[i + 3]]
    }
    const a = meilleur[3] / 255
    const teinte = a === 0 ? null : meilleur.slice(0, 3).map((c) => Math.round(c / a))
    return { couverture: +(somme / res).toFixed(3), teinte }
  }, [x, y])
}

/** Le second doigt tactile (banc-gestes-interrompus) : chaque événement porte
 * TOUS les contacts actifs. */
function doigts(cdp) {
  const actifs = new Map()
  const envoyer = (type) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...actifs.values()] })
  return {
    async poser(id, x, y) { actifs.set(id, { x, y, id }); await envoyer('touchStart') },
    async bouger(id, x, y) { actifs.set(id, { x, y, id }); await envoyer('touchMove') },
    async lever(id) { actifs.delete(id); await envoyer('touchEnd') },
    async tracer(id, pts) {
      await this.poser(id, pts[0][0], pts[0][1])
      for (let i = 1; i < pts.length; i++) await this.bouger(id, pts[i][0], pts[i][1])
    },
  }
}

const vise = (page) => page.evaluate(() => [
  window.__encre.camera.worldToScreenX(0, 0),
  window.__encre.camera.worldToScreenY(0, 0),
])

const bool = (page) => page.evaluate(() => ({
  ...window.__encre.bool(),
  boutonActif: document.getElementById('btn-sel-bool-add').classList.contains('actif'),
  chemin: window.__encre.state().cheminOuvert,
}))

async function tracerTrait(ctx, [x0, y0, x1, y1]) {
  const pts = ctx.harnais.segment(x0, y0, x1, y1, 30, 0.5)
  const gene = await ctx.pilote.obstacle(ctx.page, pts)
  if (gene !== null) throw new Error(`tracé masqué : ${gene}`)
  await ctx.harnais.geste(ctx.cdp, pts)
  await ctx.harnais.frame(ctx.page, 3)
}

/* ─────────────────────────────── parcours ─────────────────────────────── */

export const PARCOURS = {
  /**
   * C2 — le repère de largeur d'encre, à 35 % d'alpha, sur fond SOMBRE.
   * Prouve : thème Carbon appliqué par les vrais contrôles (fond #16161a),
   * repère tracé (abscisse non nulle), pixel du repère ≈ fond + 0,35 × accent.
   * Ne prouve pas : si c'est « assez » ou « trop » visible — c'est le ressenti
   * de Reda, sur la capture `C2-sombre.jpg` (et en vrai, avec son écran).
   */
  C2: {
    mode: 'SCRIPTÉ', seed: 1,
    async jouer(ctx) {
      const { page, j } = ctx
      const fond = await appliquerTheme(ctx, 'Carbon')
      j.cas('thème Carbon appliqué par le sélecteur', 'fond #16161a', fond, /16161a/i.test(fond))

      await ouvrirBloc(ctx, { taille: 64 })
      // Deux lignes EXPLICITES et courtes (la colonne fait 460 px : « Repère » au
      // corps 64 ≈ 230 px, aucun retour à la ligne parasite). Sur deux lignes le
      // repère est toujours tracé (cf. C4), et il borne la ligne la plus longue.
      await taper(ctx, 'Repère')
      await touche(ctx, 'Enter')
      await taper(ctx, 'fond')
      const t = await lireTexte(page)
      j.cas('bloc de 2 lignes ouvert, repère tracé', 'lignes = 2, repere ≠ null', t, t.actif && t.lignes === 2 && t.repere !== null)

      // Où sont le repère et le cadre à l'écran ? `repere` est en px de dessin
      // depuis le bord gauche de la colonne ; la boîte vit en repère de racine.
      const geo = await page.evaluate(() => {
        const E = window.__encre
        const c = E.texte().composition
        const rep = E.texte().overlay.repereEncre
        return {
          x: E.camera.worldToScreenX(c.bx + rep / c.zoomBase, c.by),
          xCadre: E.camera.worldToScreenX(c.bx, c.by),
          y0: E.camera.worldToScreenY(c.bx, c.by),
        }
      })
      // À mi-hauteur de la première ligne — loin du caret (sur la 2ᵉ ligne).
      const py = Math.round(geo.y0 + 20)
      const rep = await couverture(page, geo.x, py)
      const cadre = await couverture(page, geo.xCadre, py)
      const nu = await couverture(page, geo.x + 30, py)
      // Un trait de 1 px à 0,35 : couverture 0,35 (±0,08 — anti-aliasing, extraction
      // WebGL headless). Ce qu'on refuse : un repère à 0,9 (≈ 0,9) ou absent (0).
      j.cas('couverture du repère ≈ 0,35 (1 px × alpha 0,35), teinte = accent', '0,27..0,43, teinte ≈ (10,132,255)', rep,
        rep.couverture >= 0.27 && rep.couverture <= 0.43 && rep.teinte !== null && Math.abs(rep.teinte[2] - 255) <= 12 && Math.abs(rep.teinte[1] - 132) <= 30)
      j.cas('le cadre, lui, couvre ~1,35 (1,5 px × 0,9) : la hiérarchie se lit', 'cadre ≥ 3 × repère', { cadre: cadre.couverture, repere: rep.couverture }, cadre.couverture >= 3 * rep.couverture)
      j.cas('à 30 px à droite : rien (le repère est bien un trait de 1 px)', 'couverture = 0', nu.couverture, nu.couverture === 0)
      j.cas('contre-preuve : « le repère est aussi couvrant que le cadre » ne décrit pas ce rendu', 'doit tomber', { cadre: cadre.couverture, repere: rep.couverture },
        Math.abs(cadre.couverture - rep.couverture) <= 0.1, { contrePreuve: true })

      const cap = await ctx.capture('sombre')
      return {
        verdict: 'MAIN',
        preuve: `Carbon (${fond}) · repère tracé à x=${geo.x.toFixed(0)} px, couverture ${rep.couverture} (≈ 1 px × 0,35, cadre ${cadre.couverture}) teinte accent · capture C2-sombre : « assez visible ? trop ? » = Reda`,
        note: `capture : ${cap}`,
      }
    },
  },

  /**
   * C4 — le repère absent pendant la frappe en MONO-ligne, présent dès 2 lignes.
   * Prouve la RÈGLE telle qu'elle est : repere lu après chaque frappe (mono :
   * caret en fin d'encre → coïncidence caret/fin → ce que la doc annonce) puis
   * après un ⏎ + une 2ᵉ ligne. Si le mono-ligne MONTRE déjà le repère (le pied
   * de `REPERE_PIED` a remplacé l'exclusion du caret), la prémisse de la
   * question a changé et la ligne le dit. Ne prouve pas : si c'est gênant.
   */
  C4: {
    mode: 'SCRIPTÉ', seed: 1,
    async jouer(ctx) {
      const { page, j } = ctx
      await ouvrirBloc(ctx, { taille: 64 })
      const vide = await lireTexte(page)
      j.cas('bloc vide : aucun repère (rien à borner)', 'repere = null', vide.repere, vide.actif && vide.repere === null)

      // Pendant la frappe, lettre par lettre : on lit APRÈS chaque lettre.
      const mono = []
      for (const ch of 'ONELOVE') {
        await taper(ctx, ch)
        const t = await lireTexte(page)
        mono.push(t.repere === null ? 'absent' : `présent@${t.repere.toFixed(1)}`)
      }
      const tMono = await lireTexte(page)
      const capMono = await ctx.capture('mono-frappe')
      const monoAbsent = mono.every((m) => m === 'absent')
      const monoPresent = mono.every((m) => m !== 'absent')
      j.cas('mono-ligne pendant la frappe : lecture du repère à chaque lettre', 'uniforme (tout absent OU tout présent)', mono, monoAbsent || monoPresent)
      j.cas('mono-ligne : le caret est en fin d’encre (prémisse de la coïncidence)', 'caret = longueur', { caret: tMono.caret, longueur: tMono.longueur, maxFin: tMono.maxFin }, tMono.caret === tMono.longueur)

      // Caret ramené au début (Home = vrai chemin clavier) : hors coïncidence.
      await touche(ctx, 'Home')
      const tHome = await lireTexte(page)
      j.cas('mono-ligne, caret au début : repère présent (l’encre est bornée)', 'repere ≠ null', tHome.repere, tHome.repere !== null)

      // Deux lignes : le repère doit être là PENDANT la frappe.
      await touche(ctx, 'End')
      await touche(ctx, 'Enter')
      const deux = []
      for (const ch of 'ONE') {
        await taper(ctx, ch)
        const t = await lireTexte(page)
        deux.push(t.repere === null ? 'absent' : `présent@${t.repere.toFixed(1)}`)
      }
      const tDeux = await lireTexte(page)
      const capDeux = await ctx.capture('deux-lignes')
      j.cas('deux lignes pendant la frappe : repère présent à chaque lettre', 'tout présent', deux, deux.every((d) => d !== 'absent') && tDeux.lignes === 2)
      j.cas('contre-preuve : « 3 lignes » ne décrit pas ce bloc', 'doit tomber', tDeux.lignes, tDeux.lignes === 3, { contrePreuve: true })

      const regime = monoAbsent ? 'ABSENT en mono-ligne pendant la frappe (comme annoncé)' : monoPresent ? 'PRÉSENT en mono-ligne pendant la frappe (la prémisse « absent » est périmée : le pied a remplacé l’exclusion du caret)' : 'INSTABLE en mono-ligne'
      return {
        verdict: monoAbsent || monoPresent ? 'MAIN' : 'KO',
        preuve: `mono : ${regime} · Home → ${tHome.repere === null ? 'absent' : 'présent'} · 2 lignes : ${deux.every((d) => d !== 'absent') ? 'présent à chaque lettre' : deux.join(' ')} · captures C4-mono-frappe / C4-deux-lignes`,
        note: `captures : ${capMono} ; ${capDeux}`,
      }
    },
  },

  /**
   * C6 — le texte NEUF est exact au bit, un texte d'AVANT le 18 août reste
   * arrondi. Prouve : (1) chaque glyphe posé porte `exactCenterline` et sa
   * ligne centrale rendue passe par ses sommets à 0 EXACTEMENT ; (2) le même
   * glyphe SANS ce drapeau — c'est ce qu'un document antérieur au correctif
   * porte, puisque `encre.ts` relit la brosse entière et qu'un vieux fichier ne
   * l'a pas — est arrondi de plusieurs px ; (3) export/import .encre conserve
   * le drapeau (le neuf ne redevient pas arrondi au rechargement) ; (4) deux
   * captures, ancien/neuf, après re-tessellation par zoom. Ne prouve pas : si
   * « pas de rétro-application » est acceptable — c'est le choix de Reda.
   * Il n'existe pas de document témoin d'avant le 18 août dans le dépôt : le
   * « vieux texte » est fabriqué par retrait du drapeau, comme un fichier
   * ancien le ferait à la relecture.
   */
  C6: {
    mode: 'SCRIPTÉ', seed: 1,
    async jouer(ctx) {
      const { page, j } = ctx
      await ouvrirBloc(ctx, { taille: 160 })
      await taper(ctx, 'LEV')
      const d = await page.evaluate(() => {
        const E = window.__encre
        const c = E.texte().composition
        const avant = new Set(E.strokes.filter((s) => !s.deleted).map((s) => s.id))
        E.texteOps.poser()
        const poses = E.strokes.filter((s) => !s.deleted && !avant.has(s.id))
        return {
          contours: c.contours,
          traits: poses.map((s) => ({
            id: s.id, n: s.points.length / 3, pts: Array.from(s.points),
            exact: s.brush.exactCenterline === true, baked: s.brush.bakedRadius === true,
            ligne: E.centerline(s.id),
          })),
        }
      })
      await ctx.harnais.frame(page, 3)
      j.cas('prémisse : LEV posé = 3 contours (L 7, E 13, V 8 sommets)', '3 traits', d.traits.map((t) => t.n), d.traits.length === 3 && d.contours === 3)
      j.cas('chaque glyphe posé porte exactCenterline + bakedRadius', 'true × 3', d.traits.map((t) => [t.exact, t.baked]), d.traits.every((t) => t.exact && t.baked))
      const mesNeuf = d.traits.map((t) => ({ id: t.id, n: t.n, ...ecartMax(ligneCentraleSonde(t.ligne), t.pts) }))
      j.cas('NEUF : ligne centrale = sommets, écart 0 EXACTEMENT et aucun sub-point', 'brut = 0, points = n',
        mesNeuf.map((m) => ({ id: m.id, brut: m.brut, points: m.points, n: m.n })), mesNeuf.every((m) => m.brut === 0 && m.points === m.n))

      // L'ANCIEN : la même géométrie sans le drapeau (ce qu'un fichier d'avant
      // le correctif porte). Le drapeau est retiré sur les enregistrements —
      // document ?seed=1, jamais persisté — puis REMIS à la fin.
      const ids = d.traits.map((t) => t.id)
      const mesAncien = await page.evaluate((liste) => {
        const E = window.__encre
        return liste.map((id) => {
          const s = E.strokes[id]
          delete s.brush.exactCenterline
          return { id, n: s.points.length / 3, pts: Array.from(s.points), ligne: E.centerline(id) }
        })
      }, ids).then((r) => r.map((t) => ({ id: t.id, n: t.n, ...ecartMax(ligneCentraleSonde(t.ligne), t.pts) })))
      // 9 px mesurés au corps 200 (constat n°18) → ≥ 2 px au corps 160 est une
      // borne large ; on exige aussi la démultiplication des sub-points.
      j.cas('ANCIEN (sans drapeau) : les angles sont arrondis — écart ≥ 2 px, sub-points > sommets', 'max ≥ 2 sur chaque lettre',
        mesAncien.map((m) => ({ id: m.id, max: m.max, points: m.points, n: m.n })), mesAncien.every((m) => m.max >= 2 && m.points > m.n))
      j.cas('contre-preuve : l’ancien n’est pas exact', 'doit tomber', mesAncien.map((m) => m.brut), mesAncien.every((m) => m.brut === 0), { contrePreuve: true })

      // Capture ANCIEN : forcer la re-tessellation des meshes montés par une
      // dérive de zoom > 0,3 (`retessVisible`, 2 traits par frame).
      const zoomSur = async (f) => {
        await page.evaluate(([x, y, k]) => { window.__encre.camera.zoomAt(x, y, k); window.__encre.camera.dirty = true }, [POSE_ECRAN[0], POSE_ECRAN[1], f])
        await ctx.harnais.frame(page, 12)
      }
      await zoomSur(1.6)
      const capAncien = await ctx.capture('ancien-arrondi')
      // Drapeau REMIS : le document est de nouveau le neuf.
      await page.evaluate((liste) => { for (const id of liste) window.__encre.strokes[id].brush.exactCenterline = true }, ids)
      await zoomSur(1 / 1.6)
      await zoomSur(1.6)
      const capNeuf = await ctx.capture('neuf-franc')
      const revenu = await page.evaluate((liste) => liste.map((id) => window.__encre.strokes[id].brush.exactCenterline === true), ids)
      j.cas('drapeau remis sur les 3 glyphes', 'true × 3', revenu, revenu.every(Boolean))

      // Le neuf SURVIT à un export/import .encre (sinon « le neuf a des angles
      // francs » ne tiendrait que jusqu'au rechargement).
      const survie = await page.evaluate(async (liste) => {
        const E = window.__encre
        await E.encreExporter(false)
        const b64 = E.encreOctets()
        const r = await E.encreImporter(b64)
        const vivants = E.strokes.filter((s) => !s.deleted)
        // Le document ?seed=1 porte déjà UN trait (main levée, sans drapeau) :
        // on compte les glyphes (bakedRadius) et le drapeau sur eux seuls.
        const glyphes = vivants.filter((s) => s.brush.bakedRadius === true)
        return { ok: r.ok, traits: r.traits, glyphes: glyphes.length, exact: glyphes.map((s) => s.brush.exactCenterline === true), autres: vivants.length - glyphes.length }
      }, ids)
      j.cas('export/import .encre : le drapeau exactCenterline est conservé sur les 3 glyphes', 'ok, 3 glyphes, true × 3', survie, survie.ok && survie.glyphes === 3 && survie.exact.every(Boolean))

      return {
        verdict: 'MAIN',
        preuve: `neuf : écart 0 exact (L/E/V, ${mesNeuf.map((m) => m.points).join('/')} pts) · ancien sans drapeau : ${mesAncien.map((m) => m.max).join('/')} px arrondis · .encre garde le drapeau · captures C6-ancien-arrondi / C6-neuf-franc · « acceptable ? » = Reda`,
        note: `captures : ${capAncien} ; ${capNeuf}`,
      }
    },
  },

  /**
   * C8 — un booléen armé PENDANT un tracé de lasso est perdu au pan à deux
   * doigts. Prouve : (référence) « Ajouter » armé + lasso complet au doigt
   * compose bien (sélection 1 → 2) ; (interruption) armé + lasso entamé + second
   * doigt → `bool().arme = null`, bouton désarmé, aucun chemin, sélection
   * d'avant intacte, et le pan à deux doigts a bien déplacé la vue. Ne prouve
   * pas : si cette perte est acceptable — c'est l'arbitrage de Reda.
   */
  C8: {
    mode: 'SCRIPTÉ', seed: 1,
    async jouer(ctx) {
      const { page, cdp, j, pilote, harnais } = ctx
      await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      const main = doigts(cdp)

      const decor = async () => {
        await pilote.recharger(page, { query: ctx.query })
        const seed = (await pilote.etat(page)).traits
        await pilote.choisirOutil(page, 'stylo')
        await tracerTrait(ctx, TRAIT_A)
        await tracerTrait(ctx, TRAIT_B)
        const outil = await pilote.choisirOutil(page, 'selection')
        if (outil !== 'lasso') throw new Error(`outil de sélection non pris : ${outil}`)
        // Sélection initiale de A par un MARQUEE rectangle — il ne laisse AUCUN
        // chemin ouvert (contrairement au lasso freehand, qui reste en reprise
        // T5 et absorberait le geste de référence suivant). Booléens armables
        // par bouton dans tous les modes.
        const mode = await pilote.choisirModeSelection(page, 'rect')
        if (mode !== 'rect') throw new Error(`mode rect non pris : ${mode}`)
        const pts = harnais.segment(350, 430, 1050, 500, 20, 0.5)
        const gene = await pilote.obstacle(page, pts)
        if (gene !== null) throw new Error(`marquee masqué : ${gene}`)
        await harnais.geste(cdp, pts)
        await harnais.frame(page, 3)
        // Repasser en LASSO pour les gestes de compo / d'interruption.
        await pilote.choisirModeSelection(page, 'lasso')
        const e = await pilote.etat(page)
        if (e.traits !== seed + 2 || e.selection !== 1) throw new Error(`décor faux : ${JSON.stringify(e)}`)
        return { seed, e }
      }
      const armer = async () => {
        await pilote.deplierBarreSelection(page) // U11 : une barre repliée n'a pas de bouton à cliquer
        await page.click('#btn-sel-bool-add')
        await page.waitForTimeout(100)
        return bool(page)
      }
      /** Décor + « Ajouter » armé par son vrai bouton ; rend l'état des booléens. */
      const decorArme = async () => {
        const d = await decor()
        const b = await armer()
        return { ...b, seed: d.seed }
      }

      /* Référence : le booléen COMPOSE quand rien n'interrompt. */
      const armeRef = await decorArme()
      const nTraits = armeRef.seed + 2
      j.cas('référence · « Ajouter » armé par son bouton', 'arme = add, bouton actif', armeRef, armeRef.arme === 'add' && armeRef.boutonActif)
      {
        // Lasso complet au POINTEUR (fiable, comme le décor) autour de B, loin
        // de la fin du lasso de A : il ne reprend pas le chemin ouvert (T5).
        const pts = pilote.contour(LASSO_B)
        const gene = await pilote.obstacle(page, pts)
        if (gene !== null) throw new Error(`lasso de référence masqué : ${gene}`)
        await harnais.geste(cdp, pts)
        await harnais.frame(page, 3)
      }
      const ref = await bool(page)
      // La compo A OPÉRÉ : la sélection passe de 1 (A) à 2 (A+B). L'armement, lui,
      // SURVIT au geste — c'est le régime de reprise T5 documenté dans
      // `finirGesteSelection` (chemin freehand ouvert = un geste en plusieurs
      // taps, l'armement lui survit). C'est justement cet armement encore vivant
      // sur un chemin ouvert que le second doigt fera disparaître à l'interruption.
      j.cas('référence · lasso complet non interrompu : la compo OPÈRE (A+B), l’armement survit à la reprise', 'selection ≥ 2, memo vivant', ref, ref.selection >= 2 && ref.memo !== null)

      /* Interruption : même geste, second doigt au milieu. */
      const arme = await decorArme()
      j.cas('interruption · « Ajouter » armé', 'arme = add', arme.arme, arme.arme === 'add')
      const pts = pilote.contour(LASSO_B)
      const gene = await pilote.obstacle(page, pts)
      if (gene !== null) throw new Error(`lasso au doigt masqué : ${gene}`)
      await main.tracer(1, pts.slice(0, 24))
      await harnais.frame(page, 2)
      const pendant = await bool(page)
      j.cas('prémisse · lasso EN COURS au doigt, booléen encore armé', 'chemin ouvert ou lasso actif, arme = add', pendant, pendant.arme === 'add')

      const gene2 = await pilote.obstacle(page, [INTRUS])
      if (gene2 !== null) throw new Error(`second doigt masqué : ${gene2}`)
      const v0 = await vise(page)
      await main.poser(2, INTRUS[0], INTRUS[1])
      await harnais.frame(page, 2)
      const auSecondDoigt = await bool(page)
      j.cas('second doigt posé : le booléen est PERDU (abandonGeste), bouton désarmé', 'arme = null, bouton inactif', auSecondDoigt, auSecondDoigt.arme === null && !auSecondDoigt.boutonActif)
      // Le pan à deux doigts : les deux contacts glissent de 60 px vers le bas.
      const p1 = pts[23]
      for (let k = 1; k <= 6; k++) {
        await main.bouger(1, p1[0], p1[1] + 10 * k)
        await main.bouger(2, INTRUS[0], INTRUS[1] + 10 * k)
      }
      await harnais.frame(page, 3)
      const v1 = await vise(page)
      await main.lever(2)
      await main.lever(1)
      await harnais.frame(page, 3)
      const apres = await bool(page)
      const e = await pilote.etat(page)
      // La nav a pris la main (le geste a été abandonné) : la vue BOUGE nettement.
      const bouge = Math.hypot(v1[0] - v0[0], v1[1] - v0[1])
      j.cas('les deux doigts ont pris la navigation : la vue a bougé', 'déplacement > 30 px', { avant: v0, apres: v1, bouge: +bouge.toFixed(0) }, bouge > 30)
      j.cas('après relâché : rien n’est composé, la sélection d’avant reste (1), aucune découpe', `arme = null, selection = 1, enAttente = 0, traits = ${nTraits}`,
        { ...apres, traits: e.traits, enAttente: e.enAttente }, apres.arme === null && !apres.boutonActif && apres.selection === 1 && e.enAttente === 0 && e.traits === nTraits)
      j.cas('contre-preuve : « le booléen survit au second doigt » ne décrit pas le comportement', 'doit tomber', auSecondDoigt.arme, auSecondDoigt.arme === 'add', { contrePreuve: true })
      const cap = await ctx.capture('apres-pan')
      return {
        verdict: 'MAIN',
        preuve: `référence : Ajouter + lasso → sélection 1→2 (compo OK) · interrompu : arme add → null au 2ᵉ doigt, bouton éteint, vue déplacée de ${bouge.toFixed(0)} px, sélection reste 1, rien composé · « acceptable ? » = Reda`,
        note: `capture : ${cap}`,
      }
    },
  },
}
