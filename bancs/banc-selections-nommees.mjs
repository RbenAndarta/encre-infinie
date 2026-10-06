/**
 * BANC DES SÉLECTIONS NOMMÉES (tas 2, A19).
 *
 * CE QU'IL PROUVE. Une zone enregistrée est un POLYGONE, pas une liste d'ids :
 * elle survit au disque avec le même nombre de sommets, elle se rappelle d'un
 * clic, et — la propriété qui la distingue — elle attrape ce qui se trouve dans
 * son contour MAINTENANT, un trait ajouté depuis compris. Il prouve aussi que
 * la relecture d'une méta abîmée rend des AVERTISSEMENTS et jamais une
 * exception (cinq régimes), et qu'une zone dont le référentiel a bougé se
 * REFUSE en le disant.
 *
 * ⚠️ IL TOURNE SANS `?seed=` — la persistance y est coupée, et un banc de
 * persistance joué sous `?seed=` mesurerait le vide en étant vert. Le contexte
 * Playwright fournit une IndexedDB VIERGE et ÉPHÉMÈRE : le document de Reda,
 * qui vit dans son profil Chrome, n'est jamais touché. Technique reprise du
 * second `jouer` de `banc-api.mjs`, de `banc-pannes-persistance` et de
 * `banc-secours`.
 *
 * OÙ IL LIT. Trois instruments, jamais un seul :
 *   • le MODÈLE des zones (`__encre.zones()`), qui vit dans `selections.ts` —
 *     jamais le DOM, qui n'en est que le reflet (leçon n°48) ;
 *   • le DOCUMENT (`__encre.selectionIds()`), qui dit quels traits sont pris ;
 *   • le DOM du menu « Plus ⋯ », parce que c'est ce que Reda VOIT et que le
 *     câblage d'un bouton se prouve en le cliquant, jamais en appelant la
 *     fonction qu'il appelle (leçon n°93, motif de `banc-secours`).
 */

import { reglerBarrePreference } from './prefs-pilote.mjs'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { frame, geste, jouer, ouvrir } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'

/** Débounce de `persist` (`persist.ts`), en ms. On attend toujours plus que lui
 * avant de conclure sur le disque : conclure plus tôt mesurerait le minuteur. */
const DEBOUNCE_MS = 800

/**
 * LE MODÈLE D'ÉCHANTILLONNAGE, ET IL EST SOURCÉ DANS LE DÉPÔT (ruling 11).
 *
 * Un sommet de lasso = un `pointermove` (`main.ts`, la branche `lassoActive`
 * pousse `e.clientX/Y` sans seuil ni décimation). Le nombre de sommets d'un
 * lasso à main levée est donc « périmètre ÷ distance parcourue entre deux
 * échantillons », et les deux facteurs sont déjà écrits ailleurs :
 *   • stylet de référence 240 Hz — `HZ_REF`, `src/stabilize.ts:508` ;
 *   • vitesse de main — le calibrage de `VITESSE_REF`, `src/dynamics.ts:105` :
 *     « un tracé posé couvre ~200-600 px en 300-600 ms, soit 0,3 à 2 px/ms ».
 * D'où 1,25 px/sommet (main lente), 4,17 (ordinaire) et 8,33 (geste lancé).
 * UNITÉ : PIXEL ÉCRAN — c'est celle de `lassoPts`, et la seule qui ait un sens
 * pour une main.
 */
const PAS_LENT = 1000 / 240 * 0.3
const PAS_ORDINAIRE = 1000 / 240 * 1.0
const PAS_RAPIDE = 1000 / 240 * 2.0
/** Le plafond de `src/selections.ts` — recopié ici parce qu'un banc ne peut pas
 * importer un module TypeScript ; s'il change là-bas, ce cas-ci le dira. */
const SOMMETS_MAX = 512

/**
 * L'INSTRUMENT DE LA PREUVE I4 — LA TABLE GOUVERNE-T-ELLE VRAIMENT ?
 *
 * Ce que le banc ne peut PAS faire : ajouter une cinquième clef à
 * `CLES_META_API` et rejouer l'application, ce qui demanderait de recompiler
 * pendant la mesure. Ce qu'il peut faire, et qui garde exactement la régression
 * qu'on craint : vérifier qu'AUCUN des sites du chemin `.encre` ne RECOPIE la
 * liste des clefs. Une clef recopiée quelque part, c'est un site que la table
 * ne gouverne pas — c'est-à-dire le constat I4 exactement, et il ne se voit ni
 * à `tsc` ni à l'écran (les six sites d'origine étaient tous verts).
 *
 * L'oracle : le nombre de fois où un nom de clef apparaît comme LITTÉRAL de
 * code (`'objets'`, `"selections"`, `selections:` en tête de champ) dans les
 * fichiers du chemin, commentaires et docstrings retirés. `src/metas.ts` est le
 * seul à avoir le droit de les écrire — c'est sa raison d'être.
 */
/** Lit un fichier de `src/`, ou rend `null` s'il n'existe pas. Un banc joué
 * contre un arbre où `src/metas.ts` n'existe pas encore doit le DIRE et
 * continuer, pas mourir : c'est ce cas-là qui prouve le RED. */
const lireSrc = (f) => {
  try {
    return readFileSync(fileURLToPath(new URL(`../src/${f}`, import.meta.url)), 'utf8')
  } catch {
    return null
  }
}
/** Retire les commentaires (bloc et ligne) : un nom de clef cité dans une
 * docstring n'est pas une énumération, et le confondre ferait rougir le banc
 * pour de la prose. */
const sansCommentaires = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
/** Combien de fois ce fichier ÉNUMÈRE les clefs de la table, en code. */
const enumereLesClefs = (fichier, texte) => {
  const code = sansCommentaires(texte)
  const par = {}
  let total = 0
  for (const cle of ['objets', 'style', 'promptCanevas', 'selections']) {
    const n = (code.match(new RegExp(`['"\`]${cle}['"\`]|\\b${cle}\\s*[?]?\\s*:`, 'g')) ?? []).length
    if (n > 0) par[cle] = n
    total += n
  }
  return { fichier, total, par }
}

/* ───────────────────────── géométrie des gestes ───────────────────────── */

/** Rééchantillonne une polyligne fermée à un pas CONSTANT — c'est ce que fait
 * une main à vitesse constante devant un appareil à cadence constante. Rend
 * aussi le périmètre mesuré, qui est la grandeur qu'on rapporte. */
function reechantillonner(dense, pas) {
  let perimetre = 0
  const cum = [0]
  for (let i = 1; i < dense.length; i++) {
    perimetre += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1])
    cum.push(perimetre)
  }
  const out = []
  let k = 1
  for (let d = 0; d < perimetre; d += pas) {
    while (k < cum.length - 1 && cum[k] < d) k++
    const t = (d - cum[k - 1]) / Math.max(1e-9, cum[k] - cum[k - 1])
    out.push([
      dense[k - 1][0] + (dense[k][0] - dense[k - 1][0]) * t,
      dense[k - 1][1] + (dense[k][1] - dense[k - 1][1]) * t,
    ])
  }
  return { pts: out, perimetre }
}

function ellipseDense(cx, cy, a, b, n = 4000) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * Math.PI * 2
    out.push([cx + a * Math.cos(u), cy + b * Math.sin(u)])
  }
  return out
}

/** Un tracé quasi RECTILIGNE, avec juste assez de tremblement pour ne pas être
 * une droite parfaite : le geste qui fait chuter `simplifier` à deux sommets. */
function ligneDense(x0, y0, x1, y1, tremble, n = 4000) {
  const out = []
  for (let i = 0; i <= n; i++) {
    const u = i / n
    out.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * 37) * tremble])
  }
  return out
}

function rectDense(x0, y0, x1, y1, n = 1000) {
  const coins = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]
  const out = []
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < n; i++) {
      const t = i / n
      out.push([
        coins[c][0] + (coins[c + 1][0] - coins[c][0]) * t,
        coins[c][1] + (coins[c + 1][1] - coins[c][1]) * t,
      ])
    }
  }
  out.push([x0, y0])
  return out
}

/* ───────────────────────── sondes ───────────────────────── */

const zones = (page) => page.evaluate(() => window.__encre.zones())
const frontiere = (page) => page.evaluate(() => window.__encre.frontiere())
const selection = (page) => page.evaluate(() => window.__encre.selectionIds())
const traitsVivants = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))

/** Les rangées TELLES QUE REDA LES VOIT — le DOM, pas le modèle. */
const rangees = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('sel-zones')
    if (el === null) return null
    return Array.from(el.querySelectorAll('button')).map((b) => b.textContent ?? '')
  })

