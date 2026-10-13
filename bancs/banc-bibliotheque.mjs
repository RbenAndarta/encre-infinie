/**
 * BANC DE LA BIBLIOTHÈQUE VIVANTE (moteur de brosses, tranche L1) — une brosse
 * devient une DÉFINITION qu'on duplique, règle, renomme et supprime, et AUCUN
 * trait posé ne relit jamais sa brosse : il porte son instantané. Joué au vrai
 * Chrome (headless), par les VRAIS contrôles (popover, curseurs, boutons, invite
 * de renommage) et de vrais gestes (CDP, stylet), lu au TAMPON PRÉSENTÉ.
 *
 *  (D) DUPLIQUER : le Stylo réglé hors de son usine sur TOUTES ses familles de
 *      réglages (taille, opacité, lissage, effilage, embout, grain, courbe de
 *      pression, dynamique, stabilisation, inclinaison, couleur) → « Dupliquer »
 *      → la copie « Stylo 2 » est la brosse courante, rangée dans la famille du
 *      Stylo, et son instantané est CELUI de la source, frère pour frère ; la
 *      copie réglée au curseur (taille, opacité) ne touche pas le Stylo ; un
 *      trait tracé avec la copie porte la copie, un trait du Stylo le Stylo ;
 *      récentes, pied du popover ; Renommer / Supprimer grisés sur l'usine.
 *  (P) PERSISTANCE ET INSTANTANÉ (sans `?seed` : la persistance écrit) : un trait
 *      tracé avec la copie ; la copie MODIFIÉE ensuite → l'ancien trait ne change
 *      pas (immédiat, après un aller-retour de zoom ×8, après rechargement) ;
 *      renommée puis rechargée → elle revient, nom et réglages ; supprimée (deux
 *      temps) → le trait reste au pixel, après rechargement aussi, et après un
 *      aller-retour `.encre` ; la base des brosses n'en garde rien ; les trois
 *      sorties de la suppression armée (minuterie, popover, outil).
 *  (X) EXPÉRIMENTAL : une copie de l'Aérographe (`?labo=1`) est rangée sous
 *      « Aérographe » ; rouverte SANS le drapeau, ni sa tuile ni sa récente ne se
 *      montrent (jamais un outil actif sans sa tuile).
 *  (O) À L'OCTET (`ENCRE_TEMOIN_URL`) : un document SANS brosse perso (tracé sur
 *      le TÉMOIN, importé des deux côtés) → IndexedDB et `.encre` réexporté
 *      identiques à l'octet ; et la base des brosses n'est pas créée.
 *  (L) COÛT : `brushParams()` (le seul appel du posé que la tranche touche), en
 *      ns par appel, arbre contre témoin.
 *  (R) RECHARGEMENT NU (garde L1, BLOQUANT) : le dernier réglage d'une perso posé au
 *      curseur du popover — aucun repos, aucun `vider` — puis F5 (deux fois) et
 *      fermeture d'onglet : il revient, comme celui du Stylo (`localStorage`).
 *      ROUGE sans `tx.commit()` : l'écriture du départ mourait avec le document.
 *  (E) LE DRAPEAU EXPÉRIMENTAL TOMBE SOUS LA GOMME (garde L1) : Aérographe → gomme
 *      → drapeau décoché → bouton Brosse : on revient au Stylo, tuile visible (la
 *      base rendait l'Aérographe sans tuile) ; et, invariant FORCÉ (outil =
 *      Aérographe sans tuile), « Dupliquer » refuse et le dit — aucune copie
 *      invisible écrite sur le disque.
 *  (Z) LA DYNAMIQUE À ZÉRO SURVIT (garde L1, préexistant) : le Fusain (usine
 *      +0,25) ramené à 0 dans le Studio est relu 0 après rechargement (la base le
 *      relisait 0,25 : le zéro n'était pas écrit).
 *
 * L2a — PARTAGER SES BROSSES (`.encrebrosse`, `.encrebrosses`) :
 *  (F) FICHIERS, par les vrais boutons (téléchargement et sélecteur capturés) :
 *      un trait posé par la FAÇADE avec la brosse perso (points fixes, donc
 *      reproductible au pixel) ; « Exporter → Brosse » (le fichier relu en Node :
 *      signature, version, nom, moteur, réglages = l'instantané au bit) ;
 *      « Supprimer » ; « Importer » : la brosse revient, réglages AU BIT, et le
 *      même trait posé avec elle est identique AU PIXEL (et sa `BrushOptions` au
 *      JSON près) ; réimportée : « Stylo 2 (2) », l'autre intacte ; « Famille »
 *      et « Toutes » ; une brosse d'USINE exportée revient « Fusain (2) » ;
 *      refus NOMMÉS et rien d'écrit (registre ET base) : fichier tronqué, version
 *      plus récente, document `.encre`, une brosse illisible dans un fichier de
 *      trois (atomique).
 *  (H) EXPÉRIMENTAL : une copie de l'Aérographe importée drapeau décoché — rangée,
 *      cachée (ni tuile ni outil), et c'est DIT.
 *  (G) GLISSER-DÉPOSER (`DataTransfer`) : sur la toile, sur le panneau des
 *      brosses, sur le panneau Partager et sur celui du texte — importé chaque
 *      fois (ces deux panneaux le laissent passer au filet) ; un `.encre` lâché
 *      sur la toile n'importe rien (le document reste) ; un `.txt` non plus.
 *  (A) FAÇADE : `style.brosses` liste la perso ; `style.definir` / `dessin.chemins`
 *      / `dessin.trait` la désignent par son NOM ou son identifiant, et le trait
 *      porte SES réglages ; un nom inconnu est refusé « inconnu » en nommant les
 *      brosses connues ; deux perso du même nom : « ambiguë » ; le preset qui la
 *      nomme survit au rechargement du document (la base le ramenait à « pen »).
 *
 * L2a-bis — LES TROIS DÉFAUTS DE LA GARDE L2a :
 *  (K) PANNE DE DISQUE pendant l'import d'un lot de 3 — la 2e écriture refusée
 *      sur-le-champ (quota levé au `put`, l'injection de la garde), la 2e qui
 *      échoue après coup (la transaction avorte), la base tenue par un autre
 *      onglet (10 s) : mémoire, disque et relecture après F5 disent la même chose,
 *      le lot ENTIER ou RIEN, et UN seul message, vrai (la base : « 3 brosses
 *      importées » puis l'échec de la seule « Lot 3 », lot amputé « Lot 1, 3 »).
 *      Et deux imports du même fichier qui se CHEVAUCHENT : deux noms distincts
 *      (le lot n'est ouvert qu'après le disque — les noms en vol sont réservés).
 *  (V) L'IMPORT D'UNE BROSSE PENDANT UN GESTE — en plein lasso et en plein trait :
 *      l'outil ne change pas, la sélection du lasso est celle du même lasso sans
 *      import, les points du trait ceux du même trait sans import (la base :
 *      l'outil passe à la brosse importée sous la main — sélection posée sous une
 *      brosse, fin du trait passée à sa courbe), et « importée » est dit.
 *  (B) UNE FAMILLE DE 30 Mo dans un fichier de 30 Ko, avec tous les autres
 *      champs libres géants (nom, champs inconnus, mémoires) : la définition
 *      rangée reste petite, la famille bornée, une écriture au repos ≤ 1 ms (la
 *      base : 30 Mo rangés, ~20 ms de `JSON.stringify` par repos).
 *  (T) LES CHAÎNES D'UN FICHIER HOSTILE DANS LES MESSAGES (garde L2a-bis) — un
 *      identifiant, un moteur, un format, une version de 30 Mo, un million de
 *      clefs inconnues, une clef de 30 Mo, un nom de 30 Mo à espaces alternés (et
 *      la normalisation du nom, désormais à la volée, prouvée ÉQUIVALENTE à celle
 *      d'avant sur un corpus) : le toast reste court, la console reçoit
 *      au plus UN avertissement, et le plus grand trou entre deux frames ne dépasse
 *      pas la part inévitable (décoder + parser le manifeste) de plus de 100 ms
 *      (avant : toasts de 31 M caractères, des secondes de gel ; un `console.warn`
 *      par clef inconnue, plus de 20 s).
 *
 * Le CORPUS au pixel (`?seed=100000` ×3 vues, `?seed=8000`, document de Reda,
 * `legacy`) est le banc existant `banc:couverture-temoin`, joué arbre ↔ témoin.
 *
 * ROUGE SUR LA BASE : jouer ce banc avec `ENCRE_URL` = le témoin (pas de bouton
 * « Dupliquer », pas de brosse perso). CONTRE-PREUVES : un décalage d'un pixel se
 * voit (P) ; un instantané altéré d'un seul frère ne vaut pas l'original (D) ; un
 * document d'UN trait de plus n'est pas l'octet du témoin (O). Le SABOTAGE « le
 * trait relit la définition courante au lieu de son instantané » se joue en
 * servant un arbre saboté sur `ENCRE_URL` : (P) doit y tomber.
 *
 *     ENCRE_URL=http://127.0.0.1:5490/ ENCRE_TEMOIN_URL=http://127.0.0.1:5491/ npm run banc:bibliotheque
 *     BANC_SEUL=D,P …   (sections)
 */

import { readFileSync } from 'node:fs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { frame, geste, jouer, ouvrir, segment, taperCarte } from './harnais.mjs'
import { choisirOutil } from './pilote.mjs'
import { ouvrirStudio } from './barre-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://localhost:5173/'
const TEMOIN = process.env.ENCRE_TEMOIN_URL ?? null
const SEUL = process.env.BANC_SEUL?.split(',') ?? null
/** `ENCRE_MODE=legacy` : (P) en meshes individuels (`?legacy=1`), leçon n°27. */
const MODE = process.env.ENCRE_MODE ?? 'direct'
const joue = (k) => SEUL === null || SEUL.includes(k)
const W = 1200
const H = 800
const R = { x: 150, y: 300, w: 900, h: 200 }

/* ───────────────────────────── instruments ───────────────────────────── */

async function capturer(page, r = R) {
  const b64 = await page.evaluate((r) => {
    const E = window.__encre
    const gl = E.gl
    E.app.render()
    const px = new Uint8Array(r.w * r.h * 4)
    gl.readPixels(r.x, gl.drawingBufferHeight - r.y - r.h, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, px)
    let s = ''
    for (let i = 0; i < px.length; i += 0x8000) s += String.fromCharCode(...px.subarray(i, i + 0x8000))
    return btoa(s)
  }, r)
  return Buffer.from(b64, 'base64')
}
/** Pixels différents entre deux captures (lignes du tampon), avec un décalage horizontal optionnel. */
function differents(a, b, decalage = 0, r = R) {
  let n = 0
  for (let j = 0; j < r.h; j++) {
    for (let i = decalage; i < r.w; i++) {
      const p = (j * r.w + i) * 4
      const q = (j * r.w + i - decalage) * 4
      if (a[p] !== b[q] || a[p + 1] !== b[q + 1] || a[p + 2] !== b[q + 2]) n++
    }
  }
  return n
}
/** Pixels ENCRÉS (assez loin du papier) — un trait absent ne se compare pas « identique ». */
function encre(a, r = R) {
  const f = [a[0], a[1], a[2]]
  let n = 0
  for (let i = 0; i < r.w * r.h * 4; i += 4) if (Math.abs(a[i] - f[0]) + Math.abs(a[i + 1] - f[1]) + Math.abs(a[i + 2] - f[2]) > 60) n++
  return n
}
async function stable(page, r = R) {
  let prec = null
  for (let k = 0; k < 40; k++) {
    await page.waitForTimeout(120)
    await frame(page, 3)
    const c = await capturer(page, r)
    if (prec !== null && differents(c, prec, 0, r) === 0) return c
    prec = c
  }
  return prec
}

const visible = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s)
    if (el === null) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, sel)

/** Ouvre la bibliothèque (le popover des brosses) par son bouton, comme la main. */
async function ouvrirBiblio(page) {
  for (let i = 0; i < 3 && !(await visible(page, '#brosses')); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await visible(page, '#brosses'))) throw new Error('la bibliothèque de brosses ne s’ouvre pas')
}
async function fermerBiblio(page) {
  if (await visible(page, '#brosses')) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (await visible(page, '#brosses')) throw new Error('la bibliothèque de brosses ne se ferme pas')
}
/**
 * TL2 — LE POPOVER ALLÉGÉ : les rangées « Gérer », « Exporter », « Importer » ont
 * quitté la bibliothèque. Chaque ancien bouton a une NOUVELLE MAISON, et c'est
 * ICI seulement qu'on le sait : le menu de la carte ACTIVE (Renommer, Supprimer
 * en deux temps, Réinitialiser, Partager) ou le « + » de l'en-tête (Dupliquer la
 * brosse, Partager la famille / mes brosses, Importer). Sur un arbre d'avant
 * (rangées présentes), le bouton de la rangée est joué tel quel.
 */
const DEMENAGE = {
  Dupliquer: ['plus', 'Dupliquer la brosse'],
  Renommer: ['carte', 'Renommer'],
  Supprimer: ['carte', 'Supprimer'],
  Confirmer: ['carte', 'Confirmer'],
  Réinitialiser: ['carte', 'Réinitialiser'],
  Brosse: ['carte', 'Partager'],
  Famille: ['plus', 'Partager la famille'],
  Toutes: ['plus', 'Partager mes brosses'],
  'Un fichier de brosses…': ['plus', 'Importer des brosses'],
}
/** Les rangées d'avant sont-elles là (base) ? */
const rangeesGerer = (page) => page.evaluate(() => [...document.querySelectorAll('#brosses .reglage label')].some((l) => l.textContent === 'Gérer'))
/** Le sujet du menu ouvert (`plus`, `carte`) ou `null`. */
const sujetMenu = (page) =>
  page.evaluate(() => {
    const m = document.getElementById('bib-menu')
    if (m === null || m.hidden) return null
    return m.getAttribute('aria-label') === 'Bibliothèque' ? 'plus' : 'carte'
  })
/** Ouvre le menu voulu (sur la carte ACTIVE pour `carte`) ; vrai s'il vient d'être ouvert. */
async function menuDe(page, sujet) {
  const vu = await sujetMenu(page)
  if (vu === sujet) return false
  if (vu !== null) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(80)
  }
  if (sujet === 'plus') await page.click('#bib-plus')
  else {
    const rayon = await page.evaluate(() => {
      const c = document.querySelector('#brosses .grille button.actif')
      return c instanceof HTMLElement && c.hidden ? (c.dataset.rayon ?? null) : null
    })
    if (rayon !== null) await page.click(`#bib-rayon-${rayon}`)
    await page.click('#brosses .grille button.actif', { button: 'right' })
  }
  await page.waitForTimeout(120)
  return true
}
/** La rangée du menu qui commence par `debut`, marquée pour un clic ; ou `null`. */
const rangeeDuMenu = (page, debut) =>
  page.evaluate((d) => {
    const r = [...document.querySelectorAll('#bib-menu button')].find((x) => x.textContent.trim().startsWith(d))
    if (r === undefined) return null
    r.setAttribute('data-banc-cible', '1')
    return { disabled: r.disabled, title: r.title }
  }, debut)
/** « Réinitialiser » GRISÉ sur une brosse d'origine : depuis TL2, c'est celui du
 * menu du bloc d'essai du Studio (celui du menu de la carte reste actif et DIT
 * le résultat). Studio ouvert par sa porte, lu, refermé par « Terminé ». */
async function reinitStudio(page) {
  if (!(await ouvrirStudio(page))) return null
  await page.click('#studio-pad-menu-btn')
  await page.waitForTimeout(60)
  const r = await page.evaluate(() => {
    const b = document.getElementById('studio-reinit')
    return b === null ? null : { disabled: b.disabled, title: b.title }
  })
  await page.click('#studio-fermer')
  await page.waitForTimeout(120)
  await ouvrirBiblio(page)
  return r
}

/** Le nom que montre le popover : son pied d'avant, ou la carte ACTIVE (TL2 —
 * « la carte bleue le dit », le pied est parti). */
