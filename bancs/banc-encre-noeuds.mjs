/**
 * BANC DE L'ALLER-RETOUR `.encre` ET DES NŒUDS (zoom ∞, phase 2, T2b-2/T3).
 *
 * Aucun autre banc n'ouvre le fichier `.encre` pour y regarder les nœuds :
 * `banc:etage` exerce la table en mémoire, `banc:zoom-profond` la caméra, et les
 * bancs de format ne parlent que de traits et de pixels. Ce trou est exactement
 * celui où vivaient les deux pièges que la T3 a soldés — le `nd` par trait qui
 * tombait à l'écriture ET à la lecture, et la table des nœuds chargée APRÈS les
 * traits qui l'interrogent, avec son compteur de rabattus écrasé par-dessus.
 *
 * ─────────────────────────────── LES ORACLES ───────────────────────────────
 *
 * 1. ALLER-RETOUR NEUTRE (document ordinaire) : exporter, réimporter,
 *    ré-exporter. Les deux fichiers doivent être IDENTIQUES — manifeste JSON
 *    (moins `date` et `build`, les deux seuls champs qui datent le RUN et non le
 *    document) et région binaire au BIT. C'est le contrôle de non-régression du
 *    format : un champ ajouté d'un seul côté fait diverger le second fichier.
 *
 * 2. LE FICHIER PROFOND, fabriqué ici : un `.encre` valide dont le manifeste
 *    porte une table `noeuds` et dont un trait sur deux vit dans le nœud 1. Il
 *    est FABRIQUÉ et non enregistré parce qu'aucun geste ne sait encore faire
 *    naître de l'encre en profondeur (la naissance est épinglée à la racine) —
 *    et c'est la raison d'être du chantier : le jour où elle sera levée, ces
 *    fichiers existeront, et ils viendront aussi d'ailleurs.
 *
 *    Après import, on demande au DOCUMENT (`__encre.strokes`, `__encre.noeuds`)
 *    et jamais au rendu (n°48) : la table porte les nœuds du fichier, les traits
 *    marqués portent `nd === 1` (donc le lecteur les a transportés ET la table
 *    était chargée AVANT eux), et `ndInconnus === 0`.
 *
 * 3. ⚠️ LE RETOUR, ET C'EST LA MOITIÉ QU'ON OUBLIE : on RÉ-EXPORTE le document
 *    profond et on regarde le manifeste RÉÉCRIT. Sans ce cas, l'écriture du `nd`
 *    par trait n'a AUCUN oracle — on prouverait que l'app sait lire un fichier
 *    qu'elle ne sait pas écrire, sous un titre qui promet l'aller-RETOUR.
 *
 * 4. NŒUD INCONNU : un trait qui désigne un nœud absent de la table revient à la
 *    racine ET est COMPTÉ. Un compteur muet rendrait ce cas indistinguable du
 *    précédent — c'est-à-dire l'état d'avant la T3.
 *
 * 5. CONTRE-PREUVE (le banc doit savoir dire non) : le MÊME fichier profond
 *    privé de sa clef `noeuds`. La sonde ne doit pas voir de nœuds là où le
 *    fichier n'en porte pas — le cas 2 rougirait s'il lisait un état survivant
 *    de l'import précédent au lieu du fichier qu'on vient de lui donner.
 *
 * Les octets passent par `__encre.encreExporter` / `encreOctets` /
 * `encreImporter`, c'est-à-dire par les MÊMES fonctions que les deux boutons.
 * Le fichier est démonté et remonté ICI avec `zlib` et un `DataView`, SANS le
 * module qui l'écrit : un format qui n'est lisible que par le code qui l'écrit
 * n'est pas un format.
 */

import { gunzipSync, gzipSync } from 'node:zlib'

import { jouer, ouvrir } from './harnais.mjs'

const ENTETE = 12
const MAGIE = 'ENCREDOC'
/** `?seed=N` pose N traits (et coupe la persistance). 200 : assez pour que
 * « la moitié descend d'un étage » soit un COMPTE et non une anecdote. */
const SEMIS = '?seed=200'

/** Cas qu'un abandon en amont a empêché de jouer — le code de sortie les porte. */
let nonJoues = 0

/** Démonte un `.encre` gzippé en { manifeste, points } — sans le module. */
function ouvrirEncre(b64) {
  const buf = gunzipSync(Buffer.from(b64, 'base64'))
  const magie = buf.subarray(0, 8).toString('latin1')
  if (magie !== MAGIE) throw new Error(`signature « ${magie} »`)
  const lenJson = buf.readUInt32LE(8)
  const manifeste = JSON.parse(buf.subarray(ENTETE, ENTETE + lenJson).toString('utf8'))
  return { manifeste, points: buf.subarray(ENTETE + lenJson) }
}

