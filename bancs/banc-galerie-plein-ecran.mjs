/**
 * BANC « LA GALERIE PLEIN ÉCRAN » (étude UI 3 § 5, point 12).
 *
 * Mesuré au RENDU et au CLAVIER, sans `?seed` (persistance et Galerie vivantes,
 * IndexedDB éphémère), à 1 280 × 800 puis au téléphone (390 × 844) :
 *  1. le bouton Galerie ouvre un écran PLEIN (la coquille couvre la fenêtre au
 *     pixel), le focus y ENTRE ;
 *  2. sa sortie est ÉCRITE et joignable (« Retour au dessin » visible) ;
 *  3. les vignettes sont NUES (aucun bord sur la carte) et le document ouvert est
 *     signalé (« Ouvert · N traits » dans sa méta) ;
 *  4. le menu « ⋯ » d'une vignette s'ouvre (ses commandes visibles, le focus sur
 *     la première) ; Échap le REFERME sans fermer la Galerie, et rend le focus
 *     à son ⋯ ;
 *  5. Tab reste DANS la Galerie (douze tabulations, jamais dehors) ;
 *  6. le second Échap ferme la Galerie et rend le focus au bouton Galerie ;
 *  7. « Retour au dessin » ferme la Galerie (réouverte pour l'occasion) ;
 *  8. une vignette d'un autre document, au clavier (⏎), l'OUVRE (bascule faite).
 * Contre-preuve : le témoin (`ENCRE_URL_TEMOIN`, l'ancienne modale de 880 px)
 * doit tomber sur 1 et 4 — sinon le banc ne verrait pas ce qu'il épingle.
 *
 * LA GARDE CLAVIER (G, garde de la Galerie plein écran) — elle couvre le dessin,
 * le clavier ne doit plus l'atteindre, à 1 280 × 800 :
 *  G1. une sélection ACTIVE, Galerie ouverte, ⌫ : la sélection et les traits
 *      restent ; G2. ⌘Z : aucun pas annulé ; G3. `e` : l'outil ne change pas ;
 *      G4. `x` : la couleur ne permute pas ;
 *  G5. le DÉGRADÉ ouvert dessous, UN Échap : la Galerie est fermée, et le mode
 *      du dégradé est intact (aucune séance annulée sans qu'on la voie) ;
 *  G6. le toast passe au-dessus de la Galerie (z 61) quand elle est ouverte, et
 *      reprend 50 fermée (sous `#opacite-o` et la barre du pot) ;
 *  G7. « Lire dans l'Aide » depuis la Galerie : l'Aide s'ouvre, la Galerie se
 *      ferme, et le focus ne passe PAS par le bouton Galerie (sortie non voulue).
 *  G8. un bloc de texte EN COURS (« ab » tapé, pas de Terminé) : le bouton
 *      Galerie est REFUSÉ — elle reste fermée, le toast le dit, le texte vaut
 *      toujours « ab » (sous elle, il prenait les touches et Échap le posait) ;
 *  G9. un VOL entre repères en cours sous la Galerie, UN Échap (sur `window`,
 *      dans la même tâche que le lancement : le vol est forcément vivant) : la
 *      Galerie est fermée.
 * Contre-preuve : `ENCRE_URL_TEMOIN_GARDE` (par défaut le témoin) doit tomber
 * sur G1-G6, G8 et G9. G7 n'est contre-prouvé que sur un témoin GARDE donné exprès (le
 * premier jet du plein écran, qui rendait le focus à toute fermeture) : la
 * modale d'avant ne le rendait jamais, elle passe G7 sans rien prouver.
 *
 * Usage : ENCRE_URL=http://localhost:PORT/ [ENCRE_URL_TEMOIN=…] [ENCRE_URL_TEMOIN_GARDE=…] node bancs/banc-galerie-plein-ecran.mjs
 */
import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { appuyerTexte } from './barre-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? ''
const TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
const TEMOIN_GARDE = process.env.ENCRE_URL_TEMOIN_GARDE ?? TEMOIN
const dodo = (ms) => new Promise((r) => setTimeout(r, ms))