const piedNom = (page) =>
  page.evaluate(() => (document.querySelector('#brosses .nom-outil') ?? document.querySelector('#brosses .grille button.actif .bib-nom'))?.textContent ?? null)
/** RENOMMER la brosse courante par le vrai geste : l'invite système d'avant, ou
 * (TL2) le champ EN PLACE du menu de sa carte, validé par Entrée. */
async function renommer(page, nom) {
  if (await rangeesGerer(page)) {
    page.once('dialog', (d) => void d.accept(nom))
    return cliquerGerer(page, 'Renommer')
  }
  if (!(await cliquerGerer(page, 'Renommer'))) return false
  const champ = page.locator('#bib-menu input[type="text"]')
  await champ.fill(nom)
  await champ.press('Enter')
  await page.waitForTimeout(100)
  return true
}
/** Les quatre emplacements de MÉMOIRE, en glyphes d'avant (« + » vide, « − »
 * courant, le numéro plein) : la rangée du popover, ou (TL2) Studio ›
 * Propriétés, dont les boutons DISENT le geste (Enregistrer · Oublier · Rappeler). */
async function memoireLue(page) {
  if (await rangeesGerer(page)) {
    return page.evaluate(() => {
      const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === 'Mémoire')
      return r ? [...r.querySelectorAll('button')].map((b) => b.textContent) : null
    })
  }
  if (!(await ouvrirStudio(page))) return null
  await page.click('#studio-sections [data-section="proprietes"]')
  await page.waitForTimeout(80)
  const g = await page.evaluate(() =>
    [...document.querySelectorAll('#studio [data-memoire]')].map((b, i) => (b.textContent === 'Enregistrer' ? '+' : b.textContent === 'Oublier' ? '−' : String(i + 1))))
  await page.click('#studio-fermer')
  await page.waitForTimeout(120)
  return g.length === 0 ? null : g
}
/** Tape l'emplacement 1 de la mémoire (popover, ou Studio › Propriétés). */
async function taperMemoire1(page) {
  if (await rangeesGerer(page)) {
    await page.evaluate(() => {
      const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === 'Mémoire')
      r?.querySelector('button')?.setAttribute('data-banc-mem', '1')
    })
    await page.click('[data-banc-mem="1"]')
    await page.waitForTimeout(100)
    return
  }
  await ouvrirStudio(page)
  await page.click('#studio-sections [data-section="proprietes"]')
  await page.waitForTimeout(80)
  await page.click('#studio [data-memoire="0"]')
  await page.waitForTimeout(100)
  await page.click('#studio-fermer')
  await page.waitForTimeout(120)
}

/** Un bouton de la rangée « Gérer » (L1), par son libellé ; `null` s'il n'existe pas (témoin).
 * Le VISIBLE d'abord : « Toutes » est aussi un bouton de la rangée d'échelle de la
 * gomme, cachée hors de la gomme (L2a). */
async function boutonGerer(page, texte) {
  if (!(await rangeesGerer(page)) && DEMENAGE[texte] !== undefined) {
    const [sujet, debut] = DEMENAGE[texte]
    if (texte === 'Réinitialiser') return reinitStudio(page)
    await ouvrirBiblio(page)
    const ouvert = await menuDe(page, sujet)
    const r = await rangeeDuMenu(page, debut)
    await page.evaluate(() => document.querySelector('[data-banc-cible="1"]')?.removeAttribute('data-banc-cible'))
    // Lu, et refermé s'il vient d'être ouvert — un menu laissé ouvert par un
    // geste (suppression armée) reste tel quel.
    if (ouvert) {
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
    }
    return r
  }
  return page.evaluate((t) => {
    const tous = [...document.querySelectorAll('#brosses .reglage button')].filter((x) => x.textContent.trim() === t)
    const b = tous.find((x) => x.getClientRects().length > 0) ?? tous[0]
    return b === undefined ? null : { disabled: b.disabled, title: b.title }
  }, texte)
}
/** TL : les rangées de réglage (Gérer, Exporter, Importer, Mémoire…) sont
 * RANGÉES sous « Réglages », repliées : la main les déplie avant d'y taper. Sans
 * effet sur un arbre d'avant la TL (pas de repli). */
async function deplierReglages(page) {
  const replie = await page.evaluate(() => document.getElementById('bib-reglages-btn')?.getAttribute('aria-expanded') === 'false')
  if (replie) {
    await page.click('#bib-reglages-btn')
    await page.waitForTimeout(60)
  }
}
/** Les NOMS que montrent les Récentes, dans leur ordre — l'onglet « Récentes »
 * ouvert (TL), ou la rangée de puces d'avant. */
async function pucesRecentes(page) {
  if (await visible(page, '#bib-rayon-recentes')) {
    await page.click('#bib-rayon-recentes')
    await page.waitForTimeout(60)
    return page.evaluate(() => [...document.querySelectorAll('#brosses .grille [role="option"]')].filter((b) => !b.hidden).map((b) => b.querySelector('.bib-nom')?.textContent ?? ''))
  }
  return page.evaluate(() => [...document.querySelectorAll('#brosses .recentes button')].map((x) => x.textContent))
}
async function cliquerGerer(page, texte) {
  if (!(await rangeesGerer(page)) && DEMENAGE[texte] !== undefined) {
    const [sujet, debut] = DEMENAGE[texte]
    await ouvrirBiblio(page)
    await menuDe(page, sujet)
    const r = await rangeeDuMenu(page, debut)
    if (r === null) return false
    await page.click('[data-banc-cible="1"]')
    await page.evaluate(() => document.querySelector('[data-banc-cible="1"]')?.removeAttribute('data-banc-cible'))
    await page.waitForTimeout(100)
    return true
  }
  await deplierReglages(page)
  const ok = await page.evaluate((t) => {
    const tous = [...document.querySelectorAll('#brosses .reglage button')].filter((x) => x.textContent.trim() === t)
    const b = tous.find((x) => x.getClientRects().length > 0) ?? tous[0]
    if (b === undefined) return false
    b.setAttribute('data-banc-cible', '1')
    return true
  }, texte)
  if (!ok) return false
  await page.click('[data-banc-cible="1"]')
  await page.evaluate(() => document.querySelector('[data-banc-cible="1"]')?.removeAttribute('data-banc-cible'))
  await page.waitForTimeout(100)
  return true
}
/** Un curseur de la bibliothèque, désigné par son LIBELLÉ (« Taille », « Opacité »), par `input` puis `change`.
 * TL2 : ils ont quitté le popover — ceux de la barre latérale, à côté de lui, les remplacent. */
async function poserCurseur(page, libelle, v) {
  return page.evaluate(({ libelle, v }) => {
    const r = [...document.querySelectorAll('#brosses .reglage')].find((x) => x.querySelector('label')?.textContent === libelle)
    const lateral = { Taille: 'curseur-taille', Opacité: 'curseur-opacite' }[libelle]
    const c = r?.querySelector("input[type='range']") ?? (lateral === undefined ? null : document.getElementById(lateral))
    if (!c) return false
    c.value = String(v)
    c.dispatchEvent(new Event('input', { bubbles: true }))
    c.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, { libelle, v })
}
/** Le Stylo est l'outil d'OUVERTURE : on le vérifie au lieu de retaper sa tuile — un
 * tap sur la tuile ACTIVE ouvre le Studio (geste Procreate), pas la brosse. */
async function surStylo(page) {
  if ((await page.evaluate(() => window.__encre.tools.tool)) !== 'pen') await choisirOutil(page, 'stylo')
}
/** Tape la tuile `titre` (bibliothèque ouverte) — SEULEMENT si elle n'est pas déjà
 * l'active : un tap sur la tuile active ouvre le Studio. */
async function taperTuile(page, titre) {
  const active = await page.evaluate((t) => document.querySelector(`#brosses .grille button[title="${t}"]`)?.classList.contains('actif') ?? null, titre)
  if (active === null) return false
  if (!active) {
    await taperCarte(page, titre)
    await page.waitForTimeout(100)
  }
  return true
}
/** Dans le Studio OUVERT : choisit la section (par son libellé EXACT — « Dynamique »
 * n'est pas « Dynamique de couleur ») et pose le curseur `libelle` à `v`, par
 * `input` puis `change` (le lâcher — un repos du Studio). `v === null` : lit
 * seulement la valeur que le Studio affiche. */
async function studioRegler(page, section, libelle, v) {
  return page.evaluate(({ section, libelle, v }) => {
    const s = [...document.querySelectorAll('#studio-sections button')].find((x) => x.textContent.trim() === section)
    if (s === undefined) return null
    const r = s.getBoundingClientRect()
    s.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + 4, clientY: r.y + 4 }))
    const ligne = [...document.querySelectorAll('#studio-reglages .reglage')].find(
      (x) => x.querySelector('label')?.textContent === libelle && x.getBoundingClientRect().height > 0,
    )
    const c = ligne?.querySelector("input[type='range']")
    if (!c) return { titre: document.getElementById('studio-outil')?.textContent ?? null, curseur: false }
    const lu = Number(c.value)
    if (v !== null) {
      c.value = String(v)
      c.dispatchEvent(new Event('input', { bubbles: true }))
      c.dispatchEvent(new Event('change', { bubbles: true }))
    }
    return { titre: document.getElementById('studio-outil')?.textContent ?? null, curseur: true, lu, apres: Number(c.value) }
  }, { section, libelle, v })
}
/** Referme le Studio par sa croix (un repos). */
async function fermerStudio(page) {
  await page.evaluate(() => document.getElementById('studio-fermer')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
  await page.waitForTimeout(150)
}
/** Attend que l'app d'une page (re)chargée soit prête. */
async function pret(page) {
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await frame(page, 3)
}
const toast = (page) => page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
const outil = (page) => page.evaluate(() => window.__encre.tools.tool)
const biblio = (page) => page.evaluate(() => (typeof window.__encre.tools.bibliotheque === 'function' ? window.__encre.tools.bibliotheque() : null))
const tuiles = (page) => page.evaluate(() => [...document.querySelectorAll('#brosses .grille button')].map((b) => b.title))
const instantane = (page) => page.evaluate(() => (typeof window.__encre.tools.instantane === 'function' ? window.__encre.tools.instantane() : null))

/** Le dernier trait vivant, lu sur le DOCUMENT (leçon n°48). */
const dernierTrait = (page) =>
  page.evaluate(() => {
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    const s = vivants[vivants.length - 1]
    return s ? { id: s.id, n: s.points.length / 3, size: s.brush.size, alpha: s.alpha, clefs: Object.keys(s.brush).sort() } : null
  })
/** Une vague horizontale à pression montante (le geste du banc, toujours le même). */
const vague = (x0, x1, y, n = 70) => {
  const pts = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    pts.push([x0 + (x1 - x0) * t, y + 22 * Math.sin(t * Math.PI * 3), 0.35 + 0.6 * t])
  }
  return pts
}
/** Attend (≤ 5 s) que la bibliothèque relue porte une brosse perso nommée `nom` — la base répond en asynchrone. */
async function attendrePerso(page, nom) {
  for (let k = 0; k < 50; k++) {
    const b = await biblio(page)
    const p = b?.find((x) => !x.usine && x.nom === nom)
    if (p) return p
    await page.waitForTimeout(100)
  }
  return null
}
async function recharger(page) {
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
  await frame(page, 3)
}
/** Tout ce qui est en vol part sur le disque : réglages au repos, brosses, document. */
async function vider(page) {
  await page.evaluate(async () => {
    const t = window.__encre.tools
    t.flushTaper()
    if (typeof t.brossesEcrites === 'function') await t.brossesEcrites()
    await window.__encre.flushEcritures()
  })
}
/** La base des brosses, relue BRUTE (refermée aussitôt). `null` = elle n'existe pas. */
const baseBrosses = (page) =>
  page.evaluate(async () => {
    const noms = (await indexedDB.databases()).map((d) => d.name)
    if (!noms.includes('encre-brosses')) return null
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('encre-brosses')
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
    })
    try {
      if (!db.objectStoreNames.contains('brosses')) return { magasins: Array.from(db.objectStoreNames), brosses: [] }
      const recs = await new Promise((res, rej) => {
        const tx = db.transaction('brosses', 'readonly')
        const q = tx.objectStore('brosses').getAll()
        tx.oncomplete = () => res(q.result)
        tx.onerror = () => rej(tx.error)
      })
      return { magasins: Array.from(db.objectStoreNames), brosses: recs.map((r) => ({ id: r.id, nom: r.nom, moteur: r.moteur, taille: r.reglages?.base?.size })) }
    } finally {
      db.close()
    }
  })

