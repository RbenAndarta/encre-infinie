/**
 * BANC DES VIGNETTES DE BROSSES (tranche B4).
 *
 * La grille de la bibliothèque montrait seize libellés de deux lettres ; elle
 * montre désormais seize mini-traits, chacun tracé par SA brosse avec SES
 * réglages. Ce banc rend DOUZE preuves, et douze sections `══` les portent :
 *
 *  1. le BUDGET : les seize sont peintes en UNE frame après le tap, et la passe
 *     se déclare sous les 50 ms annoncées AVANT mesure ;
 *  2. chaque tuile porte une toile ENCRÉE — compté au pixel, jamais à
 *     l'existence de l'élément — sans texte résiduel et avec son `aria-label` ;
 *  2 bis. cette toile COUVRE sa tuile et rien de plus — les deux rectangles
 *     comparés, parce qu'une toile encrée peut déborder de son bouton ;
 *  3. les seize dessins sont DISTINCTS (empreinte de pixels de la toile) ;
 *  3 bis. et ils le sont **À L'ÉCRAN** — empreintes découpées dans une CAPTURE
 *     de la bibliothèque, donc après composition : ce que Reda voit, pas ce que
 *     la mémoire des toiles contient ;
 *  3 ter. la vignette d'une brosse correspond à SON trait — le même geste joué
 *     sur le vrai canvas classe les seize brosses dans le même ordre d'encre ;
 *  4. la vignette SUIT le réglage — taille posée AU CURSEUR RÉEL de la
 *     bibliothèque, et c'est SA tuile qui change, pas celles des quinze autres ;
 *  5. l'encre lit le THÈME : en clair, les vignettes s'assombrissent — et la
 *     tuile ACTIVE garde son encre claire, parce qu'elle est peinte sur du bleu ;
 *  6. NEUTRE n°1 — le bloc d'essai du Brush Studio rend le MÊME pad qu'avant
 *     l'extraction du remplisseur, au pixel ;
 *  7. NEUTRE n°2 — le canvas de DESSIN est intact au pixel (le popover est du
 *     DOM ; il ne doit rien coûter au trait) ;
 *  8. une écriture de réglage ne notifie le moteur qu'UNE fois — le second temps
 *     de l'invariant « une porte » (défaut relevé par la garde sur B3) ;
 *  9. éditer la courbe de pression d'UNE brosse ne change QUE sa vignette — la
 *     preuve que la tuile lit la courbe de SA clef et non celle de l'outil actif.
 *
 * Plus une preuve d'hygiène (0 `pageerror`) et TROIS contre-preuves, sans
 * lesquelles il ne conclut rien (leçon n°95).
 *
 * ⚠️ TOUS LES GESTES SONT DE VRAIS CLICS (`page.click`), et c'est un CORRECTIF
 * mesuré, pas une préférence de style. Le premier jet ouvrait la bibliothèque
 * par `document.getElementById('btn-brosse').click()` en page — or les boutons
 * de ce projet écoutent `pointerdown` (`press`), pas `click` : le popover ne
 * s'ouvrait pas, les seize toiles restaient vides, et le banc l'a dit en rouge.
 * C'est la QUATRIÈME fois de la campagne des brosses que la même faute revient :
 * l'instrument, ou le code, ne joue pas le geste de Reda.
 *
 * Les deux neutres exigent un TÉMOIN (`ENCRE_TEMOIN`, un second serveur servant
 * l'arbre d'avant la tranche). Témoin absent, ils ROUGISSENT : une exécution qui
 * ne peut pas produire une preuve annoncée n'a pas le droit d'être verte.
 */
import { frame, jouer, ouvrir } from './harnais.mjs'

const TEMOIN = process.env.ENCRE_TEMOIN ?? ''
const ARBRE = process.env.ENCRE_URL ?? 'http://localhost:5173'
const SEMIS = '?seed=1'

/** Les seize, dans l'ordre de la grille. Le TITRE est la clef de clic et, depuis
 * B4, le seul texte que porte une tuile — exact et non par préfixe (« Stylo »
 * désignerait aussi « Stylo bille »). */
const BROSSES = [
  ['pen', 'Stylo (p)'],
  ['paint', 'Pinceau (b)'],
  ['tech', 'Stylo technique (t)'],
  ['highlight', 'Surligneur (h)'],
  ['crayon', 'Crayon sec'],
  ['crayonGras', 'Crayon gras'],
  ['fusain', 'Fusain'],
  ['bille', 'Stylo bille'],
  ['plume', "Plume d'encrage"],
  ['calligraphie', 'Plume calligraphique'],
  ['monoligne', 'Trait monoligne'],
  ['traceur', 'Traceur technique'],
  ['marqueur', 'Marqueur'],
  ['feutre', 'Feutre à pointe souple'],
  ['pinceauSouple', 'Pinceau souple'],
  ['pinceauSec', 'Pinceau sec'],
]

/**
 * LE RELEVÉ DES SEIZE TUILES — passé tel quel à `page.evaluate`, qui sérialise
 * la fonction : aucune chaîne à évaluer, aucun `eval`.
 *
 * Il rend, par tuile : les dimensions de sa toile en pixels d'appareil, le
 * rectangle qu'elle occupe À L'ÉCRAN et celui de sa tuile, le nombre de pixels
 * non transparents (« l'encre »), la clarté moyenne de cette encre, et une
 * empreinte.
 *
 * ⚠️ L'EMPREINTE PORTE LA POSITION, pas seulement les valeurs : `x` et `y`
 * entrent dans la somme. Deux dessins qui poseraient la même quantité d'encre à
 * des endroits différents — un trait épais court et un trait fin long —
 * rendraient sinon la même empreinte, et le cas 3 serait décoratif.
 *
 * ⚠️ LA CLARTÉ SE LIT SUR LES CANAUX RVB SEULS, alpha exclu, et c'est ce qui la
 * rend comparable d'une brosse à l'autre : `getImageData` rend des couleurs NON
 * prémultipliées, donc un surligneur à 45 % d'opacité porte la MÊME valeur RVB
 * qu'un stylo opaque — la sienne, celle de l'encre. Une clarté pondérée par
 * l'alpha aurait mesuré l'opacité de la brosse en croyant mesurer le thème.
 */
function releveTuiles() {
  const out = []
  for (const b of document.querySelectorAll('#brosses .grille button')) {
    const c = b.querySelector('canvas')
    const rb = b.getBoundingClientRect()
    const base = {
      titre: b.title,
      texte: b.textContent.trim(),
      aria: b.getAttribute('aria-label'),
      actif: b.classList.contains('actif'),
      // Les DEUX rectangles, pour que le cas 2 puisse comparer la surface
      // d'aperçu à la tuile qu'elle prétend habiller.
      boite: [rb.x, rb.y, rb.width, rb.height],
    }
    if (c === null) {
      out.push({ ...base, toile: false, w: 0, h: 0, encre: 0, sig: 0, clarte: -1, rect: null })
      continue
    }
    let encre = 0
    let sig = 0
    let somme = 0
    if (c.width >= 1 && c.height >= 1) {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue
        encre++
        somme += (d[i] + d[i + 1] + d[i + 2]) / 3
        const p = i >> 2
        sig = (sig * 31 + d[i] + 7 * d[i + 1] + 13 * d[i + 2] + 17 * d[i + 3] + (p % c.width) + ((p / c.width) | 0)) % 2147483647
      }
    }
    const rc = c.getBoundingClientRect()
    out.push({
      ...base,
      toile: true,
      w: c.width,
      h: c.height,
      rect: [rc.x, rc.y, rc.width, rc.height],
      encre,
      sig,
      clarte: encre === 0 ? -1 : somme / encre,
    })
  }
  return out
}