async function scene(base, w, h, j, tag) {
  const s = await ouvrir({ base, query: '', w, h })
  const p = s.page
  const r = {}
  try {
    await p.waitForFunction(() => window.__encre?.galerie?.().indexVivant === true, null, { timeout: 20000 })
    await p.evaluate(() => window.encre.appeler('dessin.chemins', { cadre: { type: 'boite', x: 0, y: 0, w: 1000, h: 1000 }, chemins: [{ d: 'M 200 300 L 800 600', brosse: 'tech', taille: 30, couleur: '#2662d9', opacite: 1 }] }))
    await dodo(600)
    await p.evaluate(async () => { const id = window.__encre.galerie().docs[0].id; for (let i = 0; i < 3; i++) await window.__encre.galerieOps.dupliquer(id) })
    await p.click('#btn-galerie')
    await dodo(600)
    r.ouvre = await p.evaluate(() => {
      const g = document.getElementById('galerie')
      const b = g.getBoundingClientRect()
      const f = document.getElementById('gal-fermer')?.getBoundingClientRect()
      const cartes = [...document.querySelectorAll('#galerie .gal-carte')]
      const courant = document.querySelector('#galerie .gal-carte.courant .gal-meta')?.textContent ?? ''
      return {
        ouvert: window.__encre.galerie().ouvert,
        rect: [b.x, b.y, b.width, b.height].map(Math.round),
        W: innerWidth, H: innerHeight,
        focusDedans: g.contains(document.activeElement),
        sortie: f ? { w: Math.round(f.width), h: Math.round(f.height), texte: document.getElementById('gal-fermer').textContent.trim() } : null,
        bords: cartes.map((c) => getComputedStyle(c).borderTopWidth),
        courant,
        n: cartes.length,
      }
    })
    // 4. le menu ⋯ de la DEUXIÈME carte
    const cartes = await p.$$('#galerie .gal-carte')
    const plus = cartes.length > 1 ? await cartes[1].$('.gal-plus') : null
    if (plus !== null) {
      await cartes[1].hover()
      await plus.click()
      await dodo(250)
      r.menu = await p.evaluate(() => {
        const c = document.querySelector('#galerie .gal-carte.menu-ouvert')
        const vis = c ? [...c.querySelectorAll('.gal-boutons button')].filter((b) => b.getClientRects().length > 0).map((b) => b.textContent.trim()) : []
        return { ouvert: c !== null, visibles: vis, focus: document.activeElement?.textContent?.trim() ?? '' }
      })
      await p.keyboard.press('Escape')
      await dodo(200)
      r.echap1 = await p.evaluate(() => ({ menu: document.querySelector('#galerie .gal-carte.menu-ouvert') !== null, galerie: window.__encre.galerie().ouvert, focusPlus: document.activeElement?.classList.contains('gal-plus') === true }))
    } else r.menu = null
    // 5. Tab reste dedans
    let dehors = 0
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press('Tab')
      if (!(await p.evaluate(() => document.getElementById('galerie').contains(document.activeElement)))) dehors++
    }
    r.tab = dehors
    // 6. second Échap
    await p.keyboard.press('Escape')
    await dodo(250)
    r.echap2 = await p.evaluate(() => ({ galerie: window.__encre.galerie().ouvert, focus: document.activeElement?.id ?? '' }))
    // 7. « Retour au dessin »
    await p.click('#btn-galerie')
    await dodo(500)
    await p.click('#gal-fermer')
    await dodo(250)
    r.retour = await p.evaluate(() => window.__encre.galerie().ouvert)
    // 8. ouvrir une autre vignette au clavier
    await p.click('#btn-galerie')
    await dodo(500)
    const avant = await p.evaluate(() => window.__encre.galerie().courant)
    const cible = await p.evaluate(() => {
      const v = [...document.querySelectorAll('#galerie .gal-carte:not(.courant) .gal-vig[tabindex="0"]')][0]
      if (!v) return null
      v.focus()
      return v.closest('.gal-carte')?.dataset.doc ?? null
    })
    if (cible !== null) {
      await p.keyboard.press('Enter')
      await p.waitForFunction((a) => window.__encre.galerie().courant !== a && !window.__encre.galerie().occupe, avant, { timeout: 15000 }).catch(() => {})
      await dodo(300)
    }
    r.ouvrir = { cible, avant, apres: await p.evaluate(() => window.__encre.galerie().courant), ferme: !(await p.evaluate(() => window.__encre.galerie().ouvert)) }
    r.erreurs = s.erreurs.slice(0, 3)
  } catch (e) {
    r.exception = String(e?.message ?? e).split('\n')[0]
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
  return r
}

