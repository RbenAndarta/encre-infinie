export const meta = {
  name: 'bloc0-pupitre',
  description: 'Bloc 0 — jouer les 73 lignes du pupitre de gate (8 onglets + constats 28/29), puis rejouer chaque KO avant de le retenir',
  phases: [
    { title: 'Jouer', detail: 'un agent par onglet du pupitre + un agent constats n°28/29' },
    { title: 'Rejouer', detail: 'chaque KO rejoué seul par un second agent avant d’être retenu' },
  ],
}

const RACINE = '/Users/redabenlaid/Bureau - MacBook Air de Reda/Encre infinie'

const ONGLETS = [
  { id: 'depart', lignes: '287-320', tests: 'A1 A2', special: 'A2 = MAIN d’office (prémisse Wacom, aucun banc ne la prouve). A1 = le neutre : scripte deux minutes condensées (traits, pression variable, zoom, pan, undo, calque) et vérifie l’absence d’erreur page, la stabilité du compte de traits, une capture avant/après ; le RESSENTI reste à Reda : rends A1 en SCRIPTÉ avec verdict OK/KO sur ce qui est mesurable et note « ressenti à Reda » dans note.' },
  { id: 'jour', lignes: '321-442', tests: 'J1 J2 J3 J4 J5 J6 J7 J8 J9', special: 'Les six tranches du 22 août : lis docs/tests-2026-08-22.md (258 lignes) en entier, c’est la source. J5/J6 portent sur plusieurs onglets ouverts sur le même document : deux pages dans le même contexte navigateur, en ?seed= si le test le permet, sinon CHROME-RÉEL.' },
  { id: 'outils', lignes: '443-587', tests: 'D11 D12 D13 D14 D15 D16 D17 D18 D19 D110 D111 D21 D31 D41 D42 D51 D52 D61 D62 D71 D72 D81 D82 D83 D91 D92', special: '26 lignes, gestes par outil. Le pilote sait choisir les outils par les vrais boutons (bancs/pilote.mjs : choisirOutil, choisirModeSelection, reglerTaille, reglerOpacite, verrouEpaisseur, obstacle, contour). Regroupe ce qui partage un état, mais UN JSON par ligne. Pour les gestes clavier utilise page.keyboard. La carte de l’interface est dans docs/parcours-gate.md § La carte de l’interface (L216-351) et les étapes 1 à 12 (L57-215).' },
  { id: 'durcissement', lignes: '588-625', tests: 'C2 C4 C6 C8', special: 'Durcissement 11A/11B : gestes interrompus, filets. Le banc existant bancs/banc-gestes-interrompus.mjs (npm run banc:gestes) est une source de gestes prêts : lis-le et réutilise ses techniques (sansRelache, relacher, pointercancel via CDP).' },
  { id: 'vagues', lignes: '626-698', tests: 'V4 V5 V6 V7 V8 V9 V10', special: 'Sept vagues, ~7 h humaines : chaque ligne renvoie à un dossier de gate (docs/tests-vague4.md, docs/dossier-de-gate-global.md…). Ne rejoue pas les dossiers entiers : pour chaque vague, scripte le parcours-témoin de 5 à 8 gestes que le pupitre décrit dans « Le geste », et rends OK/KO sur ce qui est mesurable + capture. Ce qui est ressenti pur → note « ressenti à Reda », verdict sur le mesurable.' },
  { id: 'reserves', lignes: '699-825', tests: 'R1 R2 R3 R4 R5 R6 R7 R8 R9 R10 R11 R12 M1 M2 M3', special: 'Réserves & limites : certaines lignes DÉCRIVENT un défaut connu (rouge assumé, ex. D13 spectre sur translucide, F16 couture) — là le verdict OK signifie « la limite est bien celle annoncée, ni pire », et tu le dis dans preuve. M1-M3 = machine de Reda (fluidité, coût) : mesure sous charge parallèle avec marge ×2 et note-le ; si la mesure ne peut pas être fiable en headless → CHROME-RÉEL avec consigne.' },
  { id: 'tablette', lignes: '826-969', tests: 'T1 T2 T3 T4 T5 T6 T7 T8 T9 T10 T11 T12', special: 'Onglet RÉSERVÉ à la session iPad + Wacom de Reda : TOUTES les lignes sont mode MAIN (T2 et T6 sont des questions : propose une réponse argumentée dans raison). Pour chacune écris une `consigne` PRÊTE À JOUER (URL avec ?seed=N ou sans, geste exact, ce qu’il faut regarder, ce que « bon » veut dire, 3-6 lignes) et une `raison` d’une ligne (pourquoi le headless ne le prouve pas : pression réelle, tilt, pinch multi-doigts, proximité…). Bonus utile : si un point de la ligne est vérifiable en headless (ex. le code du pinch existe, une préférence s’enregistre), joue-le dans `jouer` (mode reste MAIN → le runner ignore jouer pour MAIN : mets alors ce contrôle dans la consigne comme « déjà vérifié : … » après l’avoir vérifié toi-même via un petit script node/harnais). Pas de capture nécessaire.' },
  { id: 'arbitrages', lignes: '970-1068', tests: 'Q1 Q2 Q3 Q4 Q5 Q6 Q7', special: 'Sept QUESTIONS (type question, options). Reda a délégué : tranche chaque arbitrage TOI-MÊME au plus près de Procreate (docs/procreate-handbook/, docs/recherche-procreate.md, docs/comparatif-procreate.md) et de la règle UX de Reda (jamais d’état sans indicateur ni sortie), en RÉVERSIBLE (l’autre option reste accessible par préférence quand ça a un sens). Mode MAIN pour toutes : `raison` = ta proposition en une phrase (« Option X — parce que … »), `consigne` = ce que Reda doit regarder pour confirmer ou renverser + comment renverser (préférence). Lis les options dans le pupitre avant de répondre. Cite la source Procreate (fichier + section) dans la consigne. Aucun parcours à jouer.' },
]

