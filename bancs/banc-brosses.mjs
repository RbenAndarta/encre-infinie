/**
 * BANC DES SEIZE BROSSES (tranche B2) — et de la garde de complétude (B1).
 *
 * Ce qu'il prouve, dans cet ordre :
 *  1. les seize brosses sont DANS la bibliothèque et chacune se choisit par le
 *     geste réel (tap sur `#btn-brosse`, tap sur son bouton) ;
 *  2. chacune TRACE — mesuré à l'encre exportée, pas à `strokes.length` : un
 *     trait au document ne prouve pas un pixel à l'écran (leçon n°48) ;
 *  3. leurs défauts sont PROPRES à chacune ;
 *  4. l'EFFILAGE d'une brosse neuve survit au rechargement — le défaut fondateur
 *     de la garde de complétude, rendu observable ;
 *  5. sur une installation neuve, les seize sont « déjà d'usine » (bouton
 *     Réinitialiser grisé) — le cas du RESET, sans le Studio ;
 *  6. le NEUTRE : les quatre brosses historiques rendent la même image qu'avant
 *     la tranche, au pixel ;
 *  7. le RÉGLAGE COURANT survit au rechargement, posé par les DEUX portes que
 *     Reda a sous la main : le curseur et les paliers clavier (B3).
 *
 * ═══ COMMENT LE LANCER — ET COMMENT MONTER LE TÉMOIN DU CAS 6 ═══
 *
 * `ENCRE_URL` est le serveur de L'ARBRE SOUS TEST, et c'est à l'appelant de le
 * monter — depuis l'arbre courant, sur un port LIBRE :
 *
 *     (cd <l'arbre à mesurer> && npx vite --port 5313 --strictPort)
 *     ENCRE_URL=http://localhost:5313 npm run banc:brosses          # 7 cas sur 8
 *
 * Le cas 6 (le NEUTRE) exige DEUX serveurs : l'arbre sous test et un TÉMOIN qui
 * sert l'arbre d'AVANT la tranche des seize brosses. Sans lui il n'est pas joué,
 * et le banc sort en **3** (rien de rouge, mais tout n'a pas été vérifié) :
 *
 *     git worktree add /tmp/wt-temoin-brosses 8c81f00   # be986ff^ = l'avant-B2
 *     cp -Rc node_modules /tmp/wt-temoin-brosses/node_modules
 *     (cd /tmp/wt-temoin-brosses && npx vite --port 5304 --strictPort)
 *     ENCRE_URL=http://localhost:5313 ENCRE_TEMOIN=http://localhost:5304 \
 *       npm run banc:brosses                                        # 8 cas sur 8
 *
 * ⚠️ LA BASE DU TÉMOIN EST `be986ff^`, ET ELLE EST ÉCRITE ICI PARCE QU'ELLE NE
 * L'ÉTAIT NULLE PART. `be986ff` est la tranche B2 (« de 4 à SEIZE brosses ») :
 * c'est elle que le neutre contrôle, en exigeant que les QUATRE brosses
 * historiques rendent le même pixel des deux côtés. Le commit se déduisait du
 * `git log` et de rien d'autre — un neutre dont personne ne sait contre quoi il
 * compare est un neutre que personne ne rejoue.
 *
 * ⚠️ ET LES DEUX SERVEURS SONT DES WORKTREES SÉPARÉS, sur des ports qui ne sont
 * PAS 5173 : le serveur de dev de Reda vit là, et un banc qui s'y branche
 * mesure un arbre que quelqu'un est en train d'éditer (leçon n°101).
 */
import { decalerBase64, ecartPixels, frame, geste, jouer, lireExportBase64, outilCourant, ouvrir, refermerApresTuile, taperCarte } from './harnais.mjs'
import { ouvrirStudio } from './barre-pilote.mjs'

/** Le TÉMOIN du cas neutre : un second serveur servant l'arbre d'AVANT la
 * tranche (`be986ff^` — cf. le mode d'emploi en tête). Sans lui, le neutre ne
 * peut pas être joué — et le cas le DIT, en NON JOUÉ plutôt qu'en rouge. */
const TEMOIN = process.env.ENCRE_TEMOIN ?? ''
/**
 * TROISIÈME ÉTAT — « pas joué » n'est ni vert ni rouge, et le code de sortie
 * le porte (0 tout vert et tout joué · 1 au moins un rouge · 3 rien de rouge
 * mais au moins un cas non joué).
 *
 * ⚠️ POURQUOI CE N'EST PLUS UN ROUGE. L'invocation documentée
 * (`npm run banc:brosses`) ne pose PAS `ENCRE_TEMOIN` : le cas 6 rougissait
 * donc à CHAQUE exécution, pour une raison étrangère au produit. Mesuré à
 * l'audit : ce rouge permanent s'était normalisé dans les rapports de campagne
 * (« 7 OK · 1 KO — *le même* »), si bien qu'un sabotage réel de la table des
 * brosses (`defTip` du surligneur, que SEUL ce cas voit) rendait exactement la
 * même ligne de bilan et passait inaperçu. Un rouge qui ne varie jamais
 * n'informe plus ; un NON JOUÉ, lui, dit ce qui manque et comment le monter.
 */
let nonJoues = 0
/** L'arbre SOUS TEST, lu une fois : le cas neutre ouvre deux serveurs et doit
 * les nommer tous les deux explicitement (cf. le commentaire d'`empreinte`). */