/** La garde clavier (G1-G7) : un trait, sa sélection, puis la Galerie par-dessus. */
async function sceneGarde(base) {
  // `labo=1` : le dégradé (G5) est derrière le réglage Expérimental.
  const s = await ouvrir({ base, query: '?labo=1', w: 1280, h: 800 })
  const p = s.page
  const r = {}
  const lire = () => p.evaluate(() => {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.getElementById('pastille-couleur')).backgroundColor)
    return {
      sel: window.__encre.state().selection,
      traits: window.__encre.strokes.filter((x) => !x.deleted).map((x) => x.id).join(','),
      outil: window.__encre.tools.tool,
      couleur: m ? m.slice(1, 4).join(',') : null,
      galerie: window.__encre.galerie().ouvert,
      degrade: window.__encre.degradeGeste().mode,
      toastZ: getComputedStyle(document.getElementById('toast')).zIndex,
      aide: document.getElementById('aide')?.classList.contains('ouvert') === true,
    }
  })
  try {
    await p.waitForFunction(() => window.__encre?.galerie?.().indexVivant === true, null, { timeout: 20000 })
    await choisirOutil(p, 'pinceau')
    await geste(s.cdp, segment(300, 400, 900, 400), { type: 'pen' })
    await dodo(400)
    await choisirOutil(p, 'selection')
    await geste(s.cdp, [[600, 400, 0.5], [600, 400, 0.5]], { type: 'pen' })
    await dodo(400)
    await p.mouse.move(640, 760)
    r.avant = await lire()
    await p.click('#btn-galerie')
    await dodo(500)
    r.ouverte = await lire()
    await p.keyboard.press('Backspace')
    await dodo(250)
    r.suppr = await lire()
    await p.keyboard.press('Meta+z')
    await dodo(300)
    r.annuler = await lire()
    await p.keyboard.press('e')
    await dodo(200)
    r.lettre = await lire()
    await p.keyboard.press('x')
    await dodo(200)
    r.permute = await lire()
    // Fermer par la sortie écrite (le cas 7 la mesure ailleurs), puis le DÉGRADÉ.
    await p.click('#gal-fermer')
    await dodo(300)
    r.fermee = await lire()
    await choisirOutil(p, 'pinceau')
    await p.keyboard.press('g')
    await dodo(300)
    r.degradeAvant = await lire()
    await p.click('#btn-galerie')
    await dodo(500)
    r.degradeOuverte = await lire()
    await p.keyboard.press('Escape')
    await dodo(300)
    r.degradeEchap = await lire()
    if (r.degradeEchap.galerie) {
      // Le témoin : il faut d'autres Échap pour sortir — on les compte.
      let n = 1
      while (n < 4 && (await lire()).galerie) { await p.keyboard.press('Escape'); await dodo(250); n++ }
      r.echapsTemoin = n
    }
    if ((await lire()).degrade !== 'ferme') { await p.keyboard.press('Escape'); await dodo(250) }
    // G7 : « Lire dans l'Aide » depuis la bulle de la Galerie, au clavier.
    await p.click('#btn-galerie')
    await dodo(500)
    await p.evaluate(() => {
      window.__focusBtnGalerie = 0
      document.getElementById('btn-galerie').addEventListener('focus', () => { window.__focusBtnGalerie++ })
    })
    await p.click('#galerie .gal-note .ui-info')
    await dodo(200)
    await p.focus('#gal-bulle .ui-aide-lien')
    await p.keyboard.press('Enter')
    await dodo(400)
    r.aide = { ...(await lire()), focusBtn: await p.evaluate(() => window.__focusBtnGalerie), focus: await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName || '') }
    r.erreurs = s.erreurs.slice(0, 3)
  } catch (e) {
    r.exception = String(e?.message ?? e).split('\n')[0]
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
  return r
}

