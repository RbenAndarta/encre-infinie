/**
 * BANC DE L'IMPORT ET DES PANNEAUX OUVERTS — un document remplacé ne doit
 * laisser AUCUNE surface montrer le document abandonné.
 *
 * ⚠️ POURQUOI CE BANC EXISTE (constat n°27). `remplacerDocument` reconstruit
 * tout le modèle — traits, calques, repères, guides, texte — mais les panneaux
 * déjà OUVERTS, eux, gardent le DOM qu'ils avaient rendu. Le panneau des
 * repères en était la démonstration : ses rangées continuaient d'afficher les
 * repères du dessin abandonné, et elles étaient INERTES (leurs fermetures
 * tiennent les anciens objets `Repere`, donc `deplacer` sort sur
 * `indexOf === -1`) pendant qu'un clic emmenait la caméra à une pose qui
 * n'existe plus. Un import est précisément l'opération d'une RESTAURATION de
 * sauvegarde : le défaut est sur le chemin de la récupération de données.
 *
 * L'ORACLE EST LA CONFRONTATION DOM ↔ DOCUMENT, et il exige des noms
 * DISCERNABLES : le fichier importé renomme ses repères (`IA`, `IB`…) pour que
 * « le panneau est à jour » ne puisse pas être vrai par coïncidence — avec les
 * noms d'origine (`Repère 1`…), les deux listes se ressemblent et l'oracle
 * serait aveugle (n°132).
 *
 * LE FICHIER EST FABRIQUÉ HORS DE L'APPLICATION. On exporte un `.encre` réel,
 * on patche son manifeste en Node (gzip · `ENCREDOC` · uint32LE · JSON paddé
 * AUX ESPACES — le format se décrit lui-même dans `src/encre.ts`), et on le
 * ré-importe par `encreImporter`, c'est-à-dire par toutes les gardes de
 * `importerEncre`. Rien ici ne prouverait un chemin que l'utilisateur n'a pas :
 * il ouvre un fichier, nous aussi.
 *
 * LES JUMEAUX (n°115 — « la moitié oubliée n'est jamais celle qu'on regarde »)
 * sont joués en ROUGE CONNU, pas en KO : ce sont des défauts NOMMÉS que ce diff
 * ne corrige pas, et un banc qui naît rouge d'un défaut connu ne peut plus
 * servir de garde (n°104). Ils crieront le jour où ils passeront.
 */

import { frame, jouer, ouvrir } from './harnais.mjs'
import zlib from 'node:zlib'

/** `?seed=N` avec N ≥ 1 coupe la persistance : le banc n'écrit pas dans le
 * document de Reda. Ne jamais « simplifier ». */
const SEMIS = '?seed=1'
const NB = 5