/**
 * EMPREINTES DES SEIZE TUILES DÉCOUPÉES DANS UNE CAPTURE D'ÉCRAN.
 *
 * ⚠️ POURQUOI EN PLUS de `releveTuiles`, qui lit déjà des pixels : parce que
 * `getImageData` lit la MÉMOIRE de la toile, et qu'une toile parfaitement peinte
 * peut être invisible, décalée, recouverte par sa voisine ou masquée par une
 * règle de style. Ce banc en a fait l'expérience : seize toiles de 300 × 150
 * débordant de tuiles de 65 × 42, chacune par-dessus les autres, et trois cas
 * verts. Une capture passe par la COMPOSITION — c'est la seule lecture qui voit
 * ce que Reda voit.
 *
 * La capture est renvoyée DANS la page pour y être décodée : un `<img>` puis un
 * canvas hors écran. Aucune dépendance de décodage PNG côté node.
 */
async function empreintesEcran(page, tuiles) {
  const png = await page.screenshot()
  return page.evaluate(
    async ({ b64, boites }) => {
      const img = new Image()
      await new Promise((ok, ko) => {
        img.onload = ok
        img.onerror = ko
        img.src = 'data:image/png;base64,' + b64
      })
      const dpr = img.width / window.innerWidth
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      return boites.map(([x, y, w, h]) => {
        const d = g.getImageData(Math.round(x * dpr), Math.round(y * dpr), Math.round(w * dpr), Math.round(h * dpr)).data
        let sig = 0
        for (let i = 0; i < d.length; i += 4) {
          const p = i >> 2
          sig = (sig * 31 + d[i] + 7 * d[i + 1] + 13 * d[i + 2] + 17 * d[i + 3] + p) % 2147483647
        }
        return sig
      })
    },
    { b64: png.toString('base64'), boites: tuiles.map((t) => t.boite) },
  )
}

/** Rangs (1 = le plus petit) d'une liste de nombres, ex æquo au rang moyen. */
function rangs(v) {
  const ordre = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0])
  const r = new Array(v.length)
  for (let i = 0; i < ordre.length; ) {
    let jf = i
    while (jf + 1 < ordre.length && ordre[jf + 1][0] === ordre[i][0]) jf++
    const moyen = (i + jf) / 2 + 1
    for (let k = i; k <= jf; k++) r[ordre[k][1]] = moyen
    i = jf + 1
  }
  return r
}

/** Corrélation de rang de Spearman entre deux listes de même longueur. */
function spearman(a, b) {
  const ra = rangs(a)
  const rb = rangs(b)
  const n = a.length
  const m = (x) => x.reduce((s, y) => s + y, 0) / n
  const ma = m(ra)
  const mb = m(rb)
  let num = 0
  let da = 0
  let db = 0
  for (let i = 0; i < n; i++) {
    num += (ra[i] - ma) * (rb[i] - mb)
    da += (ra[i] - ma) ** 2
    db += (rb[i] - mb) ** 2
  }
  return num / Math.sqrt(da * db)
}

/**
 * ARME UN GUETTEUR sur l'ouverture de la bibliothèque, AVANT le clic réel.
 *
 * Le `MutationObserver` se déclenche en microtâche, donc APRÈS que
 * `togglePopover` a prévenu ses abonnés — c'est-à-dire après que la passe de
 * vignettes a armé SON `requestAnimationFrame`. Le nôtre s'inscrit donc derrière
 * le sien, dans la MÊME frame : quand notre rappel tourne, la passe a eu lieu si
 * elle tenait dans la frame, et n'a pas eu lieu sinon. C'est ce qui fait du cas
 * 1 une mesure de RENDU et pas une attente arbitraire.
 */
async function guetterOuverture(page) {
  await page.evaluate(() => {
    window.__b4 = { pret: false }
    const el = document.getElementById('brosses')
    const mo = new MutationObserver(() => {
      if (!el.classList.contains('ouvert')) return
      mo.disconnect()
      const t0 = performance.now()
      requestAnimationFrame(() => {
        window.__b4 = { pret: true, mur: performance.now() - t0, cout: window.__encre.tools.coutVignettes() }
      })
    })
    mo.observe(el, { attributes: true, attributeFilter: ['class'] })
  })
}

const bibliothequeOuverte = (page) =>
  page.evaluate(() => document.getElementById('brosses')?.classList.contains('ouvert') === true)

/**
 * OUVRE LA BIBLIOTHÈQUE ET LE VÉRIFIE — jusqu'à trois tentatives, et rend l'état
 * réel plutôt que de le supposer.
 *
 * ⚠️ Un `page.click('#btn-brosse')` suivi d'une attente fixe N'EST PAS une
 * ouverture : mesuré au banc, le popover est resté fermé sur un arbre témoin
 * fraîchement rechargé, et le clic suivant a attendu trente secondes une brosse
 * invisible avant de faire tomber la campagne sur une exception — c'est-à-dire
 * sur un message qui n'accuse pas la bonne chose. La boucle de vérification est
 * celle de `banc-brosses`, reprise pour la même raison.
 */
async function ouvrirBibliotheque(page) {
  for (let i = 0; i < 3 && !(await bibliothequeOuverte(page)); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(150)
  }
  return bibliothequeOuverte(page)
}

/** Le Brush Studio est-il ouvert ? Lu sur SON BLOC D'ESSAI, la surface qu'on
 * s'apprête à mesurer, et non sur une classe : un panneau qui porte la bonne
 * classe mais dont le pad fait 0 × 0 ne servirait à rien ici. */
const studioOuvert = (page) =>
  page.evaluate(() => {
    const c = document.getElementById('studio-pad')
    if (c === null) return false
    const r = c.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  })

/**
 * OUVRE LE BRUSH STUDIO SUR LE STYLO, par le geste Procreate, sans SUPPOSER
 * quel outil est actif.
 *
 * ⚠️ C'EST LE DEUXIÈME DÉFAUT D'INSTRUMENT DE CETTE TRANCHE, et le même que le
 * premier sous un autre visage. Le premier jet tapait DEUX fois : « le premier
 * tap sélectionne, le second ouvre l'éditeur ». Vrai — sauf que le Stylo est
 * l'outil d'USINE : sur une page neuve il est DÉJÀ actif, donc le premier tap
 * ouvrait le Studio, ce qui referme la bibliothèque (`closePopovers`), et le
 * second attendait trente secondes un bouton devenu invisible. Le banc supposait
 * un état au lieu de le lire. On tape donc UNE fois, on REGARDE, et on
 * recommence seulement si le Studio n'est pas là.
 */
async function ouvrirStudioSur(page, titre) {
  for (let i = 0; i < 2 && !(await studioOuvert(page)); i++) {
    if (!(await ouvrirBibliotheque(page))) return false
    await page.click(`#brosses .grille button[title="${titre}"]`)
    await page.waitForTimeout(300)
  }
  return studioOuvert(page)
}
const ouvrirStudioSurStylo = (page) => ouvrirStudioSur(page, 'Stylo (p)')