/** G8-G9 : le refus d'ouverture sous un texte vivant, et Échap sous un vol. */
async function sceneRefus(base) {
  const s = await ouvrir({ base, query: '', w: 1280, h: 800 })
  const p = s.page
  const r = {}
  try {
    await p.waitForFunction(() => window.__encre?.galerie?.().indexVivant === true, null, { timeout: 20000 })
    await p.evaluate(() => window.__encre.texteOps.pretes())
    await appuyerTexte(p)
    await dodo(200)
    await p.evaluate(() => window.__encre.texteOps.ouvrir(640, 520))
    await dodo(100)
    await p.keyboard.press('a')
    await p.keyboard.press('b')
    await dodo(200)
    r.texteAvant = await p.evaluate(() => window.__encre.texte().composition?.texte ?? null)
    await p.click('#btn-galerie')
    await dodo(400)
    r.texte = await p.evaluate(() => ({
      galerie: window.__encre.galerie().ouvert,
      toast: document.getElementById('toast')?.classList.contains('visible') ? document.getElementById('toast').textContent : '',
      texte: window.__encre.texte().composition?.texte ?? null,
    }))
    // Sortir proprement du texte (et de la Galerie si le témoin l'a ouverte).
    if (r.texte.galerie) { await p.click('#gal-fermer'); await dodo(200) }
    await p.evaluate(() => window.__encre.texteOps.poser())
    await dodo(300)
    // G9 : le vol, puis UN Échap dans la même tâche.
    await p.click('#btn-galerie')
    await dodo(500)
    r.vol = await p.evaluate(() => {
      const c = window.__encre.camera
      const galerieAvant = window.__encre.galerie().ouvert
      const lance = c.lancerVol(c.node, c.x + 40000, c.y, c.zoom / 50)
      const volAvant = c.volActif
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      return { galerieAvant, lance, volAvant, galerie: window.__encre.galerie().ouvert }
    })
    r.erreurs = s.erreurs.slice(0, 3)
  } catch (e) {
    r.exception = String(e?.message ?? e).split('\n')[0]
  } finally {
    await Promise.race([s.fermer().catch(() => {}), dodo(10000)])
  }
  return r
}

/** Les verdicts G1-G7 sur une scène (vrai = la garde tient). */
function verdictsGarde(r) {
  if (r.exception) return null
  const a = r.ouverte
  return {
    g1: a.sel > 0 && r.suppr.sel === a.sel && r.suppr.traits === a.traits,
    g2: r.annuler.traits === a.traits && r.annuler.sel === a.sel,
    g3: r.lettre.outil === a.outil,
    g4: r.permute.couleur === a.couleur,
    g5: !r.degradeEchap.galerie && r.degradeEchap.degrade === r.degradeOuverte.degrade,
    g6: r.ouverte.toastZ === '61' && r.fermee.toastZ === '50' && r.avant.toastZ === '50',
    g7: r.aide.aide && !r.aide.galerie && r.aide.focusBtn === 0,
  }
}

const plein = (o) => o !== undefined && o.ouvert && o.rect[0] === 0 && o.rect[1] === 0 && o.rect[2] === o.W && o.rect[3] === o.H