/** Visible AU SENS DE CHROME (`checkVisibility`) : une classe posée que rien
 * n'affiche est une intention, pas un indicateur (leçon n°83). */
const visibleReel = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    return el !== null && el.checkVisibility()
  }, sel)

/** VIDE le bandeau avant de mesurer un refus : un toast précédent encore
 * affiché ferait lire à `toastVu` le message d'un autre geste. On remet
 * l'instrument à zéro, on ne l'aide pas à répondre. */
const viderToast = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    if (el !== null) el.textContent = ''
  })

const toastVu = (page) =>
  page.evaluate(() => {
    const el = document.getElementById('toast')
    return el === null ? '' : (el.textContent ?? '')
  })

/** Remplace `window.prompt` — le bouton « Zone… » en dépend, et un banc ne peut
 * pas répondre à une boîte native. Le CÂBLAGE reste celui de production : on
 * clique le vrai bouton. */
const repondrePrompt = (page, reponse) =>
  page.evaluate((r) => {
    window.prompt = () => r
  }, reponse)

async function rechargerPage(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, {
    timeout: 20000,
  })
  await frame(page, 3)
}

/**
 * ÉCRIT LA MÉTA `selections` DIRECTEMENT SUR LE DISQUE, sans passer par une
 * porte de l'application. C'est ce à quoi ressemble une méta abîmée pour de
 * vrai — un `.encre` d'une version future, un appel d'API mal formé, un
 * enregistrement tronqué — et c'est le seul instrument qui ne suppose pas que
 * l'app sait déjà écrire ce qu'on veut lui faire relire.
 */
const ecrireMetaDisque = (page, base, valeur) =>
  page.evaluate(
    ({ b, v }) =>
      new Promise((res, rej) => {
        const req = indexedDB.open(b)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction(['meta'], 'readwrite')
          const st = tx.objectStore('meta')
          if (v === undefined) st.delete('selections')
          else st.put(v, 'selections')
          tx.oncomplete = () => {
            db.close()
            res(true)
          }
          tx.onerror = () => {
            db.close()
            rej(new Error('transaction refusée'))
          }
        }
        req.onerror = () => rej(new Error('base illisible'))
      }),
    { b: base, v: valeur },
  )

/** Écrit la méta `selections` telle quelle, recharge, et rend ce que la
 * relecture défensive a produit : la liste retenue ET les avertissements
 * console. C'est l'instrument des cinq régimes. */
async function relireMeta(page, base, valeur) {
  // La file débouncée d'abord : une écriture en vol écraserait le sabotage.
  await page.evaluate(() => window.__encre.flushEcritures())
  await page.waitForTimeout(DEBOUNCE_MS + 200)
  await ecrireMetaDisque(page, base, valeur)
  const av = []
  const onMsg = (m) => {
    const t = m.text()
    if (t.includes('[encre] zones')) av.push(t)
  }
  page.on('console', onMsg)
  await rechargerPage(page)
  await page.waitForTimeout(300)
  page.off('console', onMsg)
  return { zones: await zones(page), av }
}

/**
 * BASCULE LA PRÉFÉRENCE DE BARRE par le vrai réglage du hub.
 *
 * Même séquence de clics que `banc-deux-barres.mjs:182` — quatre clics sur des
 * ids, pas un algorithme recopié. La factoriser dans `pilote.mjs` toucherait un
 * banc hors du périmètre de cette tranche ; la dette est petite et nommée.
 */
async function reglerPreferenceBarre(page, choix) {
  await reglerBarrePreference(page, choix)
  await page.waitForTimeout(160)
  await page.click('#btn-actions')
  await page.waitForTimeout(160)
  await frame(page, 2)
  return page.evaluate((c) => document.getElementById('selection-bar').dataset.barres === c, choix)
}

/** Ouvre le menu « Plus ⋯ » s'il ne l'est pas déjà. */
async function ouvrirPlus(page) {
  const estOuvert = () => page.evaluate(() => {
    const el = document.getElementById('sel-plus')
    // La pose peut laisser un rectangle sur une coquille fermée. Le jeton
    // d'ouverture ET la visibilité rendue doivent qualifier cette prémisse.
    if (el === null || !el.classList.contains('ouvert')) return false
    for (let a = el; a !== null; a = a.parentElement) {
      const css = getComputedStyle(a)
      if (a.hidden || css.display === 'none' || css.visibility === 'hidden' || Number(css.opacity) === 0) return false
    }
    const r = el.getBoundingClientRect()
    return el.getClientRects().length > 0 && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight
  })
  if (await estOuvert()) return
  await page.click('#btn-sel-plus')
  await page.waitForTimeout(160)
  if (!(await estOuvert())) throw new Error('prémisse : le vrai clic sur Plus n’a pas ouvert un menu visible')
}

