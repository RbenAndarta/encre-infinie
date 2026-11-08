/**
 * BANC A100 — LES LIAISONS DE TEXTURES APRÈS LE GL BRUT DE LA RÉSIDENCE.
 *
 * ═══════════════════ LE DÉFAUT QU'IL ÉPINGLE ═══════════════════
 *
 * Vue proche VIDE (tout le papier : ni encre, ni photo) après un téléport depuis le
 * champ lointain, sous charge — parfois plus de 60 s. Cause, prise à l'espion GL :
 * « glDrawElements: Feedback loop formed between Framebuffer and active Texture ».
 * La résidence des photos écrit ses niveaux en GL BRUT (bandes, mipmaps, pose
 * d'export), puis rend l'état à Pixi par `GlTextureSystem.resetState`, qui DÉCLARE
 * toutes les unités liées à la texture vide — sans les y lier. Une cible de rendu
 * (le calque composé) restée liée sur une unité ≥ 1 y reste, invisible pour Pixi :
 * au rendu suivant DANS cette cible, le programme du lot (qui échantillonne toutes
 * les unités) forme une boucle de rétroaction, le dessin est rejeté — et Pixi, qui
 * croit l'unité vide, ne la délie jamais : le blanc DURE.
 *
 * ═══════════════════ CE QU'IL MESURE ═══════════════════
 *
 *  I. INVARIANT (déterministe) : une cible de rendu liée par Pixi sur l'unité 8,
 *     puis `rendreEtatTextures` — aucune unité où le GL lie autre chose que ce que
 *     croit le cache de Pixi, et un rendu DANS la cible sans erreur GL.
 *  II. LE MÊME INVARIANT PAR LE FILET DU TICKER (garde A100) : `attraperFrame`
 *     remet le renderer à neuf après une frame qui a levé — par
 *     `rendreEtatRenderer`, jamais par un `resetState` nu.
 *  F. FONCTIONNEL : `LOINTAIN_FREIN=6 npm run banc:image-lointain` — la § 2 (vue
 *     proche ×8 après le champ lointain) sous CPU freiné ×6, et AUCUNE erreur GL de
 *     boucle de rétroaction de toute la séance (cas « console GL » de ce banc-là).
 * Contre-preuves : `imageSabotage.etatTexturesUniteZero` (l'ancien rendu d'état de
 * la résidence), `imageSabotage.filetSansLiaisons` (l'ancien filet).
 * Témoin : `ENCRE_URL_TEMOIN` (avant A100) — ROUGE.
 *
 * Usage : ENCRE_URL=http://127.0.0.1:PORT/ [ENCRE_URL_TEMOIN=…] node bancs/banc-liaisons-textures.mjs
 */
import { frame, jouer, ouvrir } from './harnais.mjs'

const URL_TESTE = process.env.ENCRE_URL
const URL_TEMOIN = process.env.ENCRE_URL_TEMOIN ?? null
if (!URL_TESTE || /:(5173|4180)\b/.test(URL_TESTE) || (URL_TEMOIN && /:(5173|4180)\b/.test(URL_TEMOIN))) {
  console.error('banc:liaisons-textures — ENCRE_URL requis, jamais 5173 ni 4180')
  process.exit(2)
}

async function jouerSur(j, base, tag, temoin) {
  const s = await ouvrir({ base, query: '?seed=1' })
  const { page } = s
  try {
    await frame(page, 6)
    const tour = (sab, chemin = 'residence') => page.evaluate(([x, chemin]) => {
      const E = window.__encre
      if (x) Object.assign(E.imageSabotage, x)
      try {
        return E.liaisonsTextures ? E.liaisonsTextures(chemin) : null
      } finally {
        if (x) Object.assign(E.imageSabotage, Object.fromEntries(Object.keys(x).map((k) => [k, false])))
      }
    }, [sab, chemin])
    const r = await tour(null)
    j.cas(`${tag} · I · cible liée sur l'unité 8, puis l'état rendu à Pixi : GL ≡ cache de Pixi sur toutes les unités, et un rendu DANS la cible sans erreur`,
      '0 unité incohérente · erreur 0', r, r !== null && r.incoherentes.length === 0 && r.erreurGl === 0)
    if (!temoin) {
      const c = await tour({ etatTexturesUniteZero: true })
      j.cas('CP · etatTexturesUniteZero : GL ≡ cache, rendu sans erreur', '0 · 0', c, c !== null && c.incoherentes.length === 0 && c.erreurGl === 0, { contrePreuve: true })
    }
    if (!temoin && r !== null) {
      j.cas('coût CPU du rendu d’état, toutes unités (headless, INDICATIF : une bande en paie un)', '≤ 50 µs', r.coutUs, r.coutUs.toutes <= 50)
    }
    await frame(page, 4)
    const r2 = await tour(null)
    j.cas(`${tag} · I · rejoué après la contre-preuve (l'état sain est rendu en sortant)`, '0 · 0', r2, r2 !== null && r2.incoherentes.length === 0 && r2.erreurGl === 0)
    const f = await tour(null, 'filet')
    j.cas(`${tag} · II · cible liée sur l'unité 8, puis le FILET du ticker (renderer remis à neuf) : GL ≡ cache, rendu DANS la cible sans erreur`,
      '0 unité incohérente · erreur 0', f, f !== null && f.incoherentes.length === 0 && f.erreurGl === 0)
    if (!temoin) {
      const cf = await tour({ filetSansLiaisons: true }, 'filet')
      j.cas('CP · filetSansLiaisons (l’ancien filet) : GL ≡ cache, rendu sans erreur', '0 · 0', cf, cf !== null && cf.incoherentes.length === 0 && cf.erreurGl === 0, { contrePreuve: true })
      await frame(page, 4)
      const f2 = await tour(null, 'filet')
      j.cas(`${tag} · II · rejoué après la contre-preuve`, '0 · 0', f2, f2 !== null && f2.incoherentes.length === 0 && f2.erreurGl === 0)
    }
  } finally {
    await s.fermer()
  }
}

await jouer('banc:liaisons-textures — A100, les liaisons de textures après le GL brut', async (j) => {
  await jouerSur(j, URL_TESTE, 'patch', false)
})
if (URL_TEMOIN !== null) {
  await jouer('banc:liaisons-textures — TÉMOIN (doit être ROUGE)', async (j) => {
    await jouerSur(j, URL_TEMOIN, 'témoin', true)
  })
}
