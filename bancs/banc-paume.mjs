/**
 * BANC DE LA PAUME — une main posée sur l'écran ne doit pas ANNULER.
 *
 * ⚠️ CE QU'IL MESURE, et où il le lit. L'oracle est le DOCUMENT : les ENSEMBLES
 * d'ids de `__encre.strokes` avant et après le geste (leçon n°103 — par
 * ensembles, jamais par cardinaux ; « 4 → 4 » peut cacher un trait perdu et un
 * trait né). Aucune lecture de drapeau : ce que Reda perd, ce sont des traits,
 * pas des booléens.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Une paume brève et immobile posée pendant un tracé au STYLET coûtait DEUX
 * traits : celui qu'on traçait (abandon voulu) ET LE PRÉCÉDENT, annulé sans
 * qu'on l'ait demandé. Le deuxième contact appelle `abandonGeste()`, qui remet
 * `gestureActive()` à faux ; au relâché, la garde du tap lisait justement
 * `!gestureActive()` — désarmée par l'étape d'avant. Le tap passait, et
 * `undo()` avec lui.
 *
 * ═══════════════════ CE QUE LE BANC DOIT SÉPARER ═══════════════════
 *
 * Le piège de ce sujet est qu'il n'y a PAS de réjection de paume dans
 * l'ingestion : **le premier doigt d'un tap à deux doigts dessine**. Un banc
 * qui n'exercerait que « un geste était-il actif ? » validerait un correctif
 * qui tue le tap d'annulation lui-même. D'où les deux familles, jouées côte à
 * côte et jamais résumées l'une par l'autre :
 *
 *  - **A, B, C, E, F** — un STYLET trace, une main arrive : elle interrompt,
 *    elle n'annule pas ;
 *  - **D, G** — la main est SEULE : elle annule (2 doigts) ou rétablit
 *    (3 doigts), et ça doit continuer de marcher.
 *
 * Les deux polarités sont des cas DISTINCTS (leçon n°117) : « rien n'a disparu »
 * et « rien n'est né » ne se somment pas.
 *
 * ═══════════════════ POURQUOI IL N'UTILISE PAS `ouvrir()` ═══════════════════
 *
 * `harnais.ouvrir` ne demande pas de contexte TACTILE, et sans `hasTouch` Chrome
 * ne fabrique aucun `PointerEvent` de type `touch` : le banc mesurerait un écran
 * qui n'existe pas. Le lanceur est donc local — et seulement lui : le journal,
 * la discipline de contre-preuve et `jouer` restent ceux du harnais.
 *
 * ⚠️ Rien de ce banc n'est reproductible sur le matériel de Reda (MacBook Air
 * sans écran tactile, Wacom sans contacts `touch`). Il parle d'un iPad ou d'un
 * PC convertible, et c'est précisément pour ça qu'il doit exister : personne ne
 * le trouvera à la main.
 */

import { chromium } from 'playwright-core'

import { frame, jouer } from './harnais.mjs'

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance : sans lui le banc écrirait dans
 * l'IndexedDB du document de Reda. */
const SEMIS = '?seed=1'
/** Traits du semis, tous très loin de la zone du banc. */
const TRAITS_SEMIS = 1
/** Traits STYLET posés et TERMINÉS avant chaque cas. C'est le dernier d'entre
 * eux que l'undo parasite emportait. */
const POSES = 3
/** Seuil du tap, en ms (`seuilTapMs`, `src/gestes.ts`) — un contact plus long
 * n'est plus un tap. Le banc joue DE PART ET D'AUTRE. */
const SEUIL_TAP_MS = 350

/* ─────────────────────────────── outillage ─────────────────────────────── */

/** Ouvre un contexte RÉELLEMENT tactile. `hasTouch` est ce qui fait naître les
 * `PointerEvent` de type `touch` à partir des `Input.dispatchTouchEvent`. */
async function ouvrirTactile(nav) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true })
  const page = await ctx.newPage()
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(String(e)))
  await page.goto(BASE + SEMIS, { waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  const cdp = await ctx.newCDPSession(page)
  return { ctx, page, cdp, erreurs }
}

/** Les contacts, par CDP. `touchPoints` doit porter TOUS les contacts encore
 * posés, pas seulement celui qui change — c'est le contrat du protocole. */
const contacts = (cdp, type, pts) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p[0], y: p[1], id: p[2] })) })