const ARBRE = process.env.ENCRE_URL ?? 'http://localhost:5173'

const SEMIS = '?seed=1'
/**
 * Tolérance du NEUTRE, en pixels de la bande de 800 × 200 qui changent de plus
 * de 32 niveaux (A82 n°6). Fixée sur la MESURE du bruit HEAD contre HEAD
 * (05/10, cf. le rapport de la tranche UI-2) — jamais déduite d'elle à chaque
 * exécution, ce qui la rendrait complaisante.
 */
const TOLERANCE_NEUTRE = Number(process.env.TOLERANCE_NEUTRE ?? 60)
/** Les seize, dans l'ordre de la bibliothèque. Le TITRE est la clef de clic —
 * exact et non par préfixe : « Stylo » désignerait aussi « Stylo bille ».
 * La dix-septième, l'Aérographe (moteur de brosses, D1), n'est PAS dans la
 * grille sans Préférences → Expérimental (ou `?labo=1`) : ce banc joue la page
 * d'usine, donc seize tuiles — son cas « avec le drapeau » est au
 * `banc:couverture-geste`. Ses réglages d'usine, eux, existent toujours (`USINES`). */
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
 * LES RÉGLAGES D'USINE DES SEIZE, GELÉS — le témoin que le cas 3 n'avait pas.
 *
 * ⚠️ POURQUOI UNE TABLE RECOPIÉE, ALORS QUE LA MAISON DIT DE NE PAS RECOPIER.
 * Le cas 3 s'intitulait « chaque brosse a SES valeurs d'usine » et n'assertait
 * que la DISTINCTION mutuelle des seize empreintes. Test de la leçon n°109
 * (« quel bug ferait tomber ce cas ? ») : seulement une COLLISION — jamais une
 * valeur fausse. Mesuré à l'audit : `crayonGras def: 10 → 11` laissait le banc
 * au caractère près sur sa ligne de bilan, et `traceur def: 2 → 0` (une brosse
 * sans largeur) aussi. Les douze brosses nées en B2 n'avaient donc AUCUNE de
 * leurs valeurs tenue nulle part : le neutre (cas 6) ne couvre que les quatre
 * historiques, `estUsine()` compare la table à elle-même, et la prémisse P1 de
 * `banc-boucle-ronde` s'arrête aux quatre aussi.
 *
 * Une référence doit donc être EXTÉRIEURE au produit, sinon elle est
 * tautologique. Elle est gelée ici, avec sa source :
 *
 *     src/tools.ts `BRUSHES` + `defaultsFor`, commit 1f19740, blob 5caa9b9 ;
 *     `aerographe` ajouté par la tranche D1 du moteur de brosses (VOULU : une
 *     brosse neuve, aucune valeur des seize ne bouge).
 *
 * ⚠️ ELLE SE RE-GÈLE VOLONTAIREMENT QUAND UNE USINE CHANGE — jamais pour
 * verdir. Si ce cas rougit, la question est « ai-je voulu changer cette valeur
 * d'usine ? » : oui ⇒ on met à jour la ligne ET le commit ci-dessus dans le
 * même diff ; non ⇒ c'est le défaut que ce cas existe pour attraper.
 *
 * Les neuf champs sont ceux que `defaultsFor` écrit (`taperLie`, constant à
 * `false` pour les seize, n'y est pas : il ne distingue rien et ne vient pas
 * de la table).
 */
const USINES = {
  pen:           { size: 6,    opacity: 1,    pressure: true,  streamline: 0.3,  taperStart: 0.6, taperEnd: 1.4, taperTip: 0,    tip: 'round', grain: 0 },
  paint:         { size: 12,   opacity: 1,    pressure: true,  streamline: 0.4,  taperStart: 0.8, taperEnd: 2,   taperTip: 0,    tip: 'round', grain: 0 },
  tech:          { size: 5,    opacity: 1,    pressure: false, streamline: 0.25, taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'round', grain: 0 },
  highlight:     { size: 22,   opacity: 0.45, pressure: true,  streamline: 0.3,  taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'flat',  grain: 0 },
  crayon:        { size: 4,    opacity: 1,    pressure: true,  streamline: 0.15, taperStart: 0.3, taperEnd: 0.6, taperTip: 0.25, tip: 'round', grain: 0.55 },
  crayonGras:    { size: 10,   opacity: 1,    pressure: true,  streamline: 0.2,  taperStart: 0.4, taperEnd: 0.8, taperTip: 0.35, tip: 'round', grain: 0.8 },
  fusain:        { size: 20,   opacity: 1,    pressure: true,  streamline: 0.1,  taperStart: 0.2, taperEnd: 0.5, taperTip: 0.4,  tip: 'flat',  grain: 1 },
  bille:         { size: 2.5,  opacity: 1,    pressure: true,  streamline: 0.35, taperStart: 0.2, taperEnd: 0.4, taperTip: 0.15, tip: 'round', grain: 0.2 },
  plume:         { size: 6,    opacity: 1,    pressure: true,  streamline: 0.45, taperStart: 0.5, taperEnd: 1.6, taperTip: 0,    tip: 'round', grain: 0 },
  calligraphie:  { size: 12,   opacity: 1,    pressure: true,  streamline: 0.65, taperStart: 1.2, taperEnd: 2.4, taperTip: 0,    tip: 'flat',  grain: 0 },
  monoligne:     { size: 3,    opacity: 1,    pressure: false, streamline: 0.55, taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'round', grain: 0 },
  traceur:       { size: 2,    opacity: 1,    pressure: false, streamline: 0.75, taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'round', grain: 0 },
  marqueur:      { size: 18,   opacity: 1,    pressure: false, streamline: 0.3,  taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'flat',  grain: 0.15 },
  feutre:        { size: 9,    opacity: 1,    pressure: true,  streamline: 0.35, taperStart: 0.3, taperEnd: 1,   taperTip: 0.2,  tip: 'round', grain: 0.1 },
  pinceauSouple: { size: 14,   opacity: 1,    pressure: true,  streamline: 0.4,  taperStart: 0.8, taperEnd: 2.2, taperTip: 0,    tip: 'round', grain: 0.1 },
  pinceauSec:    { size: 16,   opacity: 1,    pressure: true,  streamline: 0.25, taperStart: 0.4, taperEnd: 1,   taperTip: 0.15, tip: 'flat',  grain: 0.85 },
  aerographe:    { size: 48,   opacity: 1,    pressure: true,  streamline: 0.3,  taperStart: 0,   taperEnd: 0,   taperTip: 0,    tip: 'round', grain: 0 },
}
/** Toutes les brosses qui ont un réglage — les seize de la grille et l'Aérographe. */
const NU = Object.keys(USINES).length
/** Les neuf champs comparés, dans l'ordre où le cas les imprime. */
const CHAMPS_USINE = ['size', 'opacity', 'pressure', 'streamline', 'taperStart', 'taperEnd', 'taperTip', 'tip', 'grain']