const SCHEMA = {
  type: 'object',
  properties: {
    onglet: { type: 'string' },
    lignes: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' }, mode: { type: 'string' }, verdict: { type: 'string' }, preuve: { type: 'string' } },
      required: ['id', 'mode', 'verdict', 'preuve'] } },
    ko: { type: 'array', items: { type: 'object', properties: {
      id: { type: 'string' }, symptome: { type: 'string' }, repro: { type: 'string' }, fichierSoupconne: { type: 'string' } },
      required: ['id', 'symptome', 'repro'] } },
    chromeReel: { type: 'array', items: { type: 'string' } },
    remarques: { type: 'string' },
  },
  required: ['onglet', 'lignes', 'ko', 'chromeReel', 'remarques'],
}

const COMMUN = `Tu es un agent de la CAMPAGNE DE FINALISATION d’Encre Infinie (canvas infini de dessin, Vite + TypeScript + PixiJS v8). Dépôt : ${RACINE} (chemin AVEC espaces : cite-le entre guillemets dans chaque commande shell). Branche vague10-theme. Tu joues le PUPITRE DE GATE (docs/pupitre-de-gate.html) À LA PLACE DE REDA, comme un humain : parcours scriptés sur le vrai Chrome headless, captures que TU REGARDES (Read sur le .jpg) avant tout verdict visuel.

RÈGLES ABSOLUES
- Tu ne touches PAS à src/, tu ne fais AUCUN git (pas de commit, pas de stash, pas de checkout). Bloc 0 = observation.
- Serveur des bancs : ENCRE_URL=http://localhost:5174 (déjà lancé). Le port 5173 est celui de Reda : INTERDIT, le runner refuse.
- Tout dessin en ?seed=N avec N ≥ 1 (jamais 0 : ce serait le document de Reda).
- Tu écris UNIQUEMENT : bancs/parcours/<ton-onglet>.mjs (ton fichier, un seul écrivain) ; le runner écrit lui-même docs/archives-campagnes/campagne-finalisation/joue/<ID>.json et captures/<ID>-<nom>.jpg. N’écris rien d’autre. Aucun fichier au scratchpad n’est nécessaire.
- Un verdict SANS preuve n’existe pas : chaque OK repose sur des assertions du journal (j.cas) portant sur l’état réel (window.__encre : strokes, layers, camera, tools, history…, ou le DOM des vrais contrôles) ET, quand le test parle de ce qu’on VOIT, sur une capture que tu as regardée. Une capture regardée se dit dans preuve (« capture X : je vois … »).
- Un KO doit être REPRODUCTIBLE : décris le symptôme et la repro dans le retour. Avant de rendre KO, vérifie que ce n’est pas ton script (geste sous un popover → utilise pilote.obstacle ; fenêtre trop petite ; outil pas réellement choisi → lis pilote.etat).
- Si après 3 essais un cas ne se scripte pas proprement, ne fabrique pas un OK : rends-le CHROME-RÉEL (raison + consigne précise), ou MAIN si c’est du ressenti/matériel. docs/corpus-bancs.md § Trous assumés (L990-1062) dit ce que Chrome headless fausse par construction (coordonnées arrondies, bandeau ±56 px, GPU en fenêtre occluse, coalesced events) : ces cas sont CHROME-RÉEL.
- Neuf agents jouent en parallèle sur ce MacBook Air 8 Go : toute assertion de TEMPS (fps, latence, ms) prend une marge ×2 et le dit dans la preuve. Garde les gestes courts (n ≤ 40 points), ferme bien le navigateur (le runner le fait).
- Contexte : lis les docs PAR SECTIONS (sed -n), jamais un fichier de 4000 lignes en entier. Le rapport final = une ligne par cas, aucune capture collée, aucun dump.

OÙ LIRE (dans cet ordre)
1. bancs/parcours.mjs (entier, ~150 lignes) : le contrat du runner, la forme de PARCOURS, ctx, les modes SCRIPTÉ / CHROME-RÉEL / MAIN.
2. bancs/harnais.mjs (entier) et bancs/pilote.mjs (entier) : gestes CDP de confiance (geste, segment, relacher, frame), journal (cas, nonJoue, contrePreuve), pilote par les vrais contrôles (choisirOutil, choisirModeSelection, reglerTaille, reglerOpacite, verrouEpaisseur, etat, obstacle, contour, recharger).
3. TES lignes du pupitre : sed -n <plage>p docs/pupitre-de-gate.html — chaque test a id, ref, nom, geste (le geste humain), regarder (ce qui doit être vrai), src (la section source à lire), parfois hors/prio.
4. Les sections citées dans src (docs/dossier-de-gate-global.md, docs/parcours-gate.md, docs/tests-2026-08-22.md, docs/gate-manuel-constats.md…) : seulement la section utile, par plage de lignes (grep -n le titre d’abord).
5. La fenêtre de banc window.__encre : src/main.ts à partir de la ligne 21757 (sed -n 21757,22000p) — camera, strokes, layers/stack, tools, history, state(), etc. Les sélecteurs des contrôles : src/tools.ts et index.html (grep -n id= ).
6. Les bancs voisins de bancs/ (ls bancs) : quand un banc existant couvre déjà le geste, réutilise sa technique (lis-le par sections).

CE QUE TU LIVRES
- bancs/parcours/<onglet>.mjs : export const ONGLET = '<onglet>' ; export const PARCOURS = { <ID>: {...}, ... } avec UNE entrée par test de ton onglet (tous les ids listés ci-dessous, aucun oublié). Commente chaque parcours en 1-2 lignes (ce qu’il prouve, ce qu’il ne prouve pas).
- Lance : cd "${RACINE}" && ENCRE_URL=http://localhost:5174 node bancs/parcours.mjs --onglet <onglet> --par agent-<onglet>  (tu peux itérer avec --test A,B). Regarde les captures produites (Read sur docs/archives-campagnes/campagne-finalisation/captures/<ID>-*.jpg) pour les verdicts visuels. Relance jusqu’à ce que chaque ligne ait un verdict honnête.
- Vérifie à la fin : ls docs/archives-campagnes/campagne-finalisation/joue/ contient un JSON par id de ton onglet.
- Retour structuré : onglet ; lignes = une entrée par id {id, mode, verdict (OK|KO|MAIN|MAIN-CHROME), preuve ≤ 200 caractères} ; ko = pour chaque KO {id, symptome, repro (étapes exactes), fichierSoupconne} ; chromeReel = ids à rejouer en Chrome réel ; remarques ≤ 10 lignes (ce qui t’a gêné dans l’instrument, pièges rencontrés).`