/** Le stylet, par CDP : un VRAI `pointerType: 'pen'`, pas un événement
 * fabriqué en page (qui échouerait sur `setPointerCapture` et ne prouverait
 * rien du chemin réel). */
const stylet = (cdp, type, x, y) =>
  cdp.send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons: type === 'mouseReleased' ? 0 : 1,
    clickCount: 1,
    pointerType: 'pen',
    force: 0.7,
  })

/** LE DOCUMENT, et rien d'autre : les ids VIVANTS, plus l'état d'historique
 * (c'est lui qui distingue « annulé » de « jamais né »). */
const doc = (page) =>
  page.evaluate(() => {
    const E = window.__encre
    return {
      vivants: E.strokes.filter((s) => !s.deleted).map((s) => s.id),
      undo: E.history.canUndo(),
      redo: E.history.canRedo(),
      pose: { x: +E.camera.tx.toFixed(1), y: +E.camera.ty.toFixed(1), z: +E.camera.tzoom.toFixed(3) },
    }
  })

/** Trois traits STYLET, posés ET terminés. */
async function poserTrois(page, cdp) {
  for (let k = 0; k < POSES; k++) {
    await stylet(cdp, 'mousePressed', 300, 250 + k * 60)
    for (let i = 1; i <= 8; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 250 + k * 60)
    await stylet(cdp, 'mouseReleased', 780, 250 + k * 60)
    await frame(page, 3)
  }
}

/** Un tracé stylet LAISSÉ EN COURS (la moitié du geste), puis sa fin. */
const styletEnCours = async (page, cdp) => {
  await stylet(cdp, 'mousePressed', 300, 550)
  for (let i = 1; i <= 5; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 550)
}
const finirStylet = async (page, cdp) => {
  for (let i = 6; i <= 10; i++) await stylet(cdp, 'mouseMoved', 300 + i * 60, 550)
  await stylet(cdp, 'mouseReleased', 900, 550)
}

/**
 * UN SCÉNARIO : contexte neuf, trois traits posés, puis le geste. Rend le
 * document AVANT et APRÈS, plus les ensembles dérivés.
 *
 * Contexte NEUF par scénario, et pas un `recharger()` : la `Map` de contacts de
 * `nav.ts` n'est pas purgée au rechargement (fuite connue), donc un cas laisserait
 * ses doigts fantômes au suivant — et c'est exactement l'état que le correctif
 * traite. Un banc qui le laisserait fuiter mesurerait ses propres restes.
 */
async function scenario(nav, prealable, geste) {
  const { ctx, page, cdp, erreurs } = await ouvrirTactile(nav)
  try {
    await frame(page, 6)
    await poserTrois(page, cdp)
    if (prealable) await prealable({ page, cdp })
    const avant = await doc(page)
    await geste({ page, cdp, attendre: (ms) => page.waitForTimeout(ms) })
    await frame(page, 10)
    const apres = await doc(page)
    return {
      avant,
      apres,
      perdus: avant.vivants.filter((i) => !apres.vivants.includes(i)),
      nes: apres.vivants.filter((i) => !avant.vivants.includes(i)),
      erreurs,
    }
  } finally {
    await ctx.close()
  }
}

/** La main : deux contacts posés puis levés, avec la durée et le glissement en
 * paramètres — ce sont EUX qui séparent les variantes. */
async function main2Doigts(h, { ms = 0, glisse = false, ids = [11, 12] } = {}) {
  // Des ids DISTINCTS pour une seconde main : réutiliser les mêmes ferait
  // fusionner les deux appuis en un seul du point de vue du navigateur, et le
  // cas H ne poserait jamais sa deuxième paume.
  await contacts(h.cdp, 'touchStart', [[200, 700, ids[0]]])
  await contacts(h.cdp, 'touchStart', [[200, 700, ids[0]], [260, 720, ids[1]]])
  if (glisse) {
    for (let i = 1; i <= 6; i++) {
      await contacts(h.cdp, 'touchMove', [[200 + i * 8, 700 + i * 4, ids[0]], [260 + i * 8, 720 + i * 4, ids[1]]])
    }
    await contacts(h.cdp, 'touchEnd', [[308, 744, ids[0]]])
    await contacts(h.cdp, 'touchEnd', [[248, 724, ids[1]]])
    return
  }
  if (ms > 0) await h.attendre(ms)
  else await frame(h.page, 2)
  await contacts(h.cdp, 'touchEnd', [[260, 720, ids[1]]])
  await contacts(h.cdp, 'touchEnd', [[200, 700, ids[0]]])
}

