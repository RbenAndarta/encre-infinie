/**
 * PUPITRE-JOUE — verse les verdicts joués (joue/<ID>.json) dans le pupitre
 * (champ `joue` de chaque ligne, table JOUE entre les marqueurs JOUE-DEBUT et JOUE-FIN)
 * et affiche l'état : « 73/73, 0 sans preuve ».
 *
 *   node bancs/pupitre-joue.mjs           # verse + affiche
 *   node bancs/pupitre-joue.mjs --verif   # affiche seulement (code 1 si incomplet)
 *
 * Un verdict SANS preuve n'existe pas (leçon de campagne) : une ligne dont
 * `preuve` est vide, ou dont une capture citée n'existe plus, compte « sans
 * preuve ». Les 9 arbitrages (type question) sont comptés à part.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const RACINE = path.resolve(ICI, '..')
const PUPITRE = path.join(RACINE, 'docs/pupitre-de-gate.html')
const CAMPAGNE = path.join(RACINE, 'docs/archives-campagnes/campagne-finalisation')
const DIR_JOUE = path.join(CAMPAGNE, 'joue')
const verifSeule = process.argv.includes('--verif')

let html = fs.readFileSync(PUPITRE, 'utf8')
const a = html.indexOf('const ONGLETS = [')
const b = html.indexOf('\n];', a)
const ONGLETS = (0, eval)(html.slice(a, b + 3).replace('const ONGLETS =', ''))
const TOUS = ONGLETS.flatMap((o) => o.tests.map((t) => ({ id: t.id, ref: t.ref, onglet: o.id, question: t.type === 'question' })))

const JOUE = {}
if (fs.existsSync(DIR_JOUE)) {
  for (const f of fs.readdirSync(DIR_JOUE).filter((f) => f.endsWith('.json')).sort()) {
    const r = JSON.parse(fs.readFileSync(path.join(DIR_JOUE, f), 'utf8'))
    JOUE[r.id] = {
      verdict: r.verdict, mode: r.mode, preuve: r.preuve ?? '', note: r.note ?? '', date: r.date ?? '', par: r.par ?? '',
      captures: r.captures ?? [], lignes: r.lignes ?? [], consigne: r.consigne ?? '', raison: r.raison ?? '',
    }
  }
}

const VERDICTS = new Set(['OK', 'KO', 'MAIN'])
let jouees = 0, sansPreuve = 0, ok = 0, ko = 0, main = 0, chrome = 0
const manque = []
for (const t of TOUS.filter((t) => !t.question)) {
  const j = JOUE[t.id]
  if (!j) { manque.push(t.id); continue }
  if (j.verdict === 'MAIN-CHROME') { chrome++; manque.push(t.id + '(chrome)'); continue }
  if (!VERDICTS.has(j.verdict)) { manque.push(t.id + '(verdict ' + j.verdict + ')'); continue }
  jouees++
  const preuveOk = j.preuve.trim().length > 0 && j.captures.every((c) => fs.existsSync(path.join(RACINE, c)))
  if (!preuveOk) sansPreuve++
  if (j.verdict === 'OK') ok++
  else if (j.verdict === 'KO') ko++
  else main++
}
const questions = TOUS.filter((t) => t.question)
const qJouees = questions.filter((t) => JOUE[t.id]).length
const nTests = TOUS.length - questions.length

if (!verifSeule) {
  const deb = html.indexOf('/*JOUE-DEBUT*/'), fin = html.indexOf('/*JOUE-FIN*/')
  if (deb < 0 || fin < 0) { console.error('marqueurs JOUE absents du pupitre'); process.exit(2) }
  const corps = JSON.stringify(JOUE, null, 0).slice(1, -1)
  html = html.slice(0, deb + '/*JOUE-DEBUT*/'.length) + '\n' + corps + '\n' + html.slice(fin)
  const d = new Date().toISOString().slice(0, 10)
  html = html.replace(/(<span class="date" id="dateEtat">)[^<]*(<\/span>)/, `$1état du 23 août 2026 · joué par la campagne du ${d} : ${jouees}/${nTests}$2`)
  fs.writeFileSync(PUPITRE, html)
}

console.log(`${jouees}/${nTests}, ${sansPreuve} sans preuve — OK ${ok} · KO ${ko} · MAIN ${main}` +
  (chrome ? ` · ${chrome} à rejouer en Chrome réel` : '') + ` · arbitrages ${qJouees}/${questions.length} avec proposition`)
if (manque.length) console.log('manque : ' + manque.join(' '))
process.exitCode = jouees === nTests && sansPreuve === 0 ? 0 : 1