await jouer('BANC — les zones NOMMÉES : un contour persisté, rejoué, et qui suit le document', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: '' })
  /**
   * REMISE À ZÉRO — le DOUBLE Échap de ce banc, plus la réaffirmation de
   * l'outil.
   *
   * ⚠️ DEPUIS LA T7, LE SECOND ÉCHAP QUITTE L'OUTIL DE SÉLECTION (la sortie que
   * Reda réclamait, arbitrage 2.2.3) : le premier défait la sélection, le
   * second n'a plus rien à défaire et rend la pointe. Les lassos qui suivaient
   * DESSINAIENT alors au lieu de tracer une frontière — mesuré « 0 sommets »
   * là où le cas en attend plus de 512, puis « Plus ⋯ » injoignable. C'est la
   * leçon n°145 rejouée : une règle d'interface a changé sous un banc vert.
   *
   * `choisirOutil` vérifie l'état ATTEINT avant de cliquer (leçon n°83) :
   * l'outil resté en place ne peut donc pas être refermé par cet appel.
   */
  const reinitSelection = async () => {
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await frame(page, 2)
    await choisirOutil(page, 'lasso')
  }
  try {
    /* ══ 1. PRÉMISSE — la persistance est VIVANTE dans cet onglet ══ */
    const ecr = await page.evaluate(() => window.__encre.ecriture())
    j.cas(
      'prémisse · cet onglet DÉTIENT le verrou d’écriture (sans quoi tout ce qui suit serait vert sur un document qui ne s’écrit pas)',
      'enabled = true, verrou = true, base nommée',
      `enabled ${ecr.enabled} · verrou ${ecr.verrou} · base ${ecr.base}`,
      ecr.enabled === true && ecr.verrou === true && typeof ecr.base === 'string' && ecr.base.length > 0,
    )
    const vide = await zones(page)
    j.cas(
      'prémisse · aucune zone au départ (sans quoi les oracles ci-dessous ne prouveraient rien)',
      '0 zone',
      `${vide.length} zone(s)`,
      vide.length === 0,
    )

    /* ══ 1bis. I4 — LA TABLE GOUVERNE LE CHEMIN `.encre`, ET RIEN NE LA RECOPIE ══
     * Les six sites du constat I4 étaient verts au typecheck comme à l'écran :
     * la seule façon de garder cette classe-là est de compter les copies. */
    const codeEncre = enumereLesClefs('encre.ts', lireSrc('encre.ts') ?? '')
    const codePersist = enumereLesClefs('persist.ts', lireSrc('persist.ts') ?? '')
    j.cas(
      'I4 · `encre.ts` et `persist.ts` n’ÉNUMÈRENT plus une seule clef de méta : les deux `spread`, `CONNUS` et les deux interfaces dérivent tous de `CLES_META_API`',
      '0 littéral de clef dans le code des deux fichiers',
      `encre.ts ${codeEncre.total} ${JSON.stringify(codeEncre.par)} · persist.ts ${codePersist.total} ${JSON.stringify(codePersist.par)}`,
      codeEncre.total === 0 && codePersist.total === 0,
    )
    const codeMain = enumereLesClefs('main.ts', lireSrc('main.ts') ?? '')
    j.cas(
      'I4 · `main.ts` ne nomme plus qu’UNE clef, et seulement là où le comportement est PROPRE à elle (`markMetaApi(\'selections\')` et la branche de rechargement d’`ecrireMeta`) — `documentPourEncre` et les deux remplacements bouclent sur la table',
      'aucune mention d’`objets`, `style` ni `promptCanevas` · au plus 2 mentions de `selections`',
      `${codeMain.total} littéral(aux) ${JSON.stringify(codeMain.par)}`,
      codeMain.par.objets === undefined &&
        codeMain.par.style === undefined &&
        codeMain.par.promptCanevas === undefined &&
        (codeMain.par.selections ?? 0) <= 2,
    )
    const texteMetas = lireSrc('metas.ts')
    const codeMetas = enumereLesClefs('metas.ts', texteMetas ?? '')
    j.cas(
      'I4 · … et la table elle-même les porte TOUTES : c’est le seul fichier qui a le droit de les écrire, et une cinquième clef s’ajoute là et nulle part ailleurs',
      'les 4 clefs, une fois chacune, dans `src/metas.ts`',
      texteMetas === null
        ? '`src/metas.ts` ABSENT — la table n’a pas été sortie'
        : `${codeMetas.total} littéral(aux) ${JSON.stringify(codeMetas.par)}`,
      codeMetas.total === 4 &&
        ['objets', 'style', 'promptCanevas', 'selections'].every((c) => codeMetas.par[c] === 1),
    )

    /* ══ 2. MESURE — combien de sommets fait un lasso à main levée ? ══
     * Trois gestes JOUÉS par le vrai chemin (CDP → pointermove → lassoPts →
     * selLassoWorld), chacun rééchantillonné au pas du modèle sourcé ci-dessus.
     * Ce que la mesure établit et qu'aucun raisonnement ne remplace : l'app
     * retient UN sommet par événement, sans décimation — donc le compte suit le
     * périmètre et la vitesse de main, et le plafond peut être comparé à eux. */
    await choisirOutil(page, 'lasso')
    /* Ruling B, moitié négative : SANS zone et SANS sélection, la porte du menu
     * n'existe pas — sans ce cas, « le bouton est là » ne prouverait rien. */
    const plusSansZone = await visibleReel(page, '#btn-sel-plus')
    j.cas(
      'zones seules · SANS zone et sans sélection, le bouton « Plus ⋯ » n’est pas affiché (rien à ouvrir)',
      'invisible',
      `checkVisibility ${plusSansZone}`,
      plusSansZone === false,
    )
    const gestes = [
      { nom: 'contour d’objet (main LENTE, 1,25 px/sommet)', dense: ellipseDense(560, 400, 120, 75), pas: PAS_LENT },
      { nom: 'tour de zone (main ORDINAIRE, 4,17 px/sommet)', dense: rectDense(300, 250, 800, 570), pas: PAS_ORDINAIRE },
      { nom: 'tracé RAPIDE (8,33 px/sommet)', dense: ellipseDense(600, 400, 180, 110), pas: PAS_RAPIDE },
    ]
    const mesures = []
    for (const g of gestes) {
      const { pts, perimetre } = reechantillonner(g.dense, g.pas)
      await geste(cdp, pts.map((p) => [p[0], p[1], 0.5]))
      await frame(page, 2)
      const s = await frontiere(page)
      mesures.push({ nom: g.nom, perimetre: Math.round(perimetre), envoyes: pts.length, sommets: s })
      j.cas(
        `mesure · ${g.nom} : la frontière retient UN sommet par événement`,
        `${pts.length} sommets (périmètre mesuré ${Math.round(perimetre)} px)`,
        `${s} sommets`,
        s === pts.length,
      )
    }
    const pire = Math.max(...mesures.map((m) => m.sommets))
    j.note(
      `SOMMETS_MAX : ${mesures.map((m) => `${m.sommets} (${m.perimetre} px)`).join(' · ')} — pire cas ${pire}, plafond ${SOMMETS_MAX}`,
    )
    j.cas(
      'mesure · le plafond SOMMETS_MAX est AU-DESSUS des trois lassos mesurés (il ne mord sur aucun geste de la plage documentée)',
      `pire cas < ${SOMMETS_MAX}`,
      `pire cas ${pire}`,
      pire < SOMMETS_MAX,
    )
    j.cas(
      'mesure · …et il reste ATTEIGNABLE (un plafond hors du domaine réel ne protège de rien, leçon n°48)',
      `pire cas mesuré > ${SOMMETS_MAX} / 2`,
      `pire cas ${pire}`,
      pire > SOMMETS_MAX / 2,
    )

    /* ══ 3. ENREGISTRER — trois traits, un lasso autour, le vrai bouton ══ */
    await choisirOutil(page, 'pinceau')
    for (let i = 0; i < 3; i++) {
      const x = 420 + i * 90
      await geste(cdp, [[x, 320, 0.6], [x + 10, 360, 0.6], [x, 400, 0.6], [x + 8, 440, 0.6]])
      await frame(page, 2)
    }
    const troisTraits = await traitsVivants(page)
    j.cas(
      'prémisse · trois traits posés (vérité DOCUMENT, jamais le rendu)',
      '3 traits vivants',
      `${troisTraits.length} : [${troisTraits.join(', ')}]`,
      troisTraits.length === 3,
    )
    await choisirOutil(page, 'lasso')
    const lasso = reechantillonner(rectDense(370, 270, 660, 490), PAS_ORDINAIRE)
    await geste(cdp, lasso.pts.map((p) => [p[0], p[1], 0.5]))
    await frame(page, 3)
    const prisAuLasso = await selection(page)
    j.cas(
      'prémisse · le lasso prend les trois traits (c’est la sélection qu’on va nommer)',
      '3 traits pris',
      `[${prisAuLasso.join(', ')}]`,
      prisAuLasso.length === 3,
    )
    const sommetsVifs = await frontiere(page)
    /* Le `.encre` de CE document, écrit AVANT qu'une zone existe : c'est le
     * fichier « sans la clef » du ruling F, et il porte les mêmes traits — sans
     * quoi « 0 zone après import » serait indiscernable d'« un document vide ». */
    const encreSansZones = await page.evaluate(async () => {
      const E = window.__encre
      const exp = await E.encreExporter(false)
      return exp.ok === true ? E.encreOctets() : null
    })
    j.cas(
      'prémisse · un `.encre` du même document, exporté AVANT toute zone (le témoin « sans la clef »)',
      'une chaîne base64 non vide',
      encreSansZones === null ? 'export refusé' : `${encreSansZones.length} caractères`,
      typeof encreSansZones === 'string' && encreSansZones.length > 0,
    )
    await repondrePrompt(page, 'toit')
    await ouvrirPlus(page)
    await page.click('#btn-sel-zone')
    await frame(page, 3)
    const apres = await zones(page)
    j.cas(
      'enregistrer · le vrai bouton « Zone… » du menu « Plus ⋯ » range la zone sous son nom',
      '1 zone nommée « toit »',
      `${apres.length} zone(s) : ${JSON.stringify(apres.map((z) => z.nom))}`,
      apres.length === 1 && apres[0].nom === 'toit',
    )
    j.cas(
      'enregistrer · la zone porte le contour de la sélection, sommet pour sommet (pas de perte à l’écriture)',
      `${sommetsVifs} sommets`,
      `${apres[0]?.sommets} sommets`,
      apres[0]?.sommets === sommetsVifs,
    )
    const dom = await rangees(page)
    j.cas(
      'enregistrer · la rangée est VISIBLE dans le menu, avec son nom et son compte de sommets (règle UX de Reda)',
      'une rangée « toit · N », un ✎ et un ×',
      JSON.stringify(dom),
      dom !== null && dom.length === 3 && dom[0] === `toit · ${sommetsVifs}` && dom[1] === '✎' && dom[2] === '×',
    )

    /* ══ 3bis. UN CONTOUR QUI SE RÉDUIRAIT À UNE LIGNE EST REFUSÉ ══
     * Constat 1 de la garde : au-delà du plafond, `simplifier` rend les deux
     * seules extrémités dès que la tolérance dépasse l'écart des points à leur
     * CORDE. Le geste qui le produit vraiment est un lasso quasi RECTILIGNE —
     * chaque point est alors à moins de `diag / 1000` de la corde, et la chute
     * à deux sommets arrive au premier tour.
     *
     * ⚠️ MESURÉ, PAS SUPPOSÉ : un anneau très plat (ellipse 800 × 0,8 px) tombe
     * à TROIS sommets et non deux — sa corde a une longueur nulle, donc
     * `simplifier` mesure la distance au point de départ et garde le point le
     * plus loin. Trois sommets passent le garde `poly.length >= 6` et ne
     * disparaissent donc pas au chargement : c'est une zone inutile mais
     * HONNÊTE, hors du périmètre de ce correctif (voir la réserve du rapport).
     * Enregistrer DEUX sommets, en revanche, donnait une zone que le chargement
     * suivant effaçait en silence. */
    // ⚠️ LE MENU EST OUVERT, et depuis le constat n°32 le premier geste sur le
    // canvas est DÉPENSÉ à le refermer sans rien sélectionner. Sans ces deux
    // Échap, le cas mesurait la frontière du lasso PRÉCÉDENT et rendait 245
    // sommets — mesuré, pas supposé. La prémisse ci-dessous ferme la question
    // pour de bon : une frontière à zéro AVANT le geste.
    await reinitSelection()
    const avantAnneau = await frontiere(page)
    j.cas(
      'prémisse · la frontière est RETOMBÉE à zéro avant le geste (sans quoi on mesurerait le lasso d’avant)',
      '0 sommet',
      `${avantAnneau} sommets`,
      avantAnneau === 0,
    )
    const anneau = reechantillonner(ligneDense(200, 400, 1000, 400, 0.2), PAS_LENT)
    await geste(cdp, anneau.pts.map((p) => [p[0], p[1], 0.5]))
    await frame(page, 3)
    const sommetsAnneau = await frontiere(page)
    j.cas(
      'prémisse · le lasso quasi rectiligne dépasse bien le plafond (sinon la simplification ne serait même pas tentée)',
      `plus de ${SOMMETS_MAX} sommets`,
      `${sommetsAnneau} sommets (parcours ${Math.round(anneau.perimetre)} px, écart à la corde ≤ 0,2 px)`,
      sommetsAnneau > SOMMETS_MAX,
    )
    await repondrePrompt(page, 'anneau')
    await ouvrirPlus(page)
    await page.click('#btn-sel-zone')
    await frame(page, 3)
    const apresAnneau = await zones(page)
    const ditAnneau = await toastVu(page)
    j.cas(
      'dégénéré · le contour est REFUSÉ en le disant, et RIEN n’est enregistré (pas de zone fantôme effacée au chargement suivant)',
      '1 zone (« toit » seule) · un toast qui nomme la réduction à une ligne',
      `${JSON.stringify(apresAnneau.map((z) => z.nom))} · « ${ditAnneau.trim()} »`,
      apresAnneau.length === 1 && apresAnneau[0].nom === 'toit' && ditAnneau.includes('se réduit à une ligne'),
    )

    /* ══ 3ter. LE CHEMIN NOMINAL DU PLAFOND — simplifier et GARDER ══
     * `sousLePlafond` a deux issues, et le bloc précédent ne joue que le refus :
     * sans ce cas-ci, `simplifierPlat` — le seul producteur de géométrie neuf de
     * la tranche — ne rendrait jamais un résultat non nul dans l'état sain, et
     * une erreur de conversion (indice, parité, ordre des sommets) passerait.
     * L'ORACLE est en IDS et pas en sommets : un contour simplifié qui aurait
     * perdu sa forme ne reprendrait pas les mêmes traits, alors qu'un compte de
     * sommets, lui, resterait plausible. */
    await reinitSelection()
    const dense = reechantillonner(ellipseDense(510, 380, 200, 140), PAS_LENT)
    await geste(cdp, dense.pts.map((p) => [p[0], p[1], 0.5]))
    await frame(page, 3)
    const sommetsDense = await frontiere(page)
    const idsDense = await selection(page)
    j.cas(
      'prémisse · un lasso franchement COURBE de plus de 512 sommets, qui entoure les trois traits',
      `plus de ${SOMMETS_MAX} sommets · 3 traits pris`,
      `${sommetsDense} sommets (périmètre ${Math.round(dense.perimetre)} px) · [${idsDense.join(', ')}]`,
      sommetsDense > SOMMETS_MAX && idsDense.length === 3,
    )
    await repondrePrompt(page, 'dense')
    await ouvrirPlus(page)
    await page.click('#btn-sel-zone')
    await frame(page, 3)
    const apresDense = await zones(page)
    const zoneDense = apresDense.find((z) => z.nom === 'dense')
    const ditDense = await toastVu(page)
    j.cas(
      'plafond · le contour est SIMPLIFIÉ et gardé : la zone existe, elle tient sous le plafond, et l’app dit qu’elle a simplifié',
      `3 ≤ sommets ≤ ${SOMMETS_MAX}, strictement moins que ${sommetsDense} · un toast qui l’annonce`,
      `${zoneDense?.sommets} sommets · « ${ditDense.trim()} »`,
      zoneDense !== undefined &&
        zoneDense.sommets >= 3 &&
        zoneDense.sommets <= SOMMETS_MAX &&
        zoneDense.sommets < sommetsDense &&
        ditDense.includes('simplifié depuis'),
    )
    const priseDense = await page.evaluate((id) => window.__encre.zoneRecharger(id), zoneDense?.id)
    j.cas(
      'plafond · … et le contour simplifié désigne le MÊME ensemble de traits que la frontière d’origine (l’oracle qui tombe si la conversion mélange les sommets)',
      `[${idsDense.join(', ')}]`,
      `[${priseDense.join(', ')}]`,
      priseDense.length === idsDense.length && idsDense.every((id) => priseDense.includes(id)),
    )
    // On retire « dense » : les blocs suivants comptent sur une liste à une
    // seule zone, et un banc qui laisse son montage à moitié défait mesure
    // autre chose que ce qu'il annonce.
    // DEUX clics depuis le constat C1 : le premier ARME, le second supprime.
    // C'est ici que la correction s'est fait voir la première fois — ce
    // démontage est resté à un clic et toute la suite du banc a rougi.
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const apresRetraitDense = await zones(page)
    j.cas(
      'plafond · démontage : « dense » retirée, la liste revient à « toit » seule',
      '1 zone « toit »',
      JSON.stringify(apresRetraitDense.map((z) => z.nom)),
      apresRetraitDense.length === 1 && apresRetraitDense[0].nom === 'toit',
    )

    /* ══ 4. ALLER-RETOUR DISQUE EXACT ══ */
    await page.evaluate(() => window.__encre.flushEcritures())
    await page.waitForTimeout(DEBOUNCE_MS + 300)
    await rechargerPage(page)
    const apresDisque = await zones(page)
    j.cas(
      'disque · la zone survit au rechargement AVEC le même nombre de sommets (l’oracle qui bouge si la sérialisation perd un nombre)',
      `1 zone « toit » · ${sommetsVifs} sommets`,
      `${apresDisque.length} zone(s) : ${JSON.stringify(apresDisque.map((z) => `${z.nom}·${z.sommets}`))}`,
      apresDisque.length === 1 && apresDisque[0].nom === 'toit' && apresDisque[0].sommets === sommetsVifs,
    )
    const traitsApresDisque = await traitsVivants(page)
    j.cas(
      'disque · les trois traits sont revenus aussi (sans quoi « les mêmes ids » ci-dessous serait vide des deux côtés)',
      '3 traits',
      `[${traitsApresDisque.join(', ')}]`,
      traitsApresDisque.length === 3,
    )

    /* ══ 5. RECHARGER LA ZONE — les mêmes ids, par le vrai bouton ══
     * ON FAIT D'ABORD UNE AUTRE SÉLECTION — un seul trait — parce que c'est
     * l'oracle le plus fort : le rappel doit REMPLACER cette sélection-là, pas
     * s'y ajouter. (Depuis le ruling B, le menu s'ouvre AUSSI sans sélection
     * quand une zone existe ; ce chemin-là est mesuré au bloc 8.) */
    const idZone = apresDisque[0]?.id
    await choisirOutil(page, 'lasso')
    const petit = reechantillonner(rectDense(390, 290, 470, 470), PAS_ORDINAIRE)
    await geste(cdp, petit.pts.map((p) => [p[0], p[1], 0.5]))
    await frame(page, 3)
    const avantRappel = await selection(page)
    j.cas(
      'prémisse · une AUTRE sélection est vivante avant le rappel (un seul trait) — sans quoi le menu « Plus ⋯ » n’existe pas',
      'exactement 1 trait pris',
      `[${avantRappel.join(', ')}]`,
      avantRappel.length === 1,
    )
    await ouvrirPlus(page)
    await page.click('#sel-zones button')
    await frame(page, 3)
    const reprise = await selection(page)
    j.cas(
      'recharger · un clic sur la rangée « toit » REMPLACE la sélection par les MÊMES traits, après un rechargement complet',
      `[${troisTraits.join(', ')}]`,
      `[${reprise.join(', ')}]`,
      reprise.length === troisTraits.length && troisTraits.every((id) => reprise.includes(id)),
    )
    j.cas(
      'recharger · et la frontière vive est de nouveau posée (la zone rendue est une sélection comme les autres, avec son contour)',
      `${sommetsVifs} sommets`,
      `${await frontiere(page)} sommets`,
      (await frontiere(page)) === sommetsVifs,
    )

    /* ══ 6. UNE ZONE SUIT LE DOCUMENT, PAS LE PASSÉ ══ */
    await choisirOutil(page, 'pinceau')
    await geste(cdp, [[560, 330, 0.6], [570, 370, 0.6], [560, 410, 0.6], [568, 450, 0.6]])
    await frame(page, 3)
    const quatre = await traitsVivants(page)
    const neuf = quatre.filter((id) => !troisTraits.includes(id))
    j.cas(
      'prémisse · un quatrième trait posé DANS le contour de la zone',
      '4 traits, 1 nouvel id',
      `[${quatre.join(', ')}] · neuf [${neuf.join(', ')}]`,
      quatre.length === 4 && neuf.length === 1,
    )
    const priseVivante = await page.evaluate((id) => window.__encre.zoneRecharger(id), idZone)
    j.cas(
      'zone VIVANTE · rappeler la zone prend le trait ajouté depuis — c’est la propriété qui distingue une ZONE d’une liste d’ids',
      `4 traits, dont le neuf ${neuf[0]}`,
      `[${priseVivante.join(', ')}]`,
      priseVivante.length === 4 && priseVivante.includes(neuf[0]),
    )

    /* ══ 7. RENOMMER ET SUPPRIMER — les deux sorties de la liste ══
     * Règle UX de Reda : jamais d'état sans sortie. Une zone qu'on ne peut ni
     * renommer ni retirer serait un nom qu'il faut avoir eu juste du premier
     * coup. Les deux passent par les VRAIS boutons de la rangée, sur une
     * SECONDE zone — « toit » doit survivre pour le cas du rebasage. */
    await repondrePrompt(page, 'essai')
    await ouvrirPlus(page)
    await page.click('#btn-sel-zone')
    await frame(page, 3)
    const deuxZones = await zones(page)
    j.cas(
      'prémisse · une seconde zone « essai » enregistrée, en TÊTE de liste (la dernière posée est celle qu’on cherche)',
      '2 zones, « essai » en tête',
      JSON.stringify(deuxZones.map((z) => z.nom)),
      deuxZones.length === 2 && deuxZones[0].nom === 'essai',
    )
    await repondrePrompt(page, 'essai bis')
    await page.click('#sel-zones button:nth-child(2)')
    await frame(page, 2)
    const apresRenom = await zones(page)
    const domRenom = await rangees(page)
    j.cas(
      'renommer · le ✎ de la rangée change le nom, dans le modèle ET dans ce que Reda voit',
      'zone « essai bis » dans les deux',
      `modèle ${JSON.stringify(apresRenom.map((z) => z.nom))} · DOM ${JSON.stringify(domRenom)}`,
      apresRenom.length === 2 &&
        apresRenom[0].nom === 'essai bis' &&
        (domRenom ?? []).some((t) => t.startsWith('essai bis ·')),
    )
    /* ══ 7bis. I5 — LES NOMS DE ZONES SONT UNIQUES, ET LE REFUS LE DIT ══
     * C'est par son nom qu'une zone se désigne (« la zone du toit ») : deux
     * « toit » rendraient la désignation ambiguë par construction. Les deux
     * portes d'entrée du nom sont mesurées, par leurs VRAIS boutons. */
    await repondrePrompt(page, 'toit')
    await viderToast(page)
    await ouvrirPlus(page)
    await page.click('#btn-sel-zone')
    await frame(page, 3)
    const apresDoublon = await zones(page)
    const toastDoublon = await toastVu(page)
    j.cas(
      'unicité · enregistrer une zone sous un nom DÉJÀ PRIS est refusé, et le refus NOMME sa cause',
      '2 zones (rien d’ajouté) · le toast dit « porte déjà le nom »',
      `${JSON.stringify(apresDoublon.map((z) => z.nom))} · toast « ${toastDoublon} »`,
      apresDoublon.length === 2 && toastDoublon.includes('porte déjà le nom') && toastDoublon.includes('toit'),
    )
    await repondrePrompt(page, 'toit')
    await viderToast(page)
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(2)')
    await frame(page, 2)
    const apresRenomDoublon = await zones(page)
    const toastRenomDoublon = await toastVu(page)
    j.cas(
      'unicité · renommer une zone vers un nom DÉJÀ PRIS est refusé de la même façon — l’ancien nom est gardé',
      '« essai bis » toujours là · toast « porte déjà le nom »',
      `${JSON.stringify(apresRenomDoublon.map((z) => z.nom))} · toast « ${toastRenomDoublon} »`,
      apresRenomDoublon.length === 2 &&
        apresRenomDoublon.some((z) => z.nom === 'essai bis') &&
        apresRenomDoublon.filter((z) => z.nom === 'toit').length === 1 &&
        toastRenomDoublon.includes('porte déjà le nom'),
    )

    /* ══ 7quater. LE REFUS NOMME LA CHAÎNE QU'IL A TESTÉE (garde, constat 3) ══
     * Le modèle compare et stocke le nom NORMALISÉ (trimé, coupé à 40). Un
     * message qui cite le nom TAPÉ diverge du nom refusé dès 41 caractères —
     * et un refus qui nomme autre chose que ce qu'il a refusé est pire qu'un
     * refus muet. On mesure la divergence, pas la politesse du message. */
    const NOM_LONG = 'toiture du hangar principal côté jardin — aile est' // 50 caractères
    /* La règle de `texte` (`src/selections.ts`), recopiée ici parce qu'un banc
       ne peut pas importer un module TypeScript — comme `SOMMETS_MAX` plus
       haut. Le second `trim()` est le correctif d'idempotence : si la règle
       change là-bas, ce cas-ci le dira. */
    const NOM_LONG_40 = NOM_LONG.trim().slice(0, 40).trim()
    await repondrePrompt(page, NOM_LONG)
    await viderToast(page)
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(2)')
    await frame(page, 2)
    const apresLong = await zones(page)
    j.cas(
      'normalisation · un nom de 50 caractères est COUPÉ à 40 dans le modèle (la borne existe, et elle mord)',
      `le nom retenu est « ${NOM_LONG_40} » (${NOM_LONG_40.length} caractères, coupé puis retrimé)`,
      `${JSON.stringify(apresLong.map((z) => z.nom))} · ${apresLong[0]?.nom.length} caractère(s)`,
      apresLong.length === 2 && apresLong[0].nom === NOM_LONG_40,
    )
    await repondrePrompt(page, NOM_LONG)
    await viderToast(page)
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(5)')
    await frame(page, 2)
    const toastLong = await toastVu(page)
    const apresRefusLong = await zones(page)
    j.cas(
      'refus · le doublon cite le nom NORMALISÉ (celui qui a collisionné), jamais les 50 caractères tapés',
      `le toast contient « …${NOM_LONG_40.slice(-12)} » et PAS la chaîne de 50`,
      `toast « ${toastLong} »`,
      toastLong.includes(NOM_LONG_40) && !toastLong.includes(NOM_LONG) && apresRefusLong.some((z) => z.nom === 'toit'),
    )
    /* ══ 7quinquies. VIDER LE CHAMP N'EST PAS UN RENOMMAGE (garde, constat 4) ══ */
    await repondrePrompt(page, '   ')
    await viderToast(page)
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(2)')
    await frame(page, 2)
    const toastVide = await toastVu(page)
    const apresVide = await zones(page)
    j.cas(
      'refus · renommer vers un nom VIDE est refusé EN LE DISANT — pas un no-op muet',
      'un toast qui dit « nom est vide » · la zone garde son nom',
      `toast « ${toastVide} » · ${JSON.stringify(apresVide.map((z) => z.nom))}`,
      toastVide.includes('nom est vide') && apresVide[0]?.nom === apresLong[0]?.nom,
    )
    // Remontage : « essai bis » revient, les cas suivants comptent dessus.
    await repondrePrompt(page, 'essai bis')
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(2)')
    await frame(page, 2)
    const remisNom = await zones(page)
    j.cas(
      'remontage · la zone reprend le nom « essai bis » (sans quoi les cas suivants mesureraient une autre liste)',
      '["essai bis","toit"]',
      JSON.stringify(remisNom.map((z) => z.nom)),
      remisNom.length === 2 && remisNom[0].nom === 'essai bis' && remisNom[1].nom === 'toit',
    )

    /* ══ 7ter. C1 — SUPPRIMER UNE ZONE SE FAIT EN DEUX TEMPS ARMÉS ══
     * Une zone n'a AUCUN pas d'historique : un clic de trop sur un `×` collé
     * entre `nom · N` et `✎` effaçait définitivement une donnée de
     * l'utilisateur. Le motif est celui des repères et de « Jeter ». */
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const apresPremierClic = await zones(page)
    const domArme = await rangees(page)
    const marqueArmee = await page.evaluate(() => {
      const el = document.getElementById('sel-zones')
      return el === null ? null : el.querySelectorAll('button.arme').length
    })
    j.cas(
      'supprimer · UN clic ne supprime PAS : il ARME, et le bouton le dit (`✓`, classe `arme`)',
      '2 zones intactes · 1 bouton armé · un `✓` au DOM',
      `${JSON.stringify(apresPremierClic.map((z) => z.nom))} · ${marqueArmee} armé(s) · DOM ${JSON.stringify(domArme)}`,
      apresPremierClic.length === 2 && marqueArmee === 1 && (domArme ?? []).includes('✓'),
    )
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const apresSuppr = await zones(page)
    const domSuppr = await rangees(page)
    const traitsApresSuppr = await traitsVivants(page)
    j.cas(
      'supprimer · le SECOND clic retire CETTE zone de la liste et de l’écran, laisse l’autre, et ne touche PAS au dessin',
      '1 zone « toit » · 3 boutons au DOM · 4 traits intacts',
      `${JSON.stringify(apresSuppr.map((z) => z.nom))} · ${JSON.stringify(domSuppr)} · ${traitsApresSuppr.length} trait(s)`,
      apresSuppr.length === 1 &&
        apresSuppr[0].nom === 'toit' &&
        (domSuppr ?? []).length === 3 &&
        traitsApresSuppr.length === 4,
    )
    /* Le DÉSARMEMENT AUTOMATIQUE, mesuré en millisecondes RÉELLES : la
     * minuterie court sur `setTimeout`, et l'avancer d'un rendu ne prouverait
     * rien (leçon n°47, la mesure d'un délai attend le délai). */
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const armeAvantAttente = await page.evaluate(
      () => document.getElementById('sel-zones')?.querySelectorAll('button.arme').length ?? -1,
    )
    await page.waitForTimeout(4400)
    await frame(page, 2)
    const armeApresAttente = await page.evaluate(
      () => document.getElementById('sel-zones')?.querySelectorAll('button.arme').length ?? -1,
    )
    const zonesApresAttente = await zones(page)
    j.cas(
      'supprimer · l’armement se DÉSARME tout seul après 4 s, et la zone est toujours là (un armement qui survit est un piège qui attend)',
      'armé 1 → 0 après l’attente · 1 zone toujours présente',
      `armé ${armeAvantAttente} → ${armeApresAttente} · ${zonesApresAttente.length} zone(s)`,
      armeAvantAttente === 1 && armeApresAttente === 0 && zonesApresAttente.length === 1,
    )

    /* ══ 7sexies. FERMER LE MENU DÉSARME (garde, constat 1) ══
     * Fermer un menu VAUT ANNULER. `syncSelectionBar` le referme dès qu'on
     * change d'outil et Échap ferme tous les popovers : sans cette sortie, on
     * armait un `✓`, le menu se fermait, et le rouvrir dans les 4 s laissait UN
     * clic supprimer la zone. Les gestes sont ceux de Reda — on clique le vrai
     * bouton du menu, on ne bascule pas un booléen. */
    const armes = (page) =>
      page.evaluate(() => document.getElementById('sel-zones')?.querySelectorAll('button.arme').length ?? -1)
    await ouvrirPlus(page)
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const armeAvantFermeture = await armes(page)
    await page.click('#btn-sel-plus') // ferme
    await page.waitForTimeout(160)
    await page.click('#btn-sel-plus') // rouvre
    await page.waitForTimeout(160)
    await frame(page, 2)
    const armeApresReouverture = await armes(page)
    const domApresReouverture = await rangees(page)
    j.cas(
      'désarmement · fermer PUIS rouvrir le menu remet le `×` à zéro (fermer vaut annuler — le motif de `reperes.ts`)',
      'armé 1 avant la fermeture → 0 à la réouverture · plus aucun `✓` au DOM',
      `armé ${armeAvantFermeture} → ${armeApresReouverture} · DOM ${JSON.stringify(domApresReouverture)}`,
      armeAvantFermeture === 1 && armeApresReouverture === 0 && !(domApresReouverture ?? []).includes('✓'),
    )
    await page.click('#sel-zones button:nth-child(3)')
    await frame(page, 2)
    const zonesApresClicPostReouverture = await zones(page)
    j.cas(
      'désarmement · … et le premier clic d’APRÈS ne supprime donc pas : il ré-arme, la zone est intacte',
      '1 zone toujours là · 1 bouton armé',
      `${JSON.stringify(zonesApresClicPostReouverture.map((z) => z.nom))} · ${await armes(page)} armé(s)`,
      zonesApresClicPostReouverture.length === 1 && (await armes(page)) === 1,
    )
    // Démontage : on referme/rouvre pour désarmer, les cas suivants comptent
    // sur une liste au repos.
    await page.click('#btn-sel-plus')
    await page.waitForTimeout(160)
    await page.click('#btn-sel-plus')
    await page.waitForTimeout(160)
    await frame(page, 2)

    /* ══ 8. ZONES SEULES — la liste s'atteint SANS sélection (ruling B) ══
     * C'est le besoin premier : rappeler une zone arrive précisément quand rien
     * n'est sélectionné. Le menu doit alors n'offrir QUE la liste. */
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    // L'OUTIL DE SÉLECTION, parce que c'est la condition du régime : sous une
    // brosse, la barre entière n'a pas lieu d'être (le bloc précédent a fini
    // sous le pinceau). Le geste réel est le même — on reprend S pour rappeler
    // une zone.
    await choisirOutil(page, 'lasso')
    await frame(page, 2)
    const selVideAvant = await selection(page)
    const plusAvecZone = await visibleReel(page, '#btn-sel-plus')
    const titrePlus = await page.evaluate(() => document.getElementById('btn-sel-plus')?.title ?? '')
    j.cas(
      'zones seules · sélection VIDÉE mais une zone enregistrée : le bouton « Plus ⋯ » est là, et son titre dit ce qu’il ouvre',
      'visible · titre qui nomme les zones',
      `sélection [${selVideAvant.join(', ')}] · visible ${plusAvecZone} · « ${titrePlus} »`,
      selVideAvant.length === 0 && plusAvecZone === true && titrePlus.includes('Zones enregistrées'),
    )
    await ouvrirPlus(page)
    const zoneVisible = await visibleReel(page, '#sel-zones')
    const enrVisible = await visibleReel(page, '#btn-sel-zone')
    const grouperVisible = await visibleReel(page, '#btn-sel-grouper')
    // ⚠️ « SUPPRIMER » EST LE CAS QUI COMPTE, et il relève de l'AUTRE règle :
    // `#btn-sel-zone` et `#btn-sel-grouper` vivent dans `#sel-plus`, donc tous
    // deux couverts par `#sel-plus > *:not(#sel-zones)`. « Supprimer »,
    // « Copier → calque », « Couper → calque » et « Inverser » sont voisins de
    // « Plus ⋯ » DANS `#sel-actions` : sans ce test, une régression ferait
    // apparaître un bouton Supprimer sans rien à supprimer — le « bouton qui
    // ment » que ce projet refuse partout ailleurs.
    const supprVisible = await visibleReel(page, '#btn-sel-suppr')
    const copierVisible = await visibleReel(page, '#btn-sel-copier')
    const inverserVisible = await visibleReel(page, '#btn-sel-inverser')
    j.cas(
      'zones seules · le menu n’offre QUE la liste — « Zone… » et les actions de sélection sont retirées (elles n’auraient rien sur quoi agir)',
      'liste visible · « Zone… » et « Grouper » invisibles',
      `liste ${zoneVisible} · Zone… ${enrVisible} · Grouper ${grouperVisible}`,
      zoneVisible === true && enrVisible === false && grouperVisible === false,
    )
    j.cas(
      'zones seules · les VOISINS de « Plus ⋯ » dans `#sel-actions` restent cachés — pas de bouton Supprimer sans rien à supprimer',
      'Supprimer, Copier → calque et Inverser invisibles',
      `Supprimer ${supprVisible} · Copier ${copierVisible} · Inverser ${inverserVisible}`,
      supprVisible === false && copierVisible === false && inverserVisible === false,
    )
    await page.click('#sel-zones button')
    await frame(page, 3)
    const priseDepuisRien = await selection(page)
    j.cas(
      'zones seules · un clic sur la rangée CRÉE la sélection à partir de rien — c’est ce à quoi la liste sert',
      '4 traits pris',
      `[${priseDepuisRien.join(', ')}]`,
      priseDepuisRien.length === 4,
    )
    const supprAvecSel = await visibleReel(page, '#btn-sel-suppr')
    j.cas(
      'zones seules · … et le régime se DÉFAIT dans la foulée : la sélection existe, « Supprimer » revient',
      'Supprimer visible',
      `Supprimer ${supprAvecSel}`,
      supprAvecSel === true,
    )

    /* Constat 2 de la garde : en « classique », `#sel-actions` ne revient PAS —
     * le menu y est déjà à plat, et c'est lui qui porte la liste. La règle CSS
     * qui prétendait le cacher était morte (un style inline la battait) ; c'est
     * `syncSelectionBar` qui décide, et ce cas le mesure dans les deux modes. */
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await choisirOutil(page, 'lasso')
    await frame(page, 2)
    const poseClassique = await reglerPreferenceBarre(page, 'classique')
    const actionsClassique = await visibleReel(page, '#sel-actions')
    const listeClassique = await visibleReel(page, '#sel-zones')
    j.cas(
      'zones seules · en « classique », le menu à plat porte la liste et `#sel-actions` ne revient pas',
      'jeton « classique » · #sel-actions invisible · la liste visible',
      `jeton ${poseClassique} · #sel-actions ${actionsClassique} · #sel-zones ${listeClassique}`,
      poseClassique === true && actionsClassique === false && listeClassique === true,
    )
    const retourDeux = await reglerPreferenceBarre(page, 'deux')
    j.cas(
      'zones seules · retour à la présentation d’usine (sans quoi les cas suivants mesureraient un autre mode)',
      'jeton « deux »',
      `jeton ${retourDeux}`,
      retourDeux === true,
    )

    /* ══ 9. ALLER-RETOUR `.encre` — le fichier EST le document (ruling F) ══ */
    const idAvantAR = (await zones(page))[0]?.id
    const zoneAvantAR = (await zones(page))[0]
    const polyAvantAR = await page.evaluate((id) => window.__encre.zonePoly(id), idAvantAR)
    const allerRetour = await page.evaluate(async () => {
      const E = window.__encre
      const exp = await E.encreExporter(false)
      if (exp.ok !== true) return { etape: 'export', ok: false, b64: null }
      const b64 = E.encreOctets()
      if (b64 === null) return { etape: 'octets', ok: false, b64: null }
      const imp = await E.encreImporter(b64)
      return { etape: 'import', ok: imp.ok === true, refus: imp.refus, traits: imp.traits, b64 }
    })
    await frame(page, 3)
    const zonesApresAR = await zones(page)
    const polyApresAR = await page.evaluate(
      (id) => window.__encre.zonePoly(id),
      zonesApresAR[0]?.id,
    )
    const memeBit =
      Array.isArray(polyAvantAR) &&
      Array.isArray(polyApresAR) &&
      polyAvantAR.length === polyApresAR.length &&
      polyAvantAR.every((v, i) => Object.is(v, polyApresAR[i]))
    j.cas(
      'encre · un aller-retour `.encre` RAPPORTE les zones, contour au BIT et référentiel compris',
      `1 zone « ${zoneAvantAR?.nom} » · ${polyAvantAR?.length} coordonnées identiques · origine (${zoneAvantAR?.origineX}, ${zoneAvantAR?.origineY})`,
      `étape ${allerRetour.etape} · ok ${allerRetour.ok} · ${zonesApresAR.length} zone(s) · au bit ${memeBit}` +
        ` · origine (${zonesApresAR[0]?.origineX}, ${zonesApresAR[0]?.origineY})`,
      allerRetour.ok === true &&
        zonesApresAR.length === 1 &&
        zonesApresAR[0].nom === zoneAvantAR?.nom &&
        memeBit &&
        zonesApresAR[0].origineX === zoneAvantAR?.origineX &&
        zonesApresAR[0].origineY === zoneAvantAR?.origineY,
    )
    const priseApresAR = await page.evaluate(
      (id) => window.__encre.zoneRecharger(id),
      zonesApresAR[0]?.id,
    )
    j.cas(
      'encre · … et la zone restituée désigne toujours de l’encre : elle reprend les quatre traits du fichier',
      '4 traits pris',
      `[${priseApresAR.join(', ')}]`,
      priseApresAR.length === 4,
    )
    const importSansZones = await page.evaluate(async (b64) => {
      const imp = await window.__encre.encreImporter(b64)
      return { ok: imp.ok === true, refus: imp.refus, traits: imp.traits }
    }, encreSansZones)
    await frame(page, 3)
    const zonesSansClef = await zones(page)
    const traitsSansClef = await traitsVivants(page)
    j.cas(
      'encre · un `.encre` SANS la clef EFFACE les zones — c’est le fichier qui décide, et il rapporte quand même son encre',
      'import ok · 0 zone · 3 traits (le fichier d’avant le 4e)',
      `ok ${importSansZones.ok} · refus ${importSansZones.refus ?? '—'} · ${zonesSansClef.length} zone(s) · ${traitsSansClef.length} trait(s)`,
      importSansZones.ok === true && zonesSansClef.length === 0 && traitsSansClef.length === 3,
    )
    // On remet le document AVEC ses zones : les cas suivants en ont besoin, et
    // un banc qui laisse le montage à moitié défait mesure autre chose.
    const retour = await page.evaluate(async (b64) => {
      const imp = await window.__encre.encreImporter(b64)
      return imp.ok === true
    }, allerRetour.b64)
    await frame(page, 3)
    const zonesRemises = await zones(page)
    j.cas(
      'encre · remontage : le document AVEC sa zone est réimporté (sans quoi les cas suivants mesureraient un autre document)',
      'import ok · 1 zone',
      `ok ${retour} · ${zonesRemises.length} zone(s)`,
      retour === true && zonesRemises.length === 1,
    )

    /* ══ 10. LE RÉFÉRENTIEL A BOUGÉ : LA ZONE SE REFUSE ══ */
    const reb = await page.evaluate(() => window.__encre.rebaser())
    if (reb.rebase !== true) {
      j.nonJoue(
        'une zone enregistrée AVANT un rebasage se refuse',
        `\`__encre.rebaser()\` n'a pas rebasé sur ce document (raison « ${reb.raison} », produit ${reb.produit} / seuil ${reb.seuil}) : le rite est refusé par le jugement de l'encre. Monter le cas demande la sonde d'origine flottante de \`banc-origines-distinctes.mjs\` — lui reprendre son montage « encre posée PRÈS de l'origine, caméra portée au-delà du seuil », qui rend le rebasage acceptable`,
      )
    } else {
      const zAvant = await zones(page)
      const idRefus = zAvant[0]?.id
      const oCourante = await page.evaluate(() => window.__encre.origineZones())
      j.cas(
        'rebasage · PRÉMISSE mesurée : l’origine du modèle a bougé, celle de la zone non (sans ce cas, « 0 trait pris » aurait deux causes)',
        'origine courante ≠ origine enregistrée sur la zone',
        `courante (${oCourante.x}, ${oCourante.y}) · zone (${zAvant[0]?.origineX}, ${zAvant[0]?.origineY})`,
        (oCourante.x !== zAvant[0]?.origineX || oCourante.y !== zAvant[0]?.origineY) &&
          (oCourante.x !== 0 || oCourante.y !== 0),
      )
      const avantRefus = await selection(page)
      const priseRefus = await page.evaluate((id) => window.__encre.zoneRecharger(id), idRefus)
      const dit = await toastVu(page)
      j.cas(
        'rebasage · un refus NE DÉTRUIT PAS la sélection en cours — une commande refusée ne prend rien à l’utilisateur',
        `sélection inchangée [${avantRefus.join(', ')}]`,
        `[${priseRefus.join(', ')}]`,
        priseRefus.length === avantRefus.length && avantRefus.every((id) => priseRefus.includes(id)),
      )
      // …et, la sélection VIDÉE, le refus ne sélectionne rien : les deux
      // moitiés sont mesurées, parce qu'une seule laisserait « refusé » et
      // « a repris l'ancienne sélection » indiscernables (leçon n°96 — une
      // métrique d'union est aveugle à une paire de défauts symétriques).
      await reinitSelection()
      const videAvant = await selection(page)
      const priseRefusVide = await page.evaluate((id) => window.__encre.zoneRecharger(id), idRefus)
      j.cas(
        'rebasage · sur une sélection VIDE, la zone refusée ne sélectionne RIEN — elle ne désigne pas du vide en silence',
        '0 trait pris (sélection vidée avant)',
        `avant [${videAvant.join(', ')}] · après [${priseRefusVide.join(', ')}]`,
        videAvant.length === 0 && priseRefusVide.length === 0,
      )
      j.cas(
        'rebasage · …et le refus est DIT, avec son motif (leçon n°64 : un refus muet est indiscernable d’une panne)',
        'un toast qui nomme le rebasage',
        `« ${dit.trim()} »`,
        dit.includes('rebasage') || dit.includes('repère du dessin a changé'),
      )
    }

    /* ══ 11. RELECTURE DÉFENSIVE — six régimes, aucun ne jette ══ */
    const bonne = (extra = {}) => ({
      id: 1,
      nom: 'toit',
      poly: [0, 0, 100, 0, 100, 100, 0, 100],
      origineX: 0,
      origineY: 0,
      cree: 1,
      ...extra,
    })
    const r1 = await relireMeta(page, ecr.base, undefined)
    j.cas(
      'défensif 1/6 · méta ABSENTE : liste vide, aucun avertissement, aucune exception',
      '0 zone · 0 avertissement',
      `${r1.zones.length} zone(s) · ${r1.av.length} avertissement(s)`,
      r1.zones.length === 0 && r1.av.length === 0,
    )
    const r2 = await relireMeta(page, ecr.base, { nextId: 3, origineX: 0, origineY: 0, selections: [bonne(), { id: 2, nom: 'tronquée' }] })
    j.cas(
      'défensif 2/6 · entrée TRONQUÉE (aucun contour) : nommée et écartée, la bonne survit',
      '1 zone retenue · 1 avertissement nommant le contour',
      `${r2.zones.length} zone(s) · ${JSON.stringify(r2.av)}`,
      r2.zones.length === 1 && r2.av.length === 1 && r2.av[0].includes('contour illisible'),
    )
    const r3 = await relireMeta(page, ecr.base, { selections: [bonne({ id: 2, nom: 'impaire', poly: [0, 0, 10, 0, 10] }), bonne()] })
    j.cas(
      'défensif 3/6 · contour à nombre IMPAIR de coordonnées : écarté en le disant, la bonne survit',
      '1 zone retenue · avertissement « nombre impair »',
      `${r3.zones.length} zone(s) · ${JSON.stringify(r3.av)}`,
      r3.zones.length === 1 && r3.av.some((a) => a.includes('nombre impair')),
    )
    const r4 = await relireMeta(page, ecr.base, { selections: [bonne({ nom: '' })] })
    j.cas(
      'défensif 4/6 · nom VIDE : la zone est gardée sous un nom d’usine, et l’avertissement le dit',
      '1 zone nommée · avertissement « nom vide »',
      `${JSON.stringify(r4.zones.map((z) => z.nom))} · ${JSON.stringify(r4.av)}`,
      r4.zones.length === 1 && r4.zones[0].nom.length > 0 && r4.av.some((a) => a.includes('nom vide')),
    )
    const r5 = await relireMeta(page, ecr.base, { selections: [bonne({ couleurDeZone: '#f00' })] })
    j.cas(
      'défensif 5/6 · entrée d’une version FUTURE (champ inconnu) : gardée, le champ est nommé et ignoré',
      '1 zone gardée · avertissement « champ inconnu »',
      `${r5.zones.length} zone(s) · ${JSON.stringify(r5.av)}`,
      r5.zones.length === 1 && r5.av.some((a) => a.includes('champ inconnu') && a.includes('couleurDeZone')),
    )

    /**
     * DOUBLONS VENUS DU DISQUE (constat I5) — le refus des commandes ne suffit
     * pas : la méta est écrivable par la façade et par un `.encre` d'une autre
     * version, donc deux « toit » peuvent arriver sans être jamais passés par
     * un bouton. La relecture garde la PLUS RÉCENTE (`cree`) et le DIT.
     */
    const r6 = await relireMeta(page, ecr.base, {
      nextId: 4,
      origineX: 0,
      origineY: 0,
      selections: [bonne({ id: 3, cree: 300 }), bonne({ id: 2, cree: 900 }), bonne({ id: 1, cree: 100 })],
    })
    j.cas(
      'défensif 6/6 · trois zones au MÊME nom : une seule survit, la plus RÉCENTE (`cree`), et chaque écartée est nommée',
      '1 zone · id 2 (cree 900) · 2 avertissements « nom en double »',
      `${r6.zones.length} zone(s) · ids [${r6.zones.map((z) => z.id).join(', ')}] · ${JSON.stringify(r6.av)}`,
      r6.zones.length === 1 &&
        r6.zones[0].id === 2 &&
        r6.av.filter((a) => a.includes('nom en double')).length === 2,
    )

    /* ══ 12. CONTRE-PREUVES — l’instrument sait encore dire non ══ */
    j.cas(
      'contre-preuve n°1 · la comparaison d’ids doit REFUSER une liste amputée',
      'une liste privée d’un id passe pour « les mêmes »',
      `attendu [${troisTraits.join(', ')}] vs amputé [${troisTraits.slice(1).join(', ')}]`,
      troisTraits.every((id) => troisTraits.slice(1).includes(id)),
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°2 · « la zone prend un trait tracé HORS de son contour » doit tomber',
      'un id absent du document compté comme pris',
      `pris [${priseVivante.join(', ')}] · id fantôme 99999`,
      priseVivante.includes(99999),
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°3 · « une méta abîmée ne rend AUCUN avertissement » doit tomber',
      '0 avertissement sur l’entrée tronquée',
      `${r2.av.length} avertissement(s)`,
      r2.av.length === 0,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°8 · « le contour brut tient sous le plafond » doit tomber (sinon la simplification n’aurait rien eu à faire)',
      `le lasso dense mesuré à ${sommetsDense} sommets passe pour ≤ ${SOMMETS_MAX}`,
      `${sommetsDense} sommets`,
      sommetsDense <= SOMMETS_MAX,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°9 · « Supprimer reste caché même avec une sélection vivante » doit tomber',
      'bouton invisible alors que 4 traits sont pris',
      `Supprimer ${supprAvecSel}`,
      supprAvecSel === false,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°7 · « le contour dégénéré a quand même été enregistré » doit tomber',
      'une seconde zone « anneau » dans la liste',
      `${JSON.stringify(apresAnneau.map((z) => z.nom))}`,
      apresAnneau.some((z) => z.nom === 'anneau'),
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°5 · « le bouton « Plus ⋯ » est là même sans aucune zone » doit tomber (sinon « zones seules » ne serait qu’un mot)',
      'bouton visible sur un document sans zone',
      `checkVisibility ${plusSansZone}`,
      plusSansZone === true,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°6 · « le fichier natif perd les zones » doit tomber',
      'aucune zone après l’aller-retour `.encre`',
      `${zonesApresAR.length} zone(s)`,
      zonesApresAR.length === 0,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°4 · « le plafond de sommets est inatteignable » doit tomber (un seuil hors du domaine réel, leçon n°48)',
      `pire cas mesuré ≥ 10 × ${SOMMETS_MAX}`,
      `pire cas ${pire}`,
      pire >= SOMMETS_MAX * 10,
      { contrePreuve: true },
    )

    j.cas(
      'contre-preuve n°10 · « un seul clic sur le × supprime » doit tomber (constat C1)',
      'la liste a perdu une zone dès le PREMIER clic',
      `${apresPremierClic.length} zone(s) après le 1er clic, ${apresSuppr.length} après le 2e`,
      apresPremierClic.length === apresSuppr.length,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°11 · « deux zones peuvent porter le même nom » doit tomber (constat I5)',
      'deux zones « toit » coexistent après le refus',
      `${apresDoublon.filter((z) => z.nom === 'toit').length} zone(s) nommée(s) « toit »`,
      apresDoublon.filter((z) => z.nom === 'toit').length >= 2,
      { contrePreuve: true },
    )
    j.cas(
      'contre-preuve n°12 · le compteur d’énumérations doit REFUSER un fichier qui recopie les clefs (sans quoi le vert d’I4 serait vrai de n’importe quoi)',
      'un code qui énumère les quatre clefs passe pour « dérivé »',
      `témoin synthétique : ${enumereLesClefs('témoin', "const x = { objets: 1, style: 2, promptCanevas: 3, selections: 4 }").total} littéral(aux)`,
      enumereLesClefs('témoin', "const x = { objets: 1, style: 2, promptCanevas: 3, selections: 4 }").total === 0,
      { contrePreuve: true },
    )

    j.cas(
      'contre-preuve n°13 · « fermer le menu laisse le `×` armé » doit tomber (garde, constat 1)',
      'un bouton encore armé après la réouverture',
      `armé ${armeAvantFermeture} avant la fermeture, ${armeApresReouverture} après la réouverture`,
      armeApresReouverture === 1,
      { contrePreuve: true },
    )

    /* ══ 13. CE QU'ON NE JOUE PAS ══ */
    j.nonJoue(
      'une zone rappelée à un ZOOM très différent de celui de son tracé',
      'le rappel fait monde → écran → monde, un aller-retour dont la précision se dégrade quand le zoom composé est grand (la réserve déjà écrite sur `selectByLasso`). Monter le cas demande le montage de `banc-zoom-profond` — descendre de plusieurs paliers entre l’enregistrement et le rappel, puis comparer les ids pris',
    )

    j.cas('page saine', '0 erreur JS remontée', erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})
