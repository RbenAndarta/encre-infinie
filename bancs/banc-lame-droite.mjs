/**
 * BANC DE LA LAME DROITE — le garde de proximité doit DISCRIMINER même quand la
 * lame n'a que DEUX sommets.
 *
 * ⚠️ CE QU'IL MESURE, et pourquoi ce n'est pas une milliseconde. L'oracle est le
 * RATIO `payants / candidats` de `__encre.lame()` : la milliseconde est bruitée
 * d'une machine à l'autre, le ratio de discrimination non (c'est le choix déjà
 * fait par `banc:cout-lame`, et on n'en fabrique pas un second).
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * `grilleAretes` marquait chaque arête par sa BBOX PLEINE. C'est SÛR — on ne
 * peut sur-marquer que dans le sens du faux positif — mais **une lame droite a
 * deux sommets et UNE arête**, dont la bbox est tout le rectangle du geste : la
 * grille marquait alors sa surface entière et le garde ne filtrait plus RIEN.
 * Il coûtait sa construction pour ne rien retirer, exactement sur le geste le
 * plus simple de l'outil (⌥ maintenu = lame droite, `main.ts:12586`).
 *
 * `banc:cout-lame` ne pouvait pas le voir : ses lames sont TRACÉES (201
 * sommets), donc leurs arêtes sont courtes et leurs bbox minuscules. Le défaut
 * ne vit que dans le cas à deux sommets — d'où ce banc, et pas un cas de plus
 * dans l'autre.
 *
 * ═══════════════════ LES DEUX POLARITÉS ═══════════════════
 *
 * « Le garde discrimine » est vrai d'un garde qui refuserait TOUT. Le banc
 * exige donc aussi que la coupe MORDE : des morceaux naissent, et les traits
 * réellement croisés sont bien payés (leçon n°117).
 */

import { frame, geste, jouer, ouvrir, segment } from './harnais.mjs'
import { choisirOutil, obstacle, reglerTaille } from './pilote.mjs'

/* ─────────────── les grandeurs, ANNONCÉES avant toute mesure ─────────────── */

/** ⚠️ `?seed=N` avec N ≥ 1 COUPE la persistance. */
const SEMIS = '?seed=1'
const W = 1280
const H = 800
/**
 * LA PLANCHE : une GRILLE de petits traits, et la lame la traverse en
 * DIAGONALE.
 *
 * ⚠️ LA DIAGONALE EST LE CŒUR DU CAS, et la première écriture de ce banc s'est
 * trompée de géométrie. Une lame droite HORIZONTALE a une bbox de hauteur
 * NULLE : le pré-filtre par bbox ne retient alors que les traits réellement
 * croisés, la grille n'a plus rien à retirer, et le banc mesurait 100 % de
 * payants sur un correctif qui marchait — un chiffre juste répondant à une
 * autre question. C'est la bbox d'une lame OBLIQUE qui est grande, et c'est là
 * que la marquer PLEINE aveuglait le garde.
 */
const GRILLE_N = 8
const GRILLE_X0 = 300
const GRILLE_Y0 = 200
const GRILLE_PAS_X = 70
const GRILLE_PAS_Y = 55
const TRAIT_L = 30
const EPAISSEUR = 6

/**
 * Seuil de discrimination. `banc:cout-lame` verrouille ≤ 15 % sur une lame
 * TRACÉE ; une lame DROITE traverse la bbox de part en part et son couloir est
 * plus large en proportion, d'où un seuil plus lâche — mais très loin des
 * 100 % que la bbox pleine produisait.
 */
const DISCRIMINATION_MAX = 0.5

/* ─────────────────────────────── outillage ─────────────────────────────── */

const lame = (page) => page.evaluate(() => window.__encre.lame())
const doc = (page) =>
  page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).map((s) => s.id))

/** La planche : une grille `GRILLE_N × GRILLE_N` de petits traits horizontaux. */
async function planter(page, cdp) {
  await choisirOutil(page, 'pinceau')
  await reglerTaille(page, EPAISSEUR)
  for (let r = 0; r < GRILLE_N; r++) {
    for (let c = 0; c < GRILLE_N; c++) {
      const x = GRILLE_X0 + c * GRILLE_PAS_X
      const y = GRILLE_Y0 + r * GRILLE_PAS_Y
      await geste(cdp, segment(x, y, x + TRAIT_L, y, 6, 0.8), { type: 'pen' })
    }
  }
  await frame(page, 6)
}

/**
 * UNE LAME DROITE : ⌥ maintenu pendant le glissement — `main.ts` remplace alors
 * le tracé par ses deux extrémités (`cutPts = [départ, courant]`). C'est le
 * geste réel, pas une injection de points.
 */
async function lameDroite(page, cdp, a, b) {
  await choisirOutil(page, 'cutter')
  const [x0, y0] = a
  const [x1, y1] = b
  const pts = segment(x0, y0, x1, y1, 30, 0.6)
  const gene = await obstacle(page, pts)
  if (gene !== null) throw new Error(`la lame ne va pas au canvas : ${gene}`)
  // ⚠️ ⌥ N'EST PAS TENU AU POSÉ, et c'est le geste réel : `⌥ + posé` est la
  // PIPETTE (`main.ts`, en tête du `pointerdown` du canvas), qui prélève une
  // couleur et sort — la lame n'aurait jamais commencé. Mesuré : `sommets 0`,
  // et trois cas rouges pour un correctif qui marchait. La rectitude se lit
  // pendant le GLISSEMENT (`if (e.altKey) cutPts = [départ, courant]`).
  const commun = { button: 'left', clickCount: 1, pointerType: 'pen', force: 0.6 }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mousePressed', buttons: 1, x: x0, y: y0, modifiers: 0 })
  for (const [x, y] of pts.slice(1)) {
    await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseMoved', buttons: 1, x, y, modifiers: 1 })
  }
  await cdp.send('Input.dispatchMouseEvent', { ...commun, type: 'mouseReleased', buttons: 0, x: x1, y: y1, force: 0, modifiers: 1 })
  await frame(page, 8)
}