/** Choisit une brosse PAR LE GESTE : la bibliothèque s'ouvre au tap sur le
 * bouton de brosse, on tape la brosse, on referme. Rend le `ToolKind` du modèle
 * APRÈS le clic — l'appelant compare, il ne suppose pas. */
async function choisirBrosse(page, titre) {
  const ouvert = () =>
    page.evaluate(() => {
      const el = document.getElementById('brosses')
      if (el === null) return false
      const r = el.getBoundingClientRect()
      return r.width > 0 && r.height > 0
    })
  for (let i = 0; i < 3 && !(await ouvert()); i++) {
    await page.click('#btn-brosse')
    await page.waitForTimeout(120)
  }
  if (!(await ouvert())) throw new Error('la bibliothèque ne s’ouvre pas')
  const avant = await outilCourant(page)
  // TL : la carte de SA famille (l'onglet d'abord si une autre est montrée).
  await taperCarte(page, titre)
  await page.waitForTimeout(80)
  // UI-2 : la tuile ACTIVE ouvre le Studio PLEIN ÉCRAN — Échap le referme.
  await refermerApresTuile(page, avant)
  await page.waitForTimeout(120)
  await frame(page, 2)
  return page.evaluate(() => window.__encre.tools.tool)
}

/** Encre visible dans la bande où l'on vient de tracer, comptée sur l'image
 * EXPORTÉE (le même chemin que le bouton d'export). */
async function encreDansLaBande(page) {
  return page.evaluate(async () => {
    const E = window.__encre
    const b = await E.exporter({ cadre: 'vue', telecharger: false })
    if (!b.ok) return -1
    let n = 0
    for (let x = 300; x < 900; x += 4) {
      for (let y = 360; y < 440; y += 2) {
        const p = E.exportPixel(x, y)
        if (p !== null && p[3] > 0 && p[0] < 240) n++
      }
    }
    return n
  })
}