/** La main à TROIS doigts — le JUMEAU (leçon n°105) : même chaîne, même
 * dispatch, autre action (rétablir). */
async function main3Doigts(h) {
  await contacts(h.cdp, 'touchStart', [[200, 700, 11]])
  await contacts(h.cdp, 'touchStart', [[200, 700, 11], [260, 720, 12]])
  await contacts(h.cdp, 'touchStart', [[200, 700, 11], [260, 720, 12], [320, 740, 13]])
  await frame(h.page, 2)
  await contacts(h.cdp, 'touchEnd', [[320, 740, 13]])
  await contacts(h.cdp, 'touchEnd', [[260, 720, 12]])
  await contacts(h.cdp, 'touchEnd', [[200, 700, 11]])
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE LA PAUME — une main posée ne doit pas ANNULER', async (j) => {
  const nav = await chromium.launch({ executablePath: CHROME, headless: true })
  try {
    /* ══ 0. PRÉMISSE — le contexte est réellement tactile, la scène est celle
          que les cas croient avoir ══ */
    {
      const { ctx, page, cdp } = await ouvrirTactile(nav)
      const tactile = await page.evaluate(() => ({
        max: navigator.maxTouchPoints,
        ontouchstart: 'ontouchstart' in window,
      }))
      await frame(page, 6)
      await poserTrois(page, cdp)
      const d = await doc(page)
      j.cas(
        'prémisse · le contexte est TACTILE et la scène porte 3 traits stylet TERMINÉS',
        `ontouchstart présent · ${TRAITS_SEMIS + POSES} traits vivants · undo disponible`,
        `ontouchstart ${tactile.ontouchstart} · maxTouchPoints ${tactile.max} · ${d.vivants.length} vivants ${JSON.stringify(d.vivants)} · undo ${d.undo}`,
        tactile.ontouchstart === true && d.vivants.length === TRAITS_SEMIS + POSES && d.undo === true,
      )
      await ctx.close()
    }

    /* ══ A — LA PAUME BRÈVE ET IMMOBILE : le cas qui coûtait deux traits ══ */
    const a = await scenario(nav, null, async (h) => {
      await styletEnCours(h.page, h.cdp)
      await main2Doigts(h, { ms: 0 })
      await finirStylet(h.page, h.cdp)
    })
    j.cas(
      `A · paume brève (< ${SEUIL_TAP_MS} ms) et immobile pendant un tracé stylet : les traits DÉJÀ POSÉS survivent`,
      'aucun id vivant ne disparaît',
      a.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(a.perdus)}`,
      a.perdus.length === 0,
    )
    j.cas(
      'A · le tracé EN COURS est bien abandonné',
      'aucun id neuf',
      a.nes.length === 0 ? 'aucun né' : `nés ${JSON.stringify(a.nes)}`,
      a.nes.length === 0,
    )

    /* ══ H — LA DEUXIÈME PAUME : le défaut que A ne voyait pas ══ */
    // Trouvé par la garde adverse. Après la première paume, `abandonGeste()` a
    // remis `gesturePointer` à −1 : le stylet, POURTANT TOUJOURS POSÉ, ne possède
    // plus rien, et le premier doigt de la paume suivante devient légitimement
    // porteur. Le discriminant de PROPRIÉTÉ ne pouvait pas voir ça — il fallait
    // la PRÉSENCE du stylet. Mesuré sur `79be8ec` : deux traits perdus.
    const h = await scenario(nav, null, async (x) => {
      await styletEnCours(x.page, x.cdp)
      await main2Doigts(x, { ms: 0 })
      await frame(x.page, 4)
      await main2Doigts(x, { ms: 0, ids: [13, 14] }) // la paume se REPOSE
      await finirStylet(x.page, x.cdp)
    })
    j.cas(
      'H · DEUX paumes successives pendant le MÊME tracé stylet : les traits déjà posés survivent',
      'aucun id vivant ne disparaît',
      h.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(h.perdus)}`,
      h.perdus.length === 0,
    )
    j.cas(
      'H · et le tracé en cours reste abandonné',
      'aucun id neuf',
      `nés ${JSON.stringify(h.nes)}`,
      h.nes.length === 0,
    )

    /* ══ B — LA PAUME POSÉE LONGTEMPS : au-delà du seuil, ce n'est plus un tap ══ */
    const b = await scenario(nav, null, async (h) => {
      await styletEnCours(h.page, h.cdp)
      await main2Doigts(h, { ms: SEUIL_TAP_MS + 250 })
      await finirStylet(h.page, h.cdp)
    })
    j.cas(
      `B · paume posée ${SEUIL_TAP_MS + 250} ms : les traits déjà posés survivent`,
      'aucun id vivant ne disparaît',
      b.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(b.perdus)}`,
      b.perdus.length === 0,
    )
    j.cas('B · le tracé en cours est abandonné', 'aucun id neuf', `nés ${JSON.stringify(b.nes)}`, b.nes.length === 0)

    /* ══ C — LA PAUME QUI GLISSE : c'est un pan, et il doit paner ══ */
    const c = await scenario(nav, null, async (h) => {
      await styletEnCours(h.page, h.cdp)
      await main2Doigts(h, { glisse: true })
      await finirStylet(h.page, h.cdp)
    })
    j.cas(
      'C · paume qui glisse : les traits déjà posés survivent',
      'aucun id vivant ne disparaît',
      c.perdus.length === 0 ? 'aucun perdu' : `PERDUS ${JSON.stringify(c.perdus)}`,
      c.perdus.length === 0,
    )
    // ⚠️ ASSERTION RESSERRÉE (garde adverse, constat parqué n°4) : « la pose a
    // changé » passait sous n'importe quel changement, un zoom parasite compris
    // (leçon n°109). Le pan est un DÉPLACEMENT, il a donc un SENS et un ORDRE DE
    // GRANDEUR : les deux doigts vont vers le bas-droite d'environ 48 px écran,
    // et la caméra suit en sens inverse. Le zoom, lui, ne doit pas bouger d'un
    // iota — un pincement pur n'a pas eu lieu.
    const dx = c.apres.pose.x - c.avant.pose.x
    const dy = c.apres.pose.y - c.avant.pose.y
    j.cas(
      'C · paume qui glisse : la vue PANE dans le SENS du geste, et le zoom ne bouge pas',
      'x et y reculent de 20 à 200 px (les doigts vont vers le bas-droite), zoom inchangé',
      `Δx ${dx.toFixed(1)} · Δy ${dy.toFixed(1)} · zoom ${c.avant.pose.z} → ${c.apres.pose.z}`,
      dx <= -20 && dx >= -200 && dy <= -20 && dy >= -200 && c.apres.pose.z === c.avant.pose.z,
    )

    /* ══ D — LA MAIN SEULE : le tap à deux doigts ANNULE, et doit continuer ══ */
    const d = await scenario(nav, null, async (h) => {
      await main2Doigts(h, { ms: 0 })
    })
    j.cas(
      'D · tap à deux doigts SANS tracé en cours : il ANNULE (geste voulu, non-régression)',
      'exactement 1 trait retiré, et le redo devient disponible',
      `perdus ${JSON.stringify(d.perdus)} · redo ${d.avant.redo} → ${d.apres.redo}`,
      d.perdus.length === 1 && d.apres.redo === true,
    )

    /* ══ E — UN SEUL CONTACT : l'intrus est refusé, le trait vit ══ */
    const e = await scenario(nav, null, async (h) => {
      await styletEnCours(h.page, h.cdp)
      await contacts(h.cdp, 'touchStart', [[200, 700, 21]])
      await h.attendre(400)
      await contacts(h.cdp, 'touchEnd', [[200, 700, 21]])
      await finirStylet(h.page, h.cdp)
    })
    j.cas(
      'E · UN SEUL contact pendant le tracé : le trait est POSÉ',
      'exactement 1 id neuf',
      `nés ${JSON.stringify(e.nes)}`,
      e.nes.length === 1,
    )
    j.cas(
      'E · UN SEUL contact : rien n’est perdu',
      'aucun id vivant ne disparaît',
      `perdus ${JSON.stringify(e.perdus)}`,
      e.perdus.length === 0,
    )

    /* ══ F — LE JUMEAU (n°105) : trois doigts pendant un tracé ne RÉTABLISSENT
          pas. Même chaîne, même dispatch, autre action. ══ */
    const f = await scenario(
      nav,
      async ({ page }) => {
        // Un redo DOIT être disponible, sinon le cas ne peut rien prouver : il
        // rendrait « rien n'est revenu » sur un ensemble vide (leçon n°101).
        await page.keyboard.press('Meta+z')
        await frame(page, 6)
      },
      async (h) => {
        await styletEnCours(h.page, h.cdp)
        await main3Doigts(h)
        await finirStylet(h.page, h.cdp)
      },
    )
    j.cas(
      'F · prémisse du jumeau · un redo était bien ARMÉ avant le geste',
      'redo disponible',
      `redo ${f.avant.redo} · vivants ${JSON.stringify(f.avant.vivants)}`,
      f.avant.redo === true,
    )
    j.cas(
      'F · tap à trois doigts pendant un tracé stylet : il ne RÉTABLIT pas',
      'aucun id neuf, et le redo reste disponible',
      `nés ${JSON.stringify(f.nes)} · redo ${f.avant.redo} → ${f.apres.redo}`,
      f.nes.length === 0 && f.apres.redo === true,
    )

    /* ══ G — LE JUMEAU, MAIN SEULE : le tap à trois doigts RÉTABLIT ══ */
    const g = await scenario(
      nav,
      async ({ page }) => {
        await page.keyboard.press('Meta+z')
        await frame(page, 6)
      },
      async (h) => {
        await main3Doigts(h)
      },
    )
    j.cas(
      'G · tap à trois doigts SANS tracé : il RÉTABLIT (geste voulu, non-régression)',
      'exactement 1 id revient et le redo se vide',
      `nés ${JSON.stringify(g.nes)} · redo ${g.avant.redo} → ${g.apres.redo}`,
      g.nes.length === 1 && g.apres.redo === false,
    )

    /* ══ CONTRE-PREUVES — le banc sait-il voir les DEUX sens ? ══ */

    // n°1 : la même assertion que A, jouée sur le cas où l'annulation est
    // VOULUE. Si elle passait là aussi, c'est que l'instrument ne mesure pas
    // « un trait a disparu » mais autre chose. Elle est PERMANENTE : le tap à
    // deux doigts restera un geste d'annulation (leçon n°104 — une contre-preuve
    // adossée à une fonctionnalité ne meurt pas).
    j.cas(
      'contre-preuve n°1 · les traits déjà posés survivent à un tap à deux doigts',
      'aucun id vivant ne disparaît, dans le cas D',
      `perdus ${JSON.stringify(d.perdus)}`,
      d.perdus.length === 0,
      { contrePreuve: true },
    )

    // n°2 : le jumeau, dans l'autre sens. Si « rien n'est revenu » passait sur
    // G, le cas F ne prouverait rien — il rendrait vrai sur un geste qui ne
    // rétablit jamais.
    j.cas(
      'contre-preuve n°2 · le tap à trois doigts ne rétablit rien',
      'aucun id neuf, dans le cas G',
      `nés ${JSON.stringify(g.nes)}`,
      g.nes.length === 0,
      { contrePreuve: true },
    )

    // n°3 : l'instrument voit-il un trait NON POSÉ ? Sur E, le trait EST posé —
    // si « aucun id neuf » y passait, tous les cas « le tracé est abandonné »
    // (A, B, F) seraient vrais par construction et ne prouveraient rien.
    j.cas(
      'contre-preuve n°3 · un tracé stylet mené à son terme ne pose rien',
      'aucun id neuf, dans le cas E',
      `nés ${JSON.stringify(e.nes)}`,
      e.nes.length === 0,
      { contrePreuve: true },
    )

    /* ══ LES ERREURS DE PAGE ══ */
    const toutes = [...a.erreurs, ...h.erreurs, ...b.erreurs, ...c.erreurs, ...d.erreurs, ...e.erreurs, ...f.erreurs, ...g.erreurs]
    j.cas(
      'aucune erreur de page sur les huit scénarios',
      '0 pageerror',
      toutes.length === 0 ? '0' : toutes.slice(0, 3).join(' | '),
      toutes.length === 0,
    )
  } finally {
    await nav.close()
  }
})