/* ─────────────────────────────── le banc ─────────────────────────────── */

await jouer('BANC DE LA LAME DROITE — deux sommets, et le garde discrimine quand même', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: W, h: H })

  try {
    await frame(page, 6)
    await planter(page, cdp)
    const avant = await doc(page)
    j.cas(
      'prémisse · la planche porte bien ses barres',
      `${GRILLE_N * GRILLE_N} petits traits en grille`,
      `${avant.length} traits vivants`,
      avant.length >= GRILLE_N * GRILLE_N,
    )

    // LA DIAGONALE : sa bbox couvre toute la grille, son couloir n'en croise
    // qu'une poignée. C'est l'écart entre les deux que le garde doit exploiter.
    await lameDroite(page, cdp, [GRILLE_X0 - 40, GRILLE_Y0 - 40], [GRILLE_X0 + (GRILLE_N - 1) * GRILLE_PAS_X + TRAIT_L + 40, GRILLE_Y0 + (GRILLE_N - 1) * GRILLE_PAS_Y + 40])
    const bilan = await lame(page)
    const apres = await doc(page)

    j.cas(
      'prémisse · la lame est bien DROITE — deux sommets, pas un tracé',
      '`lame().sommets` vaut 2',
      `sommets ${bilan.sommets}`,
      bilan.sommets === 2,
    )
    j.cas(
      'prémisse · elle a MORDU (sans quoi le ratio ne parlerait de rien)',
      'des morceaux sont nés, et des traits ont été tranchés',
      `traits ${bilan.traits} · candidats ${bilan.candidats} · payants ${bilan.payants} · ${avant.length} → ${apres.length} vivants`,
      bilan.traits >= 1 && bilan.candidats >= GRILLE_N * GRILLE_N && apres.length > avant.length,
    )

    const ratio = bilan.candidats === 0 ? 1 : bilan.payants / bilan.candidats
    j.cas(
      'la lame DROITE discrimine : le garde ne laisse plus tout passer',
      `payants / candidats ≤ ${(DISCRIMINATION_MAX * 100).toFixed(0)} % (100 % avec la bbox pleine)`,
      `${bilan.payants}/${bilan.candidats} = ${(ratio * 100).toFixed(1)} %`,
      ratio <= DISCRIMINATION_MAX,
    )

    /* ── LA LAME QUI NE CROISE RIEN — le cas où le garde doit tout écarter ── */
    // ⚠️ ÉCHAP D'ABORD : la coupe SÉLECTIONNE ses morceaux, et la barre
    // d'actions de sélection (`#sel-actions`) apparaît alors AU-DESSUS du
    // canvas — le geste suivant ne serait pas allé au dessin. Mesuré :
    // « (335, 656) : DIV#sel-actions couvre le canvas ».
    await page.keyboard.press('Escape')
    await frame(page, 4)
    // Une diagonale dans une zone VIDE, sous la grille : elle ne croise rien.
    // (Elle ne peut pas non plus avoir de candidats — une bbox qui recouvrirait
    // la grille sans la croiser n'existe pas sur un semis aussi régulier. Le cas
    // prouve donc « la lame n'invente pas de coupe », et il le DIT plutôt que de
    // laisser croire qu'il mesure un ratio.)
    await lameDroite(page, cdp, [180, 640], [760, 700])
    const bilanVide = await lame(page)
    const apresVide = await doc(page)
    j.cas(
      'une lame droite dans le vide n’INVENTE aucune coupe',
      'payants = 0, aucun morceau créé, document inchangé',
      `candidats ${bilanVide.candidats} · payants ${bilanVide.payants} · traits ${bilanVide.traits} · vivants ${apresVide.length}`,
      bilanVide.payants === 0 && bilanVide.traits === 0 && apresVide.length === apres.length,
    )

    /* ── CONTRE-PREUVES ── */

    // n°1 : le garde refuse-t-il TOUT ? Sur la lame qui traverse, il doit y
    // avoir des payants — sinon la discrimination serait obtenue en ne coupant
    // plus rien, et le cas précédent serait vrai pour la pire des raisons.
    j.cas(
      'contre-preuve n°1 · la lame qui traverse ne fait payer AUCUN candidat',
      'payants = 0 sur la lame qui coupe les barres',
      `payants ${bilan.payants}`,
      bilan.payants === 0,
      { contrePreuve: true },
    )

    // n°2 : LE DÉFAUT LUI-MÊME, encodé. Avec la bbox pleine, la grille marquait
    // tout le rectangle de la diagonale et le garde laissait passer TOUS les
    // candidats : `payants === candidats`. Ce cas doit donc tomber — et le jour
    // où il passerait, c'est que la marche cellule par cellule serait redevenue
    // un marquage de rectangle.
    j.cas(
      'contre-preuve n°2 · le garde laisse passer TOUS les candidats (bbox pleine)',
      `payants === candidats sur la diagonale (${bilan.candidats} attendus)`,
      `${bilan.payants}/${bilan.candidats}`,
      bilan.payants === bilan.candidats,
      { contrePreuve: true },
    )

    j.cas(
      'aucune erreur de page',
      '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '),
      erreurs.length === 0,
    )
  } finally {
    await fermer()
  }
})