await jouer('IMPORT — aucun panneau ne montre le document abandonné', async (j) => {
  const { page, cdp, erreurs, fermer } = await ouvrir({ query: SEMIS, w: 1280, h: 900 })
  try {
    const clic = async (sel) => {
      const p = await page.evaluate((s) => {
        const b = document.querySelector(s)
        if (b === null) return null
        const r = b.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      }, sel)
      if (p === null) return false
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
      await frame(page, 2)
      return true
    }

    /* ── la scène : des repères, le panneau OUVERT, puis un fichier fabriqué ── */
    // TP1 : l'icône ouvre la pellicule, le panneau s'ouvre par son ⚙ — absent
    // sur la base, où `clic` rend faux sans rien toucher.
    // TP2 : ⚙ et le panneau sont retirés — la liste des repères EST la
    // pellicule (ses cartes, ses groupes titrés), posée par son « + ».
    await clic('#btn-reperes')
    const tp2 = await page.evaluate(() => document.getElementById('reperes') === null)
    if (!tp2) await clic('#pel-gerer')
    for (let i = 0; i < NB; i++) await page.click(tp2 ? '#pel-ajouter' : '#rep-ajouter')
    await frame(page, 2)
    /** La liste OUVERTE telle qu'on la voit : le panneau (avant TP2), la
     * pellicule (TP2) — ses noms de repères et ses entêtes de dossier. */
    const lireListe = () => page.evaluate(() => {
      const p = document.getElementById('reperes')
      if (p !== null) {
        return {
          ouvert: p.classList.contains('ouvert'),
          dom: [...document.querySelectorAll('#rep-liste .rep-rangee[data-stack] .rep-nom')].map((e) => e.textContent),
          entetes: [...document.querySelectorAll('#rep-liste .rep-dossier .rep-nom')].map((e) => e.textContent),
        }
      }
      return {
        ouvert: document.getElementById('pellicule').classList.contains('ouvert'),
        dom: [...document.querySelectorAll('#pel-defile .pel-carte[data-id] .pel-nom')].map((e) => e.textContent),
        entetes: [...document.querySelectorAll('#pel-defile .pel-dossier-titre')].map((e) => e.textContent.replace(/^[▾▸] /, '')),
      }
    })
    const avant = {
      ...(await lireListe()),
      doc: await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom)),
    }
    if (!avant.ouvert || avant.dom.length !== NB || avant.dom.join(',') !== avant.doc.join(',')) {
      j.cas('PRÉMISSE — panneau OUVERT et à jour AVANT l’import', `${NB} rangées = document`,
        `ouvert ${avant.ouvert} · DOM ${avant.dom.length} · doc ${avant.doc.length}`, false)
      return
    }
    j.cas('PRÉMISSE — panneau ouvert, liste juste avant l’import', `${NB} rangées = document`,
      `${avant.dom.slice(0, 3).join(', ')}…`, true)

    const sessionAvant = await page.evaluate(() => JSON.stringify(window.__encre.reperes().session))
    const b64 = await page.evaluate(async () => {
      const r = await window.__encre.encreExporter(false)
      return r.ok ? window.__encre.encreOctets() : null
    })
    if (b64 === null) {
      j.cas('PRÉMISSE — l’export d’un `.encre` réussit', 'ok', 'refusé', false)
      return
    }
    const brut = zlib.gunzipSync(Buffer.from(b64, 'base64'))
    const magie = brut.subarray(0, 8).toString('latin1')
    const lon = brut.readUInt32LE(8)
    const man = JSON.parse(brut.subarray(12, 12 + lon).toString('utf8'))
    if (magie !== 'ENCREDOC' || !Array.isArray(man.bookmarks?.reperes) || man.bookmarks.reperes.length !== NB) {
      j.cas('PRÉMISSE — le manifeste exporté porte les repères', `${NB} repères`,
        `magie « ${magie} » · ${man.bookmarks?.reperes?.length ?? 'aucun'}`, false)
      return
    }
    // Noms DISCERNABLES + un dossier peuplé : le fichier ne ressemble à rien de
    // ce qui est à l'écran, donc « à jour » ne peut pas être vrai par hasard.
    man.bookmarks.dossiers = [{ id: 900, nom: 'Dossier importé', replie: false }]
    man.bookmarks.reperes.forEach((r, i) => { r.nom = `I${String.fromCharCode(65 + i)}` })
    man.bookmarks.reperes[1].dossierId = 900
    man.bookmarks.reperes[2].dossierId = 900
    man.bookmarks.nextId = 1000
    // Une CAMÉRA distincte dans le fichier : sans elle, la pose du document
    // importé serait celle d'avant (on réimporte notre propre export) et le cas
    // « la session a-t-elle été re-notée ? » ne pourrait rien distinguer.
    man.camera = { x: 12345, y: 6789, zoom: 2, angle: 0 }
    const nj = Buffer.from(JSON.stringify(man), 'utf8')
    const pad = (4 - (nj.length % 4)) % 4
    const ent = Buffer.alloc(12)
    ent.write('ENCREDOC', 0, 'latin1')
    ent.writeUInt32LE(nj.length + pad, 8)
    const pts = brut.subarray(12 + lon + ((4 - (lon % 4)) % 4))
    // Padding AUX ESPACES : `encre.ts` l'écrit ainsi et la longueur annoncée les
    // inclut. Avec des zéros, l'import refuse le manifeste — mesuré, et c'est
    // un bon point pour ses gardes.
    const fichier = zlib.gzipSync(Buffer.concat([ent, nj, Buffer.alloc(pad, 0x20), pts])).toString('base64')

    const imp = await page.evaluate((s) => window.__encre.encreImporter(s), fichier)
    await frame(page, 3)
    if (imp.ok !== true) {
      j.cas('PRÉMISSE — le fichier fabriqué est ACCEPTÉ par l’import', 'ok', `refus « ${imp.refus} »`, false)
      return
    }

    /* ── § 1 — LE PANNEAU DES REPÈRES, resté ouvert ── */
    const apres = {
      ...(await lireListe()),
      ...(await page.evaluate(() => ({
        doc: window.__encre.reperes().reperes.map((r) => r.nom),
        docDossiers: window.__encre.reperes().dossiers.map((d) => d.nom),
      }))),
    }
    j.cas('PRÉMISSE — le panneau est TOUJOURS ouvert après l’import', 'ouvert', `${apres.ouvert}`, apres.ouvert)
    j.cas(
      'le panneau affiche les repères du DOCUMENT, pas ceux du dessin abandonné',
      `[${apres.doc.join(', ')}]`,
      `[${apres.dom.join(', ')}]`,
      apres.dom.join(',') === apres.doc.join(','),
    )
    j.cas(
      'les dossiers du fichier ont leur entête à l’écran',
      `${apres.docDossiers.length} entête(s) : ${apres.docDossiers.join(', ')}`,
      `${apres.entetes.length} : ${apres.entetes.join(', ') || '—'}`,
      apres.entetes.length === apres.docDossiers.length,
    )
    // L'INERTIE : une rangée périmée ne doit pas EXISTER. Sans ce cas, un
    // panneau qui garderait ses vieilles rangées mais les rendrait inoffensives
    // passerait pour corrigé — or c'est l'affichage lui-même qui ment.
    const perimees = apres.dom.filter((n) => !apres.doc.includes(n))
    j.cas(
      'aucune rangée du document abandonné ne subsiste (elles seraient inertes)',
      '0 rangée périmée',
      perimees.length === 0 ? '0' : `${perimees.length} : ${perimees.join(', ')}`,
      perimees.length === 0,
    )
    // TP1 : la PELLICULE, ouverte sous le panneau, montre le même document
    // (cartes des repères dans l'ordre, et aucune carte allumée héritée de
    // l'ancien : ses ids ne désignent plus les mêmes repères). Absente sur la
    // base : rien à juger, et c'est dit.
    const pel = await page.evaluate(() => {
      const d = document.getElementById('pel-defile')
      if (d === null) return null
      return {
        cartes: [...d.querySelectorAll('.pel-carte[data-id] .pel-nom')].map((e) => e.textContent),
        vignettes: d.querySelectorAll('.pel-carte[data-id] img').length,
        // Le groupe titré d'un dossier : son titre, et les cartes qu'il porte.
        groupes: [...d.querySelectorAll('.pel-dossier')].map((g) => ({
          titre: g.querySelector('.pel-dossier-titre')?.textContent ?? '',
          cartes: [...g.querySelectorAll('.pel-carte .pel-nom')].map((e) => e.textContent),
        })),
      }
    })
    if (pel === null) j.note('pellicule absente (base) — cas TP1 non applicable')
    else {
      j.cas('la PELLICULE affiche les repères du DOCUMENT importé, sans vignette de l’ancien',
        `[${apres.doc.join(', ')}] · 0 vignette`, `[${pel.cartes.join(', ')}] · ${pel.vignettes} vignette(s)`,
        pel.cartes.join(',') === apres.doc.join(',') && pel.vignettes === 0)
      const membres = (await page.evaluate(() => {
        const r = window.__encre.reperes()
        return r.reperes.filter((x) => x.dossierId !== undefined).map((x) => x.nom)
      }))
      j.cas('la PELLICULE range les membres du dossier dans UN groupe titré',
        `1 groupe « ▾ ${apres.docDossiers[0] ?? '?'} » : [${membres.join(', ')}]`, pel.groupes,
        pel.groupes.length === 1 && pel.groupes[0].titre.endsWith(apres.docDossiers[0] ?? '\u0000') &&
          pel.groupes[0].cartes.join(',') === membres.join(','))
    }

    /* ── § 2 — CONTRE-PREUVE D'INSTRUMENT ──
     * L'oracle sait-il dire NON ? On lui soumet une liste dont on SAIT qu'elle
     * diffère du document : sans ce cas, « DOM = document » pourrait être vrai
     * parce que la lecture rend deux fois la même chose. */
    const faux = await (async () => {
      const doc = await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom))
      const dom = (await lireListe()).dom
      dom[0] = 'RANGÉE FANTÔME'
      return { egal: dom.join(',') === doc.join(','), dom0: dom[0] }
    })()
    j.cas('CONTRE-PREUVE — une liste délibérément fausse est vue comme fausse',
      'DOM = document', `« ${faux.dom0} » injecté → ${faux.egal ? 'toujours égal' : 'différent'}`, faux.egal, { contrePreuve: true })

    /* ── § 3 — LE GESTE RÉEL : la liste rafraîchie est-elle VIVANTE ? ──
     * Un rafraîchissement qui rendrait des rangées mortes ne vaudrait rien : on
     * en déplace une et on le lit sur le DOCUMENT. */
    // TP2 : le glisser de la pellicule — appui long sur la DERNIÈRE carte,
    // glissée jusqu'avant la première (la bande défile sous la pointe).
    const cibleTP2 = !tp2 ? null : await page.evaluate(() => {
      const d = document.getElementById('pel-defile')
      d.scrollLeft = 0
      const els = [...d.querySelectorAll('.pel-carte[data-id]')]
      if (els.length < 2) return null
      const el = els[els.length - 1]
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      const b = el.getBoundingClientRect()
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, nom: el.querySelector('.pel-nom').textContent }
    })
    if (tp2) {
      if (cibleTP2 === null) j.cas('PRÉMISSE — au moins deux cartes pour exercer un glisser', '≥ 2', 'moins', false)
      else {
        const ordreAvant = await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom).join(','))
        const premiere = await page.evaluate(() => { const b = document.querySelector('#pel-defile .pel-carte[data-id]').getBoundingClientRect(); return b.left + 6 })
        await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cibleTP2.x, y: cibleTP2.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
        await page.waitForTimeout(650)
        for (let k = 1; k <= 8; k++) {
          await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cibleTP2.x + ((premiere - cibleTP2.x) * k) / 8, y: cibleTP2.y, button: 'left', buttons: 1, pointerType: 'mouse' })
          await frame(page, 1)
        }
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: premiere, y: cibleTP2.y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
        await frame(page, 2)
        const ordreApres = await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom).join(','))
        j.cas(
          'les rangées rafraîchies sont VIVANTES — un glisser agit sur le document',
          `l’ordre change (« ${cibleTP2.nom} » remonte)`,
          ordreApres === ordreAvant ? `inchangé : ${ordreApres}` : `→ ${ordreApres}`,
          ordreApres !== ordreAvant,
        )
      }
    }
    const cible = tp2 ? undefined : await page.evaluate(() => {
      const els = [...document.querySelectorAll('#rep-liste .rep-rangee[data-stack]')]
      if (els.length < 2) return null
      const el = els[els.length - 1]
      const n = el.querySelector('.rep-nom').getBoundingClientRect()
      const b = el.getBoundingClientRect()
      const p = els[0].getBoundingClientRect()
      return { x: n.left + 15, y: b.top + b.height / 2, hautY: p.top + 4, nom: el.querySelector('.rep-nom').textContent }
    })
    if (cible === undefined) {
      // TP2 : joué plus haut, sur la pellicule.
    } else if (cible === null) {
      j.cas('PRÉMISSE — au moins deux rangées pour exercer un glisser', '≥ 2', 'moins', false)
    } else {
      const ordreAvant = await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom).join(','))
      await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cible.x, y: cible.y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cible.x, y: cible.y - 20, button: 'left', buttons: 1, pointerType: 'mouse' })
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cible.x, y: cible.hautY, button: 'left', buttons: 1, pointerType: 'mouse' })
      await frame(page, 1)
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cible.x, y: cible.hautY, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' })
      await frame(page, 2)
      const ordreApres = await page.evaluate(() => window.__encre.reperes().reperes.map((r) => r.nom).join(','))
      j.cas(
        'les rangées rafraîchies sont VIVANTES — un glisser agit sur le document',
        `l’ordre change (« ${cible.nom} » remonte)`,
        ordreApres === ordreAvant ? `inchangé : ${ordreApres}` : `→ ${ordreApres}`,
        ordreApres !== ordreAvant,
      )
    }

    /* ── § 4 — LES JUMEAUX, en ROUGE CONNU (non corrigés par ce diff) ── */
    const camera = await page.evaluate(() => ({
      x: window.__encre.camera.x, y: window.__encre.camera.y, zoom: window.__encre.camera.zoom,
      session: JSON.stringify(window.__encre.reperes().session),
    }))
    // Garde de prémisse du cas suivant : la caméra du FICHIER a bien été
    // restaurée, donc « la session n'a pas bougé » voudra dire quelque chose.
    j.cas('PRÉMISSE — la caméra du fichier est restaurée (elle diffère de celle d’avant)',
      'x = 12345 · ×2', `x = ${camera.x} · ×${camera.zoom}`, Math.round(camera.x) === 12345 && camera.zoom === 2)
    /* 🏠 SESSION — le cas est né en ROUGE CONNU (`dette: 'n°27-session'`) et il
     * a été RECLASSÉ le jour où la ligne `noterSession` est entrée dans
     * `remplacerDocument` : il avait alors passé sans qu'on y touche, ce qui est
     * la seule preuve qui vaille. Sa forme a changé APRÈS ce passage, pour
     * asserter la VALEUR et non plus seulement le changement — « elle a bougé »
     * serait vrai d'une session mise à n'importe quoi. */
    const ses = camera.session === null ? null : JSON.parse(camera.session)
    const sessionJuste = ses !== null && Math.round(ses.x) === 12345 && ses.zoom === 2
    j.cas(
      '🏠 Session — après l’import, elle vaut la pose DU DOCUMENT IMPORTÉ',
      'x = 12345 · ×2 (la caméra du fichier)',
      camera.session === sessionAvant
        ? `INCHANGÉE : ${sessionAvant} — pose du document abandonné`
        : `${camera.session}`,
      sessionJuste,
    )

    /* ── § 5 — LE PANNEAU DES CALQUES, ouvert pendant un import ──
     * Vérification d'INVENTAIRE, pas de correctif : il est censé être couvert,
     * mais par un chemin que rien ne documente. `restoreAll` notifie (donc le
     * panneau se refait AVEC les groupes de l'ancien document, `loadGroups` ne
     * prévenant personne), puis `setBackground` notifie À NOUVEAU deux lignes
     * plus bas — et c'est CE second passage, involontaire, qui rattrape tout.
     * Le cas est ici pour que la protection cesse d'être accidentelle : si un
     * jour `setBackground` gagne la garde d'égalité que `setBackgroundVisible`
     * porte déjà, ce cas tombera et dira pourquoi. */
    const nomCalque = 'Calque importé'
    const man2 = JSON.parse(JSON.stringify(man))
    man2.layers = [{ ...man.layers[0], name: nomCalque }]
    man2.groups = []
    const nj2 = Buffer.from(JSON.stringify(man2), 'utf8')
    const pad2 = (4 - (nj2.length % 4)) % 4
    const ent2 = Buffer.alloc(12)
    ent2.write('ENCREDOC', 0, 'latin1')
    ent2.writeUInt32LE(nj2.length + pad2, 8)
    const fichier2 = zlib.gzipSync(Buffer.concat([ent2, nj2, Buffer.alloc(pad2, 0x20), pts])).toString('base64')

    await clic('#btn-calques')
    const calquesOuvert = await page.evaluate(() => document.getElementById('calques').classList.contains('ouvert'))
    if (!calquesOuvert) {
      j.cas('PRÉMISSE — le panneau des calques est ouvert avant l’import', 'ouvert', 'fermé', false)
    } else {
      const imp2 = await page.evaluate((s) => window.__encre.encreImporter(s), fichier2)
      await frame(page, 3)
      const vu = await page.evaluate(() => ({
        dom: [...document.querySelectorAll('#calques .rangée[data-stack] .nom')].map((e) => e.textContent),
        doc: window.__encre.layers.layers().map((l) => l.name),
      }))
      j.cas('PRÉMISSE — le second fichier est accepté', 'ok', `${imp2.ok} ${imp2.refus ?? ''}`, imp2.ok === true)
      j.cas(
        'inventaire · le panneau des CALQUES ouvert suit le document importé',
        `[${vu.doc.join(', ')}]`,
        `[${vu.dom.join(', ')}]`,
        vu.dom.join(',') === vu.doc.join(','),
      )

      /* ── § 6 — LA SENTINELLE DES GROUPES, au FOND IDENTIQUE ──
       * Ce cas ne corrige rien : il est vert des deux côtés aujourd'hui. Il
       * existe pour le jour où quelqu'un harmonisera `setBackground` avec
       * `setBackgroundVisible` en lui donnant la même garde d'égalité — une
       * optimisation parfaitement légitime. `loadGroups` ne prévenant personne,
       * c'est le second `onChange` de `setBackground` qui rafraîchit le panneau
       * aujourd'hui ; le jour où il se taira sur un fond ÉGAL au courant (le cas
       * le plus fréquent, celui du fond par défaut), les entêtes de groupe du
       * fichier n'apparaîtront plus. D'où les deux prémisses : le document
       * courant n'a AUCUN groupe, et le fond du fichier ÉGALE le fond courant —
       * sans elles, le cas serait vert pour de mauvaises raisons.
       */
      const fondEgal = await page.evaluate((c) => window.__encre.layers.background.color === c, man.background.color)
      const zeroGroupe = await page.evaluate(() => window.__encre.layers.groupsList().length === 0)
      const man3 = JSON.parse(JSON.stringify(man))
      const base = man.layers[0]
      man3.layers = [
        { ...base },
        { ...base, id: 101, name: 'Membre A', groupId: 500 },
        { ...base, id: 102, name: 'Membre B', groupId: 500 },
      ]
      man3.groups = [{ id: 500, name: 'Groupe importé', visible: true, collapsed: false }]
      const nj3 = Buffer.from(JSON.stringify(man3), 'utf8')
      const pad3 = (4 - (nj3.length % 4)) % 4
      const ent3 = Buffer.alloc(12)
      ent3.write('ENCREDOC', 0, 'latin1')
      ent3.writeUInt32LE(nj3.length + pad3, 8)
      const fichier3 = zlib.gzipSync(Buffer.concat([ent3, nj3, Buffer.alloc(pad3, 0x20), pts])).toString('base64')

      j.cas('PRÉMISSE — fond du fichier ÉGAL au fond courant, et aucun groupe avant',
        'égal · 0 groupe', `fond ${fondEgal ? 'égal' : 'DIFFÉRENT'} · ${zeroGroupe ? '0' : 'des'} groupe(s)`,
        fondEgal && zeroGroupe)
      const imp3 = await page.evaluate((s) => window.__encre.encreImporter(s), fichier3)
      await frame(page, 3)
      const g3 = await page.evaluate(() => ({
        domGroupes: document.querySelectorAll('#calques .rangée.groupe').length,
        docGroupes: window.__encre.layers.groupsList().map((g) => g.name),
        rangees: document.querySelectorAll('#calques .rangée[data-stack]').length,
      }))
      j.cas('PRÉMISSE — le fichier à groupes est accepté', 'ok', `${imp3.ok} ${imp3.refus ?? ''}`, imp3.ok === true)
      j.cas(
        'sentinelle · les entêtes de GROUPE du fichier sont à l’écran, fond identique',
        `${g3.docGroupes.length} entête(s) : ${g3.docGroupes.join(', ') || '—'}`,
        `${g3.domGroupes} dans le DOM (${g3.rangees} rangées)`,
        g3.docGroupes.length > 0 && g3.domGroupes === g3.docGroupes.length,
      )
    }

    j.cas('aucune erreur de page pendant le banc', '0', `${erreurs.length}${erreurs.length ? ' — ' + erreurs[0] : ''}`, erreurs.length === 0)
  } finally {
    await fermer()
  }
})