await jouer('brosses', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 800 })
  try {
    /* ══ 1. LES SEIZE SONT LÀ, ET CHACUNE SE CHOISIT ══ */
    const boutons = await page.evaluate(() => {
      const el = document.getElementById('btn-brosse')
      el.click()
      const g = document.querySelectorAll('#brosses .grille button')
      const out = [...g].map((b) => b.title)
      el.click()
      return out
    })
    j.cas(
      'la bibliothèque porte les SEIZE brosses',
      '16 boutons, un par entrée de `BRUSHES`, chacun avec son titre',
      `${boutons.length} boutons : ${boutons.join(' · ')}`,
      boutons.length === 16 && BROSSES.every(([, titre]) => boutons.includes(titre)),
    )

    /* ══ 2. CHACUNE TRACE ══ */
    const traces = []
    for (const [kind, titre] of BROSSES) {
      const obtenu = await choisirBrosse(page, titre)
      const avant = await encreDansLaBande(page)
      const pts = []
      for (let i = 0; i <= 30; i++) pts.push([320 + (560 * i) / 30, 400, 0.75])
      await geste(cdp, pts, { type: 'pen' })
      await frame(page, 4)
      const apres = await encreDansLaBande(page)
      traces.push({ kind, obtenu, gain: apres - avant })
      // On efface pour que la brosse suivante mesure SON encre.
      await page.evaluate(() => window.__encre.history.undo())
      await frame(page, 3)
    }
    /**
     * ⚠️ LE PLANCHER EST CALIBRÉ SUR LA BROSSE LA PLUS FINE, et il le dit : le
     * Traceur technique fait 2 px de large : sur la grille d'échantillonnage de
     * ce banc (150 colonnes, une ligne sur deux), il pose ~130 points. Un
     * plancher à 200 l'aurait déclaré MUET alors qu'il trace parfaitement — un
     * seuil doit être atteignable dans le domaine réel des entrées (leçon n°48).
     * Ce que le plancher sépare vraiment : ~130 d'un côté, ZÉRO de l'autre (la
     * contre-preuve n°1 mesure la bande vide, et elle rend 0).
     */
    const ENCRE_MIN = 100
    const muettes = traces.filter((t) => t.gain < ENCRE_MIN)
    const malChoisies = traces.filter((t) => t.obtenu !== t.kind)
    j.cas(
      'chacune des seize TRACE, et le tap choisit bien la brosse tapée',
      `chaque brosse pose ≥ ${ENCRE_MIN} points d’encre dans la bande, et \`tools.tool\` vaut la brosse tapée`,
      malChoisies.length > 0
        ? `mal choisies : ${malChoisies.map((t) => `${t.kind}→${t.obtenu}`).join(', ')}`
        : `encre par brosse : ${traces.map((t) => `${t.kind} ${t.gain}`).join(' · ')}`,
      malChoisies.length === 0 && muettes.length === 0,
    )

    /* ══ 3. LES DÉFAUTS SONT PROPRES À CHAQUE BROSSE — ET CE SONT LES BONS ══
     *
     * ⚠️ DEUX ASSERTIONS, ET LA SECONDE MANQUAIT. La distinction mutuelle (16
     * empreintes sur 16) ne peut tomber que sur une COLLISION ; c'est la
     * confrontation à la table gelée `USINES` qui attrape une valeur FAUSSE —
     * le défaut réel, mesuré à l'audit sur `crayonGras` et sur `traceur`.
     *
     * ⚠️ PRÉMISSE : LA PAGE EST FRAÎCHE. Les réglages lus sont ceux du MODÈLE
     * VIF ; ils ne valent l'usine que parce qu'aucun cas précédent n'a réglé
     * quoi que ce soit (le cas 2 ne fait que choisir et tracer) et que le profil
     * du navigateur est jetable, donc le stockage vierge. Les cas 4 et 7, qui
     * posent des réglages, viennent APRÈS et rechargent d'un stockage nettoyé.
     */
    const defauts = await page.evaluate((champs) => {
      const s = window.__encre.tools.settings
      const out = {}
      for (const k of Object.keys(s)) {
        out[k] = {}
        for (const c of champs) out[k][c] = s[k][c]
      }
      return out
    }, CHAMPS_USINE)
    const empreintes = new Set(Object.values(defauts).map((v) => JSON.stringify(v)))
    const manquantes = Object.keys(USINES).filter((k) => defauts[k] === undefined)
    /** Écarts à la table gelée, champ par champ — tolérance sur les nombres,
     * égalité stricte sur les chaînes et les booléens. */
    const ecarts = []
    for (const k of Object.keys(USINES)) {
      const attendu = USINES[k]
      const lu = defauts[k]
      if (attendu === undefined || lu === undefined) continue
      for (const c of CHAMPS_USINE) {
        const a = attendu[c]
        const v = lu[c]
        const bon = typeof a === 'number' ? typeof v === 'number' && Math.abs(v - a) < 1e-9 : v === a
        if (!bon) ecarts.push(`${k}.${c} attendu ${a}, lu ${v}`)
      }
    }
    j.cas(
      `chaque brosse a SES valeurs d’usine — les ${NU} × 9 réglages sont ceux de la table gelée, et les ${NU} empreintes sont distinctes`,
      `les ${NU} brosses ont un réglage, chacun de leurs 9 champs vaut la référence gelée (src/tools.ts @1f19740 + D1), et les ${NU} empreintes diffèrent`,
      manquantes.length > 0
        ? `brosses sans réglage : ${manquantes.join(', ')}`
        : `${Object.keys(defauts).length} brosses · ${empreintes.size} empreintes distinctes · ` +
          `${NU * CHAMPS_USINE.length - ecarts.length}/${NU * CHAMPS_USINE.length} champs conformes` +
          (ecarts.length > 0 ? ` — ÉCARTS : ${ecarts.join(' · ')}` : ''),
      manquantes.length === 0 && Object.keys(defauts).length === NU && empreintes.size === NU && ecarts.length === 0,
    )

    /**
     * ⚠️ CE QUE CE BANC NE PROUVE PAS, ET POURQUOI C'EST ÉCRIT ICI PLUTÔT QUE
     * TU — les valeurs d'usine PAR BROSSE qui vivent dans les modules
     * (`vitesse → taille` de `dynamics.ts`, `inclinaison` de `tilt.ts`) ne sont
     * pas lues par ce banc. Le seul chemin utilisateur qui les montre est le
     * Brush Studio, dont les curseurs vivent dans des SECTIONS masquées : lire
     * l'`input` d'une section qui n'est pas affichée rend une valeur que
     * personne ne voit et que le module n'a pas rafraîchie (mesuré : deux
     * curseurs différents rendaient « 1 » tous les deux). Un banc qui aurait
     * asserté là-dessus aurait été vert sur du vide.
     *
     * Ces valeurs sont donc tenues par le COMPILATEUR (chaque brosse a sa ligne
     * dans les deux tables `USINE`, sinon `tsc` rougit — c'est la garde de B1) et
     * par la lecture, pas par ce banc. Le combler demande de naviguer les
     * sections du Studio : c'est une tranche de banc à part, pas un `TODO`.
     */
    /* ══ 4. L'EFFILAGE D'UNE BROSSE NEUVE SURVIT AU RECHARGEMENT ══
     *
     * LE défaut fondateur de B1, rendu observable. La persistance de l'effilage
     * passe par deux boucles de `tools.ts` qui, avant B1 v2, énuméraient les
     * quatre brosses historiques EN DUR (`saveTaper`/`loadTaper`) : une brosse
     * neuve compilait, se dessinait, se réglait — et perdait son effilage au
     * rechargement, sans un mot. Les deux boucles sont maintenant dérivées de
     * `BRUSHES` (`CLES_BROSSE`), et c'est ce cas qui le prouve.
     *
     * `tools.setTaper` est la MÊME porte que le curseur « Fuseau de début » du
     * Brush Studio (`brushstudio.ts:1353`) : le banc ne prouve pas un chemin que
     * Reda n'a pas. Et la valeur choisie (1,7) n'est celle d'AUCUNE brosse de la
     * table — un oubli de persistance retomberait sur 0,2, la valeur d'usine du
     * Fusain, et se verrait.
     */
    await choisirBrosse(page, 'Fusain')
    const poseTaper = await page.evaluate(() => {
      const E = window.__encre
      E.tools.setTaper('debut', 1.7)
      /**
       * ⚠️ LE LÂCHER DU CURSEUR, ET IL EST PORTEUR DE CORRECTION. `setTaper` est
       * la porte de l'événement `input` (un par pixel tiré) : elle marque le
       * réglage SALE et n'écrit rien — écrire là ferait un accès au stockage par
       * pixel. C'est `flushTaper()` qui écrit, et le Studio l'appelle au REPOS
       * (le `change` d'un curseur relâché, un bouton, `window.blur`).
       *
       * Le premier jet de ce cas sautait le lâcher, et il a rendu ROUGE en
       * accusant le produit : « l'effilage du Fusain ne survit pas ». C'était le
       * BANC qui ne relâchait pas le curseur. Jouer la moitié d'un geste et
       * conclure sur le produit, c'est exactement ce qu'un banc ne doit pas
       * faire — la trace en reste ici.
       */
      E.tools.flushTaper()
      return { outil: E.tools.tool, valeur: E.tools.settings.fusain.taperStart }
    })
    await frame(page, 4)
    await page.waitForTimeout(300)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 4)
    const apresReload = await page.evaluate(() => ({
      fusain: window.__encre.tools.settings.fusain.taperStart,
      stylo: window.__encre.tools.settings.pen.taperStart,
    }))
    j.cas(
      'l’effilage d’une brosse NEUVE survit au rechargement',
      'fuseau de début posé à 1,7 sur le Fusain (usine 0,2), retrouvé après `reload` — et le Stylo garde le sien (0,6)',
      `posé ${poseTaper.valeur} sur ${poseTaper.outil} · après rechargement : fusain ${apresReload.fusain} · stylo ${apresReload.stylo}`,
      poseTaper.valeur === 1.7 && Math.abs(apresReload.fusain - 1.7) < 1e-6 && Math.abs(apresReload.stylo - 0.6) < 1e-6,
    )

    /* ══ 5. UNE BROSSE FRAÎCHEMENT CHARGÉE EST « DÉJÀ D'USINE » ══
     *
     * Le cas du RESET, dans la forme qui se mesure sans le Brush Studio. Le
     * bouton « Réinitialiser » du popover est GRISÉ quand la brosse est déjà à
     * ses réglages d'origine (`estUsine`) : sur une page fraîchement chargée,
     * les seize doivent donc l'être — c'est vrai par définition.
     *
     * ⚠️ CE CAS A TROUVÉ UN VRAI DÉFAUT, ET IL ÉTAIT DE MOI. B2 donne à douze
     * brosses une dynamique de vitesse ou une inclinaison d'usine NON NULLE.
     * J'avais corrigé l'ÉCRITURE de l'usine (`reinitialiserBrosse` lisant
     * `usineDyn`/`usineTilt` au lieu d'écrire zéro) et laissé sa LECTURE :
     * `estUsine()` comparait encore à zéro. Résultat : un Fusain que personne
     * n'avait touché s'annonçait « modifié », bouton allumé. Écrire l'usine au
     * bon endroit ne suffit pas — tout ce qui la LIT doit lire la même.
     *
     * L'oracle est le bouton lui-même, pas un compteur : c'est ce que Reda voit.
     *
     * ⚠️ ON REPART D'UN NAVIGATEUR VIERGE, et c'est le banc qui l'exige : le cas
     * précédent a délibérément posé 1,7 d'effilage sur le Fusain ET l'a persisté.
     * Sans ce nettoyage, le Fusain s'annonce « modifié » — à JUSTE TITRE, il
     * l'est. Le premier jet de ce cas l'a signalé comme un défaut ; c'était le
     * banc qui interrogeait le mauvais état. « Déjà d'usine » n'a de sens que sur
     * une installation neuve.
     */
    await page.evaluate(() => localStorage.clear())
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 4)
    const usines = []
    for (const [kind, titre] of BROSSES) {
      await choisirBrosse(page, titre)
      let etat = await page.evaluate(() => {
        const el = document.getElementById('brosses')
        const b = [...el.querySelectorAll('button')].find((x) => x.textContent === 'Réinitialiser')
        return b === undefined ? null : b.disabled
      })
      // TL2 : le bouton grisé a quitté le popover — c'est « Réinitialiser » du
      // menu du bloc d'essai du Studio qui se grise sur une brosse d'usine (le
      // menu de la carte, lui, reste actif et DIT le résultat).
      if (etat === null && (await ouvrirStudio(page))) {
        await page.click('#studio-pad-menu-btn')
        await page.waitForTimeout(60)
        etat = await page.evaluate(() => document.getElementById('studio-reinit')?.disabled ?? null)
        await page.click('#studio-fermer')
        await page.waitForTimeout(120)
      }
      usines.push({ kind, grise: etat })
    }
    const allumees = usines.filter((u) => u.grise !== true)
    j.cas(
      'sur une page fraîche, les seize brosses sont « déjà d’usine » (bouton Réinitialiser GRISÉ)',
      'aucune brosse ne s’annonce modifiée alors que personne ne l’a touchée',
      allumees.length === 0
        ? `16/16 grisées`
        : `allumées à tort : ${allumees.map((u) => u.kind).join(', ')}`,
      allumees.length === 0,
    )

    /* ══ 6. LE NEUTRE — les quatre historiques, au PIXEL ══
     *
     * Le contrôle qui compte pour ce diff : `defaultsFor` lit désormais trois
     * champs de la table au lieu de les calculer (dont le `tip` du surligneur,
     * dernier nom de brosse écrit dans du code). Une valeur recopiée de travers
     * ne se verrait QUE là.
     *
     * ⚠️ IL EXIGE UN TÉMOIN — un second serveur sur l'arbre d'avant la tranche,
     * passé par `ENCRE_TEMOIN`. Absent, le cas **ROUGIT** : une exécution qui ne
     * peut pas produire une preuve annoncée n'est pas verte. C'est exactement le
     * défaut que ce cas répare — l'en-tête promettait un neutre qui vivait
     * ailleurs, et le vert du banc laissait croire qu'il était couvert.
     */
    if (TEMOIN === '') {
      nonJoues++
      j.note(
        '⊘ NON JOUÉ · NEUTRE · les quatre brosses historiques au pixel — `ENCRE_TEMOIN` n’est pas ' +
          'défini, donc ce banc n’a PAS vérifié que la table des brosses rend la même image qu’avant ' +
          'la tranche (c’est le seul cas qui le voie). Pour le jouer : ' +
          '`git worktree add /tmp/wt-temoin-brosses 8c81f00` (= be986ff^), ' +
          '`cp -Rc node_modules /tmp/wt-temoin-brosses/node_modules`, ' +
          '`(cd /tmp/wt-temoin-brosses && npx vite --port 5304 --strictPort)`, puis relancer avec ' +
          'les DEUX serveurs nommés : `ENCRE_URL=<l’arbre sous test> ENCRE_TEMOIN=http://localhost:5304`. ' +
          'Code de sortie 3 = « rien de rouge, mais pas tout joué ».',
      )
    } else {
      /**
       * ⚠️ L'URL EST UN PARAMÈTRE, ET C'EST LE CORRECTIF DE CE CAS. Le premier
       * jet importait le harnais puis écrivait `process.env.ENCRE_URL` — dans
       * cet ordre, donc trop tard : le module fige son `BASE` à l'import, et les
       * deux « serveurs » étaient le même. Le cas comparait l'arbre à LUI-MÊME
       * et rendait vert sur un témoin délibérément FAUX. Un banc qui ne peut pas
       * distinguer deux arbres ne prouve pas un neutre : il le décore.
       */
      const empreinte = async (url, titre) => {
        const h = await import('./harnais.mjs')
        const s = await h.ouvrir({ query: SEMIS, w: 1280, h: 800, base: url })
        try {
          /**
           * ⚠️ STOCKAGE VIERGE DES DEUX CÔTÉS, et c'est une exigence NOUVELLE de
           * B3 : depuis que le réglage courant se persiste, le trait dépend de
           * l'historique du profil. Sans ce nettoyage, le neutre comparerait
           * deux arbres réglés DIFFÉREMMENT et rendrait un rouge (ou un vert)
           * qui ne dirait rien du code. La prémisse est VÉRIFIÉE et remontée :
           * si le stockage ne se vide pas, le cas doit crier au lieu de mesurer.
           */
          const vierge = await s.page.evaluate(() => {
            localStorage.clear()
            return localStorage.length === 0
          })
          await s.page.reload({ waitUntil: 'load' })
          await s.page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
          await h.frame(s.page, 3)
          if (!vierge) return { vierge: false, cause: 'le stockage ne s’est pas vidé (navigation privée ? quota ?)' }
          await s.page.click('#btn-brosse'); await s.page.waitForTimeout(150)
          const avant = await h.outilCourant(s.page)
          await h.taperCarte(s.page, titre); await s.page.waitForTimeout(150)
          // Tuile ACTIVE (le Stylo d'une page neuve) = le Studio s'ouvre, plein
          // écran depuis UI-2 : `refermerApresTuile` le referme par Échap.
          await h.refermerApresTuile(s.page, avant)
          await s.page.waitForTimeout(150)
          await h.frame(s.page, 3)
          const pts = []
          for (let i = 0; i <= 40; i++) pts.push([300 + (680 * i) / 40, 380 + Math.sin(i / 4) * 40, 0.3 + 0.6 * (i / 40)])
          await h.geste(s.cdp, pts, { type: 'pen' })
          await h.frame(s.page, 5)
          // L'image ENTIÈRE de la bande (800 × 200), pas un échantillon : la
          // comparaison tolérante compte les pixels qui changent franchement.
          const img = await s.page.evaluate(lireExportBase64, { x0: 250, y0: 300, w: 800, h: 200 })
          return img === null ? null : { ...img, outil: await s.page.evaluate(() => window.__encre.tools.tool), vierge: true }
        } finally { await s.fermer() }
      }
      /**
       * ⚠️ TOLÉRANT, PLUS AU HACHAGE (A82 n°6, UI-2) : le hachage rougissait
       * HEAD contre HEAD depuis l'horloge des gestes (A38 — cf. `ecartPixels`
       * dans le harnais). On compte les pixels dont un canal bouge de plus de
       * 32 niveaux, sous une tolérance FIXE ; la contre-preuve d'un décalage
       * d'UN pixel de l'image de l'arbre doit la crever, sinon la tolérance
       * aurait avalé un vrai défaut.
       */
      const neutres = []
      for (const [kind, titre] of BROSSES.slice(0, 4)) {
        const base = await empreinte(TEMOIN, titre)
        const apres = await empreinte(ARBRE, titre)
        const ok = base !== null && apres !== null && base.vierge === true && apres.vierge === true && base.px !== undefined && apres.px !== undefined
        const e = ok ? ecartPixels(base.px, apres.px) : { n: -1, max: -1 }
        const decale = ok ? ecartPixels(base.px, decalerBase64(apres.px, 800, 200, 1)) : { n: -1, max: -1 }
        neutres.push({
          kind,
          bon: ok && base.n === apres.n && e.n >= 0 && e.n <= TOLERANCE_NEUTRE,
          decaleVu: decale.n > TOLERANCE_NEUTRE,
          dit: ok ? `${e.n} px (max ${e.max}) · décalé d’1 px : ${decale.n}` : base === null || apres === null ? 'refus' : 'vierge rompue',
          cause: base?.cause ?? apres?.cause,
        })
      }
      const changees = neutres.filter((x) => !x.bon)
      j.cas(
        'NEUTRE · les quatre brosses historiques rendent la MÊME image qu’avant la tranche',
        `stockage VIERGE des deux côtés (prémisse B3), puis ≤ ${TOLERANCE_NEUTRE} px de 800 × 200 qui changent de plus de 32 niveaux, pour les quatre`,
        neutres.map((x) => `${x.kind} ${x.dit}`).join(' · ') +
          (neutres.some((x) => x.cause !== undefined) ? ` — PRÉMISSE ROMPUE : ${neutres.find((x) => x.cause !== undefined).cause}` : ''),
        changees.length === 0,
      )
      j.cas(
        'NEUTRE · contre-preuve : l’image de l’arbre décalée d’UN pixel passe la tolérance',
        `> ${TOLERANCE_NEUTRE} px pour chacune des quatre`,
        neutres.map((x) => `${x.kind} ${x.decaleVu ? 'vu' : 'AVALÉ'}`).join(' · '),
        !neutres.every((x) => x.decaleVu),
        { contrePreuve: true },
      )
    }

    /* ══ 7. LE RÉGLAGE COURANT SURVIT AU RECHARGEMENT (B3) ══
     *
     * Avant cette tranche, seul l'effilage était persisté : régler la taille et
     * l'opacité de douze brosses, recharger, tout perdre. On règle donc TROIS
     * familles sur une brosse neuve, par les portes RÉELLES (`setFacet` est
     * celle des curseurs de la sidebar), on relâche (`flushTaper` — l'écriture
     * est au repos, jamais dans le geste), et on relit après rechargement.
     *
     * Les valeurs choisies ne sont l'usine d'AUCUNE brosse de la table : un
     * oubli de persistance retomberait sur 20 / 1 / 0,1 pour le Fusain, et se
     * verrait.
     */
    await page.evaluate(() => localStorage.clear())
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 3)
    await choisirBrosse(page, 'Fusain')
    /**
     * ⚠️ ON JOUE LE CURSEUR, PLUS LE SETTER. Le premier jet appelait
     * `tools.setFacet` — et son commentaire affirmait que c'était « la porte des
     * curseurs de la sidebar ». C'était FAUX : les cinq curseurs réels
     * écrivaient le modèle en direct, sans lever le drapeau d'écriture. Un
     * réglage posé au curseur ne survivait donc à rien, pendant que le banc
     * rendait vert. On dispatche maintenant `input` PUIS `change` sur
     * `#curseur-taille` — l'événement du geste, puis celui du LÂCHER.
     */
    const pose = await page.evaluate(() => {
      const E = window.__encre
      const c = document.getElementById('curseur-taille')
      c.value = '41'
      c.dispatchEvent(new Event('input', { bubbles: true }))
      c.dispatchEvent(new Event('change', { bubbles: true }))
      const s = E.tools.settings.fusain
      return [s.size, s.opacity, s.streamline]
    })
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 3)
    /**
     * ⚠️ LA SIXIÈME PORTE : LE CLAVIER. Les paliers `⌘[`/`⌘]` écrivaient le
     * modèle en direct, comme les curseurs avant ce pli — six frappes posaient
     * 38 et rechargeaient à 20. On les joue par le VRAI raccourci, et on relit
     * après rechargement.
     *
     * ⚠️ SEULE LA TAILLE EST MESURÉE ICI, et il faut le dire : l'opacité
     * d'usine du Fusain vaut 1, donc `⇧⌘]` ne peut pas la faire monter — un cas
     * qui « vérifierait » l'opacité sur cette brosse mesurerait une butée, pas
     * une persistance. `opacityStep` passe par la même porte (lu au code) ;
     * l'éprouver demande une brosse dont l'opacité d'usine est < 1, c'est-à-dire
     * le Surligneur — une ligne de banc à part.
     */
    /**
     * ⚠️ ON RESÉLECTIONNE LA BROSSE — le rechargement a rendu l'outil au Stylo,
     * et le premier jet de cette ligne a donc tapé six paliers sur LUI : le
     * Fusain restait à 41 pendant que le Stylo passait de 6 à 9… et **son 9 a
     * survécu au rechargement suivant**, ce qui prouvait la persistance du
     * clavier tout en faisant rougir le cas. Le banc mesurait la bonne chose sur
     * le mauvais objet.
     */
    await choisirBrosse(page, 'Fusain')
    for (let i = 0; i < 6; i++) await page.keyboard.press('Meta+BracketRight')
    await frame(page, 3)
    const auClavier = await page.evaluate(() => window.__encre.tools.settings.fusain.size)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null, null, { timeout: 20000 })
    await frame(page, 3)
    const reluClavier = await page.evaluate(() => window.__encre.tools.settings.fusain.size)

    const relu = await page.evaluate(() => {
      const s = window.__encre.tools.settings
      return { fusain: [s.fusain.size, s.fusain.opacity, s.fusain.streamline], stylo: [s.pen.size, s.pen.opacity] }
    })
    j.cas(
      'le RÉGLAGE COURANT survit au rechargement — posé AU CURSEUR *et* AU CLAVIER',
      'Fusain réglé à 41 AU CURSEUR puis monté de six paliers AU CLAVIER : chaque valeur est retrouvée après rechargement, et le Stylo garde la sienne (6)',
      `curseur : posé ${JSON.stringify(pose)} · relu ${JSON.stringify(relu.fusain)} · stylo ${JSON.stringify(relu.stylo)} ‖ ` +
        `clavier : posé ${auClavier} · relu ${reluClavier}`,
      Math.abs(pose[0] - 41) < 1e-6 &&
        // La relecture finale vaut la valeur d'APRÈS le clavier (41 + 6 paliers),
        // pas les 41 du curseur : les deux portes se suivent dans le même cas.
        Math.abs(relu.fusain[0] - auClavier) < 1e-6 &&
        Math.abs(relu.stylo[0] - 6) < 1e-6 &&
        auClavier > 41 &&
        Math.abs(reluClavier - auClavier) < 1e-6 &&
        Math.abs(relu.stylo[1] - 1) < 1e-6,
    )

    j.cas(
      'aucune erreur de page pendant la campagne',
      '0 pageerror',
      String(erreurs.length) + (erreurs.length > 0 ? ' — ' + erreurs.join(' | ') : ''),
      erreurs.length === 0,
    )

    /* ══ CONTRE-PREUVES — sans elles, ce banc ne conclut rien ══ */

    /** n°1 — L'INSTRUMENT D'ENCRE DIT-IL VRAI SUR DU VIDE ? Le cas 2 déclare
     * qu'une brosse trace dès ENCRE_MIN points d'encre dans la bande (100 —
     * calibré : la brosse la plus fine en pose ~130). Si la bande en comptait
     * autant sans qu'on ait rien tracé, le cas serait vert pour tout le monde,
     * brosse muette comprise. */
    await page.evaluate(() => window.__encre.history.undo())
    await frame(page, 4)
    const vide = await encreDansLaBande(page)
    j.cas(
      'l’encre d’une bande VIDE suffirait à faire passer une brosse muette',
      `la bande sans trait dépasse le plancher de ${ENCRE_MIN} points d’encre`,
      `${vide} points sur une bande vide`,
      vide >= ENCRE_MIN,
      { contrePreuve: true },
    )

    /** n°2 — LES EMPREINTES DISCRIMINENT-ELLES ? Le cas 3 compte les empreintes
     * distinctes. S'il suffisait que deux brosses très différentes rendent la
     * MÊME empreinte pour qu'il passe, il ne mesurerait rien. */
    j.cas(
      'le Fusain et le Stylo bille porteraient les mêmes réglages',
      'les deux empreintes sont égales',
      `fusain ${JSON.stringify(defauts.fusain)} · bille ${JSON.stringify(defauts.bille)}`,
      JSON.stringify(defauts.fusain) === JSON.stringify(defauts.bille),
      { contrePreuve: true },
    )
  } finally {
    await fermer()
  }
})

/**
 * LE CODE DE SORTIE PORTE LE TROISIÈME ÉTAT. `jouer()` vient de poser 0 ou 1 ;
 * un banc sans rouge mais dont un cas n'a pas pu être joué sort en 3, pour que
 * « le banc est vert » ne se lise pas sur une exécution qui n'a pas tout
 * vérifié. Même convention que `banc-boucle-ronde.mjs`.
 */
if (nonJoues > 0) {
  if (process.exitCode === 0) process.exitCode = 3
  console.log(
    `  ⚠️ ${nonJoues} cas NON JOUÉ(S) — ce banc n’a PAS tout vérifié (code de sortie ${process.exitCode}).`,
  )
}
