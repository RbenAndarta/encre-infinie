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
 * ⚠️ Le serveur de pont du banc écoute sur des ports À LUI (7431-7444), jamais
 * le 7331 par défaut : un serveur MCP réel peut tourner pendant que le banc
 * joue.
 */
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import {
  chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { lancerClientMcp } from './client-mcp.mjs'
import { frame, geste, jouer, ouvrir, relacher, segment } from './harnais.mjs'
import { FICHIER_CACHE } from '../serveur/cache.js'
import { INVITE_LECTURE_DELAI_MS, planDInvite } from '../serveur/invites.js'
import { MENTION_DURABLE } from '../serveur/outils.js'
import {
  CODES_ERREUR,
  demarrerPont,
  jetonValide,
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
 * LE SERVEUR VITE DU BANC, SUR 5174 — **JAMAIS 5173**.
 *
 * Le 5173 est le canevas VIVANT de Reda : un banc qui s'y connecterait
 * prendrait la main sur son document (un onglet neuf prend le verrou
 * d'écriture). `--strictPort` fait ÉCHOUER le lancement si 5174 est pris,
 * plutôt que de glisser silencieusement sur 5175 — un banc qui mesure une
 * autre page qu'il ne croit est pire qu'un banc qui ne démarre pas.
 *
 * ⚠️ **UN VITE DÉJÀ LEVÉ SUR 5174 EST RÉUTILISÉ, ET SURTOUT PAS TUÉ.** Ce
 * dépôt en garde un en permanence pendant les campagnes : le tuer couperait le
 * travail d'à côté, et en lancer un second échouerait sur `--strictPort`. On
 * sonde donc d'abord, et `arreter` ne fait quelque chose que si c'est NOUS qui
 * l'avons lancé — un banc n'éteint pas un serveur qu'il n'a pas allumé.
 */
const lancerVite = async () => {
  try {
    const dejaLa = await fetch('http://localhost:5174/')
    if (dejaLa.ok) return { arreter: () => {}, reutilise: true }
  } catch { /* personne n'écoute sur 5174 : c'est à nous de le lever */ }
  const proc = spawn('npx', ['vite', '--port', '5174', '--strictPort'], {
    cwd: RACINE,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const t0 = Date.now()
  for (;;) {
    try {
      const r = await fetch('http://localhost:5174/')
      if (r.ok) break
    } catch { /* pas encore levé */ }
    if (Date.now() - t0 > 30000) {
      proc.kill('SIGKILL')
      throw new Error('Vite n\u2019a pas r\u00e9pondu sur 5174 en 30 s \u2014 le port est-il d\u00e9j\u00e0 pris ?')
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  return { arreter: () => proc.kill('SIGTERM'), reutilise: false }
}

/** Attend une condition, ou rend `false` — jamais d'attente sans fin. */
const attendre = async (predicat, msMax = 5000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < msMax) {
    if (predicat()) return true
    await new Promise((r) => setTimeout(r, 25))
  }
  return false
}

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
/**
 * LE CLIENT ET LE SERVEUR `ws` DU PAQUET `serveur/`, CHARGÉS EN UN SEUL ENDROIT.
 *
 * ⚠️ **`ws/index.js` EST DU CommonJS ET N'EXPOSE QUE `default`.** Mesuré :
 * `Object.keys(await import(…))` rend `['default']` — le lexer de Node ne
 * remonte aucun export nommé de ce fichier. Déstructurer `{ WebSocket }` rend
 * donc `undefined`, silencieusement, et la garde « le paquet manque-t-il ? »
 * écrite juste après ne se lève jamais : elle testait `=== null` sur une valeur
 * qui vaut `undefined`. Le bloc tournait alors avec un client de repli, sans que
 * personne le dise. Deux sites du fichier tombaient dans ce piège ; il n'y a plus
 * qu'un seul chargeur, et c'est ce qui empêche le troisième.
 *
 * Rend `null` si le paquet n'est pas installé — l'appelant DOIT alors déclarer
 * ses cas non joués, jamais se rabattre.
 *
 * @returns {{ Client: Function, Serveur: Function } | null}
 */
const chargerWs = async () => {
  try {
    const mod = await import(pathToFileURL(join(RACINE, 'serveur/node_modules/ws/index.js')).href)
    const Client = mod.WebSocket ?? mod.default?.WebSocket
    const Serveur = mod.WebSocketServer ?? mod.default?.WebSocketServer
    return typeof Client === 'function' && typeof Serveur === 'function' ? { Client, Serveur } : null
  } catch {
    return null // paquet non installé
  }
}

const ouvrirSocket = (port, jeton, o = {}) =>
  new Promise((resoudre, rejeter) => {
    const recus = []
    let attente = null
    /**
     * ⚠️ **UNE `Fabrique` DEMANDÉE MAIS ABSENTE EST UNE ERREUR, PAS UN DÉFAUT.**
     * `o.Fabrique ?? WebSocket` rabattait un `undefined` sur le client global
     * sans un mot : un appelant qui CROYAIT passer le client `ws` jouait son cas
     * avec un autre client, et le cas rendait un verdict sur autre chose que ce
     * qu'il annonçait. On distingue donc « rien n'a été demandé » (le défaut est
     * légitime) de « quelque chose a été demandé et n'est pas arrivé ».
     */
    if ('Fabrique' in o && typeof o.Fabrique !== 'function') {
      rejeter(new Error('ouvrirSocket : une Fabrique a été demandée mais elle n’est pas une fonction'))
      return
    }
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
 * UNE SOCKET BRUTE, qui parle le protocole à la main et écrit une trame
 * INVALIDE.
 *
 * ⚠️ Aucun client WebSocket ne sait faire ça — ni celui de Node, ni `ws` : les
 * deux refusent d'émettre une trame malformée, ce qui est précisément leur
 * travail. Pour éprouver ce que le pont fait d'une trame illégale, il faut donc
 * poser la poignée de main à la main sur une socket TCP, puis écrire les octets.
 *
 * La trame : `FIN | RSV1 | opcode texte`, masquée, sans charge utile. `RSV1`
 * levé sans extension négociée est illégal, et le receveur de `ws` répond par un
 * `RangeError` — émis sur la socket. Sans listener `'error'`, Node en fait un
 * `uncaughtException` et le processus meurt.
 *
 * @param {number} port
 * @param {string} jeton
 * @param {{ origine?: string, version?: number }} [o]
 * @returns {Promise<{ statut: number, fermee: boolean }>}
 */
const trameInvalide = (port, jeton, o = {}) =>
  new Promise((resoudre) => {
    const tcp = connect({ host: '127.0.0.1', port })
    let entete = ''
    let statut = 0
    let ecrit = false
    const fin = { fermee: false }
    const rendre = () => resoudre({ statut, fermee: fin.fermee })
    const garde = setTimeout(rendre, 3000)
    tcp.on('connect', () => {
      const cle = randomBytes(16).toString('base64')
      tcp.write(
        `GET /?jeton=${jeton} HTTP/1.1\r\n` +
        `Host: 127.0.0.1:${port}\r\n` +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        `Sec-WebSocket-Key: ${cle}\r\n` +
        `Sec-WebSocket-Version: ${o.version ?? 13}\r\n` +
        (o.origine === undefined ? '' : `Origin: ${o.origine}\r\n`) +
        '\r\n')
    })
    tcp.on('data', (bloc) => {
      if (statut === 0) {
        entete += bloc.toString('latin1')
        const coupe = entete.indexOf('\r\n\r\n')
        if (coupe < 0) return
        statut = Number(entete.slice(9, 12))
        // La poignée acceptée, on écrit LA trame illégale — tout de suite : le
        // pont a déjà posé sa fermeture, mais son receveur lit encore.
        if (statut === 101 && !ecrit) {
          ecrit = true
          tcp.write(Buffer.from([0xc1, 0x80, 0x00, 0x00, 0x00, 0x00]))
        }
      }
    })
    tcp.on('close', () => { fin.fermee = true; clearTimeout(garde); rendre() })
    tcp.on('error', () => { fin.fermee = true; clearTimeout(garde); rendre() })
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
     * ⚠️ IL EXIGE UN CLIENT QUI SACHE POSER UN EN-TÊTE, et on ne se rabat sur
     * AUCUN autre : le cas se déclare non joué si le client `ws` du paquet
     * `serveur/` manque. La version précédente déstructurait `{ WebSocket }` d'un
     * module CommonJS qui n'expose que `default`, obtenait `undefined`, et sa
     * garde `=== null` ne se levait pas — le bloc jouait donc avec le client de
     * repli sans que personne le sache.
     *
     * ⚠️ **ET LE COMMENTAIRE QUI JUSTIFIAIT CE BLOC ÉTAIT FAUX.** Il affirmait
     * que « le `WebSocket` global de Node n'envoie même PAS d'`Origin` ». Mesuré
     * sur ce dépôt, Node 22 : `new WebSocket(url, { headers: { Origin } })` pose
     * bel et bien l'en-tête, et le serveur journalise
     * `refus : origine non locale (https://exemple.invalide)`. Le cas testait
     * donc bien son titre, par chance et non par construction. Ce qu'il ne
     * faisait pas, c'est le PROUVER : d'où l'oracle ci-dessous, qui lit le
     * journal du serveur au lieu de se contenter d'un code de fermeture — un
     * code 4003 s'obtient aussi pour « message illisible », donc il ne dit pas à
     * lui seul que l'en-tête a voyagé.
     */
    const ws = await chargerWs()
    if (ws === null) {
      j.nonJoue('une Origin NON LOCALE est refusée même avec le bon jeton',
        'le client `ws` n’est pas installé — lance `npm --prefix serveur install`')
      j.nonJoue('la MÊME socket avec une origine LOCALE est acceptée',
        'le client `ws` n’est pas installé — lance `npm --prefix serveur install`')
    } else {
      /** Le journal du serveur : l'oracle de ce bloc, et non le code de fermeture seul. */
      const dits = []
      const pontOrigine = demarrerPont({
        port: PORT_BANC + 3, jeton: JETON_BANC, journal: (m) => dits.push(m),
      })
      await new Promise((r) => setTimeout(r, 150))
      j.cas('prémisse · le pont du bloc « origine » écoute vraiment sur son port',
        `enPanne() null sur le port ${PORT_BANC + 3}`, String(pontOrigine.enPanne()),
        pontOrigine.enPanne() === null)
      j.cas('prémisse · c’est bien le client `ws` du paquet serveur/ qui joue ce bloc',
        'une fonction, et PAS le WebSocket global',
        `${typeof ws.Client} · global ${ws.Client === globalThis.WebSocket}`,
        typeof ws.Client === 'function' && ws.Client !== globalThis.WebSocket)
      const etranger = await ouvrirSocket(PORT_BANC + 3, JETON_BANC,
        { Fabrique: ws.Client, origine: 'https://exemple.invalide' })
      const finEtranger = await etranger.fermee()
      const vuEtranger = dits.some((m) => m.includes('origine non locale') && m.includes('exemple.invalide'))
      j.cas('une Origin NON LOCALE est refusée même avec le bon jeton — et le serveur L’A LUE',
        'code 4003 · journal nommant « origine non locale (https://exemple.invalide) »',
        `code ${finEtranger.code} · « ${finEtranger.raison} » · journal ${JSON.stringify(dits)}`,
        finEtranger.code === 4003 && vuEtranger)
      const local = await ouvrirSocket(PORT_BANC + 3, JETON_BANC,
        { Fabrique: ws.Client, origine: 'http://localhost:5174' })
      local.envoyer({ v: 1, type: 'onglet', version: '1', schemas: {} })
      const accueilLocal = await local.prochain()
      j.cas('la MÊME socket avec une origine LOCALE est acceptée',
        'type "accepte"', JSON.stringify(accueilLocal), accueilLocal?.type === 'accepte')
      /**
       * SABOTAGE DE L'INSTRUMENT (leçon n°104), et il vaut pour les deux cas
       * ci-dessus. Un contrôle qui refuserait TOUTE origine — ou un banc dont la
       * socket ne s'ouvre jamais, quelle que soit l'origine — rendrait le cas de
       * l'origine étrangère vert par cécité. On demande donc à l'instrument de
       * DISTINGUER : la même socket, le même jeton, la même fabrique, une origine
       * locale, doit passer.
       */
      j.cas('contre-preuve · « toute origine est refusée, même locale » doit TOMBER',
        'la socket d’origine locale n’est pas accueillie',
        JSON.stringify(accueilLocal), accueilLocal?.type !== 'accepte', { contrePreuve: true })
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
    const apresArret = await pontNu.appeler('api.version', {})
    /**
     * « TOUT DE SUITE » EST UNE GRANDEUR, PAS UNE FIGURE DE STYLE : sans
     * mesure, un refus rendu au bout du budget de 60 s passerait pour un refus
     * immédiat. Le cas mesure donc le délai en plus du contenu.
     */
    /**
     * ⚠️ **L'ORACLE NE CHERCHE PLUS UNE URL, ET C'EST LE CORRECTIF QUI L'EXIGE.**
     * Ce message portait `http://localhost:5173/?pont=1&jeton=…` EN DUR, alors
     * que `ENCRE_PORT_APP` existe pour que le lien pointe ailleurs : c'était le
     * seul endroit du sous-projet où un port d'application était écrit à la
     * main. Le pont ne connaît pas ce port, et lui faire descendre une option
     * pour une phrase serait payer cher un couplage — il renvoie donc au SEUL
     * endroit qui sait. Le geste reste nommé, ce qui est tout ce que le cas
     * mesurait vraiment ; ce qui disparaît est un chiffre qui pouvait mentir.
     */
    j.cas('sans onglet, un appel est refusé TOUT DE SUITE, avec le geste à faire',
      'ok false · < 100 ms · message nommant l’outil encre_pont_lien, sans port en dur',
      `ok ${sansOnglet.ok} · ${msRefus} ms · « ${sansOnglet.erreur?.message} »`,
      sansOnglet.ok === false && msRefus < 100 &&
        String(sansOnglet.erreur?.message).includes('encre_pont_lien') &&
        !String(sansOnglet.erreur?.message).includes('5173'))
    /**
     * APRÈS L'ARRÊT, LE DIAGNOSTIC CHANGE (Minor n°7). Le pont ne lisait que
     * « aucun onglet » et conseillait d'ouvrir le lien d'appairage — un geste
     * qui ne peut rien donner puisque le serveur n'écoute plus. Un conseil
     * inapplicable coûte plus cher qu'un constat sec.
     */
    j.cas('un appel fait APRÈS l’arrêt dit que le pont est arrêté, et ne conseille plus l’appairage',
      'ok false · message citant « arrêté » · sans « ?pont=1 »',
      `ok ${apresArret.ok} · « ${apresArret.erreur?.message} »`,
      apresArret.ok === false && String(apresArret.erreur?.message).includes('arrêté') &&
        !String(apresArret.erreur?.message).includes('?pont=1'))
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

    /**
     * 11bis (Minor n°5). **LE VOCABULAIRE DES CODES EST UNE TROISIÈME COPIE**,
     *     à travers la MÊME frontière de paquet que les nombres du protocole :
     *     `serveur/pont.js` réénumère `CODES_ERREUR` de `src/api/schema.ts`
     *     parce qu'il ne peut pas l'importer. Les nombres étaient gardés par un
     *     cas, les codes par rien. Le même comparateur textuel les couvre.
     */
    const texteSchema = readFileSync(join(RACINE, 'src/api/schema.ts'), 'utf8')
    const corpsCodes = texteSchema.match(/export const CODES_ERREUR = \[([\s\S]*?)\n\] as const/)
    const codesDuTs = corpsCodes === null
      ? []
      : [...corpsCodes[1].matchAll(/^ {2}'([a-z-]+)',$/gm)].map((m) => m[1])
    j.cas('prémisse · l’instrument a VRAIMENT extrait les codes du `.ts` (sinon deux listes vides s’accordent)',
      'au moins 5 codes', `${codesDuTs.length} code(s) : [${codesDuTs.join(', ')}]`,
      codesDuTs.length >= 5)
    const codesEnTrop = CODES_ERREUR.filter((c) => !codesDuTs.includes(c))
    const codesManquants = codesDuTs.filter((c) => !CODES_ERREUR.includes(c))
    j.cas('`serveur/pont.js` et `src/api/schema.ts` portent EXACTEMENT le même vocabulaire de codes',
      'aucun code en trop, aucun manquant',
      `trop [${codesEnTrop.join(', ')}] · manquants [${codesManquants.join(', ')}]`,
      codesEnTrop.length === 0 && codesManquants.length === 0)
    const codesAmputes = codesDuTs.filter((c) => c !== 'budget')
    j.cas('contre-preuve · « le comparateur des vocabulaires est aveugle » doit TOMBER',
      'aucun écart avec une liste AMPUTÉE de « budget »',
      `manquants [${CODES_ERREUR.filter((c) => !codesAmputes.includes(c)).join(', ')}]`,
      CODES_ERREUR.filter((c) => !codesAmputes.includes(c)).length === 0, { contrePreuve: true })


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

      /**
       * **ET LE JETON EST BORNÉ PAR LE HAUT AUSSI.** C'était la seule valeur du
       * sous-projet qui ne l'était pas — version 64 caractères, journal 80,
       * raison 123 octets, message 16 Mio, et un jeton d'un million de
       * caractères passait. Le coût côté masque est nul ; ce qui restait, c'est
       * un `encre_pont_lien` capable de rendre un mégaoctet sur `stdout`.
       */
      j.cas('un jeton de 200 caractères hexadécimaux est REFUSÉ (borne haute 128)',
        'jetonValide false', String(jetonValide('a'.repeat(200))),
        jetonValide('a'.repeat(200)) === false)
      /**
       * SABOTAGE DE L'INSTRUMENT : une borne posée trop bas — ou un test
       * inversé — rendrait le cas ci-dessus vert en refusant des jetons
       * légitimes. Les deux extrémités du domaine DOIVENT passer : 32, ce que
       * le serveur fabrique, et 128, la borne elle-même.
       */
      const extremites = [32, 128].map((n) => `${n} → ${jetonValide('a'.repeat(n)) ? 'accepté' : 'REFUSÉ'}`)
      j.cas('contre-preuve · « la borne haute refuse aussi les jetons légitimes » doit TOMBER',
        '32 ou 128 caractères hexadécimaux refusés', extremites.join(' · '),
        extremites.some((t) => t.includes('REFUSÉ')), { contrePreuve: true })

      /**
       * **UN PORT ABÎMÉ DANS LE FICHIER EST RÉPARÉ, PAS SUBI.**
       *
       * ⚠️ `Number(brut.port) || PONT_PORT_DEFAUT` acceptait `99999`, `1.5` et
       * `-7` : `demarrerPont` jetait alors un `RangeError` SYNCHRONE au sommet
       * de `serveur/mcp.js`, hors de tout `try` — une pile Node sans phrase,
       * exactement ce que le round précédent venait de supprimer pour les
       * variables d'environnement. La politique est celle du fichier : on
       * répare et on RÉÉCRIT, comme pour un jeton mal formé ou des droits trop
       * larges. L'oracle est donc double — la valeur rendue ET le fichier
       * relu : réparer en mémoire seulement laisserait la panne revenir au
       * prochain démarrage.
       *
       * ⚠️ TOUT SE PASSE DANS `bac`, un répertoire TEMPORAIRE. Jamais un
       * `.encre-mcp.json` écrit dans le dépôt : ce fichier est le secret de la
       * machine de Reda, et un banc n'y touche pas.
       */
      for (const abime of [99999, 1.5, -7, 0, 80, 'sept', null]) {
        const jetonSain = 'a'.repeat(32)
        writeFileSync(join(bac, FICHIER_JETON),
          `${JSON.stringify({ jeton: jetonSain, port: abime }, null, 2)}\n`, { mode: 0o600 })
        const ditsPort = []
        const lu = lireOuCreerJeton(bac, (m) => ditsPort.push(m))
        const surDisque = JSON.parse(readFileSync(join(bac, FICHIER_JETON), 'utf8'))
        j.cas(`un port ${JSON.stringify(abime)} dans le fichier est remis au défaut, réécrit, et le journal le dit`,
          `port ${PONT_PORT_DEFAUT} rendu ET sur le disque · jeton conservé · une ligne de journal`,
          `rendu ${lu.port} · disque ${surDisque.port} · jeton ${lu.jeton === jetonSain ? 'conservé' : 'PERDU'} · « ${(ditsPort.find((m) => m.includes('port')) ?? '').slice(0, 70)} »`,
          lu.port === PONT_PORT_DEFAUT && surDisque.port === PONT_PORT_DEFAUT &&
            lu.jeton === jetonSain && lu.neuf === false &&
            ditsPort.some((m) => m.includes('port illisible')))
      }
      /**
       * SABOTAGE DE L'INSTRUMENT : un lecteur qui rabattrait TOUT port sur le
       * défaut rendrait les sept cas ci-dessus verts par cécité — et le
       * `pontPort` d'un second serveur ne servirait plus à rien. On lui donne
       * un port parfaitement légitime qui n'est PAS le défaut : il doit le
       * garder.
       */
      writeFileSync(join(bac, FICHIER_JETON),
        `${JSON.stringify({ jeton: 'b'.repeat(32), port: 7500 }, null, 2)}\n`, { mode: 0o600 })
      const portGarde = lireOuCreerJeton(bac)
      j.cas('contre-preuve · « tout port est rabattu sur le défaut » doit TOMBER',
        `port ${PONT_PORT_DEFAUT} rendu pour un fichier qui portait pourtant 7500`,
        `port rendu ${portGarde.port}`,
        portGarde.port === PONT_PORT_DEFAUT, { contrePreuve: true })

      /**
       * ET LA DÉFENSE EN PROFONDEUR : `demarrerPont` lui-même ne JETTE PLUS sur
       * un port hors bornes. C'est ce constructeur, synchrone et appelé hors de
       * tout `try`, qui produisait la pile Node ; les deux appelants bornent
       * désormais en amont, mais la barrière tient même si un appelant futur
       * oubliait la sienne.
       */
      let jetee = null
      let pontHorsBornes = null
      try { pontHorsBornes = demarrerPont({ port: 99999, jeton: JETON_BANC, journal: () => {} }) } catch (e) { jetee = e }
      j.cas('demarrerPont sur un port hors bornes ne JETTE pas — il rend un pont en panne qui le dit',
        'aucune exception · enPanne() nommant le port',
        `jetée ${String(jetee)} · « ${String(pontHorsBornes?.enPanne()).slice(0, 80)} »`,
        jetee === null && pontHorsBornes !== null && String(pontHorsBornes.enPanne()).includes('99999'))
      if (pontHorsBornes !== null) await pontHorsBornes.fermer()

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
    /**
     * SABOTAGE DE L'INSTRUMENT, propre à CE bloc (Minor n°8) : l'oracle est un
     * tableau où un abonné dépose `true` ou `false`. S'il y déposait toujours
     * `true` — drapeau figé, mauvais argument —, les trois cas ci-dessus
     * seraient verts sur leurs `true` et faux sur leur `false` sans qu'on le
     * voie. Le tableau doit donc contenir au moins un `false`.
     */
    j.cas('contre-preuve · « l’abonné dépose toujours “présent” » doit TOMBER',
      `[${evts.join(', ')}] ne contient que des true`,
      `[${evts.join(', ')}]`,
      evts.every((v) => v === true), { contrePreuve: true })
    await pontTrans.fermer()

    /**
     * G4. **LE PROTOCOLE REFUSE EN LE DISANT, ET UNE RÉPONSE EN DOUBLE NE
     *     CASSE RIEN.** Trois entrées mal formées et un `id` répété : aucune ne
     *     doit produire d'exception, toutes doivent produire un DIAGNOSTIC.
     *     Elles étaient bonnes par lecture, gardées par rien.
     */
    const pontProto = demarrerPont({ port: PORT_BANC + 8, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    /**
     * ⚠️ **UNE SOCKET REFUSÉE TUAIT LE PROCESSUS** (garde du fix 1, § b).
     *     `sock.on('error')` n'était posé qu'APRÈS les deux `return` du refus :
     *     une socket écartée pour origine ou pour jeton était donc un
     *     `EventEmitter` sans listener `'error'`, et `ws` émet l'événement sans
     *     garde. Node relève un `'error'` non écouté en `uncaughtException`.
     *
     * C'est la même panne muette que la raison de fermeture non bornée, mais
     * celle-ci **ne demande aucun secret** : elle se déclenche sur le chemin du
     * REFUS. Un contrôle d'accès qui tue le serveur qu'il protège est pire que
     * pas de contrôle du tout.
     *
     * LA PRÉMISSE EST INDISPENSABLE : si la poignée de main n'aboutissait pas,
     * la trame ne serait jamais écrite, l'attaque n'atteindrait rien, et le cas
     * serait vert sans avoir rien traversé (leçon n°102).
     */
    const attaqueJeton = await trameInvalide(PORT_BANC + 8, 'b'.repeat(32))
    j.cas('prémisse · l’attaque au MAUVAIS jeton a bien franchi la poignée de main (101) avant d’écrire sa trame',
      'statut 101', `statut ${attaqueJeton.statut}`, attaqueJeton.statut === 101)
    j.cas('une socket refusée pour son JETON qui écrit une trame illégale ne tue plus le processus',
      'socket fermée · le banc est encore vivant',
      `fermée ${attaqueJeton.fermee} · vivant`, attaqueJeton.fermee === true)
    const attaqueOrigine = await trameInvalide(PORT_BANC + 8, JETON_BANC, { origine: 'https://exemple.invalide' })
    j.cas('prémisse · l’attaque à la MAUVAISE origine a elle aussi franchi la poignée de main',
      'statut 101', `statut ${attaqueOrigine.statut}`, attaqueOrigine.statut === 101)
    j.cas('une socket refusée pour son ORIGINE qui écrit une trame illégale ne tue plus le processus',
      'socket fermée · le banc est encore vivant',
      `fermée ${attaqueOrigine.fermee} · vivant`, attaqueOrigine.fermee === true)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : les deux prémisses ci-dessus
     * reposent sur un lecteur de statut HTTP. S'il rendait 101 quoi qu'il
     * arrive, elles seraient vertes sur une poignée de main JAMAIS aboutie, et
     * les deux cas seraient verts sans que la trame ait été écrite. On lui
     * soumet une poignée que le serveur REFUSE — version de protocole 7, que
     * `ws` rejette en 400 — et il doit rendre autre chose que 101.
     */
    const poigneeRefusee = await trameInvalide(PORT_BANC + 8, JETON_BANC, { version: 7 })
    j.cas('contre-preuve · « le lecteur de statut rend 101 quoi qu’il arrive » doit TOMBER',
      'statut 101 sur une poignée que le serveur a refusée',
      `statut ${poigneeRefusee.statut}`, poigneeRefusee.statut === 101, { contrePreuve: true })

    /** Tout ce qui suit dans ce bloc est la preuve que le pont a SURVÉCU. */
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
    /**
     * ⚠️ **LE CAS QUI TUAIT LE PROCESSUS** (Critical n°1 de la revue).
     * `m.v` vient du fil et n'était borné par rien : la raison composée
     * dépassait 123 octets, `Sender#close` de `ws` jetait SYNCHRONEMENT depuis
     * un listener `message` que `Receiver` n'entoure d'aucun `try/catch`, et
     * l'exception remontait en `uncaughtException`. Le cas « version inconnue »
     * juste au-dessus ne l'attrapait pas : `v: 99` fait trois octets. Ici,
     * 300 — et que le banc ATTEIGNE la ligne suivante fait partie de la preuve.
     */
    const enorme = await ouvrirSocket(PORT_BANC + 8, JETON_BANC)
    enorme.envoyer({ v: 'X'.repeat(300), type: 'onglet', version: '1', schemas: {} })
    const finEnorme = await enorme.fermee()
    const octetsRaison = Buffer.byteLength(String(finEnorme.raison))
    j.cas('une VERSION de 300 octets ne tue plus le processus : fermeture 4003, raison bornée',
      `code 4003 · raison entre 1 et ${RAISON_MAX_OCTETS} octets · le banc est vivant`,
      `code ${finEnorme.code} · ${octetsRaison} octets · vivant`,
      finEnorme.code === PONT_FERMETURE.protocole &&
        octetsRaison > 0 && octetsRaison <= RAISON_MAX_OCTETS)
    /**
     * SABOTAGE DE L'INSTRUMENT, propre à CE bloc (Minor n°8) : ses quatre cas
     * concluent sur un code de fermeture. On en ferme une à la main avec 4998,
     * que le pont n'émet jamais, et le lecteur doit le voir — sinon les quatre
     * seraient verts par cécité et non par justesse.
     */
    const cobayeProto = await ouvrirSocket(PORT_BANC + 8, JETON_BANC)
    cobayeProto.sock.close(4998, 'sabotage du bloc protocole')
    const finCobayeProto = await cobayeProto.fermee()
    j.cas('contre-preuve · « le lecteur de codes de ce bloc est figé sur 4003 » doit TOMBER',
      'code 4003 sur une socket fermée à la main en 4998',
      `code ${finCobayeProto.code}`,
      finCobayeProto.code === PONT_FERMETURE.protocole, { contrePreuve: true })

    /** Le pont a SURVÉCU à l'attaque : il accrédite encore un onglet. */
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
    /**
     * SABOTAGE DE L'INSTRUMENT, propre à CE bloc (Minor n°8) : l'oracle est le
     * chronomètre qui vient de conclure « au bout du délai et pas avant ». S'il
     * rendait toujours zéro, un refus immédiat — donc un budget non respecté —
     * passerait pour un refus à l'heure.
     */
    j.cas('contre-preuve · « le chronomètre du budget rend toujours zéro » doit TOMBER',
      `< 10 ms pour un budget de 150 ms`, `${msBudget} ms`,
      msBudget < 10, { contrePreuve: true })
    await pontLent.fermer()

    /* ═══════ T1 (revue 1) — LES TROIS GARANTIES QUI NE TENAIENT PAS ═══════ */

    /**
     * R2 (Important n°2). **LE PLAFOND DE SORTIE COMPTE DES OCTETS.**
     *     `message.length` comptait des unités UTF-16 : l'entrée était mesurée
     *     en octets sur un `Buffer` et la sortie en caractères, alors que
     *     `protocole.ts` promet « dans les DEUX sens » et que le message
     *     d'erreur affichait « octets » en montrant autre chose. Le cas 6 ne
     *     l'attrapait pas parce qu'il bourre en « x » ASCII, où les deux
     *     grandeurs coïncident.
     *
     * LA PRÉMISSE EST TOUT LE CAS : la charge doit franchir le plafond en
     * octets SANS le franchir en unités UTF-16 — sinon l'ancien code la
     * refusait aussi et le cas serait vert sans rien prouver (leçon n°102).
     */
    const pontOctets = demarrerPont({ port: PORT_BANC + 11, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « octets » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 11}`, String(pontOctets.enPanne()),
      pontOctets.enPanne() === null)
    const octetsOnglet = await ouvrirOnglet(PORT_BANC + 11)
    // Un « é » pèse UNE unité UTF-16 et DEUX octets : c'est le seul écart qui
    // sépare les deux mesures, et neuf millions le rendent visible.
    const charge = 'é'.repeat(9_000_000)
    const enveloppe = JSON.stringify({ v: 1, type: 'appel', id: 1, commande: 'api.version', entree: { texte: charge } })
    j.cas('prémisse · la charge franchit le plafond en OCTETS sans le franchir en unités UTF-16',
      `length ≤ ${PONT_MESSAGE_MAX} · byteLength > ${PONT_MESSAGE_MAX}`,
      `${enveloppe.length} unités · ${Buffer.byteLength(enveloppe)} octets`,
      enveloppe.length <= PONT_MESSAGE_MAX && Buffer.byteLength(enveloppe) > PONT_MESSAGE_MAX)
    const refusOctets = await pontOctets.appeler('api.version', { texte: charge })
    j.cas('une entrée ACCENTUÉE au-dessus du plafond en octets est refusée, et le message compte des OCTETS',
      'ok false · code "entree-invalide" · nombre annoncé > 16777216',
      `ok ${refusOctets.ok} · code ${refusOctets.erreur?.code} · « ${String(refusOctets.erreur?.message).slice(0, 70)} »`,
      refusOctets.ok === false && refusOctets.erreur?.code === 'entree-invalide' &&
        Number(String(refusOctets.erreur?.message).match(/\((\d+) octets/)?.[1]) > PONT_MESSAGE_MAX)
    const rienSurLeFil = await octetsOnglet.prochain(500)
    j.cas('et RIEN n’est parti sur le fil : l’onglet n’a reçu aucun appel',
      'aucun message', String(rienSurLeFil), rienSurLeFil === null)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : l'oracle de ce bloc est un
     * compteur d'octets qui doit se DISTINGUER d'un compteur de caractères. On
     * lui demande de les confondre sur la charge même du cas.
     */
    j.cas('contre-preuve · « octets et unités UTF-16, c’est pareil » doit TOMBER',
      `byteLength === length sur ${charge.length} « é »`,
      `${Buffer.byteLength(charge)} octets vs ${charge.length} unités`,
      Buffer.byteLength(charge) === charge.length, { contrePreuve: true })
    await pontOctets.fermer()

    /**
     * R3 (Important n°3). **UNE RÉPONSE D'ONGLET EST UNE ENTRÉE, PAS UNE
     *     DONNÉE DE CONFIANCE.** `e.resoudre(m.reponse)` rendait la valeur du
     *     fil telle quelle : un message sans champ `reponse` résolvait la
     *     promesse à `undefined`, et le `if (r.ok)` que T2 et T3 écriront
     *     jetait un `TypeError` loin de sa cause.
     */
    const pontForme = demarrerPont({ port: PORT_BANC + 12, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « forme de la réponse » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 12}`, String(pontForme.enPanne()),
      pontForme.enPanne() === null)
    const formeOnglet = await ouvrirOnglet(PORT_BANC + 12)

    const sansChamp = pontForme.appeler('api.version', {})
    const dSans = await formeOnglet.prochain()
    formeOnglet.envoyer({ v: 1, id: dSans.id })
    const rSans = await sansChamp
    j.cas('une réponse SANS champ « reponse » rend une enveloppe d’échec, jamais `undefined`',
      'objet · ok false · code "interne"',
      `${typeof rSans} · ok ${rSans?.ok} · code ${rSans?.erreur?.code}`,
      typeof rSans === 'object' && rSans !== null && rSans.ok === false &&
        rSans.erreur?.code === 'interne')

    const sansOk = pontForme.appeler('api.version', {})
    const dOk = await formeOnglet.prochain()
    formeOnglet.envoyer({ v: 1, id: dOk.id, reponse: { sortie: { pas: 'de ok' } } })
    const rOk = await sansOk
    j.cas('une réponse sans « ok » BOOLÉEN est refusée de la même façon',
      'ok false · code "interne"', `ok ${rOk?.ok} · code ${rOk?.erreur?.code}`,
      rOk?.ok === false && rOk.erreur?.code === 'interne')

    const codeInvente = pontForme.appeler('api.version', {})
    const dInv = await formeOnglet.prochain()
    formeOnglet.envoyer({ v: 1, id: dInv.id, reponse: { ok: false, erreur: { code: 'kaboum', message: 'le message utile' } } })
    const rInv = await codeInvente
    j.cas('un code d’erreur INVENTÉ est rabattu sur « interne », et le message utile est conservé',
      'code "interne" · message « le message utile »',
      `code ${rInv?.erreur?.code} · « ${rInv?.erreur?.message} »`,
      rInv?.ok === false && rInv.erreur?.code === 'interne' && rInv.erreur?.message === 'le message utile')

    /**
     * L'`id` EN CHAÎNE. Une `Map` à clés numériques ne le trouvait pas :
     * la réponse était ignorée en silence et l'appel attendait les soixante
     * secondes du budget sans diagnostic. Le délai mesuré est l'oracle — un
     * appariement raté se lirait comme une attente, pas comme une erreur.
     */
    const idTexte = pontForme.appeler('api.version', {})
    const dTexte = await formeOnglet.prochain()
    const avantAppariement = Date.now()
    formeOnglet.envoyer({ v: 1, id: String(dTexte.id), reponse: { ok: true, sortie: { apparie: true } } })
    const rTexte = await idTexte
    const msAppariement = Date.now() - avantAppariement
    j.cas('un « id » envoyé en CHAÎNE est quand même apparié — et tout de suite, pas au bout du budget',
      'ok true · sortie.apparie true · < 1000 ms',
      `ok ${rTexte?.ok} · ${JSON.stringify(rTexte?.sortie)} · ${msAppariement} ms`,
      rTexte?.ok === true && rTexte.sortie?.apparie === true && msAppariement < 1000)
    /**
     * SABOTAGE DE L'INSTRUMENT : un validateur qui refuserait TOUT rendrait les
     * quatre cas ci-dessus verts par cécité. On lui soumet une réponse
     * parfaitement conforme : elle doit PASSER.
     */
    const conforme = pontForme.appeler('api.version', {})
    const dConf = await formeOnglet.prochain()
    formeOnglet.envoyer({ v: 1, id: dConf.id, reponse: { ok: true, sortie: { impeccable: true } } })
    const rConf = await conforme
    j.cas('contre-preuve · « le contrôle de forme refuse TOUTE réponse, même conforme » doit TOMBER',
      'ok false sur une réponse pourtant impeccable',
      `ok ${rConf?.ok} · ${JSON.stringify(rConf?.sortie)}`,
      rConf?.ok === false, { contrePreuve: true })
    await pontForme.fermer()

    /**
     * **L'IDENTIFIANT D'UNE RÉPONSE EST UN ENTIER, PAS CE QUE `Number` SAIT
     * TORDRE EN UN.** `Number(true)` vaut 1 et `Number([1])` vaut 1 : sur une
     * socket accréditée, une réponse portant `id: true` s'appariait à l'appel
     * n°1 — répondre à la place de celui qui attendait, sans que le chiffre
     * soit dans le message. L'ORACLE EST LA SORTIE REÇUE, pas un compteur : un
     * appel usurpé rend la charge de l'usurpateur, un appel intact rend son
     * refus de budget. Budget court exprès (300 ms), sinon le cas durerait une
     * minute.
     */
    const pontId = demarrerPont({ port: PORT_BANC + 14, jeton: JETON_BANC, journal: () => {}, delaiMs: 300 })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « identifiant de réponse » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 14}`, String(pontId.enPanne()),
      pontId.enPanne() === null)
    const idOnglet = await ouvrirOnglet(PORT_BANC + 14)

    const vise1 = pontId.appeler('api.version', {})
    const dUsurpe1 = await idOnglet.prochain()
    j.cas('prémisse · le premier appel de ce pont porte bien l’id 1 (celui que `Number(true)` viserait)',
      'id 1', `id ${dUsurpe1.id}`, dUsurpe1.id === 1)
    idOnglet.envoyer({ v: 1, id: true, reponse: { ok: true, sortie: { usurpe: true } } })
    const rUsurpe1 = await vise1
    j.cas('une réponse portant `id: true` n’apparie RIEN — l’appel n°1 va au bout de son budget',
      'ok false · code "budget" · aucune sortie « usurpe »',
      `ok ${rUsurpe1?.ok} · code ${rUsurpe1?.erreur?.code} · sortie ${JSON.stringify(rUsurpe1?.sortie)}`,
      rUsurpe1?.ok === false && rUsurpe1.erreur?.code === 'budget' && rUsurpe1.sortie === undefined)

    const vise2 = pontId.appeler('api.version', {})
    const dUsurpe2 = await idOnglet.prochain()
    // `[2]` et non `[1]` : `Number` rend le seul élément du tableau, donc c'est
    // bien l'id EN VOL que l'ancien code aurait apparié.
    idOnglet.envoyer({ v: 1, id: [dUsurpe2.id], reponse: { ok: true, sortie: { usurpe: true } } })
    const rUsurpe2 = await vise2
    j.cas('… et un `id` en TABLEAU non plus, même quand il porte l’identifiant en vol',
      'ok false · code "budget" · aucune sortie « usurpe »',
      `id envoyé [${dUsurpe2.id}] · ok ${rUsurpe2?.ok} · code ${rUsurpe2?.erreur?.code} · sortie ${JSON.stringify(rUsurpe2?.sortie)}`,
      rUsurpe2?.ok === false && rUsurpe2.erreur?.code === 'budget' && rUsurpe2.sortie === undefined)
    /**
     * SABOTAGE DE L'INSTRUMENT : un appariement qui refuserait TOUT rendrait
     * les deux cas ci-dessus verts par cécité, et le pont ne servirait plus
     * rien. On lui donne l'identifiant exact, en nombre : il DOIT apparier.
     */
    const vise3 = pontId.appeler('api.version', {})
    const dUsurpe3 = await idOnglet.prochain()
    idOnglet.envoyer({ v: 1, id: dUsurpe3.id, reponse: { ok: true, sortie: { apparie: true } } })
    const rUsurpe3 = await vise3
    j.cas('contre-preuve · « l’appariement strict refuse TOUT identifiant » doit TOMBER',
      'ok false sur un id pourtant donné en entier',
      `ok ${rUsurpe3?.ok} · ${JSON.stringify(rUsurpe3?.sortie)}`,
      rUsurpe3?.ok === false, { contrePreuve: true })
    await pontId.fermer()

    /**
     * **UN REFUS NE DOIT PAS COÛTER PLUS CHER QUE CE QU'IL REFUSE.** Le refus
     * d'identifiant écrit une ligne de journal, et cette ligne recopiait la
     * valeur du fil TELLE QUELLE : un identifiant de deux millions de chiffres
     * — il passe `^[0-9]+$` et n'échoue qu'au test d'entier sûr, donc il atteint
     * bien cette ligne — écrivait deux mégaoctets sur `stderr` PAR MESSAGE. Or
     * `stderr` est le fichier de journal que Claude Code conserve, que personne
     * ne surveille et que rien ne fait tourner.
     */
    const ditsJournal = []
    const pontJournal = demarrerPont({
      port: PORT_BANC + 15, jeton: JETON_BANC, journal: (m) => ditsJournal.push(m), delaiMs: 300,
    })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « journal borné » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 15}`, String(pontJournal.enPanne()),
      pontJournal.enPanne() === null)
    const journalOnglet = await ouvrirOnglet(PORT_BANC + 15)

    const idEnorme = '9'.repeat(2_000_000)
    const viseJournal = pontJournal.appeler('api.version', {})
    await journalOnglet.prochain()
    journalOnglet.envoyer({ v: 1, id: idEnorme, reponse: { ok: true, sortie: { usurpe: true } } })
    await viseJournal
    const ligneEnorme = ditsJournal.find((m) => m.includes('identifiant non conforme'))
    j.cas('un identifiant de 2 Mo est refusé — et la ligne de journal reste COURTE',
      'ligne présente · au plus 200 octets pour un id de 2 000 000 caractères',
      `${Buffer.byteLength(String(ligneEnorme))} octets · « ${String(ligneEnorme).slice(0, 110)} »`,
      ligneEnorme !== undefined && Buffer.byteLength(String(ligneEnorme)) <= 200)
    j.cas('… et elle ANNONCE la vraie taille, sinon le lecteur croirait à un id de 80 chiffres',
      'la ligne contient « 2000002 caractères » (les guillemets JSON compris)',
      `« …${String(ligneEnorme).slice(-40)} »`,
      String(ligneEnorme).includes(`${idEnorme.length + 2} caractères`))
    /**
     * SABOTAGE DE L'INSTRUMENT : un borneur qui couperait TOUT rendrait les
     * deux cas ci-dessus verts par cécité, et le journal deviendrait inutile —
     * on ne saurait plus quel identifiant a été refusé. On lui donne un id
     * court mais tout aussi invalide (`"0"` : `prochainId` part de 1), et la
     * valeur doit apparaître EN ENTIER, sans « … ».
     */
    const viseCourt = pontJournal.appeler('api.version', {})
    await journalOnglet.prochain()
    journalOnglet.envoyer({ v: 1, id: '0', reponse: { ok: true, sortie: {} } })
    await viseCourt
    const ligneCourte = ditsJournal.filter((m) => m.includes('identifiant non conforme')).at(-1)
    j.cas('contre-preuve · « le borneur coupe même les valeurs courtes » doit TOMBER',
      'un id "0" journalisé tronqué, avec des points de suspension',
      `« ${String(ligneCourte)} »`,
      !String(ligneCourte).includes('"0"') || String(ligneCourte).includes('…'),
      { contrePreuve: true })
    await pontJournal.fermer()

    /**
     * **UN PONT SANS SECRET N'ACCRÉDITE PERSONNE — ET SURTOUT PAS TOUT LE
     * MONDE.** `memeJeton('', '')` rendait **true** : `Buffer.from('').length`
     * vaut 0, et `timingSafeEqual` sur deux tampons vides ne jette pas et rend
     * vrai. Comme `origineLocale` accepte aussi une origine ABSENTE, un pont
     * démarré sans secret donnait le document au premier processus local venu —
     * et à n'importe quelle page servie depuis `localhost`, le 5173 de Reda
     * compris. Un contrôle d'accès qui dit oui à tout le monde est pire que pas
     * de contrôle : celui-là annonce une protection.
     */
    const ditsSecret = []
    const pontSansSecret = demarrerPont({
      port: PORT_BANC + 16, jeton: '', journal: (m) => ditsSecret.push(m),
    })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('un pont démarré SANS secret le DIT par enPanne(), au lieu de servir en silence',
      'enPanne() non nul, nommant le jeton',
      `« ${String(pontSansSecret.enPanne()).slice(0, 90)} »`,
      pontSansSecret.enPanne() !== null && String(pontSansSecret.enPanne()).includes('jeton'))
    const nue = await ouvrirSocket(PORT_BANC + 16, '')
    const finNue = await nue.fermee()
    j.cas('… et une socket qui présente un jeton VIDE est refusée (4001), pas accréditée',
      `code ${PONT_FERMETURE.jetonInvalide}`, `code ${finNue.code} · « ${finNue.raison} »`,
      finNue.code === PONT_FERMETURE.jetonInvalide)
    j.cas('… et le pont sans secret n’a PAS d’onglet — personne n’a pris la main',
      'ongletPresent false', String(pontSansSecret.ongletPresent()),
      pontSansSecret.ongletPresent() === false)
    await pontSansSecret.fermer()
    /**
     * SABOTAGE DE L'INSTRUMENT : un pont qui refuserait TOUTE socket rendrait
     * les trois cas ci-dessus verts par cécité, et le produit ne marcherait
     * plus du tout. On rejoue exactement la même ouverture sur un pont doté
     * d'un VRAI secret : elle doit être accréditée.
     */
    const pontAvecSecret = demarrerPont({ port: PORT_BANC + 17, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    const accreditee = await ouvrirOnglet(PORT_BANC + 17)
    const finAccreditee = accreditee.fin
    j.cas('contre-preuve · « le pont refuse TOUTE socket, secret ou pas » doit TOMBER',
      'socket fermée alors qu’elle présentait le bon jeton',
      `code de fermeture ${finAccreditee.code} · onglet présent ${pontAvecSecret.ongletPresent()}`,
      finAccreditee.code !== null || pontAvecSecret.ongletPresent() === false,
      { contrePreuve: true })
    await pontAvecSecret.fermer()

    /**
     * R6 (Minor n°6). **`infosOnglet()` EST L'ENTRÉE DONT T3 DÉRIVE TOUS SES
     *     OUTILS**, et c'était la seule sans aucune sonde. Son champ `schemas`
     *     vient du fil : une CHAÎNE y passait, et `Object.keys` comptait ses
     *     caractères.
     */
    const pontInfos = demarrerPont({ port: PORT_BANC + 13, jeton: JETON_BANC, journal: () => {} })
    await new Promise((r) => setTimeout(r, 150))
    j.cas('prémisse · le pont du bloc « infosOnglet » écoute vraiment sur son port',
      `enPanne() null sur le port ${PORT_BANC + 13}`, String(pontInfos.enPanne()),
      pontInfos.enPanne() === null)
    j.cas('prémisse · sans onglet, infosOnglet() rend null',
      'null', String(pontInfos.infosOnglet()), pontInfos.infosOnglet() === null)
    const infosSock = await ouvrirSocket(PORT_BANC + 13, JETON_BANC)
    infosSock.envoyer({ v: 1, type: 'onglet', version: '2', schemas: { 'a.un': {}, 'b.deux': {} } })
    await infosSock.prochain()
    const vues = pontInfos.infosOnglet()
    j.cas('infosOnglet() rend la version et les schémas annoncés par l’onglet',
      'version "2" · 2 commandes · les deux noms',
      `version "${vues?.version}" · [${Object.keys(vues?.schemas ?? {}).join(', ')}]`,
      vues?.version === '2' && Object.keys(vues.schemas).length === 2 &&
        Object.keys(vues.schemas).includes('a.un') && Object.keys(vues.schemas).includes('b.deux'))
    pontInfos.deconnecterOnglet('banc')
    await new Promise((r) => setTimeout(r, 200))
    j.cas('après la coupure, infosOnglet() redevient null — il ne garde pas un état mort',
      'null', String(pontInfos.infosOnglet()), pontInfos.infosOnglet() === null)
    const infosBidon = await ouvrirSocket(PORT_BANC + 13, JETON_BANC)
    infosBidon.envoyer({ v: 1, type: 'onglet', version: '3', schemas: 'ceci est une chaîne de 33 car.' })
    await infosBidon.prochain()
    const vuesBidon = pontInfos.infosOnglet()
    j.cas('un « schemas » qui n’est pas un objet est rabattu sur {} — Object.keys ne compte plus des lettres',
      '0 commande (et surtout pas 30)',
      `${Object.keys(vuesBidon?.schemas ?? {}).length} commande(s)`,
      Object.keys(vuesBidon?.schemas ?? {}).length === 0)
    /**
     * SABOTAGE DE L'INSTRUMENT : `Object.keys` sur ce qu'on lui donne doit
     * savoir COMPTER — s'il rendait toujours 0, le cas ci-dessus serait vert
     * quoi qu'il arrive. On lui redonne la table à deux commandes.
     */
    j.cas('contre-preuve · « le compteur de commandes rend toujours 0 » doit TOMBER',
      '0 commande pour la table qui en portait 2',
      `${Object.keys(vues?.schemas ?? {}).length} commande(s)`,
      Object.keys(vues?.schemas ?? {}).length === 0, { contrePreuve: true })
    await pontInfos.fermer()

  } finally {
    // `fermer()` est appelable deux fois sans dommage : le pont principal a
    // déjà été arrêté par le cas 8, et les ponts jetables par leur propre cas.
    await pont.fermer()
  }
})

/**
 * BANC T2 — LE PONT DANS L'APP. Ici, et seulement ici, une VRAIE page est
 * ouverte : les cas de T1 prouvaient le serveur, ceux-ci prouvent que l'onglet
 * s'y branche seul, qu'un appel du serveur pose de l'encre DANS le document, et
 * que le badge tient sa promesse d'indicateur ET de sortie.
 *
 * ⚠️ SON PROPRE PORT DE PONT (`PORT_T2`), et pas celui de T1. Les ponts de T1
 * viennent de se fermer ; réutiliser leur port ferait dépendre ce bloc de la
 * vitesse à laquelle le noyau libère une socket, c'est-à-dire de rien de
 * mesurable. Toujours au-dessus de 7431, jamais 7331 (un serveur MCP réel peut
 * tourner pendant que le banc joue).
 */
const PORT_T2 = PORT_BANC + 20

await jouer('BANC — le pont dans l’app', async (j) => {
  /**
   * LES DEUX COPIES DU PROTOCOLE S'ACCORDENT, ET ON LE MESURE.
   * `serveur/` est un paquet Node séparé : il ne compile pas le TypeScript de
   * l'app, donc les constantes existent deux fois. Ce qui les tient d'accord
   * n'est pas le compilateur, c'est ce cas-ci (leçon n°66 prise au sérieux
   * plutôt que contournée).
   */
  const ts = readFileSync(`${RACINE}src/pont/protocole.ts`, 'utf8')
  const js = readFileSync(`${RACINE}serveur/pont.js`, 'utf8')
  const nombre = (src, nom) => {
    const m = new RegExp(`${nom} = ([^\\n]+)`).exec(src)
    return m === null ? null : String(m[1]).replace(/[_\s]/g, '').replace(/\/\/.*/, '')
  }
  j.cas('les deux copies du protocole portent le MÊME plafond de message',
    'PONT_MESSAGE_MAX identique des deux côtés',
    `ts ${nombre(ts, 'PONT_MESSAGE_MAX')} · js ${nombre(js, 'PONT_MESSAGE_MAX')}`,
    nombre(ts, 'PONT_MESSAGE_MAX') === nombre(js, 'PONT_MESSAGE_MAX'))
  j.cas('les deux copies du protocole portent le MÊME port par défaut (ruling C14)',
    'PONT_PORT_DEFAUT identique des deux côtés',
    `ts ${nombre(ts, 'PONT_PORT_DEFAUT')} · js ${nombre(js, 'PONT_PORT_DEFAUT')}`,
    nombre(ts, 'PONT_PORT_DEFAUT') === nombre(js, 'PONT_PORT_DEFAUT'))
  /**
   * **CE CAS NE COMPARAIT RIEN**, et il l'annonçait pourtant dans son titre.
   *
   * ⚠️ Son oracle était `/4001[\s\S]{0,200}4005/.test(ts) && … .test(js)` :
   * chaque fichier était testé SÉPARÉMENT, jamais l'un contre l'autre. Changer
   * `protocole: 4003` en `4013` d'un SEUL côté le laissait vert — les deux
   * fichiers portaient toujours un 4001 et un 4005 à moins de 200 caractères
   * l'un de l'autre. Il ignorait aussi 4006, né du ruling C1. Un cas qui ne
   * peut pas tomber est un trou qui a l'air d'une preuve (leçon n°95).
   *
   * On extrait donc les SIX paires nom → code de chaque fichier et on compare
   * les tables. Le bloc T1 fait déjà ce travail contre les valeurs IMPORTÉES ;
   * celui-ci compare les deux TEXTES, ce qui attrape en plus un `.js` qui
   * exporterait autre chose que ce qu'il déclare.
   */
  const codesFermeture = (src) => {
    const bloc = /PONT_FERMETURE = \{([\s\S]*?)\n\}/.exec(src)?.[1] ?? ''
    /** @type {Record<string, string>} */
    const table = {}
    for (const m of bloc.matchAll(/^\s{2}([A-Za-z]+):\s*(\d+)\s*,/gm)) table[m[1]] = m[2]
    return table
  }
  const codesTs = codesFermeture(ts)
  const codesJs = codesFermeture(js)
  j.cas('prémisse · les SIX codes de fermeture ont été extraits des deux fichiers (sinon deux vides s’accordent)',
    '6 codes de chaque côté, dont « serveurArrete » (4006, ruling C1)',
    `ts ${Object.keys(codesTs).length} · js ${Object.keys(codesJs).length} · ` +
      `4006 nommé : ${Object.values(codesTs).includes('4006')}`,
    Object.keys(codesTs).length === 6 && Object.keys(codesJs).length === 6 &&
      Object.values(codesTs).includes('4006'))
  j.cas('les deux copies du protocole portent les MÊMES codes de fermeture',
    'nom → code identiques des deux côtés, 4006 compris',
    `ts ${JSON.stringify(codesTs)} · js ${JSON.stringify(codesJs)}`,
    JSON.stringify(codesTs) === JSON.stringify(codesJs))
  /**
   * SABOTAGE DE L'INSTRUMENT (ruling C10) : on décale UN code d'UN SEUL côté —
   * `protocole: 4003` → `4013` dans le texte du `.ts` — et le comparateur doit
   * le voir. C'est exactement ce que l'ancien oracle laissait passer.
   */
  const codesTsSabotes = codesFermeture(ts.replace('protocole: 4003', 'protocole: 4013'))
  j.cas('contre-preuve · « le comparateur des codes est aveugle à un seul côté » doit TOMBER',
    'tables jugées identiques alors qu’un code du `.ts` a été décalé',
    `ts saboté ${codesTsSabotes.protocole} · js ${codesJs.protocole}`,
    JSON.stringify(codesTsSabotes) === JSON.stringify(codesJs), { contrePreuve: true })
  /**
   * SABOTAGE DE L'INSTRUMENT (leçon n°104) : le lecteur de constantes doit
   * savoir rendre NULL sur un nom absent — s'il rendait toujours la même chose,
   * les trois cas ci-dessus seraient verts par cécité, y compris le jour où
   * quelqu'un renomme une constante d'un seul côté.
   */
  j.cas('contre-preuve · « le lecteur de constantes rend la même chose pour tout nom » doit TOMBER',
    'une constante inexistante lue comme égale de part et d’autre',
    `ts ${nombre(ts, 'PONT_CONSTANTE_QUI_N_EXISTE_PAS')}`,
    nombre(ts, 'PONT_CONSTANTE_QUI_N_EXISTE_PAS') !== null, { contrePreuve: true })

  const vite = await lancerVite()
  j.cas('prémisse · la page du banc est servie sur 5174 (jamais 5173)',
    'HTTP 200 sur http://localhost:5174/',
    `${(await fetch('http://localhost:5174/')).status} · ${vite.reutilise ? 'serveur réutilisé' : 'serveur lancé par le banc'}`,
    (await fetch('http://localhost:5174/')).ok)
  // `let` ET NON `const` : le cas de reconnexion (ruling C1) remplace le pont
  // par celui qu'il relance, et le `finally` doit fermer le BON.
  let pont = demarrerPont({ port: PORT_T2, jeton: JETON_BANC, journal: () => {} })
  j.cas('prémisse · le pont de ce bloc écoute vraiment sur son port',
    `enPanne() null sur le port ${PORT_T2}`, String(pont.enPanne()), pont.enPanne() === null)
  const { page, cdp, erreurs, fermer } = await ouvrir({
    base: 'http://localhost:5174',
    query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T2}`,
  })
  try {
    const arrive = await attendre(() => pont.ongletPresent())
    j.cas('l’onglet ouvert avec ?pont=1 se connecte tout seul au serveur',
      'ongletPresent true en moins de 5 s', String(pont.ongletPresent()), arrive)

    const infos = pont.infosOnglet()
    j.cas('l’onglet annonce sa version de façade ET ses schémas au premier message',
      'version "1" · au moins 30 commandes',
      `version ${infos?.version} · ${Object.keys(infos?.schemas ?? {}).length} commandes`,
      infos?.version === '1' && Object.keys(infos?.schemas ?? {}).length >= 30)

    /**
     * LE JETON NE RESTE PAS DANS LA BARRE D'ADRESSE. Il est rangé puis
     * l'adresse est nettoyée : un lien d'appairage recopié par mégarde ne
     * traîne pas dans l'historique du navigateur.
     */
    const adresse = await page.evaluate(() => location.search)
    j.cas('le jeton est retiré de l’adresse après l’appairage',
      'plus de « jeton= » dans location.search', adresse,
      !adresse.includes('jeton='))
    j.cas('… et le reste de l’adresse SURVIT au nettoyage (?pont=1 et le port)',
      'search contenant « pont=1 » et « pontPort »', adresse,
      adresse.includes('pont=1') && adresse.includes('pontPort'))

    const version = await pont.appeler('api.version', {})
    j.cas('un appel venu du serveur traverse le pont et REVIENT avec la vraie réponse',
      'ok true · sortie.version "1"', JSON.stringify(version),
      version.ok === true && version.sortie.version === '1')

    /**
     * **L'ONGLET MASQUÉ SE DIT, ET REFUSE — sur le VRAI client** (gate IA,
     * D.3.2 / D.4.1 / D.4.2 : dix appels expirés à 60 s pendant que Reda était
     * revenu à son terminal). On force `document.visibilityState` à « hidden »
     * et on émet `visibilitychange` : le client annonce `masque: true`, et le
     * pont refuse tout de suite en `verrou`, sans attendre `PONT_DELAI_MS`.
     */
    const forcerVisibilite = (etat, emettre) => page.evaluate(([v, e]) => {
      if (v === null) delete document.visibilityState
      else Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v })
      if (e) document.dispatchEvent(new Event('visibilitychange'))
    }, [etat, emettre])
    await forcerVisibilite('hidden', true)
    const masqueVu = await attendre(() => pont.ongletMasque())
    j.cas('l’onglet annonce qu’il est MASQUÉ au serveur (message « visibilite »)',
      'ongletMasque() true en moins de 5 s', String(pont.ongletMasque()), masqueVu)
    const t0Masque = Date.now()
    const refusMasque = await pont.appeler('api.version', {})
    const msMasque = Date.now() - t0Masque
    j.cas('un appel pendant que l’onglet est masqué est refusé TOUT DE SUITE, en verrou, geste nommé',
      'ok false · code verrou · « masqué » et « premier plan » · moins de 1 500 ms',
      `${msMasque} ms · ${JSON.stringify(refusMasque).slice(0, 120)}`,
      refusMasque.ok === false && refusMasque.erreur?.code === 'verrou' &&
        String(refusMasque.erreur?.message).includes('masqué') &&
        String(refusMasque.erreur?.message).includes('premier plan') && msMasque < 1500)
    /**
     * LA CEINTURE CÔTÉ ONGLET. Le serveur refuse AVANT d'envoyer, donc pour
     * atteindre le refus de l'onglet il faut un serveur qui le croit visible
     * pendant qu'il est masqué : on lui dit « visible », puis on masque SANS
     * émettre. L'appel part, et c'est l'ONGLET qui refuse, avec le même code.
     */
    await forcerVisibilite('visible', true)
    await attendre(() => !pont.ongletMasque())
    await forcerVisibilite('hidden', false)
    const refusOnglet = await pont.appeler('api.version', {})
    j.cas('… et l’onglet lui-même refuse un appel reçu pendant qu’il est masqué (ceinture)',
      'ok false · code verrou · « onglet masqué » venu de l’onglet · le serveur le croyait visible',
      `serveur masqué ${pont.ongletMasque()} · ${JSON.stringify(refusOnglet).slice(0, 110)}`,
      pont.ongletMasque() === false && refusOnglet.ok === false && refusOnglet.erreur?.code === 'verrou' &&
        String(refusOnglet.erreur?.message).startsWith('onglet masqué'))
    await forcerVisibilite(null, true)
    await attendre(() => !pont.ongletMasque())
    const apresRetour = await pont.appeler('api.version', {})
    j.cas('contre-preuve · « l’onglet reste refusé après son retour au premier plan » doit TOMBER',
      'un appel encore refusé une fois la visibilité rendue',
      JSON.stringify(apresRetour).slice(0, 80),
      apresRetour.ok !== true, { contrePreuve: true })

    /**
     * LE TRAIT ARRIVE VRAIMENT DANS LE DOCUMENT — la vérité est `strokes[]`,
     * jamais une structure de rendu (leçon n°48).
     */
    const avant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    const pose = await pont.appeler('dessin.chemins', {
      cadre: { type: 'vue' },
      chemins: [{ d: 'M 200 200 L 800 500', brosse: 'tech', taille: 8, couleur: '#1050e0' }],
    })
    await frame(page, 4)
    const apres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('un chemin envoyé par le pont pose de l’encre DANS LE DOCUMENT',
      'un trait vivant de plus', `${avant} → ${apres} · ok ${pose.ok}`,
      pose.ok === true && apres === avant + 1)
    /**
     * SABOTAGE DE L'INSTRUMENT : un compteur qui rendrait toujours la même
     * valeur ferait passer le cas ci-dessus le jour où plus rien n'est posé.
     * On lui redemande le compte SANS rien avoir envoyé entre-temps : il doit
     * être stable, donc capable de distinguer « +1 » de « inchangé ».
     */
    const reCompte = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('contre-preuve · « le compteur de traits monte tout seul » doit TOMBER',
      'un trait de plus sans avoir rien envoyé', `${apres} → ${reCompte}`,
      reCompte === apres + 1, { contrePreuve: true })

    const badge = await page.evaluate(() => ({
      hidden: document.getElementById('pilotage')?.hidden ?? null,
      texte: document.getElementById('pilotage-texte')?.textContent ?? '',
    }))
    j.cas('le badge dit « agent connecté » tant que le pont tient',
      'visible · texte contenant « agent connecté »',
      `hidden ${badge.hidden} · « ${badge.texte} »`,
      badge.hidden === false && badge.texte.includes('agent connecté'))
    j.cas('… et le préfixe « Pilotage · N » n’a pas bougé (banc-api en dépend)',
      'texte commençant par « Pilotage · »', `« ${badge.texte} »`,
      badge.texte.startsWith('Pilotage · '))

    /**
     * UN ONGLET ORDINAIRE NE PAIE RIEN — la promesse de l'`import()` dynamique,
     * et la seule que le poids du bundle ne prouve PAS : un chunk séparé peut
     * très bien être demandé quand même. La sonde est donc la liste des
     * ressources réellement chargées par la page, pas une taille de fichier.
     */
    const nu = await ouvrir({ base: 'http://localhost:5174', query: '?seed=1' })
    let sansPont = null
    try {
      sansPont = await nu.page.evaluate(() => ({
        ressources: performance.getEntriesByType('resource')
          .filter((e) => e.name.includes('/src/pont/')).length,
        hidden: document.getElementById('pilotage')?.hidden ?? null,
        clients: window.encre.etat().clients,
      }))
    } finally {
      await nu.fermer()
    }
    j.cas('un onglet SANS ?pont=1 ne charge AUCUNE ressource du pont',
      '0 ressource sous /src/pont/ · badge caché · clients 0',
      `${sansPont.ressources} ressource(s) · hidden ${sansPont.hidden} · clients ${sansPont.clients}`,
      sansPont.ressources === 0 && sansPont.hidden === true && sansPont.clients === 0)
    /**
     * SABOTAGE DE L'INSTRUMENT : une sonde qui ne saurait pas VOIR le pont
     * rendrait zéro quoi qu'il arrive, et le cas ci-dessus serait vert par
     * cécité — y compris le jour où l'`import()` serait aplati en import
     * statique. On la rejoue sur l'onglet APPAIRÉ, où le pont est chargé.
     */
    const ressourcesAvecPont = await page.evaluate(() => performance.getEntriesByType('resource')
      .filter((e) => e.name.includes('/src/pont/')).length)
    j.cas('contre-preuve · « la sonde de ressources ne voit jamais le pont » doit TOMBER',
      '0 ressource sur l’onglet pourtant appairé', `${ressourcesAvecPont} ressource(s)`,
      ressourcesAvecPont === 0, { contrePreuve: true })

    /**
     * UN PORT HORS BORNES EST REFUSÉ, ET IL SE DIT. Sans cette garde, un lien
     * fabriqué `?pont=1&pontPort=NNNN` enverrait le jeton DÉJÀ MÉMORISÉ à
     * n'importe quel service de la boucle locale ; et une valeur absurde faisait
     * jeter le constructeur `WebSocket`, ce que le `.catch` de l'`import()`
     * annonçait comme « le module n'a pas pu être chargé » — un message qui
     * accuse le mauvais coupable.
     *
     * ⚠️ CET ONGLET RETOMBE SUR LE PORT PAR DÉFAUT (7331) et le banc l'assume :
     * il n'y envoie que le jeton PUBLIC du banc, qu'aucun serveur réel ne peut
     * accepter (il refuserait en 4001), et la page est refermée aussitôt. Le
     * banc n'écoute jamais sur 7331 et ne prend donc la place de personne.
     */
    const porte = await ouvrir({
      base: 'http://localhost:5174',
      query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=99999`,
    })
    let toastPorte = ''
    try {
      for (let i = 0; i < 200; i++) {
        toastPorte = await porte.page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
        if (toastPorte.includes('Port de pont invalide')) break
        await new Promise((r) => setTimeout(r, 25))
      }
    } finally {
      await porte.fermer()
    }
    j.cas('un « pontPort » hors bornes est REFUSÉ, et l’application le DIT',
      'toast contenant « Port de pont invalide »', `« ${toastPorte} »`,
      toastPorte.includes('Port de pont invalide'))
    j.cas('… et ce n’est PAS le message qui accuse le chargement du module',
      'toast ne contenant pas « n’a pas pu être chargé »', `« ${toastPorte} »`,
      !toastPorte.includes('pas pu être chargé'))
    /**
     * SABOTAGE DE L'INSTRUMENT : un contrôle qui refuserait TOUT port dirait la
     * même phrase sur l'onglet appairé, dont le port est parfaitement valide.
     */
    const toastPrincipal = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
    j.cas('contre-preuve · « tout port est déclaré invalide, même le bon » doit TOMBER',
      '« Port de pont invalide » sur l’onglet pourtant appairé', `« ${toastPrincipal} »`,
      toastPrincipal.includes('Port de pont invalide'), { contrePreuve: true })

    /**
     * LE PONT N'AJOUTE AUCUN TRAVAIL PAR FRAME. L'oracle est le DOM lui-même
     * (`MutationObserver`), comme pour le badge en T4 de l'API : une sonde de
     * compteur ne dirait que ce que le code croit faire (leçon n°46).
     */
    await page.evaluate(() => {
      window.__bancMut = 0
      window.__bancObs = new MutationObserver((r) => { window.__bancMut += r.length })
      window.__bancObs.observe(document.getElementById('pilotage'),
        { attributes: true, childList: true, characterData: true, subtree: true })
    })
    await frame(page, 60)
    const mutations = await page.evaluate(() => window.__bancMut)
    j.cas('au repos, agent connecté, le badge n’est PAS réécrit (60 frames)',
      '0 mutation DOM sur #pilotage', `${mutations} mutation(s)`, mutations === 0)

    /**
     * **SABOTAGE DE L'INSTRUMENT** (ruling C10), et il vaut pour tout le bloc.
     * Un `MutationObserver` mal branché — mauvais nœud, options oubliées,
     * observation posée après coup — compterait zéro quoi qu'il arrive, et le
     * cas ci-dessus serait vert par cécité. On réintroduit donc À LA MAIN,
     * dans la page et nulle part dans `src/`, exactement l'écriture par frame
     * que le pont s'interdit. Le compteur DOIT monter. C'est le motif éprouvé
     * de `bancs/banc-api.mjs`, réarmé ici pour son propre observateur.
     */
    const mutSabote = await page.evaluate(async () => {
      const el = document.getElementById('pilotage')
      const txt = document.getElementById('pilotage-texte')
      window.__bancMut = 0
      let k = 0
      await new Promise((r) => {
        const t = () => {
          el.hidden = false
          txt.textContent = `Pilotage · ${window.encre.etat().file.enAttente}`
          if (++k >= 60) r()
          else requestAnimationFrame(t)
        }
        requestAnimationFrame(t)
      })
      return window.__bancMut
    })
    j.cas('prémisse · l’observateur VOIT une écriture par frame quand on en fabrique une',
      '≥ 60 mutations sous sabotage', `${mutSabote} mutation(s)`, mutSabote >= 60)
    j.cas('contre-preuve · « l’observateur est aveugle » doit TOMBER',
      '0 mutation malgré 60 écritures fabriquées', `${mutSabote} mutation(s)`,
      mutSabote === 0, { contrePreuve: true })
    /**
     * ON DÉBRANCHE L'OBSERVATEUR, PUIS ON REND LA MAIN À LA FAÇADE. Le sabotage
     * a écrit dans `#pilotage-texte` : le laisser ainsi ferait lire au cas
     * suivant l'écriture du BANC et non celle du produit. Un appel ordinaire
     * suffit à le remettre en état — il fait passer la file par ses deux
     * transitions, donc `rafraichirBadge`, seul écrivain légitime du badge.
     */
    await page.evaluate(async () => {
      window.__bancObs.disconnect()
      await window.encre.appeler('api.version')
    })
    await frame(page, 4)
    const badgeRendu = await page.evaluate(() => document.getElementById('pilotage-texte')?.textContent ?? '')
    j.cas('après le sabotage, la façade REPREND la main sur le texte du badge',
      'texte de nouveau « Pilotage · 0 · agent connecté »', `« ${badgeRendu} »`,
      badgeRendu === 'Pilotage · 0 · agent connecté')

    /**
     * LA GARDE DE GESTE EST HÉRITÉE, ET ON LE PROUVE. Le pont ne court-circuite
     * pas la file : pendant un trait RÉEL, un appel du serveur attend. C'est la
     * règle 3 de `file.ts` vue depuis le pont.
     */
    await geste(cdp, segment(300, 600, 700, 600), { type: 'pen', sansRelache: true })
    let regleePendantGeste = false
    const pendant = pont.appeler('camera.pose', {}).then((r) => { regleePendantGeste = true; return r })
    await frame(page, 8)
    const etatPendant = await page.evaluate(() => window.encre.etat())
    j.cas('un appel du pont ATTEND pendant un geste réel (la file ne draine pas)',
      'promesse non réglée · enAttente ≥ 1 · framesSautees ≥ 1',
      `réglée ${regleePendantGeste} · enAttente ${etatPendant.file.enAttente} · sautées ${etatPendant.file.framesSautees}`,
      regleePendantGeste === false && etatPendant.file.enAttente >= 1 && etatPendant.file.framesSautees >= 1)
    j.cas('contre-preuve · « le pont court-circuite la file pendant un geste » doit TOMBER',
      'promesse réglée pendant le geste', `réglée ${regleePendantGeste}`,
      regleePendantGeste === true, { contrePreuve: true })
    await relacher(cdp, 700, 600)
    await frame(page, 4)
    const apresRelache = await pendant
    j.cas('le même appel se règle APRÈS le relâché',
      'ok true', JSON.stringify(apresRelache.ok), apresRelache.ok === true)

    /**
     * UNE RÉPONSE QUI NE PEUT PAS ÊTRE SÉRIALISÉE REVIENT QUAND MÊME — en
     * erreur, et TOUT DE SUITE.
     *
     * `then(ok, ko)` ne route PAS vers `ko` ce que `ok` jette : quand la
     * sérialisation de la réponse échouait, l'appel restait sans réponse et le
     * serveur attendait les soixante secondes de son budget avant d'accuser
     * l'onglet d'être lent. L'oracle est donc le DÉLAI autant que l'enveloppe :
     * une réponse d'erreur en moins d'une seconde ne peut pas venir du budget.
     *
     * ⚠️ LE SABOTAGE EST DANS LA PAGE, JAMAIS DANS `src/`. On remplace
     * `encre.appeler` — le MÊME objet que le pont a capturé — le temps d'un
     * appel, et on le remet.
     */
    await page.evaluate(() => {
      const vrai = window.encre.appeler.bind(window.encre)
      window.__bancRendreAppeler = () => { window.encre.appeler = vrai }
      window.encre.appeler = async (nom, entree) => {
        if (nom === 'api.aide') {
          const cyclique = { nom: 'sortie qui se contient elle-même' }
          cyclique.soi = cyclique
          return { ok: true, sortie: cyclique }
        }
        return vrai(nom, entree)
      }
    })
    const avantCyclique = Date.now()
    const rCyclique = await pont.appeler('api.aide', {})
    const msCyclique = Date.now() - avantCyclique
    await page.evaluate(() => { window.__bancRendreAppeler() })
    j.cas('une réponse NON SÉRIALISABLE rend une erreur typée, et tout de suite',
      'ok false · code "interne" · message citant « sérialisable » · < 1000 ms',
      `${JSON.stringify(rCyclique)} · ${msCyclique} ms`,
      rCyclique?.ok === false && rCyclique.erreur?.code === 'interne'
        && rCyclique.erreur.message.includes('sérialisable') && msCyclique < 1000)
    /**
     * SABOTAGE DE L'INSTRUMENT : un pont qui refuserait TOUTE réponse en
     * « interne » rendrait le cas ci-dessus vert quoi qu'il arrive. On lui
     * redonne, sur la voie remise en état, un appel parfaitement ordinaire.
     */
    const rApresCyclique = await pont.appeler('api.version', {})
    j.cas('contre-preuve · « le pont rend « interne » pour tout, même une réponse saine » doit TOMBER',
      'ok false sur un api.version pourtant ordinaire', JSON.stringify(rApresCyclique),
      rApresCyclique?.ok !== true, { contrePreuve: true })

    /**
     * APRÈS UN RENONCEMENT, UNE TRAME `appel` DÉJÀ EN VOL N'ÉCRIT PLUS DANS LE
     * DOCUMENT. Le badge s'éteint dès `fermerSocket`, mais la socket ne meurt
     * qu'au bout de la poignée de fermeture : sans garde, une commande arrivée
     * dans cet intervalle posait de l'encre pendant que l'indicateur disait
     * qu'il n'y avait personne — et le modèle ne l'apprenait même pas, puisque
     * `repondre` refuse d'écrire sur une socket qui n'est plus ouverte.
     *
     * ⚠️ LES DEUX PAGES REÇOIVENT EXACTEMENT LES MÊMES DEUX TRAMES, dans le
     * même ordre et le même tour de boucle : seule la NATURE de la première
     * change. C'est ce qui rend la contre-preuve serrée — si la seconde trame
     * n'était pas distribuée pour une raison de tampon, elle ne le serait pas
     * non plus dans le cas bénin, et le sabotage ne tomberait pas.
     */
    const wsGarde = await chargerWs()
    j.cas('prémisse · le serveur `ws` du bloc « trame en vol » est chargeable',
      'un constructeur', wsGarde === null ? 'chargeur rendu null' : typeof wsGarde.Serveur,
      wsGarde !== null)
    /**
     * 'renonce' = la première trame fait renoncer l'onglet ; 'benin' = elle est
     * simplement ignorée ; 'brutal' = la socket est coupée NET (`terminate`),
     * donc un `close` 1006 sans trame de fermeture, comme un `kill -9`.
     */
    let modeGarde = 'renonce'
    /** En mode 'brutal', la SECONDE connexion n'est pas servie : sans cela,
     * l'onglet se rebrancherait au bout d'une seconde et son toast « Agent
     * connecté » effacerait celui qu'on mesure. */
    let brutalServi = false
    const APPEL_GARDE = {
      v: 1, type: 'appel', id: 1, commande: 'dessin.chemins',
      entree: {
        cadre: { type: 'vue' },
        chemins: [{ d: 'M 300 300 L 900 700', brosse: 'tech', taille: 8, couleur: '#e01050' }],
      },
    }
    const gardeur = new wsGarde.Serveur({ host: '127.0.0.1', port: PORT_T2 + 2 })
    gardeur.on('connection', (sock) => {
      /**
       * ⚠️ ON NE RÉAGIT QU'AU **PREMIER** MESSAGE, et c'est un correctif de
       * l'instrument. Réagir à chacun bouclait : l'onglet répond à l'`appel`,
       * la réponse est un message, le serveur renvoyait donc une poignée de
       * main et un appel de plus. Mesuré au RED : SIX traits posés au lieu d'un
       * dans le cas bénin — un banc qui compte « +1 » aurait été rouge pour une
       * raison qui n'a rien à voir avec son sujet.
       */
      let servi = false
      sock.on('message', () => {
        if (servi) return
        servi = true
        if (modeGarde === 'brutal') {
          if (brutalServi) return
          brutalServi = true
          sock.send(JSON.stringify({ v: 1, type: 'accepte' }))
          // COUPÉ NET : aucune trame de fermeture, donc un `close` 1006 côté
          // onglet — ce que produit un `kill -9` du serveur MCP.
          setTimeout(() => sock.terminate(), 300)
          return
        }
        sock.send(JSON.stringify({ v: 1, type: 'accepte' }))
        // Les DEUX trames dans le même tour de boucle, une fois l'onglet posé.
        setTimeout(() => {
          sock.send(JSON.stringify(modeGarde === 'renonce'
            ? { v: 99, type: 'ping' } // version inconnue → renoncement
            : { v: 1, type: 'ping' })) // type inconnu → simplement ignoré
          sock.send(JSON.stringify(APPEL_GARDE))
        }, 300)
      })
    })
    try {
      const mesurerGarde = async () => {
        const p = await ouvrir({
          base: 'http://localhost:5174',
          query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T2 + 2}`,
        })
        try {
          const avant = await p.page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).length)
          await new Promise((r) => setTimeout(r, 2000))
          await frame(p.page, 6)
          const apres = await p.page.evaluate(() => window.__encre.strokes.filter((x) => !x.deleted).length)
          const toast = await p.page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
          return { avant, apres, toast }
        } finally {
          await p.fermer()
        }
      }
      modeGarde = 'renonce'
      const gardeRenonce = await mesurerGarde()
      j.cas('prémisse · la trame de renoncement a bien été LUE par l’onglet',
        'toast nommant la version du protocole', `« ${gardeRenonce.toast} »`,
        gardeRenonce.toast.includes('version du protocole'))
      j.cas('après un renoncement, une trame « appel » en vol N’ÉCRIT PAS dans le document',
        'compte de traits inchangé',
        `${gardeRenonce.avant} → ${gardeRenonce.apres}`,
        gardeRenonce.apres === gardeRenonce.avant)
      modeGarde = 'benin'
      const gardeBenin = await mesurerGarde()
      j.cas('prémisse · la MÊME trame, après une première trame bénigne, pose bien de l’encre',
        'un trait de plus', `${gardeBenin.avant} → ${gardeBenin.apres}`,
        gardeBenin.apres === gardeBenin.avant + 1)
      j.cas('contre-preuve · « la seconde trame n’est jamais distribuée, quoi qu’il arrive » doit TOMBER',
        'compte inchangé même dans le cas bénin',
        `${gardeBenin.avant} → ${gardeBenin.apres}`,
        gardeBenin.apres === gardeBenin.avant, { contrePreuve: true })
      /**
       * UN SERVEUR TUÉ NET SE DIT, comme un serveur arrêté proprement. Le
       * `close` arrive alors en 1006, sans trame de fermeture, et il tombait
       * dans le cas général — muet — alors que le même fait vu par
       * l'utilisateur (son agent a disparu) se disait pour 4006.
       */
      modeGarde = 'brutal'
      const gardeBrutal = await mesurerGarde()
      j.cas('un serveur TUÉ NET (close 1006) se dit, comme un serveur arrêté proprement',
        'toast nommant une connexion perdue', `« ${gardeBrutal.toast} »`,
        gardeBrutal.toast.includes('Connexion à l’agent perdue'))
      /**
       * SABOTAGE DE L'INSTRUMENT : un onglet qui dirait « connexion perdue » à
       * tout propos rendrait le cas ci-dessus vert quoi qu'il arrive. Le cas
       * bénin, lui, garde sa socket ouverte — il ne doit PAS le dire.
       */
      j.cas('contre-preuve · « l’onglet annonce une connexion perdue à tout propos » doit TOMBER',
        'le cas bénin, socket ouverte, l’annonce quand même', `« ${gardeBenin.toast} »`,
        gardeBenin.toast.includes('Connexion à l’agent perdue'), { contrePreuve: true })
    } finally {
      await new Promise((r) => gardeur.close(r))
    }

    /**
     * L'ONGLET REVIENT QUAND LE SERVEUR REVIENT (ruling C1) — la promesse que
     * le jeton persistant fait, et que rien ne mesurait. On arrête le pont, on
     * en relance un sur le MÊME port, et l'onglet doit se rebrancher seul. Si
     * l'arrêt se disait « coupé par l'utilisateur » (4005), l'onglet
     * renoncerait pour de bon et ce cas rougirait — c'est ce qu'il existe pour
     * attraper.
     */
    await pont.fermer()
    await new Promise((r) => setTimeout(r, 300))
    const absentEntreDeux = !pont.ongletPresent()
    j.cas('prémisse · l’arrêt du serveur a bien décroché l’onglet',
      'ongletPresent false sur le pont arrêté', String(pont.ongletPresent()), absentEntreDeux)
    const pontBis = demarrerPont({ port: PORT_T2, jeton: JETON_BANC, journal: () => {} })
    const revenuSeul = await attendre(() => pontBis.ongletPresent(), 12000)
    j.cas('après un arrêt du serveur, l’onglet SE RECONNECTE tout seul',
      'ongletPresent true en moins de 12 s (délais 1 s, 2 s, 5 s…)',
      `présent ${pontBis.ongletPresent()}`, revenuSeul)
    const versionApres = await pontBis.appeler('api.version', {})
    j.cas('et le pont reconstruit rend de nouveau la vraie réponse',
      'ok true · sortie.version "1"', JSON.stringify(versionApres),
      versionApres.ok === true && versionApres.sortie.version === '1')
    pont = pontBis

    /**
     * UN SECOND ONGLET EST REFUSÉ, ET L'APPLICATION LE DIT (règle UX de Reda :
     * jamais d'état sans indicateur). Un refus muet laisserait l'utilisateur
     * devant un onglet qui ne dessine pas, sans savoir lequel de ses deux
     * onglets pilote.
     */
    const second = await ouvrir({
      base: 'http://localhost:5174',
      query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T2}`,
    })
    try {
      /**
       * L'ORACLE EST LE TOAST DU SECOND ONGLET, pas un compteur du serveur :
       * ce que ce cas promet est que l'UTILISATEUR l'apprenne. On relit le
       * nœud jusqu'à 5 s — le refus arrive après une poignée de main
       * WebSocket, donc pas dans la frame de l'ouverture.
       */
      let texteToast = ''
      for (let i = 0; i < 200; i++) {
        texteToast = await second.page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
        if (texteToast.includes('pilote déjà')) break
        await new Promise((r) => setTimeout(r, 25))
      }
      j.cas('un SECOND onglet est refusé et l’application le DIT',
        'toast contenant « pilote déjà »', `« ${texteToast} »`,
        texteToast.includes('pilote déjà'))
      j.cas('… et le PREMIER onglet garde la main (il n’a pas été éjecté)',
        'ongletPresent true', String(pont.ongletPresent()), pont.ongletPresent() === true)
    } finally {
      await second.fermer()
    }

    /**
     * UN REFUS DE PROTOCOLE (4003) NE SE RÉESSAIE PAS, ET IL SE DIT.
     *
     * Une incompatibilité de protocole n'est pas transitoire : marteler ne la
     * résoudra jamais. Un onglet qui frappe un serveur toutes les trente
     * secondes SANS UN MOT est l'état sans indicateur ni sortie que ce projet
     * refuse — la même faute que le 4006 confondu avec 4005, prise par l'autre
     * bout. L'oracle est le NOMBRE de poignées de main reçues par un serveur
     * hostile, pas un compteur de l'onglet : c'est la seule mesure qui distingue
     * « il renonce » de « il croit renoncer ».
     */
    // LE MÊME CHARGEUR QUE LE BLOC DE L'ORIGINE — c'est le seul du fichier, et
    // c'est ce qui empêche le piège CommonJS de renaître sur un troisième site.
    const wsT2 = await chargerWs()
    j.cas('prémisse · le client et le serveur `ws` du paquet serveur/ sont chargeables',
      'deux constructeurs', wsT2 === null ? 'chargeur rendu null'
        : `serveur ${typeof wsT2.Serveur} · client ${typeof wsT2.Client}`,
      wsT2 !== null)
    const ServeurWs = wsT2.Serveur
    const ClientWs = wsT2.Client
    let tentatives = 0
    const hostile = new ServeurWs({ host: '127.0.0.1', port: PORT_T2 + 1 })
    hostile.on('connection', (sock) => {
      tentatives++
      sock.close(PONT_FERMETURE.protocole, 'protocole incompatible (serveur du banc)')
    })
    /**
     * ⚠️ LE SERVEUR HOSTILE VIT DANS UN `finally`. Sans lui, une exception entre
     * l'ouverture et la fermeture laisserait le port tenu ET la boucle
     * d'événements de Node ouverte : le banc rendrait son bilan puis ne
     * rendrait jamais la main, ce qu'un lecteur lit comme un blocage du sujet
     * et non de l'instrument.
     */
    try {
      const refuse = await ouvrir({
        base: 'http://localhost:5174',
        query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T2 + 1}`,
      })
      let toastRefus = ''
      try {
        // 6 s : sans la garde, les délais 1 s puis 2 s auraient déjà produit une
        // deuxième et une troisième poignée de main.
        await new Promise((r) => setTimeout(r, 6000))
        toastRefus = await refuse.page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      } finally {
        await refuse.fermer()
      }
      const tentativesVues = tentatives
      j.cas('un refus de PROTOCOLE (4003) n’est pas réessayé, et il se DIT',
        '1 seule poignée de main en 6 s · toast nommant le protocole',
        `${tentativesVues} tentative(s) · « ${toastRefus} »`,
        tentativesVues === 1 && toastRefus.includes('protocole'))
      /**
       * SABOTAGE DE L'INSTRUMENT : un compteur bloqué à 1 rendrait le cas
       * ci-dessus vert quoi qu'il arrive. On lui donne une poignée de main de
       * plus, depuis Node, et il DOIT la voir.
       */
      await new Promise((r) => {
        const c = new ClientWs(`ws://127.0.0.1:${PORT_T2 + 1}/`)
        c.on('close', r)
        c.on('error', r)
      })
      j.cas('contre-preuve · « le compteur du serveur hostile est bloqué à 1 » doit TOMBER',
        'encore 1 après une poignée de main supplémentaire', `${tentatives} tentative(s)`,
        tentatives === 1, { contrePreuve: true })
    } finally {
      await new Promise((r) => hostile.close(r))
    }

    /**
     * **LA POIGNÉE DU PONT EXISTE, ET ELLE FAIT CE QU'ELLE DIT.**
     *
     * ⚠️ `installerPont` rendait `{ fermer, connecte }` à personne : la valeur
     * partait à la poubelle dans `main.ts`, et `fermer()` n'était donc jamais
     * exercé hors typecheck — une surface morte qui donnait l'impression d'un
     * cycle de vie géré. Elle est rangée sur `encre.pont` ; ici on la trouve,
     * on l'interroge, et on l'appelle.
     */
    const poigneeAvant = await page.evaluate(
      () => ({ existe: typeof window.encre?.pont === 'object', connecte: window.encre?.pont?.connecte() }))
    j.cas('`encre.pont` est posée dans un onglet piloté, et elle se dit CONNECTÉE',
      'un objet · connecte() true', JSON.stringify(poigneeAvant),
      poigneeAvant.existe === true && poigneeAvant.connecte === true)
    await page.evaluate(() => window.encre.pont.fermer())
    const partiParLaPoignee = await attendre(() => !pont.ongletPresent(), 3000)
    const badgePoignee = await page.evaluate(() => document.getElementById('pilotage')?.hidden ?? null)
    const connecteApres = await page.evaluate(() => window.encre.pont.connecte())
    j.cas('`encre.pont.fermer()` déconnecte vraiment, éteint le badge, et `connecte()` le dit',
      'ongletPresent false · badge caché · connecte() false',
      `présent ${pont.ongletPresent()} · hidden ${badgePoignee} · connecte ${connecteApres}`,
      partiParLaPoignee && badgePoignee === true && connecteApres === false)
    /**
     * SABOTAGE DE L'INSTRUMENT : un `connecte()` qui rendrait toujours `false`
     * — ou une sonde qui lirait `undefined` comme `false` — rendrait le cas
     * ci-dessus vert sans rien prouver. Il disait `true` trois lignes plus
     * haut, sur la MÊME poignée : c'est cette paire qui fait la preuve.
     */
    j.cas('contre-preuve · « connecte() rend false quoi qu’il arrive » doit TOMBER',
      'connecte() déjà false AVANT la fermeture', String(poigneeAvant.connecte),
      poigneeAvant.connecte !== true, { contrePreuve: true })
    /**
     * ⚠️ **ET ELLE FERME EN 4005, DONC DÉFINITIVEMENT** — comme « Couper ». Le
     * chemin de retour est le rechargement, celui que `docs/mcp.md` prescrit :
     * on le joue ici pour rendre au bloc suivant l'onglet connecté dont il a
     * besoin, et cela prouve du même coup que la sortie annoncée sort.
     */
    const revenuApresPoignee = await attendre(() => pont.ongletPresent(), 3000)
    j.cas('… et l’onglet ne revient PAS tout seul après `fermer()` (4005, définitif)',
      'ongletPresent encore false après 3 s', `présent ${pont.ongletPresent()}`, !revenuApresPoignee)
    await page.reload({ waitUntil: 'load' })
    await page.waitForFunction(() => typeof window.__encre === 'object' && window.__encre !== null,
      null, { timeout: 20000 })
    const revenuParRechargement = await attendre(() => pont.ongletPresent(), 8000)
    j.cas('… mais un RECHARGEMENT le rebranche — le chemin de retour annoncé sort vraiment',
      'ongletPresent true en moins de 8 s', `présent ${pont.ongletPresent()}`, revenuParRechargement)

    /**
     * « COUPER » COUPE TOUT — le pont compris. Sans cela, l'utilisateur aurait
     * un bouton qui vide la file pendant qu'un agent la remplit à nouveau :
     * un état sans sortie, exactement ce que ce badge existe pour empêcher.
     */
    await page.evaluate(() => document.getElementById('pilotage-couper').click())
    const parti = await attendre(() => !pont.ongletPresent(), 3000)
    const badgeApres = await page.evaluate(() => document.getElementById('pilotage')?.hidden ?? null)
    j.cas('« Couper » DÉCONNECTE le pont et éteint le badge',
      'ongletPresent false · badge caché',
      `présent ${pont.ongletPresent()} · hidden ${badgeApres}`,
      parti && badgeApres === true)
    j.cas('contre-preuve · « Couper ne coupe que la file, pas le pont » doit TOMBER',
      'ongletPresent encore true', String(pont.ongletPresent()),
      pont.ongletPresent() === true, { contrePreuve: true })
    /**
     * ET LA COUPURE EST DÉFINITIVE (4005) : l'onglet ne doit PAS revenir tout
     * seul, sinon « Couper » ne serait qu'une pause d'une seconde. Le même
     * mécanisme que la reconnexion plus haut, sondé dans l'autre sens — c'est
     * ce couple qui prouve que le code de fermeture est LU et non ignoré.
     */
    const revenuApresCoupure = await attendre(() => pont.ongletPresent(), 4000)
    j.cas('après « Couper », l’onglet ne se reconnecte PAS tout seul',
      'ongletPresent encore false après 4 s',
      `présent ${pont.ongletPresent()}`, !revenuApresCoupure)

    j.cas('page saine', '0 erreur JS remontée',
      erreurs.length === 0 ? '0' : erreurs.join(' | '), erreurs.length === 0)
  } finally {
    await fermer()
    await pont.fermer()
    vite.arreter()
  }
})

/**
 * BANC T3 — LE SERVEUR MCP. Les deux blocs précédents prouvaient le pont ;
 * celui-ci prouve le chemin RÉEL, celui que Claude Code empruntera : un
 * sous-processus `serveur/mcp.js`, du JSON-RPC sur stdio, et des outils
 * DÉRIVÉS des schémas que l'onglet envoie — aucune liste de commandes n'est
 * écrite dans `serveur/`.
 *
 * ⚠️ SON PROPRE PORT DE PONT (`PORT_T3`), au-dessus de ceux de T1 et de T2, et
 * JAMAIS 7331 : un serveur MCP réel peut tourner pendant que le banc joue.
 * Le pont de ce bloc ne vit pas ici — il vit dans le sous-processus, sur le
 * port que le banc lui donne par l'environnement.
 */
const PORT_T3 = PORT_BANC + 40

/**
 * LES PORTS DES SERVEURS « À FROID » DE LA T4 — ceux qu'on lance sans onglet
 * pour lire ce que le CACHE SUR DISQUE leur a appris. Un par serveur, et non un
 * seul recyclé : deux `listen` successifs sur le même numéro se croisent dans le
 * `TIME_WAIT` du premier, et le second démarrerait en mode dégradé — donc en
 * rendant deux outils, ce qui est exactement le verdict qu'on cherche à
 * distinguer. Un banc ne doit pas pouvoir confondre sa mesure avec sa panne.
 */
const PORT_T4 = PORT_BANC + 130

/**
 * PERSONNE N'ÉCOUTE-T-IL SUR CE PORT ? La sonde de « les ports sont libérés »
 * après l'arrêt du serveur. Rend `true` sur un refus de connexion (ECONNREFUSED),
 * `false` si quelque chose répond.
 */
const personneNEcoute = (port) =>
  new Promise((resoudre) => {
    const tcp = connect({ host: '127.0.0.1', port })
    const fin = (v) => { tcp.destroy(); resoudre(v) }
    const garde = setTimeout(() => fin(false), 2000)
    tcp.on('connect', () => { clearTimeout(garde); fin(false) })
    tcp.on('error', () => { clearTimeout(garde); fin(true) })
  })

await jouer('BANC — le serveur MCP', async (j) => {
  const vite = await lancerVite()
  /**
   * ⚠️ **LE CACHE DES SCHÉMAS DU BANC VIT DANS UN DOSSIER TEMPORAIRE**, jamais
   * dans le dépôt — c'est à ça que sert `ENCRE_CACHE_DIR`. Deux raisons, et les
   * deux sont des raisons de banc. Un cache laissé dans la racine rendrait ce
   * bloc NON REJOUABLE : son cas « sans onglet, `tools/list` ne rend QUE les
   * deux outils du pont » est vrai sur un serveur froid et faux au second
   * passage. Et il écraserait le cache du serveur MCP réel de Reda, qui lit la
   * même racine — un instrument qui modifie son sujet ne mesure plus rien.
   */
  const dossierCache = mkdtempSync(join(tmpdir(), 'encre-mcp-cache-'))
  /**
   * ⚠️ **TOUT DOSSIER TEMPORAIRE OUVERT PAR CE BLOC EST NOTÉ ICI**, et retiré
   * dans le `finally`. Trois `mkdtempSync` étaient créés au fil des cas et
   * jamais effacés : chaque passage du banc laissait trois dossiers dans
   * `/tmp`, et un banc qui salit la machine finit par mesurer sa propre saleté.
   */
  const dossiersJetables = [dossierCache]
  const jetable = (prefixe) => {
    const d = mkdtempSync(join(tmpdir(), prefixe))
    dossiersJetables.push(d)
    return d
  }
  j.cas('prémisse · la page du banc est servie sur 5174 (jamais 5173)',
    'HTTP 200 sur http://localhost:5174/',
    `${(await fetch('http://localhost:5174/')).status} · ${vite.reutilise ? 'serveur réutilisé' : 'serveur lancé par le banc'}`,
    (await fetch('http://localhost:5174/')).ok)
  /**
   * **UNE CONFIGURATION FAUTIVE FAIT REFUSER LE DÉMARRAGE, PAS DÉMARRER MAL.**
   *
   * ⚠️ `ENCRE_JETON=""` était pris tel quel : le pont s'ouvrait avec un secret
   * qui n'en est pas un, `memeJeton('', '')` rendait vrai, et le document
   * passait au premier processus local. Le chemin FICHIER contrôlait déjà la
   * forme du jeton ; l'environnement la contournait. Deux portes vers le même
   * secret ne peuvent pas avoir deux règles.
   *
   * Ces enfants meurent AVANT `demarrerPont` : ils ne prennent aucun port, et
   * ce bloc peut donc passer avant le serveur principal.
   */
  const refusDeDemarrage = async (etiquette, env) => {
    const c = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_T3), ENCRE_PORT_APP: '5174', ENCRE_CACHE_DIR: dossierCache, ...env,
      },
    })
    const fin = await c.attendreLaFin(8000)
    c.tuer()
    return { etiquette, fin, stderr: c.journalErreur.join(''), stdout: c.journalSortie.join('') }
  }
  for (const [etiquette, env, attendu] of [
    ['ENCRE_JETON vide', { ENCRE_JETON: '' }, 'ENCRE_JETON'],
    ['ENCRE_JETON trop court', { ENCRE_JETON: 'abc' }, 'ENCRE_JETON'],
    ['ENCRE_JETON non hexadécimal', { ENCRE_JETON: 'x'.repeat(32) }, 'ENCRE_JETON'],
    ['ENCRE_PONT_PORT absurde', { ENCRE_JETON: JETON_BANC, ENCRE_PONT_PORT: '99999' }, 'ENCRE_PONT_PORT'],
  ]) {
    const r = await refusDeDemarrage(etiquette, env)
    j.cas(`le serveur REFUSE de démarrer sur ${etiquette}, et il dit pourquoi`,
      `code de sortie 1 · stderr nommant ${attendu} · rien sur stdout`,
      `code ${r.fin?.code} · ${r.stdout.length} octet(s) sur stdout · « ${r.stderr.trim().slice(0, 100)} »`,
      r.fin?.code === 1 && r.stderr.includes(attendu) && r.stdout.length === 0)
  }

  /**
   * ⚠️ `ENCRE_JETON` ET `ENCRE_PONT_PORT` SONT DONNÉS : sans eux, `mcp.js`
   * lirait — ou CRÉERAIT — le vrai `.encre-mcp.json` du dépôt, et le banc
   * marcherait sur le jeton de Reda. Le serveur ne touche alors à aucun
   * fichier.
   */
  const client = lancerClientMcp('node', ['serveur/mcp.js'], {
    cwd: RACINE,
    env: {
      ...process.env,
      ENCRE_PONT_PORT: String(PORT_T3), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
      ENCRE_CACHE_DIR: dossierCache,
    },
  })
  let page = null
  let fermerPage = null
  let erreursPage = []
  /**
   * ⚠️ **LES SOCKETS DES FAUX ONGLETS SONT DÉCLARÉES ICI**, et fermées dans le
   * `finally`. Fermées seulement dans le corps, une exception entre l'ouverture
   * et la fermeture les laisserait ouvertes : la boucle d'événements de Node
   * resterait tenue et le banc ne rendrait jamais la main APRÈS avoir rendu son
   * bilan — ce qu'un lecteur lit comme un blocage du sujet, pas de l'instrument.
   */
  const sockets = []
  /**
   * L'ÉTAT DU PONT **PAR LE CLIENT MCP**, jamais par un objet local (ruling
   * C4). Ce bloc n'ouvre aucun `demarrerPont` : le pont vit dans le
   * sous-processus `serveur/mcp.js`, sur le port que le banc lui a donné.
   * Lire son état par `tools/call` prouve en plus le chemin RÉEL — celui que
   * Claude Code empruntera — au lieu de court-circuiter le serveur qu'on teste.
   */
  const etatDuPont = async () => {
    const r = await client.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
    return String(r.result?.content?.[0]?.text ?? '')
  }
  /**
   * ⚠️ BOUCLE EXPLICITE, ET NON `attendre(async () => …)` : `attendre` teste
   * `predicat()` tel quel, et une promesse est TOUJOURS vraie — la première
   * écriture serait sortie au premier tour en croyant avoir attendu.
   */
  const attendreLePont = async (predicat, msMax = 8000) => {
    const t0 = Date.now()
    while (Date.now() - t0 < msMax) {
      if (predicat(await etatDuPont())) return true
      await new Promise((r) => setTimeout(r, 200))
    }
    return false
  }
  try {
    const init = await client.initialiser()
    /**
     * SABOTAGE DE L'INSTRUMENT (les quatre refus de démarrage ci-dessus) : un
     * banc qui lirait « code de sortie 1 » pour TOUTE configuration rendrait ces
     * quatre cas verts par cécité — et un serveur qui ne démarre jamais les
     * passerait tous. Le serveur PRINCIPAL, lui, a un jeton et un port valables :
     * il doit être VIVANT à cet instant.
     */
    j.cas('contre-preuve · « le serveur refuse de démarrer quoi qu’on lui donne » doit TOMBER',
      'le serveur principal, pourtant bien configuré, est déjà mort',
      `sortie ${JSON.stringify(client.sortie())}`,
      client.sortie() !== null, { contrePreuve: true })
    j.cas('le serveur MCP répond à `initialize` avec son nom et ses capacités',
      'serverInfo.name "encre-infinie" · capabilities.tools présent',
      JSON.stringify(init.result?.serverInfo ?? init),
      init.result?.serverInfo?.name === 'encre-infinie' && init.result?.capabilities?.tools !== undefined)
    j.cas('… et il annonce `tools.listChanged` — sans quoi le client n’écoute pas la notification',
      'capabilities.tools.listChanged true',
      JSON.stringify(init.result?.capabilities?.tools),
      init.result?.capabilities?.tools?.listChanged === true)

    /**
     * AVANT TOUT ONGLET. C'est l'ordre RÉEL : Claude Code lance le serveur au
     * démarrage de la session, Reda ouvre son onglet quand ça lui chante. Le
     * serveur doit donc être utile — et surtout LISIBLE — dans cet état-là,
     * jamais planter.
     */
    const listeNue = await client.demander('tools/list', {})
    const nomsNus = (listeNue.result?.tools ?? []).map((o) => o.name).sort()
    j.cas('sans onglet, `tools/list` ne rend QUE les deux outils du pont',
      'exactement encre_pont_etat et encre_pont_lien',
      JSON.stringify(nomsNus),
      JSON.stringify(nomsNus) === JSON.stringify(['encre_pont_etat', 'encre_pont_lien']))
    j.cas('… et leur description PORTE LA CAUSE : elle dit qu’aucun onglet n’est là et où l’ouvrir',
      'description contenant « aucun onglet » et « ?pont=1 »',
      `« ${String(listeNue.result?.tools?.[0]?.description ?? '').slice(-90)} »`,
      (listeNue.result?.tools ?? []).every((o) =>
        String(o.description).includes('aucun onglet') && String(o.description).includes('?pont=1')))
    const etatNu = await etatDuPont()
    j.cas('`encre_pont_etat` dit l’absence d’onglet et donne le lien à ouvrir',
      'texte contenant « Aucun onglet connecté » et « ?pont=1 »', `« ${etatNu.slice(0, 90)} »`,
      etatNu.includes('Aucun onglet connecté') && etatNu.includes('?pont=1'))
    /**
     * ⚠️ **ET IL NOMME LA SORTIE.** Ce texte passe par le masque : le lien y
     * arrive coupé à `jeton=…`. Sans le nom de l'outil qui rend le lien entier,
     * le masque fabriquerait lui-même un cul-de-sac — une adresse tronquée et
     * aucun moyen d'obtenir la bonne. Jamais d'état sans indicateur NI sortie.
     */
    j.cas('… et il NOMME l’outil qui rend le lien entier, que le masque a coupé',
      'texte contenant « encre_pont_lien » et « jeton=… »',
      `« ${etatNu.slice(-70)} »`,
      etatNu.includes('encre_pont_lien') && etatNu.includes('jeton=…'))
    /**
     * ET UN APPEL MÉTIER SANS ONGLET EST UNE ERREUR TYPÉE, PAS UN PLANTAGE.
     * C'est ce texte que le modèle lira pour savoir quoi faire ensuite : sans
     * le lien, il ne peut que réessayer en boucle.
     */
    const sansOnglet = await client.demander('tools/call', {
      name: 'dessin_chemins', arguments: { cadre: { type: 'vue' }, chemins: [{ d: 'M 0 0 L 1 1' }] },
    })
    const texteSansOnglet = String(sansOnglet.result?.content?.[0]?.text ?? '')
    j.cas('sans onglet, un appel métier revient en erreur MCP qui NOMME le geste à faire',
      'isError true · texte contenant « ?pont=1 »',
      `isError ${sansOnglet.result?.isError} · « ${texteSansOnglet.slice(0, 90)} »`,
      sansOnglet.result?.isError === true && texteSansOnglet.includes('?pont=1'))

    /**
     * **UN ONGLET QUI RÉPOND `{ ok: true }` SANS `sortie`** (violation V3 de la
     * garde). `JSON.stringify(undefined)` rend `undefined` et non `"undefined"` :
     * le contenu partait en `{ type: 'text' }` SANS champ `text`, et le SDK
     * refusait son propre résultat par un `-32602` suivi de deux kilo-octets de
     * zod. Aucune des 46 commandes réelles ne rend `undefined` — c'est pourquoi
     * ce cas passe par un FAUX onglet : `reponseValide` (`pont.js`) admet cette
     * forme par construction, donc elle est atteignable depuis le fil, et un
     * onglet est du code qu'on ne contrôle pas.
     *
     * ⚠️ IL PASSE AVANT LA VRAIE PAGE : le pont n'accepte qu'un onglet maître.
     */
    const faux = await ouvrirSocket(PORT_T3, JETON_BANC)
    sockets.push(faux)
    faux.envoyer({
      v: 1,
      type: 'onglet',
      version: '1',
      schemas: {
        'faux.vide': {
          entree: { t: 'objet', champs: {}, requis: [] },
          description: 'Une commande de banc qui ne rend rien du tout.',
          mutante: false,
          durable: false,
        },
      },
    })
    await faux.prochain()
    const listeFausse = await client.demander('tools/list', {})
    j.cas('les outils suivent l’onglet du moment : un faux onglet à UNE commande donne UN outil dérivé',
      'faux_vide présent · 3 outils en tout (2 du pont + 1 dérivé)',
      JSON.stringify((listeFausse.result?.tools ?? []).map((o) => o.name)),
      (listeFausse.result?.tools ?? []).some((o) => o.name === 'faux_vide') &&
        (listeFausse.result?.tools ?? []).length === 3)
    const appelVide = client.demander('tools/call', { name: 'faux_vide', arguments: {} })
    const demandeVide = await faux.prochain()
    faux.envoyer({ v: 1, id: demandeVide.id, reponse: { ok: true } })
    const rVide = await appelVide
    j.cas('une réponse `{ ok: true }` SANS `sortie` rend un résultat MCP VALIDE, jamais un -32602',
      'aucune erreur JSON-RPC · un contenu texte présent · « null »',
      `error ${JSON.stringify(rVide.error)} · text ${JSON.stringify(rVide.result?.content?.[0]?.text)}`,
      rVide.error === undefined && typeof rVide.result?.content?.[0]?.text === 'string' &&
        rVide.result.content[0].text === 'null')
    /**
     * SABOTAGE DE L'INSTRUMENT : un lecteur qui ne saurait pas VOIR une erreur
     * JSON-RPC rendrait le cas ci-dessus vert quoi qu'il arrive. On lui donne
     * une requête que le serveur ne connaît pas : il DOIT voir l'erreur.
     */
    const methodeInconnue = await client.demander('encre/nexistepas', {})
    j.cas('contre-preuve · « le banc ne voit jamais une erreur JSON-RPC » doit TOMBER',
      'aucune erreur sur une méthode que le serveur ne connaît pas',
      JSON.stringify(methodeInconnue.error ?? null),
      methodeInconnue.error === undefined, { contrePreuve: true })
    const etatVersionNormale = await etatDuPont()
    faux.sock.close()
    const fauxParti = await attendreLePont((t) => t.includes('Aucun onglet connecté'))
    j.cas('prémisse · le faux onglet est bien parti — la place est libre pour la suite',
      'encre_pont_etat redit « Aucun onglet connecté »',
      `« ${(await etatDuPont()).slice(0, 60)} »`, fauxParti)

    /**
     * **UNE VERSION DE FAÇADE DE 1 Mio N'INONDE PAS `stdout`.** Le pont
     * stockait `String(m.version ?? '')` sans borne, et `serveur/mcp.js` réécrit
     * cette valeur à chaque `encre_pont_etat` — sur le transport JSON-RPC
     * lui-même. Borner sa seule JOURNALISATION (round 2) ne suffisait pas : ce
     * qui voyage, c'est la valeur STOCKÉE, et elle voyage vers le client. Le
     * masque du jeton ne la couvre pas non plus, il ne cherche que le jeton.
     */
    const versionEnorme = 'v'.repeat(1024 * 1024)
    const bavard = await ouvrirSocket(PORT_T3, JETON_BANC)
    sockets.push(bavard)
    bavard.envoyer({ v: 1, type: 'onglet', version: versionEnorme, schemas: {} })
    await bavard.prochain()
    const etatBavard = await etatDuPont()
    j.cas('un onglet annonçant une version de 1 Mio ne fait pas déborder `encre_pont_etat`',
      'réponse sous 1 ko, et elle nomme quand même la façade',
      `${Buffer.byteLength(etatBavard)} octets · « ${etatBavard.slice(0, 90)} »`,
      Buffer.byteLength(etatBavard) < 1024 && etatBavard.includes('façade v'))
    /**
     * SABOTAGE DE L'INSTRUMENT : une borne qui couperait TOUTE version rendrait
     * le cas ci-dessus vert par cécité, et `infosOnglet()` mentirait à la T4.
     * On relit l'état pris pendant que le faux onglet annonçait `'1'` : la
     * version doit y être ENTIÈRE.
     */
    j.cas('contre-preuve · « la borne coupe même une version normale » doit TOMBER',
      'version « 1 » absente de l’état pris sur un onglet qui l’annonçait pourtant',
      `« ${etatVersionNormale.slice(0, 70)} »`,
      !etatVersionNormale.includes('façade v1,'), { contrePreuve: true })
    bavard.sock.close()
    const bavardParti = await attendreLePont((t) => t.includes('Aucun onglet connecté'))
    j.cas('prémisse · l’onglet bavard est parti — la place est libre pour la suite',
      'encre_pont_etat redit « Aucun onglet connecté »',
      `« ${(await etatDuPont()).slice(0, 60)} »`, bavardParti)

    /**
     * **UNE 10ᵉ VARIANTE DE `Schema` FAIT JETER, ET C'EST LE CŒUR D'`outils.js`.**
     *
     * ⚠️ Le brief l'appelle ainsi, et c'était pourtant le seul comportement du
     * fichier qu'aucun cas ne mesurait : un refactor qui remplacerait le `throw`
     * par un `return {}` permissif passerait tous les bancs au vert, et le
     * modèle recevrait un schéma MUET qu'il remplirait au hasard. La panne se
     * déplacerait alors du serveur vers le dessin, où plus personne ne la relie
     * à sa cause. On envoie donc une variante que `src/api/schema.ts` ne connaît
     * pas, et on exige une erreur QUI NOMME LE FICHIER À MODIFIER.
     */
    const licorne = await ouvrirSocket(PORT_T3, JETON_BANC)
    sockets.push(licorne)
    licorne.envoyer({
      v: 1,
      type: 'onglet',
      version: '1',
      schemas: {
        'faux.licorne': {
          entree: { t: 'licorne', crins: 7 },
          description: 'Une variante que le convertisseur ne connaît pas.',
          mutante: false,
          durable: false,
        },
      },
    })
    await licorne.prochain()
    /**
     * ⚠️ **CE CAS A CHANGÉ DE CONTRAT AVEC LA T5 (Important n°2 de la revue
     * T4), ET LA PREUVE QU'IL PORTAIT N'EST PAS PERDUE.** Il exigeait un
     * `-32603` nommant `serveur/outils.js`. Depuis que le cache existe, ce
     * verdict était devenu le mauvais : les schémas de CET onglet ont déjà été
     * refusés au handshake, un cache SAIN est en réserve (les faux onglets
     * ci-dessus l'ont écrit), et rendre une erreur de protocole ferait perdre
     * la liste ENTIÈRE là où il ne fallait perdre que le neuf.
     *
     * La branche « aucun cache en réserve », elle, jette toujours, et c'est
     * elle qui NOMME le fichier à corriger : elle est éprouvée sur un serveur
     * FROID dans le bloc T5, parce qu'ici la prémisse « pas de cache » est
     * fausse (leçon n°95 — un cas déplacé, jamais retiré en silence).
     */
    const listeLicorne = await client.demander('tools/list', {})
    const nomsLicorne = (listeLicorne.result?.tools ?? []).map((o) => o.name)
    j.cas('une variante de schéma INCONNUE ne fait pas perdre la liste — le cache sain est servi',
      'aucune erreur JSON-RPC · les outils du cache, pas celui de la licorne',
      `${nomsLicorne.length} outils · erreur ${JSON.stringify(listeLicorne.error ?? null)}`,
      listeLicorne.error === undefined && nomsLicorne.length > 2 && !nomsLicorne.includes('faux_licorne'))
    j.cas('… et le journal NOMME la dégradation, sans quoi personne ne saurait que la liste a vieilli',
      'stderr citant « schémas non traduisibles » et « viendront du cache »',
      `traduisibles ${client.journalErreur.join('').includes('non traduisibles')} · ` +
        `cache ${client.journalErreur.join('').includes('viendront du cache')}`,
      client.journalErreur.join('').includes('non traduisibles') &&
        client.journalErreur.join('').includes('viendront du cache'))
    const vivantApresLicorne = await client.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
    j.cas('… et le serveur SURVIT : il dégrade la liste, il ne meurt pas',
      'encre_pont_etat répond encore',
      `« ${String(vivantApresLicorne.result?.content?.[0]?.text ?? '').slice(0, 50)} »`,
      String(vivantApresLicorne.result?.content?.[0]?.text ?? '').includes('Onglet connecté'))
    /**
     * SABOTAGE DE L'INSTRUMENT : un serveur qui annoncerait une dégradation à
     * CHAQUE handshake rendrait le cas ci-dessus vert sans rien prouver. On
     * compare donc au nombre d'onglets réellement accrédités : le premier faux
     * onglet du bloc annonçait une variante CONNUE, et rien ne s'est dégradé à
     * son arrivée.
     *
     * ⚠️ **ET C'EST LUI QUI A ATTRAPÉ LA PHRASE FAUSSE.** Le premier jet
     * comptait « plus d'une annonce », en croyant qu'un seul onglet pouvait la
     * déclencher : il y en avait deux — la licorne ET l'onglet « bavard », qui
     * n'annonce AUCUNE commande. Le message prescrivait alors « mets à jour
     * serveur/outils.js » à un onglet vide, où ce fichier n'est pour rien.
     */
    const degradations = (client.journalErreur.join('').match(/viendront du cache/g) ?? []).length
    const ongletsVus = (client.journalErreur.join('').match(/onglet connecté/g) ?? []).length
    j.cas('contre-preuve · « le serveur annonce une dégradation à chaque onglet » doit TOMBER',
      'autant de dégradations annoncées que d’onglets accrédités',
      `${degradations} dégradation(s) pour ${ongletsVus} onglet(s) accrédité(s) · ` +
        `faux onglet connu : ${(listeFausse.result?.tools ?? []).length} outils`,
      ongletsVus > 0 && degradations >= ongletsVus, { contrePreuve: true })
    licorne.sock.close()
    const licornePartie = await attendreLePont((t) => t.includes('Aucun onglet connecté'))
    j.cas('prémisse · l’onglet à la licorne est parti — la place est libre pour la vraie page',
      'encre_pont_etat redit « Aucun onglet connecté »',
      `« ${(await etatDuPont()).slice(0, 60)} »`, licornePartie)

    /**
     * L'ONGLET ARRIVE APRÈS LE SERVEUR, et c'est l'ordre réel.
     */
    const notifsAvantPage = client.notifications
      .filter((n) => n.method === 'notifications/tools/list_changed').length
    const ouverture = await ouvrir({
      base: 'http://localhost:5174',
      query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T3}`,
    })
    page = ouverture.page
    fermerPage = ouverture.fermer
    erreursPage = ouverture.erreurs
    const branche = await attendreLePont((t) => t.includes('Onglet connecté'))
    j.cas('l’onglet se branche seul, et le CLIENT MCP le voit par `encre_pont_etat`',
      'texte « Onglet connecté — façade v1, N commandes » en moins de 8 s',
      `« ${(await etatDuPont()).slice(0, 90)} »`, branche)

    /**
     * LA NOTIFICATION `tools/list_changed` À LA TRANSITION absence → présence
     * (ruling C2). Sans elle, un client qui a listé les outils AVANT l'onglet
     * garde pour toujours une liste de deux entrées : les outils existeraient
     * sans que personne ne le sache.
     */
    const compterListChanged = () => client.notifications
      .filter((n) => n.method === 'notifications/tools/list_changed').length
    let vueListChanged = false
    for (let k = 0; k < 40 && !vueListChanged; k++) {
      vueListChanged = compterListChanged() > notifsAvantPage
      if (!vueListChanged) await new Promise((r) => setTimeout(r, 100))
    }
    j.cas('la connexion de l’onglet notifie `tools/list_changed` au client',
      'une notification DE PLUS qu’avant l’ouverture de la page',
      `${notifsAvantPage} → ${compterListChanged()}`,
      vueListChanged)

    const liste = await client.demander('tools/list', {})
    const outils = liste.result?.tools ?? []
    const schemas = await page.evaluate(() => Object.keys(window.encre.schemas()))
    /**
     * LA LISTE DES OUTILS **EST** LA LISTE DES COMMANDES. Pas « contient »,
     * pas « à peu près » : l'égalité des deux ensembles, plus les deux outils
     * du pont qui, eux, ne décrivent aucune commande. Un test par cardinal
     * laisserait passer une commande absente compensée par un outil inventé
     * (leçon n°103 — par ensembles, jamais par comptes).
     */
    const nomsAttendus = new Set(schemas.map((c) => c.replaceAll('.', '_')))
    const nomsRendus = new Set(outils.map((o) => o.name).filter((n) => !n.startsWith('encre_pont_')))
    const manquants = [...nomsAttendus].filter((n) => !nomsRendus.has(n))
    const enTrop = [...nomsRendus].filter((n) => !nomsAttendus.has(n))
    j.cas('un outil MCP par commande de l’API, ni plus ni moins',
      `${nomsAttendus.size} outils dérivés · 0 manquant · 0 en trop`,
      `${nomsRendus.size} rendus · manquants ${JSON.stringify(manquants)} · en trop ${JSON.stringify(enTrop)}`,
      manquants.length === 0 && enTrop.length === 0 && nomsAttendus.size === schemas.length)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : la comparaison par ensembles
     * doit savoir VOIR un manquant. On lui retire un nom des outils rendus —
     * si elle rendait « 0 manquant » quoi qu'il arrive, le cas ci-dessus
     * serait vert par cécité (leçon n°104).
     */
    const ampute = new Set(nomsRendus)
    ampute.delete('dessin_chemins')
    j.cas('contre-preuve · « la comparaison par ensembles ne voit jamais un manquant » doit TOMBER',
      '0 manquant sur une liste pourtant amputée de dessin_chemins',
      `${[...nomsAttendus].filter((n) => !ampute.has(n)).length} manquant(s)`,
      [...nomsAttendus].filter((n) => !ampute.has(n)).length === 0, { contrePreuve: true })

    j.cas('les seuls outils NON dérivés sont ceux du pont, et ils se nomment',
      'exactement encre_pont_lien et encre_pont_etat',
      JSON.stringify(outils.map((o) => o.name).filter((n) => n.startsWith('encre_pont_'))),
      JSON.stringify(outils.map((o) => o.name).filter((n) => n.startsWith('encre_pont_')).sort()) ===
        JSON.stringify(['encre_pont_etat', 'encre_pont_lien']))

    const chemins = outils.find((o) => o.name === 'dessin_chemins')
    const descriptionApi = await page.evaluate(() => window.encre.aide('dessin.chemins'))
    j.cas('la description d’un outil est CELLE de l’API, pas une seconde écriture',
      'la description de l’API est contenue dans celle de l’outil',
      `« ${String(chemins?.description).slice(0, 60)}… »`,
      typeof chemins?.description === 'string' && chemins.description.includes(descriptionApi))

    j.cas('le schéma d’entrée d’un outil est un JSON Schema FERMÉ',
      'type "object" · additionalProperties false · « chemins » requis',
      JSON.stringify({
        t: chemins?.inputSchema?.type,
        ap: chemins?.inputSchema?.additionalProperties,
        req: chemins?.inputSchema?.required,
      }),
      chemins?.inputSchema?.type === 'object' &&
        chemins?.inputSchema?.additionalProperties === false &&
        (chemins?.inputSchema?.required ?? []).includes('chemins'))
    /**
     * LES NEUF VARIANTES SONT TRADUITES, ET ON LE MESURE SUR LES ARBRES RENDUS
     * plutôt que sur une liste recopiée. `pression` et `point` sont les deux
     * que rien d'autre ne produit : leur absence dirait qu'un `default:` muet
     * s'est glissé quelque part.
     */
    const tousLesSchemas = JSON.stringify(outils.map((o) => o.inputSchema))
    j.cas('les variantes maison `pression` et `point` sont bien traduites, pas rendues muettes',
      'les deux descriptions caractéristiques présentes dans les schémas rendus',
      `pression ${tousLesSchemas.includes('un profil nommé')} · point ${tousLesSchemas.includes('Un point [x, y]')}`,
      tousLesSchemas.includes('un profil nommé') && tousLesSchemas.includes('Un point [x, y]'))

    /**
     * LES ANNOTATIONS DISENT CE QUE ⌘Z RATTRAPE (ruling C15). `mutante` et
     * `durable` sont INDÉPENDANTS : `dessin.chemins` change le document et se
     * défait ; `style.definir` ne pousse aucun pas d'annulation mais écrit sur
     * le disque. Un client MCP décide de demander confirmation sur ces deux
     * drapeaux-là — les confondre ferait passer une écriture définitive pour
     * un trait qu'on efface.
     */
    const fiches = await page.evaluate(() => {
      const s = window.encre.schemas()
      return {
        chemins: { mutante: s['dessin.chemins'].mutante, durable: s['dessin.chemins'].durable },
        style: { mutante: s['style.definir'].mutante, durable: s['style.definir'].durable },
        version: { mutante: s['api.version'].mutante, durable: s['api.version'].durable },
      }
    })
    j.cas('prémisse · les trois fiches témoins portent bien les trois combinaisons attendues',
      'chemins mutante non durable · style durable non mutante · version ni l’un ni l’autre',
      JSON.stringify(fiches),
      fiches.chemins.mutante === true && fiches.chemins.durable === false &&
        fiches.style.mutante === false && fiches.style.durable === true &&
        fiches.version.mutante === false && fiches.version.durable === false)
    const annot = (nom) => outils.find((o) => o.name === nom)?.annotations
    j.cas('une commande NI mutante NI durable est annoncée en lecture seule',
      'api_version · readOnlyHint true · destructiveHint false',
      JSON.stringify(annot('api_version')),
      annot('api_version')?.readOnlyHint === true && annot('api_version')?.destructiveHint === false)
    j.cas('une commande MUTANTE que ⌘Z défait n’est ni lecture seule ni destructrice',
      'dessin_chemins · readOnlyHint false · destructiveHint false',
      JSON.stringify(annot('dessin_chemins')),
      annot('dessin_chemins')?.readOnlyHint === false && annot('dessin_chemins')?.destructiveHint === false)
    const outilStyle = outils.find((o) => o.name === 'style_definir')
    j.cas('une commande DURABLE est annoncée destructrice, et sa description le DIT',
      `style_definir · destructiveHint true · description portant « ${MENTION_DURABLE.trim()} »`,
      `${JSON.stringify(outilStyle?.annotations)} · « …${String(outilStyle?.description).slice(-60)} »`,
      outilStyle?.annotations?.destructiveHint === true &&
        outilStyle?.annotations?.readOnlyHint === false &&
        String(outilStyle?.description).endsWith(MENTION_DURABLE))
    /**
     * SABOTAGE DE L'INSTRUMENT : un générateur qui poserait `destructiveHint`
     * sur TOUT rendrait le cas ci-dessus vert par cécité. On le relit sur la
     * commande qui, elle, se défait.
     */
    j.cas('contre-preuve · « destructiveHint est posé sur tous les outils » doit TOMBER',
      'destructiveHint true sur dessin_chemins, que ⌘Z défait pourtant',
      `${annot('dessin_chemins')?.destructiveHint}`,
      annot('dessin_chemins')?.destructiveHint === true, { contrePreuve: true })

    /**
     * L'ALLER-RETOUR COMPLET : le modèle appelle, l'encre arrive. La vérité
     * est `strokes[]` (leçon n°48), et la réponse MCP porte l'`opId` que
     * `⌘Z` défera.
     */
    const avant = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    const appel = await client.demander('tools/call', {
      name: 'dessin_chemins',
      arguments: {
        cadre: { type: 'vue' },
        chemins: [{ d: 'M 150 150 C 400 50 600 450 850 350', brosse: 'tech', taille: 9, couleur: '#20a060' }],
      },
    })
    await frame(page, 4)
    const apres = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('un `tools/call` du client MCP pose vraiment de l’encre dans le document',
      'isError absent · un trait vivant de plus',
      `isError ${appel.result?.isError} · ${avant} → ${apres}`,
      appel.result?.isError !== true && apres === avant + 1)
    /**
     * SABOTAGE DE L'INSTRUMENT : un compteur qui rendrait toujours la même
     * valeur ferait passer le cas ci-dessus le jour où plus rien n'est posé.
     * On lui redemande le compte SANS rien avoir envoyé entre-temps : il doit
     * être stable, donc capable de distinguer « +1 » de « inchangé ».
     */
    const reCompte = await page.evaluate(() => window.__encre.strokes.filter((s) => !s.deleted).length)
    j.cas('contre-preuve · « le compteur de traits monte tout seul » doit TOMBER',
      'un trait de plus sans avoir rien envoyé', `${apres} → ${reCompte}`,
      reCompte === apres + 1, { contrePreuve: true })

    /**
     * UN REFUS DE LA FAÇADE EST UN REFUS MCP **LISIBLE**, pas une exception de
     * transport. `isError: true` avec le message français de la façade : c'est
     * ce que le modèle doit lire pour se corriger tout seul.
     */
    const refus = await client.demander('tools/call', {
      name: 'session_rythme', arguments: { rythme: 'galop' },
    })
    const texteRefus = String(refus.result?.content?.[0]?.text ?? '')
    j.cas('une entrée invalide revient en erreur MCP portant le message de la façade',
      'isError true · texte contenant « galop » et les valeurs acceptées',
      `isError ${refus.result?.isError} · « ${texteRefus.slice(0, 90)} »`,
      refus.result?.isError === true && texteRefus.includes('galop') && texteRefus.includes('instant'))

    const inconnu = await client.demander('tools/call', { name: 'dessin_licorne', arguments: {} })
    j.cas('un outil INCONNU rend une erreur MCP propre, jamais un plantage',
      'erreur JSON-RPC ou isError, et le serveur vit toujours',
      JSON.stringify(inconnu.error ?? inconnu.result?.isError),
      inconnu.error !== undefined || inconnu.result?.isError === true)
    const encoreVivant = await client.demander('tools/list', {})
    j.cas('prémisse · le serveur a survécu à l’outil inconnu',
      'tools/list répond encore', `${encoreVivant.result?.tools?.length} outils`,
      (encoreVivant.result?.tools?.length ?? 0) > 5)

    /**
     * LA PANNE N°1 DES SERVEURS MCP STDIO : un `console.log` égaré. Le client
     * du banc garde les lignes de `stdout` qu'il n'a pas su lire ; il doit
     * n'y en avoir AUCUNE.
     */
    const sales = client.notifications.filter((n) => n.method === '__stdout_sale__')
    j.cas('rien d’autre que du JSON-RPC n’est écrit sur stdout',
      '0 ligne non-JSON', `${sales.length} · ${JSON.stringify(sales.slice(0, 2))}`,
      sales.length === 0)
    j.cas('prémisse · le serveur a bien parlé sur stderr (le journal existe)',
      'au moins une ligne de journal sur stderr',
      `${client.journalErreur.length} morceau(x)`, client.journalErreur.length > 0)
    j.cas('… et le jeton d’appairage n’est PAS recopié dans le journal (ruling C7)',
      'aucune occurrence du jeton sur stderr',
      `${client.journalErreur.join('').includes(JETON_BANC) ? 'jeton trouvé' : 'jeton absent'}`,
      !client.journalErreur.join('').includes(JETON_BANC))
    /**
     * SABOTAGE DE L'INSTRUMENT, ET UN VRAI. On lance un SECOND processus qui
     * écrit délibérément une ligne non-JSON sur son `stdout`, et on le lit avec
     * le MÊME client. Si le détecteur ne l'attrapait pas, le cas ci-dessus
     * serait vert par cécité et non par propreté (leçon n°104 : une
     * contre-preuve doit saboter l'instrument, pas redire le défaut).
     */
    const sale = lancerClientMcp('node', ['-e', 'console.log("bonjour, je salis stdout"); setTimeout(() => {}, 2000)'])
    await new Promise((r) => setTimeout(r, 600))
    const vues = sale.notifications.filter((n) => n.method === '__stdout_sale__')
    sale.arreter()
    j.cas('contre-preuve · « le banc ne verrait pas une ligne sale » doit TOMBER',
      '0 ligne sale détectée sur un processus qui en écrit une',
      `${vues.length} ligne(s) détectée(s) : ${JSON.stringify(vues.map((v) => v.params.ligne))}`,
      vues.length === 0, { contrePreuve: true })

    /**
     * **LE JETON NE SORT PAS SUR `stdout`** (violation V1 de la garde), et la
     * sonde porte sur les OCTETS BRUTS, pas sur les trames. Le secret partait
     * dans la description des deux outils du pont : du JSON parfaitement
     * valide, qu'aucun détecteur de « ligne sale » ne pouvait voir passer — et
     * qui atterrit dans le contexte du modèle ET dans le cache de définitions
     * d'outils du client, deux endroits qui survivent à la session.
     *
     * ⚠️ CE CAS DOIT PASSER **AVANT** `encre_pont_lien` : cet outil-là a le
     * droit de le rendre, et c'est le seul.
     */
    const stdoutAvantLien = client.journalSortie.join('')
    j.cas('le jeton d’appairage n’apparaît JAMAIS sur stdout (descriptions, états, erreurs)',
      'aucune occurrence du jeton dans tout ce que le serveur a écrit sur stdout',
      `${stdoutAvantLien.length} octets écrits · jeton ${stdoutAvantLien.includes(JETON_BANC) ? 'TROUVÉ' : 'absent'}`,
      !stdoutAvantLien.includes(JETON_BANC))
    j.cas('… et le masque laisse quand même lire l’adresse : le lien est là, coupé au jeton',
      'stdout contenant « ?pont=1 » et « jeton=… »',
      `pont=1 ${stdoutAvantLien.includes('?pont=1')} · masque ${stdoutAvantLien.includes('jeton=…')}`,
      stdoutAvantLien.includes('?pont=1') && stdoutAvantLien.includes('jeton=…'))

    const lien = await client.demander('tools/call', { name: 'encre_pont_lien', arguments: {} })
    const texteLien = String(lien.result?.content?.[0]?.text ?? '')
    j.cas('`encre_pont_lien` rend une URL d’appairage complète et ouvrable',
      'contient http://localhost: et ?pont=1&jeton=',
      `« ${texteLien.slice(0, 90)} »`,
      texteLien.includes('?pont=1') && texteLien.includes('jeton='))
    /**
     * SABOTAGE DE L'INSTRUMENT : une sonde qui ne saurait pas RECONNAÎTRE le
     * jeton dans un flux d'octets rendrait le cas ci-dessus vert par cécité,
     * y compris le jour où le masque sauterait. `encre_pont_lien` vient de le
     * rendre en clair, à dessein : elle DOIT le voir maintenant.
     */
    const stdoutApresLien = client.journalSortie.join('')
    j.cas('contre-preuve · « la sonde de jeton sur stdout ne voit jamais rien » doit TOMBER',
      'jeton absent de stdout alors qu’encre_pont_lien vient de le rendre en clair',
      `jeton ${stdoutApresLien.includes(JETON_BANC) ? 'TROUVÉ' : 'absent'} dans ${stdoutApresLien.length} octets`,
      !stdoutApresLien.includes(JETON_BANC), { contrePreuve: true })

    /**
     * **LE MODE DÉGRADÉ DIT SA CAUSE SUR LE CHEMIN MÉTIER AUSSI** (violation V2
     * de la garde, ruling C3). Un SECOND serveur MCP sur le même port — deux
     * sessions de Claude Code ouvertes sur le même dépôt, ce qui n'a rien
     * d'exotique — ne peut pas écouter. Conseiller d'ouvrir le lien
     * d'appairage serait alors juste et inutile : aucun onglet ne se connectera
     * à un pont qui n'écoute pas. `tools/list` le disait déjà ; `tools/call`
     * non, parce qu'il testait l'absence d'onglet AVANT la panne.
     */
    const boiteux = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_T3), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierCache,
      },
    })
    let texteBoiteux = ''
    try {
      await boiteux.initialiser()
      for (let k = 0; k < 40; k++) {
        const r = await boiteux.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
        texteBoiteux = String(r.result?.content?.[0]?.text ?? '')
        if (texteBoiteux.includes('n’écoute pas')) break
        await new Promise((r2) => setTimeout(r2, 200))
      }
      j.cas('prémisse · un SECOND serveur sur le même port ne peut pas écouter, et il le sait',
        `encre_pont_etat disant « n’écoute pas » et nommant le port ${PORT_T3}`,
        `« ${texteBoiteux.slice(0, 110)} »`,
        texteBoiteux.includes('n’écoute pas') && texteBoiteux.includes(String(PORT_T3)))
      const metierBoiteux = await boiteux.demander('tools/call', {
        name: 'dessin_chemins',
        arguments: { cadre: { type: 'vue' }, chemins: [{ d: 'M 0 0 L 1 1' }] },
      })
      const texteMetier = String(metierBoiteux.result?.content?.[0]?.text ?? '')
      j.cas('en mode dégradé, un appel MÉTIER rend la panne qui nomme le port — pas « ouvre ce lien »',
        `isError true · texte nommant le port ${PORT_T3} · sans « Ouvre le lien d’appairage »`,
        `isError ${metierBoiteux.result?.isError} · « ${texteMetier.slice(0, 110)} »`,
        metierBoiteux.result?.isError === true && texteMetier.includes(String(PORT_T3)) &&
          !texteMetier.includes('Ouvre le lien d’appairage'))
      /**
       * **ET `encre_pont_lien` NE REND PAS DE LIEN NON PLUS.** C'était la seule
       * porte qui se taisait sur la panne — et son lien n'est pas seulement
       * inutile, il est TROMPEUR : le port est tenu par un autre serveur MCP
       * d'Encre Infinie, qui lit le même `.encre-mcp.json`, donc le même jeton.
       * Un onglet ouvert sur ce lien s'appairerait à L'AUTRE serveur pendant que
       * celui-ci continuerait de dire « aucun onglet connecté ». Le piège est
       * exact : les trois autres messages envoient le modèle appeler cet
       * outil-là.
       */
      const lienBoiteux = await boiteux.demander('tools/call', { name: 'encre_pont_lien', arguments: {} })
      const texteLienBoiteux = String(lienBoiteux.result?.content?.[0]?.text ?? '')
      j.cas('en mode dégradé, `encre_pont_lien` rend la PANNE et surtout pas un lien trompeur',
        `isError true · nommant le port ${PORT_T3} · sans « ?pont=1 »`,
        `isError ${lienBoiteux.result?.isError} · « ${texteLienBoiteux.slice(0, 110)} »`,
        lienBoiteux.result?.isError === true && texteLienBoiteux.includes(String(PORT_T3)) &&
          !texteLienBoiteux.includes('?pont=1'))
      /**
       * SABOTAGE DE L'INSTRUMENT : un lecteur qui verrait une panne PARTOUT
       * rendrait les cas ci-dessus verts même sur un serveur en pleine santé. On
       * le rejoue sur le PREMIER client, dont le pont écoute et porte un onglet.
       */
      const etatSain = await etatDuPont()
      j.cas('contre-preuve · « le banc lit une panne sur n’importe quel serveur » doit TOMBER',
        'panne annoncée par le serveur SAIN, qui porte pourtant un onglet',
        `« ${etatSain.slice(0, 70)} »`,
        etatSain.includes('n’écoute pas'), { contrePreuve: true })
    } finally {
      boiteux.arreter()
      await boiteux.attendreLaFin(4000)
      boiteux.tuer()
    }

    j.cas('page saine', '0 erreur JS remontée',
      erreursPage.length === 0 ? '0' : erreursPage.join(' | '), erreursPage.length === 0)

    /* ─────────── T4 — l’image au modèle, et la liste qui survit ─────────── */

    /**
     * LE MODÈLE DOIT **VOIR**, pas lire une chaîne. Une capture rendue en texte
     * base64 coûte les mêmes tokens et ne montre rien : c'est exactement le
     * canal que ce sous-projet existe pour ouvrir.
     */
    const capture = await client.demander('tools/call', {
      name: 'vision_capturer',
      arguments: { cadre: { type: 'vue' }, largeurPx: 320, fond: true, format: 'png' },
    })
    const contenus = capture.result?.content ?? []
    const image = contenus.find((c) => c.type === 'image')
    j.cas('une capture revient en contenu IMAGE MCP, pas en texte base64',
      'un contenu type "image" · mimeType "image/png" · data sans préfixe data:',
      `types ${JSON.stringify(contenus.map((c) => c.type))} · mime ${image?.mimeType} · ` +
        `débute par « ${String(image?.data).slice(0, 12)} »`,
      image !== undefined && image.mimeType === 'image/png' &&
        typeof image.data === 'string' && !image.data.startsWith('data:'))
    j.cas('contre-preuve · « le préfixe data: est resté dans les octets » doit TOMBER',
      'data commence par "data:image"', String(image?.data).slice(0, 12),
      String(image?.data).startsWith('data:'), { contrePreuve: true })

    /**
     * ⚠️ L'IMAGE SEULE NE SUFFIT PAS : le modèle a besoin du CADRE qu'il vient
     * de regarder pour y dessiner ensuite. Le texte qui accompagne l'image porte
     * les mêmes chiffres que la sortie de la façade.
     */
    const legende = contenus.find((c) => c.type === 'text')
    j.cas('l’image est accompagnée du cadre et de ses dimensions',
      'un contenu texte citant largeur, hauteur et le cadre',
      `« ${String(legende?.text).slice(0, 120)} »`,
      typeof legende?.text === 'string' && legende.text.includes('320') && legende.text.includes('cadre'))
    /**
     * SABOTAGE DE L'INSTRUMENT : un lecteur qui trouverait « cadre » dans
     * n'importe quel texte rendrait le cas ci-dessus vert par cécité. On le
     * rejoue sur la légende d'un appel qui, lui, ne capture rien.
     */
    const texteRefusVide = String(refus.result?.content?.[0]?.text ?? '')
    j.cas('contre-preuve · « la sonde de légende voit un cadre partout » doit TOMBER',
      'largeur et cadre trouvés dans le texte d’un refus de la façade',
      `« ${texteRefusVide.slice(0, 60)} »`,
      texteRefusVide.includes('320') && texteRefusVide.includes('cadre'), { contrePreuve: true })

    /**
     * LES DONNÉES DE L'IMAGE SONT DU BASE64 **VALIDE ET DÉCODABLE**, et on le
     * prouve en le décodant : une chaîne tronquée par un plafond passerait tous
     * les tests de forme ci-dessus (leçon n°139 — une preuve satisfaite par le
     * défaut ne prouve rien).
     */
    const octets = Buffer.from(String(image?.data ?? ''), 'base64')
    const estPng = octets.length > 8 && octets[0] === 0x89 && octets[1] === 0x50 &&
      octets[2] === 0x4e && octets[3] === 0x47
    j.cas('les octets décodés sont un VRAI PNG (signature en tête)',
      'signature 89 50 4E 47 · plus de 1 ko',
      `${octets.length} octets · ${[...octets.slice(0, 4)].map((n) => n.toString(16)).join(' ')}`,
      estPng && octets.length > 1024)

    /**
     * CE QUE LE SERVEUR FAIT D'UNE SORTIE QU'IL N'A PAS CHOISIE.
     *
     * ⚠️ **UN SERVEUR À NOUS, AVEC UN FAUX ONGLET À NOUS**, et surtout pas le
     * serveur principal : dicter des sorties par le pont de la vraie page
     * écraserait son cache de schémas, et les cas suivants mesureraient alors
     * autre chose que ce qu'ils annoncent. Ce harnais laisse le banc rendre
     * N'IMPORTE QUELLE sortie au vrai `serveur/mcp.js` — c'est la seule façon
     * d'atteindre les formes qu'aucune commande de la façade ne produit
     * aujourd'hui, et qu'un onglet est pourtant libre d'envoyer.
     */
    const PORT_FORMES = PORT_T4 + 12
    const clientFormes = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_FORMES), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: jetable('encre-mcp-formes-'),
      },
    })
    let sortieRendue = async () => null
    try {
      await clientFormes.initialiser()
      const ongletFormes = await ouvrirSocket(PORT_FORMES, JETON_BANC)
      sockets.push(ongletFormes)
      ongletFormes.envoyer({
        v: 1,
        type: 'onglet',
        version: '1',
        schemas: {
          'faux.image': {
            entree: { t: 'objet', champs: {}, requis: [] },
            description: 'Rend au serveur la sortie que le banc lui dicte.',
            mutante: false,
            durable: false,
          },
        },
      })
      await ongletFormes.prochain()
      sortieRendue = async (sortie) => {
        const appel = clientFormes.demander('tools/call', { name: 'faux_image', arguments: {} })
        const demande = await ongletFormes.prochain()
        ongletFormes.envoyer({ v: 1, id: demande.id, reponse: { ok: true, sortie } })
        return await appel
      }

      /**
       * **UN CONTENU `image` DOIT PORTER UN TYPE D'IMAGE.** Une URL de données
       * en `text/html` partait en `{ type: 'image', mimeType: 'text/html' }` :
       * le serveur affirmait au modèle la nature de ce qu'il lui montrait sans
       * l'avoir regardée. Ce qui n'est pas une image repart en texte.
       */
      const html = await sortieRendue({ image: 'data:text/html;base64,PGgxPmJvbmpvdXI8L2gxPg==', largeur: 7 })
      const typesHtml = (html.result?.content ?? []).map((c) => c.type)
      j.cas('une URL de données en `text/html` ne devient JAMAIS un contenu image',
        'aucun contenu de type "image" · la sortie repart en texte',
        `types ${JSON.stringify(typesHtml)}`,
        typesHtml.length > 0 && !typesHtml.includes('image'))

      /**
       * ⚠️ **ET UN TYPE ABSENT NE S'INVENTE PAS.** `data:;base64,…` n'annonce
       * aucun type ; le serveur lui attribuait `image/png` d'autorité. La RFC
       * 2397 dit `text/plain` — donc pas une image, donc du texte.
       */
      const sansType = await sortieRendue({ image: 'data:;base64,QUJD', largeur: 7 })
      const typesSansType = (sansType.result?.content ?? []).map((c) => c.type)
      j.cas('une URL de données SANS type n’est pas décrétée image/png',
        'aucun contenu de type "image"',
        `types ${JSON.stringify(typesSansType)}`,
        typesSansType.length > 0 && !typesSansType.includes('image'))

      /**
       * **UN BASE64 INVALIDE NE DOIT PAS FAIRE REJETER LE RÉSULTAT ENTIER.** Le
       * SDK valide `data` contre son `Base64Schema` : une chaîne bancale rendait
       * un `-32602` suivi de zod, le modèle perdait l'image ET la légende, et
       * ne lisait aucune phrase française. On vérifie avant de promettre.
       */
      const bancal = await sortieRendue({ image: 'data:image/png;base64,!!!pas du base64!!!', largeur: 7, cadre: 'vue' })
      const texteBancal = String(bancal.result?.content?.[0]?.text ?? '')
      j.cas('un base64 invalide rend un TEXTE qui le dit, jamais un -32602 du SDK',
        'aucune erreur JSON-RPC · un contenu texte nommant le problème · le reste de la sortie conservé',
        `erreur ${JSON.stringify(bancal.error ?? null)} · « ${texteBancal.slice(0, 110)} »`,
        bancal.error === undefined && (bancal.result?.content ?? []).every((c) => c.type === 'text') &&
          texteBancal.includes('base64') && texteBancal.includes('cadre'))

      /**
       * SABOTAGE DE L'INSTRUMENT (ruling C10) : une sonde qui ne verrait JAMAIS
       * de contenu `image` rendrait les trois cas ci-dessus verts par cécité, y
       * compris le jour où le tri sauterait. On lui donne les octets du PNG que
       * la vraie capture vient de rendre, annoncés en `image/png` : elle DOIT
       * voir une image cette fois.
       */
      const vraiPng = await sortieRendue({ image: `data:image/png;base64,${image?.data}`, largeur: 320 })
      const typesVraiPng = (vraiPng.result?.content ?? []).map((c) => c.type)
      j.cas('contre-preuve · « le banc ne voit jamais un contenu image » doit TOMBER',
        'aucun contenu image sur un vrai PNG annoncé en image/png',
        `types ${JSON.stringify(typesVraiPng)}`,
        !typesVraiPng.includes('image'), { contrePreuve: true })

      /**
       * **UN SVG N'EST PAS UNE IMAGE, C'EST UN DOCUMENT.** Il porte `<script>`,
       * des `<foreignObject>` et des références externes : un client MCP qui le
       * RENDRAIT exécuterait ce qu'il contient. Un test « le type commence-t-il
       * par `image/` ? » le laissait passer — d'où la liste blanche.
       */
      const svg = await sortieRendue({
        image: 'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+',
        largeur: 7,
      })
      const typesSvg = (svg.result?.content ?? []).map((c) => c.type)
      j.cas('un `image/svg+xml` ne devient JAMAIS un contenu image (il porte du script)',
        'aucun contenu de type "image" · la sortie repart en texte',
        `types ${JSON.stringify(typesSvg)}`,
        typesSvg.length > 0 && !typesSvg.includes('image'))
      /**
       * SABOTAGE DE L'INSTRUMENT : une liste blanche qui refuserait TOUT
       * rendrait le cas ci-dessus vert sans rien prouver, et le canal image
       * serait mort sans que personne le voie. On lui donne un `image/jpeg`,
       * qui est dedans : il DOIT passer.
       */
      const jpeg = await sortieRendue({
        image: `data:image/jpeg;base64,${Buffer.from('des octets qui ne sont pas un vrai jpeg').toString('base64')}`,
        largeur: 7,
      })
      const typesJpeg = (jpeg.result?.content ?? []).map((c) => c.type)
      j.cas('contre-preuve · « la liste blanche refuse tous les types » doit TOMBER',
        'aucun contenu image sur un image/jpeg, qui est pourtant dans la liste',
        `types ${JSON.stringify(typesJpeg)}`,
        !typesJpeg.includes('image'), { contrePreuve: true })

      /**
       * **UN TYPE DE MÉDIA EST INSENSIBLE À LA CASSE** (RFC 2045 § 5.1), et une
       * URL fabriquée à la main porte volontiers une espace. `IMAGE/PNG` et
       * ` image/png` désignent bien un PNG : les refuser ferait redescendre une
       * vraie image en texte pour une raison qui n'en est pas une.
       */
      const casse = await sortieRendue({ image: `data: IMAGE/PNG;base64,${image?.data}`, largeur: 320 })
      const contenuCasse = casse.result?.content ?? []
      const imageCasse = contenuCasse.find((c) => c.type === 'image')
      j.cas('un type en MAJUSCULES et précédé d’une espace est normalisé, pas refusé',
        'un contenu image · mimeType rendu en minuscules « image/png »',
        `types ${JSON.stringify(contenuCasse.map((c) => c.type))} · mime ${imageCasse?.mimeType}`,
        imageCasse !== undefined && imageCasse.mimeType === 'image/png')

      /**
       * **ET CHAQUE REPLI IMAGE → TEXTE SE JOURNALISE.** Sans cela, une capture
       * qui redescend en texte est indistinguable d'une capture qui n'a jamais
       * été demandée : Reda verrait le modèle lire du JSON sans savoir que le
       * serveur a écarté son image, ni pourquoi.
       */
      const journalFormes = clientFormes.journalErreur.join('')
      const raisonsDites = ['text/html', 'svg+xml', 'base64 canonique'].filter((r) => journalFormes.includes(r))
      j.cas('chaque repli image → texte laisse une ligne de journal qui NOMME sa raison',
        'stderr citant le type refusé (text/html, svg+xml) et le base64 non canonique',
        `${raisonsDites.length}/3 raisons dites : ${JSON.stringify(raisonsDites)}`,
        raisonsDites.length === 3)
      /**
       * SABOTAGE DE L'INSTRUMENT : un serveur qui journaliserait un repli à
       * CHAQUE appel rendrait le cas ci-dessus vert sans rien prouver — et
       * noierait le vrai signal. Les deux images ACCEPTÉES (le PNG, le JPEG) ne
       * doivent avoir écrit aucune ligne : on compte les replis annoncés.
       */
      const replis = (journalFormes.match(/écartée/g) ?? []).length
      j.cas('contre-preuve · « le serveur annonce un repli à chaque appel » doit TOMBER',
        `plus de 4 replis annoncés alors que 4 sorties seulement ont été écartées sur 7`,
        `${replis} repli(s) annoncé(s)`,
        replis > 4, { contrePreuve: true })
    } finally {
      clientFormes.arreter()
      await clientFormes.attendreLaFin(4000)
      clientFormes.tuer()
    }

    /**
     * LA LISTE D'OUTILS SURVIT À LA FERMETURE DE L'ONGLET.
     *
     * Un client MCP liste les outils AU DÉMARRAGE de sa session — donc au moment
     * exact où l'onglet n'est pas encore ouvert. Sans cache, Claude Code ne
     * verrait jamais que deux outils, et Reda croirait le serveur cassé alors
     * qu'il attend simplement un onglet.
     */
    await fermerPage()
    fermerPage = null
    const partie = await attendreLePont((t) => t.startsWith('Aucun onglet'))
    const listeSansOnglet = await client.demander('tools/list', {})
    const nomsSansOnglet = (listeSansOnglet.result?.tools ?? []).map((o) => o.name)
    j.cas('sans onglet, la liste d’outils reste COMPLÈTE (cache des schémas)',
      'autant d’outils qu’avec l’onglet',
      `${nomsSansOnglet.length} outils (onglet parti : ${partie}) · attendu ${outils.length}`,
      partie && nomsSansOnglet.length === outils.length)

    /**
     * ⚠️ MAIS L'APPEL, LUI, REFUSE — ET IL DIT COMMENT RÉPARER. Un outil listé
     * qui échouerait en silence serait pire qu'un outil absent : le modèle
     * réessaierait sans comprendre.
     */
    const appelSansOnglet = await client.demander('tools/call', {
      name: 'dessin_chemins',
      arguments: { cadre: { type: 'vue' }, chemins: [{ d: 'M 0 0 L 10 10' }] },
    })
    const texteAppelSansOnglet = String(appelSansOnglet.result?.content?.[0]?.text ?? '')
    j.cas('sans onglet, un appel refuse en donnant le LIEN à ouvrir',
      'isError true · le texte contient « ?pont=1 »',
      `isError ${appelSansOnglet.result?.isError} · « ${texteAppelSansOnglet.slice(0, 100)} »`,
      appelSansOnglet.result?.isError === true && texteAppelSansOnglet.includes('?pont=1'))
    j.cas('… et il NOMME l’outil, pour que le modèle sache que l’outil existe bel et bien',
      'texte contenant « dessin_chemins » et « existe »',
      `« ${texteAppelSansOnglet.slice(0, 80)} »`,
      texteAppelSansOnglet.includes('dessin_chemins') && texteAppelSansOnglet.includes('existe'))

    /**
     * LA NOTIFICATION `tools/list_changed` À LA RECONNEXION. C'est ce qui fait
     * qu'un client déjà démarré découvre les outils quand Reda ouvre enfin son
     * onglet, sans qu'il ait à relancer sa session.
     */
    client.notifications.length = 0
    const retour = await ouvrir({
      base: 'http://localhost:5174',
      query: `?seed=1&pont=1&jeton=${JETON_BANC}&pontPort=${PORT_T3}`,
    })
    page = retour.page
    fermerPage = retour.fermer
    const revenu = await attendreLePont((t) => t.startsWith('Onglet connecté'))
    const notifiee = await attendre(
      () => client.notifications.some((n) => n.method === 'notifications/tools/list_changed'), 5000)
    j.cas('la reconnexion d’un onglet notifie `tools/list_changed` au client',
      'la notification arrive en moins de 5 s',
      `onglet revenu ${revenu} · notification ${notifiee} · ` +
        JSON.stringify(client.notifications.map((n) => n.method)),
      revenu && notifiee)

    /**
     * ET MAINTENANT LE CACHE **SUR DISQUE**, celui qui traverse les sessions.
     *
     * Les cas ci-dessus prouvaient la mémoire du processus vivant ; celui-ci
     * prouve le fichier. On lance un serveur NEUF, sur un port à lui, sans qu'un
     * seul onglet ne lui parle jamais : tout ce qu'il sait, il l'a lu sur le
     * disque. C'est la situation RÉELLE du premier instant d'une session de
     * Claude Code, et la seule que le processus courant ne peut pas simuler.
     */
    const listeAFroid = async (dossier, port) => {
      const c = lancerClientMcp('node', ['serveur/mcp.js'], {
        cwd: RACINE,
        env: {
          ...process.env,
          ENCRE_PONT_PORT: String(port), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
          ENCRE_CACHE_DIR: dossier,
        },
      })
      try {
        await c.initialiser()
        const r = await c.demander('tools/list', {})
        return {
          noms: (r.result?.tools ?? []).map((o) => o.name),
          erreur: r.error ?? null,
          stderr: c.journalErreur.join(''),
        }
      } finally {
        c.arreter()
        await c.attendreLaFin(4000)
        c.tuer()
      }
    }
    const froid = await listeAFroid(dossierCache, PORT_T4)
    j.cas('un serveur NEUF, sans onglet, sert la liste complète depuis le fichier de cache',
      `${outils.length} outils · aucune erreur JSON-RPC`,
      `${froid.noms.length} outils · erreur ${JSON.stringify(froid.erreur)}`,
      froid.erreur === null && froid.noms.length === outils.length)
    /**
     * SABOTAGE DE L'INSTRUMENT : un serveur qui rendrait la liste complète quoi
     * qu'il arrive — parce qu'un onglet se serait branché à son insu, ou parce
     * que le compte viendrait d'ailleurs — ferait passer le cas ci-dessus sans
     * qu'aucun fichier ne soit lu. On le rejoue sur un dossier de cache VIDE :
     * il doit retomber aux deux outils du pont.
     */
    const froidSansFichier = await listeAFroid(jetable('encre-mcp-vide-'), PORT_T4 + 1)
    j.cas('contre-preuve · « la liste à froid est complète même sans fichier » doit TOMBER',
      `${outils.length} outils sur un dossier de cache pourtant vide`,
      `${froidSansFichier.noms.length} outils : ${JSON.stringify(froidSansFichier.noms)}`,
      froidSansFichier.noms.length === outils.length, { contrePreuve: true })

    /**
     * **UN CACHE ABÎMÉ EST UN CACHE ABSENT, PAS UNE PANNE — ET IL LE DIT.**
     *
     * Ce fichier est une commodité ; jeter à sa lecture tuerait le serveur MCP
     * au démarrage pour quelque chose qu'un `rm` répare, et le client verrait
     * son serveur disparaître sans message lisible. ⚠️ Mais neuf formes de
     * fichier abîmé étaient rejetées **en silence** : Reda voyait deux outils au
     * lieu de quarante-huit sans un mot sur `stderr` pour lui dire de supprimer
     * le fichier. Un refus muet n'est pas une protection, c'est une panne
     * déguisée. On les joue TOUTES, une par serveur neuf : chacune doit rendre
     * deux outils ET écrire une ligne de journal.
     */
    const FORMES_ABIMEES = [
      ['du JSON invalide', '{ ceci n’est pas du JSON'],
      ['une racine nulle', 'null'],
      ['une racine en tableau', '[]'],
      ['une version absente', '{"schemas":{}}'],
      ['une version numérique', '{"version":42,"schemas":{}}'],
      ['une version vide', '{"version":"","schemas":{}}'],
      ['une version de 200 caractères', `{"version":"${'v'.repeat(200)}","schemas":{}}`],
      ['des schémas en tableau', '{"version":"1","schemas":[]}'],
      ['aucune commande', '{"version":"1","schemas":{}}'],
    ]
    const verdicts = []
    for (const [etiquette, contenu] of FORMES_ABIMEES) {
      const d = jetable('encre-mcp-abime-')
      writeFileSync(join(d, FICHIER_CACHE), contenu)
      const r = await listeAFroid(d, PORT_T4 + 20 + verdicts.length)
      verdicts.push({
        etiquette,
        outils: r.noms.length,
        parle: r.stderr.includes('ignoré'),
        erreur: r.erreur,
      })
    }
    const muettes = verdicts.filter((v) => !v.parle).map((v) => v.etiquette)
    const bavardes = verdicts.filter((v) => v.outils !== 2 || v.erreur !== null).map((v) => v.etiquette)
    j.cas('les 9 formes de cache abîmé sont ignorées, sans planter, et CHACUNE le dit sur stderr',
      '9 serveurs à 2 outils · 0 erreur JSON-RPC · 0 forme muette',
      `muettes ${JSON.stringify(muettes)} · fautives ${JSON.stringify(bavardes)}`,
      muettes.length === 0 && bavardes.length === 0)
    /**
     * SABOTAGE DE L'INSTRUMENT : une sonde qui trouverait « ignoré » dans
     * n'importe quel `stderr` rendrait le cas ci-dessus vert par cécité. On la
     * rejoue sur le serveur SAIN, dont le cache a pourtant été lu et servi.
     */
    j.cas('contre-preuve · « la sonde de journal voit un refus partout » doit TOMBER',
      'un refus de cache annoncé par le serveur qui a pourtant servi ses 48 outils',
      `stderr ${froid.stderr.includes('ignoré') ? 'parle de refus' : 'n’en parle pas'}`,
      froid.stderr.includes('ignoré'), { contrePreuve: true })

    /**
     * **CE QUE LA VERSION DU CACHE FAIT, ET CE QU'ELLE NE FAIT PAS.**
     *
     * ⚠️ Le commentaire promettait un cache « remplacé dès que la version de la
     * façade change » sans que personne ne compare quoi que ce soit. Le voici
     * écrit, à l'endroit où une comparaison est POSSIBLE : sans onglet, ce
     * serveur n'a aucune version de référence — il ne charge pas `src/` —, donc
     * un cache d'une autre version est SERVI tel quel (c'est le seul choix
     * honnête : la seule alternative serait un numéro en dur dans `serveur/`,
     * c'est-à-dire une seconde source de vérité qui dérive). La comparaison a
     * lieu à l'ARRIVÉE d'un onglet, et elle se DIT.
     */
    const fiche = (d) => ({
      entree: { t: 'objet', champs: {}, requis: [] },
      description: d,
      mutante: false,
      durable: false,
    })
    const dossierVersion = jetable('encre-mcp-version-')
    writeFileSync(join(dossierVersion, FICHIER_CACHE), JSON.stringify({
      version: 'v-precedente',
      schemas: { 'faux.ancienne': fiche('Une commande de la façade précédente.') },
    }))
    const PORT_VERSION = PORT_T4 + 40
    const clientVersion = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_VERSION), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierVersion,
      },
    })
    try {
      await clientVersion.initialiser()
      const avant = await clientVersion.demander('tools/list', {})
      j.cas('sans onglet, un cache d’une AUTRE version de façade est servi tel quel, et le journal le nomme',
        '3 outils (2 du pont + 1 du cache) · stderr citant « v-precedente »',
        `${(avant.result?.tools ?? []).length} outils · ` +
          `stderr ${clientVersion.journalErreur.join('').includes('v-precedente') ? 'le nomme' : 'muet'}`,
        (avant.result?.tools ?? []).length === 3 &&
          clientVersion.journalErreur.join('').includes('v-precedente'))
      const ongletNeuf = await ouvrirSocket(PORT_VERSION, JETON_BANC)
      sockets.push(ongletNeuf)
      ongletNeuf.envoyer({
        v: 1,
        type: 'onglet',
        version: 'v-suivante',
        schemas: { 'faux.une': fiche('Première commande.'), 'faux.deux': fiche('Seconde commande.') },
      })
      await ongletNeuf.prochain()
      const ditRemplace = await attendre(
        () => clientVersion.journalErreur.join('').includes('remplacé'), 4000)
      const apres = await clientVersion.demander('tools/list', {})
      j.cas('l’arrivée d’un onglet d’une autre version REMPLACE le cache, et le journal le dit',
        '4 outils (2 du pont + 2 de l’onglet) · stderr citant « remplacé », « v-precedente » et « v-suivante »',
        `${(apres.result?.tools ?? []).length} outils · remplacement annoncé : ${ditRemplace}`,
        (apres.result?.tools ?? []).length === 4 && ditRemplace &&
          clientVersion.journalErreur.join('').includes('v-suivante'))
    } finally {
      clientVersion.arreter()
      await clientVersion.attendreLaFin(4000)
      clientVersion.tuer()
    }

    /**
     * **ET UN CACHE QU'ON NE SAIT PAS TRADUIRE EST REFUSÉ, JAMAIS SERVI.**
     *
     * ⚠️ C'est le poison propre au cache, et il n'existait pas avant lui.
     * `outilsDepuisSchemas` JETTE sur une variante de schéma inconnue — c'est
     * voulu, un schéma muet ferait remplir le modèle au hasard. Mais un jet sur
     * des schémas VIVANTS se répare en fermant l'onglet fautif, alors qu'un jet
     * sur des schémas CACHÉS survivrait au redémarrage : `tools/list`
     * échouerait à froid, sans onglet à fermer pour s'en sortir.
     */
    const dossierLicorne = jetable('encre-mcp-licorne-')
    writeFileSync(join(dossierLicorne, FICHIER_CACHE), JSON.stringify({
      version: '1',
      schemas: {
        'faux.licorne': {
          entree: { t: 'licorne', crins: 7 },
          description: 'Une variante que le convertisseur ne connaît pas.',
          mutante: false,
          durable: false,
        },
      },
    }))
    const froidLicorne = await listeAFroid(dossierLicorne, PORT_T4 + 3)
    j.cas('un cache portant une variante de schéma INCONNUE est ignoré, jamais servi',
      '2 outils · aucune erreur JSON-RPC · stderr nommant les schémas non traduisibles',
      `${froidLicorne.noms.length} outils · erreur ${JSON.stringify(froidLicorne.erreur)} · ` +
        `stderr ${froidLicorne.stderr.includes('non traduisibles') ? 'le dit' : 'muet'}`,
      froidLicorne.erreur === null && froidLicorne.noms.length === 2 &&
        froidLicorne.stderr.includes('non traduisibles'))

    /* ─── préambule · I1 — un cache qu’on ne peut pas ÉCRIRE se DIT ───────── */

    /**
     * **UN REFUS MUET N'EST PAS UNE PROTECTION, C'EST UNE PANNE DÉGUISÉE**, et
     * la règle ne valait que pour la LECTURE. Le `catch` de `ecrireCache` était
     * vide : sur un dossier en lecture seule, Reda verrait deux outils au lieu
     * de quarante-huit à chaque démarrage à froid, pour toujours, sans un mot
     * sur `stderr` — le symptôme EXACT que le tour précédent a corrigé de
     * l'autre côté du fichier. Deux chemins vers le même cache ne peuvent pas
     * avoir deux règles.
     */
    const dossierMuet = jetable('encre-mcp-lecture-seule-')
    const PORT_MUET = PORT_T4 + 60
    const clientMuet = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_MUET), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierMuet,
      },
    })
    try {
      await clientMuet.initialiser()
      /**
       * ⚠️ **LE DOSSIER SE FERME APRÈS LE DÉMARRAGE.** La LECTURE du cache a
       * lieu à l'import ; un dossier fermé dès le départ mêlerait son refus à
       * celui de l'écriture — deux faits, deux lignes, et c'est la seconde
       * qu'on mesure ici.
       */
      chmodSync(dossierMuet, 0o500)
      const ongletMuet = await ouvrirSocket(PORT_MUET, JETON_BANC)
      sockets.push(ongletMuet)
      ongletMuet.envoyer({
        v: 1,
        type: 'onglet',
        version: '1',
        schemas: { 'faux.muette': fiche('Une commande dont le cache ne pourra pas être écrit.') },
      })
      await ongletMuet.prochain()
      const ditNonEcrit = await attendre(
        () => clientMuet.journalErreur.join('').includes('cache de schémas non écrit'), 4000)
      const listeMuette = await clientMuet.demander('tools/list', {})
      j.cas('un cache qu’on ne peut pas ÉCRIRE laisse une ligne de journal, et le serveur sert quand même',
        'stderr citant « cache de schémas non écrit » · 3 outils rendus malgré tout',
        `journal ${ditNonEcrit ? 'le dit' : 'muet'} · ${(listeMuette.result?.tools ?? []).length} outils`,
        ditNonEcrit && (listeMuette.result?.tools ?? []).length === 3)
    } finally {
      /**
       * ⚠️ **RENDU INSCRIPTIBLE ICI, ET NON DANS LE `finally` DU BLOC** : un
       * dossier en `0500` ne se vide pas, et le `rmSync` de la fin laisserait
       * alors un dossier de plus dans `/tmp` à chaque passage.
       */
      chmodSync(dossierMuet, 0o700)
      clientMuet.arreter()
      await clientMuet.attendreLaFin(4000)
      clientMuet.tuer()
    }
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : une sonde qui trouverait cette
     * phrase dans N'IMPORTE QUEL journal rendrait le cas ci-dessus vert sans
     * rien prouver. On la pointe sur le serveur PRINCIPAL, dont le dossier de
     * cache est bel et bien inscriptible : il n'a jamais pu écrire cette ligne.
     */
    j.cas('contre-preuve · « le serveur annonce un cache non écrit quoi qu’il arrive » doit TOMBER',
      'le serveur principal, dont le cache s’écrit, annonce pourtant un échec d’écriture',
      `${(client.journalErreur.join('').match(/cache de schémas non écrit/g) ?? []).length} annonce(s)`,
      client.journalErreur.join('').includes('cache de schémas non écrit'), { contrePreuve: true })

    /**
     * **ET CETTE LIGNE EST BORNÉE, CHEMIN COMPRIS.** `ENCRE_CACHE_DIR` vient de
     * l'environnement — la seule surface non validée de ce sous-projet — et le
     * chemin y était interpolé NU pendant que le message d'erreur, lui, passait
     * déjà par `pourLeJournal`. Un dossier absurde inondait `stderr` à chaque
     * appairage, c'est-à-dire à chaque fois qu'un lecteur en a besoin.
     */
    const PORT_LONG = PORT_T4 + 70
    const dossierAbsurde = join(tmpdir(), `encre-mcp-${'z'.repeat(3000)}`)
    const clientLong = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_LONG), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierAbsurde,
      },
    })
    try {
      await clientLong.initialiser()
      const ongletLong = await ouvrirSocket(PORT_LONG, JETON_BANC)
      sockets.push(ongletLong)
      ongletLong.envoyer({
        v: 1,
        type: 'onglet',
        version: '1',
        schemas: { 'faux.longue': fiche('Une commande dont le dossier de cache est absurde.') },
      })
      await ongletLong.prochain()
      await attendre(() => clientLong.journalErreur.join('').includes('cache de schémas non écrit'), 4000)
      const ligneLongue = (clientLong.journalErreur.join('')
        .split('\n').find((l) => l.includes('cache de schémas non écrit')) ?? '')
      j.cas('… et la ligne reste BORNÉE, chemin compris, sur un ENCRE_CACHE_DIR de 3000 caractères',
        'une ligne de moins de 400 caractères, annonçant la coupe',
        `${ligneLongue.length} caractères · coupe annoncée : ${ligneLongue.includes('caractères)')}`,
        ligneLongue.length > 0 && ligneLongue.length < 400 && ligneLongue.includes('caractères)'))
    } finally {
      clientLong.arreter()
      await clientLong.attendreLaFin(4000)
      clientLong.tuer()
    }

    /* ─ préambule · I2 — un onglet intraduisible ne TUE plus la liste ────── */

    /**
     * **LE CACHE RÉPOND « QUELLES COMMANDES EXISTENT ? » — Y COMPRIS QUAND
     * L'ONGLET NE SAIT PLUS LE DIRE.** `connuesDeLApp()` préférait l'onglet
     * sans condition, alors que `cacheUtilisable` venait de refuser ses schémas
     * au handshake : `tools/list` appelait `outilsDepuisSchemas` sur des
     * schémas connus comme intraduisibles, le handler jetait, et le client
     * recevait un `-32603` À LA PLACE DE TOUTE LISTE. C'est le scénario exact
     * pour lequel le cache existe — une application plus récente que
     * `serveur/outils.js` — et on y perdait tout au lieu de perdre le neuf.
     */
    const dossierSain = jetable('encre-mcp-sain-')
    writeFileSync(join(dossierSain, FICHIER_CACHE), JSON.stringify({
      version: 'v-connue',
      schemas: { 'faux.sage': fiche('Une commande que le convertisseur sait traduire.') },
    }))
    const PORT_SAIN = PORT_T4 + 62
    const clientSain = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_SAIN), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierSain,
      },
    })
    try {
      await clientSain.initialiser()
      const ongletFou = await ouvrirSocket(PORT_SAIN, JETON_BANC)
      sockets.push(ongletFou)
      ongletFou.envoyer({
        v: 1,
        type: 'onglet',
        version: 'v-trop-neuve',
        schemas: {
          'faux.licorne': {
            entree: { t: 'licorne', crins: 7 },
            description: 'Une variante que le convertisseur ne connaît pas.',
            mutante: false,
            durable: false,
          },
        },
      })
      await ongletFou.prochain()
      const listeFou = await clientSain.demander('tools/list', {})
      const nomsFou = (listeFou.result?.tools ?? []).map((o) => o.name)
      j.cas('un onglet aux schémas INTRADUISIBLES ne tue pas `tools/list` — le cache sain est servi',
        '3 outils (2 du pont + faux_sage du cache) · aucune erreur JSON-RPC',
        `${nomsFou.length} outils ${JSON.stringify(nomsFou)} · erreur ${JSON.stringify(listeFou.error ?? null)}`,
        listeFou.error === undefined && nomsFou.length === 3 && nomsFou.includes('faux_sage'))
      j.cas('… et le journal DIT que la liste vient du cache, et non de l’onglet',
        'stderr citant « les outils servis viendront du cache »',
        `journal ${clientSain.journalErreur.join('').includes('viendront du cache') ? 'le dit' : 'muet'}`,
        clientSain.journalErreur.join('').includes('viendront du cache'))
    } finally {
      clientSain.arreter()
      await clientSain.attendreLaFin(4000)
      clientSain.tuer()
    }
    /**
     * SABOTAGE DE L'INSTRUMENT — ET C'EST LA VRAIE RÉGRESSION À CRAINDRE. Un
     * `connuesDeLApp()` qui préférerait le CACHE en toutes circonstances
     * rendrait le cas ci-dessus vert tout en cassant le cas ORDINAIRE : une
     * application plus récente que le fichier ne serait plus jamais servie.
     * Même cache, mais un onglet traduisible : c'est l'ONGLET qui doit gagner,
     * et son outil ne porte pas le nom de celui du cache.
     */
    const dossierSainBis = jetable('encre-mcp-sain-bis-')
    writeFileSync(join(dossierSainBis, FICHIER_CACHE), JSON.stringify({
      version: 'v-connue',
      schemas: { 'faux.sage': fiche('Une commande que le convertisseur sait traduire.') },
    }))
    const PORT_SAIN_BIS = PORT_T4 + 64
    const clientSainBis = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_SAIN_BIS), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: dossierSainBis,
      },
    })
    try {
      await clientSainBis.initialiser()
      const ongletRecent = await ouvrirSocket(PORT_SAIN_BIS, JETON_BANC)
      sockets.push(ongletRecent)
      ongletRecent.envoyer({
        v: 1,
        type: 'onglet',
        version: 'v-recente',
        schemas: { 'faux.recente': fiche('La commande de l’onglet, qui doit primer sur celle du cache.') },
      })
      await ongletRecent.prochain()
      const listeRecente = await clientSainBis.demander('tools/list', {})
      const nomsRecents = (listeRecente.result?.tools ?? []).map((o) => o.name)
      j.cas('contre-preuve · « la liste vient toujours du cache » doit TOMBER',
        'faux_sage (du cache) servi alors que l’onglet, traduisible, annonce faux_recente',
        `${nomsRecents.length} outils ${JSON.stringify(nomsRecents)}`,
        nomsRecents.includes('faux_sage'), { contrePreuve: true })
      j.cas('… et c’est bien l’outil de l’ONGLET qui est servi quand ses schémas se traduisent',
        '3 outils dont faux_recente', JSON.stringify(nomsRecents),
        nomsRecents.length === 3 && nomsRecents.includes('faux_recente'))
    } finally {
      clientSainBis.arreter()
      await clientSainBis.attendreLaFin(4000)
      clientSainBis.tuer()
    }

    /* ── revue finale · I1 — ENCRE_PONT_PORT gagne sur le fichier ────────── */

    /**
     * **LA SORTIE PRESCRITE PAR LE MODE DÉGRADÉ SORTAIT-ELLE DE QUELQUE CHOSE ?**
     *
     * ⚠️ `lireOuCreerJeton` rend le port ÉCRIT dans `.encre-mcp.json`, et ne
     * regarde `ENCRE_PONT_PORT` qu'à la CRÉATION du fichier. Or trois textes
     * prescrivent cette variable pour sortir du mode dégradé — c'est-à-dire
     * dans la seule situation où le fichier existe forcément. L'utilisateur la
     * posait, relançait, retombait sur le port du fichier et relisait le même
     * message : un état dont la sortie annoncée ne sort de rien.
     *
     * ⚠️ **LE SERVEUR EST COPIÉ DANS UN `mkdtemp`, ET C'EST OBLIGATOIRE.** La
     * racine du jeton est dérivée de `import.meta.url` (`serveur/mcp.js`), pas
     * du répertoire courant ni d'une variable : la seule façon de lui donner un
     * `.encre-mcp.json` à nous, sans en écrire un dans le dépôt, est de faire
     * vivre le serveur ailleurs. `node_modules` est LIÉ, jamais copié.
     */
    const racineI1 = jetable('encre-mcp-racine-')
    mkdirSync(join(racineI1, 'serveur'))
    for (const f of ['mcp.js', 'pont.js', 'jeton.js', 'cache.js', 'outils.js', 'ressources.js',
      'invites.js', 'package.json']) {
      copyFileSync(join(RACINE, 'serveur', f), join(racineI1, 'serveur', f))
    }
    symlinkSync(join(RACINE, 'serveur', 'node_modules'), join(racineI1, 'serveur', 'node_modules'), 'dir')
    /**
     * ⚠️ **LE PORT DU FICHIER N'EST PAS 7331.** Le défaut est le port du
     * serveur MCP RÉEL de Reda : un banc qui l'écouterait, ne serait-ce qu'une
     * seconde, prendrait sa place ou tomberait en mode dégradé selon l'heure —
     * un instrument qui dépend de ce qui tourne à côté ne mesure rien.
     */
    const PORT_I1_FICHIER = PORT_T4 + 90
    const PORT_I1_ENV = PORT_T4 + 92
    const ecrireJetonI1 = () => writeFileSync(
      join(racineI1, '.encre-mcp.json'),
      `${JSON.stringify({ jeton: JETON_BANC, port: PORT_I1_FICHIER }, null, 2)}\n`, { mode: 0o600 })
    /**
     * Lance le serveur copié SANS `ENCRE_JETON` — c'est tout le point : le
     * chemin du fichier est celui qui ignorait la variable.
     */
    const lienDuServeurI1 = async (env) => {
      ecrireJetonI1()
      const c = lancerClientMcp('node', [join(racineI1, 'serveur', 'mcp.js')], {
        cwd: RACINE,
        env: {
          ...process.env,
          ENCRE_JETON: undefined, ENCRE_PORT_APP: '5174',
          ENCRE_CACHE_DIR: jetable('encre-mcp-i1-'), ...env,
        },
      })
      try {
        await c.initialiser()
        const r = await c.demander('tools/call', { name: 'encre_pont_lien', arguments: {} })
        return {
          lien: String(r.result?.content?.[0]?.text ?? ''),
          stderr: c.journalErreur.join(''),
          ecouteEnv: !(await personneNEcoute(PORT_I1_ENV)),
          ecouteFichier: !(await personneNEcoute(PORT_I1_FICHIER)),
        }
      } finally {
        c.arreter()
        await c.attendreLaFin(4000)
        c.tuer()
      }
    }
    const avecEnv = await lienDuServeurI1({ ENCRE_PONT_PORT: String(PORT_I1_ENV) })
    j.cas('un `ENCRE_PONT_PORT` POSÉ l’emporte sur le port du fichier — le pont écoute là où on l’a dit',
      `le pont écoute sur ${PORT_I1_ENV} et pas sur ${PORT_I1_FICHIER}`,
      `écoute ${PORT_I1_ENV} : ${avecEnv.ecouteEnv} · écoute ${PORT_I1_FICHIER} : ${avecEnv.ecouteFichier}`,
      avecEnv.ecouteEnv && !avecEnv.ecouteFichier)
    j.cas('… et le LIEN d’appairage porte ce port-là, sans quoi l’onglet s’appairerait ailleurs',
      `un lien contenant « pontPort=${PORT_I1_ENV} »`,
      `« ${avecEnv.lien.replace(JETON_BANC, '…').slice(0, 90)} »`,
      avecEnv.lien.includes(`pontPort=${PORT_I1_ENV}`) && !avecEnv.lien.includes(`pontPort=${PORT_I1_FICHIER}`))
    j.cas('… et le journal DIT que la variable a pris le pas, et que le fichier n’a pas bougé',
      'stderr citant « l’emporte sur le port » et « le fichier n’est pas modifié » · fichier intact',
      `journal ${avecEnv.stderr.includes('l’emporte sur le port') ? 'le dit' : 'muet'} · ` +
        `port du fichier ${JSON.parse(readFileSync(join(racineI1, '.encre-mcp.json'), 'utf8')).port}`,
      avecEnv.stderr.includes('l’emporte sur le port') &&
        avecEnv.stderr.includes('le fichier n’est pas modifié') &&
        JSON.parse(readFileSync(join(racineI1, '.encre-mcp.json'), 'utf8')).port === PORT_I1_FICHIER)
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : un serveur qui écouterait
     * TOUJOURS le port de l'environnement — ou une sonde aveugle au port du
     * fichier — rendrait les trois cas ci-dessus verts sans rien prouver. Sans
     * la variable, le fichier DOIT reprendre la main.
     */
    const sansEnv = await lienDuServeurI1({})
    j.cas('contre-preuve · « le port du fichier est ignoré de toute façon » doit TOMBER',
      `le pont écoute sur ${PORT_I1_ENV} alors qu’aucune variable ne le demande`,
      `écoute ${PORT_I1_ENV} : ${sansEnv.ecouteEnv} · écoute ${PORT_I1_FICHIER} : ${sansEnv.ecouteFichier}`,
      sansEnv.ecouteEnv, { contrePreuve: true })
    j.cas('… et sans la variable, c’est bien le port du FICHIER qui sert',
      `le pont écoute sur ${PORT_I1_FICHIER} · lien portant « pontPort=${PORT_I1_FICHIER} »`,
      `écoute ${PORT_I1_FICHIER} : ${sansEnv.ecouteFichier} · ` +
        `« ${sansEnv.lien.replace(JETON_BANC, '…').slice(0, 80)} »`,
      sansEnv.ecouteFichier && sansEnv.lien.includes(`pontPort=${PORT_I1_FICHIER}`))

    /**
     * **ET SANS CACHE EN RÉSERVE, LE JET BRUYANT SUBSISTE — IL NOMME LE FICHIER
     * À CORRIGER.** C'est le cas que le bloc T3 portait avant la T5 ; sa
     * prémisse « aucun cache » y est devenue fausse (les faux onglets du bloc
     * en avaient écrit un), il vit donc ICI, sur un serveur froid au dossier
     * de cache vide. Perdre la liste est le bon verdict quand il n'y a rien de
     * mieux à servir : une erreur qui dit quoi éditer vaut mieux qu'un silence,
     * et la phrase est le SEUL endroit où `serveur/outils.js` est nommé — le
     * journal, lui, coupe à 80 caractères.
     */
    const PORT_NU = PORT_T4 + 66
    const clientNu = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_NU), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: jetable('encre-mcp-nu-'),
      },
    })
    try {
      await clientNu.initialiser()
      const ongletNu = await ouvrirSocket(PORT_NU, JETON_BANC)
      sockets.push(ongletNu)
      ongletNu.envoyer({
        v: 1,
        type: 'onglet',
        version: '1',
        schemas: {
          'faux.licorne': {
            entree: { t: 'licorne', crins: 7 },
            description: 'Une variante que le convertisseur ne connaît pas.',
            mutante: false,
            durable: false,
          },
        },
      })
      await ongletNu.prochain()
      const listeNue = await clientNu.demander('tools/list', {})
      const texteNu = JSON.stringify(listeNue.error ?? null)
      j.cas('sans cache en réserve, une variante INCONNUE fait échouer `tools/list` en nommant le fichier',
        'erreur JSON-RPC · message citant « licorne » et « serveur/outils.js »',
        `« ${texteNu.slice(0, 130)} »`,
        listeNue.error !== undefined && texteNu.includes('licorne') && texteNu.includes('serveur/outils.js'))
      j.cas('… et le journal DIT qu’il n’avait rien de mieux à servir',
        'stderr citant « aucun cache utilisable en réserve »',
        `journal ${clientNu.journalErreur.join('').includes('aucun cache utilisable en réserve') ? 'le dit' : 'muet'}`,
        clientNu.journalErreur.join('').includes('aucun cache utilisable en réserve'))
      const vivantNu = await clientNu.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
      j.cas('… et le serveur SURVIT à son propre refus',
        'encre_pont_etat répond encore',
        `« ${String(vivantNu.result?.content?.[0]?.text ?? '').slice(0, 50)} »`,
        String(vivantNu.result?.content?.[0]?.text ?? '').includes('Onglet connecté'))
    } finally {
      clientNu.arreter()
      await clientNu.attendreLaFin(4000)
      clientNu.tuer()
    }

    /* ─────────────── T5 — ressources et invites ─────────────────────────── */

    /**
     * **CE QU'UNE RESSOURCE FAIT QUAND IL N'Y A PERSONNE POUR LA LIRE.**
     *
     * ⚠️ Un serveur FROID, sans onglet, sur un port à lui : c'est l'instant
     * réel du début d'une session de Claude Code. Une ressource qui planterait
     * là ferait croire au serveur cassé au moment exact où le modèle se fait
     * une idée de ce qu'il sait faire. Elle doit refuser en NOMMANT le geste —
     * l'outil `encre_pont_lien` — et le serveur doit survivre.
     */
    const PORT_SEUL = PORT_T4 + 68
    const clientSeul = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_SEUL), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: jetable('encre-mcp-seul-'),
      },
    })
    try {
      await clientSeul.initialiser()
      const docSeul = await clientSeul.demander('resources/read', { uri: 'encre://document' })
      const messageSeul = String(docSeul.error?.message ?? '')
      j.cas('sans onglet, une ressource refuse en NOMMANT `encre_pont_lien` — elle ne plante pas',
        'erreur JSON-RPC citant « encre_pont_lien » et « ?pont=1 »',
        `« ${messageSeul.slice(0, 120)} »`,
        docSeul.error !== undefined && messageSeul.includes('encre_pont_lien') &&
          messageSeul.includes('?pont=1'))
      /**
       * SABOTAGE DE L'INSTRUMENT — ET C'EST AUSSI LA PROMESSE DE `encre://api`.
       * Une sonde qui verrait un refus sur TOUTE ressource de ce serveur froid
       * rendrait le cas ci-dessus vert sans rien prouver. Or `encre://api` se
       * lit sur le DISQUE : elle doit passer, sans onglet, et c'est précisément
       * ce qui permet à un agent d'apprendre le cadre « mille » pendant que
       * personne n'a encore ouvert de navigateur.
       */
      const apiSeule = await clientSeul.demander('resources/read', { uri: 'encre://api' })
      const texteApiSeul = String(apiSeule.result?.contents?.[0]?.text ?? '')
      j.cas('contre-preuve · « toute ressource refuse sans onglet » doit TOMBER',
        'encre://api refuse elle aussi, alors qu’elle se lit sur le disque',
        `erreur ${JSON.stringify(apiSeule.error ?? null)} · ${texteApiSeul.length} caractères`,
        apiSeule.error !== undefined, { contrePreuve: true })
      j.cas('… et `encre://api` se lit AVANT tout appairage, entière, depuis le disque',
        'plus de 8000 caractères, portant « window.encre », sans le moindre onglet',
        `${texteApiSeul.length} caractères · mime ${apiSeule.result?.contents?.[0]?.mimeType}`,
        texteApiSeul.length > 8000 && texteApiSeul.includes('window.encre') &&
          apiSeule.result?.contents?.[0]?.mimeType === 'text/markdown')
      /**
       * ⚠️ **ET LES INVITES, ELLES, SE RENDENT QUAND MÊME.** Une invite qui
       * refuserait faute d'onglet serait inutilisable au moment où elle sert le
       * plus : au début. Le texte part toujours ; seule l'image manque.
       */
      const inviteSeule = await clientSeul.demander('prompts/get', {
        name: 'dessiner', arguments: { demande: 'un cercle au repère 1' },
      })
      const typesSeuls = (inviteSeule.result?.messages ?? []).map((m) => m.content?.type)
      j.cas('sans onglet, une invite se rend TOUT DE MÊME — texte seul, sans image',
        'un contenu texte, aucun contenu image, aucune erreur',
        `types ${JSON.stringify(typesSeuls)} · erreur ${JSON.stringify(inviteSeule.error ?? null)}`,
        inviteSeule.error === undefined && typesSeuls.includes('text') && !typesSeuls.includes('image'))
      /**
       * ⚠️ **ET LE TEXTE DOIT LE DIRE AU MODÈLE, PAS SEULEMENT À `stderr`.**
       * L'invite affirmait « L'image ci-jointe EST le cadre » sans condition,
       * parce que `planDInvite` est pure et s'exécute AVANT les lectures. Un
       * modèle qui cherche une image absente décrit une image qu'il n'a pas
       * vue, ou repart en aller-retour — exactement ce que l'invite existe pour
       * éviter. Le journal sert Reda ; il ne sert PAS le lecteur du message.
       */
      const texteSeul = (inviteSeule.result?.messages ?? [])
        .filter((m) => m.content?.type === 'text').map((m) => String(m.content.text)).join('\n')
      j.cas('… et le texte DIT au modèle qu’aucune image n’est jointe, avec la cause et le geste',
        'un texte disant « Image jointe : NON », nommant l’absence d’onglet et encre_pont_lien · ' +
        'plus AUCUNE promesse d’image « ci-jointe »',
        `« ${texteSeul.split('\n').filter((l) => l.includes('Image jointe')).join(' ').slice(0, 130)} » · ` +
          `« ci-jointe » présent : ${texteSeul.includes('ci-jointe')}`,
        texteSeul.includes('Image jointe : NON') && texteSeul.includes('onglet') &&
          texteSeul.includes('encre_pont_lien') && !texteSeul.includes('ci-jointe'))
      /**
       * **LE LIEN SE DONNE AVEC SA CONSIGNE** (gate IA, D.1.3) : sans onglet,
       * le modèle a ouvert un navigateur lui-même et dessiné dans le premier
       * canevas venu. Chaque refus qui donne le lien dit maintenant que c'est
       * l'utilisateur qui l'ouvre, jamais l'agent — `encre_pont_etat` compris.
       */
      const etatSeul = await clientSeul.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
      const texteEtatSeul = String(etatSeul.result?.content?.[0]?.text ?? '')
      j.cas('sans onglet, le lien se donne AVEC la consigne « n’ouvre aucun navigateur toi-même »',
        'encre_pont_etat cite le lien ET « n’ouvre AUCUN navigateur »',
        `« ${texteEtatSeul.slice(0, 140)} »`,
        texteEtatSeul.includes('?pont=1') && texteEtatSeul.includes('n’ouvre AUCUN navigateur'))
      const listeSeule = await clientSeul.demander('tools/list', {})
      const descriptionsSeules = (listeSeule.result?.tools ?? []).map((t) => String(t.description ?? ''))
      j.cas('… et la description de chaque outil du pont, sans onglet, la porte aussi',
        'les deux outils du pont citent « n’ouvre » et le lien',
        `${descriptionsSeules.length} outils · consigne sur ${descriptionsSeules.filter((d) => d.includes('n’ouvre')).length}`,
        descriptionsSeules.length === 2 && descriptionsSeules.every((d) => d.includes('n’ouvre') && d.includes('?pont=1')))
    } finally {
      clientSeul.arreter()
      await clientSeul.attendreLaFin(4000)
      clientSeul.tuer()
    }

    /**
     * **UNE LECTURE D'INVITE QUI RÉUSSIT SANS RENDRE D'IMAGE SE DIT AUSSI.**
     *
     * ⚠️ C'était le seul repli MUET des trois de ce handler. `versContenuMcp`
     * journalise ce qu'il ÉCARTE — un type hors liste, un base64 bancal — mais
     * il ne dit rien de ce qui n'a JAMAIS été là : une sortie `ok` sans champ
     * `image`. L'invite arrivait alors au modèle sans sa capture, exactement
     * comme si elle n'en avait jamais demandé. On dicte donc cette sortie-là au
     * vrai serveur, par un faux onglet à nous.
     */
    const PORT_SANS_IMAGE = PORT_T4 + 72
    const clientSansImage = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_SANS_IMAGE), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: jetable('encre-mcp-sans-image-'),
      },
    })
    try {
      await clientSansImage.initialiser()
      const ongletSansImage = await ouvrirSocket(PORT_SANS_IMAGE, JETON_BANC)
      sockets.push(ongletSansImage)
      ongletSansImage.envoyer({
        v: 1,
        type: 'onglet',
        version: '1',
        schemas: { 'vision.capturer': fiche('Rend au serveur la sortie que le banc lui dicte.') },
      })
      await ongletSansImage.prochain()
      const invitePromise = clientSansImage.demander('prompts/get', {
        name: 'critiquer', arguments: { repere: '1' },
      })
      const demandeCapture = await ongletSansImage.prochain()
      ongletSansImage.envoyer({
        v: 1, id: demandeCapture.id, reponse: { ok: true, sortie: { largeur: 7, hauteur: 7 } },
      })
      const inviteSansImage = await invitePromise
      const typesSansImage = (inviteSansImage.result?.messages ?? []).map((m) => m.content?.type)
      j.cas('une lecture d’invite RÉUSSIE mais sans image laisse une ligne de journal',
        'stderr citant « a répondu sans image montrable » · l’invite se rend quand même, texte seul',
        `journal ${clientSansImage.journalErreur.join('').includes('sans image montrable') ? 'le dit' : 'muet'} · ` +
          `types ${JSON.stringify(typesSansImage)}`,
        clientSansImage.journalErreur.join('').includes('sans image montrable') &&
          inviteSansImage.error === undefined &&
          JSON.stringify(typesSansImage) === JSON.stringify(['text', 'text']))
      /**
       * ⚠️ **LA CAUSE CHANGE, DONC LA PHRASE CHANGE.** Ici l'onglet est bien
       * là et la commande a bien répondu : dire « aucun onglet connecté »
       * serait un diagnostic faux, et le modèle irait rouvrir un lien qui
       * n'est pour rien dans l'affaire.
       */
      const texteSansImage = (inviteSansImage.result?.messages ?? [])
        .filter((m) => m.content?.type === 'text').map((m) => String(m.content.text)).join('\n')
      j.cas('… et le texte NOMME la vraie cause — la commande a répondu sans image, pas « pas d’onglet »',
        'un texte « Image jointe : NON » citant vision_capturer, SANS parler d’onglet manquant',
        `« ${texteSansImage.split('\n').filter((l) => l.includes('Image jointe')).join(' ').slice(0, 130)} »`,
        texteSansImage.includes('Image jointe : NON') && texteSansImage.includes('vision_capturer') &&
          !texteSansImage.includes('aucun onglet'))
      /**
       * SABOTAGE DE L'INSTRUMENT : la commande dictée s'appelle bel et bien
       * `vision.capturer` — la prémisse du cas ci-dessus est qu'elle a ÉTÉ
       * APPELÉE. Une invite qui n'appellerait rien du tout rendrait le même
       * « texte seul » et la même absence d'image, sans rien prouver.
       */
      j.cas('contre-preuve · « l’invite n’a appelé aucune commande » doit TOMBER',
        'aucun appel reçu par le faux onglet',
        `commande reçue : ${demandeCapture?.commande ?? '(aucune)'}`,
        demandeCapture?.commande !== 'vision.capturer', { contrePreuve: true })

      /**
       * **L'ONGLET MASQUÉ REFUSE TOUT DE SUITE** (gate IA, D.3.2 / D.4.1 /
       * D.4.2 : dix expirations de soixante secondes pendant que
       * `encre_pont_etat` disait « connecté »). Le faux onglet annonce qu'il
       * est masqué ; un appel doit être refusé en nommant le geste, SANS
       * atteindre l'onglet, et l'état doit le dire. Puis il redevient visible,
       * et l'appel suivant lui parvient.
       */
      ongletSansImage.envoyer({ v: 1, type: 'visibilite', masque: true })
      await new Promise((r) => setTimeout(r, 80))
      const etatMasque = await clientSansImage.demander('tools/call', { name: 'encre_pont_etat', arguments: {} })
      const texteEtatMasque = String(etatMasque.result?.content?.[0]?.text ?? '')
      j.cas('`encre_pont_etat` dit « connecté mais MASQUÉ » quand l’onglet est en arrière-plan',
        'un texte « Onglet connecté » citant « MASQUÉ » et le geste (premier plan)',
        `« ${texteEtatMasque.slice(0, 140)} »`,
        texteEtatMasque.includes('Onglet connecté') && texteEtatMasque.includes('MASQUÉ') &&
          texteEtatMasque.includes('premier plan'))
      const t0Masque = Date.now()
      const appelMasque = await clientSansImage.demander('tools/call',
        { name: 'vision_capturer', arguments: { cadre: { type: 'vue' } } })
      const msMasque = Date.now() - t0Masque
      const texteAppelMasque = String(appelMasque.result?.content?.[0]?.text ?? '')
      j.cas('un appel pendant que l’onglet est MASQUÉ est refusé TOUT DE SUITE, en nommant le geste',
        'isError en moins de 1 500 ms · « MASQUÉ » et « premier plan » dans le texte',
        `${msMasque} ms · isError ${appelMasque.result?.isError} · « ${texteAppelMasque.slice(0, 90)} »`,
        appelMasque.result?.isError === true && msMasque < 1500 &&
          texteAppelMasque.includes('MASQUÉ') && texteAppelMasque.includes('premier plan'))
      const recuPendantMasque = await ongletSansImage.prochain(300)
      j.cas('contre-preuve · « l’appel a quand même atteint l’onglet masqué » doit TOMBER',
        'le faux onglet a reçu une trame « appel »',
        `reçu : ${recuPendantMasque === null ? 'rien' : JSON.stringify(recuPendantMasque).slice(0, 60)}`,
        recuPendantMasque !== null, { contrePreuve: true })
      ongletSansImage.envoyer({ v: 1, type: 'visibilite', masque: false })
      await new Promise((r) => setTimeout(r, 80))
      const appelVisiblePromise = clientSansImage.demander('tools/call',
        { name: 'vision_capturer', arguments: { cadre: { type: 'vue' } } })
      const demandeVisible = await ongletSansImage.prochain()
      j.cas('… et une fois l’onglet de nouveau VISIBLE, l’appel suivant lui parvient',
        'le faux onglet reçoit la trame « appel » de vision.capturer',
        `reçu : ${demandeVisible?.commande ?? '(rien)'}`,
        demandeVisible?.commande === 'vision.capturer')
      if (demandeVisible !== null) {
        ongletSansImage.envoyer({ v: 1, id: demandeVisible.id, reponse: { ok: true, sortie: { largeur: 7, hauteur: 7 } } })
      }
      await appelVisiblePromise

      /**
       * **LA CAPTURE D'UNE INVITE EST BORNÉE BIEN SOUS LES 60 s DU PONT**
       * (journal du 06/09, § 12 : le client MCP abandonnait `prompts/get`
       * avant la fin du budget et COUPAIT la liaison stdio). Le faux onglet
       * reçoit la demande de capture et ne répond JAMAIS : l'invite doit se
       * rendre « Image jointe : NON » en `INVITE_LECTURE_DELAI_MS` (+ marge),
       * pas en soixante secondes.
       */
      const t0Muet = Date.now()
      const inviteMuettePromise = clientSansImage.demander('prompts/get', {
        name: 'critiquer', arguments: { repere: '1' },
      })
      const demandeMuette = await ongletSansImage.prochain()
      const inviteMuette = await inviteMuettePromise
      const msMuet = Date.now() - t0Muet
      const texteMuet = (inviteMuette.result?.messages ?? [])
        .filter((m) => m.content?.type === 'text').map((m) => String(m.content.text)).join('\n')
      j.cas('une capture d’invite qui ne répond pas rend « Image jointe : NON » en ~8 s, pas en 60 s',
        `entre ${INVITE_LECTURE_DELAI_MS} et ${INVITE_LECTURE_DELAI_MS + 3000} ms · « Image jointe : NON » · ` +
        'la demande a bien atteint l’onglet',
        `${msMuet} ms · demande ${demandeMuette?.commande ?? '(aucune)'} · ` +
          `« ${texteMuet.split('\n').filter((l) => l.includes('Image jointe')).join(' ').slice(0, 90)} »`,
        inviteMuette.error === undefined && msMuet >= INVITE_LECTURE_DELAI_MS && msMuet < INVITE_LECTURE_DELAI_MS + 3000 &&
          texteMuet.includes('Image jointe : NON') && demandeMuette?.commande === 'vision.capturer')
      j.cas('contre-preuve · « la borne de l’invite est celle du pont » doit TOMBER',
        `l’invite a attendu au moins ${PONT_DELAI_MS} ms`,
        `${msMuet} ms`, msMuet >= PONT_DELAI_MS, { contrePreuve: true })
    } finally {
      clientSansImage.arreter()
      await clientSansImage.attendreLaFin(4000)
      clientSansImage.tuer()
    }

    /**
     * **ET EN MODE DÉGRADÉ, C'EST LA PANNE QUI SORT, PAS « OUVRE CE LIEN ».**
     * Le port du pont est tenu par le serveur principal : conseiller d'ouvrir
     * le lien d'appairage serait un diagnostic juste et inutile — aucun onglet
     * ne se connectera jamais à un pont qui n'écoute pas.
     */
    const clientBoiteuxT5 = lancerClientMcp('node', ['serveur/mcp.js'], {
      cwd: RACINE,
      env: {
        ...process.env,
        ENCRE_PONT_PORT: String(PORT_T3), ENCRE_JETON: JETON_BANC, ENCRE_PORT_APP: '5174',
        ENCRE_CACHE_DIR: jetable('encre-mcp-boiteux-t5-'),
      },
    })
    try {
      await clientBoiteuxT5.initialiser()
      let messageDegrade = ''
      for (let k = 0; k < 40; k++) {
        const r = await clientBoiteuxT5.demander('resources/read', { uri: 'encre://document' })
        messageDegrade = String(r.error?.message ?? r.result ?? '')
        if (messageDegrade.includes('verrou')) break
        await new Promise((r2) => setTimeout(r2, 200))
      }
      j.cas('en mode dégradé, une ressource rend la PANNE qui nomme le port — pas « ouvre ce lien »',
        `erreur JSON-RPC citant « verrou » et le port ${PORT_T3}, sans « Ouvre le lien d’appairage »`,
        `« ${messageDegrade.slice(0, 120)} »`,
        messageDegrade.includes('verrou') && messageDegrade.includes(String(PORT_T3)) &&
          !messageDegrade.includes('Ouvre le lien d’appairage'))
    } finally {
      clientBoiteuxT5.arreter()
      await clientBoiteuxT5.attendreLaFin(4000)
      clientBoiteuxT5.tuer()
    }

    const ressources = await client.demander('resources/list', {})
    const uris = (ressources.result?.resources ?? []).map((r) => r.uri).sort()
    /**
     * SEPT, ET NON SIX (ruling C12) : les SIX ressources de façade, plus
     * `encre://api` qui, lui, se lit sur le DISQUE et non par une commande.
     * Un énoncé qui compte six pendant que l'assertion en vérifie sept est
     * exactement le genre de chiffre que personne ne relit.
     */
    j.cas('les sept ressources sont annoncées (six de façade + encre://api, lu sur disque)',
      'encre://api, calques, capture/vue, document, objets, reperes, style',
      JSON.stringify(uris),
      ['encre://api', 'encre://calques', 'encre://capture/vue', 'encre://document',
        'encre://objets', 'encre://reperes', 'encre://style'].every((u) => uris.includes(u)))

    const doc = await client.demander('resources/read', { uri: 'encre://document' })
    const texteDoc = String(doc.result?.contents?.[0]?.text ?? '')
    /**
     * ⚠️ **L'ORACLE EST `nbTraits`, ET PAS « traits »** — le brief écrivait la
     * seconde forme, que `document.infos` ne rend JAMAIS : sa clé est
     * `nbTraits`, avec un T majuscule, et `includes('traits')` y est faux.
     * Un seuil inatteignable dans le domaine réel des entrées est un cas rouge
     * pour toujours, ou pire, un cas vert par un nom d'objet de passage
     * (classe 6 de l'auto-checklist : la vérité se prouve sur le document).
     */
    j.cas('`encre://document` rend les infos du document en JSON lisible',
      'du JSON portant la clé « nbTraits »', `« ${texteDoc.slice(0, 80)} »`,
      texteDoc.includes('nbTraits') && (() => { try { JSON.parse(texteDoc); return true } catch { return false } })())
    j.cas('… et il annonce le bon type de contenu',
      'mimeType application/json · uri renvoyée telle quelle',
      `mime ${doc.result?.contents?.[0]?.mimeType} · uri ${doc.result?.contents?.[0]?.uri}`,
      doc.result?.contents?.[0]?.mimeType === 'application/json' &&
        doc.result?.contents?.[0]?.uri === 'encre://document')

    const api = await client.demander('resources/read', { uri: 'encre://api' })
    const texteApi = String(api.result?.contents?.[0]?.text ?? '')
    j.cas('`encre://api` rend la documentation de la façade, entière',
      'plus de 8000 caractères, portant « window.encre »',
      `${texteApi.length} caractères · « ${texteApi.slice(0, 40)} »`,
      texteApi.length > 8000 && texteApi.includes('window.encre'))

    const vue = await client.demander('resources/read', { uri: 'encre://capture/vue' })
    const blob = vue.result?.contents?.[0]?.blob
    const octetsVue = Buffer.from(String(blob ?? ''), 'base64')
    j.cas('`encre://capture/vue` rend une image PNG en `blob`, pas en texte',
      'mimeType image/png · signature PNG dans les octets décodés',
      `mime ${vue.result?.contents?.[0]?.mimeType} · ${octetsVue.length} octets`,
      vue.result?.contents?.[0]?.mimeType === 'image/png' &&
        octetsVue.length > 1024 && octetsVue[1] === 0x50 && octetsVue[2] === 0x4e)
    j.cas('… et son `blob` ne porte AUCUN préfixe `data:` (les octets sont nus)',
      'la chaîne base64 ne commence pas par « data: »', `« ${String(blob ?? '').slice(0, 12)} »`,
      typeof blob === 'string' && !blob.startsWith('data:'))
    /**
     * SABOTAGE DE L'INSTRUMENT : une sonde qui verrait un PNG dans n'importe
     * quelle ressource rendrait les deux cas ci-dessus verts par cécité — y
     * compris le jour où le tri `blob`/`text` sauterait. On la pointe sur
     * `encre://document`, qui est du JSON en `text` : elle ne doit RIEN y voir.
     */
    const octetsDoc = Buffer.from(String(doc.result?.contents?.[0]?.blob ?? ''), 'base64')
    j.cas('contre-preuve · « la sonde PNG voit une image dans toute ressource » doit TOMBER',
      'un blob PNG trouvé dans encre://document, qui est pourtant du JSON en texte',
      `blob ${doc.result?.contents?.[0]?.blob === undefined ? 'absent' : 'présent'} · ${octetsDoc.length} octets`,
      octetsDoc.length > 1024 && octetsDoc[1] === 0x50 && octetsDoc[2] === 0x4e, { contrePreuve: true })

    const gabarits = await client.demander('resources/templates/list', {})
    j.cas('le gabarit `encre://capture/repere/{id}` est annoncé',
      'un uriTemplate contenant {id}',
      JSON.stringify((gabarits.result?.resourceTemplates ?? []).map((g) => g.uriTemplate)),
      (gabarits.result?.resourceTemplates ?? []).some((g) => String(g.uriTemplate).includes('{id}')))

    /**
     * LE REPÈRE EST CRÉÉ PAR UN `tools/call`, pas par un pont local (ruling
     * C4) : la sortie d'un outil est du TEXTE JSON, et le banc le relit
     * exactement comme le modèle le relirait.
     */
    const creation = await client.demander('tools/call', {
      name: 'reperes_creer', arguments: { nom: 'banc-mcp' },
    })
    const repere = JSON.parse(String(creation.result?.content?.[0]?.text ?? '{}'))
    j.cas('prémisse · le repère du cas suivant a bien été créé par le client MCP',
      'un id entier', `id ${repere?.id} · isError ${creation.result?.isError}`,
      Number.isInteger(repere?.id))
    const captureRepere = await client.demander('resources/read',
      { uri: `encre://capture/repere/${repere.id}` })
    j.cas('une capture de repère se lit par son URI',
      'mimeType image/png',
      `mime ${captureRepere.result?.contents?.[0]?.mimeType} · ` +
        `${String(captureRepere.result?.contents?.[0]?.blob ?? '').length} caractères`,
      captureRepere.result?.contents?.[0]?.mimeType === 'image/png')

    const uriFolle = await client.demander('resources/read', { uri: 'encre://capture/repere/999999' })
    j.cas('un repère INEXISTANT rend une erreur lisible, pas un plantage',
      'une erreur JSON-RPC ou un texte de refus, et le serveur vit',
      JSON.stringify(uriFolle.error?.message ?? uriFolle.result?.contents?.[0]?.text ?? '').slice(0, 90),
      uriFolle.error !== undefined ||
        String(uriFolle.result?.contents?.[0]?.text ?? '').length > 0)
    const uriInconnue = await client.demander('resources/read', { uri: 'encre://poisson' })
    j.cas('une URI INCONNUE rend une erreur qui la NOMME, pas une ressource vide',
      'une erreur JSON-RPC citant « encre://poisson »',
      JSON.stringify(uriInconnue.error?.message ?? uriInconnue.result ?? '').slice(0, 90),
      uriInconnue.error !== undefined && String(uriInconnue.error.message).includes('encre://poisson'))

    const invites = await client.demander('prompts/list', {})
    const noms = (invites.result?.prompts ?? []).map((p) => p.name).sort()
    j.cas('les trois invites sont annoncées avec leurs arguments',
      'critiquer, dessiner, tester', JSON.stringify(noms),
      JSON.stringify(noms) === JSON.stringify(['critiquer', 'dessiner', 'tester']))

    const dessiner = await client.demander('prompts/get', {
      name: 'dessiner',
      arguments: { demande: `une maison simple, au trait, au repère ${repere.id}` },
    })
    const messages = dessiner.result?.messages ?? []
    const typesDuPremier = messages.flatMap((m) => [m.content?.type])
    j.cas('l’invite « dessiner » porte la demande ET la capture du cadre',
      'un contenu texte citant la demande, et un contenu image',
      `types ${JSON.stringify(typesDuPremier)}`,
      messages.some((m) => m.content?.type === 'text' && String(m.content.text).includes('une maison simple')) &&
        messages.some((m) => m.content?.type === 'image'))
    const texteDessiner = messages.filter((m) => m.content?.type === 'text')
      .map((m) => String(m.content.text)).join('\n')
    j.cas('l’invite « dessiner » impose la discipline brouillon → critique → validation',
      'le texte cite brouillon_ouvrir et brouillon_valider — les noms que le modèle APPELLE',
      texteDessiner.includes('brouillon') ? 'oui' : 'non',
      texteDessiner.includes('brouillon_ouvrir') && texteDessiner.includes('brouillon_valider'))
    /**
     * ⚠️ **LES NOMS SONT CEUX DES OUTILS, PAS CEUX DES COMMANDES.** Le modèle
     * appelle `dessin_chemins` ; `dessin.chemins` est le nom de la commande de
     * la façade, celui de `docs/api.md` et de `encre://api`. Les deux existent
     * et l'invite doit employer le premier, en disant que le second est son
     * autre écriture — sans quoi elle envoie le modèle appeler un outil qui
     * n'est pas dans sa liste.
     */
    j.cas('… en NOMMANT les outils comme le modèle les voit, avec un `_`',
      'dessin_chemins et vision_capturer dans le texte · aucun nom pointé en position d’appel',
      `dessin_chemins ${texteDessiner.includes('dessin_chemins')} · ` +
        `vision_capturer ${texteDessiner.includes('vision_capturer')} · ` +
        `« dessin.chemins » ${texteDessiner.includes('dessin.chemins')}`,
      texteDessiner.includes('dessin_chemins') && texteDessiner.includes('vision_capturer') &&
        !texteDessiner.includes('dessin.chemins'))
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : une invite qui dirait « Image
     * jointe : NON » À TOUT COUP rendrait les deux cas « sans image » verts
     * pendant que le canal image serait mort. Ici l'onglet est branché et
     * l'image EST jointe : le texte doit dire l'inverse.
     */
    j.cas('contre-preuve · « l’invite annonce toujours une image absente » doit TOMBER',
      '« Image jointe : NON » alors que le message porte bel et bien une image',
      `« Image jointe : NON » : ${texteDessiner.includes('Image jointe : NON')} · ` +
        `contenus image : ${messages.filter((m) => m.content?.type === 'image').length}`,
      texteDessiner.includes('Image jointe : NON'), { contrePreuve: true })
    j.cas('… et quand l’image EST jointe, le texte l’annonce et décrit son échelle',
      '« Image jointe : OUI » · l’échelle (1000 unités, grille de 100) dans le texte',
      `« ${texteDessiner.split('\n').filter((l) => l.includes('Image jointe')).join(' ').slice(0, 110)} »`,
      texteDessiner.includes('Image jointe : OUI') && texteDessiner.includes('1000 unités') &&
        texteDessiner.includes('100'))
    /**
     * **UNE INVITE NE DESSINE PAS**, et c'est ce qui permet de la déclencher
     * sans rien risquer. La preuve se prend sur le DOCUMENT, jamais sur le
     * texte de l'invite (classe 6) : le nombre de traits doit être le même
     * avant et après un `prompts/get`, qui vient pourtant d'appeler la façade.
     */
    const traitsApres = JSON.parse(String((await client.demander('resources/read',
      { uri: 'encre://document' })).result?.contents?.[0]?.text ?? '{}'))?.nbTraits
    const traitsAvant = JSON.parse(texteDoc || '{}')?.nbTraits
    j.cas('aucune invite, aucune ressource n’a POSÉ d’encre — la preuve est sur le document',
      'le même nombre de traits qu’avant les lectures',
      `${traitsAvant} traits avant · ${traitsApres} après`,
      Number.isInteger(traitsAvant) && traitsApres === traitsAvant)

    const critiquer = await client.demander('prompts/get', {
      name: 'critiquer', arguments: { repere: String(repere.id) },
    })
    j.cas('l’invite « critiquer » interdit explicitement de dessiner',
      'un texte disant de ne rien dessiner · une image jointe',
      `types ${JSON.stringify((critiquer.result?.messages ?? []).map((m) => m.content?.type))}`,
      (critiquer.result?.messages ?? []).some((m) => m.content?.type === 'text' &&
        String(m.content.text).includes('NE DESSINE RIEN')) &&
        (critiquer.result?.messages ?? []).some((m) => m.content?.type === 'image'))

    /**
     * **LE REPÈRE SE LIT DANS LA PHRASE — PAR SON NOM AUSSI, ET SANS REPÈRE
     * C'EST LA VUE** (gate IA, D.4.4 et arbitrage 2.8.3). Le repère du banc
     * s'appelle « banc-mcp » ; la phrase le désigne par ce nom, et l'invite
     * dicte son NUMÉRO. Sans repère du tout, l'invite vise la vue courante et
     * joint sa capture (`vision.vue`), avec `cadre: { type: "vue" }`.
     */
    const parLeNom = await client.demander('prompts/get', {
      name: 'dessiner', arguments: { demande: 'un cercle au repère banc-mcp, au trait' },
    })
    const texteParLeNom = (parLeNom.result?.messages ?? []).filter((m) => m.content?.type === 'text')
      .map((m) => String(m.content.text)).join('\n')
    j.cas('l’invite « dessiner » comprend un repère désigné par son NOM, et dicte son numéro',
      `aucune erreur · le texte cite « repère ${repere.id} » et cadre.id ${repere.id}`,
      `erreur ${JSON.stringify(parLeNom.error?.message ?? null)?.slice(0, 60)} · ` +
        `« repère ${repere.id} » : ${texteParLeNom.includes(`repère ${repere.id}`)}`,
      parLeNom.error === undefined && texteParLeNom.includes(`repère ${repere.id}`) &&
        texteParLeNom.includes(`id: ${repere.id} }`))
    const critiquerParLeNom = await client.demander('prompts/get', {
      name: 'critiquer', arguments: { repere: 'Banc-MCP' },
    })
    const texteCritiqueNom = (critiquerParLeNom.result?.messages ?? []).filter((m) => m.content?.type === 'text')
      .map((m) => String(m.content.text)).join('\n')
    j.cas('… et « critiquer » aussi, sans tenir compte de la casse',
      `aucune erreur · le texte cite « repère ${repere.id} »`,
      `erreur ${JSON.stringify(critiquerParLeNom.error?.message ?? null)?.slice(0, 60)}`,
      critiquerParLeNom.error === undefined && texteCritiqueNom.includes(`repère ${repere.id}`))
    const sansRepere = await client.demander('prompts/get', {
      name: 'dessiner', arguments: { demande: 'un cercle au trait' },
    })
    const messagesSansRepere = sansRepere.result?.messages ?? []
    const texteSansRepere = messagesSansRepere.filter((m) => m.content?.type === 'text')
      .map((m) => String(m.content.text)).join('\n')
    j.cas('sans repère dans la phrase, « dessiner » vise la VUE COURANTE et joint sa capture',
      'aucune erreur · « VUE COURANTE » et cadre { type: "vue" } dans le texte · une image · « Image jointe : OUI »',
      `erreur ${JSON.stringify(sansRepere.error?.message ?? null)?.slice(0, 50)} · ` +
        `vue ${texteSansRepere.includes('VUE COURANTE')} · image ${messagesSansRepere.some((m) => m.content?.type === 'image')}`,
      sansRepere.error === undefined && texteSansRepere.includes('VUE COURANTE') &&
        texteSansRepere.includes('{ type: "vue" }') && texteSansRepere.includes('Image jointe : OUI') &&
        messagesSansRepere.some((m) => m.content?.type === 'image'))
    /**
     * SABOTAGE DE L'INSTRUMENT : une invite qui viserait TOUJOURS la vue
     * rendrait le cas ci-dessus vert en ignorant le repère. Le cas « par le
     * nom » le tient déjà ; on le redit ici, en contre-preuve lisible.
     */
    j.cas('contre-preuve · « l’invite vise toujours la vue » doit TOMBER',
      '« VUE COURANTE » dans le texte d’une demande qui NOMME un repère',
      `${texteParLeNom.includes('VUE COURANTE')}`,
      texteParLeNom.includes('VUE COURANTE'), { contrePreuve: true })

    const testerSansArg = await client.demander('prompts/get', { name: 'tester', arguments: {} })
    j.cas('une invite à qui il MANQUE un argument requis refuse en le nommant',
      'erreur JSON-RPC citant « scenario »',
      JSON.stringify(testerSansArg.error?.message ?? testerSansArg.result).slice(0, 90),
      testerSansArg.error !== undefined && String(testerSansArg.error.message).includes('scenario'))

    /**
     * **UN `repere` QUI N'EST PAS UN ID NE DOIT JAMAIS DEVENIR `NaN`.**
     *
     * ⚠️ C'est la violation de la garde, et elle vaut d'être écrite en entier :
     * `Number('Test')` rend `NaN`, l'invite dictait « Dessine dans le cadre du
     * repère NaN » ET un `dessin.chemins` avec `cadre.id: NaN` — donc un ORDRE
     * D'ÉCRITURE FAUX donné au modèle, par une invite dont le commentaire jure
     * qu'elle ne mute rien. Pire, « Test » était l'exemple de `docs/mcp.md` :
     * le premier geste du mode d'emploi produisait le défaut.
     *
     * L'oracle porte sur le TEXTE RENDU autant que sur l'erreur : un refus qui
     * laisserait quand même passer un message contenant « NaN » n'aurait rien
     * refusé.
     */
    /**
     * DEPUIS LE GATE IA (06/09), LE REPÈRE SE LIT DANS LA PHRASE : un nom
     * INCONNU est refusé en listant les repères qui existent, un « numéro »
     * mal formé (« 12abc », « 1.5 ») est un nom que personne ne porte, et une
     * phrase VIDE manque d'argument. Aucun des trois ne doit rendre « NaN ».
     */
    for (const [etiquette, valeur, attendu] of [
      ['un NOM de repère inconnu', 'au repère Test', 'Test'],
      ['un id à moitié numérique', 'au repère 12abc', '12abc'],
      ['un nombre à virgule', 'au repère 1.5', '1.5'],
      ['une phrase vide', ' ', 'demande'],
    ]) {
      const rendu = await client.demander('prompts/get', {
        name: 'dessiner', arguments: { demande: valeur === ' ' ? ' ' : `une maison simple, au trait, ${valeur}` },
      })
      const tout = JSON.stringify(rendu.result ?? '')
      j.cas(`l’invite « dessiner » REFUSE ${etiquette} au lieu de dicter « repère NaN »`,
        `erreur JSON-RPC citant « ${attendu} » · aucun « NaN » rendu au modèle`,
        `erreur ${JSON.stringify(rendu.error?.message ?? null)?.slice(0, 90)} · ` +
          `« NaN » dans le rendu : ${tout.includes('NaN')}`,
        rendu.error !== undefined && String(rendu.error.message).includes(attendu) &&
          !tout.includes('NaN'))
    }
    /**
     * ⚠️ **ET UN NOM INCONNU DIT CE QUI EXISTE** : le refus liste les repères
     * du document, avec leur numéro — c'est ce qui permet au modèle (ou à
     * l'utilisateur) de corriger sans un aller-retour de plus.
     */
    const nomInconnu = await client.demander('prompts/get', {
      name: 'dessiner', arguments: { demande: 'un cercle au repère Poisson' },
    })
    j.cas('… et le refus d’un nom inconnu LISTE les repères existants, numéro et nom',
      `une erreur citant « Poisson » et « ${repere.id} « banc-mcp » »`,
      JSON.stringify(nomInconnu.error?.message ?? null)?.slice(0, 120),
      nomInconnu.error !== undefined && String(nomInconnu.error.message).includes('Poisson') &&
        String(nomInconnu.error.message).includes(`${repere.id} « banc-mcp »`))
    /**
     * **UNE CHAÎNE BIEN FORMÉE PEUT DÉSIGNER UN NOMBRE IMPOSSIBLE.**
     *
     * ⚠️ C'est le même défaut que ci-dessus, une porte plus loin, et il a
     * survécu au premier correctif : `/^\d+$/` accepte 400 chiffres, `Number()`
     * en fait `Infinity`, et l'invite dictait « repère Infinity » avec un
     * `dessin.chemins` à `cadre.id: Infinity`. Le contrôle de FORME ne suffit
     * pas ; il faut juger la VALEUR. Et aucune façade ne rattrape ce cas : une
     * invite n'appelle rien, elle DICTE un texte que le modèle exécutera.
     */
    const trop = await client.demander('prompts/get', {
      name: 'dessiner', arguments: { demande: `une maison simple, au trait, au repère ${'9'.repeat(400)}` },
    })
    const rendu400 = JSON.stringify(trop.result ?? '')
    j.cas('l’invite « dessiner » REFUSE 400 chiffres au lieu de dicter « repère Infinity »',
      'erreur JSON-RPC (400 chiffres ne sont pas un entier sûr : c’est un nom que personne ne porte) · ' +
      'aucun « Infinity » rendu au modèle',
      `erreur ${JSON.stringify(trop.error?.message ?? null)?.slice(0, 80)} · ` +
        `« Infinity » dans le rendu : ${rendu400.includes('Infinity')}`,
      trop.error !== undefined && String(trop.error.message).includes('999') &&
        !rendu400.includes('Infinity'))
    /**
     * ⚠️ **ET L'URI HÉRITE DE LA MÊME BORNE**, puisqu'elle lit le même juge.
     * Sans quoi `encre://capture/repere/999…9` serait parti vers la façade avec
     * un `cadre.id: Infinity` — refusé là-bas, mais pour une raison que le
     * modèle aurait dû aller chercher au lieu de la lire tout de suite.
     */
    const uriTrop = await client.demander('resources/read',
      { uri: `encre://capture/repere/${'9'.repeat(400)}` })
    j.cas('… et l’URI de ressource refuse EXACTEMENT le même id hors bornes',
      'erreur JSON-RPC « ressource inconnue » · aucun « Infinity » rendu',
      `${JSON.stringify(uriTrop.error?.message ?? uriTrop.result ?? '').slice(0, 60)}…`,
      uriTrop.error !== undefined && String(uriTrop.error.message).includes('ressource inconnue') &&
        !JSON.stringify(uriTrop.result ?? '').includes('Infinity'))
    /**
     * SABOTAGE DE L'INSTRUMENT : une borne de valeur trop serrée refuserait des
     * ids parfaitement ordinaires, et les deux cas ci-dessus resteraient verts
     * pendant que l'invite serait morte. `"007"` — bien formé, avec des zéros de
     * tête — et `"3"` DOIVENT passer tous les deux.
     */
    const ordinaires = []
    for (const v of ['007', '3']) {
      const r = await client.demander('prompts/get', {
        name: 'dessiner', arguments: { demande: `une maison simple, au trait, au repère ${v}` },
      })
      ordinaires.push(`${v} → ${r.error === undefined ? 'passe' : `REFUSÉ (${r.error.message.slice(0, 40)})`}`)
    }
    j.cas('contre-preuve · « la borne de valeur refuse aussi les ids ordinaires » doit TOMBER',
      '« 007 » ou « 3 » refusé alors que les deux désignent un entier sûr',
      ordinaires.join(' · '),
      ordinaires.some((t) => t.includes('REFUSÉ')), { contrePreuve: true })

    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : un `prompts/get` qui refuserait
     * TOUT `repere` rendrait les quatre cas ci-dessus verts en cassant l'invite
     * — et le banc ne le verrait pas, puisqu'il ne demande qu'un refus. Un id
     * bien formé DOIT passer, et il passe déjà plus haut ; on le redemande ici,
     * collé aux refus, pour que la comparaison soit lisible d'un coup d'œil.
     */
    const idBienForme = await client.demander('prompts/get', {
      name: 'dessiner', arguments: { repere: String(repere.id), demande: 'une maison simple, au trait' },
    })
    j.cas('contre-preuve · « l’invite refuse tout repere » doit TOMBER',
      `un id bien formé (${repere.id}) est refusé lui aussi`,
      `erreur ${JSON.stringify(idBienForme.error?.message ?? null)?.slice(0, 60)}`,
      idBienForme.error !== undefined, { contrePreuve: true })
    /**
     * **ET LA MÊME RÈGLE VAUT POUR L'URI DE RESSOURCE**, qui la portait déjà :
     * les deux définitions de « qu'est-ce qu'un id » doivent être la MÊME
     * (leçon n°66). Si l'une acceptait `12abc` que l'autre refuse, le modèle
     * apprendrait deux conventions pour une seule chose.
     */
    const uriPasUnId = await client.demander('resources/read', { uri: 'encre://capture/repere/12abc' })
    j.cas('… et l’URI de ressource refuse EXACTEMENT le même id mal formé',
      'erreur JSON-RPC « ressource inconnue » citant l’URI',
      JSON.stringify(uriPasUnId.error?.message ?? uriPasUnId.result ?? '').slice(0, 90),
      uriPasUnId.error !== undefined && String(uriPasUnId.error.message).includes('12abc'))

    /**
     * **LA CEINTURE DE `planDInvite`, ÉPROUVÉE SUR LA FABRIQUE ELLE-MÊME.**
     *
     * ⚠️ Ces cas n'appellent PAS le serveur, et c'est le point : le serveur ne
     * peut pas atteindre cette fonction sans jugement préalable, donc un cas
     * qui passerait par lui ne prouverait rien de la ceinture. On importe la
     * fabrique et on l'appelle comme un futur appelant distrait le ferait.
     *
     * ⚠️ **TROISIÈME RÉCIDIVE DE LA MÊME CLASSE, ET LA PLUS INSTRUCTIVE.** La
     * ceinture jugeait LA VALEUR REÇUE (`args.repere !== undefined`) au lieu de
     * juger L'INVITE : un `repere` ABSENT la contournait entièrement, et
     * `planDInvite('dessiner', { demande: 'x' })` rendait « repère NaN » —
     * exactement le défaut d'origine, dans le garde écrit pour le fermer. La
     * question juste est « cette invite déclare-t-elle un repère ? », lue dans
     * la table, comme le fait `argumentsFautifs`.
     */
    for (const [nomInvite, argsInvite, etiquette] of [
      ['dessiner', { demande: 'x' }, 'un `repere` ABSENT'],
      ['critiquer', {}, 'aucun argument du tout'],
      ['dessiner', { repere: '', demande: 'x' }, 'un `repere` vide'],
      ['dessiner', { repere: 'Test', demande: 'x' }, 'un NOM de repère'],
    ]) {
      let verdict
      try {
        const p = planDInvite(nomInvite, argsInvite)
        verdict = `rendu · NaN dans le texte : ${String(p?.texte ?? '').includes('NaN')}`
      } catch (e) { verdict = `jet : ${String(e.message).slice(0, 50)}` }
      j.cas(`\`planDInvite\` REFUSE ${etiquette}, quel que soit l’appelant`,
        'un jet nommant « repere » · aucun texte rendu',
        verdict, verdict.startsWith('jet') && verdict.includes('repere'))
    }
    /**
     * SABOTAGE DE L'INSTRUMENT (ruling C10) : une ceinture qui jetterait sur
     * TOUTE invite rendrait les quatre cas ci-dessus verts en tuant la
     * fabrique. `tester` ne déclare aucun `repere` — il ne doit pas jeter — et
     * `dessiner` avec un id bien formé non plus.
     */
    const survivants = []
    for (const [nomInvite, argsInvite] of [
      ['tester', { scenario: 'une spirale' }],
      ['dessiner', { demande: 'une maison', cible: { type: 'repere', id: 3 } }],
      ['dessiner', { demande: 'une maison', cible: { type: 'vue' } }],
    ]) {
      try {
        const p = planDInvite(nomInvite, argsInvite)
        survivants.push(`${nomInvite} → ${p === null ? 'null' : `${p.texte.length} caractères`}`)
      } catch (e) { survivants.push(`${nomInvite} → JET (${String(e.message).slice(0, 30)})`) }
    }
    j.cas('contre-preuve · « la ceinture jette sur toute invite » doit TOMBER',
      '`tester` sans repere, `dessiner` sur le repère 3 ou sur la vue jette lui aussi',
      survivants.join(' · '),
      survivants.some((t) => t.includes('JET')), { contrePreuve: true })

    const inviteFolle = await client.demander('prompts/get', { name: 'peindre', arguments: {} })
    j.cas('une invite inconnue rend une erreur MCP propre',
      'erreur JSON-RPC', JSON.stringify(inviteFolle.error?.message ?? inviteFolle.result).slice(0, 80),
      inviteFolle.error !== undefined)
    const apresLInconnue = await client.demander('prompts/list', {})
    j.cas('contre-preuve · « le serveur est mort sur l’invite inconnue » doit TOMBER',
      'prompts/list ne répond plus',
      `${apresLInconnue.result?.prompts?.length} invites`,
      apresLInconnue.result?.prompts === undefined, { contrePreuve: true })

    /**
     * L'ARRÊT PROPRE, ET C'EST LE DERNIER CAS PARCE QU'IL TUE LE SUJET.
     *
     * Trois choses à la fois, et les trois comptent : l'onglet reçoit un 4006
     * (« le serveur revient, reste branché ») et non un 1006 muet ; le
     * processus enfant meurt vraiment au lieu de rester pendu sur une socket ;
     * le port du pont est rendu. L'ORACLE DU 4006 EST LE TOAST DE LA PAGE, et
     * il est choisi pour ça : l'application dit « Serveur d’agent arrêté » sur
     * un 4006 et « Connexion à l’agent perdue » sur une mort brutale. Deux
     * phrases distinctes pour deux faits distincts — un compteur de sockets ne
     * saurait pas les séparer.
     */
    /**
     * SABOTAGE DE L'INSTRUMENT, AVANT L'ARRÊT ET SUR LE MÊME PORT. Une sonde
     * qui rendrait « personne n'écoute » quoi qu'il arrive ferait passer le cas
     * du port rendu même si le serveur tenait encore le sien. On la pointe donc
     * sur `PORT_T3` PENDANT que le pont l'écoute : elle doit dire l'inverse
     * de ce qu'elle dira trente lignes plus bas, sinon elle ne dit rien.
     *
     * ⚠️ ET SURTOUT PAS SUR 5174 : Vite y écoute sur `localhost`, que macOS
     * résout en `::1`. Une sonde TCP sur `127.0.0.1:5174` rend donc « personne
     * n'écoute » — ce qui est VRAI de cette adresse-là, et faisait passer ce
     * sabotage pour un défaut de la sonde. Mesuré : contre-preuve non détectée
     * au premier tour.
     */
    const portTenu = await personneNEcoute(PORT_T3)
    j.cas('contre-preuve · « la sonde de port dit toujours que personne n’écoute » doit TOMBER',
      `personne n’écoute sur ${PORT_T3}, que le pont tient pourtant encore`,
      `personne n’écoute : ${portTenu}`, portTenu, { contrePreuve: true })

    client.arreter()
    let toastArret = ''
    for (let k = 0; k < 100; k++) {
      toastArret = await page.evaluate(() => document.getElementById('toast')?.textContent ?? '')
      if (toastArret.includes('arrêté')) break
      await new Promise((r) => setTimeout(r, 50))
    }
    j.cas('à l’arrêt du serveur, l’onglet reçoit un 4006 et l’application le DIT',
      'toast « Serveur d’agent arrêté — l’onglet se reconnectera tout seul »',
      `« ${toastArret} »`,
      toastArret.includes('Serveur d’agent arrêté'))
    j.cas('… et surtout PAS le message de la mort brutale (le 4006 est bien lu, pas deviné)',
      'toast sans « Connexion à l’agent perdue »', `« ${toastArret} »`,
      !toastArret.includes('Connexion à l’agent perdue'))
    const fin = await client.attendreLaFin()
    j.cas('le processus du serveur MCP se termine vraiment sur SIGTERM',
      'un code ou un signal de sortie en moins de 8 s', JSON.stringify(fin),
      fin !== null)
    const portRendu = await personneNEcoute(PORT_T3)
    j.cas('… et le port du pont est rendu — rien n’écoute plus',
      `connexion refusée sur 127.0.0.1:${PORT_T3}`, `personne n’écoute : ${portRendu}`,
      portRendu)
  } finally {
    if (fermerPage !== null) await fermerPage()
    for (const d of dossiersJetables) rmSync(d, { recursive: true, force: true })
    for (const s of sockets) { try { s.sock.close() } catch { /* déjà fermée */ } }
    client.arreter()
    /**
     * ⚠️ **LE COUPERET, ET IL EST LÀ POUR LE JOUR OÙ LE CAS DE L'ARRÊT TOMBE.**
     * `arreter()` demande poliment ; si le serveur refusait de mourir — ce qui
     * est précisément ce que le cas « se termine sur SIGTERM » mesure —, ses
     * tuyaux stdio tiendraient la boucle d'événements et le banc resterait pendu
     * après avoir rendu son bilan. Le `tuer()` ne fausse aucun verdict : il
     * arrive APRÈS que tous les cas ont été jugés.
     */
    await client.attendreLaFin(4000)
    client.tuer()
    vite.arreter()
  }
})