await jouer('BANC DE LA BIBLIOTHÈQUE VIVANTE (L1) — dupliquer, renommer, supprimer ; le trait porte son instantané', async (j) => {
  /* ─────────────── (D) dupliquer : la copie reçoit TOUT, la source ne bouge pas ─────────────── */
  if (joue('D')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      const dup = await boutonGerer(page, 'Dupliquer')
      j.cas('(D) la bibliothèque porte « Dupliquer » (actif sur une brosse)', 'présent, actif', dup, dup !== null && dup.disabled === false)
      if (dup === null) {
        j.cas('(D) une brosse se duplique', 'bouton « Dupliquer »', 'absent — la bibliothèque est une liste fermée', false)
      } else {
        const ren = await boutonGerer(page, 'Renommer')
        const sup = await boutonGerer(page, 'Supprimer')
        // TL2 : la gestion vit dans le menu de la carte, qui ne PROPOSE ni l'un ni
        // l'autre sur une brosse d'usine (Partager, lu dans le même menu, prouve
        // qu'il s'est bien ouvert).
        const tl2 = !(await rangeesGerer(page))
        const partage = tl2 ? await boutonGerer(page, 'Brosse') : null
        j.cas('(D) sur une brosse d’USINE, Renommer et Supprimer sont grisés et disent pourquoi (TL2 : absents du menu de sa carte)', 'grisés, infobulle « usine » · TL2 : absents, Partager présent',
          { ren, sup, partage }, tl2
            ? ren === null && sup === null && partage !== null && partage.disabled === false
            : ren?.disabled === true && sup?.disabled === true && /usine/.test(ren.title) && /usine/.test(sup.title))
        // Le Stylo réglé hors de son usine sur CHAQUE famille de réglages.
        const ref = await instantane(page)
        const essai = {
          ...ref,
          base: { ...ref.base, size: 9, opacity: 0.8, streamline: 0.5, taperStart: 1, taperEnd: 1.5, taperTip: 0.2, taperLie: false, tip: 'flat', grain: 0.3 },
          courbe: [[0, 0], [0.4, 0.7], [1, 1]],
          dyn: 0.3,
          stab: [0.2, 0.3, 0.1],
          tilt: [0.4, 30],
          couleur: [0.1, 0.15, 0, 0, 0.05, 0],
        }
        const pose = await page.evaluate((p) => window.__encre.tools.poserInstantane(p), essai)
        const avant = await instantane(page)
        j.cas('(D) prémisse : le Stylo porte l’essai sur ses SIX familles (base, courbe, dynamique, stabilisation, inclinaison, couleur)',
          'posé, ≠ usine', { pose, dyn: avant?.dyn, stab: avant?.stab, tilt: avant?.tilt, couleur: avant?.couleur, courbe: avant?.courbe },
          pose === true && JSON.stringify(avant) !== JSON.stringify(ref) && avant.dyn === 0.3 && avant.courbe.length === 3)
        await cliquerGerer(page, 'Dupliquer')
        const id = await outil(page)
        const b = await biblio(page)
        const entree = b?.find((x) => x.id === id) ?? null
        j.cas('(D) « Dupliquer » : la copie est la brosse courante, « Stylo 2 », famille du Stylo, moteur Stylo',
          'perso-…, Stylo 2, encrage, pen', entree,
          typeof id === 'string' && id.startsWith('perso-') && entree?.nom === 'Stylo 2' && entree.famille === 'encrage' && entree.moteur === 'pen' && entree.usine === false)
        const t = await tuiles(page)
        j.cas('(D) sa tuile est dans la grille (titre = son nom), les 16 d’usine aussi', '17 tuiles dont « Stylo 2 »', { n: t.length, copie: t.includes('Stylo 2') },
          t.length === 17 && t.includes('Stylo 2') && t.includes('Stylo (p)'))
        const copie = await instantane(page)
        j.cas('(D) l’instantané de la copie EST celui de la source, frère pour frère', 'égaux (JSON)', { egal: JSON.stringify(copie) === JSON.stringify(avant) },
          JSON.stringify(copie) === JSON.stringify(avant))
        j.cas('(D) contre-preuve : un seul frère altéré (dynamique) ne vaut pas l’original', 'égaux (JSON)', 'comparé',
          JSON.stringify({ ...copie, dyn: -0.3 }) === JSON.stringify(avant), { contrePreuve: true })
        // La copie réglée aux CURSEURS du popover (le chemin de la main).
        const c1 = await poserCurseur(page, 'Taille', 11)
        const c2 = await poserCurseur(page, 'Opacité', 0.6)
        const regle = await instantane(page)
        j.cas('(D) la copie se règle aux curseurs (taille 11, opacité 0,6)', '11 · 0.6', { c1, c2, taille: regle?.base?.size, opacite: regle?.base?.opacity },
          c1 && c2 && regle?.base?.size === 11 && regle?.base?.opacity === 0.6)
        j.cas('(D) le popover nomme la copie (son pied ; TL2 : sa carte active)', 'Stylo 2', await piedNom(page), (await piedNom(page)) === 'Stylo 2')
        // Le Stylo n'a pas bougé.
        await taperCarte(page, 'Stylo (p)')
        await page.waitForTimeout(100)
        const stylo = await instantane(page)
        j.cas('(D) régler la copie ne touche pas le Stylo (instantané d’avant, au champ près)', 'égaux', { outil: await outil(page), egal: JSON.stringify(stylo) === JSON.stringify(avant) },
          JSON.stringify(stylo) === JSON.stringify(avant))
        const rec = {
          liste: await page.evaluate(() => window.__encre.tools.brossesRecentes()),
          puces: await pucesRecentes(page),
        }
        j.cas('(D) récentes : le Stylo puis la copie, en tête, et leurs puces', '[pen, perso-…], puces Stylo · Stylo 2', rec,
          rec.liste[0] === 'pen' && rec.liste[1] === id && rec.puces.includes('Stylo') && rec.puces.includes('Stylo 2'))
        // Tracer avec la copie puis avec le Stylo : chaque trait porte SA brosse.
        await taperCarte(page, 'Stylo 2')
        await page.waitForTimeout(100)
        await fermerBiblio(page)
        await geste(cdp, vague(250, 900, 360), { type: 'pen' })
        await frame(page, 3)
        const tc = await dernierTrait(page)
        await choisirOutil(page, 'stylo')
        await geste(cdp, vague(250, 900, 460), { type: 'pen' })
        await frame(page, 3)
        const ts = await dernierTrait(page)
        j.cas('(D) le trait de la copie porte la copie (taille 11, opacité 0,6), celui du Stylo le Stylo (9, 0,8)', '11/0.6 · 9/0.8',
          { copie: tc && [tc.size, tc.alpha], stylo: ts && [ts.size, ts.alpha] },
          tc?.size === 11 && tc?.alpha === 0.6 && ts?.size === 9 && ts?.alpha === 0.8)
        j.cas('(D) un trait ne porte AUCUNE référence de brosse (clefs de `BrushOptions` seules)', 'pas de clef perso/id',
          tc?.clefs, tc !== null && !tc.clefs.some((k) => /perso|brosse|^id$/i.test(k)))
        // « Réinitialiser » une perso la ramène à son POINT DE RETOUR (l'état de sa
        // création), jamais à l'usine de son moteur.
        await ouvrirBiblio(page)
        await taperCarte(page, 'Stylo 2')
        await page.waitForTimeout(100)
        const resetAvant = await boutonGerer(page, 'Réinitialiser')
        const okReset = await cliquerGerer(page, 'Réinitialiser')
        const apresReset = await instantane(page)
        const resetApres = await boutonGerer(page, 'Réinitialiser')
        j.cas('(D) « Réinitialiser » une perso : retour à son point de retour (l’instantané à la duplication, pas l’usine du Stylo), puis grisé',
          'actif → retour exact → grisé', { avant: resetAvant?.disabled, clic: okReset, egal: JSON.stringify(apresReset) === JSON.stringify(avant), apres: resetApres?.disabled },
          resetAvant?.disabled === false && okReset && JSON.stringify(apresReset) === JSON.stringify(avant) && resetApres?.disabled === true)
      }
      j.cas('(D) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (P) persistance, et le trait qui ne relit jamais sa brosse ─────────────── */
  if (joue('P')) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: MODE === 'legacy' ? '?legacy=1' : '', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(P) une brosse perso se crée', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        // RÉGLÉE DANS LE STUDIO (le chemin de la main) : un second tap sur la tuile
        // ACTIVE ouvre le Studio, section « Propriétés », curseur « Taille » ; la
        // croix le referme — un point de repos, où la brosse part sur le disque.
        await taperCarte(page, 'Stylo 2')
        await page.waitForTimeout(200)
        const studio = await studioRegler(page, 'Propriétés', 'Taille', 10)
        await fermerStudio(page)
        // Attendre les écritures DÉJÀ parties (aucune n'est déclenchée ici) : c'est le
        // repos du Studio qui doit l'avoir écrite, pas le banc.
        await page.evaluate(() => window.__encre.tools.brossesEcrites())
        const ecriteAuRepos = await baseBrosses(page)
        j.cas('(P) la copie s’ouvre et se règle dans le STUDIO (titre = son nom), et le repos de fermeture l’écrit sur le disque', 'Stylo 2, taille 10 sur le disque',
          { studio, disque: ecriteAuRepos }, studio?.titre === 'Stylo 2' && studio.curseur === true && ecriteAuRepos?.brosses?.[0]?.taille === 10)
        await fermerBiblio(page)
        await geste(cdp, vague(250, 950, 400), { type: 'pen' })
        const t0 = await dernierTrait(page)
        const img0 = await stable(page)
        j.cas('(P) prémisse : un trait tracé avec la copie, taille 10, encré', 'taille 10, > 2 000 px d’encre', { taille: t0?.size, encre: encre(img0) },
          t0?.size === 10 && encre(img0) > 2000)
        // MODIFIER la brosse APRÈS avoir tracé — l'ancien trait vu à ×1, puis à ×4 et
        // ×8 : deux paliers jamais visités avant la modification, donc une
        // RECUISSON de LOD qui relit le trait (le ×8 de référence vient d'une page
        // jumelle, même geste, sans modification).
        const pose = await page.evaluate(() => window.__encre.pose())
        await ouvrirBiblio(page)
        await poserCurseur(page, 'Taille', 4)
        await poserCurseur(page, 'Opacité', 0.5)
        await fermerBiblio(page)
        const img1 = await stable(page)
        const vues = {}
        for (const z of [4, 8]) {
          await page.evaluate(({ p, z }) => window.__encre.teleporter(0, p.x, p.y, p.zoom * z), { p: pose, z })
          vues[z] = await stable(page)
        }
        await page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), pose)
        const img2 = await stable(page)
        // La page JUMELLE : même brosse (Stylo réglé à 10, copie), même geste, jamais modifiée.
        const J = await ouvrir({ base: BASE, query: '?seed=0' + (MODE === 'legacy' ? '&legacy=1' : ''), w: W, h: H })
        const refs = {}
        try {
          await surStylo(J.page)
          await ouvrirBiblio(J.page)
          await cliquerGerer(J.page, 'Dupliquer')
          await poserCurseur(J.page, 'Taille', 10)
          await fermerBiblio(J.page)
          await geste(J.cdp, vague(250, 950, 400), { type: 'pen' })
          const pj = await J.page.evaluate(() => window.__encre.pose())
          refs[1] = await stable(J.page)
          for (const z of [4, 8]) {
            await J.page.evaluate(({ p, z }) => window.__encre.teleporter(0, p.x, p.y, p.zoom * z), { p: pj, z })
            refs[z] = await stable(J.page)
          }
        } finally {
          await J.fermer()
        }
        const d = { immediat: differents(img0, img1), retour: differents(img0, img2), x4: differents(refs[4], vues[4]), x8: differents(refs[8], vues[8]), jumelle: differents(refs[1], img0), encreX8: encre(refs[8]) }
        j.cas('(P) modifier la brosse APRÈS avoir tracé : l’ancien trait ne change pas à l’écran — immédiat, et au retour à ×1 après ×4 et ×8', '0 px · 0 px',
          { immediat: d.immediat, retour: d.retour }, d.immediat === 0 && d.retour === 0)
        /*
         * La RECUISSON : ×4 et ×8 sont des paliers jamais visités avant la
         * modification, donc le trait y est RE-tessellé — depuis son instantané,
         * ou depuis la brosse modifiée si un défaut la relisait. La référence vient
         * d'une page JUMELLE (même brosse, même geste, jamais modifiée). Deux
         * exécutions d'un trait NEUF ne sont pas égales au pixel (horloge des
         * gestes au grain de Chrome, harnais) : mesuré 8 px à ×1, 8 à ×4, 4 à ×8
         * sur l'arbre (sur ~10 000 px d'encre à ×8). La tolérance de 64 px se juge
         * contre le défaut qu'elle doit voir : le sabotage « le trait relit sa
         * brosse » rend des MILLIERS de pixels (la taille passe de 10 à 4).
         */
        j.cas('(P) …et RECUIT à ×4 et ×8 (paliers jamais visités) : identique à la page jumelle non modifiée, au bruit de l’horloge des gestes près (≤ 64 px)',
          '≤ 64 px · ≤ 64 px', { x4: d.x4, x8: d.x8, bruitX1: d.jumelle, encreX8: d.encreX8 }, d.x4 <= 64 && d.x8 <= 64 && d.encreX8 > 2000)
        // RENOMMER par le vrai bouton (invite système).
        await ouvrirBiblio(page)
        await renommer(page, 'Encre fine')
        const apresNom = await page.evaluate((id) => ({
          nom: window.__encre.tools.nomDe(id),
          tuile: !!document.querySelector('#brosses .grille button[title="Encre fine"]'),
        }), id)
        apresNom.pied = await piedNom(page)
        j.cas('(P) « Renommer » : nom, tuile et pied du popover suivent', 'Encre fine ×3', apresNom,
          apresNom.nom === 'Encre fine' && apresNom.tuile && apresNom.pied === 'Encre fine')
        await renommer(page, '   ')
        await page.waitForTimeout(80)
        const refus = { nom: await page.evaluate((id) => window.__encre.tools.nomDe(id), id), toast: await toast(page) }
        j.cas('(P) un nom VIDE est refusé, et c’est dit', 'nom gardé, « vide »', refus, refus.nom === 'Encre fine' && /vide/.test(refus.toast))
        // La MÉMOIRE de la perso (Brush Size Memory) : l'emplacement 1 enregistre
        // l'état courant (« − » = c'est l'état courant) ; il doit revenir du disque.
        // TL2 : la mémoire est dans Studio › Propriétés (`memoireLue`, `taperMemoire1`).
        const memoire = () => memoireLue(page)
        await taperMemoire1(page)
        const memAvant = await memoire()
        if (await visible(page, '#brosses')) await fermerBiblio(page)
        // RECHARGER.
        await vider(page)
        await recharger(page)
        const relue = await attendrePerso(page, 'Encre fine')
        const img3 = await stable(page)
        const reglee = relue === null ? null : await page.evaluate((id) => {
          const t = window.__encre.tools
          t.choisirBrosse(id)
          const f = t.facets()
          return { taille: f.size.value, opacite: f.opacity.value, nom: f.nom }
        }, relue.id)
        j.cas('(P) rechargée : la brosse perso revient — même id, nom, moteur, et ses DERNIERS réglages (4 · 0,5)', 'Encre fine, pen, 4, 0.5',
          { relue, reglee }, relue !== null && relue.id === id && relue.moteur === 'pen' && reglee?.taille === 4 && reglee?.opacite === 0.5 && reglee?.nom === 'Encre fine')
        await ouvrirBiblio(page)
        const memApres = await memoire()
        await fermerBiblio(page)
        j.cas('(P) rechargée : sa MÉMOIRE revient (emplacement 1 = l’état courant, « − »)', '− + + + des deux côtés', { avant: memAvant, apres: memApres },
          JSON.stringify(memAvant) === '["−","+","+","+"]' && JSON.stringify(memApres) === JSON.stringify(memAvant))
        j.cas('(P) rechargée : l’ancien trait est identique au pixel (relu depuis son instantané)', '0 px', differents(img0, img3), differents(img0, img3) === 0)
        j.cas('(P) contre-preuve : décalée d’un pixel', '0 px', differents(img0, img3, 1), differents(img0, img3, 1) === 0, { contrePreuve: true })
        const bb = await baseBrosses(page)
        j.cas('(P) la base des brosses (à part du document) porte la brosse, à jour', '1 brosse, Encre fine, taille 4', bb,
          bb !== null && bb.brosses.length === 1 && bb.brosses[0].nom === 'Encre fine' && bb.brosses[0].taille === 4)
        // Les TROIS sorties de la suppression armée.
        await ouvrirBiblio(page)
        const tl2 = !(await rangeesGerer(page))
        /** Le menu est-il ouvert ET armé ? (TL2 : l'armement vit dans le menu.) */
        const menuArme = () => page.evaluate(() => {
          const m = document.getElementById('bib-menu')
          return m !== null && !m.hidden && [...m.querySelectorAll('button')].some((x) => x.classList.contains('arme'))
        })
        await cliquerGerer(page, 'Supprimer')
        const arme1 = await boutonGerer(page, 'Confirmer')
        await page.waitForTimeout(4300)
        // La minuterie se lit sur le MÊME menu, resté ouvert (TL2) : la rangée y
        // redevient « Supprimer », sans liseré.
        const apresMinuterie = await boutonGerer(page, 'Supprimer')
        const armeApresMinuterie = tl2 ? await menuArme() : false
        await cliquerGerer(page, 'Supprimer')
        const armeAvantPopover = tl2 ? await menuArme() : true
        await fermerBiblio(page)
        // TL2 : fermer le panneau FERME le menu armé — c'est la sortie ; la
        // relecture d'un menu rouvert ne prouverait rien de plus (neuf, il est
        // désarmé par construction), elle ne fait que vérifier la brosse.
        const armeApresPopover = tl2 ? await menuArme() : false
        await ouvrirBiblio(page)
        const apresPopover = await boutonGerer(page, 'Supprimer')
        await cliquerGerer(page, 'Supprimer')
        const armeAvantPose = tl2 ? await menuArme() : true
        if (tl2) {
          // TL2 : un posé AILLEURS (ici le titre du panneau — le menu couvre la
          // colonne des familles) ferme le menu armé, sans changer d'outil. Avant,
          // on changeait d'outil et l'on revenait sur la perso.
          await page.click('#bib-titre')
          await page.waitForTimeout(100)
        } else {
          await taperCarte(page, 'Stylo (p)')
          await page.waitForTimeout(100)
          await taperCarte(page, 'Encre fine')
          await page.waitForTimeout(100)
        }
        const armeApresPose = tl2 ? await menuArme() : false
        const apresOutil = await boutonGerer(page, 'Supprimer')
        j.cas(tl2
          ? '(P) suppression armée (menu de la carte) : « Confirmer » ; la minuterie (4 s) la désarme DANS le même menu ; la fermeture du popover et un posé hors du menu FERMENT le menu armé'
          : '(P) suppression armée : « Confirmer », puis désarmée par la minuterie (4 s), la fermeture du popover, le changement d’outil',
          tl2 ? 'armé → désarmé (même menu) · armé → menu fermé ×2' : 'armé ; Supprimer ×3',
          { arme1: arme1 !== null, apresMinuterie: apresMinuterie !== null, armeApresMinuterie, armeAvantPopover, armeApresPopover, armeAvantPose, armeApresPose, apresPopover: apresPopover !== null, apresOutil: apresOutil !== null },
          arme1 !== null && apresMinuterie !== null && !armeApresMinuterie && armeAvantPopover && !armeApresPopover && armeAvantPose && !armeApresPose &&
            apresPopover !== null && apresOutil !== null)
        j.cas('(P) rien n’a été supprimé par les gestes désarmés', 'toujours là', await page.evaluate((id) => window.__encre.tools.nomDe(id), id),
          (await biblio(page))?.some((x) => x.id === id) === true)
        // SUPPRIMER (deux temps).
        await cliquerGerer(page, 'Supprimer')
        await cliquerGerer(page, 'Confirmer')
        const apresSuppr = { outil: await outil(page), existe: (await biblio(page))?.some((x) => x.id === id), toast: await toast(page), tuile: (await tuiles(page)).includes('Encre fine') }
        j.cas('(P) « Supprimer » puis « Confirmer » : la brosse disparaît, l’outil revient au Stylo, et c’est dit', 'pen, absente, toast',
          apresSuppr, apresSuppr.outil === 'pen' && apresSuppr.existe === false && !apresSuppr.tuile && /supprimée/.test(apresSuppr.toast) && /Stylo/.test(apresSuppr.toast))
        await fermerBiblio(page)
        const img4 = await stable(page)
        j.cas('(P) supprimée : le trait déjà posé avec elle est identique au pixel', '0 px', differents(img0, img4), differents(img0, img4) === 0)
        await vider(page)
        await recharger(page)
        await page.waitForTimeout(600)
        const img5 = await stable(page)
        const bb2 = await baseBrosses(page)
        const b2 = await biblio(page)
        j.cas('(P) supprimée puis rechargée : absente de la bibliothèque et de la base, le trait identique au pixel', '0 perso, base vide, 0 px',
          { perso: b2?.filter((x) => !x.usine).length, base: bb2, px: differents(img0, img5) },
          b2?.filter((x) => !x.usine).length === 0 && bb2 !== null && bb2.brosses.length === 0 && differents(img0, img5) === 0)
        j.cas('(P) les récentes n’ont pas gardé la brosse supprimée', 'sans perso-…', await page.evaluate(() => window.__encre.tools.brossesRecentes()),
          !(await page.evaluate(() => window.__encre.tools.brossesRecentes())).some((x) => x.startsWith('perso-')))
        // ALLER-RETOUR .encre (le document ne porte aucune trace de la brosse).
        const poseF = await page.evaluate(() => window.__encre.pose())
        await page.evaluate(() => window.__encre.encreExporter(false))
        const b64 = await page.evaluate(() => window.__encre.encreOctets())
        const brut = gunzipSync(Buffer.from(b64, 'base64'))
        const man = brut.subarray(12, 12 + brut.readUInt32LE(8)).toString('utf8')
        j.cas('(P) le .encre ne nomme aucune brosse perso (le trait porte son instantané)', 'aucun « perso- »', { perso: man.includes('perso-') }, !man.includes('perso-'))
        const B = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
        try {
          const imp = await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
          await B.page.evaluate((p) => window.__encre.teleporter(0, p.x, p.y, p.zoom), poseF)
          const img6 = await stable(B.page)
          j.cas('(P) aller-retour .encre (brosse supprimée) : le trait identique au pixel', '0 px', { import: imp?.ok, px: differents(img0, img6) },
            imp?.ok === true && differents(img0, img6) === 0)
          j.cas('(P) aucune erreur de page (import)', '[]', B.erreurs, B.erreurs.length === 0)
        } finally {
          await B.fermer()
        }
      }
      j.cas('(P) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (X) une copie de l'Aérographe suit le drapeau expérimental ─────────────── */
  if (joue('X')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    try {
      await choisirOutil(page, 'aerographe')
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(X) une copie de l’Aérographe', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        const e = (await biblio(page))?.find((x) => x.id === id)
        // TL : une brosse perso est rangée dans « Mes brosses » (sa famille de
        // DONNÉES reste celle de sa source) ; avant la TL, sous « Aérographe ».
        const section = await page.evaluate(() => {
          const s = [...document.querySelectorAll('#brosses .famille')].find((x) => x.querySelector('.famille-titre')?.textContent === 'Aérographe')
          if (s) return [...s.querySelectorAll('.grille button')].map((b) => b.title)
          if (document.getElementById('bib-rayon-perso') === null) return null
          return [...document.querySelectorAll('#brosses .grille [data-rayon="perso"]')].map((b) => b.title)
        })
        j.cas('(X) la copie de l’Aérographe est rangée dans Mes brosses (sous « Aérographe » avant la TL), moteur à couverture', 'Aérographe 2, aerographe',
          { e, section }, e?.nom === 'Aérographe 2' && e?.moteur === 'aerographe' && section?.includes('Aérographe 2') === true)
        await fermerBiblio(page)
        await vider(page)
        await page.goto(new URL('?seed=0', BASE).href, { waitUntil: 'load' })
        await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
        await frame(page, 3)
        await page.waitForTimeout(500)
        const b = await biblio(page)
        await ouvrirBiblio(page)
        const t = await tuiles(page)
        const puces = await pucesRecentes(page)
        const sectionVisible = await page.evaluate(() => {
          const s = [...document.querySelectorAll('#brosses .famille')].find((x) => x.querySelector('.famille-titre')?.textContent === 'Aérographe')
          if (s) return s.style.display !== 'none'
          // TL : ni l'onglet « Aérographe », ni « Mes brosses » (sa seule perso est cachée).
          const a = document.getElementById('bib-rayon-aerographe')
          const m = document.getElementById('bib-rayon-perso')
          return a === null || m === null ? null : !a.hidden || !m.hidden
        })
        j.cas('(X) sans le drapeau : la copie est connue, mais ni sa tuile, ni sa puce récente, ni la section ne se montrent', '16 tuiles, aucune « Aérographe »',
          { connue: b?.some((x) => x.id === id), tuiles: t.length, aero: t.filter((x) => x.startsWith('Aérographe')), puces, sectionVisible },
          b?.some((x) => x.id === id) === true && t.length === 16 && !t.some((x) => x.startsWith('Aérographe')) && !puces.some((x) => x.startsWith('Aérographe')) && sectionVisible === false)
      }
      j.cas('(X) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (O) un document SANS brosse perso : identique à l'octet ─────────────── */
  if (joue('O')) {
    if (TEMOIN === null) {
      j.nonJoue('(O) à l’octet', 'ENCRE_TEMOIN_URL absent : servir un export de la base (git archive) sur un second port')
    } else {
      // Le document est tracé sur le TÉMOIN (un trait tracé sur l'arbre serait un trait neuf, horodaté autrement).
      const T = await ouvrir({ base: TEMOIN, query: '?seed=0', w: W, h: H })
      let b64 = null
      let b64plus = null
      try {
        await surStylo(T.page)
        await geste(T.cdp, vague(250, 900, 340), { type: 'pen' })
        await choisirOutil(T.page, 'surligneur')
        await geste(T.cdp, vague(250, 900, 420), { type: 'pen' })
        await choisirOutil(T.page, 'fusain')
        await geste(T.cdp, vague(250, 900, 500), { type: 'pen' })
        await frame(T.page, 3)
        await T.page.evaluate(() => window.__encre.encreExporter(false))
        b64 = await T.page.evaluate(() => window.__encre.encreOctets())
        await choisirOutil(T.page, 'stylo')
        await geste(T.cdp, vague(250, 900, 560), { type: 'pen' })
        await frame(T.page, 3)
        await T.page.evaluate(() => window.__encre.encreExporter(false))
        b64plus = await T.page.evaluate(() => window.__encre.encreOctets())
      } finally {
        await T.fermer()
      }
      const baseBrute = (page) =>
        page.evaluate(async () => {
          await window.__encre.flushEcritures()
          const noms = (await indexedDB.databases()).map((d) => d.name).sort()
          const db = await new Promise((res, rej) => {
            const r = indexedDB.open('encre-infinie')
            r.onsuccess = () => res(r.result)
            r.onerror = () => rej(r.error)
          })
          try {
            const recs = await new Promise((res, rej) => {
              const tx = db.transaction('strokes', 'readonly')
              const q = tx.objectStore('strokes').getAll()
              tx.oncomplete = () => res(q.result)
              tx.onerror = () => rej(tx.error)
            })
            return {
              bases: noms,
              version: db.version,
              stores: Array.from(db.objectStoreNames).sort(),
              recs: recs.filter((r) => !r.deleted).sort((x, y) => x.id - y.id).map((r) => `${r.v}:${Object.keys(r).sort().join(',')}:${JSON.stringify(r.brush)}`),
            }
          } finally {
            db.close()
          }
        })
      const fichier = async (page) => {
        await page.evaluate(() => window.__encre.encreExporter(false))
        const brut = gunzipSync(Buffer.from(await page.evaluate(() => window.__encre.encreOctets()), 'base64'))
        const lm = brut.readUInt32LE(8)
        const m = JSON.parse(brut.subarray(12, 12 + lm).toString('utf8'))
        delete m.date
        delete m.build
        return { manifeste: JSON.stringify(m), region: brut.subarray(12 + lm).toString('base64') }
      }
      const A = await ouvrir({ base: BASE, query: '', w: W, h: H })
      const B = await ouvrir({ base: TEMOIN, query: '', w: W, h: H })
      let fb = null
      try {
        await A.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        await B.page.evaluate((b) => window.__encre.encreImporter(b), b64)
        const ba = await baseBrute(A.page)
        const bb = await baseBrute(B.page)
        j.cas('(O) IndexedDB du document : arbre ≡ témoin (version, magasins, v, clefs et brosse de chaque trait)', 'identiques, 3 traits',
          { egal: JSON.stringify({ ...ba, bases: null }) === JSON.stringify({ ...bb, bases: null }), n: ba.recs.length, version: ba.version },
          JSON.stringify({ ...ba, bases: null }) === JSON.stringify({ ...bb, bases: null }) && ba.recs.length === 3)
        j.cas('(O) sans brosse perso, la base des brosses N’EST PAS créée (mêmes bases que le témoin)', 'bases identiques, sans encre-brosses',
          { arbre: ba.bases, temoin: bb.bases }, JSON.stringify(ba.bases) === JSON.stringify(bb.bases) && !ba.bases.includes('encre-brosses'))
        const fa = await fichier(A.page)
        fb = await fichier(B.page)
        j.cas('(O) .encre réexporté : manifeste (hors date et build) et région binaire identiques à l’octet', 'identiques',
          { manifeste: fa.manifeste === fb.manifeste, region: fa.region === fb.region }, fa.manifeste === fb.manifeste && fa.region === fb.region)
        j.cas('(O) aucune erreur de page', '[] []', [A.erreurs, B.erreurs], A.erreurs.length + B.erreurs.length === 0)
      } finally {
        await A.fermer()
        await B.fermer()
      }
      const C = await ouvrir({ base: BASE, query: '', w: W, h: H })
      try {
        await C.page.evaluate((b) => window.__encre.encreImporter(b), b64plus)
        const fc = await fichier(C.page)
        j.cas('(O) contre-preuve : un document d’UN trait de plus n’est pas l’octet du témoin', 'identiques', { manifeste: fc.manifeste === fb.manifeste, region: fc.region === fb.region },
          fc.manifeste === fb.manifeste && fc.region === fb.region, { contrePreuve: true })
      } finally {
        await C.fermer()
      }
    }
  }

  /* ─────────────── (R) le dernier réglage survit à un rechargement NU ─────────────── */
  if (joue('R')) {
    const { page: p0, erreurs, fermer } = await ouvrir({ base: BASE, query: '', w: W, h: H })
    try {
      let page = p0
      const ctx = page.context()
      await surStylo(page)
      await ouvrirBiblio(page)
      const ok = await cliquerGerer(page, 'Dupliquer')
      if (!ok) {
        j.cas('(R) une brosse perso se crée', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id = await outil(page)
        const nom = await page.evaluate((id) => window.__encre.tools.nomDe(id), id)
        // La CRÉATION est sur le disque (elle n'est pas l'objet du cas).
        await page.evaluate(() => window.__encre.tools.brossesEcrites())
        const essais = []
        const lire = (p, idLu) =>
          p.evaluate((idLu) => {
            const t = window.__encre.tools
            const o = { perso: null, usine: null }
            if (t.choisirBrosse(idLu)) o.perso = t.facets().size.value
            t.choisirBrosse('pen')
            o.usine = t.facets().size.value
            return o
          }, idLu)
        for (const [k, depart] of ['reload', 'reload', 'close'].entries()) {
          const vPerso = [3, 5, 8][k]
          const vUsine = [4.5, 7.5, 10.5][k]
          // L'usine (le Stylo) puis la perso, AUX CURSEURS du popover — le DERNIER
          // geste est un cran sur la perso, qui reste l'outil courant. Aucun repos.
          await ouvrirBiblio(page)
          await taperTuile(page, 'Stylo (p)')
          await poserCurseur(page, 'Taille', vUsine)
          await taperTuile(page, nom)
          await poserCurseur(page, 'Taille', vPerso)
          if (depart === 'reload') {
            await page.reload({ waitUntil: 'load' })
            await pret(page)
          } else {
            await page.close({ runBeforeUnload: true })
            await new Promise((r) => setTimeout(r, 300))
            page = await ctx.newPage()
            await page.goto(BASE, { waitUntil: 'load' })
            await pret(page)
          }
          const relue = await attendrePerso(page, nom)
          const lu = relue === null ? { perso: null, usine: null } : await lire(page, relue.id)
          essais.push({ depart: depart === 'reload' ? 'F5' : 'onglet fermé', attendu: [vPerso, vUsine], lu: [lu.perso, lu.usine] })
        }
        j.cas('(R) le DERNIER réglage d’une perso (curseur, sans repos) survit au F5 ×2 et à la fermeture de l’onglet — comme celui du Stylo',
          '3/3 perso · 3/3 usine', essais, essais.every((e) => e.lu[0] === e.attendu[0] && e.lu[1] === e.attendu[1]))
      }
      j.cas('(R) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (E) le drapeau expérimental tombe sous la gomme ─────────────── */
  if (joue('E')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      // La case des Préférences, par son `change` (le chemin du réglage).
      const drapeau = (v) =>
        page.evaluate((v) => {
          const e = document.getElementById('pref-experimental')
          if (e === null) return false
          e.checked = v
          e.dispatchEvent(new Event('change', { bubbles: true }))
          return true
        }, v)
      const okD = await drapeau(true)
      await page.waitForTimeout(80)
      await ouvrirBiblio(page)
      const okA = await taperTuile(page, 'Aérographe')
      await fermerBiblio(page)
      await page.keyboard.press('e')
      await page.waitForTimeout(80)
      const avant = await outil(page)
      await drapeau(false)
      await page.waitForTimeout(80)
      await page.click('#btn-brosse')
      await page.waitForTimeout(150)
      const apres = await page.evaluate(() => {
        const t = window.__encre.tools
        const b = [...document.querySelectorAll('#brosses .grille button')]
        return { outil: t.tool, tuileActive: b.some((x) => x.classList.contains('actif') && x.isConnected) }
      })
      j.cas('(E) Aérographe → gomme → drapeau décoché → bouton Brosse : retour au Stylo, sa tuile active est dans la bibliothèque',
        'eraser → pen, tuile active visible', { okD, okA, avant, apres }, okD && okA && avant === 'eraser' && apres.outil === 'pen' && apres.tuileActive)
      // DÉFENSE : l'invariant FORCÉ (l'état que la garde atteignait avant le correctif).
      const defense = await page.evaluate(async () => {
        const t = window.__encre.tools
        if (typeof t.dupliquerBrosse !== 'function') return null
        t.tool = 'aerographe'
        const r = t.dupliquerBrosse()
        const perso = t.bibliotheque().filter((x) => !x.usine).length
        t.choisirBrosse('pen')
        await t.brossesEcrites()
        const bases = (await indexedDB.databases()).map((d) => d.name)
        return { r, perso, base: bases.includes('encre-brosses'), toast: document.getElementById('toast')?.textContent ?? '' }
      })
      j.cas('(E) défense, invariant FORCÉ (outil = Aérographe sans tuile) : « Dupliquer » refuse et le DIT — aucune copie, aucune base',
        'null, 0 perso, pas de base, toast « Expérimental »', defense,
        defense !== null && defense.r === null && defense.perso === 0 && defense.base === false && /Expérimental/.test(defense.toast))
      j.cas('(E) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (Z) la dynamique ramenée à zéro survit au rechargement ─────────────── */
  if (joue('Z')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '', w: W, h: H })
    try {
      // Le Studio du Fusain : la tuile choisie, puis un second tap sur la tuile
      // ACTIVE ; section « Dynamique », curseur « Vitesse → taille » (lu, ou posé).
      const studioFusain = async (v) => {
        await ouvrirBiblio(page)
        await taperTuile(page, 'Fusain')
        await taperCarte(page, 'Fusain')
        await page.waitForTimeout(200)
        const r = await studioRegler(page, 'Dynamique', 'Vitesse → taille', v)
        await fermerStudio(page)
        return { outil: await outil(page), ...r }
      }
      const pose = await studioFusain(0)
      await vider(page)
      await recharger(page)
      const relu = await studioFusain(null)
      j.cas('(Z) Fusain (dynamique d’usine +0,25) ramené à 0 dans le Studio : relu 0 après rechargement', 'usine 0.25 → posé 0 → relu 0',
        { pose, relu }, pose.lu === 0.25 && pose.apres === 0 && relu.outil === 'fusain' && relu.titre === 'Fusain' && relu.lu === 0)
      j.cas('(Z) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════════ L2a — partager ses brosses ═══════════════ */

  /** Le fichier d'un export, par le VRAI bouton : le téléchargement est capturé. */
  const exporterPar = async (page, bouton) => {
    await ouvrirBiblio(page)
    const [dl, ok] = await Promise.all([
      page.waitForEvent('download', { timeout: 15000 }).catch(() => null),
      cliquerGerer(page, bouton),
    ])
    if (!ok || dl === null) return null
    const chemin = await dl.path()
    return { nom: dl.suggestedFilename(), octets: readFileSync(chemin) }
  }
  /** Le conteneur relu en Node, depuis sa description (`encrebrosse.ts`). */
  const relireFichier = (octets) => {
    const f = gunzipSync(octets)
    const magie = f.subarray(0, 8).toString('latin1')
    const lm = f.readUInt32LE(8)
    return { magie, manifeste: JSON.parse(f.subarray(12, 12 + lm).toString('utf8')) }
  }
  /** Un conteneur RÉÉCRIT en Node (fichiers abîmés à dessein). */
  const ecrireFichier = (manifeste, magie = 'ENCREBRS') => {
    let json = JSON.stringify(manifeste)
    while (Buffer.byteLength(json) % 4 !== 0) json += ' '
    const corps = Buffer.from(json, 'utf8')
    const tete = Buffer.alloc(12)
    tete.write(magie, 0, 'latin1')
    tete.writeUInt32LE(corps.length, 8)
    return gzipSync(Buffer.concat([tete, corps]))
  }
  /** « Importer » par le VRAI bouton : le sélecteur de fichiers est capturé. */
  const importerPar = async (page, nom, octets) => {
    await ouvrirBiblio(page)
    const [fc, ok] = await Promise.all([
      page.waitForEvent('filechooser', { timeout: 15000 }).catch(() => null),
      cliquerGerer(page, 'Un fichier de brosses…'),
    ])
    if (!ok || fc === null) return false
    await fc.setFiles({ name: nom, mimeType: 'application/gzip', buffer: octets })
    return true
  }
  /** Attend (≤ 5 s) qu'un toast contienne `motif`, et le rend. */
  const attendreToast = async (page, motif) => {
    for (let k = 0; k < 50; k++) {
      const t = await toast(page)
      if (motif.test(t)) return t
      await page.waitForTimeout(100)
    }
    return toast(page)
  }
  /** Les brosses PERSO du registre, par nom. */
  const persos = async (page) => ((await biblio(page)) ?? []).filter((x) => !x.usine)
  /** Un trait posé par la FAÇADE (points fixes : reproductible au pixel), et sa brosse. */
  const POINTS = Array.from({ length: 40 }, (_, i) => [150 + i * 18, 470 + 40 * Math.sin(i / 5), 0.3 + 0.6 * Math.sin((i / 39) * Math.PI)])
  const poserFacade = async (page, brosse) => {
    const r = await page.evaluate(([b, pts]) => window.encre.appeler('dessin.trait', { points: pts, brosse: b, taille: 9, couleur: '#203040' }), [brosse, POINTS])
    await frame(page, 3)
    const s = await page.evaluate(() => {
      const v = window.__encre.strokes.filter((x) => !x.deleted)
      const t = v[v.length - 1]
      return t ? JSON.stringify(t.brush) : null
    })
    return { r, brush: s }
  }
  const RF = { x: 150, y: 250, w: 900, h: 450 }

  /* ─────────────── (F) export → suppression → import, au bit et au pixel ─────────────── */
  if (joue('F')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      if (!(await cliquerGerer(page, 'Dupliquer'))) {
        j.cas('(F) une brosse perso se crée', 'bouton « Dupliquer »', 'absent', false)
      } else {
        const id0 = await outil(page)
        // L'état RICHE, sur chaque famille de réglages (le motif de (D)).
        const ref = await instantane(page)
        const riche = {
          ...ref,
          base: { ...ref.base, size: 9, opacity: 1, streamline: 0.45, taperStart: 1.2, taperEnd: 1.6, taperTip: 0.25, taperLie: false, tip: 'flat', grain: 0.4 },
          courbe: [[0, 0], [0.35, 0.65], [1, 1]],
          dyn: 0.25,
          stab: [0.15, 0.2, 0.05],
          tilt: [0.3, 40],
          couleur: [0.05, 0, 0.1, 0, 0, 0],
        }
        await page.evaluate((p) => window.__encre.tools.poserInstantane(p), riche)
        const instA = await instantane(page)
        // Le trait de référence, posé par la façade avec la brosse perso.
        const tA = await poserFacade(page, 'Stylo 2')
        await fermerBiblio(page)
        const imgA = await stable(page, RF)
        j.cas('(F) prémisse : le trait de la façade avec « Stylo 2 » est posé, encré, et porte SES réglages (embout plat, grain 0,4)', 'ok, encre, tip flat',
          { ok: tA.r?.ok, encre: encre(imgA, RF), brush: tA.brush?.slice(0, 120) },
          tA.r?.ok === true && encre(imgA, RF) > 1500 && /"tip":"flat"/.test(tA.brush ?? '') && /"grain":0\.4/.test(tA.brush ?? ''))
        await page.evaluate(() => window.encre.appeler('historique.annuler'))
        await frame(page, 3)
        // EXPORT — le vrai bouton, le vrai téléchargement.
        const f1 = await exporterPar(page, 'Brosse')
        const lu1 = f1 === null ? null : relireFichier(f1.octets)
        const b1 = lu1?.manifeste?.brosses?.[0]
        j.cas('(F) « Exporter → Brosse » : « Stylo 2.encrebrosse », signature ENCREBRS, format v1, une brosse « Stylo 2 » (moteur pen), réglages = l’instantané AU BIT',
          'Stylo 2.encrebrosse · ENCREBRS · v1 · 1 · égaux',
          { nom: f1?.nom, magie: lu1?.magie, format: lu1?.manifeste?.format, version: lu1?.manifeste?.version, n: lu1?.manifeste?.brosses?.length, b: b1 && { nom: b1.nom, moteur: b1.moteur }, egal: JSON.stringify(b1?.reglages) === JSON.stringify(instA) },
          f1?.nom === 'Stylo 2.encrebrosse' && lu1?.magie === 'ENCREBRS' && lu1.manifeste.format === 'encre-brosses' && lu1.manifeste.version === 1 &&
            lu1.manifeste.brosses.length === 1 && b1.nom === 'Stylo 2' && b1.moteur === 'pen' && JSON.stringify(b1.reglages) === JSON.stringify(instA))
        // Sans fichier exporté (la base n'a pas « Exporter »), la suite n'a pas d'objet.
        if (f1 === null) {
          j.cas('(F) « Exporter » produit un fichier', 'un téléchargement', 'aucun', false)
        } else {
          // SUPPRIMER (deux temps).
          await cliquerGerer(page, 'Supprimer')
          await cliquerGerer(page, 'Confirmer')
          const apresSuppr = await persos(page)
          // IMPORTER — le vrai bouton, le vrai sélecteur.
          const okImp = f1 !== null && (await importerPar(page, f1.nom, f1.octets))
          const tImp = await attendreToast(page, /importée/)
          const ps = await persos(page)
          const instB = await instantane(page)
          j.cas('(F) « Importer » après suppression : la brosse revient (« Stylo 2 », identifiant NEUF), devient courante, et c’est dit',
            '0 perso → 1 « Stylo 2 », outil = elle, toast « importée »', { avant: apresSuppr.length, apres: ps.map((x) => x.nom), outil: await outil(page), toast: tImp },
            apresSuppr.length === 0 && okImp && ps.length === 1 && ps[0].nom === 'Stylo 2' && ps[0].id !== id0 && (await outil(page)) === ps[0].id && /importée/.test(tImp))
          j.cas('(F) réglages AU BIT : l’instantané de la brosse importée est celui d’avant l’export', 'égaux (JSON)', { egal: JSON.stringify(instB) === JSON.stringify(instA) },
            JSON.stringify(instB) === JSON.stringify(instA))
          j.cas('(F) contre-preuve : un seul frère altéré (dynamique) ne vaut pas l’original', 'égaux (JSON)', 'comparé',
            JSON.stringify({ ...instB, dyn: -0.25 }) === JSON.stringify(instA), { contrePreuve: true })
          const tB = await poserFacade(page, 'Stylo 2')
          await fermerBiblio(page)
          const imgB = await stable(page, RF)
          j.cas('(F) le MÊME trait posé avec la brosse importée : `BrushOptions` identique au JSON près, et identique AU PIXEL', '0 px, brush égal',
            { px: differents(imgA, imgB, 0, RF), brush: tA.brush === tB.brush }, tA.brush === tB.brush && differents(imgA, imgB, 0, RF) === 0)
          j.cas('(F) contre-preuve : décalée d’un pixel', '0 px', differents(imgA, imgB, 1, RF), differents(imgA, imgB, 1, RF) === 0, { contrePreuve: true })
          // COLLISION : le même fichier, encore.
          await importerPar(page, f1.nom, f1.octets)
          const tCol = await attendreToast(page, /renommée/)
          const ps2 = await persos(page)
          const stylo2 = ps2.find((x) => x.nom === 'Stylo 2')
          const intacte = stylo2 === undefined ? null : await page.evaluate((id) => {
            const t = window.__encre.tools
            t.choisirBrosse(id)
            return JSON.stringify(t.instantane())
          }, stylo2.id)
          j.cas('(F) réimporté : « Stylo 2 (2) », jamais d’écrasement — « Stylo 2 » intacte, et le renommage est DIT',
            '[Stylo 2, Stylo 2 (2)], intacte, toast « renommée »', { noms: ps2.map((x) => x.nom), intacte: intacte === JSON.stringify(instA), toast: tCol },
            JSON.stringify(ps2.map((x) => x.nom).sort()) === '["Stylo 2","Stylo 2 (2)"]' && intacte === JSON.stringify(instA) && /renommée/.test(tCol))
          // FAMILLE et TOUTES.
          await ouvrirBiblio(page)
          await taperTuile(page, 'Stylo technique (t)')
          await cliquerGerer(page, 'Dupliquer')
          await taperTuile(page, 'Fusain')
          await cliquerGerer(page, 'Dupliquer')
          await taperTuile(page, 'Stylo 2')
          const fF = await exporterPar(page, 'Famille')
          const fT = await exporterPar(page, 'Toutes')
          const luF = fF === null ? null : relireFichier(fF.octets).manifeste
          const luT = fT === null ? null : relireFichier(fT.octets).manifeste
          j.cas('(F) « Famille » : les 3 perso d’Encrage (« Brosses Encrage.encrebrosses ») ; « Toutes » : les 4 perso',
            'Encrage 3 · Toutes 4', { famille: fF && { nom: fF.nom, fam: luF.famille, noms: luF.brosses.map((b) => b.nom) }, toutes: fT && { nom: fT.nom, n: luT.brosses.length } },
            fF?.nom === 'Brosses Encrage.encrebrosses' && luF.famille === 'encrage' && luF.brosses.length === 3 &&
              fT?.nom === 'Brosses perso.encrebrosses' && luT.brosses.length === 4 && luT.famille === null)
          // Une brosse d'USINE exportée : elle revient en perso « Fusain (2) ».
          await ouvrirBiblio(page)
          await taperTuile(page, 'Fusain')
          const fU = await exporterPar(page, 'Brosse')
          const bU = fU === null ? null : relireFichier(fU.octets).manifeste.brosses[0]
          if (fU !== null) await importerPar(page, fU.nom, fU.octets)
          await attendreToast(page, /Fusain \(2\)/)
          const ps3 = await persos(page)
          j.cas('(F) une brosse d’USINE exportée (« Fusain.encrebrosse », moteur fusain) revient en perso « Fusain (2) » — le nom d’usine est pris',
            'Fusain.encrebrosse · fusain · Fusain (2)', { nom: fU?.nom, b: bU && { nom: bU.nom, moteur: bU.moteur }, noms: ps3.map((x) => x.nom) },
            fU?.nom === 'Fusain.encrebrosse' && bU?.nom === 'Fusain' && bU?.moteur === 'fusain' && ps3.some((x) => x.nom === 'Fusain (2)' && x.moteur === 'fusain'))
          // LES REFUS : nommés, rien d'écrit — ni au registre, ni dans la base.
          const etatDisque = async () => {
            await page.evaluate(() => window.__encre.tools.brossesEcrites())
            return { registre: (await persos(page)).length, base: (await baseBrosses(page))?.brosses?.length ?? null }
          }
          const avantRefus = await etatDisque()
          const refus = []
          const essayer = async (etiquette, nom, octets, motif) => {
            await importerPar(page, nom, octets)
            const t = await attendreToast(page, motif)
            const e = await etatDisque()
            refus.push({ etiquette, toast: t.slice(0, 110), ok: motif.test(t) && e.registre === avantRefus.registre && e.base === avantRefus.base })
          }
          await essayer('tronqué', 'abime.encrebrosse', f1.octets.subarray(0, Math.floor(f1.octets.length / 2)), /décompression|tronqué/)
          const m2 = relireFichier(f1.octets).manifeste
          await essayer('version 2', 'futur.encrebrosse', ecrireFichier({ ...m2, version: 2 }), /plus récente/)
          await page.evaluate(() => window.__encre.encreExporter(false))
          const doc = Buffer.from(await page.evaluate(() => window.__encre.encreOctets()), 'base64')
          await essayer('document .encre', 'doc.encrebrosse', doc, /DOCUMENT/)
          if (fF !== null && relireFichier(fF.octets).manifeste.brosses.length === 3) {
            const trois = relireFichier(fF.octets).manifeste
            trois.brosses[2] = { ...trois.brosses[2], moteur: 'inexistant' }
            await essayer('une brosse illisible sur trois', 'trois.encrebrosses', ecrireFichier(trois), /rien n’a été importé/)
          }
          j.cas('(F) refus NOMMÉS, et RIEN d’écrit (registre et base inchangés) : tronqué · version plus récente · document .encre · une brosse illisible sur trois',
            '4 refus dits, 0 brosse écrite', { avant: avantRefus, refus }, refus.length === 4 && refus.every((x) => x.ok))
        }
      }
      j.cas('(F) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (H) une copie de l'Aérographe importée drapeau décoché ─────────────── */
  if (joue('H')) {
    const A = await ouvrir({ base: BASE, query: '?seed=0&labo=1', w: W, h: H })
    let fA = null
    try {
      await choisirOutil(A.page, 'aerographe')
      await ouvrirBiblio(A.page)
      if (await cliquerGerer(A.page, 'Dupliquer')) fA = await exporterPar(A.page, 'Brosse')
    } finally {
      await A.fermer()
    }
    if (fA === null) {
      j.cas('(H) une copie de l’Aérographe s’exporte', 'fichier', 'aucun', false)
    } else {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        await importerPar(page, fA.nom, fA.octets)
        const t = await attendreToast(page, /cachée/)
        const ps = await persos(page)
        const tu = await tuiles(page)
        j.cas('(H) importée drapeau décoché : rangée (cachée), ni tuile ni outil, et c’est DIT', 'Aérographe 2 cachée · pas de tuile · outil pen · toast « cachée »',
          { ps: ps.map((x) => ({ nom: x.nom, cachee: x.cachee })), tuile: tu.includes('Aérographe 2'), outil: await outil(page), toast: t },
          ps.length === 1 && ps[0].nom === 'Aérographe 2' && ps[0].cachee === true && !tu.includes('Aérographe 2') && (await outil(page)) === 'pen' && /cachée/.test(t))
        j.cas('(H) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
  }

  /* ─────────────── (G) glisser-déposer ─────────────── */
  if (joue('G')) {
    const S = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    let f1 = null
    try {
      await surStylo(S.page)
      await ouvrirBiblio(S.page)
      if (await cliquerGerer(S.page, 'Dupliquer')) f1 = await exporterPar(S.page, 'Brosse')
    } finally {
      await S.fermer()
    }
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      /** Un dépôt de fichier SIMULÉ (`DataTransfer`) sur une cible : 'toile' ou un sélecteur. */
      const deposer = (cible, nom, octets) =>
        page.evaluate(({ cible, nom, b64 }) => {
          const bin = atob(b64)
          const u = new Uint8Array(bin.length)
          for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
          const dt = new DataTransfer()
          dt.items.add(new File([u], nom))
          const el = cible === 'toile' ? window.__encre.app.canvas : document.querySelector(cible)
          if (el === null) return false
          el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }))
          el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }))
          return true
        }, { cible, nom, b64: Buffer.from(octets).toString('base64') })
      const noms = async () => (await persos(page)).map((x) => x.nom)
      const attendreN = async (n) => {
        for (let k = 0; k < 50 && (await persos(page)).length < n; k++) await page.waitForTimeout(100)
        return noms()
      }
      if (f1 === null) {
        j.cas('(G) un fichier de brosse à déposer', 'fichier', 'aucun', false)
      } else {
        const r = []
        await deposer('toile', f1.nom, f1.octets)
        r.push({ cible: 'toile', noms: await attendreN(1) })
        await ouvrirBiblio(page)
        await deposer('#brosses', f1.nom, f1.octets)
        r.push({ cible: 'panneau des brosses', noms: await attendreN(2) })
        await deposer('#actions', f1.nom, f1.octets)
        r.push({ cible: 'panneau Partager', noms: await attendreN(3), toast: await toast(page) })
        await deposer('#texte', f1.nom, f1.octets)
        r.push({ cible: 'panneau du texte', noms: await attendreN(4) })
        const final = await noms()
        j.cas('(G) un .encrebrosse déposé sur la toile, le panneau des brosses, le panneau Partager et celui du texte : importé CHAQUE fois',
          'Stylo 2, (2), (3), (4)', r, JSON.stringify(final.sort()) === '["Stylo 2","Stylo 2 (2)","Stylo 2 (3)","Stylo 2 (4)"]' && !/pas un/.test(r[2].toast ?? ''))
        // Un .encre lâché sur la toile n'importe RIEN (le document n'est pas remplacé sur un geste manqué).
        await page.evaluate(() => window.encre.appeler('dessin.trait', { points: [[100, 100, 0.5], [300, 120, 0.5]], brosse: 'pen', taille: 6, couleur: '#000000' }))
        await frame(page, 3)
        const traitsAvant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        await page.evaluate(() => window.__encre.encreExporter(false))
        const doc = Buffer.from(await page.evaluate(() => window.__encre.encreOctets()), 'base64')
        await deposer('toile', 'document.encre', doc)
        await deposer('toile', 'note.txt', Buffer.from('bonjour'))
        await page.waitForTimeout(400)
        const traitsApres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
        j.cas('(G) un .encre et un .txt lâchés sur la toile : rien d’importé, le document et la bibliothèque inchangés',
          'traits égaux, 4 perso', { traitsAvant, traitsApres, perso: (await noms()).length }, traitsAvant === traitsApres && traitsAvant > 0 && (await noms()).length === 4)
      }
      j.cas('(G) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (A) la façade désigne une brosse perso par son nom ─────────────── */
  if (joue('A')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '', w: W, h: H })
    try {
      await surStylo(page)
      await ouvrirBiblio(page)
      const okDup = await cliquerGerer(page, 'Dupliquer')
      const id = await outil(page)
      // Un trait d'embout PLAT : le Stylo d'usine est rond — la différence se lit sur le trait.
      await page.evaluate(() => {
        const t = window.__encre.tools
        const p = t.instantane()
        if (p) t.poserInstantane({ ...p, base: { ...p.base, tip: 'flat', taperTip: 0.3 } })
      })
      await fermerBiblio(page)
      await page.evaluate(() => window.__encre.tools.brossesEcrites?.())
      const appel = (nom, e) => page.evaluate(([n, x]) => window.encre.appeler(n, x), [nom, e])
      const dernier = () => page.evaluate(() => {
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        return v.length === 0 ? null : v[v.length - 1].brush
      })
      const liste = await appel('style.brosses', {})
      const lp = liste.ok ? liste.sortie.brosses.find((b) => b.nom === 'Stylo 2') : null
      j.cas('(A) `style.brosses` liste la perso (nom, identifiant, moteur) parmi les 17 d’usine', 'Stylo 2, perso-…, pen, 17 usine',
        { ok: liste.ok, perso: lp, usine: liste.ok ? liste.sortie.brosses.filter((b) => b.usine).length : null, err: liste.erreur?.message?.slice(0, 80) },
        okDup && liste.ok && lp?.id === id && lp.moteur === 'pen' && lp.usine === false && liste.sortie.brosses.filter((b) => b.usine).length === 17)
      const def = await appel('style.definir', { nom: 'fin', brosse: 'Stylo 2', taille: 6, couleur: '#204060' })
      const ch = await appel('dessin.chemins', { chemins: [{ d: 'M 100 300 L 900 320', style: 'fin' }] })
      const b1 = await dernier()
      const tr = await appel('dessin.trait', { points: [[100, 600, 0.5], [500, 640, 0.8], [900, 600, 0.5]], brosse: id, taille: 7, couleur: '#402010' })
      const b2 = await dernier()
      j.cas('(A) `style.definir` puis `dessin.chemins { style }` (par le NOM), et `dessin.trait` (par l’identifiant) : posés, avec SES réglages (embout plat, pointe 0,3)',
        'ok ×3, tip flat ×2', { def: def.ok, chemins: ch.ok, trait: tr.ok, b1: b1 && [b1.tip, b1.taperTip], b2: b2 && [b2.tip, b2.taperTip], err: (def.erreur ?? ch.erreur ?? tr.erreur)?.message?.slice(0, 120) },
        def.ok && ch.ok && tr.ok && b1?.tip === 'flat' && b1?.taperTip === 0.3 && b2?.tip === 'flat' && b2?.taperTip === 0.3)
      const inconnue = await appel('dessin.trait', { points: [[100, 100, 0.5], [200, 100, 0.5]], brosse: 'Bidule', taille: 5, couleur: '#000000' })
      j.cas('(A) une brosse inconnue : refus « inconnu » qui NOMME les brosses connues (usine et perso)', 'inconnu · pen · « Stylo 2 »',
        { code: inconnue.erreur?.code, message: inconnue.erreur?.message?.slice(0, 200) },
        inconnue.ok === false && inconnue.erreur.code === 'inconnu' && /pen/.test(inconnue.erreur.message) && /Stylo 2/.test(inconnue.erreur.message))
      // Deux perso du même nom : ambiguë (le renommage de L1 n'interdit pas les doublons).
      const id2 = await page.evaluate(() => {
        const t = window.__encre.tools
        t.choisirBrosse('fusain')
        const n = t.dupliquerBrosse()
        t.renommerBrosse(n, 'Stylo 2')
        t.choisirBrosse('pen')
        return n
      })
      const ambigue = await appel('dessin.trait', { points: [[100, 100, 0.5], [200, 100, 0.5]], brosse: 'Stylo 2', taille: 5, couleur: '#000000' })
      j.cas('(A) deux brosses perso « Stylo 2 » : refus « ambiguë » qui donne leurs identifiants', 'inconnu · ambiguë · les deux ids',
        { code: ambigue.erreur?.code, message: ambigue.erreur?.message?.slice(0, 200) },
        ambigue.ok === false && /ambiguë/.test(ambigue.erreur.message) && ambigue.erreur.message.includes(id) && ambigue.erreur.message.includes(id2))
      await page.evaluate((n) => window.__encre.tools.supprimerBrosse(n), id2)
      // Le preset qui la NOMME survit au rechargement du document.
      await vider(page)
      await recharger(page)
      await attendrePerso(page, 'Stylo 2')
      const kit = await appel('style.kit', {})
      const ch2 = await appel('dessin.chemins', { chemins: [{ d: 'M 100 400 L 900 420', style: 'fin' }] })
      const b3 = await dernier()
      j.cas('(A) rechargé : le preset « fin » nomme toujours « Stylo 2 » (la base le ramenait à « pen »), et il dessine avec elle', 'brosse Stylo 2 · ok · tip flat',
        { brosse: kit.sortie?.presets?.fin?.brosse, chemins: ch2.ok, tip: b3?.tip, err: ch2.erreur?.message?.slice(0, 120) },
        kit.ok && kit.sortie.presets.fin?.brosse === 'Stylo 2' && ch2.ok && b3?.tip === 'flat')
      j.cas('(A) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ═══════════════ L2a-bis — les trois défauts de la garde L2a ═══════════════ */

  /** Les toasts au fil de l'eau : chaque texte que `#toast` a PORTÉ, dans l'ordre
   * (observateur posé avant le moindre script de l'app, `ouvrir({ init })`). */
  const ECOUTE_TOASTS = () => {
    window.__toasts = []
    const brancher = () => {
      const el = document.getElementById('toast')
      if (el === null) {
        setTimeout(brancher, 20)
        return
      }
      new MutationObserver(() => {
        const s = el.textContent ?? ''
        if (s !== '' && window.__toasts.at(-1) !== s) window.__toasts.push(s)
      }).observe(el, { childList: true, characterData: true, subtree: true })
    }
    brancher()
  }
  /** Les octets d'un export de la brosse COURANTE, en base64 (le gabarit des fichiers forgés). */
  const exportCourant = (page) =>
    page.evaluate(async () => {
      const r = await window.__encre.tools.exporterBrosses('brosse', false)
      if (!r.ok) return null
      let s = ''
      for (let i = 0; i < r.octets.length; i += 0x8000) s += String.fromCharCode(...r.octets.subarray(i, i + 0x8000))
      return btoa(s)
    })
  /** IMPORTE des octets par le chemin de la main (`importerFichierBrosses`, celui du
   * bouton et du dépôt) ; le journal des toasts repart de zéro. */
  const importerOctets = (page, nom, octets) =>
    page.evaluate(({ nom, b64 }) => {
      const bin = atob(b64)
      const u = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
      window.__toasts.length = 0
      window.__encre.tools.importerFichierBrosses(new File([u], nom))
    }, { nom, b64: Buffer.from(octets).toString('base64') })
  /** Attend l'ISSUE d'un import (un toast qui en parle, ≤ `ms`), puis les écritures
   * en vol et 300 ms : rend les toasts portés depuis l'import. */
  const issueImport = async (page, ms) => {
    const fin = Date.now() + ms
    while (Date.now() < fin && !(await page.evaluate(() => window.__toasts.some((s) => /import/i.test(s))))) await page.waitForTimeout(100)
    await page.evaluate(() => window.__encre.tools.brossesEcrites())
    await page.waitForTimeout(300)
    return page.evaluate(() => [...window.__toasts])
  }
  const nomsPerso = async (page) => ((await biblio(page)) ?? []).filter((x) => !x.usine).map((x) => x.nom)

  /* ─────────────── (K) panne de disque pendant un import : tout ou rien, un seul message vrai ─────────────── */
  if (joue('K')) {
    /**
     * LE JUGE : la mémoire, le disque et la relecture après F5 portent le MÊME lot —
     * ENTIER (3) ou VIDE (0) —, et UN seul message a été porté, vrai : « 3 brosses
     * importées » pour le lot entier ; pour le lot vide, un refus qui dit « rien n'a
     * été ajouté » et NOMME la cause.
     */
    const jugerLot = (e, cause) => {
      const meme = (a, b) => JSON.stringify(a) === JSON.stringify(b)
      if (!meme(e.memoire, e.disque) || !meme(e.memoire, e.relue) || e.toasts.length !== 1) return false
      if (e.memoire.length === 3) return /3 brosses importées/.test(e.toasts[0])
      return e.memoire.length === 0 && /non importé/.test(e.toasts[0]) && /rien n’a été ajouté/.test(e.toasts[0]) && cause.test(e.toasts[0])
    }
    const lots = (noms) => noms.filter((x) => /^Lot \d$/.test(x)).sort()
    const PANNES = [
      { nom: 'la 2e écriture REFUSÉE sur-le-champ (quota levé au `put`, l’injection de la garde)', cle: 'immediate', cause: /quota simulé/ },
      // Une requête qui échoue À L'EXÉCUTION fait avorter la transaction ; le message
      // nomme alors le refus sans le détail de la requête (`tx.error` n'est posé qu'à l'abandon).
      { nom: 'la 2e écriture qui ÉCHOUE après coup (la transaction avorte)', cle: 'differee', cause: /refusée|exists/i },
      { nom: 'la base TENUE par un autre onglet (ouverture bloquée, 10 s)', cle: 'tenue', cause: /ne répond pas/ },
    ]
    for (const panne of PANNES) {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H, init: ECOUTE_TOASTS })
      try {
        // Une perso DÉJÀ sur le disque : son retour après F5 dit que la base a été relue.
        await page.evaluate(async () => {
          const t = window.__encre.tools
          t.choisirBrosse('pen')
          t.dupliquerBrosse()
          await t.brossesEcrites()
          t.choisirBrosse('pen')
        })
        const gabarit = relireFichier(Buffer.from(await exportCourant(page), 'base64')).manifeste
        const oct = ecrireFichier({ ...gabarit, brosses: [1, 2, 3].map((k) => ({ ...gabarit.brosses[0], nom: `Lot ${k}` })) })
        let tenue = null
        if (panne.cle === 'tenue') {
          // Le motif de la garde : un onglet B tient une connexion v1 sans jamais la
          // rendre, un onglet C demande la v2 (bloquée) — toute ouverture suivante
          // de la base attend derrière elle. Deux pages du même contexte, hors de l'app.
          const ctx = page.context()
          const B = await ctx.newPage()
          await B.goto(new URL('package.json', BASE).href)
          await B.evaluate(() => new Promise((ok) => {
            const q = indexedDB.open('encre-brosses', 1)
            q.onsuccess = () => {
              window.__tenue = q.result
              ok()
            }
          }))
          const C = await ctx.newPage()
          await C.goto(new URL('package.json', BASE).href)
          await C.evaluate(() => {
            const q = indexedDB.open('encre-brosses', 2)
            q.onblocked = () => {
              window.__bloquee = true
            }
            window.__q = q
          })
          await page.waitForTimeout(300)
          tenue = { B, C }
        } else {
          await page.evaluate((immediate) => {
            const put = IDBObjectStore.prototype.put
            window.__putOrigine = put
            let id1 = null
            IDBObjectStore.prototype.put = function (v, ...a) {
              if (this.name === 'brosses' && v?.nom === 'Lot 1') id1 = v.id
              if (this.name === 'brosses' && v?.nom === 'Lot 2') {
                if (immediate) throw new DOMException('quota simulé', 'QuotaExceededError')
                // `add` sur la clef de « Lot 1 » : une ConstraintError à l'EXÉCUTION.
                return this.add({ ...v, id: id1 })
              }
              return put.call(this, v, ...a)
            }
          }, panne.cle === 'immediate')
        }
        const t0 = Date.now()
        await importerOctets(page, 'lot.encrebrosses', oct)
        const toasts = await issueImport(page, 15000)
        const ms = Date.now() - t0
        const memoire = lots(await nomsPerso(page))
        let bloquee = null
        if (tenue !== null) {
          bloquee = await tenue.C.evaluate(() => window.__bloquee === true)
          // C D'ABORD : B fermé le premier laisserait passer la montée v2 de C, et
          // l'app (v1) ne rouvrirait plus la base après F5.
          await tenue.C.close()
          await tenue.B.close()
        } else {
          await page.evaluate(() => {
            IDBObjectStore.prototype.put = window.__putOrigine
          })
        }
        const disque = lots(((await baseBrosses(page))?.brosses ?? []).map((x) => x.nom))
        await recharger(page)
        const temoinRelu = await attendrePerso(page, 'Stylo 2')
        const relue = lots(await nomsPerso(page))
        const etat = { memoire, disque, relue, toasts }
        j.cas(`(K) ${panne.nom}, sur un lot de 3 : mémoire = disque = relue après F5 (les 3 ou aucune), et UN seul message, vrai`,
          'tout ou rien · 1 message', { ...etat, ms, ...(bloquee === null ? {} : { bloquee }), baseRelue: temoinRelu !== null },
          temoinRelu !== null && bloquee !== false && jugerLot(etat, panne.cause))
        j.cas(`(K) ${panne.cle} : aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // DEUX IMPORTS QUI SE CHEVAUCHENT — le disque d'abord ouvre une fenêtre entre le
    // choix des noms et l'ouverture du lot : le même fichier lancé deux fois sans
    // attendre le premier rend deux noms distincts, jamais deux tuiles « Double ».
    {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
        const gabarit = relireFichier(Buffer.from(await exportCourant(page), 'base64')).manifeste
        const oct = ecrireFichier({ ...gabarit, brosses: [{ ...gabarit.brosses[0], nom: 'Double' }] })
        const r = await page.evaluate(async (b64) => {
          const bin = atob(b64)
          const octets = () => {
            const u = new Uint8Array(bin.length)
            for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
            return u
          }
          const t = window.__encre.tools
          const [a, b] = await Promise.all([t.importerBrosses(octets()), t.importerBrosses(octets())])
          await t.brossesEcrites()
          return { noms: [a.importees[0]?.nom, b.importees[0]?.nom], registre: t.bibliotheque().filter((x) => !x.usine).map((x) => x.nom).sort() }
        }, oct.toString('base64'))
        const disque = ((await baseBrosses(page))?.brosses ?? []).map((x) => x.nom).sort()
        j.cas('(K) deux imports du même fichier qui se CHEVAUCHENT : deux noms distincts, au registre comme sur le disque', '« Double » · « Double (2) »',
          { ...r, disque }, JSON.stringify(r.registre) === '["Double","Double (2)"]' && JSON.stringify(disque) === '["Double","Double (2)"]')
        j.cas('(K) chevauchement : aucune erreur de page', '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    j.cas('(K) contre-preuve : l’état que la garde a mesuré (mémoire « Lot 1, 2, 3 », disque et relue « Lot 1, 3 », deux messages) ne passe pas le juge',
      'tout ou rien · 1 message', 'jugé',
      jugerLot({
        memoire: ['Lot 1', 'Lot 2', 'Lot 3'], disque: ['Lot 1', 'Lot 3'], relue: ['Lot 1', 'Lot 3'],
        toasts: ['3 brosses importées', 'La brosse « Lot 2 » n’a pas pu être enregistrée (quota simulé) — elle vit le temps de la session'],
      }, /quota simulé/),
      { contrePreuve: true })
  }

  /* ─────────────── (V) l'import d'UNE brosse pendant un geste : l'outil ne bouge pas ─────────────── */
  if (joue('V')) {
    /**
     * Un geste en DEUX TEMPS : le posé et la première moitié, `entre()`, la seconde
     * moitié et le relâché. Horloge RÉGULIÈRE (le motif de `geste`, harnais) : les
     * deux moitiés sont horodatées sur la même grille de 240 Hz quel que soit le
     * temps passé dans `entre()` — le même geste, à l'événement près, avec ou sans import.
     */
    const gesteEnDeux = async (cdp, pts, k, entre, type) => {
      const commun = { button: 'left', buttons: 1, clickCount: 1, pointerType: type, modifiers: 0 }
      const t0 = Date.now() / 1000
      const ev = (i, quoi) => ({ ...commun, type: quoi, x: pts[i][0], y: pts[i][1], force: pts[i][2] ?? 0.5, timestamp: t0 + i / 240 })
      await cdp.send('Input.dispatchMouseEvent', ev(0, 'mousePressed'))
      for (let i = 1; i < k; i++) await cdp.send('Input.dispatchMouseEvent', ev(i, 'mouseMoved'))
      await entre()
      for (let i = k; i < pts.length; i++) await cdp.send('Input.dispatchMouseEvent', ev(i, 'mouseMoved'))
      await cdp.send('Input.dispatchMouseEvent', { ...ev(pts.length - 1, 'mouseReleased'), buttons: 0, force: 0 })
    }
    /**
     * LA BROSSE À IMPORTER : une copie du Stylo à la courbe de pression EXTRÊME
     * (toute pression ≥ 0,1 devient 1) — choisie en plein trait, elle marquerait
     * chaque point de la seconde moitié. Exportée puis supprimée : la bibliothèque
     * repart du Stylo seul, et l'import la ramène sous son nom, « Stylo 2 ».
     */
    const preparer = async (page) => {
      const pose = await page.evaluate(() => {
        const t = window.__encre.tools
        t.choisirBrosse('pen')
        const id = t.dupliquerBrosse()
        window.__copie = id
        return t.poserInstantane({ ...t.instantane(), courbe: [[0, 0], [0.1, 1], [1, 1]] })
      })
      const b64 = await exportCourant(page)
      await page.evaluate(async () => {
        const t = window.__encre.tools
        t.supprimerBrosse(window.__copie)
        await t.brossesEcrites()
        t.choisirBrosse('pen')
      })
      return pose && b64 !== null ? Buffer.from(b64, 'base64') : null
    }
    /** Pendant le geste : l'import, attendu jusqu'à son annonce, complété à 400 ms
     * (la pause du geste témoin) — et l'outil lu à cet instant. */
    const importerPendant = (page, fichier, lu) => async () => {
      const t0 = Date.now()
      await importerOctets(page, 'Stylo 2.encrebrosse', fichier)
      for (let i = 0; i < 100 && !(await page.evaluate(() => window.__toasts.some((s) => /import/i.test(s)))); i++) await page.waitForTimeout(50)
      lu.outil = await outil(page)
      const reste = 400 - (Date.now() - t0)
      if (reste > 0) await page.waitForTimeout(reste)
    }
    const apres = (page) =>
      page.evaluate(() => ({
        outil: window.__encre.tools.tool,
        perso: window.__encre.tools.bibliotheque().filter((x) => !x.usine).map((x) => x.nom),
        toasts: [...window.__toasts],
        toast: document.getElementById('toast')?.textContent ?? '',
      }))
    /** Le dernier trait vivant : ses points bruts (x, y, pression) et sa brosse. */
    const traitBrut = (page) =>
      page.evaluate(() => {
        const v = window.__encre.strokes.filter((s) => !s.deleted)
        const s = v[v.length - 1]
        return s ? { id: s.id, pts: Array.from(s.points), brush: JSON.stringify(s.brush) } : null
      })
    /** L'écart entre deux traits du même geste : max |Δ| des positions et des
     * pressions, point à point (∞ si leur nombre diffère). */
    const ecart = (a, b) => {
      if (a === null || b === null || a.pts.length !== b.pts.length) return { pos: Infinity, p: Infinity, n: [a && a.pts.length / 3, b && b.pts.length / 3] }
      let pos = 0
      let p = 0
      for (let i = 0; i < a.pts.length; i += 3) {
        pos = Math.max(pos, Math.abs(a.pts[i] - b.pts[i]), Math.abs(a.pts[i + 1] - b.pts[i + 1]))
        p = Math.max(p, Math.abs(a.pts[i + 2] - b.pts[i + 2]))
      }
      return { pos: +pos.toFixed(4), p: +p.toFixed(4), n: a.pts.length / 3 }
    }
    // Le bruit admis : l'horloge des gestes au grain de Chrome (harnais, `HZ_GESTE`).
    // Un trait passé à la courbe extrême s'en écarte de plusieurs dixièmes en pression.
    const intact = (e) => e.pos <= 0.5 && e.p <= 0.02

    // ─── en plein TRAIT ───
    {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H, init: ECOUTE_TOASTS })
      try {
        const fichier = await preparer(page)
        if (fichier === null) {
          j.cas('(V) la brosse à importer se prépare (copie, courbe extrême, export)', 'fichier', 'aucun', false)
        } else {
          const pts = vague(250, 950, 400, 60)
          const k = 30
          await gesteEnDeux(cdp, pts, k, () => page.waitForTimeout(400), 'pen')
          await frame(page, 3)
          const temoin = await traitBrut(page)
          await page.waitForTimeout(300)
          const lu = { outil: null }
          await gesteEnDeux(cdp, pts, k, importerPendant(page, fichier, lu), 'pen')
          await frame(page, 3)
          const trait = await traitBrut(page)
          const a = await apres(page)
          j.cas('(V) import d’UNE brosse en plein TRAIT : l’outil reste le Stylo (pendant et après), la brosse est rangée, et « importée » est dit',
            'pen · pen · Stylo 2 rangée · « importée »', { pendant: lu.outil, ...a },
            temoin !== null && trait !== null && trait.id !== temoin.id && lu.outil === 'pen' && a.outil === 'pen' && a.perso.includes('Stylo 2') &&
              /« Stylo 2 » importée/.test(a.toast) && /importée/.test(a.toasts.at(-1) ?? ''))
          const e = ecart(temoin, trait)
          j.cas('(V) …et le trait FINIT INTACT : les points du même geste sans import (positions ≤ 0,5 px, pressions ≤ 0,02), même brosse',
            '≤ 0,5 px · ≤ 0,02 · brush égal', { ...e, brush: trait?.brush === temoin?.brush },
            intact(e) && trait?.brush === temoin?.brush)
          // CONTRE-PREUVE : le même geste tracé AVEC la brosse importée — ce qu'aurait
          // donné une bascule au posé ; l'écart doit se voir.
          await page.evaluate(() => {
            const t = window.__encre.tools
            const b = t.bibliotheque().find((x) => !x.usine && x.nom === 'Stylo 2')
            if (b) t.choisirBrosse(b.id)
          })
          await page.waitForTimeout(300)
          await gesteEnDeux(cdp, pts, k, () => page.waitForTimeout(400), 'pen')
          await frame(page, 3)
          const ec = ecart(temoin, await traitBrut(page))
          j.cas('(V) contre-preuve : le même geste avec la brosse importée a les points du Stylo', '≤ 0,5 px · ≤ 0,02', ec, intact(ec), { contrePreuve: true })
        }
        j.cas('(V) trait : aucune erreur de page', '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }

    // ─── en plein LASSO ─── (deux pages : le même document — trois traits posés par
    // les mêmes gestes —, le même lasso, avec et sans import)
    const lasso = async (avecImport) => {
      const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H, init: ECOUTE_TOASTS })
      try {
        const fichier = await preparer(page)
        for (const y of [360, 400, 440]) await geste(cdp, segment(500, y, 700, y, 12, 0.6), { type: 'pen' })
        await frame(page, 3)
        await choisirOutil(page, 'lasso')
        const avant = await outil(page)
        const coins = [[400, 300], [800, 300], [800, 500], [400, 500], [400, 305]]
        const poly = []
        for (let c = 0; c < coins.length - 1; c++) {
          for (let i = 0; i < 16; i++) {
            const u = i / 16
            poly.push([coins[c][0] + (coins[c + 1][0] - coins[c][0]) * u, coins[c][1] + (coins[c + 1][1] - coins[c][1]) * u, 0.5])
          }
        }
        poly.push([...coins[coins.length - 1], 0.5])
        const lu = { outil: null }
        const entre = avecImport && fichier !== null ? importerPendant(page, fichier, lu) : () => page.waitForTimeout(400)
        await gesteEnDeux(cdp, poly, 32, entre, 'mouse')
        // La sélection se résout après le relâché (le motif de `banc:lasso-profond`).
        await page.waitForTimeout(400)
        await frame(page, 3)
        const a = await apres(page)
        const sel = await page.evaluate(() => window.__encre.selectionIds().slice().sort((x, y) => x - y))
        return { fichier: fichier !== null, avant, pendant: lu.outil, ...a, sel, erreurs: [...erreurs] }
      } finally {
        await fermer()
      }
    }
    const lt = await lasso(false)
    const li = await lasso(true)
    j.cas('(V) prémisse : le lasso SANS import prend des traits du document', 'lasso · > 0 trait', { outil: lt.outil, n: lt.sel.length },
      lt.fichier && lt.avant === 'lasso' && lt.outil === 'lasso' && lt.sel.length > 0)
    j.cas('(V) import d’UNE brosse en plein LASSO : l’outil reste le lasso, la sélection est celle du même lasso sans import, la brosse est rangée et « importée » est dit',
      'lasso · même sélection · Stylo 2 · « importée »',
      { pendant: li.pendant, outil: li.outil, n: li.sel.length, memeSel: JSON.stringify(li.sel) === JSON.stringify(lt.sel), perso: li.perso, toasts: li.toasts, toast: li.toast },
      li.fichier && li.pendant === 'lasso' && li.outil === 'lasso' && li.sel.length > 0 && JSON.stringify(li.sel) === JSON.stringify(lt.sel) &&
        li.perso.includes('Stylo 2') && /« Stylo 2 » importée/.test(li.toast))
    j.cas('(V) lasso : aucune erreur de page', '[] []', [lt.erreurs, li.erreurs], lt.erreurs.length + li.erreurs.length === 0)
  }

  /* ─────────────── (B) une famille de 30 Mo : bornée à l'entrée ─────────────── */
  if (joue('B')) {
    const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
    try {
      await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
      const gabarit = relireFichier(Buffer.from(await exportCourant(page), 'base64')).manifeste
      const b0 = gabarit.brosses[0]
      const MO = 1024 * 1024
      const KO = 1024
      // TOUS les champs libres géants (le « seul champ libre » se vérifie, il ne se
      // suppose pas) : la famille (30 Mo, la mesure de la garde), le nom, un champ
      // inconnu de l'enveloppe, des réglages et de leur base, cent mémoires — le
      // tout sous le plafond de décompression du conteneur (32 Mo).
      const lourde = {
        ...b0,
        nom: 'Lourde' + 'x'.repeat(256 * KO),
        famille: 'x'.repeat(30 * MO),
        licorne: 'x'.repeat(256 * KO),
        reglages: { ...b0.reglages, licorne: 'x'.repeat(256 * KO), base: { ...b0.reglages.base, licorne: 'x'.repeat(256 * KO) } },
        memoires: Array(100).fill(b0.reglages),
      }
      const oct = ecrireFichier({ ...gabarit, brosses: [lourde] })
      const r = await page.evaluate(async (b64) => {
        const bin = atob(b64)
        const u = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
        const t = window.__encre.tools
        const imp = await t.importerBrosses(u)
        await t.brossesEcrites()
        const id = imp.importees[0]?.id ?? null
        if (id === null) return { ok: imp.ok, refus: imp.refus, id: null }
        const def = t.perso.get(id)
        // Une ÉCRITURE AU REPOS (`persisterPerso`) resérialise la définition à chaque
        // fois, même inchangée — médiane de 15, la brosse n'étant pas l'outil courant.
        const tours = []
        for (let i = 0; i < 15; i++) {
          const t1 = performance.now()
          t.persisterPerso(id)
          tours.push(performance.now() - t1)
        }
        tours.sort((a, b) => a - b)
        // Le gabarit SANS borne : la même définition portant 30 Mo de famille (la contre-preuve).
        const geante = { ...def, famille: 'x'.repeat(30 * 1024 * 1024) }
        const t2 = performance.now()
        JSON.stringify(geante)
        const sansBorneMs = performance.now() - t2
        return {
          ok: imp.ok, id, kio: +(JSON.stringify(def).length / 1024).toFixed(1), famille: def.famille.length, nom: def.nom.length,
          memoires: def.memoires.length, rangee: t.bibliotheque().find((x) => x.id === id)?.famille,
          persisterMs: +tours[7].toFixed(3), sansBorneMs: +sansBorneMs.toFixed(1),
        }
      }, oct.toString('base64'))
      const disque = r.id === null ? null : await page.evaluate(async (id) => {
        const db = await new Promise((res, rej) => {
          const q = indexedDB.open('encre-brosses')
          q.onsuccess = () => res(q.result)
          q.onerror = () => rej(q.error)
        })
        try {
          const rec = await new Promise((res, rej) => {
            const tx = db.transaction('brosses', 'readonly')
            const g = tx.objectStore('brosses').get(id)
            tx.oncomplete = () => res(g.result)
            tx.onerror = () => rej(tx.error)
          })
          return rec ? { famille: rec.famille.length, kio: +(JSON.stringify(rec).length / 1024).toFixed(1) } : null
        } finally {
          db.close()
        }
      }, r.id)
      j.cas('(B) un fichier de 30 Ko à champs libres géants (famille 30 Mo, nom, champs inconnus, 100 mémoires) : famille bornée (≤ 40, rangée sous « encrage », celle du moteur), nom ≤ 40, 4 mémoires, définition < 16 Kio en mémoire ET sur le disque',
        '≤ 40 · encrage · ≤ 40 · 4 · < 16 Kio ×2', { compresseKio: Math.round(oct.length / 1024), ...r, disque },
        r.ok === true && r.famille <= 40 && r.rangee === 'encrage' && r.nom <= 40 && r.memoires === 4 && r.kio < 16 && disque !== null && disque.famille <= 40 && disque.kio < 16)
      j.cas('(B) une écriture au repos de cette brosse (`persisterPerso`) : ≤ 1 ms (médiane de 15)', '≤ 1 ms', r.persisterMs, r.persisterMs <= 1)
      j.cas('(B) contre-preuve : la même définition portant ses 30 Mo de famille se sérialise en ≤ 1 ms', '≤ 1 ms', r.sansBorneMs, r.sansBorneMs <= 1, { contrePreuve: true })
      if (r.id !== null) {
        await recharger(page)
        let relue = null
        for (let k = 0; k < 100 && relue === null; k++) {
          relue = await page.evaluate((id) => window.__encre.tools.perso.get(id)?.famille.length ?? null, r.id)
          if (relue === null) await page.waitForTimeout(100)
        }
        j.cas('(B) rechargée : la brosse revient, sa famille relue reste bornée', 'relue, ≤ 40', relue, relue !== null && relue <= 40)
      }
      j.cas('(B) aucune erreur de page', '[]', erreurs, erreurs.length === 0)
    } finally {
      await fermer()
    }
  }

  /* ─────────────── (T) les chaînes d'un fichier HOSTILE dans les messages : bornées, sans gel ─────────────── */
  if (joue('T')) {
    /** Toasts ET `console.warn` au fil de l'eau. Le `console.warn` d'origine est
     * TOUJOURS appelé : c'est son coût (un million d'appels) qu'on mesure. */
    const ECOUTE_TOASTS_WARNS = () => {
      window.__toasts = []
      window.__warns = []
      const w = console.warn.bind(console)
      console.warn = (...a) => {
        window.__warns.push(a.map(String).join(' '))
        w(...a)
      }
      const brancher = () => {
        const el = document.getElementById('toast')
        if (el === null) {
          setTimeout(brancher, 20)
          return
        }
        new MutationObserver(() => {
          const s = el.textContent ?? ''
          if (s !== '' && window.__toasts.at(-1) !== s) window.__toasts.push(s)
        }).observe(el, { childList: true, characterData: true, subtree: true })
      }
      brancher()
    }
    /**
     * UN IMPORT CHRONOMÉTRÉ par le chemin de la main (`importerFichierBrosses`) :
     * le plus grand trou entre deux frames, de l'import à 1,5 s après son annonce ;
     * et, mesurée À PART avant (même texte), la part INÉVITABLE — décoder et parser
     * le manifeste : aucun correctif d'interpolation ne la retire.
     */
    const importChrono = (page, b64, nomFichier) =>
      page.evaluate(async ({ b64, nomFichier }) => {
        const bin = atob(b64)
        const u = new Uint8Array(bin.length)
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i)
        const brut = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
        const lm = new DataView(brut.buffer).getUint32(8, true)
        const tp = performance.now()
        JSON.parse(new TextDecoder().decode(brut.subarray(12, 12 + lm)))
        const parseMs = performance.now() - tp
        await new Promise((ok) => setTimeout(ok, 300))
        let dernier = performance.now()
        let trou = 0
        let actif = true
        const boucle = () => {
          const n = performance.now()
          trou = Math.max(trou, n - dernier)
          dernier = n
          if (actif) requestAnimationFrame(boucle)
        }
        requestAnimationFrame(boucle)
        await new Promise((ok) => setTimeout(ok, 200))
        trou = 0
        window.__toasts.length = 0
        window.__warns.length = 0
        const t0 = performance.now()
        window.__encre.tools.importerFichierBrosses(new File([u], nomFichier))
        await new Promise((ok) => {
          const v = () => (window.__toasts.length > 0 || performance.now() - t0 > 90000 ? ok() : setTimeout(v, 5))
          v()
        })
        const toastMs = performance.now() - t0
        await new Promise((ok) => setTimeout(ok, 1500))
        actif = false
        const warns = window.__warns.filter((s) => s.includes('fichier de brosses'))
        const toast = window.__toasts[0] ?? ''
        return {
          parseMs: +parseMs.toFixed(1), trouMs: Math.round(trou), toastMs: Math.round(toastMs),
          longueurToast: toast.length, toast: toast.slice(0, 150),
          warns: warns.length, longueurWarns: warns.reduce((a, s) => a + s.length, 0), warn: (warns[0] ?? '').slice(0, 150),
        }
      }, { b64, nomFichier })
    const G = 'x'.repeat(30 * 1024 * 1024)
    const CAS = [
      { cle: 'normal', nom: 'un fichier SAIN (prémisse : l’instrument ne voit pas de gel là où il n’y en a pas)', faire: (m) => m },
      { cle: 'id', nom: 'identifiant de 30 Mo (moteur inconnu : le refus cite l’identifiant)', faire: (m) => ({ ...m, brosses: [{ ...m.brosses[0], id: 'perso-' + G, moteur: 'licorne' }] }) },
      { cle: 'moteur', nom: 'moteur de 30 Mo', faire: (m) => ({ ...m, brosses: [{ ...m.brosses[0], moteur: G }] }) },
      { cle: 'format', nom: 'format de manifeste de 30 Mo', faire: (m) => ({ ...m, format: G }) },
      { cle: 'version', nom: 'version de manifeste de 30 Mo (une chaîne)', faire: (m) => ({ ...m, version: G }) },
      {
        cle: 'clefs', nom: 'un MILLION de clefs inconnues au manifeste',
        faire: (m) => {
          const o = { ...m }
          for (let i = 0; i < 1000000; i++) o['k' + i] = 0
          return o
        },
      },
      { cle: 'clefGeante', nom: 'une clef inconnue de 30 Mo', faire: (m) => ({ ...m, [G]: 0 }) },
      // `nomBrosseNormalise` remplaçait TOUT le nom avant d'en garder 40 caractères.
      { cle: 'nomAlterne', nom: 'un nom de 30 Mo à espaces alternés (« x x x … »)', faire: (m) => ({ ...m, brosses: [{ ...m.brosses[0], nom: 'x '.repeat(15 * 1024 * 1024) }] }) },
    ]
    let gabarit = null
    for (const cas of CAS) {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H, init: ECOUTE_TOASTS_WARNS })
      try {
        if (gabarit === null) {
          await page.evaluate(() => window.__encre.tools.choisirBrosse('pen'))
          gabarit = relireFichier(Buffer.from(await exportCourant(page), 'base64')).manifeste
        }
        const oct = ecrireFichier(cas.faire(gabarit))
        const r = await importChrono(page, oct.toString('base64'), `${cas.cle}.encrebrosse`)
        // Le budget : la part inévitable (décoder + parser), plus 100 ms.
        const budget = r.parseMs + 100
        const borne = r.longueurToast > 0 && r.longueurToast <= 300 && r.warns <= 1 && r.longueurWarns <= 1000
        j.cas(`(T) ${cas.nom} : message borné (toast ≤ 300 car., au plus UN avertissement en console ≤ 1 000 car.) et pas de gel (plus grand trou entre deux frames ≤ parse inévitable + 100 ms)`,
          `≤ 300 · ≤ 1 × 1 000 · ≤ ${Math.round(budget)} ms`, { compresseKio: Math.round(oct.length / 1024), ...r },
          borne && r.trouMs <= budget)
        j.cas(`(T) ${cas.cle} : aucune erreur de page`, '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    /**
     * LA NORMALISATION À LA VOLÉE ≡ CELLE D'AVANT, dans le vrai moteur (le module
     * servi) : `replace(/\s+/g, ' ').trim().slice(0, 40)` sur un corpus écrit à la
     * main (blancs en tête, en fin, multiples, tabulations, sauts de ligne, blancs
     * unicode, BOM, émojis coupés à la borne, surrogats isolés, nom vide), chacune
     * des 65 536 unités UTF-16 (seule, entre deux lettres, en bordure) et 50 000
     * noms tirés au hasard. Contre-preuve : la même forme SANS `trim` doit s'en écarter.
     */
    {
      const { page, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        const r = await page.evaluate(async () => {
          const { nomBrosseNormalise, NOM_BROSSE_MAX } = await import('/src/bibliotheque.ts')
          const ancien = (s) => s.replace(/\s+/g, ' ').trim().slice(0, NOM_BROSSE_MAX)
          const sansTrim = (s) => s.replace(/\s+/g, ' ').slice(0, NOM_BROSSE_MAX)
          const corpus = [
            '', ' ', '   ', '\t', '\n', 'a', ' a', 'a ', '  a  b  ', 'a\t\tb', '\ta\tb\t', 'a\n\r\nb', 'a \t \n b',
            ' a ', '　x　y　', '﻿x﻿', 'x y', ' ', '    ',
            '​x​', '᠎x', 'é'.repeat(50), 'Stylo 2', '  Stylo   2  ', 'Brosse perso',
            '😀'.repeat(30), 'a' + '😀'.repeat(25), 'a'.repeat(39) + '😀', 'é'.repeat(30), '\ud800 a', 'a \udc00',
            'a'.repeat(39) + ' b', 'a'.repeat(39) + '  b', 'a'.repeat(38) + ' b c', 'a'.repeat(40) + ' ', 'a'.repeat(40),
            'a'.repeat(41), ' '.repeat(100) + 'x', 'x' + ' '.repeat(100), 'a b'.repeat(30), 'x '.repeat(100), ' x'.repeat(100),
          ]
          for (let c = 0; c < 0x10000; c++) {
            const ch = String.fromCharCode(c)
            corpus.push(ch, 'a' + ch + 'b', ch + 'a' + ch)
          }
          const ALPHA = ['a', 'b', 'é', 'Z', '1', ' ', ' ', '\t', '\n', '\r', ' ', '　', '﻿', ' ', '​', '᠎', '😀', '\ud83d', '\ude00', 'é']
          let graine = 12345
          const alea = () => {
            graine = (graine * 1103515245 + 12345) & 0x7fffffff
            return graine / 0x7fffffff
          }
          for (let k = 0; k < 50000; k++) {
            const n = Math.floor(alea() * 121)
            let s = ''
            for (let i = 0; i < n; i++) s += ALPHA[Math.floor(alea() * ALPHA.length)]
            corpus.push(s)
          }
          let ecarts = 0
          let ecartsSansTrim = 0
          const exemples = []
          for (const s of corpus) {
            const a = ancien(s)
            if (nomBrosseNormalise(s) !== a) {
              ecarts++
              if (exemples.length < 3) exemples.push(JSON.stringify(s).slice(0, 60))
            }
            if (sansTrim(s) !== a) ecartsSansTrim++
          }
          return { noms: corpus.length, ecarts, exemples, ecartsSansTrim }
        })
        j.cas('(T) `nomBrosseNormalise` à la volée ≡ `replace(/\\s+/g, " ").trim().slice(0, 40)` : 0 écart sur le corpus, les 65 536 unités UTF-16 et 50 000 noms tirés',
          '0 écart', r, r.ecarts === 0 && r.noms > 240000)
        j.cas('(T) contre-preuve : la forme SANS `trim` ne s’en écarte jamais sur ce corpus', '0 écart', { ecartsSansTrim: r.ecartsSansTrim }, r.ecartsSansTrim === 0, { contrePreuve: true })
        j.cas('(T) équivalence : aucune erreur de page', '[]', erreurs, erreurs.length === 0)
      } finally {
        await fermer()
      }
    }
    // CONTRE-PREUVE : un toast de 31 M caractères posé À LA MAIN, sans import — le
    // gel que l'instrument doit voir (parse inévitable nul : le budget est 100 ms).
    {
      const { page, fermer } = await ouvrir({ base: BASE, query: '?seed=0', w: W, h: H })
      try {
        const trou = await page.evaluate(async () => {
          const s = 'x'.repeat(31 * 1024 * 1024)
          let dernier = performance.now()
          let max = 0
          let actif = true
          const boucle = () => {
            const n = performance.now()
            max = Math.max(max, n - dernier)
            dernier = n
            if (actif) requestAnimationFrame(boucle)
          }
          requestAnimationFrame(boucle)
          await new Promise((ok) => setTimeout(ok, 200))
          max = 0
          const el = document.getElementById('toast')
          el.textContent = s
          el.classList.add('visible')
          await new Promise((ok) => setTimeout(ok, 1500))
          actif = false
          return Math.round(max)
        })
        j.cas('(T) contre-preuve : un toast de 31 M caractères posé à la main ne gèle pas la page (≤ 100 ms)', '≤ 100 ms', trou, trou <= 100, { contrePreuve: true })
      } finally {
        await fermer()
      }
    }
  }

  /* ─────────────── (L) le coût du posé : `brushParams()` ─────────────── */
  if (joue('L')) {
    const mesure = async (base) => {
      const P = await ouvrir({ base, query: '?seed=0', w: W, h: H })
      try {
        return await P.page.evaluate(() => {
          const t = window.__encre.tools
          let acc = 0
          for (let i = 0; i < 20000; i++) acc += t.brushParams().size
          const tours = []
          for (let k = 0; k < 7; k++) {
            const t0 = performance.now()
            for (let i = 0; i < 50000; i++) acc += t.brushParams().size
            tours.push(((performance.now() - t0) * 1e6) / 50000)
          }
          tours.sort((a, b) => a - b)
          return { nsMedian: Math.round(tours[3]), nsMin: Math.round(tours[0]), acc: acc > 0 }
        })
      } finally {
        await P.fermer()
      }
    }
    const a = await mesure(BASE)
    if (TEMOIN === null) {
      j.note(`(L) brushParams() arbre : ${a.nsMedian} ns/appel (médiane de 7 × 50 000) — témoin absent, pas de comparaison`)
      j.nonJoue('(L) coût arbre ↔ témoin', 'ENCRE_TEMOIN_URL absent')
    } else {
      const b = await mesure(TEMOIN)
      j.cas('(L) brushParams() — un appel par trait posé — reste du même ordre que le témoin (≤ ×1,5 + 100 ns, médiane)', '≤ ×1,5 + 100 ns',
        { arbre: a, temoin: b }, a.nsMedian <= b.nsMedian * 1.5 + 100)
    }
  }
})