/** Ré-assemble un `.encre` gzippé depuis un manifeste modifié + sa région. */
function fermerEncre(manifeste, points) {
  let json = Buffer.from(JSON.stringify(manifeste), 'utf8')
  const bourre = (4 - ((ENTETE + json.length) % 4)) % 4
  if (bourre > 0) json = Buffer.concat([json, Buffer.alloc(bourre, 0x20)])
  const buf = Buffer.alloc(ENTETE + json.length + points.length)
  buf.write(MAGIE, 0, 'latin1')
  buf.writeUInt32LE(json.length, 8)
  json.copy(buf, ENTETE)
  points.copy(buf, ENTETE + json.length)
  return gzipSync(buf).toString('base64')
}

/** Le manifeste privé de ce qui date le RUN et non le document. */
function sansDate(m) {
  const { date: _d, build: _b, ...reste } = m
  return JSON.stringify(reste)
}

const exporter = (page) =>
  page.evaluate(async () => {
    const r = await window.__encre.encreExporter(false)
    return r.ok ? window.__encre.encreOctets() : null
  })

const importer = (page, b64) => page.evaluate(async (b) => await window.__encre.encreImporter(b), b64)

/** Ce que le DOCUMENT dit de ses nœuds — jamais ce qu'en dit le rendu (n°48). */
const etatNoeuds = (page) =>
  page.evaluate(() => {
    const n = window.__encre.noeuds()
    const vivants = window.__encre.strokes.filter((s) => !s.deleted)
    const compte = {}
    for (const s of vivants) {
      const k = String(s.nd ?? 0)
      compte[k] = (compte[k] ?? 0) + 1
    }
    return { taille: n.taille, entrees: n.entrees, ndInconnus: n.ndInconnus, compte, total: vivants.length }
  })