await jouer(`banc:galerie-plein-ecran — ${BASE}${TEMOIN ? ` (témoin ${TEMOIN})` : ''}`, async (j) => {
  if (BASE === '' || /:(5173|4180)\b/.test(BASE)) throw new Error('ENCRE_URL requis, jamais 5173 ni 4180')
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const T = `${w}×${h}`
    const r = await scene(BASE, w, h, j, 'testé')
    if (r.exception) { j.cas(`${T} · exception`, 'aucune', r.exception, false); continue }
    const o = r.ouvre
    j.cas(`${T} · prémisse · au moins deux documents dans la Galerie`, '≥ 2', o.n, o.n >= 2)
    j.cas(`${T} · 1 · la Galerie couvre la fenêtre au pixel, et le focus y entre`, `[0, 0, ${o.W}, ${o.H}] · focus dedans`, JSON.stringify({ rect: o.rect, focus: o.focusDedans }), plein(o) && o.focusDedans)
    j.cas(`${T} · 2 · la sortie est écrite et joignable : « Retour au dessin »`, 'visible, libellé', JSON.stringify(o.sortie), o.sortie !== null && o.sortie.w > 0 && o.sortie.texte === 'Retour au dessin')
    j.cas(`${T} · 3 · vignettes NUES (aucun bord de carte) ; le document ouvert le dit`, '0px partout · « Ouvert · N traits »', JSON.stringify({ bords: [...new Set(o.bords)], courant: o.courant }), o.bords.every((b) => b === '0px') && /Ouvert · \d+ traits/.test(o.courant))
    j.cas(`${T} · 4 · menu « ⋯ » : Ouvrir · Renommer · Dupliquer · Supprimer visibles, focus sur la première ; Échap le referme, la Galerie reste, focus rendu au ⋯`,
      'ouvert · 4 commandes · focus Ouvrir · Échap : menu fermé, Galerie ouverte, focus ⋯', JSON.stringify({ menu: r.menu, echap: r.echap1 }),
      r.menu !== null && r.menu.ouvert && r.menu.visibles.join('|') === 'Ouvrir|Renommer|Dupliquer|Supprimer' && r.menu.focus === 'Ouvrir' && r.echap1 && !r.echap1.menu && r.echap1.galerie && r.echap1.focusPlus)
    j.cas(`${T} · 5 · Tab reste dans la Galerie (12 tabulations)`, '0 sortie', r.tab, r.tab === 0)
    j.cas(`${T} · 6 · le second Échap ferme la Galerie et rend le focus au bouton Galerie`, 'fermée · #btn-galerie', JSON.stringify(r.echap2), !r.echap2.galerie && r.echap2.focus === 'btn-galerie')
    j.cas(`${T} · 7 · « Retour au dessin » ferme la Galerie`, 'fermée', String(!r.retour), r.retour === false)
    j.cas(`${T} · 8 · ⏎ sur la vignette d'un autre document l'OUVRE (bascule faite, Galerie fermée)`, 'courant = la cible · fermée', JSON.stringify(r.ouvrir), r.ouvrir.cible !== null && r.ouvrir.apres === r.ouvrir.cible && r.ouvrir.ferme)
    j.cas(`${T} · aucune erreur de page`, '0', JSON.stringify(r.erreurs), r.erreurs.length === 0)
  }
  {
    const r = await sceneGarde(BASE)
    if (r.exception) j.cas('G · exception', 'aucune', r.exception, false)
    else {
      const v = verdictsGarde(r)
      const T = 'G · 1280×800'
      j.cas(`${T} · prémisse · un trait SÉLECTIONNÉ, la Galerie ouverte par-dessus ; le dégradé ouvert avant la seconde ouverture`,
        'sélection ≥ 1 · Galerie ouverte · dégradé ≠ fermé', JSON.stringify({ sel: r.ouverte.sel, galerie: r.ouverte.galerie, degrade: r.degradeOuverte.degrade, g2: r.degradeOuverte.galerie }),
        r.ouverte.sel > 0 && r.ouverte.galerie && r.degradeOuverte.degrade !== 'ferme' && r.degradeOuverte.galerie)
      j.cas(`${T} · G1 · ⌫ sous la Galerie : la sélection et les traits restent`, `sel ${r.ouverte.sel} · mêmes traits`, JSON.stringify({ sel: r.suppr.sel, memesTraits: r.suppr.traits === r.ouverte.traits }), v.g1)
      j.cas(`${T} · G2 · ⌘Z sous la Galerie : aucun pas annulé`, 'mêmes traits, même sélection', JSON.stringify({ sel: r.annuler.sel, memesTraits: r.annuler.traits === r.ouverte.traits }), v.g2)
      j.cas(`${T} · G3 · la lettre « e » sous la Galerie : l'outil ne change pas`, r.ouverte.outil, r.lettre.outil, v.g3)
      j.cas(`${T} · G4 · « x » sous la Galerie : la couleur ne permute pas`, r.ouverte.couleur, r.permute.couleur, v.g4)
      j.cas(`${T} · G5 · le dégradé ouvert dessous, UN Échap : la Galerie est fermée et le dégradé intact`,
        `fermée · dégradé ${r.degradeOuverte.degrade}`, JSON.stringify({ galerie: r.degradeEchap.galerie, degrade: r.degradeEchap.degrade, echapsPourSortir: r.echapsTemoin ?? 1 }), v.g5)
      j.cas(`${T} · G6 · le toast : 50 au repos, 61 la Galerie ouverte, 50 refermée`, '50 · 61 · 50', `${r.avant.toastZ} · ${r.ouverte.toastZ} · ${r.fermee.toastZ}`, v.g6)
      j.cas(`${T} · G7 · « Lire dans l'Aide » depuis la Galerie : l'Aide ouverte, la Galerie fermée, le focus jamais rendu au bouton Galerie`,
        'Aide · Galerie fermée · 0 focus sur le bouton', JSON.stringify({ aide: r.aide.aide, galerie: r.aide.galerie, focusBtn: r.aide.focusBtn, focus: r.aide.focus }), v.g7)
      j.cas(`${T} · aucune erreur de page`, '0', JSON.stringify(r.erreurs), r.erreurs.length === 0)
    }
  }
  const verdictsRefus = (r) => r.exception ? null : {
    g8: r.texteAvant === 'ab' && !r.texte.galerie && /Terminez votre bloc de texte/.test(r.texte.toast) && r.texte.texte === 'ab',
    g9: r.vol.galerieAvant && r.vol.lance && r.vol.volAvant && !r.vol.galerie,
  }
  {
    const r = await sceneRefus(BASE)
    const T = 'G · 1280×800'
    if (r.exception) j.cas('G8-G9 · exception', 'aucune', r.exception, false)
    else {
      const v = verdictsRefus(r)
      j.cas(`${T} · G8 · un bloc de texte en cours (« ab ») : la Galerie REFUSE de s'ouvrir, le toast le dit, le texte reste « ab »`,
        'fermée · « Terminez votre bloc de texte… » · « ab »', JSON.stringify({ avant: r.texteAvant, ...r.texte }), v.g8)
      j.cas(`${T} · G9 · un vol entre repères sous la Galerie, UN Échap : la Galerie est fermée`,
        'vol lancé et vivant · fermée', JSON.stringify(r.vol), v.g9)
      j.cas(`${T} · G8-G9 · aucune erreur de page`, '0', JSON.stringify(r.erreurs), r.erreurs.length === 0)
    }
    if (TEMOIN_GARDE !== null) {
      const t = await sceneRefus(TEMOIN_GARDE)
      const vt = verdictsRefus(t)
      for (const k of ['g8', 'g9']) {
        j.cas(`contre-preuve · ${k.toUpperCase()} sur le témoin (sans refus ni Échap prioritaire)`, 'doit tomber',
          JSON.stringify(vt === null ? { exception: t.exception } : { [k]: vt[k], texte: t.texte, vol: t.vol }), vt === null || vt[k], { contrePreuve: true })
      }
    }
  }
  if (TEMOIN_GARDE === null) {
    j.nonJoue('contre-preuve · la garde clavier (G1-G6, G8-G9) sur le témoin', 'ENCRE_URL_TEMOIN_GARDE absent')
  } else {
    const t = await sceneGarde(TEMOIN_GARDE)
    const v = verdictsGarde(t)
    const cles = ['g1', 'g2', 'g3', 'g4', 'g5', 'g6']
    if (process.env.ENCRE_URL_TEMOIN_GARDE !== undefined) cles.push('g7')
    for (const k of cles) {
      j.cas(`contre-preuve · ${k.toUpperCase()} sur le témoin (sans la garde clavier)`, 'doit tomber',
        JSON.stringify(v === null ? { exception: t.exception } : { [k]: v[k], echapsPourSortir: t.echapsTemoin ?? null }), v === null || v[k], { contrePreuve: true })
    }
  }
  if (TEMOIN === null) {
    j.nonJoue('contre-preuve · le témoin (ancienne modale) passe 1 et 4', 'ENCRE_URL_TEMOIN absent')
  } else {
    const t = await scene(TEMOIN, 1280, 800, j, 'témoin')
    const ok1 = !t.exception && plein(t.ouvre) && t.ouvre.focusDedans
    const ok4 = !t.exception && t.menu !== null && t.menu?.ouvert
    j.cas('contre-preuve · le témoin (ancienne modale de 880 px) passe le plein écran (1) et le menu « ⋯ » (4)', 'doit tomber',
      JSON.stringify({ rect: t.ouvre?.rect, focus: t.ouvre?.focusDedans, menu: t.menu ?? null, exception: t.exception ?? null }), ok1 || ok4, { contrePreuve: true })
  }
})