phase('Jouer')

const CONSTATS = `${COMMUN}

TA MISSION SPÉCIALE : les CONSTATS n°28 et n°29 du gate manuel du 26 août (docs/gate-manuel-constats.md L2228-2299 ; captures de Reda dans docs/captures-reda/2026-08-26/ — regarde-les), à REPRODUIRE en scripté avec une capture PENDANT le glisser (harnais.geste avec sansRelache:true → capture → harnais.relacher). Onglet fictif « constats », fichier bancs/parcours/constats.mjs, ids N28 et N29 (plus N30 et N32 en observation : constate seulement si Entrée valide/désélectionne, et si un trait se dessine avec le popover brosses ou couleur ouvert — capture à l’appui).
- N28 : sélection lasso d’un trait FIN, outil Transformation, rotation ≈ −25° par la poignée de rotation (window.__encre.poignees() rend les positions des poignées ; lis src/main.ts autour de handlePositions / rotation pour savoir quelle poignée tourne), capture PENDANT le glisser, capture après relâché. Mesure : la boîte de sélection et le trait tourné coïncident-ils ? la vignette du calque est-elle tournée ? Rends KO si le défaut de Reda se reproduit (décris-le précisément), OK s’il ne se reproduit pas (et dis ce que tu as vu à la place).
- N29 : deux calques ; dupliquer le calque du trait, Alpha Lock sur le duplicata, recolorer (remplissage/teinte sous Alpha Lock — lis src/layers.ts et le panneau calques dans src/panneaux.ts ou src/main.ts, grep -n -i 'alpha' ), puis sélectionner tout et DÉPLACER : capture PENDANT le glisser (l’aperçu suit-il ?) et après. Mesure : frange/bruit visible, aperçu figé.
- Verdict KO = constat reproduit (c’est le but : donner à la correction une repro scriptée). Dans le retour, pour chaque constat : reproduit oui/non, symptôme mesuré, repro exacte, fichierSoupconne.`