await jouer('BANC — l’aller-retour .encre et les nœuds (zoom ∞, T2b-2/T3)', async (j) => {
  const { page, erreurs, fermer } = await ouvrir({ query: SEMIS })
  try {
    /* ── prémisse : le document de départ existe et vit à la racine ── */
    const depart = await page.evaluate(() => ({
      traits: window.__encre.strokes.filter((s) => !s.deleted).length,
      noeuds: window.__encre.noeuds().taille,
    }))
    j.cas('prémisse · le semis a de l’encre', '≥ 100 traits, table à 1 nœud',
      `${depart.traits} traits · table ${depart.noeuds}`,
      depart.traits >= 100 && depart.noeuds === 1)

    /* ── 1. aller-retour neutre ── */
    const b64a = await exporter(page)
    j.cas('export 1 · le fichier sort', 'base64 non nul',
      b64a === null ? 'REFUS' : `${b64a.length} car.`, b64a !== null)
    if (b64a === null) {
      // Tout ce qui suit part de ce fichier : on ne peut plus rien vérifier.
      nonJoues = 8
      j.note('les 8 cas suivants (aller-retour, profond, retour, nœud inconnu, CP) N’ONT PAS ÉTÉ JOUÉS')
      return
    }

    const impA = await importer(page, b64a)
    const b64b = await exporter(page)
    const A = ouvrirEncre(b64a)
    const B = ouvrirEncre(b64b)
    j.cas('aller-retour · import accepté', 'ok, traits conservés',
      `ok:${impA.ok} · ${impA.traits} traits`, impA.ok === true && impA.traits === depart.traits)
    j.cas('aller-retour · manifeste IDENTIQUE (hors date/build)', '0 écart',
      sansDate(A.manifeste) === sansDate(B.manifeste) ? 'identique' : 'DIVERGE',
      sansDate(A.manifeste) === sansDate(B.manifeste))
    j.cas('aller-retour · région binaire AU BIT', '0 octet d’écart',
      A.points.equals(B.points) ? `${A.points.length} octets égaux` : 'DIVERGE',
      A.points.equals(B.points))

    /* ── 2. le fichier PROFOND, fabriqué ── */
    const NOEUD = { id: 1, parent: 0, ox: 0.25, oy: -0.125 }
    const m = JSON.parse(JSON.stringify(A.manifeste))
    m.noeuds = [NOEUD]
    // Un trait sur deux descend d'un étage. Les points ne bougent PAS : ce qui
    // est testé est le TRANSPORT du référentiel, pas la géométrie.
    let marques = 0
    for (let i = 0; i < m.strokes.length; i += 2) {
      m.strokes[i].nd = 1
      marques++
    }
    const b64p = fermerEncre(m, A.points)
    const impP = await importer(page, b64p)
    const apres = await etatNoeuds(page)
    j.cas('profond · import accepté', 'ok, aucun trait perdu',
      `ok:${impP.ok} · ${impP.traits} traits`, impP.ok === true && impP.traits === depart.traits)
    j.cas('profond · la TABLE du fichier est chargée', 'taille 2 (racine + nœud 1)',
      `taille ${apres.taille} · ${JSON.stringify(apres.entrees)}`, apres.taille === 2)
    j.cas('profond · les traits GARDENT leur nœud', `${marques} traits à nd=1`,
      JSON.stringify(apres.compte), apres.compte['1'] === marques)
    j.cas('profond · aucun rabattu en silence', 'ndInconnus = 0',
      String(apres.ndInconnus), apres.ndInconnus === 0)

    /* ── 3. LE RETOUR : ce que le document RÉÉCRIT dans le fichier ── */
    const b64r = await exporter(page)
    const R = b64r === null ? null : ouvrirEncre(b64r)
    if (R === null) {
      nonJoues += 2
      j.cas('retour · le document profond se ré-exporte', 'base64 non nul', 'REFUS', false)
      j.note('les 2 cas du RETOUR n’ont pas été joués')
    } else {
      const ndEcrits = (R.manifeste.strokes ?? []).filter((s) => s.nd === 1).length
      j.cas('retour · le manifeste RÉÉCRIT porte le nœud de chaque trait',
        `${marques} traits à nd=1 dans le fichier`,
        `${ndEcrits} écrits · ${(R.manifeste.strokes ?? []).filter((s) => s.nd !== undefined).length} portent la clef`,
        ndEcrits === marques)
      j.cas('retour · le manifeste RÉÉCRIT porte la TABLE',
        '1 entrée, celle du fichier lu',
        JSON.stringify(R.manifeste.noeuds ?? null),
        Array.isArray(R.manifeste.noeuds) && R.manifeste.noeuds.length === 1
          && R.manifeste.noeuds[0].id === NOEUD.id && R.manifeste.noeuds[0].ox === NOEUD.ox)
    }

    /* ── 4. un nœud que la table ne connaît pas ── */
    const m2 = JSON.parse(JSON.stringify(m))
    for (const s of m2.strokes) if (s.nd === 1) s.nd = 2 // le 2 n'est pas dans la table
    await importer(page, fermerEncre(m2, A.points))
    const apresX = await etatNoeuds(page)
    j.cas('nœud inconnu · aucun trait n’est JETÉ', `${depart.traits} traits`,
      String(apresX.total), apresX.total === depart.traits)
    j.cas('nœud inconnu · rabattus sur la racine', '0 trait à nd=2',
      String(apresX.compte['2'] ?? 0), (apresX.compte['2'] ?? 0) === 0)
    j.cas('nœud inconnu · et COMPTÉS', `${marques} rabattus`,
      String(apresX.ndInconnus), apresX.ndInconnus === marques)

    /* ── 5. CONTRE-PREUVE : le fichier profond PRIVÉ de sa table ──
     * Le sabotage porte sur le FICHIER, pas sur l'assertion : on retire la clef
     * `noeuds` et on redemande au document ce qu'il voit. S'il voyait encore le
     * nœud 1, c'est qu'il répond depuis un état survivant de l'import précédent
     * et non depuis le fichier — et le cas 2 ne prouverait plus rien. */
    const m3 = JSON.parse(JSON.stringify(m))
    delete m3.noeuds
    await importer(page, fermerEncre(m3, A.points))
    const apresSansTable = await etatNoeuds(page)
    j.cas('CP · un fichier SANS table ne fait pas apparaître de nœuds',
      'taille 2 (racine + nœud 1) — ce que le fichier ne porte pas',
      `taille ${apresSansTable.taille} · ${JSON.stringify(apresSansTable.entrees)} · rabattus ${apresSansTable.ndInconnus}`,
      apresSansTable.taille === 2, { contrePreuve: true })

    j.cas('aucune erreur de page', '0 pageerror',
      erreurs.length === 0 ? '0' : erreurs.slice(0, 3).join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
  }
})

/**
 * LE CODE DE SORTIE PORTE LE TROISIÈME ÉTAT — `jouer()` vient de poser 0 ou 1 ;
 * un banc sans rouge dont un cas n'a pas pu être joué sort en 3. Même convention
 * que `banc-brosses.mjs` et `banc-vignettes.mjs`.
 */
if (nonJoues > 0) {
  if (process.exitCode === 0) process.exitCode = 3
  console.log(
    `  ⚠️ ${nonJoues} cas NON JOUÉ(S) — ce banc n’a PAS tout vérifié ` +
      `(code de sortie ${process.exitCode}).`,
  )
}
