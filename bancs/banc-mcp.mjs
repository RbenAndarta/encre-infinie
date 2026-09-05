/**
 * BANC — LE PONT ET LE SERVEUR MCP (sous-projet 3).
 *
 * Il grandit tâche par tâche (T1 → T5), sur le motif de `banc-api.mjs` : une
 * LIGNE par cas, et des contre-preuves qui doivent TOMBER — sinon `bilan()`
 * refuse de conclure vert (leçon n°95).
 *
 * ⚠️ **LE PORT DE LA PAGE EST 5174, JAMAIS 5173.** Le 5173 est le canevas
 * vivant de Reda : un banc qui s'y connecte prendrait la main sur son
 * document. Le banc lance son PROPRE serveur Vite sur 5174 et le tue en
 * sortant (Task 2).
 *
 * ⚠️ Le serveur de pont du banc écoute sur des ports À LUI (7431-7441), jamais
 * le 7331 par défaut : un serveur MCP réel peut tourner pendant que le banc
 * joue.
 */
import { chmodSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { jouer } from './harnais.mjs'
import {
  demarrerPont,
  PONT_DELAI_MS,
  PONT_FERMETURE,
  PONT_MESSAGE_MAX,
  PONT_PORT_DEFAUT,
  PONT_VERSION,
  RAISON_MAX_OCTETS,
} from '../serveur/pont.js'

/**
 * LA RACINE DU DÉPÔT, RÉSOLUE PAR `fileURLToPath` (ruling C6). Le chemin de ce
 * dépôt contient des espaces : `new URL(...).pathname` les rendrait en `%20` et
 * tout `readFileSync` échouerait sur un fichier introuvable.
 */
const RACINE = fileURLToPath(new URL('..', import.meta.url))

const PORT_BANC = 7431
const JETON_BANC = 'a'.repeat(32)

/**
 * Ouvre une WebSocket vers le pont et rend la socket + une file de messages.
 *
 * ⚠️ `Fabrique` EST UN PARAMÈTRE, et c'est un correctif de conception, pas un
 * confort. Le `WebSocket` global de Node (undici) **ne sait pas poser
 * d'en-tête `Origin`** : c'est une API de navigateur, et les en-têtes
 * arbitraires n'y existent pas. Le cas de l'origine étrangère a donc besoin du
 * client `ws` du paquet `serveur/`, chargé plus bas et déclaré NON JOUÉ s'il
 * manque — un cas silencieusement sauté serait un trou (leçon n°95).
 */
const ouvrirSocket = (port, jeton, o = {}) =>
  new Promise((resoudre, rejeter) => {
    const recus = []
    let attente = null
    const Fabrique = o.Fabrique ?? WebSocket
    const sock = o.origine === undefined
      ? new Fabrique(`ws://127.0.0.1:${port}/?jeton=${jeton}`)
      : new Fabrique(`ws://127.0.0.1:${port}/?jeton=${jeton}`, { headers: { Origin: o.origine } })
    const fin = { code: null, raison: null }
    sock.addEventListener('message', (e) => {
      const m = JSON.parse(e.data)
      if (attente !== null) { const a = attente; attente = null; a(m) } else recus.push(m)
    })
    sock.addEventListener('close', (e) => { fin.code = e.code; fin.raison = e.reason })
    sock.addEventListener('error', () => {})
    /**
     * ⚠️ LE GARDE D'OUVERTURE EST DÉSARMÉ DÈS QUE LA SOCKET S'OUVRE. Laissé
     * armé, il tient l'event loop trois secondes de plus par socket ouverte —
     * le banc rendrait son bilan puis resterait pendu une dizaine de secondes,
     * ce qu'un lecteur lit comme une lenteur du sujet et non de l'instrument.
     */
    const garde = setTimeout(() => rejeter(new Error('la socket ne s’est pas ouverte en 3 s')), 3000)
    sock.addEventListener('open', () => {
      clearTimeout(garde)
      resoudre({
        sock,
        fin,
        envoyer: (o) => sock.send(JSON.stringify(o)),
        /** Le prochain message, ou `null` au bout de `msMax`. */
        prochain: (msMax = 3000) =>
          new Promise((r) => {
            if (recus.length > 0) { r(recus.shift()); return }
            const t = setTimeout(() => { attente = null; r(null) }, msMax)
            attente = (m) => { clearTimeout(t); r(m) }
          }),
        fermee: (msMax = 3000) =>
          new Promise((r) => {
            const t0 = Date.now()
            const boucle = () => {
              if (fin.code !== null || Date.now() - t0 > msMax) r(fin)
              else setTimeout(boucle, 20)
            }
            boucle()
          }),
      })
    })
  })

/**
 * Ouvre une socket, l'accrédite comme onglet maître et attend l'accusé.
 * Six blocs en ont besoin ; l'écrire six fois aurait divergé (leçon n°66).
 */
const ouvrirOnglet = async (port) => {
  const sock = await ouvrirSocket(port, JETON_BANC)
  sock.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
  await sock.prochain()
  return sock
}

/* ───────────────── le miroir des constantes, lu au TEXTE ───────────────── */

/**
 * ÉVALUE UNE EXPRESSION NUMÉRIQUE DE CONSTANTE, et rien d'autre.
 *
 * Les constantes du protocole s'écrivent `16 * 1024 * 1024` et `60_000` —
 * lisibles précisément parce qu'elles ne sont pas aplaties. Les comparer
 * exigerait donc soit de recopier le nombre plat (une troisième copie, celle
 * que la leçon n°66 punit), soit d'évaluer. On évalue, sur un alphabet réduit
 * aux chiffres, aux séparateurs et à `* +` : un fichier `.ts` qui contiendrait
 * autre chose rend `null`, et la garde de non-vacuité plus bas le fait rougir.
 *
 * @param {string} expr
 * @returns {number | null}
 */
function evaluerNombre(expr) {
  const net = expr.trim().replace(/,$/, '')
  if (!/^[0-9_ *+]+$/.test(net)) return null
  try { return Number(new Function(`return (${net})`)()) } catch { return null }
}

/**
 * Extrait du TEXTE de `src/pont/protocole.ts` les constantes du protocole.
 *
 * On lit le texte, et non le module : `serveur/` est un paquet Node qui ne
 * compile pas le TypeScript de l'app — c'est toute la raison d'être des deux
 * copies. Ce que le compilateur ne peut pas tenir, l'instrument le tient.
 *
 * @param {string} texte
 */
function constantesDuTs(texte) {
  /** @type {Record<string, number>} */
  const scalaires = {}
  for (const m of texte.matchAll(/^export const (PONT_[A-Z_]+) *= *([^\n{]+)$/gm)) {
    const v = evaluerNombre(m[2])
    if (v !== null) scalaires[m[1]] = v
  }
  /** @type {Record<string, number>} */
  const fermeture = {}
  const corps = texte.match(/export const PONT_FERMETURE *= *\{([\s\S]*?)\n\}/)
  if (corps !== null) {
    for (const m of corps[1].matchAll(/^ {2}([a-zA-Z][a-zA-Z0-9]*) *: *(\d+),/gm)) {
      fermeture[m[1]] = Number(m[2])
    }
  }
  return { scalaires, fermeture }
}

/**
 * Les DÉSACCORDS entre les deux copies, nommés un par un. Un tableau vide veut
 * dire « les deux fichiers portent les mêmes nombres » — et la non-vacuité de
 * ce qui a été extrait est assertée à part, sinon deux extractions vides
 * s'accorderaient parfaitement (leçon n°101).
 *
 * @param {{scalaires: Record<string, number>, fermeture: Record<string, number>}} ts
 * @param {Record<string, number>} scalairesJs
 * @param {Record<string, number>} fermetureJs
 */
function desaccords(ts, scalairesJs, fermetureJs) {
  const out = []
  for (const [nom, attendu] of Object.entries(scalairesJs)) {
    if (ts.scalaires[nom] !== attendu) out.push(`${nom} : ts=${ts.scalaires[nom]} js=${attendu}`)
  }
  for (const [nom, attendu] of Object.entries(fermetureJs)) {
    if (ts.fermeture[nom] !== attendu) out.push(`PONT_FERMETURE.${nom} : ts=${ts.fermeture[nom]} js=${attendu}`)
  }
  return out
}

await jouer('BANC — le pont MCP', async (j) => {
  if (typeof globalThis.WebSocket !== 'function') {
    j.nonJoue('tout le banc du pont',
      'ce Node n’a pas de client WebSocket global (Node < 22) — relance avec Node ≥ 22, ou `nvm use 22`')
    return
  }
  const pont = demarrerPont({ port: PORT_BANC, jeton: JETON_BANC, journal: () => {} })
  try {
    /* ─────────────────────────── T1 — le serveur de pont ─────────────────── */

    /**
     * 0. **QUEL SERVEUR MESURE-T-ON ?** (leçon n°147). Si le 7431 était déjà
     *    tenu par un autre processus — un autre agent, un banc resté en vol —
     *    `demarrerPont` partirait en mode dégradé et TOUTES les sockets de ce
     *    bloc parleraient au serveur de quelqu'un d'autre. Les cas 1 et 3
     *    pourraient même en sortir verts. On l'asserte donc AVANT de mesurer
     *    quoi que ce soit.
     */
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du banc écoute VRAIMENT sur son port (sinon on mesure un autre serveur)',
      `enPanne() null sur le port ${PORT_BANC}`, String(pont.enPanne()), pont.enPanne() === null)

    /**
     * 1. LE JETON EST LA PORTE, et un refus DIT lequel. Un serveur qui ferme
     *    sans code laisserait l'onglet deviner s'il s'est trompé de jeton ou
     *    si le serveur est mort.
     */
    const mauvais = await ouvrirSocket(PORT_BANC, 'b'.repeat(32))
    const finMauvais = await mauvais.fermee()
    j.cas('un jeton FAUX est refusé, avec le code 4001 et une raison lisible',
      'code 4001 · raison non vide',
      `code ${finMauvais.code} · « ${finMauvais.raison} »`,
      finMauvais.code === 4001 && String(finMauvais.raison).length > 0)

    /**
     * 2. LA PRÉMISSE, sans laquelle le cas 1 ne prouve rien : le BON jeton
     *    passe. Si le serveur fermait TOUTE connexion (port mal ouvert, erreur
     *    de handshake), le cas 1 serait vert pour une raison qui n'a rien à
     *    voir avec le jeton (leçon n°102 — la garde de prémisse).
     */
    const a = await ouvrirSocket(PORT_BANC, JETON_BANC)
    a.envoyer({ v: 1, type: 'onglet', version: '1', schemas: { 'api.version': { entree: { t: 'objet', champs: {}, requis: [] }, description: 'Version.', mutante: false } } })
    const accueil = await a.prochain()
    j.cas('prémisse · le BON jeton est accepté et le serveur répond « accepte »',
      'type "accepte"', JSON.stringify(accueil), accueil?.type === 'accepte')

    /**
     * 2bis. **SABOTAGE DE L'INSTRUMENT** (ruling C10). Tous les cas de ce bloc
     *    concluent sur un CODE DE FERMETURE : si `fermee()` en rendait
     *    toujours le même, ou n'en lisait aucun, les cas 1, 3, 6, 8 et 9
     *    seraient verts par cécité et non par justesse. On ferme donc une
     *    socket À LA MAIN avec un code que le serveur n'émet jamais (4999), et
     *    l'instrument doit le VOIR. C'est la seule contre-preuve du bloc qui
     *    interroge l'instrument plutôt que le sujet (leçon n°104).
     */
    const cobaye = await ouvrirSocket(PORT_BANC, JETON_BANC)
    cobaye.sock.close(4999, 'sabotage du banc')
    const finCobaye = await cobaye.fermee()
    j.cas('prémisse · l’instrument lit VRAIMENT le code de fermeture qu’on lui donne',
      'code 4999', `code ${finCobaye.code}`, finCobaye.code === 4999)
    j.cas('contre-preuve · « l’instrument est aveugle aux codes » doit TOMBER',
      'code null ou figé sur autre chose que 4999', `code ${finCobaye.code}`,
      finCobaye.code !== 4999, { contrePreuve: true })

    /**
     * 3. UN SEUL ONGLET. Le second est refusé en le DISANT — c'est la moitié
     *    « sortie » de la règle UX : un onglet muet serait indiscernable d'un
     *    onglet connecté qui ne reçoit rien.
     */
    const b = await ouvrirSocket(PORT_BANC, JETON_BANC)
    b.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
    const finB = await b.fermee()
    j.cas('un SECOND onglet est refusé avec le code 4002 et une raison qui le nomme',
      'code 4002 · raison contenant « un autre onglet »',
      `code ${finB.code} · « ${finB.raison} »`,
      finB.code === 4002 && String(finB.raison).includes('un autre onglet'))
    j.cas('le PREMIER onglet est toujours là après le refus du second',
      'ongletPresent true', String(pont.ongletPresent()), pont.ongletPresent() === true)

    /**
     * 4. L'ALLER-RETOUR. Le banc joue l'onglet : il répond ce qu'un vrai
     *    onglet répondrait, et le serveur doit rendre la réponse à l'appelant
     *    en la reliant au bon `id`.
     */
    const promesse = pont.appeler('api.version', {})
    const demande = await a.prochain()
    a.envoyer({ v: 1, id: demande.id, reponse: { ok: true, sortie: { version: '1', build: 'banc' } } })
    const reponse = await promesse
    j.cas('un appel traverse le pont et revient à son appelant, apparié par son id',
      'commande "api.version" · ok true · sortie.version "1"',
      `commande ${demande?.commande} · ${JSON.stringify(reponse)}`,
      demande?.type === 'appel' && demande?.commande === 'api.version' &&
        reponse.ok === true && reponse.sortie.version === '1')

    /**
     * 5. DEUX APPELS EN VOL NE SE CROISENT PAS. On répond dans l'ORDRE
     *    INVERSE : si l'appariement se faisait par l'ordre d'arrivée au lieu
     *    de l'id, ce cas rendrait les deux réponses interverties, et un modèle
     *    lirait la capture d'un cadre pour celle d'un autre.
     */
    const p1 = pont.appeler('camera.pose', {})
    const p2 = pont.appeler('session.etat', {})
    const d1 = await a.prochain()
    const d2 = await a.prochain()
    a.envoyer({ v: 1, id: d2.id, reponse: { ok: true, sortie: { quoi: 'second' } } })
    a.envoyer({ v: 1, id: d1.id, reponse: { ok: true, sortie: { quoi: 'premier' } } })
    const [r1, r2] = await Promise.all([p1, p2])
    j.cas('deux appels en vol répondus À L’ENVERS reviennent chacun au sien',
      'premier → "premier" · second → "second"',
      `${r1.sortie?.quoi} · ${r2.sortie?.quoi}`,
      r1.sortie?.quoi === 'premier' && r2.sortie?.quoi === 'second')
    j.cas('contre-preuve · « les réponses sont appariées par l’ordre d’arrivée » doit TOMBER',
      'premier → "second"', `${r1.sortie?.quoi}`,
      r1.sortie?.quoi === 'second', { contrePreuve: true })

    /**
     * 6. UN MESSAGE TROP GROS EST REFUSÉ, PAS AVALÉ. Le plafond est une
     *    sécurité : sans lui, un onglet compromis — ou un bug de boucle —
     *    ferait grandir la mémoire du serveur sans borne.
     */
    const c = await ouvrirSocket(PORT_BANC, JETON_BANC)
    c.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {}, bourrage: 'x'.repeat(17 * 1024 * 1024) })
    const finC = await c.fermee(8000)
    j.cas('un message au-dessus du plafond ferme la socket avec le code 4004',
      'code 4004', `code ${finC.code} · « ${finC.raison} »`, finC.code === 4004)

    /**
     * 7. L'ORIGINE. Une page WEB QUELCONQUE que Reda ouvrirait peut tenter
     *    `ws://localhost:7331` depuis son navigateur : le jeton la bloque
     *    déjà, l'origine est la seconde barrière — et celle qui ne dépend pas
     *    du secret du jeton.
     *
     * ⚠️ CE BLOC A SON PROPRE PONT, ET C'EST OBLIGATOIRE. Sa prémisse veut
     * qu'une origine LOCALE soit ACCEPTÉE — or le pont du haut a déjà son
     * onglet maître (`a`), et le refuserait donc en 4002 « un autre onglet »,
     * pour une raison qui n'a rien à voir avec l'origine. Le cas serait rouge
     * par interférence, et le rendre vert en libérant `a` coudrait ce bloc à
     * l'ordre des cas (leçon n°102 et n°120). Un pont à lui : aucune prémisse
     * empruntée, rien à ranger.
     *
     * ⚠️ ET IL EXIGE UN CLIENT QUI SACHE POSER UN EN-TÊTE. Le `WebSocket`
     * global de Node n'en pose aucun — il n'envoie même PAS d'`Origin`, ce
     * qui est justement le cas que le serveur accepte (un client Node n'est
     * pas un navigateur, donc pas le danger visé). On emprunte donc le client
     * `ws` du paquet `serveur/`, et on DÉCLARE le cas non joué s'il manque.
     */
    let Ws = null
    try {
      ({ WebSocket: Ws } = await import(pathToFileURL(join(RACINE, 'serveur/node_modules/ws/index.js')).href))
    } catch { /* paquet non installé */ }
    if (Ws === null) {
      j.nonJoue('une Origin NON LOCALE est refusée même avec le bon jeton',
        'le client `ws` n’est pas installé — lance `npm --prefix serveur install`')
    } else {
      const pontOrigine = demarrerPont({ port: PORT_BANC + 3, jeton: JETON_BANC, journal: () => {} })
      await new Promise((r) => setTimeout(r, 150))
      j.cas('prémisse · le pont du bloc « origine » écoute vraiment sur son port',
        `enPanne() null sur le port ${PORT_BANC + 3}`, String(pontOrigine.enPanne()),
        pontOrigine.enPanne() === null)
      const etranger = await ouvrirSocket(PORT_BANC + 3, JETON_BANC,
        { Fabrique: Ws, origine: 'https://exemple.invalide' })
      const finEtranger = await etranger.fermee()
      j.cas('une Origin NON LOCALE est refusée même avec le bon jeton',
        'socket fermée, code 4001 ou 4003',
        `code ${finEtranger.code} · « ${finEtranger.raison} »`,
        finEtranger.code === 4001 || finEtranger.code === 4003)
      const local = await ouvrirSocket(PORT_BANC + 3, JETON_BANC,
        { Fabrique: Ws, origine: 'http://localhost:5174' })
      local.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
      const accueilLocal = await local.prochain()
      j.cas('prémisse · la MÊME socket avec une origine LOCALE est acceptée',
        'type "accepte"', JSON.stringify(accueilLocal), accueilLocal?.type === 'accepte')
      local.sock.close()
      await pontOrigine.fermer()
    }

    /**
     * 8. L'ARRÊT DU SERVEUR PORTE **SON PROPRE CODE** (ruling C1). Le
     *    confondre avec « l'utilisateur a coupé » faisait qu'un onglet ne
     *    revenait plus jamais après un redémarrage du serveur MCP — le
     *    contraire exact de ce que promet le jeton persistant. Ici on mesure
     *    le code, sans navigateur ; la reconnexion réelle est éprouvée dans le
     *    bloc suivant, avec un vrai onglet.
     *
     * L'onglet maître de ce pont est toujours `a` : on arrête le serveur
     * sous lui, et c'est SA socket qui doit lire 4006.
     */
    await pont.fermer()
    const finArret = await a.fermee()
    j.cas('l’arrêt du serveur ferme avec le code 4006, distinct du 4005 de « Couper »',
      'code 4006', `code ${finArret.code} · « ${finArret.raison} »`,
      finArret.code === 4006)
    j.cas('contre-preuve · « l’arrêt du serveur se dit comme un geste de l’utilisateur » doit TOMBER',
      'code 4005', `code ${finArret.code}`,
      finArret.code === 4005, { contrePreuve: true })

    /**
     * 9. DEUX SERVEURS SUR LE MÊME PORT : le second **SERT QUAND MÊME**, en
     *    mode dégradé, et il DIT pourquoi (ruling C3). Le cas réel est deux
     *    sessions de Claude Code ouvertes sur le même dépôt. Sans ce garde, le
     *    second processus mourait sur une exception non attrapée et le client
     *    voyait son serveur disparaître sans message — la panne même que ce
     *    sous-projet s'interdit.
     */
    const premier = demarrerPont({ port: PORT_BANC + 1, jeton: JETON_BANC, journal: () => {} })
    const second = demarrerPont({ port: PORT_BANC + 1, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 300))
    const appelDuSecond = await second.appeler('api.version', {})
    j.cas('un second pont sur le même port ne meurt pas : il sert en mode dégradé et NOMME la cause',
      'enPanne() non nul citant le port · l’appel refuse en le disant',
      `panne « ${String(second.enPanne()).slice(0, 60)} » · refus « ${String(appelDuSecond.erreur?.message).slice(0, 40)} »`,
      second.enPanne() !== null && String(second.enPanne()).includes(String(PORT_BANC + 1)) &&
        appelDuSecond.ok === false)
    j.cas('prémisse · le PREMIER pont, lui, écoute normalement',
      'enPanne() null', String(premier.enPanne()), premier.enPanne() === null)
    await premier.fermer()
    await second.fermer()

    /**
     * 10. SANS ONGLET, UN APPEL ÉCHOUE VITE ET DIT COMMENT RÉPARER. C'est le
     *    message que Claude Code lira le plus souvent au début : il doit
     *    contenir le geste, pas seulement le constat.
     */
    // Un pont NEUF : celui du haut a été arrêté par le cas 8.
    const pontNu = demarrerPont({ port: PORT_BANC + 2, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 100))
    const avantRefus = Date.now()
    const sansOnglet = await pontNu.appeler('api.version', {})
    const msRefus = Date.now() - avantRefus
    await pontNu.fermer()
    /**
     * « TOUT DE SUITE » EST UNE GRANDEUR, PAS UNE FIGURE DE STYLE : sans
     * mesure, un refus rendu au bout du budget de 60 s passerait pour un refus
     * immédiat. Le cas mesure donc le délai en plus du contenu.
     */
    j.cas('sans onglet, un appel est refusé TOUT DE SUITE, avec le geste à faire',
      'ok false · < 100 ms · message contenant « ?pont=1 »',
      `ok ${sansOnglet.ok} · ${msRefus} ms · « ${sansOnglet.erreur?.message} »`,
      sansOnglet.ok === false && msRefus < 100 &&
        String(sansOnglet.erreur?.message).includes('?pont=1'))
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10). Cette contre-preuve était écrite
     * EN DUR à `false` : elle tombait par construction, quel que soit le code,
     * donc elle ne sabotait ni l'instrument ni le sujet tout en comptant dans
     * le total — exactement le genre de contre-preuve creuse que la leçon
     * n°104 interdit. Elle interroge maintenant le chronomètre qui vient de
     * conclure « < 100 ms » : soumis à une attente CONNUE de 250 ms, il doit la
     * voir. S'il rendait toujours une petite valeur, le cas ci-dessus serait
     * vert même sur un refus rendu au bout d'une minute.
     */
    const avantAttente = Date.now()
    await new Promise((r) => setTimeout(r, 250))
    const msAttente = Date.now() - avantAttente
    j.cas('contre-preuve · « le chronomètre du refus ne voit aucune attente » doit TOMBER',
      '< 100 ms pour une attente délibérée de 250 ms',
      `${msAttente} ms`, msAttente < 100, { contrePreuve: true })

    /**
     * 10bis. UNE RAISON TROP LONGUE NE FAIT PAS FUIR LA SOCKET. RFC 6455
     *     § 5.5.1 borne le motif d'une fermeture à 123 octets ; au-delà, `ws`
     *     jette AVANT d'émettre, le `catch` de `lacherOnglet` avalait
     *     l'exception, et la socket restait ouverte sans jamais recevoir de
     *     code — l'onglet se croyait connecté pendant que le serveur le
     *     comptait parti. C'est la seule entrée dont le texte vienne d'un
     *     appelant, et donc la seule à borner.
     *
     * Les 300 « é » sont choisis exprès : à 2 octets pièce, la frontière des
     * 123 octets tombe AU MILIEU du 62e caractère. Une coupe par octets y
     * rendrait un demi-caractère, que le décodage remplace par un U+FFFD — le
     * cas l'asserte, sans quoi « ≤ 123 octets » serait vrai d'un message abîmé.
     */
    const pontLong = demarrerPont({ port: PORT_BANC + 4, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « raison longue » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 4}`, String(pontLong.enPanne()),
      pontLong.enPanne() === null)
    const bavard = await ouvrirSocket(PORT_BANC + 4, JETON_BANC)
    bavard.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
    await bavard.prochain()
    const raisonEnorme = 'é'.repeat(300)
    pontLong.deconnecterOnglet(raisonEnorme)
    const finBavard = await bavard.fermee()
    const octetsRecus = Buffer.byteLength(String(finBavard.raison))
    j.cas('une raison de 300 caractères ferme PROPREMENT : code 4005, raison tronquée et intacte',
      `code 4005 · ≤ ${RAISON_MAX_OCTETS} octets · aucun U+FFFD · préfixe de l’originale`,
      `code ${finBavard.code} · ${octetsRecus} octets · ${String(finBavard.raison).length} car. · ` +
        `${String(finBavard.raison).includes('\uFFFD') ? 'CARACTÈRE ABÎMÉ' : 'intacte'}`,
      finBavard.code === PONT_FERMETURE.coupeParUtilisateur &&
        octetsRecus > 0 && octetsRecus <= RAISON_MAX_OCTETS &&
        !String(finBavard.raison).includes('\uFFFD') &&
        raisonEnorme.startsWith(String(finBavard.raison)))
    j.cas('l’onglet est bien lâché : le pont ne le compte plus présent',
      'ongletPresent false', String(pontLong.ongletPresent()), pontLong.ongletPresent() === false)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : l'oracle du cas ci-dessus est
     * `Buffer.byteLength`. S'il comptait des CARACTÈRES au lieu d'octets — la
     * confusion même que ce cas existe pour attraper —, il rendrait 62 sur une
     * raison qui en pèse 124, et le cas serait vert sur une socket qui fuit.
     * On lui soumet donc une chaîne de 124 octets connus, et le test « ≤ 123 »
     * doit TOMBER.
     */
    const juste124 = 'é'.repeat(62)
    j.cas('contre-preuve · « le compteur d’octets compte des caractères » doit TOMBER',
      `≤ ${RAISON_MAX_OCTETS} octets pour une chaîne qui en pèse 124`,
      `${Buffer.byteLength(juste124)} octets pour ${juste124.length} caractères`,
      Buffer.byteLength(juste124) <= RAISON_MAX_OCTETS, { contrePreuve: true })
    await pontLong.fermer()

    /* ───────────── T1 (suite) — LE MIROIR DES DEUX COPIES ───────────── */

    /**
     * 11. LES DEUX COPIES DU PROTOCOLE S'ACCORDENT. `src/pont/protocole.ts` et
     *     `serveur/pont.js` portent les mêmes nombres, et rien dans la chaîne
     *     d'outils ne l'impose : `serveur/` est un paquet Node séparé qui ne
     *     compile pas le TypeScript de l'app. Le fichier `.ts` l'écrit noir sur
     *     blanc — « ce qui les tient d'accord n'est pas le compilateur, c'est
     *     le banc ». Sans ce cas, ce commentaire serait une intention, pas une
     *     règle (leçon n°104), et une constante changée d'un seul côté
     *     donnerait un onglet qui ne se reconnecte plus, sans message.
     */
    const texteTs = readFileSync(join(RACINE, 'src/pont/protocole.ts'), 'utf8')
    const ts = constantesDuTs(texteTs)
    const scalairesJs = {
      PONT_VERSION, PONT_PORT_DEFAUT, PONT_MESSAGE_MAX, PONT_DELAI_MS,
    }
    j.cas('prémisse · l’instrument a VRAIMENT extrait les constantes du `.ts` (sinon deux vides s’accordent)',
      '4 scalaires · 6 codes de fermeture',
      `${Object.keys(ts.scalaires).length} scalaires · ${Object.keys(ts.fermeture).length} codes`,
      Object.keys(ts.scalaires).length === 4 && Object.keys(ts.fermeture).length === 6)
    const ecarts = desaccords(ts, scalairesJs, PONT_FERMETURE)
    j.cas('`src/pont/protocole.ts` et `serveur/pont.js` portent EXACTEMENT les mêmes nombres',
      'aucun désaccord', ecarts.length === 0 ? 'aucun' : ecarts.join(' · '), ecarts.length === 0)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10), et non redite du défaut : on
     * altère UN chiffre dans le texte du `.ts` et le comparateur doit le voir.
     * Une contre-preuve qui affirmerait « les deux divergent » mourrait le jour
     * où quelqu'un les aligne — celle-ci interroge la capacité à VOIR un
     * écart, donc elle survit à tous les correctifs (leçon n°104).
     */
    const tsSabote = constantesDuTs(texteTs.replace(
      `export const PONT_PORT_DEFAUT = ${PONT_PORT_DEFAUT}`,
      `export const PONT_PORT_DEFAUT = ${PONT_PORT_DEFAUT + 1}`))
    const ecartsSabotes = desaccords(tsSabote, scalairesJs, PONT_FERMETURE)
    j.cas('contre-preuve · « le comparateur des deux copies est aveugle » doit TOMBER',
      'aucun désaccord sur un `.ts` SABOTÉ (port décalé de 1)',
      ecartsSabotes.length === 0 ? 'aucun' : ecartsSabotes.join(' · '),
      ecartsSabotes.length === 0, { contrePreuve: true })

    /* ─────────── T1 (suite) — LE JETON D’APPAIRAGE, SUR UN DOSSIER JETABLE ─────────── */

    /**
     * 12. LE JETON. `serveur/jeton.js` porte deux promesses de sécurité que
     *     rien d’autre ne prouve : le fichier est en **0600** (lisible du seul
     *     utilisateur qui l’a créé) et le jeton **PERSISTE** — c’est-à-dire que
     *     l’onglet appairé hier revient tout seul, la raison d’être de la
     *     tranche. Un secret sur disque dont personne ne mesure les droits est
     *     un secret sur parole.
     *
     * ⚠️ RIEN N’EST ÉCRIT DANS LE DÉPÔT : le bloc travaille dans un dossier
     * temporaire qu’il crée et détruit. Et il RANGE `ENCRE_PONT_PORT`, que
     * `lireOuCreerJeton` consulte à la création — un environnement qui le
     * porterait déjà fixerait silencieusement la prémisse (leçon n°102).
     */
    const { lireOuCreerJeton, lienAppairage, FICHIER_JETON } =
      await import(pathToFileURL(join(RACINE, 'serveur/jeton.js')).href)
    const portEnv = process.env.ENCRE_PONT_PORT
    delete process.env.ENCRE_PONT_PORT
    const bac = mkdtempSync(join(tmpdir(), 'encre-mcp-banc-'))
    /** Les droits du fichier, en octal — l’oracle de ce bloc. */
    const droits = (f) => (statSync(f).mode & 0o777).toString(8).padStart(3, '0')
    try {
      const neuf = lireOuCreerJeton(bac)
      j.cas('un jeton neuf est CRÉÉ, en 32 caractères hexadécimaux, avec le port par défaut',
        `neuf true · 32 hex · port ${PONT_PORT_DEFAUT}`,
        `neuf ${neuf.neuf} · « ${neuf.jeton} » (${neuf.jeton.length}) · port ${neuf.port}`,
        neuf.neuf === true && /^[0-9a-f]{32}$/.test(neuf.jeton) && neuf.port === PONT_PORT_DEFAUT)
      j.cas('le fichier du jeton est en 0600 — un secret sur disque n’est lisible que par son auteur',
        '600', droits(neuf.chemin), droits(neuf.chemin) === '600')

      /**
       * SABOTAGE DE L’INSTRUMENT (ruling C10) : si `droits()` rendait « 600 »
       * quoi qu’il arrive — mauvais masque, mauvais champ —, le cas ci-dessus
       * serait vert par cécité. On pose 0644 sur un fichier témoin et le
       * lecteur doit le DIRE. La contre-preuve interroge l’instrument, pas le
       * sujet : elle survit à tous les correctifs (leçon n°104).
       */
      const temoin = join(bac, 'temoin-0644.json')
      writeFileSync(temoin, '{}\n', { mode: 0o644 })
      chmodSync(temoin, 0o644)
      j.cas('contre-preuve · « le lecteur de droits répond 600 quoi qu’il arrive » doit TOMBER',
        '600 sur un fichier posé en 0644', droits(temoin), droits(temoin) === '600', { contrePreuve: true })

      const relu = lireOuCreerJeton(bac)
      j.cas('le jeton PERSISTE : relire rend le MÊME secret, et le dit (neuf false)',
        'même jeton · neuf false',
        `${relu.jeton === neuf.jeton ? 'même' : 'AUTRE'} · neuf ${relu.neuf}`,
        relu.jeton === neuf.jeton && relu.neuf === false)

      /**
       * UN FICHIER ILLISIBLE SE REMPLACE, IL NE TUE PAS LE SERVEUR : un
       * appairage cassé se répare en rouvrant un lien ; un serveur qui refuse
       * de démarrer ne se répare qu’en lisant du code.
       */
      writeFileSync(join(bac, FICHIER_JETON), '{ ceci n’est pas du JSON', { mode: 0o600 })
      const repare = lireOuCreerJeton(bac)
      j.cas('un fichier de jeton TRONQUÉ est remplacé, pas fatal — et le remplaçant est en 0600',
        'neuf true · 32 hex · droits 600',
        `neuf ${repare.neuf} · ${repare.jeton.length} car. · droits ${droits(repare.chemin)}`,
        repare.neuf === true && /^[0-9a-f]{32}$/.test(repare.jeton) && droits(repare.chemin) === '600')

      /**
       * LES DROITS SE RÉPARENT À LA RELECTURE, PAS SEULEMENT À LA CRÉATION.
       * Le chemin de relecture rendait le jeton sans jamais regarder les
       * droits : un fichier revenu d'une sauvegarde, copié par `cp` ou écrit
       * sous un umask large restait lisible par tout compte de la machine —
       * mesuré, la relecture rendait 644 sans un mot. C'est le seul des cinq
       * défauts de la garde qui mordait DÈS AUJOURD'HUI.
       */
      chmodSync(repare.chemin, 0o644)
      const messages = []
      const resserre = lireOuCreerJeton(bac, (m) => { messages.push(m) })
      j.cas('un fichier de jeton élargi à 0644 est RESSERRÉ à la relecture, et le secret est conservé',
        'droits 600 · même jeton · neuf false',
        `droits ${droits(resserre.chemin)} · ${resserre.jeton === repare.jeton ? 'même' : 'AUTRE'} · neuf ${resserre.neuf}`,
        droits(resserre.chemin) === '600' && resserre.jeton === repare.jeton && resserre.neuf === false)
      j.cas('le resserrement est DIT, et le message ne porte jamais le secret lui-même',
        'un message citant 644 · aucun message ne contient le jeton',
        `${messages.length} message(s) : « ${messages.join(' | ')} »`,
        messages.length === 1 && messages[0].includes('644') &&
          !messages.some((m) => m.includes(resserre.jeton)))

      /**
       * UN JETON QUI N'EN EST PAS UN EST REFUSÉ. La validation était une simple
       * longueur `>= 32` : un fichier bricolé portant 32 « x » était accepté et
       * le serveur s'appuyait dessus comme sur un secret. On exige l'alphabet
       * réellement produit — 32 caractères hexadécimaux minuscules.
       */
      writeFileSync(join(bac, FICHIER_JETON),
        `${JSON.stringify({ jeton: 'x'.repeat(32), port: PONT_PORT_DEFAUT }, null, 2)}\n`,
        { mode: 0o600 })
      const bidon = lireOuCreerJeton(bac)
      j.cas('un « jeton » de 32 « x » n’est pas un jeton : il est REFUSÉ et un vrai est régénéré',
        'neuf true · 32 hex · différent des 32 « x »',
        `neuf ${bidon.neuf} · « ${bidon.jeton} »`,
        bidon.neuf === true && /^[0-9a-f]{32}$/.test(bidon.jeton) && bidon.jeton !== 'x'.repeat(32))
      /**
       * SABOTAGE DE L'INSTRUMENT : un validateur qui refuserait TOUT — regex
       * trop stricte, test inversé — rendrait le cas ci-dessus vert par
       * cécité, en régénérant à chaque lecture. On relit donc le fichier
       * LÉGITIME qu'il vient d'écrire : il doit être GARDÉ, pas régénéré.
       */
      const relu2 = lireOuCreerJeton(bac)
      j.cas('contre-preuve · « le validateur refuse TOUT jeton, même un vrai » doit TOMBER',
        'neuf true sur un fichier pourtant légitime',
        `neuf ${relu2.neuf} · ${relu2.jeton === bidon.jeton ? 'même jeton' : 'AUTRE jeton'}`,
        relu2.neuf === true, { contrePreuve: true })

      const lienDefaut = lienAppairage({ jeton: repare.jeton, port: PONT_PORT_DEFAUT })
      const lienAutre = lienAppairage({ jeton: repare.jeton, port: PONT_PORT_DEFAUT + 9, portApp: 5174 })
      j.cas('le lien d’appairage porte le jeton, et ne cite le port du pont que s’il n’est pas celui par défaut',
        'défaut : ?pont=1&jeton=… sans pontPort · autre : avec pontPort=7340 sur le port d’app 5174',
        `« ${lienDefaut} » · « ${lienAutre} »`,
        lienDefaut === `http://localhost:5173/?pont=1&jeton=${repare.jeton}` &&
          lienAutre === `http://localhost:5174/?pont=1&jeton=${repare.jeton}&pontPort=${PONT_PORT_DEFAUT + 9}`)
    } finally {
      rmSync(bac, { recursive: true, force: true })
      if (portEnv !== undefined) process.env.ENCRE_PONT_PORT = portEnv
    }
    /* ═══════ T1 (garde) — LES CINQ DÉFAUTS DE LA RELECTURE ADVERSE ═══════ */

    /**
     * G1 (défaut n°1). **L'ARRÊT NE PEND PLUS.** `serveur.close()` de `ws`
     *     attend la fin de TOUTES les connexions, et le pont n'en fermait
     *     qu'une : celle de l'onglet maître. Une socket qui présente le bon
     *     jeton puis se tait — un onglet figé avant d'envoyer son message
     *     `onglet`, ce qui arrive quand le rAF gèle en onglet occulté — n'était
     *     fermée par personne, et `fermer()` ne rendait JAMAIS la main.
     *
     * La PRÉMISSE est indispensable : si la socket muette n'était pas ouverte
     * au moment du `fermer()`, rien ne retiendrait l'arrêt et le cas serait
     * vert sans avoir rien traversé (leçon n°123 — une fenêtre qui n'a pas la
     * place de bouger rend un cas infalsifiable).
     */
    const pontMuet = demarrerPont({ port: PORT_BANC + 5, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « arrêt » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 5}`, String(pontMuet.enPanne()),
      pontMuet.enPanne() === null)
    const muette = await ouvrirSocket(PORT_BANC + 5, JETON_BANC)
    j.cas('prémisse · la socket muette est bien OUVERTE — sans elle, l’arrêt n’aurait rien à retenir',
      'readyState 1 (OPEN)', `readyState ${muette.sock.readyState}`, muette.sock.readyState === 1)
    const avantArret = Date.now()
    await pontMuet.fermer()
    const msArret = Date.now() - avantArret
    j.cas('une socket accréditée qui SE TAIT ne retient plus l’arrêt : fermer() rend la main sous 1 s',
      '< 1000 ms', `${msArret} ms`, msArret < 1000)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : l'oracle de ce cas est un
     * chronomètre. S'il rendait toujours une petite valeur — mauvaise base de
     * temps, mesure prise avant l'attente —, le cas serait vert même si
     * `fermer()` pendait. On lui soumet une attente de 250 ms CONNUE, et il
     * doit la voir. Elle interroge l'instrument, pas le sujet (leçon n°104).
     */
    const avantTemoin = Date.now()
    await new Promise((r) => setTimeout(r, 250))
    const msTemoin = Date.now() - avantTemoin
    j.cas('contre-preuve · « le chronomètre de l’arrêt ne voit aucune attente » doit TOMBER',
      '< 1000 ms pour une attente délibérée de 250 ms… mesurée comme nulle',
      `${msTemoin} ms`, msTemoin < 10, { contrePreuve: true })

    /**
     * G2 (défaut n°2). **UN ABONNÉ QUI JETTE NE TUE PLUS LE PROCESSUS.**
     *     `prevenir` est appelé depuis le handler `message` de `ws` : une
     *     exception y remontait en `uncaughtException`, le processus mourait,
     *     et les abonnés SUIVANTS n'étaient jamais notifiés. Aucun abonné
     *     n'existe en T1 ; celui de la T2/T3 touchera le SDK, c'est-à-dire du
     *     code dont on ne contrôle pas les exceptions.
     *
     * Que le banc ATTEIGNE la ligne d'assertion fait partie de la preuve : si
     * le correctif n'était pas là, le processus serait mort ici même.
     */
    const pontAbonnes = demarrerPont({ port: PORT_BANC + 6, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    const vus = []
    pontAbonnes.surOnglet(() => { throw new Error('abonné hostile du banc') })
    pontAbonnes.surOnglet((present) => { vus.push(present) })
    const abonneOnglet = await ouvrirOnglet(PORT_BANC + 6)
    await new Promise((r) => setTimeout(r, 100))
    j.cas('un abonné surOnglet qui JETTE ne tue pas le processus, et le suivant est quand même notifié',
      'le banc est encore vivant · le second abonné a vu [true]',
      `vivant · [${vus.join(', ')}]`, vus.length === 1 && vus[0] === true)
    abonneOnglet.sock.close()
    await new Promise((r) => setTimeout(r, 200))
    j.cas('le même abonné reçoit aussi le DÉPART de l’onglet',
      '[true, false]', `[${vus.join(', ')}]`, vus.length === 2 && vus[1] === false)
    /**
     * SABOTAGE DE L'INSTRUMENT : l'oracle est un tableau qu'un abonné
     * remplit. Un abonné inscrit APRÈS tous les événements ne doit RIEN avoir
     * — sinon le tableau se remplirait autrement que par des notifications
     * réelles, et les deux cas ci-dessus seraient verts par artefact.
     */
    const tardif = []
    pontAbonnes.surOnglet((present) => { tardif.push(present) })
    await new Promise((r) => setTimeout(r, 50))
    j.cas('contre-preuve · « le journal des abonnés se remplit tout seul » doit TOMBER',
      'un abonné inscrit APRÈS les événements a quand même vu quelque chose',
      `[${tardif.join(', ')}]`, tardif.length > 0, { contrePreuve: true })
    await pontAbonnes.fermer()

    /**
     * G3 (ruling C2 + reconnexion). **surOnglet NE PARLE QUE SUR LA
     *     TRANSITION.** Un second onglet refusé ne doit pas re-notifier
     *     « présent » : l'abonné de la T2 allumera un badge, et un badge qui
     *     clignote à chaque tentative refusée dirait le contraire de ce qui se
     *     passe. Et la fermeture de la socket du premier, APRÈS un
     *     `deconnecterOnglet`, ne doit pas produire un second « absent ».
     *
     * La RECONNEXION est la promesse même du jeton persistant : coupé, l'onglet
     * revient et il est accepté.
     */
    const pontTrans = demarrerPont({ port: PORT_BANC + 7, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    const evts = []
    pontTrans.surOnglet((present) => { evts.push(present) })
    await ouvrirOnglet(PORT_BANC + 7)
    await new Promise((r) => setTimeout(r, 100))
    const refuse = await ouvrirSocket(PORT_BANC + 7, JETON_BANC)
    refuse.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
    await refuse.fermee()
    await new Promise((r) => setTimeout(r, 100))
    j.cas('un SECOND onglet refusé ne re-notifie PAS « présent » — surOnglet ne dit que la transition (C2)',
      '[true] et rien de plus', `[${evts.join(', ')}]`,
      evts.length === 1 && evts[0] === true)
    pontTrans.deconnecterOnglet('coupé par le banc')
    await new Promise((r) => setTimeout(r, 250))
    j.cas('la coupure notifie « absent » UNE seule fois, la socket qui se referme n’en ajoute pas un second',
      '[true, false]', `[${evts.join(', ')}]`,
      evts.length === 2 && evts[1] === false)
    const t2 = await ouvrirSocket(PORT_BANC + 7, JETON_BANC)
    t2.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
    const accueilRetour = await t2.prochain()
    await new Promise((r) => setTimeout(r, 100))
    j.cas('après la coupure, un onglet SE RECONNECTE et est accepté — la promesse du jeton persistant',
      'type "accepte" · [true, false, true]',
      `${JSON.stringify(accueilRetour)} · [${evts.join(', ')}]`,
      accueilRetour?.type === 'accepte' && evts.length === 3 && evts[2] === true)
    await pontTrans.fermer()

    /**
     * G4. **LE PROTOCOLE REFUSE EN LE DISANT, ET UNE RÉPONSE EN DOUBLE NE
     *     CASSE RIEN.** Trois entrées mal formées et un `id` répété : aucune ne
     *     doit produire d'exception, toutes doivent produire un DIAGNOSTIC.
     *     Elles étaient bonnes par lecture, gardées par rien.
     */
    const pontProto = demarrerPont({ port: PORT_BANC + 8, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    const horsRang = await ouvrirSocket(PORT_BANC + 8, JETON_BANC)
    horsRang.envoyer({ v: 1, type: 'appel', id: 1, commande: 'api.version' })
    const finHorsRang = await horsRang.fermee()
    j.cas('un PREMIER message qui n’est pas « onglet » ferme en 4003 et dit lequel était attendu',
      'code 4003 · raison citant « onglet »',
      `code ${finHorsRang.code} · « ${finHorsRang.raison} »`,
      finHorsRang.code === PONT_FERMETURE.protocole &&
        String(finHorsRang.raison).includes('onglet'))
    const brut = await ouvrirSocket(PORT_BANC + 8, JETON_BANC)
    brut.sock.send('ceci n’est pas du JSON')
    const finBrut = await brut.fermee()
    j.cas('un message qui n’est pas du JSON ferme en 4003 au lieu de faire jeter le serveur',
      'code 4003 · raison citant « JSON »',
      `code ${finBrut.code} · « ${finBrut.raison} »`,
      finBrut.code === PONT_FERMETURE.protocole && String(finBrut.raison).includes('JSON'))
    const vieux = await ouvrirSocket(PORT_BANC + 8, JETON_BANC)
    vieux.envoyer({ v: 99, type: 'onglet', version: '1', schemas: {} })
    const finVieux = await vieux.fermee()
    j.cas('une VERSION de protocole inconnue ferme en 4003 en nommant les deux numéros',
      'code 4003 · raison citant 99 et 1',
      `code ${finVieux.code} · « ${finVieux.raison} »`,
      finVieux.code === PONT_FERMETURE.protocole &&
        String(finVieux.raison).includes('99') && String(finVieux.raison).includes('1'))
    const bavarde = await ouvrirOnglet(PORT_BANC + 8)
    const appelUn = pontProto.appeler('api.version', {})
    const demandeUn = await bavarde.prochain()
    bavarde.envoyer({ v: 1, id: demandeUn.id, reponse: { ok: true, sortie: { tour: 1 } } })
    const repUn = await appelUn
    bavarde.envoyer({ v: 1, id: demandeUn.id, reponse: { ok: true, sortie: { tour: 'DOUBLON' } } })
    await new Promise((r) => setTimeout(r, 100))
    const appelDeux = pontProto.appeler('api.version', {})
    const demandeDeux = await bavarde.prochain()
    bavarde.envoyer({ v: 1, id: demandeDeux.id, reponse: { ok: true, sortie: { tour: 2 } } })
    const repDeux = await appelDeux
    j.cas('une réponse RÉPÉTÉE sur un id déjà servi est ignorée, et le pont sert encore l’appel suivant',
      'premier tour 1 · second tour 2 · aucune exception',
      `${JSON.stringify(repUn.sortie)} · ${JSON.stringify(repDeux.sortie)}`,
      repUn.ok === true && repUn.sortie.tour === 1 &&
        repDeux.ok === true && repDeux.sortie.tour === 2)
    await pontProto.fermer()

    /**
     * G5 (défaut n°4). **`appeler` REND UNE ENVELOPPE, IL NE REJETTE PLUS.**
     *     `JSON.stringify` jette sur une structure circulaire ou sur un
     *     `BigInt` ; l'exception traversait l'exécuteur de la `Promise` et en
     *     faisait un REJET, contre la promesse écrite dans sa propre doc. Et
     *     le minuteur était armé AVANT la sérialisation : une entrée fuyait
     *     dans `enVol` et un minuteur tournait soixante secondes pour un appel
     *     jamais parti.
     *
     * L'ORACLE DE « RIEN N'EST RESTÉ EN VOL » est l'`id` que l'onglet reçoit :
     * `prochainId` part à 1, donc si un refus avait consommé un identifiant, le
     * premier appel RÉUSSI arriverait avec l'id 3 et non 1. C'est une mesure
     * directe, pas un proxy — le banc joue l'onglet, il LIT l'id.
     */
    const pontSerie = demarrerPont({ port: PORT_BANC + 9, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    const serieOnglet = await ouvrirOnglet(PORT_BANC + 9)
    const circulaire = { nom: 'boucle' }
    circulaire.moi = circulaire
    let aRejete = false
    const refusCirc = await pontSerie.appeler('api.version', circulaire)
      .catch((e) => { aRejete = true; return { ok: false, erreur: { code: 'REJET', message: String(e) } } })
    j.cas('une entrée CIRCULAIRE est refusée par une enveloppe typée, jamais par un rejet de promesse',
      'aucun rejet · ok false · code "entree-invalide"',
      `rejet ${aRejete} · ok ${refusCirc.ok} · code ${refusCirc.erreur?.code}`,
      aRejete === false && refusCirc.ok === false && refusCirc.erreur?.code === 'entree-invalide')
    const refusBig = await pontSerie.appeler('api.version', { compte: 1n })
      .catch((e) => { aRejete = true; return { ok: false, erreur: { code: 'REJET', message: String(e) } } })
    j.cas('un BigInt, que JSON ne sait pas sérialiser, est refusé de la même façon',
      'aucun rejet · ok false · code "entree-invalide"',
      `rejet ${aRejete} · ok ${refusBig.ok} · code ${refusBig.erreur?.code}`,
      aRejete === false && refusBig.ok === false && refusBig.erreur?.code === 'entree-invalide')
    const appelSain = pontSerie.appeler('api.version', { vrai: true })
    const demandeSaine = await serieOnglet.prochain()
    serieOnglet.envoyer({ v: 1, id: demandeSaine.id, reponse: { ok: true, sortie: { ok: 1 } } })
    await appelSain
    j.cas('les deux refus n’ont RIEN laissé en vol : le premier appel réussi porte encore l’id 1',
      'id 1', `id ${demandeSaine?.id}`, demandeSaine?.id === 1)
    /**
     * SABOTAGE DE L'INSTRUMENT : l'oracle du cas ci-dessus est l'id lu sur le
     * message reçu par l'onglet. S'il rendait une constante — champ mal nommé
     * lu en `undefined`, valeur figée —, le cas serait vert par cécité. On lui
     * demande un id que le pont n'émet jamais au premier appel.
     */
    j.cas('contre-preuve · « le lecteur d’id rend toujours la même chose » doit TOMBER',
      'id 999 au premier appel', `id ${demandeSaine?.id}`,
      demandeSaine?.id === 999, { contrePreuve: true })
    await pontSerie.fermer()

    /**
     * G6. **LE BUDGET D'UN APPEL EST EXERÇABLE.** `PONT_DELAI_MS` valait 60 s
     *     en dur : le chemin d'expiration — celui qui retire l'entrée de
     *     `enVol` et refuse en `budget` — n'était donc atteignable par aucun
     *     banc. `demarrerPont` prend désormais un `delaiMs`, dont le DÉFAUT est
     *     inchangé : la prémisse ci-dessous le garde, sans quoi on pourrait
     *     baisser le budget de production sans que rien ne le dise.
     */
    j.cas('prémisse · le budget PAR DÉFAUT reste 60 s — l’injection sert au banc, pas à la production',
      '60000 ms', `${PONT_DELAI_MS} ms`, PONT_DELAI_MS === 60_000)
    const pontLent = demarrerPont({ port: PORT_BANC + 10, jeton: JETON_BANC, journal: () => {}, delaiMs: 150 })
    await new Promise((r) => setTimeout(r, 150))
    const lentOnglet = await ouvrirOnglet(PORT_BANC + 10)
    const avantBudget = Date.now()
    const expire = await pontLent.appeler('api.version', {})
    const msBudget = Date.now() - avantBudget
    j.cas('un onglet qui NE RÉPOND PAS voit son appel refusé en « budget », au bout du délai et pas avant',
      'ok false · code "budget" · entre 100 et 2000 ms',
      `ok ${expire.ok} · code ${expire.erreur?.code} · ${msBudget} ms · « ${expire.erreur?.message} »`,
      expire.ok === false && expire.erreur?.code === 'budget' && msBudget >= 100 && msBudget < 2000)
    // L'appel EST bien parti vers l'onglet : on le retire de sa file, puis on
    // y répond TROP TARD — le pont doit l'ignorer sans dommage ni exception.
    const demandeExpiree = await lentOnglet.prochain()
    lentOnglet.envoyer({ v: 1, id: demandeExpiree.id, reponse: { ok: true, sortie: { tardive: true } } })
    await new Promise((r) => setTimeout(r, 100))
    const apresExpiration = pontLent.appeler('api.version', {})
    const demandeApres = await lentOnglet.prochain()
    lentOnglet.envoyer({ v: 1, id: demandeApres.id, reponse: { ok: true, sortie: { encoreLa: true } } })
    const repApres = await apresExpiration
    j.cas('une réponse ARRIVÉE TROP TARD est ignorée sans dommage, et le pont sert l’appel suivant',
      'ok true · sortie.encoreLa true',
      JSON.stringify(repApres), repApres.ok === true && repApres.sortie?.encoreLa === true)
    await pontLent.fermer()

  } finally {
    // `fermer()` est appelable deux fois sans dommage : le pont principal a
    // déjà été arrêté par le cas 8, et les ponts jetables par leur propre cas.
    await pont.fermer()
  }
})