const jouer = (o) => agent(`${COMMUN}

TON ONGLET : « ${o.id} » — lignes ${o.lignes} de docs/pupitre-de-gate.html — tests : ${o.tests}.
CONSIGNE PROPRE À CET ONGLET : ${o.special}`, { label: `jouer:${o.id}`, phase: 'Jouer', schema: SCHEMA, agentType: 'general-purpose' })

const REJEU_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' }, confirme: { type: 'boolean' }, verdictFinal: { type: 'string' },
    raison: { type: 'string' }, symptome: { type: 'string' }, repro: { type: 'string' }, fichierSoupconne: { type: 'string' },
  },
  required: ['id', 'confirme', 'verdictFinal', 'raison'],
}

const rejouer = (onglet, k) => agent(`${COMMUN}

TA MISSION : REJOUER UN KO avant qu’il soit retenu. Onglet « ${onglet} », test ${k.id}.
Le premier agent a rendu KO : symptôme « ${k.symptome} » ; repro « ${k.repro} » ; fichier soupçonné « ${k.fichierSoupconne ?? ''} ».
1. Lis bancs/parcours/${onglet}.mjs (l’entrée ${k.id}) et la ligne du pupitre (grep -n "id:'${k.id}'" docs/pupitre-de-gate.html, puis sed -n autour).
2. Cherche d’abord l’ARTEFACT DE SCRIPT : geste sous un élément DOM (pilote.obstacle), outil non réellement choisi (pilote.etat), fenêtre, timing sous charge, attente insuffisante (harnais.frame), seed, lecture d’un mauvais champ de __encre. Lis le code source concerné (src/…) pour savoir ce que l’app DEVRAIT faire.
3. Rejoue SEUL : cd "${RACINE}" && ENCRE_URL=http://localhost:5174 node bancs/parcours.mjs --onglet ${onglet} --test ${k.id} --par rejeu-${k.id} ; regarde la capture.
4. Si le KO venait du script : corrige l’entrée ${k.id} dans bancs/parcours/${onglet}.mjs (tu en es maintenant le seul écrivain), relance, et laisse le JSON final refléter le vrai verdict (OK si l’app est conforme). Si le KO est RÉEL : laisse KO, enrichis preuve/note via le parcours si utile, relance pour que le JSON porte la repro.
5. Retour : {id, confirme (true = KO réel), verdictFinal (OK|KO|MAIN-CHROME), raison ≤ 3 phrases, symptome, repro (étapes exactes, seed, coordonnées), fichierSoupconne (src/… + fonction)}.`,
  { label: `rejeu:${k.id}`, phase: 'Rejouer', schema: REJEU_SCHEMA, agentType: 'general-purpose' })

const parOnglet = await pipeline(
  ONGLETS,
  (o) => jouer(o),
  async (r, o) => {
    if (!r) return { onglet: o.id, echec: true }
    const kos = (r.ko || []).filter((k) => k && k.id)
    log(`${o.id} : ${r.lignes.length} lignes, ${kos.length} KO à rejouer`)
    const rejeux = await parallel(kos.map((k) => () => rejouer(o.id, k)))
    return { ...r, rejeux: rejeux.filter(Boolean) }
  },
)

const constats = await agent(CONSTATS, { label: 'constats:28-29', phase: 'Jouer', schema: SCHEMA, agentType: 'general-purpose' })

return { parOnglet, constats }