/**
 * PRÉMISSE DU CAS 9 : la brosse courante est-elle SORTIE de son usine ?
 *
 * Lu sur le bouton « Réinitialiser » de la bibliothèque, qui est grisé tant que
 * la brosse est à ses réglages d'origine — et `estUsine()` (tools.ts) inclut
 * `estIdentitePortee`, donc la COURBE. C'est le verdict du MODÈLE, rendu visible
 * par l'interface : exactement l'oracle que la garde de B2 avait trouvé « sous
 * les yeux » pour le cas du reset.
 *
 * ⚠️ ELLE A REMPLACÉ UNE PRÉMISSE QUI MENTAIT, et c'est le troisième témoin
 * complaisant de cette campagne. Le premier jet prenait l'empreinte de pixels du
 * CARRÉ d'édition : elle changeait bien… parce qu'un posé AJOUTE une poignée, et
 * qu'une poignée dessinée suffit à changer l'image. Le glissement, lui, ne
 * partait pas (les `mouseMoved` de CDP envoyés sans respiration se perdent), le
 * nœud restait SUR la diagonale, la courbe restait numériquement l'identité — et
 * le cas accusait la vignette de ne pas suivre une courbe qui n'avait pas bougé.
 * Un dessin peut changer sans que le modèle change ; un bouton grisé qui
 * s'allume, non.
 */
async function brosseHorsUsine(page) {
  return page.evaluate(() => {
    const b = [...document.querySelectorAll('#brosses .reglage button, #brosses .pied button')].find(
      (x) => x.textContent.trim() === 'Réinitialiser',
    )
    return b === undefined ? null : !b.disabled
  })
}

/** Le curseur « Taille » DE LA BIBLIOTHÈQUE — celui que Reda a sous le doigt
 * quand la grille est ouverte, désigné par son LIBELLÉ et non par un rang.
 * `input` puis `change` : l'événement du geste, puis celui du LÂCHER — c'est la
 * moitié qui manquait au premier jet du cas 7 de `banc-brosses`, et sans elle un
 * réglage posé ne survivait à rien pendant que le banc rendait vert. */
async function poserTaille(page, v) {
  return page.evaluate((valeur) => {
    const r = [...document.querySelectorAll('#brosses .reglage')].find(
      (x) => x.querySelector('label')?.textContent === 'Taille',
    )
    if (r === undefined) return { ok: false, cause: 'rangée « Taille » introuvable' }
    const c = r.querySelector("input[type='range']")
    if (c === null) return { ok: false, cause: 'curseur introuvable' }
    c.value = String(valeur)
    c.dispatchEvent(new Event('input', { bubbles: true }))
    c.dispatchEvent(new Event('change', { bubbles: true }))
    return { ok: true, pose: Number(c.value), modele: window.__encre.tools.settings[window.__encre.tools.tool].size }
  }, v)
}

await jouer('vignettes de brosses', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  try {
    /* ══ 1. LE BUDGET — mesuré AVANT tout le reste, parce qu'il porte sur le
     *      PREMIER ouvert et qu'il n'y en a qu'un par page.
     *
     * Deux grandeurs, et la première seule est une preuve :
     *  - RENDU : à la première frame après le tap, les seize tuiles portent de
     *    l'encre. C'est ce que Reda voit ;
     *  - DÉCLARÉ : `tools.coutVignettes()` rend la durée de la passe. Le code se
     *    déclare ce chiffre à lui-même — il CORROBORE, il ne prouve pas.
     */
    await guetterOuverture(page)
    await page.click('#btn-brosse')
    await page.waitForFunction(() => window.__b4.pret === true, null, { timeout: 10000 })
    const budget = await page.evaluate(() => window.__b4)
    const ouverte = await bibliothequeOuverte(page)
    const tuiles = await page.evaluate(releveTuiles)

    const inkees = tuiles.filter((t) => t.encre > 0).length
    const BUDGET_MS = 50
    j.cas(
      'les SEIZE vignettes sont peintes en UNE frame après le tap, sous le budget annoncé',
      `bibliothèque ouverte, 16 tuiles encrées dès la 1ʳᵉ frame, et \`coutVignettes().ms\` ≤ ${BUDGET_MS} ms pour 16 tuiles`,
      `bibliothèque ${ouverte ? 'ouverte' : 'FERMÉE — le geste n’a pas porté'} · ${inkees}/16 encrées à la 1ʳᵉ frame · passe déclarée ${budget.cout.ms.toFixed(2)} ms pour ${budget.cout.n} tuiles · mur mutation→frame ${budget.mur.toFixed(1)} ms`,
      ouverte === true && inkees === 16 && budget.cout.n === 16 && budget.cout.ms <= BUDGET_MS,
    )

    /* ══ 2. SEIZE TOILES, DE L'ENCRE DANS CHACUNE, PLUS UN NOM ══
     *
     * ⚠️ « la toile existe » ne prouve RIEN (leçon n°48 : le document n'est pas
     * le rendu). Un canvas jamais dessiné est un élément parfaitement valide et
     * parfaitement vide — c'est exactement ce que le premier jet de ce banc a
     * relevé, seize fois, pendant que la grille était restée fermée.
     *
     * Le TEXTE des tuiles est compté aussi : les deux lettres de B2 sont parties
     * et si elles revenaient, elles se superposeraient au trait au lieu de le
     * remplacer. Et l'`aria-label` est ce qui remplace le libellé pour qui ne
     * survole pas — au doigt, une infobulle n'existe pas.
     */
    const sansToile = tuiles.filter((t) => !t.toile)
    const vides = tuiles.filter((t) => t.toile && t.encre === 0)
    const bavardes = tuiles.filter((t) => t.texte !== '')
    const sansAria = tuiles.filter((t) => (t.aria ?? '') === '')
    j.cas(
      'chaque tuile porte une toile ENCRÉE, aucun texte résiduel, son nom en aria-label',
      '16 toiles · 16 encrées · 0 avec du texte · 16 avec un aria-label',
      `${tuiles.length} tuiles · ${tuiles.length - sansToile.length} toiles · ${inkees} encrées · ${bavardes.length} avec texte · ${16 - sansAria.length} avec aria-label` +
        (vides.length > 0 ? ` — VIDES : ${vides.map((t) => t.titre).join(', ')}` : '') +
        ` · toile ${tuiles[0].w}×${tuiles[0].h} px d’appareil · encre par tuile : ${tuiles.map((t, i) => `${BROSSES[i][0]} ${t.encre}`).join(' · ')}`,
      tuiles.length === 16 && sansToile.length === 0 && inkees === 16 && bavardes.length === 0 && sansAria.length === 0,
    )

    /* ══ 2 bis. LA TOILE COUVRE SA TUILE, ET RIEN DE PLUS ══
     *
     * ⚠️ CE CAS EXISTE PARCE QUE SON ABSENCE A LAISSÉ PASSER LA BOUILLIE. Un
     * canvas est un élément REMPLACÉ : posé en absolu avec `inset: 0` mais sans
     * largeur, il ne s'étire pas — il prend sa taille intrinsèque, 300 × 150.
     * Mesuré : seize toiles de 300 × 150 débordant de tuiles de 60 × 42, chacune
     * recouvrant ses voisines… pendant que les trois cas précédents rendaient
     * VERT, parce qu'ils ne regardaient que l'encre. On compare donc les deux
     * rectangles, au demi-pixel près (l'arrondi de la grille CSS).
     */
    const deborde = tuiles.filter(
      (t) => t.rect === null || t.boite.some((v, i) => Math.abs(v - t.rect[i]) > 0.5),
    )
    j.cas(
      'la toile d’aperçu couvre EXACTEMENT sa tuile — ni débordement, ni recouvrement des voisines',
      'les 16 rectangles de toile coïncident avec ceux de leur bouton (± 0,5 px)',
      `${16 - deborde.length}/16 coïncident · tuile ${tuiles[0].boite.map((v) => v.toFixed(1)).join(', ')} · toile ${tuiles[0].rect === null ? 'absente' : tuiles[0].rect.map((v) => v.toFixed(1)).join(', ')}` +
        (deborde.length > 0 ? ` — DÉBORDENT : ${deborde.map((t) => t.titre).join(', ')}` : ''),
      deborde.length === 0,
    )

    /* ══ 3. SEIZE DESSINS DISTINCTS ══ */
    const sigs = tuiles.map((t) => t.sig)
    const doublons = [...new Set(sigs.filter((s, i) => sigs.indexOf(s) !== i))]
    j.cas(
      'les seize vignettes rendent seize dessins DIFFÉRENTS',
      '16 empreintes de pixels distinctes sur 16 tuiles',
      `${new Set(sigs).size} empreintes distinctes sur ${sigs.length}` +
        (doublons.length > 0
          ? ` — DOUBLONS : ${doublons.map((s) => tuiles.filter((t) => t.sig === s).map((t) => t.titre).join(' = ')).join(' | ')}`
          : ''),
      new Set(sigs).size === 16,
    )

    /* ══ 3 bis. ET DISTINCTS À L'ÉCRAN — l'angle de la garde ══
     *
     * Les empreintes du cas 3 viennent de `getImageData`, c'est-à-dire de la
     * MÉMOIRE des toiles. Celles-ci viennent d'une CAPTURE de la page, découpée
     * au rectangle de chaque tuile : elles ont donc traversé la composition —
     * position, empilement, opacité, transformations, feuille de style.
     *
     * C'est la lecture qui aurait attrapé, seule, le défaut des toiles de
     * 300 × 150 : en mémoire elles étaient seize dessins parfaits et distincts ;
     * à l'écran, chacune recouvrait ses voisines.
     */
    const ecran = await empreintesEcran(page, tuiles)
    const doublonsEcran = [...new Set(ecran.filter((v, i) => ecran.indexOf(v) !== i))]
    j.cas(
      'les seize vignettes sont distinctes À L\u2019ÉCRAN, après composition — pas seulement en mémoire',
      '16 empreintes distinctes, découpées dans une capture de la bibliothèque au rectangle de chaque tuile',
      `${new Set(ecran).size} empreintes d\u2019écran distinctes sur ${ecran.length}` +
        (doublonsEcran.length > 0
          ? ` — DOUBLONS : ${doublonsEcran.map((v) => ecran.map((x, i) => (x === v ? tuiles[i].titre : null)).filter(Boolean).join(' = ')).join(' | ')}`
          : ''),
      new Set(ecran).size === 16,
    )

    /* ══ 3 ter. LA VIGNETTE D'UNE BROSSE CORRESPOND À SON TRAIT ══
     *
     * L'angle exact de la garde, et le seul qui empêche seize jolis dessins
     * SANS RAPPORT avec les brosses qu'ils annoncent : on rejoue LE MÊME geste,
     * dans la MÊME géométrie (66 × 42 px), sur le VRAI canvas, brosse par
     * brosse, et on compare l'ordre d'encre à celui des vignettes.
     *
     * ⚠️ POURQUOI UN ORDRE ET NON UNE ÉGALITÉ, et il faut le dire avant de
     * montrer le chiffre : le canvas applique la chaîne d'entrée à l'ingestion
     * (courbe de pression, dynamique de VITESSE, stabilisation, inclinaison) que
     * la vignette ne rejoue pas, et douze des seize brosses ont une dynamique ou
     * une inclinaison d'usine non nulle. Les surfaces d'encre ne peuvent donc pas
     * être égales — mais l'ORDRE, lui, doit tenir : la brosse dont la vignette
     * est la plus grasse doit être celle qui pose le plus d'encre.
     */
    await page.click('#btn-brosse') // referme la bibliothèque avant de tracer
    await page.waitForTimeout(150)
    const surToile = []
    for (const [kind, titre] of BROSSES) {
      const ok = await ouvrirBibliotheque(page)
      if (!ok) { surToile.push({ kind, encre: -1 }); continue }
      await page.click(`#brosses .grille button[title="${titre}"]`)
      await page.waitForTimeout(100)
      await page.click('#btn-brosse')
      await page.waitForTimeout(100)
      // MÊME géométrie que la tuile (66 × 42), posée au milieu du canvas : le
      // trait est physiquement celui de la vignette, pas une version agrandie.
      const O = [500, 400]
      const pts = []
      for (let i = 0; i < 22; i++) {
        const t = i / 21
        pts.push([
          O[0] + 65.5 * (0.09 + 0.82 * t),
          O[1] + 42 * 0.5 - 42 * 0.1 * Math.sin(2 * Math.PI * t),
          0.35 + 0.65 * Math.sin(Math.PI * t),
        ])
      }
      const h = await import('./harnais.mjs')
      await h.geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const encre = await page.evaluate(async (o) => {
        const E = window.__encre
        const b = await E.exporter({ cadre: 'vue', telecharger: false })
        if (!b.ok) return -1
        let n = 0
        for (let x = o[0] - 10; x < o[0] + 80; x++) {
          for (let y = o[1] - 10; y < o[1] + 55; y++) {
            const p = E.exportPixel(x, y)
            if (p !== null && p[3] > 0 && p[0] < 240) n++
          }
        }
        return n
      }, O)
      surToile.push({ kind, encre })
      await page.evaluate(() => window.__encre.history.undo())
      await frame(page, 3)
    }
    const encreVignette = tuiles.map((t) => t.encre)
    const encreToile = surToile.map((x) => x.encre)
    const rho = spearman(encreVignette, encreToile)
    const nom = (i) => BROSSES[i][0]
    const classement = (v) => v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => nom(i)).join(' < ')
    j.cas(
      'la vignette d\u2019une brosse correspond à SON trait — même geste sur le vrai canvas, même ordre d\u2019encre',
      'corrélation de rang de Spearman ≥ 0,85 entre l\u2019encre des 16 vignettes et celle des 16 traits réels, et aucun trait muet',
      `ρ = ${rho.toFixed(3)} · vignettes : ${classement(encreVignette)} · toile : ${classement(encreToile)}`,
      encreToile.every((n) => n > 0) && rho >= 0.85,
    )

    // On remet la bibliothèque ouverte et le Fusain actif pour la suite.
    await ouvrirBibliotheque(page)
    await frame(page, 2)

    /* ══ 4. LA VIGNETTE SUIT LE RÉGLAGE — AU CURSEUR RÉEL ══
     *
     * Le geste de Reda et rien d'autre : la bibliothèque est ouverte, il tape le
     * Fusain, il tire le curseur « Taille » de ce même panneau. On relève les
     * seize AVANT et APRÈS ; SA tuile doit changer, les QUINZE autres non.
     *
     * ⚠️ C'est la SPÉCIFICITÉ qui fait la preuve, pas le changement. Un
     * mécanisme qui repeindrait les seize à chaque cran de curseur passerait un
     * cas « ça change » et raterait tout : il coûterait seize fois trop cher et
     * ne dirait plus quelle brosse a bougé.
     *
     * ⚠️ LE RELEVÉ « AVANT » EST PRIS APRÈS AVOIR TAPÉ LE FUSAIN, pas avant :
     * le tap le rend ACTIF, donc change son encre (`--sur-accent` sur le bleu) et
     * celle de la tuile qu'il détrône. Relever plus tôt aurait fait bouger TROIS
     * tuiles et le cas aurait accusé le mécanisme d'une faute qui n'est pas la
     * sienne.
     */
    await page.click('#brosses .grille button[title="Fusain"]')
    await frame(page, 2)
    const avant = await page.evaluate(releveTuiles)
    const poseur = await poserTaille(page, 52)
    await frame(page, 2)
    const apres = await page.evaluate(releveTuiles)

    const iFusain = BROSSES.findIndex(([k]) => k === 'fusain')
    const bouges = apres.map((t, i) => (t.sig !== avant[i].sig ? t.titre : null)).filter((x) => x !== null)
    j.cas(
      'régler la TAILLE au curseur de la bibliothèque repeint la vignette de CETTE brosse, et d’aucune autre',
      'Fusain porté à 52 px au curseur : son empreinte change et son encre grossit, les 15 autres sont identiques au bit',
      poseur.ok === false
        ? `curseur injouable : ${poseur.cause}`
        : `posé ${poseur.pose} px (modèle ${poseur.modele}) · tuiles changées : ${bouges.length === 0 ? 'aucune' : bouges.join(', ')} · fusain ${avant[iFusain].sig}→${apres[iFusain].sig} (encre ${avant[iFusain].encre}→${apres[iFusain].encre})`,
      poseur.ok === true &&
        Math.abs(poseur.modele - 52) < 1e-6 &&
        bouges.length === 1 &&
        bouges[0] === 'Fusain' &&
        apres[iFusain].encre > avant[iFusain].encre,
    )

    /* ══ 5. L'ENCRE LIT LE THÈME D'INTERFACE ══
     *
     * Une encre noire en dur serait invisible en thème sombre, et l'inverse en
     * clair. On bascule donc par le VRAI chemin — le panneau de préférences,
     * dont les boutons écoutent `pointerdown` — puis on rouvre la bibliothèque.
     *
     * ⚠️ CE CHEMIN EST AUSSI LE PIRE CAS DU CACHE : ouvrir les préférences FERME
     * la bibliothèque (exclusivité des popovers), le changement de thème arrive
     * donc pendant qu'elle est fermée, et les vignettes doivent quand même
     * revenir repeintes. C'est le rattrapage à l'ouverture qui est éprouvé ici,
     * autant que la couleur.
     *
     * ⚠️ LA TUILE ACTIVE EST COMPTÉE À PART, et c'est le sujet même du cas :
     * elle est peinte sur `--accent-appui`, un bleu franc IDENTIQUE dans les deux
     * thèmes, donc son encre reste claire (`--sur-accent`) des deux côtés. La
     * mélanger aux quinze autres aurait tiré la moyenne et masqué l'effet
     * cherché. C'est elle qui prouve que l'encre suit l'ÉTAT de la tuile et pas
     * seulement le thème.
     */
    const avantTheme = await page.evaluate(() => window.__encre.apparenceEtat())
    await page.click('#btn-brosse') // referme la bibliothèque
    await page.waitForTimeout(150)
    await page.click('#btn-actions')
    await page.waitForTimeout(200)
    await page.click('#hub-tab-prefs')
    await page.waitForTimeout(200)
    await page.click('[data-apparence-choix="clair"]')
    await page.waitForTimeout(200)
    await page.click('#btn-actions') // referme les préférences
    await page.waitForTimeout(200)
    const apresTheme = await page.evaluate(() => window.__encre.apparenceEtat())
    await page.click('#btn-brosse') // rouvre la bibliothèque
    await frame(page, 3)
    const clair = await page.evaluate(releveTuiles)

    const moy = (liste) => (liste.length === 0 ? -1 : liste.reduce((s, t) => s + t.clarte, 0) / liste.length)
    const inactivesSombre = apres.filter((t) => !t.actif)
    const inactivesClair = clair.filter((t) => !t.actif)
    const activeSombre = apres.find((t) => t.actif)
    const activeClair = clair.find((t) => t.actif)
    // PRÉMISSE : le thème a-t-il RÉELLEMENT basculé ? Sans ce contrôle, un
    // panneau qui ne s'ouvre pas rendrait « rien n'a changé » et le cas
    // accuserait la vignette d'une faute qui n'est pas la sienne.
    const bascule = avantTheme.portee === 'sombre' && apresTheme.portee === 'clair'
    j.cas(
      'l’encre des vignettes lit le THÈME — et la tuile ACTIVE garde son encre claire sur son bleu',
      'après bascule en clair : les 15 tuiles inactives passent d’une encre claire (> 200) à une encre sombre (< 100), et la tuile active reste claire (> 200) des deux côtés',
      bascule === false
        ? `PRÉMISSE ROMPUE : le thème n’a pas basculé (${avantTheme.portee} → ${apresTheme.portee}, attribut ${apresTheme.attribut})`
        : `inactives ${moy(inactivesSombre).toFixed(0)} → ${moy(inactivesClair).toFixed(0)} (${inactivesSombre.length}/${inactivesClair.length} comptées) · active ${activeClair?.titre} ${activeSombre?.clarte.toFixed(0)} → ${activeClair?.clarte.toFixed(0)}`,
      bascule === true &&
        inactivesSombre.length === 15 &&
        inactivesClair.length === 15 &&
        moy(inactivesSombre) > 200 &&
        moy(inactivesClair) < 100 &&
        activeSombre !== undefined && activeClair !== undefined &&
        activeSombre.clarte > 200 && activeClair.clarte > 200,
    )

    j.cas(
      'aucune erreur de page pendant la campagne',
      '0 pageerror',
      String(erreurs.length) + (erreurs.length > 0 ? ' — ' + erreurs.join(' | ') : ''),
      erreurs.length === 0,
    )

    /* ══ 9. LA COURBE DE PRESSION D'UNE BROSSE N'ATTEINT QUE SA TUILE ══
     *
     * La vignette applique `shapePressureDe(kind, p)` — la courbe de LA TUILE,
     * pas celle de l'outil actif. Le cas éprouve la seule chose qui distingue
     * les deux : on édite la courbe d'UNE brosse et on regarde les seize.
     *
     * ⚠️ POURQUOI CE CAS EXISTE, ET POURQUOI IL NE POUVAIT PAS ÊTRE REMPLACÉ PAR
     * « les empreintes ne bougent pas sur installation neuve » : à l'usine
     * toutes les courbes sont l'identité, donc la version FAUSSE de ce code
     * (`shapePressure`, qui lit l'outil actif) rendrait exactement le même vert.
     * Un banc qui ne teste que l'identité déclare neutre ce qui ne fait rien, et
     * ne dit rien de ce qui agit.
     *
     * ⚠️ LE GESTE EST CELUI DE REDA, pas un setter : on ouvre le Studio sur le
     * Fusain, on va dans la section « Apple Pencil », et on TIRE une poignée
     * dans le carré de la courbe (posé au milieu — ce qui ajoute un nœud — puis
     * glissement vers le haut). `remplacerCourbe` n'aurait de toute façon pas
     * fait l'affaire : elle prend une PORTÉE, pas une clef, donc elle écrit elle
     * aussi la courbe de l'outil actif.
     *
     * ⚠️ PRÉMISSE VÉRIFIÉE SUR LE MODÈLE : le bouton « Réinitialiser » de la
     * bibliothèque, grisé tant que la brosse est d'usine, doit s'être ALLUMÉ
     * (`estUsine` inclut l'identité de la courbe). Sans elle, un geste qui rate
     * rendrait « aucune tuile n'a changé » et le cas accuserait la vignette
     * d'une faute qui serait celle de l'instrument — cf. `brosseHorsUsine`, qui
     * raconte la version de cette prémisse qui a menti.
     */
    /**
     * ⚠️ SUR LA PLUME, PAS SUR LE FUSAIN, et c'est la prémisse qui l'impose : le
     * cas 4 a porté le Fusain à 52 px, il n'est donc PLUS d'usine et le bouton
     * « Réinitialiser » est déjà allumé — la prémisse ne pourrait plus rien
     * mesurer sur lui. La Plume d'encrage n'a été touchée par aucun cas
     * précédent. (Trouvé en relisant l'ordre des cas, pas au rouge : un cas qui
     * dépend de l'état laissé par un autre doit le dire.)
     */
    await page.click(`#brosses .grille button[title="Plume d'encrage"]`)
    await frame(page, 2)
    // Relevé pris APRÈS le tap : le tap rend la Plume ACTIVE, donc change SON
    // encre et celle de la tuile qu'elle détrône (cf. le ⚠️ du cas 4).
    const avantCourbe = await page.evaluate(releveTuiles)
    const usineAvant = await brosseHorsUsine(page)
    const studioPlume = await ouvrirStudioSur(page, "Plume d'encrage")
    if (studioPlume) {
      // La courbe de pression vit dans la section « Apple Pencil ».
      // Les boutons de section écoutent `pointerdown` (comme le reste du
      // projet) et vivent dans `#studio-sections`. On le désigne par son
      // LIBELLÉ, pas par un rang : l'ordre des sections a déjà bougé deux fois.
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('#studio-sections button')].find(
          (x) => x.textContent.trim().startsWith('Apple Pencil'),
        )
        if (b === undefined) return false
        const r = b.getBoundingClientRect()
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
        return true
      })
      await page.waitForTimeout(400)
      const boite = await page.evaluate(() => {
        const c = document.querySelector('canvas.courbe-pression')
        if (c === null) return null
        const r = c.getBoundingClientRect()
        return r.width < 20 ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      if (boite !== null) {
        const cx = boite.x + boite.w * 0.5
        const cy = boite.y + boite.h * 0.5
        // ⚠️ DES RESPIRATIONS ENTRE LES MOUVEMENTS. Enchaînés sans attente, les
        // `mouseMoved` de CDP se perdent : le posé ajoutait bien une poignée
        // (donc le carré changeait d'image) mais elle ne bougeait PAS, le nœud
        // restait sur la diagonale, et la courbe restait numériquement
        // l'identité. Mesuré : sans les attentes, la courbe enregistrée valait
        // `[[0,0],[0.5,0.5],[1,1]]` ; avec, `[[0,0],[0.50,0.82],[1,1]]`.
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1, buttons: 1 })
        await page.waitForTimeout(60)
        for (let i = 1; i <= 8; i++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx, y: cy - (boite.h * 0.32 * i) / 8, button: 'left', buttons: 1 })
          await page.waitForTimeout(25)
        }
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: cy - boite.h * 0.32, button: 'left', clickCount: 1, buttons: 0 })
        await page.waitForTimeout(300)
      }
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    await ouvrirBibliotheque(page)
    await frame(page, 3)
    const apresCourbe = await page.evaluate(releveTuiles)
    const iPlume = BROSSES.findIndex(([k]) => k === 'plume')
    const bougesCourbe = apresCourbe
      .map((t, i) => (t.sig !== avantCourbe[i].sig ? t.titre : null))
      .filter((x) => x !== null)
    const usineApres = await brosseHorsUsine(page)
    // La prémisse est le verdict du MODÈLE : le Fusain était d'usine, il ne
    // l'est plus. Le seul réglage qu'on ait touché est sa courbe.
    const premisseCourbe = studioPlume && usineAvant === false && usineApres === true
    j.cas(
      'éditer la courbe de pression d\u2019UNE brosse ne change QUE sa vignette',
      'poignée tirée dans le carré du Studio sur la Plume d\u2019encrage : sa tuile change d\u2019empreinte, les 15 autres sont identiques au bit',
      premisseCourbe === false
        ? `PRÉMISSE ROMPUE : le geste n\u2019a pas porté (studio ${studioPlume}, hors-usine ${usineAvant} → ${usineApres}) — le cas ne conclut rien sur la vignette`
        : `Plume hors usine ${usineAvant} → ${usineApres} · tuiles changées : ${bougesCourbe.length === 0 ? 'aucune' : bougesCourbe.join(', ')} · plume ${avantCourbe[iPlume].sig} → ${apresCourbe[iPlume].sig}`,
      premisseCourbe === true && bougesCourbe.length === 1 && bougesCourbe[0] === "Plume d'encrage",
    )

    /* ══ 8. UNE ÉCRITURE DE RÉGLAGE NE NOTIFIE QU'UNE FOIS ══
     *
     * Le second temps de l'invariant « une porte » — défaut relevé par la garde
     * en relecture de B3 : `setFacet` notifie le moteur (`this.changed()`) et les
     * sept appelants avaient GARDÉ leur notification par-dessus. La même fonction
     * partait deux fois par `input`, soit 400 passages sur un glissement de
     * 200 px, dont 200 `clearSelection` de trop.
     *
     * ⚠️ IL N'Y A PAS DE COMPTEUR POSSIBLE, et c'est le cœur du problème
     * d'instrument. Le rappel est une flèche créée en ligne dans `main.ts` ; sa
     * SEULE référence stockée est `tools.changed`. Remplacer `tools.changed` ne
     * touche donc PAS le `onChange()` que les gestionnaires appellent en direct
     * — ils ferment sur le paramètre d'`install`, pas sur le champ. Un compteur
     * posé là compterait 1 avant comme après le correctif : il ne prouverait
     * rien. (Le second appel n'a d'ailleurs AUCUN effet observable : la garde l'a
     * dit, les trois actions du rappel sont idempotentes.)
     *
     * ON MESURE DONC PAR L'ABSENCE, avec un témoin complice. On neutralise
     * `tools.changed` — le compteur ne rappelle PAS la flèche — et on regarde si
     * les effets du rappel se produisent quand même. S'ils se produisent, c'est
     * qu'un SECOND notifiant existe, et c'est le seul moyen de le voir.
     *
     * Le témoin est l'ANNEAU DE GOMME : `main.ts` fait `updateEraserCursor(-100,
     * -100)` à chaque notification, ce qui EFFACE l'anneau que le dernier
     * mouvement de souris avait laissé sous le curseur. Il est dessiné sur la
     * scène Pixi, donc lu dans une CAPTURE — le rendu, pas un drapeau.
     */
    await page.click('#btn-brosse') // referme la bibliothèque
    await page.waitForTimeout(150)
    await page.click('#btn-gomme')
    await page.waitForTimeout(200)
    const ANNEAU = { x: 520, y: 420 }
    const boiteAnneau = { x: ANNEAU.x - 40, y: ANNEAU.y - 40, width: 80, height: 80 }
    // Un VRAI mouvement de souris : c'est lui qui pose l'anneau sous le curseur.
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ANNEAU.x, y: ANNEAU.y, button: 'none' })
    await frame(page, 3)
    const encrePres = async () => {
      const png = await page.screenshot({ clip: boiteAnneau })
      return page.evaluate(async (b64) => {
        const img = new Image()
        await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = 'data:image/png;base64,' + b64 })
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height).data
        // Le fond est UNIFORME dans cette boîte (papier nu) : on compte les
        // pixels qui s'en écartent. L'anneau est le seul écart possible.
        const fond = [d[0], d[1], d[2]]
        let n = 0
        for (let i = 0; i < d.length; i += 4) {
          if (Math.abs(d[i] - fond[0]) + Math.abs(d[i + 1] - fond[1]) + Math.abs(d[i + 2] - fond[2]) > 12) n++
        }
        return n
      }, png.toString('base64'))
    }
    const anneauAvant = await encrePres()
    // Neutralisation + compteur. `private` de TypeScript est effacé à
    // l'exécution : le champ est bien là.
    await page.evaluate(() => {
      const t = window.__encre.tools
      window.__b4vrai = t.changed
      window.__b4n = 0
      t.changed = () => { window.__b4n++ }
    })
    await page.evaluate(() => {
      const c = document.getElementById('curseur-taille')
      c.value = String(Math.min(60, Number(c.value) + 9))
      c.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await frame(page, 3)
    const anneauApres = await encrePres()
    const notifs = await page.evaluate(() => window.__b4n)
    j.cas(
      'une écriture de réglage au curseur ne notifie le moteur qu\u2019UNE fois — la porte, et personne d\u2019autre',
      'porte neutralisée : elle est appelée 1 fois, et l\u2019anneau de gomme SURVIT (aucun second notifiant ne l\u2019a effacé)',
      `porte appelée ${notifs} fois · anneau ${anneauAvant} → ${anneauApres} px`,
      anneauAvant > 50 && notifs === 1 && anneauApres >= anneauAvant * 0.9,
    )

    /* ══ CONTRE-PREUVES — sans elles, ce banc ne conclut rien (leçon n°95) ══ */

    /** n°1 — L'EMPREINTE DISCRIMINE-T-ELLE ? Le cas 3 compte seize empreintes
     * distinctes. Si deux tuiles aussi éloignées que le Fusain (20 px d'usine,
     * embout droit, gros fuseaux) et le Traceur technique (2 px, rond, sans
     * fuseau) rendaient la MÊME empreinte, l'instrument ne mesurerait rien. */
    const iTraceur = BROSSES.findIndex(([k]) => k === 'traceur')
    j.cas(
      'le Fusain et le Traceur technique dessineraient la même vignette',
      'les deux empreintes de pixels sont égales',
      `fusain ${apres[iFusain].sig} (encre ${apres[iFusain].encre}) · traceur ${apres[iTraceur].sig} (encre ${apres[iTraceur].encre})`,
      apres[iFusain].sig === apres[iTraceur].sig,
      { contrePreuve: true },
    )

    /** n°2 — LE CAS 4 SAIT-IL VOIR UNE TUILE QUI N'A PAS BOUGÉ ? Il exige
     * qu'UNE seule tuile change. S'il suffisait qu'une voisine bouge aussi pour
     * qu'il passe, il mesurerait le mouvement et non la spécificité. On lui pose
     * donc la question à l'envers : le Stylo a-t-il bougé pendant qu'on réglait
     * le Fusain ? */
    const iStylo = BROSSES.findIndex(([k]) => k === 'pen')
    j.cas(
      'régler le Fusain aurait aussi repeint la vignette du Stylo',
      'l’empreinte du Stylo change entre les deux relevés',
      `stylo ${avant[iStylo].sig} → ${apres[iStylo].sig}`,
      avant[iStylo].sig !== apres[iStylo].sig,
      { contrePreuve: true },
    )

    /** n°3 — L'ANNEAU VOIT-IL SEULEMENT QUELQUE CHOSE ? Le cas 8 conclut « aucun
     * second notifiant » d'un anneau qui SURVIT. Si cet anneau survivait aussi à
     * une VRAIE notification, il ne mesurerait rien et le cas serait un décor. On
     * rend donc la porte à la vraie flèche et on refait le même geste : l'anneau
     * doit DISPARAÎTRE.
     *
     * ⚠️ ELLE REPOSE SON PROPRE ANNEAU, et c'est un correctif : la première
     * version réutilisait celui du cas 8. Joué sous sabotage — le `onChange()`
     * d'un curseur remis — le cas 8 avait DÉJÀ effacé l'anneau, la contre-preuve
     * trouvait 0 et concluait « 0 est encore là » : elle PASSAIT, et le harnais
     * l'a signalée « BANC COMPLAISANT ». Une contre-preuve sans garde de prémisse
     * ment dans la seule exécution où elle compte. Elle redessine donc son
     * témoin, VÉRIFIE qu'il est là, et le dit si ce n'est pas le cas. */
    await page.evaluate(() => {
      window.__encre.tools.changed = window.__b4vrai
    })
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ANNEAU.x, y: ANNEAU.y, button: 'none' })
    await frame(page, 3)
    const anneauRepose = await encrePres()
    await page.evaluate(() => {
      const c = document.getElementById('curseur-taille')
      c.value = String(Math.max(6, Number(c.value) - 9))
      c.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await frame(page, 3)
    const anneauVraie = await encrePres()
    j.cas(
      'l\u2019anneau de gomme survivrait même à une VRAIE notification',
      'anneau reposé sous le curseur (prémisse), puis encore là après un réglage porte rebranchée',
      anneauRepose <= 50
        ? `PRÉMISSE ROMPUE : aucun anneau à effacer (${anneauRepose} px) — la contre-preuve ne conclut rien`
        : `anneau ${anneauRepose} → ${anneauVraie} px après rebranchement`,
      anneauRepose > 50 && anneauVraie >= anneauRepose * 0.9,
      { contrePreuve: true },
    )

    /* ══ 6 & 7. LES DEUX NEUTRES ══ */
    if (TEMOIN === '') {
      j.note('NEUTRES NON JOUÉS : `ENCRE_TEMOIN` n’est pas défini — ni le pad du Studio ni le canvas de dessin ne sont couverts par cette exécution.')
      j.cas(
        'neutre · le témoin d’avant-tranche est joignable',
        'ENCRE_TEMOIN pointe un serveur servant l’arbre de base',
        'ENCRE_TEMOIN absent',
        false,
      )
    } else {
      /**
       * ⚠️ L'URL VOYAGE EN ARGUMENT, jamais par `process.env` : le harnais fige
       * son `BASE` à l'import, et un banc qui écrivait l'environnement après
       * coup comparait un arbre à LUI-MÊME (correctif mesuré de B2).
       *
       * ⚠️ STOCKAGE VIERGE DES DEUX CÔTÉS (prémisse B3) : depuis que le réglage
       * courant se persiste, le trait dépend de l'historique du profil. La
       * prémisse est VÉRIFIÉE et remontée — si le stockage ne se vide pas, les
       * cas crient au lieu de mesurer.
       */
      const empreintes = async (url) => {
        const h = await import('./harnais.mjs')
        const s = await h.ouvrir({ query: SEMIS, w: 1280, h: 800, base: url })
        try {
          const vierge = await s.page.evaluate(() => {
            localStorage.clear()
            return localStorage.length === 0
          })
          await s.page.reload({ waitUntil: 'load' })
          await s.page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await h.frame(s.page, 3)
          if (!vierge) return { vierge: false, cause: 'le stockage ne s’est pas vidé (navigation privée ? quota ?)' }

          /* — NEUTRE n°1 : le PAD du Brush Studio —
           *
           * C'est le neutre de l'EXTRACTION : `dessinerPad` ne construit plus
           * son chemin lui-même, il appelle `peindreGeometrie`. Le pad doit
           * rendre exactement les mêmes pixels.
           *
           * ⚠️ AU STYLO, et c'est une condition de REPRODUCTIBILITÉ, pas un
           * choix esthétique : le pad rejoue la chaîne d'entrée à chaque
           * redessin, et la dynamique de vitesse lit les HORODATAGES des
           * événements — qui ne sont jamais deux fois les mêmes. Le Stylo a une
           * dynamique et une inclinaison d'usine NULLES (tables `USINE` de
           * `dynamics.ts` et `tilt.ts`), donc `courber` court-circuite et le pad
           * ne dépend plus que des coordonnées et de la pression, toutes deux
           * posées par nous. Sur un Fusain (dyn +0,25, tilt 0,9) ce neutre aurait
           * été instable POUR UNE RAISON QUI N'EST PAS LA TRANCHE.
           */
          if (!(await ouvrirStudioSurStylo(s.page))) {
            return { vierge: true, pad: null, dessin: null, cause: 'le Brush Studio ne s’ouvre pas sur le Stylo' }
          }
          await h.frame(s.page, 3)
          const boite = await s.page.evaluate(() => {
            const c = document.getElementById('studio-pad')
            if (c === null) return null
            const r = c.getBoundingClientRect()
            return r.width < 1 || r.height < 1 ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
          })
          if (boite === null) return { vierge: true, pad: null, dessin: null, cause: 'le bloc d’essai du Studio ne s’ouvre pas' }
          const ptsPad = []
          for (let i = 0; i <= 30; i++) {
            const t = i / 30
            ptsPad.push([
              boite.x + boite.w * (0.15 + 0.7 * t),
              boite.y + boite.h * (0.5 - 0.25 * Math.sin(2 * Math.PI * t)),
              0.3 + 0.6 * Math.sin(Math.PI * t),
            ])
          }
          await h.geste(s.cdp, ptsPad, { type: 'pen' })
          await h.frame(s.page, 4)
          const pad = await s.page.evaluate(() => {
            const c = document.getElementById('studio-pad')
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
            let somme = 0
            let encre = 0
            for (let i = 0; i < d.length; i += 4) {
              if (d[i + 3] === 0) continue
              encre++
              const p = i >> 2
              somme = (somme * 31 + d[i] + 7 * d[i + 1] + 13 * d[i + 2] + 17 * d[i + 3] + (p % c.width) + ((p / c.width) | 0)) % 2147483647
            }
            return { somme, encre, w: c.width, h: c.height }
          })
          // On referme le Studio (Échap) pour retrouver le canvas nu.
          await s.page.keyboard.press('Escape')
          await s.page.waitForTimeout(300)
          await h.frame(s.page, 3)

          /* — NEUTRE n°2 : le CANVAS DE DESSIN — */
          const ptsToile = []
          for (let i = 0; i <= 40; i++) ptsToile.push([300 + (680 * i) / 40, 380 + Math.sin(i / 4) * 40, 0.3 + 0.6 * (i / 40)])
          await h.geste(s.cdp, ptsToile, { type: 'pen' })
          await h.frame(s.page, 5)
          const dessin = await s.page.evaluate(async () => {
            const E = window.__encre
            const b = await E.exporter({ cadre: 'vue', telecharger: false })
            if (!b.ok) return null
            let somme = 0
            let n = 0
            for (let y = 300; y < 500; y++) for (let x = 250; x < 1050; x++) {
              const p = E.exportPixel(x, y)
              if (p === null) continue
              somme = (somme * 31 + p[0] + 7 * p[1] + 13 * p[2] + 17 * p[3] + x + y) % 2147483647
              n++
            }
            return { somme, n }
          })
          return { vierge: true, pad, dessin }
        } finally { await s.fermer() }
      }

      const base = await empreintes(TEMOIN)
      const arbre = await empreintes(ARBRE)
      const dit = (e, quoi) =>
        e === null ? 'refus'
          : e.vierge !== true ? 'vierge rompue'
          : e.cause !== undefined ? e.cause
          : e[quoi] === null ? 'absent'
          : String(e[quoi].somme)

      j.cas(
        'NEUTRE · le bloc d’essai du Studio rend le MÊME pad qu’avant l’extraction du remplisseur',
        'même geste au Stylo dans le pad : empreinte de pixels identique entre le témoin et l’arbre, et non vide',
        `témoin ${dit(base, 'pad')} · arbre ${dit(arbre, 'pad')}` +
          (base?.pad != null && arbre?.pad != null ? ` (encre ${base.pad.encre}/${arbre.pad.encre}, toile ${base.pad.w}×${base.pad.h})` : ''),
        base?.vierge === true && arbre?.vierge === true &&
          base.pad != null && arbre.pad != null &&
          base.pad.encre > 0 &&
          base.pad.somme === arbre.pad.somme && base.pad.encre === arbre.pad.encre,
      )

      j.cas(
        'NEUTRE · le canvas de DESSIN est intact au pixel — la tranche est du DOM et ne touche pas le trait',
        'même geste au Stylo sur la toile : empreinte de 800 × 200 px identique entre le témoin et l’arbre',
        `témoin ${dit(base, 'dessin')} · arbre ${dit(arbre, 'dessin')}` +
          (base?.dessin != null && arbre?.dessin != null ? ` (${base.dessin.n}/${arbre.dessin.n} px lus)` : ''),
        base?.vierge === true && arbre?.vierge === true &&
          base.dessin != null && arbre.dessin != null &&
          base.dessin.somme === arbre.dessin.somme && base.dessin.n === arbre.dessin.n,
      )
    }
  } finally {
    await fermer()
  }
})
