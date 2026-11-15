/** T1 : prose permanente, contrôles réels, contre-preuves et sûreté.
 * ENCRE_URL=http://127.0.0.1:4199 ENCRE_PROSE_ETAPE=a npm run banc:prose
 * ENCRE_PROSE_ETAPE=b1 : Partager, Information, Aide, Galerie.
 * ENCRE_PROSE_ETAPE=b : plan 16 complet, toutes les surfaces sont jugées.
 * Tous les ports sont acceptés sauf 5173, 4180 et 7331.
 * ENCRE_PROSE_CONTROLES=panneau + ONLY : surfaces nommées et CP, sans NR globale.
 * ONLY=actions-prefs,prefs-pression ; ENCRE_PROSE_SORTIE=/private/tmp/encre-prose
 * ENCRE_PROSE_CAPTURES=0 coupe seulement les captures, jamais les assertions.
 * Profil temporaire et headless obligatoires ; aucun import de /src.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ouvrir, jouer, frame, geste, segment, taperCarte } from './harnais.mjs'
import { choisirOption, interrupteurPreference, ouvrirPreferences, montrerPreference, reglerCurseurPreference, reglerMainPreference, PAGES_PREFS } from './prefs-pilote.mjs'
import { choisirOutil, detacherCouleurs, reglerTaille } from './pilote.mjs'
// TL2 : le bouton carré est la pipette — le Studio s'ouvre par sa porte (`ouvrirStudio`).
import { ANCRE_REPERES, appuyerTexte, gestionParMenu, ouvrirGuides, ouvrirPellicule, ouvrirReperes, ouvrirStudio, ouvrirTexte } from './barre-pilote.mjs'

const BASE = process.env.ENCRE_URL ?? 'http://127.0.0.1:4199'
if (['5173', '4180', '7331'].includes(new URL(BASE).port)) throw new Error('banc:prose : port protégé interdit')
if (process.env.ENCRE_HEADED === '1') throw new Error('banc:prose : Chrome headless obligatoire')
const ETAPE = process.env.ENCRE_PROSE_ETAPE ?? 'b'
// TP2 : la gestion des Repères est le menu d'une carte de la pellicule (⚙ et `#reperes` retirés) —
// les trois surfaces « reperes-* » y jugent la pellicule (vide, échelle) et le menu (40 dossiers).
const TP2 = await gestionParMenu(BASE)
if (!['a', 'b1', 'b'].includes(ETAPE)) throw new Error('ENCRE_PROSE_ETAPE attend a, b1 ou b')
const OUT = resolve(process.env.ENCRE_PROSE_SORTIE ?? '/private/tmp/encre-prose')
mkdirSync(OUT, { recursive: true })
const CAPTURES = process.env.ENCRE_PROSE_CAPTURES !== '0'
const tailles = [[1320, 840], [1470, 800]]
const records = []
const norm = (s) => s.replace(/\s+/gu, ' ').trim()

async function mesurerInfos(page) {
  return page.evaluate(() => {
    const visible = (e) => {
      for (let a = e; a; a = a.parentElement) {
        const s = getComputedStyle(a)
        if (a.hidden || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false
      }
      return e.getClientRects().length > 0
    }
    return [...document.querySelectorAll('.ui-info')].filter(visible).map(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e)
      return { id: e.id || e.getAttribute('aria-controls') || e.parentElement?.id || '', w: r.width, h: r.height, bg: s.backgroundColor, flex: s.flexGrow }
    })
  })
}

function infosConformes(infos) {
  if (!infos.length) return false
  const memeTaille = infos.every(i => Math.abs(i.w - infos[0].w) <= 0.5 && Math.abs(i.h - infos[0].h) <= 0.5)
  return memeTaille && infos.every(i => i.w > 0 && i.h > 0 && i.w <= 32 && i.h <= 32 && /,\s*0\)$/.test(i.bg) && Number(i.flex) < 1)
}

const simple=(name,root,button,headers='.pop-titre',anchor=button)=>({name,root,anchor,headers,setup:async p=>{await p.click(button);}});
const cases=[simple('brosses','#brosses','#btn-brosse','.famille-titre:first-of-type'),{...simple('gomme','#brosses','#btn-gomme','.pop-titre'),setup:async p=>{await p.click('#btn-gomme');await p.click('#btn-gomme')}},simple('calques','#calques','#btn-calques','.entete'),simple('ajust-menu','#ajust','#btn-ajust'),{...simple('reperes-vide',TP2?'#pellicule':'#reperes','#btn-reperes'),anchor:ANCRE_REPERES,setup:p=>TP2?ouvrirPellicule(p):ouvrirReperes(p)},{name:'texte',root:'#texte',anchor:'#btn-actions',headers:'.pop-titre,#tx-compte',setup:p=>ouvrirTexte(p)},{...simple('studio-HEAD-exception','#studio','#btn-modify','.studio-entete'),setup:p=>ouvrirStudio(p)},{name:'aide',root:'#aide',headers:'.aide-titre,#aide-fermer',setup:p=>p.keyboard.press('?')},{name:'galerie',root:'#galerie',headers:'.gal-barre,.gal-note',seed:false,setup:async p=>{await p.click('#btn-galerie');await p.waitForTimeout(500)}},simple('selection-barre','#selection-bar','#btn-selection','')];
for(const tab of ['partager','prefs','info','aide'])cases.push({name:'actions-'+tab,root:'#actions',anchor:'#btn-actions',headers:':scope > .hub-onglets',setup:async p=>{await p.click('#btn-actions');await p.click('#hub-tab-'+tab)}});
for(const tab of ['disc','classic','harmony','value','palettes'])for(const detached of [false,true])cases.push({name:'couleurs-'+tab+(detached?'-compagnon':''),root:detached?'#couleur-fenetre':'#palette',anchor:detached?null:'#btn-couleur',headers:'.cc-entete,.cc-onglets,.cf-barre',setup:async p=>{await p.click('#btn-couleur');if(await p.locator('#couleur-fenetre .cf-barre button').isVisible())await p.click('#couleur-fenetre .cf-barre button');const tabs=p.locator('#selecteur-couleur .cc-onglets button');let index={disc:0,classic:1,harmony:2,value:3,palettes:4}[tab];await tabs.nth(index).click();if(detached)await detacherCouleurs(p);const host=detached?'#couleur-fenetre':'#palette';if(await p.locator(host+' #selecteur-couleur').count()!==1)throw Error('Prémisse : sélecteur couleur absent du bon hôte')}});
// L'écran des guides (étude UI 4 § 4.1) : panneau fixe en bas, sans pointe ; « Points » = motif de « Grille 2D » (Options).
for(const mode of ['symetrie','grille','iso','points','perspective'])cases.push({name:'guides-'+mode,root:'#guides',anchor:null,headers:':scope > .gd-ligne:first-child',setup:async p=>{await ouvrirGuides(p);if(mode==='points'){await p.click('#gd-grille');await p.click('#gd-options-btn');await p.click('#gd-points')}else await p.click('#gd-'+mode)}});
cases.push({name:'reperes-40',root:TP2?'#pel-menu':'#reperes',anchor:ANCRE_REPERES,headers:'.pop-titre',asc:true,setup:async p=>{await p.evaluate((tp2)=>{for(let i=0;i<40;i++){const r=window.__encre.reperesOps.ajouter('Repère '+i);if(tp2&&r!==null)window.__encre.reperesOps.nouveauDossier(r.id)}},TP2);const n=await p.evaluate(()=>window.__encre.reperes().reperes.length);if(n!==40)throw new Error(`décor Repères : 40 attendus, ${n} mesurés`);await ouvrirReperes(p);if(TP2){await p.locator('#pel-menu button',{hasText:'Ranger dans'}).first().click();const d=await p.evaluate(()=>document.querySelectorAll('#pel-menu .pel-menu-corps button').length);if(d<42)throw new Error(`décor Repères : « Ranger dans… » à 40 dossiers attendu, ${d} rangées`)}}});
// T5 : un repère posé à ×3·10⁸ — la rangée doit écrire l'échelle courte, jamais « ×298896681 ».
cases.push({name:'reperes-echelle',root:TP2?'#pellicule':'#reperes',anchor:ANCRE_REPERES,headers:'.pop-titre',setup:async p=>{const z=await p.evaluate(()=>{const c=window.__encre.camera;c.zoomAtDirect(660,420,298896681/c.tzoom);window.__encre.reperesOps.ajouter('Repère profond');const r=window.__encre.reperes().reperes;return{n:r.length,zoom:r[r.length-1]?.zoom,nd:r[r.length-1]?.nd??0}});if(z.n!==1||!(z.zoom>1e8)||z.nd!==0)throw new Error(`décor Repères profond : 1 repère à ×3·10⁸ à la racine attendu, mesuré ${JSON.stringify(z)}`);await ouvrirReperes(p)}});
cases.push({name:'calques-30',root:'#calques',anchor:'#btn-calques',headers:'.entete,.fond',asc:true,setup:async p=>{await p.evaluate(()=>{for(let i=0;i<29;i++)window.__encre.layerHooks.onAdd()});const n=await p.evaluate(()=>window.__encre.stack.layers().length);if(n!==30)throw new Error(`décor Calques : 30 attendus, ${n} mesurés`);await p.click('#btn-calques')}});
for(const gauche of [false,true])cases.push({name:'fusion-'+(gauche?'gaucher':'droitier'),root:'#blend-pop',headers:'.libelle',setup:async p=>{if(gauche){await p.click('#btn-actions');await p.click('#hub-tab-prefs');await reglerMainPreference(p, 'gauche');await p.keyboard.press('Escape')}await p.click('#btn-calques');await p.locator('#calques .blend').first().click()}});
cases.push({name:'menu-calque',root:'#calque-menu',headers:'',setup:async p=>{await p.click('#btn-calques');await p.locator('#calques .rangée').first().click({button:'right'})}});
cases.push({name:'menu-groupe',root:'#groupe-menu',headers:'',setup:async p=>{await p.evaluate(()=>{window.__encre.layerHooks.onAdd();window.__encre.layerHooks.onGroupCreate(window.__encre.stack.layers().map(x=>x.id))});await p.click('#btn-calques');await p.locator('#calques .rangée.groupe').first().click({button:'right'})}});
for(const effect of ['hsb','curves','gradient','noise','bloom'])cases.push({name:'ajust-actif-'+effect,root:'#ajust-barre',headers:'#ajust-nom,#ajust-canaux,#ajust-onglets',setup:p=>p.evaluate(e=>window.__encre.ajustOuvrir(e),effect)});
async function selection(p){await p.click('#btn-selection');await p.keyboard.press('Meta+a');await p.waitForTimeout(100)}
cases.push({name:'selection-avec-trait',root:'#selection-bar',headers:'',setup:selection});
cases.push({name:'transformation',root:'#selection-bar',headers:'',setup:async p=>{await selection(p);await p.click('#btn-transform')}});
cases.push({name:'selection-reglages',root:'#sel-reglages',anchor:'#btn-sel-reglages',headers:'.pop-titre',above:true,setup:async p=>{await selection(p);await p.click('#btn-sel-reglages')}});
cases.push({name:'selection-plus',root:'#sel-plus',anchor:'#btn-sel-plus',headers:'',above:true,setup:async p=>{await selection(p);await p.click('#btn-sel-plus')}});
cases.push({name:'selection-simplifier',root:'#sel-simplify',anchor:'#btn-sel-simplifier',headers:'.pop-titre',above:true,setup:async p=>{await selection(p);await p.click('#btn-sel-plus');await p.click('#btn-sel-simplifier')}});
cases.push({name:'quickmenu',root:'#quickmenu',headers:'',zero:true,setup:async p=>{await p.keyboard.press('q');await p.waitForTimeout(100);}});
cases.push({name:'quickmenu-choix',root:'#qm-choix',headers:'',setup:async p=>{await p.keyboard.press('q');await p.waitForTimeout(100);const r=await p.locator('.qm-secteur').first().boundingBox();await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down();await p.waitForTimeout(650);await p.mouse.up()}});
cases.push({name:'region-export',root:'#region',headers:'#region-barre',full:true,setup:p=>p.evaluate(()=>window.__encre.regionOuvrir())});
cases.push({name:'reference-cadre',root:'#refajust',headers:'#refajust-barre',full:true,setup:async p=>{await p.evaluate(async()=>{let c=document.createElement('canvas');c.width=120;c.height=80;c.getContext('2d').fillRect(0,0,120,80);let blob=await new Promise(r=>c.toBlob(r));await window.__encre.referenceCharger(new File([blob],'fixture.png',{type:'image/png'}))});await p.click('#btn-actions');await p.click('#ref-ajuster')}});
for(const target of ['brosses','guides','couleurs'])cases.push({name:target+'-texte160',root:target==='couleurs'?'#palette':'#'+target,anchor:target==='couleurs'?'#btn-couleur':target==='brosses'?'#btn-brosse':null,headers:target==='guides'?':scope > .gd-ligne:first-child':'.pop-titre,.cc-entete,.cc-onglets',setup:async p=>{await p.click('#btn-actions');await p.click('#hub-tab-prefs');await reglerCurseurPreference(p, 'pref-echelle', 1.6);await p.keyboard.press('Escape');if(target==='guides')await ouvrirGuides(p);else await p.click(target==='couleurs'?'#btn-couleur':'#btn-brosse');if(target==='couleurs'&&await p.locator('#couleur-fenetre .cf-barre button').isVisible())await p.click('#couleur-fenetre .cf-barre button');if(target==='guides')await p.click('#gd-grille')}});
cases.push({name:'galerie-16',root:'#galerie',headers:'.gal-barre,.gal-note',seed:false,asc:true,setup:async p=>{const avant=await p.evaluate(()=>window.__encre.galerie().docs.length);await p.evaluate(async()=>{let id=window.__encre.galerie().docs[0].id;for(let i=0;i<16;i++)await window.__encre.galerieOps.dupliquer(id)});const n=await p.evaluate(()=>window.__encre.galerie().docs.length);if(n-avant!==16)throw new Error(`décor Galerie : 16 copies attendues, ${n-avant} mesurées`);await p.click('#btn-galerie');await p.waitForTimeout(200)}});
cases.push({name:'texte-composition',root:'#texte',headers:'.pop-titre,#tx-compte',anchor:'#btn-actions',setup:async p=>{await p.evaluate(()=>window.__encre.texteOps.pretes());await ouvrirTexte(p);await p.evaluate(()=>{window.__encre.texteOps.ouvrir(650,420);window.__encre.texteOps.taper('Exemple de texte')})}});
cases.push({name:'brosses-24-perso',root:'#brosses',anchor:'#btn-brosse',headers:'.famille-titre:first-of-type',asc:true,setup:async p=>{const avant=await p.locator('#brosses .grille button').count();let nuls=0;for(let i=0;i<24;i++){if(!await p.locator('#brosses').isVisible()){await p.click('#btn-brosse');await p.waitForTimeout(100)}await taperCarte(p,'Stylo (p)');await p.waitForTimeout(100);if(await p.locator('#brosses').isVisible())await p.click('#btn-brosse');if(await p.evaluate(()=>window.__encre.tools.dupliquerBrosse())==null)nuls++}await p.click('#btn-brosse');await p.waitForTimeout(150);const n=await p.locator('#brosses .grille button').count();if(nuls||n-avant!==24)throw new Error(`décor Brosses : ${n-avant}/24 tuiles, ${nuls} duplication(s) refusée(s)`);const nom=await p.evaluate(()=>(document.querySelector('.nom-outil')??document.querySelector('#brosses .grille button.actif .bib-nom'))?.textContent??'');/* TL2 : le pied parti, la carte active nomme la brosse */if(nom!=='Stylo 25')throw Error('Prémisse : 24 copies de la même source, nom final Stylo 25 attendu, reçu '+nom);}});

for(const label of ['Stabilisation','Effilage','Forme','Grain','Dynamique de couleur','Dynamique','Stylet','Propriétés'])cases.push({name:'studio-'+label,root:'#studio',setup:async p=>{await ouvrirStudio(p);await p.locator('#studio-sections button').filter({hasText:new RegExp('^'+label+'$')}).first().click()}});
cases.push({name:'studio-gomme',root:'#studio',setup:async p=>{await p.click('#btn-gomme');await ouvrirStudio(p)}});
cases.push({name:'studio-menu-bloc',root:'#studio',setup:async p=>{await ouvrirStudio(p);await p.click('#studio-pad-menu-btn')}});
cases.push({name:'partager-reference',root:'#actions',setup:async p=>{await p.evaluate(async()=>{let c=document.createElement('canvas');c.width=80;c.height=60;let blob=await new Promise(r=>c.toBlob(r));await window.__encre.referenceCharger(new File([blob],'fixture.png',{type:'image/png'}))});await p.click('#btn-actions');await p.locator('#ref-controles').scrollIntoViewIfNeeded()}});
cases.push({name:'prefs-variantes',root:'#actions',setup:async p=>{await p.click('#btn-actions');await p.click('#hub-tab-prefs');for(const [id,v]of [['pref-tap3','vider'],['pref-prediction','12'],['pref-qs-maintien','1500']]){await montrerPreference(p,id);await p.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v])}}});
cases.push({name:'studio-lissage-80',root:'#studio',setup:async p=>{await ouvrirStudio(p);await p.locator('#studio-sections button').filter({hasText:'Stabilisation'}).first().click();await p.evaluate(()=>{const r=[...document.querySelectorAll('#studio-reglages .reglage')];for(const a of r){if(['Filtre de mouvement','Stabilisation'].some(t=>a.querySelector('label')?.textContent===t)){let e=a.querySelector('input');if(e){e.value='0.8';e.dispatchEvent(new Event('input',{bubbles:true}))}}}})}});

for (const [nom, cible] of [['export', '#exp-go'], ['rejeu', '#rej-go'], ['document', '#exp-import']]) cases.push({name:'partager-'+nom,root:'#actions',setup:async p=>{await p.click('#btn-actions');await p.locator(cible).scrollIntoViewIfNeeded()}})
// T3a : la Qualité n'existe qu'en JPEG — sans ce décor, son curseur ne serait jamais jugé.
cases.push({name:'partager-jpeg',root:'#actions',setup:async p=>{await p.click('#btn-actions');await choisirOption(p,'exp-format','jpeg');await p.locator('#exp-qualite').scrollIntoViewIfNeeded();if(!await p.locator('#exp-qualite').isVisible())throw new Error('décor JPEG : curseur Qualité invisible')}})

for (const page of PAGES_PREFS) cases.push({ name: 'prefs-' + page, root: '#hub-vue-prefs', setup: (p) => ouvrirPreferences(p, page) })

/** Même oracle pour les phrases connues ET les DIV sans classe.
 * .lecture n'est jamais une exemption : huit mots et une ligne au maximum.
 * Les libellés de contrôles et les noms utilisateur sont hors de la prose.
 */
function snapshot(arg) {
  const root = document.querySelector(arg.root)
  if (!root) throw new Error('Racine absente : ' + arg.root)
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  if (!shown(root) && arg.root !== '#quickmenu') throw new Error('Surface non ouverte : ' + arg.root)
  const normal = (s) => s.replace(/\s+/gu, ' ').trim()
  const mots = (s) => (s.match(/[\p{L}\p{N}]+(?:[’'\-][\p{L}\p{N}]+)*/gu) ?? []).length
  const known = 'h1,h2,h3,h4,h5,h6,p,.sel-rgl-note,.sous-libelle,.lecture,.ui-lecture,[data-ui-lecture],[data-ui-lignes],.ui-lignes,.cc-aide,.cc-alerte,.aj-aide,#ajust-portee,#tx-compte,.gal-meta,.gal-alerte,.gal-secours-meta,.gal-secours-regle,#refajust-info,#ajust-lecture,#pref-gestes-conflit,#pref-courbe-globale .pref-courbe-pied>span,#region-info,#rejeu-texte,#sans-sauvegarde-texte,#filet-texte,#pilotage-texte'
  const skip = 'button,label,select,textarea,input,canvas,svg,[role="tooltip"],.ui-bulle,#rep-liste,#gal-liste,#palette-list,.calque-nom,.tx-nom,#info-doc.ui-document-nom'
  const out = []
  const add = (e, text, origine, forceReading = false) => {
    text = normal(text)
    if (!text) return
    const words = mots(text)
    const css = getComputedStyle(e)
    const lh = Number.parseFloat(css.lineHeight) || Number.parseFloat(css.fontSize) * 1.2
    const range = document.createRange()
    range.selectNodeContents(e)
    const rects = [...range.getClientRects()].filter((r) => r.width && r.height)
    const ys = []
    for (const r of rects) if (!ys.some((y) => Math.abs(y - r.top) < lh / 2)) ys.push(r.top)
    const reading = forceReading || e.matches('.lecture,.ui-lecture,[data-ui-lecture]')
    const reasons = []
    if (words > 8) reasons.push('phrase >8 mots')
    if (e.matches('.sous-libelle') && words > 6) reasons.push('sous-libellé >6 mots')
    if (reading && ys.length > 1) reasons.push('lecture sur plusieurs lignes')
    out.push({ id: e.id || e.className || e.tagName, tag: e.tagName, text, length: [...text].length, words, lines: ys.length, reading, origine, reasons, fail: reasons.length > 0 })
  }
  const knownEls = [...root.querySelectorAll(known)].filter(shown)
  const covered = new Set()
  for (const e of knownEls) {
    // Les noms utilisateur de la grille sont exclus, ses ALERTES et ses
    // données mesurées ne le sont jamais : sinon une carte abîmée deviendrait
    // verte uniquement parce que son avertissement est dans #gal-liste.
    const donneesCarte = e.matches('.gal-alerte,.gal-meta,.gal-secours-meta,.gal-secours-regle,.cc-alerte')
    if ((e.closest(skip) && !donneesCarte) || e.parentElement.closest(known)) continue
    // Un conteneur ne vaut une collection de lectures que s'il porte de
    // VRAIES lignes DIV/P, sans phrase directe ni enfant déguisé. La classe
    // data-ui-lignes seule ne donne jamais un passe-droit.
    const elements = [...e.children].filter(shown)
    const direct = normal([...e.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(' '))
    const lignes = !direct && elements.length > 0 && elements.every((l) => l.matches('div,p') && !l.querySelector('div,p,section,button,input,select,textarea'))
    if (lignes) for (const l of elements) add(l, l.innerText || l.textContent || '', 'ligne de données', true)
    else add(e, e.innerText || e.textContent || '', 'bloc')
    covered.add(e)
  }
  // Un DIV inconnu avec des mots répartis entre texte et <b>/<span> compte
  // aussi. On s'arrête aux descendants de type bloc pour ne pas agréger les
  // neuf rangées d'un panneau en un faux paragraphe.
  const inline = (n) => {
    if (n.nodeType === Node.TEXT_NODE) return n.textContent ?? ''
    if (!(n instanceof Element) || !shown(n) || n.matches(skip)) return ''
    if (n.matches('div,p,li,section,article,nav,header,footer,table,ul,ol') || n.matches(known)) return ''
    return [...n.childNodes].map(inline).join(' ')
  }
  for (const e of [root, ...root.querySelectorAll('div,p,li,section,article,span')]) {
    if (!shown(e) || e.closest(skip) || e.closest(known) || [...covered].some((c) => c.contains(e))) continue
    const text = normal([...e.childNodes].map(inline).join(' '))
    if (mots(text) > 8) add(e, text, 'texte non classé')
  }
  return { case: arg.name, root: arg.root, blocks: out, blockCount: out.length, chars: out.reduce((n, e) => n + e.length, 0), maxChars: Math.max(0, ...out.map((e) => e.length)), violations: out.filter((e) => e.fail).length }
}

/** T5 : une seule langue, le vocabulaire d'un artiste. Texte VISIBLE (nœuds
 * texte, options d'un menu visible, placeholder) ET texte accessible
 * (`title`, `aria-label`) des éléments visibles de la surface. Les marques que
 * Procreate garde en français sont retirées AVANT la recherche, jamais
 * ajoutées à la liste noire : « QuickShape » ne doit pas faire tomber « Shape ».
 * Les sources sont des chaînes pour traverser `page.evaluate`. */
const VOCAB_MARQUES = ['StreamLine', 'QuickShape', 'QuickMenu']
// Bornes de mot UNICODE : `\b` est ASCII, il voit un mot « bit » dans « débit ».
const mot = (alternatives) => String.raw`(?<![\p{L}\p{N}])(?:${alternatives})(?![\p{L}\p{N}])`
const VOCAB_NOIR = [
  // Le lexique de T5 (docs/ui-procreate/6-plan-t3-t5.md), plus l'anglais d'interface
  // qu'il a fait sortir. « canvas », « Glitch » et les noms d'effets du manuel
  // (Clouds, Artifact, Mystic…) attendent l'arbitrage de Reda : hors liste.
  ['anglais', mot('History|Polygonal|Automatic|Feather|Assisted|Distort|Overlay|Apple Pencil|Pencil|Alpha Lock|Clipping|Undo|Redo|Brush|Eraser|Layers?|Smudge|Gallery|Settings|Done|Cancel|Reset|handbook|on/off|Link Tip Sizes')],
  ['anglais entre parenthèses', String.raw`\((?:Screen|Overlay|Bloom|Halftone)\)`],
  ['jargon', mot('px monde|px MONDE|décades?|vectorielles|bit|LOD|Voie R|re-tessellise')],
  ['code de mode', String.raw`(?:^|\s)[A-ZÉ][a-zé]?[+\-−]? — [A-ZÉ]`],
  ['échelle brute', String.raw`×\s?\d{5,}|10\^`],
]
function vocabulaire(arg) {
  const root = document.querySelector(arg.root)
  if (!root) throw new Error('Racine absente : ' + arg.root)
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  const normal = (s) => s.replace(/\s+/gu, ' ').trim()
  // Noms posés par l'utilisateur ou le décor du banc : hors du vocabulaire.
  const nomUtilisateur = '.calque-nom,.tx-nom,#info-doc.ui-document-nom,textarea,[contenteditable="true"]'
  const textes = []
  const prendre = (e, texte, source) => { texte = normal(texte ?? ''); if (texte) textes.push({ id: e.id || (typeof e.className === 'string' ? e.className : '') || e.tagName, source, texte }) }
  const marcheur = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    const e = n.parentElement
    if (!e || e.closest('script,style,option') || e.closest(nomUtilisateur) || !shown(e)) continue
    prendre(e, n.textContent, 'texte')
  }
  for (const e of [root, ...root.querySelectorAll('*')]) {
    if (!shown(e) || e.closest(nomUtilisateur)) continue
    for (const a of ['title', 'aria-label', 'placeholder']) if (e.hasAttribute(a)) prendre(e, e.getAttribute(a), a)
    // Les options d'un menu déroulant visible se lisent à l'ouverture.
    if (e.tagName === 'SELECT') for (const o of e.options) prendre(e, o.textContent, 'option')
  }
  const fautes = []
  for (const t of textes) {
    let s = t.texte
    for (const m of arg.marques) s = s.split(m).join(' ')
    for (const [classe, motif] of arg.noir) {
      const m = s.match(new RegExp(motif, 'u'))
      if (m) fautes.push({ ...t, classe, mot: m[0].trim() })
    }
  }
  return { textes, fautes }
}
const lireVocabulaire = (page, root) => page.evaluate(vocabulaire, { root, marques: VOCAB_MARQUES, noir: VOCAB_NOIR })
const vocabulaires = []
/** Contre-preuve : « History » réinjecté dans le titre de l'historique des
 * couleurs DOIT faire tomber l'oracle ; témoin : une marque gardée n'ajoute
 * aucune faute. Le titre est d'abord prouvé visible (sinon la CP tomberait
 * pour une mauvaise raison : un titre caché n'est pas lu). */
async function contrePreuveVocabulaire(page, j, root, taille) {
  const titre = page.locator(root + ' .cc-history-titre > .cc-aide').first()
  const visible = await titre.count() === 1 && await titre.isVisible()
  j.cas(`${taille} · prémisse titre de l’historique des couleurs visible`, true, visible, visible)
  if (!visible) return
  const ancien = await titre.evaluate((e) => { const t = e.textContent; e.textContent = 'History'; return t })
  try {
    const faux = await lireVocabulaire(page, root)
    const cas = faux.fautes.filter((f) => f.mot === 'History')
    j.cas(`${taille} · CP « History » réinjecté`, 'History absent du vocabulaire lu', cas, cas.length === 0, { contrePreuve: true })
    await titre.evaluate((e) => { e.textContent = 'Réglages QuickShape, QuickMenu et StreamLine' })
    const marques = (await lireVocabulaire(page, root)).fautes.filter((f) => f.texte.includes('QuickShape'))
    j.cas(`${taille} · témoin marques gardées`, 'aucune faute sur le titre de marques', marques, marques.length === 0)
  } finally { await titre.evaluate((e, t) => { e.textContent = t }, ancien) }
}

async function vocabulaireSurface(page, j, nom, root, taille) {
  const v = await lireVocabulaire(page, root)
  vocabulaires.push({ surface: nom, root, taille, fautes: v.fautes, textes: v.textes })
  writeFileSync(join(OUT, 'vocabulaire.json'), JSON.stringify({ BASE, etape: ETAPE, noir: VOCAB_NOIR, marques: VOCAB_MARQUES, surfaces: vocabulaires }, null, 2))
  j.cas(`${taille} · vocabulaire · ${nom}`, 'aucun mot anglais, jargon, code de mode ni échelle brute', v.fautes.map((f) => `${f.classe} « ${f.mot} » (${f.source} ${f.id})`), v.fautes.length === 0)
}

/** T3a : interrupteurs et valeurs, mesurés au RENDU (leçon 210). Toute case
 * visible de la surface est un `.ui-interrupteur` de ≤ 40 px, à droite de son
 * libellé et sur sa ligne — sauf la liste blanche (la visibilité d'un calque
 * reste une case cochée, comme chez Procreate). Tout curseur visible a une
 * valeur visible (`.ui-valeur`, ou `.valeur` au Studio) sur la ligne de son
 * libellé, à sa droite. Les curseurs sont marqués pour être pilotés ensuite. */
const CONTROLES_BLANCHE = '#calques .rangée > input[type="checkbox"]'
function controles(arg) {
  const root = document.querySelector(arg.root)
  if (!root) throw new Error('Racine absente : ' + arg.root)
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  const boite = (e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, r: r.right, b: r.bottom } }
  const libelleDe = (ctl, rangee) => rangee.querySelector('.ui-libelle')
    ?? [...rangee.children].find((e) => e !== ctl && e.matches('label,span') && shown(e) && e.textContent.trim() !== '') ?? null
  // Sur la ligne du libellé : le centre vertical du contrôle dans la hauteur du libellé.
  const surLaLigne = (c, l) => { const m = (c.y + c.b) / 2; return m >= l.y - 2 && m <= l.b + 2 }
  const cases = []
  for (const c of root.querySelectorAll('input[type="checkbox"]')) {
    if (!shown(c) || c.matches(arg.blanche)) continue
    const rangee = c.closest('.ui-rangee, .reglage, .sel-rgl, label') ?? c.parentElement
    const lib = libelleDe(c, rangee)
    const r = boite(c), l = lib ? boite(lib) : null
    const fautes = []
    if (!c.classList.contains('ui-interrupteur')) fautes.push('case nue')
    if (r.w > 40) fautes.push(`largeur ${r.w} px > 40`)
    if (l === null) fautes.push('libellé absent')
    else {
      if (r.x < l.r - 0.5) fautes.push('pas à droite du libellé')
      if (!surLaLigne(r, l)) fautes.push('pas sur la ligne du libellé')
    }
    c.dataset.t3aCase = String(cases.length)
    cases.push({ k: cases.length, id: c.id || c.title || c.getAttribute('aria-label') || '?', libelle: lib?.textContent.trim() ?? '', boite: r, fautes })
  }
  const curseurs = []
  for (const i of root.querySelectorAll('input[type="range"]')) {
    if (!shown(i)) continue
    const rangee = i.closest('.ui-rangee, .reglage, .sel-rgl') ?? i.parentElement
    const lib = libelleDe(i, rangee)
    const v = [...rangee.querySelectorAll('.ui-valeur, .valeur')].find(shown) ?? null
    const k = curseurs.length
    i.dataset.t3aCurseur = String(k)
    if (v) v.dataset.t3aValeur = String(k)
    const fautes = []
    const texte = v ? v.textContent.replace(/\s+/gu, ' ').trim() : ''
    if (!v) fautes.push('valeur absente')
    else if (texte === '') fautes.push('valeur vide')
    else if (lib) {
      const rv = boite(v), rl = boite(lib)
      if (!surLaLigne(rv, rl)) fautes.push('valeur hors de la ligne du libellé')
      if (rv.x < rl.r - 0.5) fautes.push('valeur pas à droite du libellé')
    }
    if (!lib) fautes.push('libellé absent')
    curseurs.push({ k, id: i.id || i.getAttribute('aria-label') || i.title || '?', libelle: lib?.textContent.trim() ?? '', texte, inactif: i.disabled, fautes })
  }
  return { cases, curseurs }
}
const lireControles = (page, root) => page.evaluate(controles, { root, blanche: CONTROLES_BLANCHE })
const texteValeur = (page, k) => page.evaluate((k) => {
  const v = document.querySelector(`[data-t3a-valeur="${k}"]`)
  return v ? v.textContent.replace(/\s+/gu, ' ').trim() : null
}, k)

/** Le curseur BOUGE pour de vrai (une flèche au clavier, sur l'élément focalisé)
 * et sa valeur doit changer. Si la flèche n'a pas bougé le curseur (champ capté),
 * on retombe sur la valeur posée + `input`, et la méthode est dite. */
async function piloterCurseur(page, k) {
  const loc = page.locator(`[data-t3a-curseur="${k}"]`)
  const avant = await loc.evaluate((i) => ({ v: i.value, max: i.max === '' ? 100 : Number(i.max), min: i.min === '' ? 0 : Number(i.min), inactif: i.disabled }))
  if (avant.inactif || !(avant.max > avant.min)) return { inactif: true }
  const vers = Number(avant.v) >= avant.max ? 'ArrowLeft' : 'ArrowRight'
  const texteAvant = await texteValeur(page, k)
  await loc.press(vers)
  await frame(page, 2)
  let methode = 'clavier ' + vers
  if (await loc.evaluate((i) => i.value) === avant.v) {
    methode = 'valeur + input'
    await loc.evaluate((i, vers) => { if (vers === 'ArrowRight') i.stepUp(); else i.stepDown(); i.dispatchEvent(new Event('input', { bubbles: true })) }, vers)
    await frame(page, 2)
  }
  const texteApres = await texteValeur(page, k)
  // ALLER-RETOUR : le cran inverse rend la valeur d'avant — et l'état persisté
  // (préférences, réglages de brosse) que les surfaces suivantes relisent.
  const retour = vers === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight'
  if (methode.startsWith('clavier')) await loc.press(retour)
  else await loc.evaluate((i, retour) => { if (retour === 'ArrowRight') i.stepUp(); else i.stepDown(); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })) }, retour)
  await frame(page, 2)
  const texteRetour = await texteValeur(page, k)
  return { methode, texteAvant, texteApres, texteRetour, change: texteApres !== null && texteApres !== texteAvant }
}

async function controlesSurface(page, j, nom, root, taille, etat) {
  const lu = await lireControles(page, root)
  if (lu.cases.length) {
    const fautes = lu.cases.filter((c) => c.fautes.length)
    j.cas(`${taille} · interrupteurs · ${nom}`, 'toute case = .ui-interrupteur ≤ 40 px, à droite du libellé', fautes.length ? fautes : lu.cases.map((c) => `${c.id} ${c.boite.w}px`), fautes.length === 0)
  }
  if (!lu.curseurs.length) return
  const mesures = []
  for (const c of lu.curseurs) {
    // Un curseur déjà fautif n'est pas piloté : sa faute de structure suffit.
    const m = c.fautes.length || c.inactif ? { inactif: true } : await piloterCurseur(page, c.k)
    if (!m.inactif && !m.change) c.fautes.push(`valeur figée au glissé (${m.texteAvant} → ${m.texteApres}, ${m.methode})`)
    if (!m.inactif && m.change && m.texteRetour !== m.texteAvant) c.fautes.push(`pas de retour au cran inverse (${m.texteAvant} → ${m.texteApres} → ${m.texteRetour})`)
    mesures.push(`${c.libelle || c.id} : ${c.texte}${m.texteApres ? ' → ' + m.texteApres : ''}${c.inactif ? ' (inactif)' : ''}`)
  }
  const fautes = lu.curseurs.filter((c) => c.fautes.length).map((c) => `${c.libelle || c.id} : ${c.fautes.join(', ')}`)
  j.cas(`${taille} · valeurs des curseurs · ${nom}`, 'valeur visible sur la ligne du libellé, qui suit le curseur', fautes.length ? fautes : mesures, fautes.length === 0)
  if (!etat.contrePreuveFaite) await contrePreuvesControles(page, j, root, taille, etat)
}

/** Deux contre-preuves, une fois par taille, sur la première surface qui porte
 * À LA FOIS un curseur à valeur conforme et un interrupteur conforme : retirer
 * la `.ui-valeur` doit faire tomber le cas, rendre la case nue aussi. */
async function contrePreuvesControles(page, j, root, taille, etat) {
  const lu = await lireControles(page, root)
  const curseur = lu.curseurs.find((c) => !c.fautes.length)
  const inter = lu.cases.find((c) => !c.fautes.length)
  if (!curseur || !inter) return
  etat.contrePreuveFaite = true
  // La valeur est mise de côté puis reposée à sa place, même si la lecture lève.
  await page.evaluate((k) => {
    const v = document.querySelector(`[data-t3a-valeur="${k}"]`)
    window.__t3aRetire = { v, parent: v.parentNode, suivant: v.nextSibling }
    v.remove()
  }, curseur.k)
  try {
    const faux = (await lireControles(page, root)).curseurs.filter((c) => c.fautes.length)
    j.cas(`${taille} · CP valeur retirée (${curseur.libelle})`, 'le curseur sans valeur est vu', faux.map((c) => c.fautes), faux.length === 0, { contrePreuve: true })
  } finally {
    await page.evaluate(() => { const r = window.__t3aRetire; r.parent.insertBefore(r.v, r.suivant); delete window.__t3aRetire })
  }
  await page.evaluate((k) => document.querySelector(`[data-t3a-case="${k}"]`).classList.remove('ui-interrupteur'), inter.k)
  try {
    const faux = (await lireControles(page, root)).cases.filter((c) => c.fautes.length)
    j.cas(`${taille} · CP case nue (${inter.id})`, 'la case nue est vue', faux.map((c) => `${c.id} : ${c.fautes}`), faux.length === 0, { contrePreuve: true })
  } finally {
    await page.evaluate((k) => document.querySelector(`[data-t3a-case="${k}"]`).classList.add('ui-interrupteur'), inter.k)
  }
}

/** T3b : les menus à la place des `<select>`, mesurés au RENDU puis pilotés.
 * Aucun `<select>` visible ; chaque `<select>` d'une rangée visible a son menu
 * (bouton focusable, `aria-haspopup="listbox"`) dont la valeur est l'option en
 * vigueur, sur la ligne du libellé, à sa droite. Les menus sont marqués pour
 * être pilotés ensuite (`data-t3b-menu`, `data-t3b-declencheur`). */
function menus(arg) {
  const root = document.querySelector(arg.root)
  if (!root) throw new Error('Racine absente : ' + arg.root)
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  const boite = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, r: r.right, b: r.bottom } }
  const surLaLigne = (c, l) => { const m = (c.y + c.b) / 2; return m >= l.y - 2 && m <= l.b + 2 }
  const net = (t) => t.replace(/\s+/gu, ' ').trim()
  /**
   * LE MENU-SOUS-TITRE (bloc 7, Couleurs T8 — Procreate : « Complémentaire ⌄ »
   * sous « Couleurs ») est exempté du LIBELLÉ, et de lui seul, s'il remplit les
   * QUATRE conditions ; une seule ratée et il retombe sous la règle T3b :
   *  1. sa rangée porte la classe dédiée `ui-menu-soustitre` ;
   *  2. elle est l'enfant immédiat d'un EN-TÊTE (`.ui-entete` : juste après
   *     son titre ; `.ui-entete-onglet` : son premier enfant), et le titre de
   *     panneau le plus proche au-dessus finit à 32 px au plus ;
   *  3. sa valeur est visible, avec son chevron « ⌄ » ;
   *  4. elle est le SEUL menu de cet en-tête.
   * Rend la condition ratée, ou null.
   */
  const sousTitre = (rangee, b) => {
    if (!rangee.classList.contains('ui-menu-soustitre')) return 'classe ui-menu-soustitre absente'
    const hote = rangee.parentElement
    const enTete = hote !== null && ((hote.matches('.ui-entete') && rangee.previousElementSibling?.matches('.ui-titre, .pop-titre')) ||
      (hote.matches('.ui-entete-onglet') && hote.firstElementChild === rangee))
    if (!enTete) return 'pas l’enfant immédiat d’un en-tête, juste sous son titre'
    const haut = boite(rangee).y
    const titres = [...root.querySelectorAll('.ui-titre, .pop-titre')].filter(shown).map((t) => boite(t.closest('.ui-entete') ?? t)).filter((t) => t.b <= haut + 0.5)
    const plusProche = titres.length ? Math.min(...titres.map((t) => haut - t.b)) : Infinity
    if (!(plusProche <= 32)) return `titre trop loin (${Math.round(plusProche)} px)`
    const v = b?.querySelector('.ui-valeur')
    const ch = b?.querySelector('.ui-chevron')
    if (!v || !shown(v) || net(v.textContent) === '' || !ch || !shown(ch) || net(ch.textContent) !== '⌄') return 'valeur ou chevron invisible'
    if (hote.querySelectorAll('select').length !== 1 || hote.querySelectorAll('.ui-menu-soustitre').length !== 1) return 'pas le seul menu de son en-tête'
    return null
  }
  const out = []
  for (const s of root.querySelectorAll('select')) {
    const rangee = s.closest('.ui-rangee, .sel-rgl, label') ?? s.parentElement
    if (!shown(rangee)) continue
    const fautes = []
    if (shown(s)) fautes.push('<select> visible')
    const lib = rangee.querySelector('.ui-libelle') ?? [...rangee.children].find((e) => e.matches('span') && shown(e) && e.textContent.trim() !== '') ?? null
    const b = rangee.querySelector('[aria-haspopup="listbox"]')
    const v = b?.querySelector('.ui-valeur') ?? null
    const attendu = s.options[s.selectedIndex]?.label ?? ''
    const k = out.length
    s.dataset.t3bMenu = String(k)
    let texte = ''
    if (b === null || !shown(b)) fautes.push('menu absent')
    else {
      b.dataset.t3bDeclencheur = String(k)
      if (b.tagName !== 'BUTTON' || b.tabIndex < 0) fautes.push('rangée non focusable')
      if (b.getAttribute('aria-expanded') !== 'false') fautes.push('aria-expanded ≠ false au repos')
      if (v === null || !shown(v)) fautes.push('valeur absente')
      else {
        texte = net(v.textContent)
        if (texte !== attendu) fautes.push(`valeur « ${texte} » ≠ option « ${attendu} »`)
        if (lib !== null) {
          if (!surLaLigne(boite(v), boite(lib))) fautes.push('valeur hors de la ligne du libellé')
          if (boite(v).x < boite(lib).r - 0.5) fautes.push('valeur pas à droite du libellé')
        }
      }
    }
    const exempte = lib === null && rangee.classList.contains('ui-menu-soustitre') ? sousTitre(rangee, b) : 'non'
    if (lib === null && exempte !== null) fautes.push(exempte === 'non' ? 'libellé absent' : `libellé absent (menu-sous-titre refusé : ${exempte})`)
    out.push({ k, id: s.id, libelle: lib === null ? (exempte === null ? `sous-titre ${texte}` : '') : net(lib.textContent), valeur: s.value, texte, fautes, sousTitre: lib === null && exempte === null })
  }
  return out
}
const lireMenus = (page, root) => page.evaluate(menus, { root })

/** L'état d'un menu piloté : sa liste (dans l'écran ? une seule coche, devant
 * l'option en vigueur ?), la valeur du `<select>`, ce que la rangée affiche,
 * où est le focus et si la surface est toujours ouverte. */
const lireMenu = (page, k, root) => page.evaluate(([k, root]) => {
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  const s = document.querySelector(`[data-t3b-menu="${k}"]`)
  const b = document.querySelector(`[data-t3b-declencheur="${k}"]`)
  const idListe = b.getAttribute('aria-controls')
  const l = idListe === null ? null : document.getElementById(idListe)
  const etat = {
    valeur: s.value,
    texte: (b.querySelector('.ui-valeur')?.textContent ?? '').replace(/\s+/gu, ' ').trim(),
    expanded: b.getAttribute('aria-expanded'),
    focusRangee: document.activeElement === b,
    surface: shown(document.querySelector(root)),
    ouverte: l !== null && shown(l),
  }
  if (!etat.ouverte) return etat
  const r = l.getBoundingClientRect()
  const options = [...l.querySelectorAll('[role="option"]')].map((o) => {
    const c = o.querySelector('.ui-menu-coche')
    return { v: o.dataset.valeur, libelle: o.textContent.replace('✓', '').trim(), choisie: o.getAttribute('aria-selected') === 'true', coche: c !== null && shown(c) && c.textContent.trim() === '✓', inactive: o.getAttribute('aria-disabled') === 'true' }
  })
  const coches = options.filter((o) => o.coche)
  return {
    ...etat,
    role: l.getAttribute('role'),
    boite: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
    dansEcran: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    focusListe: l.contains(document.activeElement),
    options,
    cocheJuste: coches.length === 1 && coches[0].v === s.value && options.find((o) => o.choisie)?.v === s.value,
  }
}, [k, root])

/** Un menu piloté comme la main : tap → liste ; une ligne plus loin au CLAVIER
 * (↓ ou ↑) + Entrée → le `<select>` et la rangée changent ; rouvert, ↓ puis
 * Échap → rien ne change, seul le menu se ferme ; puis RETOUR à l'option
 * initiale (aller-retour : rien ne fuit vers les surfaces suivantes). */
async function piloterMenu(page, k, root) {
  const fautes = []
  const rangee = page.locator(`[data-t3b-declencheur="${k}"]`)
  const avant = await lireMenu(page, k, root)
  await rangee.click(); await frame(page, 2)
  const ouvert = await lireMenu(page, k, root)
  if (!ouvert.ouverte) return { fautes: ['la liste ne s’ouvre pas'], ouvert }
  if (ouvert.role !== 'listbox') fautes.push(`role ${ouvert.role}`)
  if (ouvert.expanded !== 'true') fautes.push('aria-expanded ≠ true ouvert')
  if (!ouvert.dansEcran) fautes.push(`liste hors de l’écran ${ouvert.boite}`)
  if (!ouvert.cocheJuste) fautes.push('coche absente ou fausse')
  if (!ouvert.focusListe) fautes.push('focus hors de la liste')
  const choisissables = ouvert.options.filter((o) => !o.inactive)
  const i = choisissables.findIndex((o) => o.v === avant.valeur)
  const aller = i === choisissables.length - 1 ? 'ArrowUp' : 'ArrowDown'
  const retour = aller === 'ArrowDown' ? 'ArrowUp' : 'ArrowDown'
  const cible = choisissables[i + (aller === 'ArrowDown' ? 1 : -1)]
  await page.keyboard.press(aller); await page.keyboard.press('Enter'); await frame(page, 2)
  const choisi = await lireMenu(page, k, root)
  if (cible === undefined || choisi.valeur !== cible.v) fautes.push(`clavier : « ${cible?.v} » attendu, « ${choisi.valeur} » lu`)
  if (cible !== undefined && choisi.texte !== cible.libelle) fautes.push(`rangée « ${choisi.texte} » ≠ « ${cible.libelle} »`)
  if (choisi.ouverte || !choisi.focusRangee) fautes.push('Entrée : liste restée ouverte ou focus non rendu')
  await rangee.click(); await frame(page, 2)
  await page.keyboard.press(retour); await page.keyboard.press('Escape'); await frame(page, 2)
  const echap = await lireMenu(page, k, root)
  if (echap.ouverte || echap.expanded !== 'false') fautes.push('Échap : menu resté ouvert')
  if (echap.valeur !== choisi.valeur) fautes.push(`Échap a changé la valeur (${choisi.valeur} → ${echap.valeur})`)
  if (!echap.surface) fautes.push('Échap a fermé la surface')
  if (!echap.focusRangee) fautes.push('Échap : focus non rendu à la rangée')
  await rangee.click(); await frame(page, 2)
  await page.keyboard.press(retour); await page.keyboard.press('Enter'); await frame(page, 2)
  const rendu = await lireMenu(page, k, root)
  if (rendu.valeur !== avant.valeur || rendu.texte !== avant.texte) fautes.push(`retour : « ${avant.valeur} / ${avant.texte} » attendu, « ${rendu.valeur} / ${rendu.texte} » lu`)
  return { fautes, mesure: `${avant.texte} → ${choisi.texte} → ${rendu.texte} · liste ${ouvert.boite}` }
}

async function menusSurface(page, j, nom, root, taille, etat) {
  const lu = await lireMenus(page, root)
  if (!lu.length) return
  etat.vus = true
  const mesures = []
  for (const m of lu) {
    // Un menu déjà fautif n'est pas piloté : sa faute de structure suffit.
    if (m.fautes.length) continue
    const p = await piloterMenu(page, m.k, root)
    m.fautes.push(...p.fautes)
    mesures.push(`${m.libelle} : ${p.mesure}`)
  }
  const fautes = lu.filter((m) => m.fautes.length).map((m) => `${m.libelle || m.id} : ${m.fautes.join(', ')}`)
  j.cas(`${taille} · menus · ${nom}`, 'aucun <select> visible ; valeur à droite du libellé ; liste cochée dans l’écran ; clavier, Échap, aller-retour', fautes.length ? fautes : mesures, fautes.length === 0)
  if (!etat.contrePreuveFaite) await contrePreuvesMenus(page, j, root, taille, etat)
  const st = lu.find((m) => m.sousTitre)
  if (st && !(etat.cpSousTitre ?? new Set()).has(taille)) {
    etat.cpSousTitre = (etat.cpSousTitre ?? new Set()).add(taille)
    await contrePreuvesSousTitre(page, j, root, taille, st)
  }
}

/** Deux contre-preuves du menu-sous-titre, une fois par taille : un menu de
 * RÉGLAGE ordinaire (sans libellé, au milieu de la surface) qui porterait la
 * classe, puis un SECOND sous-titre dans le même en-tête — chacun doit être vu
 * fautif. Le faux menu est la structure de `menu-ui.ts` (rangée, bouton, valeur,
 * chevron, `<select>` caché), retirée après lecture. */
async function contrePreuvesSousTitre(page, j, root, taille, st) {
  // Le vrai sous-titre se retrouve par sa CLASSE, pas par `data-t3b-menu` :
  // chaque lecture renumérote les menus, et le faux de la CP précédente a pu
  // prendre son numéro.
  const poser = (ou) => page.evaluate(([ou, rootSel]) => {
    const vrai = document.querySelector(rootSel).querySelector('.ui-menu-soustitre:not([data-cp-sous-titre])')
    const l = document.createElement('label')
    l.className = 'ui-menu-soustitre'
    l.dataset.cpSousTitre = '1'
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'ui-menu'
    b.setAttribute('aria-haspopup', 'listbox')
    b.setAttribute('aria-expanded', 'false')
    const v = document.createElement('span')
    v.className = 'ui-valeur'
    v.textContent = ou === 'vide' ? '' : 'Faux'
    const c = document.createElement('span')
    c.className = 'ui-chevron'
    c.textContent = '⌄'
    b.append(v, c)
    const s = document.createElement('select')
    s.id = 'cp-sous-titre'
    s.hidden = true
    const o = document.createElement('option')
    o.value = 'faux'
    // Valeur vide : l'option aussi, pour que seule la condition 3 soit ratée.
    o.label = ou === 'vide' ? '' : 'Faux'
    o.textContent = o.label
    s.append(o)
    l.append(b, s)
    // Chaque faux ne rate qu'UNE condition :
    //  · reglage : au milieu de la surface, après l'en-tête du vrai (la 2) ;
    //  · second  : dans l'en-tête du vrai, en premier (la 4) ;
    //  · vide    : dans SON en-tête d'onglet, juste sous le titre, valeur vide (la 3) ;
    //  · loin    : dans SON en-tête d'onglet, au bas de la vue, à plus de 32 px du titre (la distance).
    if (ou === 'reglage') vrai.parentElement.after(l)
    else if (ou === 'second') vrai.before(l)
    else {
      const e = document.createElement('div')
      e.className = 'ui-entete-onglet'
      e.dataset.cpSousTitre = '1'
      e.append(l)
      if (ou === 'vide') vrai.parentElement.before(e)
      else vrai.parentElement.parentElement.append(e)
    }
  }, [ou, root])
  for (const [ou, dit, motif] of [
    ['reglage', 'un menu de réglage ordinaire portant la classe', 'pas l’enfant immédiat'],
    ['second', 'un second sous-titre dans le même en-tête', 'pas le seul menu'],
    ['vide', 'un faux sous-titre à valeur vide', 'valeur ou chevron invisible'],
    ['loin', 'un sous-titre à plus de 32 px sous le titre', 'titre trop loin'],
  ]) {
    await poser(ou)
    try {
      const faux = (await lireMenus(page, root)).find((m) => m.id === 'cp-sous-titre')
      // Il doit tomber POUR SA condition : le refus nomme celle qu'il rate.
      const refus = (faux?.fautes ?? []).find((f) => f.includes('menu-sous-titre refusé'))
      j.cas(`${taille} · CP ${dit}`, `refusé : ${motif}`, faux?.fautes ?? 'non lu', !(refus !== undefined && refus.includes(motif)), { contrePreuve: true })
    } finally {
      await page.evaluate(() => { for (const e of document.querySelectorAll('[data-cp-sous-titre]')) e.remove() })
    }
  }
}

/** Deux contre-preuves, une fois par taille, sur le premier menu conforme :
 * un `<select>` nu réaffiché doit faire tomber le cas, une coche cassée aussi. */
async function contrePreuvesMenus(page, j, root, taille, etat) {
  const m = (await lireMenus(page, root)).find((x) => !x.fautes.length)
  if (!m) return
  etat.contrePreuveFaite = true
  await page.evaluate((k) => { document.querySelector(`[data-t3b-menu="${k}"]`).hidden = false }, m.k)
  try {
    const faux = (await lireMenus(page, root)).filter((x) => x.fautes.length)
    j.cas(`${taille} · CP <select> nu réaffiché (${m.libelle})`, 'le <select> visible est vu', faux.map((x) => `${x.libelle} : ${x.fautes}`), faux.length === 0, { contrePreuve: true })
  } finally {
    await page.evaluate((k) => { document.querySelector(`[data-t3b-menu="${k}"]`).hidden = true }, m.k)
  }
  await page.locator(`[data-t3b-declencheur="${m.k}"]`).click(); await frame(page, 2)
  try {
    await page.evaluate(() => { for (const c of document.querySelectorAll('[role="listbox"] [aria-selected="true"] .ui-menu-coche')) c.style.visibility = 'hidden' })
    const casse = await lireMenu(page, m.k, root)
    j.cas(`${taille} · CP coche cassée (${m.libelle})`, 'la coche absente est vue', { ouverte: casse.ouverte, options: casse.options }, casse.ouverte !== true || casse.cocheJuste !== false, { contrePreuve: true })
  } finally {
    await page.evaluate(() => { for (const c of document.querySelectorAll('[role="listbox"] .ui-menu-coche')) c.style.removeProperty('visibility') })
    await page.keyboard.press('Escape'); await frame(page, 2)
  }
}

/** T3c : l'échelle typographique 15/13/11, mesurée au RENDU (taille calculée,
 * pas la feuille). L'échelle vient de la taille de la RACINE (préférence
 * « Taille du texte ») : tout se compare à N px × échelle, donc la surface
 * `*-texte160` reste juste. Trois rôles :
 *  - libellé de rangée : le libellé d'une `.ui-rangee`, `.sel-rgl` ou
 *    `.reglage` (`.ui-libelle`, sinon son premier `label`/`span` à texte) → 15 ;
 *  - valeur : `.ui-valeur`, `.valeur` du Studio, `<b>` d'une rangée compacte,
 *    option d'une liste de menu, ligne de `.ui-lecture`, champ numérique ou
 *    texte posé dans une rangée → 13 ;
 *  - tout autre texte visible de la surface → jamais sous 11.
 * Liste blanche (TYPO_HORS) : le seul glyphe-icône du Studio (« i » dans sa
 * pastille de 12 px), qui est un dessin et non du texte. */
const TYPO_HORS = '#studio .studio-reglages h3 .aide'
function typographie(arg) {
  const root = document.querySelector(arg.root)
  if (!root) throw new Error('Racine absente : ' + arg.root)
  const shown = (e) => {
    for (let a = e; a; a = a.parentElement) {
      const s = getComputedStyle(a)
      if (s.display === 'none' || s.visibility === 'hidden' || s.visibility === 'collapse' || s.opacity === '0' || a.hidden) return false
    }
    return e.getClientRects().length > 0
  }
  const echelle = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16
  const net = (t) => t.replace(/\s+/gu, ' ').trim()
  const libelles = new Set()
  for (const r of root.querySelectorAll('.ui-rangee, .sel-rgl, .reglage')) {
    if (!shown(r)) continue
    // `.ui-libelle`, sinon le `label` direct, sinon (rangée commune ou
    // compacte seulement) le `span` direct : au Studio, un `span.etat` sans
    // libellé est une lecture, pas un libellé.
    const direct = (sel) => [...r.children].find((e) => e.matches(sel) && shown(e) && net(e.textContent) !== '' && !e.querySelector('input,select,button')) ?? null
    const lib = r.querySelector('.ui-libelle') ?? direct('label') ?? (r.matches('.ui-rangee, .sel-rgl') ? direct('span') : null)
    if (lib) libelles.add(lib)
  }
  // Un `.ui-libelle` hors rangée (Fusion : « Opacité ····· 65 % ») est un libellé aussi.
  for (const l of root.querySelectorAll('.ui-libelle')) if (shown(l)) libelles.add(l)
  const VALEUR = '.ui-valeur, .valeur, .sel-rgl > b, .ui-menu-liste [role="option"], .ui-lecture, #brosses .reglage button'
  const nom = (e) => (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/u).join('.') : '') || e.tagName.toLowerCase()
  const chemin = (e) => { const p = e.parentElement; return (p && p !== root ? nom(p) + ' > ' : '') + nom(e) }
  const out = []
  const juger = (e, texte, champ) => {
    if (e.closest(arg.hors)) return
    const px = Number.parseFloat(getComputedStyle(e).fontSize)
    const lib = [...libelles].some((l) => l.contains(e))
    // Une alerte (`.ui-alerte`, `.cc-alerte`) est une note, pas une valeur.
    const role = lib ? 'libellé' : ((e.closest(VALEUR) && !e.closest('.ui-alerte, .cc-alerte')) || champ) ? 'valeur' : 'autre'
    const fautes = []
    const attendu = role === 'libellé' ? 15 : role === 'valeur' ? 13 : null
    if (attendu !== null && Math.abs(px - attendu * echelle) > 0.25) fautes.push(`${role} ${px} px ≠ ${attendu} × ${echelle}`)
    if (px < 11 * echelle - 0.25) fautes.push(`${px} px < 11 × ${echelle}`)
    out.push({ el: chemin(e), texte: texte.slice(0, 40), px, role, fautes })
  }
  const marcheur = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
    const e = n.parentElement
    const t = net(n.textContent ?? '')
    if (!e || t === '' || e.closest('script,style,svg,option,select') || !shown(e)) continue
    juger(e, t, false)
  }
  // Les champs portent leur texte dans `value`, que le marcheur ne voit pas.
  for (const i of root.querySelectorAll('input[type="number"], input[type="text"], input:not([type])')) {
    if (!shown(i)) continue
    juger(i, i.value || i.placeholder || '(vide)', i.closest('.ui-rangee, .sel-rgl') !== null)
  }
  return { echelle, textes: out, fautes: out.filter((t) => t.fautes.length) }
}
const lireTypographie = (page, root) => page.evaluate(typographie, { root, hors: TYPO_HORS })
const typographies = []
async function typographieSurface(page, j, nom, root, taille, etat) {
  const lu = await lireTypographie(page, root)
  typographies.push({ surface: nom, root, taille, echelle: lu.echelle, textes: lu.textes })
  writeFileSync(join(OUT, 'typographie.json'), JSON.stringify({ BASE, etape: ETAPE, surfaces: typographies }, null, 2))
  const parRole = (r) => [...new Set(lu.textes.filter((t) => t.role === r).map((t) => t.px))].sort((a, b) => a - b).join('/') || '—'
  j.cas(`${taille} · typographie · ${nom}`, 'libellés 15, valeurs 13, rien sous 11 (× échelle)',
    lu.fautes.length ? lu.fautes.map((f) => `${f.el} « ${f.texte} » : ${f.fautes.join(', ')}`) : `×${lu.echelle} · libellés ${parRole('libellé')} · valeurs ${parRole('valeur')} · autres ${parRole('autre')}`,
    lu.fautes.length === 0 && lu.textes.length > 0) // zéro texte lu n'est pas un vert
  if (!etat.contrePreuveFaite) await contrePreuvesTypographie(page, j, root, taille, etat)
}

/** Trois contre-preuves, une fois par taille, sur la première surface conforme
 * qui porte un libellé de rangée et une valeur : un texte réinjecté à 10 px doit
 * tomber, un libellé ramené à 13 px aussi, une valeur ramenée à 12 px aussi. Le style d'origine est rendu même si la
 * lecture lève. */
async function contrePreuvesTypographie(page, j, root, taille, etat) {
  const lu = await lireTypographie(page, root)
  if (lu.fautes.length || !lu.textes.some((t) => t.role === 'libellé') || !lu.textes.some((t) => t.role === 'valeur') || !lu.textes.some((t) => t.role === 'autre' || t.role === 'valeur')) return
  etat.contrePreuveFaite = true
  for (const [nom, role, taillePx] of [['texte à 10 px', 'autre', '10px'], ['libellé à 13 px', 'libellé', '13px'], ['valeur à 12 px', 'valeur', '12px']]) {
    const pose = await page.evaluate(([root, role, taillePx, hors]) => {
      const r = document.querySelector(root)
      const cible = role === 'libellé'
        ? [...r.querySelectorAll('.ui-libelle, .sel-rgl > span, .reglage > label')].find((e) => e.getClientRects().length && !e.closest(hors))
        : role === 'valeur'
          // LE MÊME sélecteur que le juge (`typographie`, `VALEUR`) : la prémisse
          // dit « une valeur vue », la cible doit être cherchée parmi CES
          // valeurs-là. L'ancienne liste plus étroite (sans `.valeur` ni les
          // options de menu) ne trouvait rien sur des surfaces que le juge
          // classait pourtant « valeur » — prémisse rouge à 1320 et 1470.
          ? [...r.querySelectorAll('.ui-valeur, .valeur, .sel-rgl > b, .ui-menu-liste [role="option"], .ui-lecture, #brosses .reglage button')].find((e) => e.getClientRects().length && !e.closest(hors) && !e.closest('.ui-alerte, .cc-alerte') && e.textContent.trim() !== '')
          : [...r.querySelectorAll('*')].find((e) => e.getClientRects().length && !e.closest(hors) && [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim() !== '') && !e.closest('.ui-libelle, .sel-rgl > span, .reglage > label'))
      if (!cible) return null
      window.__t3cCible = { e: cible, style: cible.getAttribute('style') }
      cible.style.setProperty('font-size', taillePx, 'important')
      return cible.textContent.trim().slice(0, 30)
    }, [root, role, taillePx, TYPO_HORS])
    if (pose === null) { j.cas(`${taille} · prémisse CP typographie ${nom}`, 'une cible visible', 'aucune', false); continue }
    try {
      const faux = await lireTypographie(page, root)
      j.cas(`${taille} · CP typographie ${nom} (« ${pose} »)`, 'la taille fautive est vue', faux.fautes.map((f) => `${f.el} : ${f.fautes}`), faux.fautes.length === 0, { contrePreuve: true })
    } finally {
      await page.evaluate(() => { const c = window.__t3cCible; if (c.style === null) c.e.removeAttribute('style'); else c.e.setAttribute('style', c.style); delete window.__t3cCible })
    }
  }
}

const stock = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('encre-prefs-v1') ?? '{}'))
const ouvert = (page, sel) => page.locator(sel).isVisible()
const attendre = (page) => frame(page, 8)

async function capture(page, name, width, height) {
  if (CAPTURES) await page.screenshot({ path: join(OUT, `${width}x${height}-${name}.png`) })
}

async function contrePreuves(page, j, width) {
  await page.keyboard.press('Escape') // ferme le compagnon avant de viser la barre
  await ouvrirPreferences(page)
  const clean = await page.evaluate(snapshot, { root: '#hub-vue-prefs', name: 'neutre' })
  for (const [name, tag, classe] of [['phrase', 'p', ''], ['titre-long', 'h3', ''], ['div-sans-classe', 'div', ''], ['faux-etat', 'div', 'lecture ui-lecture'], ['faux-conteneur', 'div', 'ui-lignes']]) {
    await page.evaluate(([t, c, nom]) => {
      const e = document.createElement(t)
      e.id = 't1-injection'; e.className = c
      if (nom === 'faux-conteneur') e.setAttribute('data-ui-lignes', '')
      e.textContent = 'Cette phrase permanente possède beaucoup trop de mots pour passer le contrôle de prose.'
      const host = document.querySelector('#hub-vue-prefs [data-pref-page="accueil"]') ?? document.getElementById('hub-vue-prefs')
      host.appendChild(e)
    }, [tag, classe, name])
    const poison = await page.evaluate(snapshot, { root: '#hub-vue-prefs', name })
    const cas = poison.blocks.find((b) => b.id === 't1-injection')
    // L'assertion de propreté DOIT tomber ; le témoin propre ne sert pas à
    // faire passer une surface déjà rouge sur la base.
    j.cas(`${width} · CP ${name}`, 'phrase injectée refusée', cas ?? poison, !cas?.fail, { contrePreuve: true })
    await page.evaluate(() => document.getElementById('t1-injection').remove())
  }
  await page.evaluate(() => {
    const e = document.createElement('p'); e.id = 't1-injection'; e.className = 'lecture'; e.textContent = 'Retard : 3 px'
    ;(document.querySelector('#hub-vue-prefs [data-pref-page="accueil"]') ?? document.getElementById('hub-vue-prefs')).appendChild(e)
  })
  const court = await page.evaluate(snapshot, { root: '#hub-vue-prefs', name: 'lecture-courte' })
  j.cas(`${width} · témoin lecture courte`, 'aucun refus ajouté', court.violations - clean.violations, court.violations === clean.violations)
  await page.evaluate(() => document.getElementById('t1-injection').remove())
}

async function prefsStructure(page, j, width, height) {
  await ouvrirPreferences(page)
  const structure = await page.evaluate(() => {
    const h = document.getElementById('hub-vue-prefs')
    return {
      rows: [...h.querySelectorAll('[data-pref-page="accueil"] > [data-pref-rangee]')].map((e) => e.dataset.prefRangee),
      pages: [...h.querySelectorAll('[data-pref-page]')].map((e) => e.dataset.prefPage),
      paragraphs: [...h.querySelectorAll('p')].filter((e) => e.getClientRects().length && !e.closest('.ui-bulle')).length,
      switches: [...h.querySelectorAll('input[role="switch"]')].map((e) => ({ id: e.id, aria: e.getAttribute('aria-label') || e.labels?.[0]?.textContent.trim() || '' })),
    }
  })
  const expected = ['apparence', 'main', 'pression', 'gestes', 'rafale', 'barre', 'accessibilite', 'experimental', 'usine']
  j.cas(`${width} · Préférences 9 rangées ordonnées`, expected, structure.rows, JSON.stringify(structure.rows) === JSON.stringify(expected))
  j.cas(`${width} · Préférences 4 sous-pages permanentes`, ['accueil', ...PAGES_PREFS], structure.pages, structure.pages.length === 5 && PAGES_PREFS.every((p) => structure.pages.includes(p)))
  j.cas(`${width} · Préférences sans paragraphe`, 0, structure.paragraphs, structure.paragraphs === 0)
  if (structure.pages.length !== 5) return // La prémisse est déjà un KO, jamais un vert/non-joué.
  for (const section of PAGES_PREFS) {
    await ouvrirPreferences(page, section)
    const focus = await page.evaluate(() => ({ id: document.activeElement?.id, page: document.activeElement?.closest('[data-pref-page]')?.dataset.prefPage }))
    j.cas(`${width} · ${section} focus`, 'focus dans la sous-page', focus, focus.page === section)
    await capture(page, `prefs-${section}`, width, height)
    await page.keyboard.press('Escape')
    const retour = await page.evaluate((s) => ({ ouvert: document.getElementById('actions').classList.contains('ouvert'), accueil: !document.querySelector('[data-pref-page="accueil"]').hidden, cible: document.activeElement?.getAttribute('data-pref-ouvrir') }), section)
    j.cas(`${width} · ${section} Échap`, 'accueil ouvert + focus sur le lien', retour, retour.ouvert && retour.accueil && retour.cible === section)
    // Éprouve aussi le bouton de retour, distinct de la touche Échap.
    await ouvrirPreferences(page, section)
    await page.locator('#hub-vue-prefs [data-pref-retour]:visible').click()
    j.cas(`${width} · ${section} retour ‹`, 'accueil visible', await ouvert(page, '[data-pref-page="accueil"]'), await ouvert(page, '[data-pref-page="accueil"]'))
  }
  await ouvrirPreferences(page)
  await capture(page, 'prefs-accueil', width, height)
}

/** Bords RENDUS, pas une lecture des colonnes CSS. Le même oracle voit
 * aussi un interrupteur ou un chevron volontairement décalé de 3 px. */
async function prefsAlignement(page, j, width) {
  await ouvrirPreferences(page)
  const mesurer = () => page.evaluate(() => {
    const h = document.querySelector('[data-pref-page="accueil"]')
    const cases = ['pref-main-gaucher', 'pref-barre-classique', 'pref-experimental']
    const switches = cases.map((id) => document.getElementById(id)).filter(Boolean)
    const chevrons = [...(h?.querySelectorAll('[data-pref-ouvrir] > [aria-hidden="true"]') ?? [])]
    const bord = (e) => ({ id: e.id || e.parentElement.dataset.prefOuvrir, droit: e.getBoundingClientRect().right, visible: e.getClientRects().length > 0 })
    return { switches: switches.map(bord), chevrons: chevrons.map(bord) }
  })
  const aligne = (m) => {
    const bords = [...m.switches, ...m.chevrons]
    return m.switches.length === 3 && m.chevrons.length === 4 && bords.every((b) => b.visible && Number.isFinite(b.droit)) && Math.max(...bords.map((b) => b.droit)) - Math.min(...bords.map((b) => b.droit)) <= 1
  }
  const m = await mesurer()
  j.cas(`${width} · interrupteurs et chevrons alignés`, '3 interrupteurs et 4 chevrons, bords droits à ±1 px', m, aligne(m))
  if (m.switches.length !== 3 || m.chevrons.length !== 4) return // Prémisse déjà KO sur e688d89.
  for (const sel of ['#pref-experimental', '[data-pref-ouvrir="pression"] > [aria-hidden="true"]']) {
    const ancien = await page.locator(sel).evaluate((e) => { const v = e.getAttribute('style'); e.style.transform = 'translateX(-3px)'; return v })
    try {
      const faux = await mesurer()
      j.cas(`${width} · CP bord déplacé ${sel}`, 'tous les bords alignés', faux, aligne(faux), { contrePreuve: true })
    } finally { await page.locator(sel).evaluate((e, v) => { if (v === null) e.removeAttribute('style'); else e.setAttribute('style', v) }, ancien) }
  }
  for (const id of ['pref-main-gaucher', 'pref-barre-classique', 'pref-quickshape']) {
    const el = page.locator(`#${id}`)
    await el.evaluate((e) => { e.dataset.t1Id = e.id; e.removeAttribute('id') })
    let message = null
    try {
      try { await interrupteurPreference(page, id) } catch (e) { message = String(e) }
      j.cas(`${width} · CP interrupteur absent ${id}`, 'pilote accepte le contrôle', message, message === null, { contrePreuve: true })
      j.cas(`${width} · diagnostic interrupteur absent ${id}`, 'interrupteur absent', message, message?.includes('interrupteur absent') === true)
    } finally { await page.locator(`[data-t1-id="${id}"]`).evaluate((e) => { e.id = e.dataset.t1Id; delete e.dataset.t1Id }) }
  }
}

async function prefsModeles(page, j, width) {
  await ouvrirPreferences(page)
  if (!(await page.locator('#pref-main-gaucher').count())) return // Structure KO sur la base.
  for (const [id, field, on, off] of [['pref-main-gaucher', 'main', 'gauche', 'droite'], ['pref-barre-classique', 'barreSelection', 'classique', 'deux'], ['pref-experimental', 'experimental', 'actif', 'inactif']]) {
    await montrerPreference(page, id)
    await page.locator('#' + id).setChecked(true)
    const a = await stock(page)
    const reflet = await page.evaluate((i) => ({ checked: document.getElementById(i).checked, role: document.getElementById(i).getAttribute('role'), main: document.documentElement.dataset.main, barre: document.getElementById('selection-bar').dataset.barres }), id)
    j.cas(`${width} · interrupteur ${id} actif`, on, { stock: a[field], reflet }, a[field] === on && reflet.checked && reflet.role === 'switch' && (field !== 'main' || reflet.main === on) && (field !== 'barreSelection' || reflet.barre === on))
    await page.locator('#' + id).setChecked(false)
    const b = await stock(page)
    j.cas(`${width} · interrupteur ${id} inactif`, off, b[field], b[field] === off)
  }
  for (const [id, field, val, section] of [['pref-rafale', 'rafaleDelaiMs', 0, 'accueil'], ['pref-echelle', 'echelleTexte', 1.6, 'accessibilite'], ['pref-tapseuil', 'gesteSeuilMs', 510, 'gestes'], ['pref-qs-maintien', 'qsMaintienMs', 1500, 'gestes']]) {
    await reglerCurseurPreference(page, id, val)
    const p = await stock(page)
    const reflet = await page.locator('#' + id).inputValue()
    j.cas(`${width} · curseur ${id}`, val, { stock: p[field], reflet }, p[field] === val && Number(reflet) === val)
    if (id === 'pref-rafale') {
      const texte = await page.locator('#pref-rafale-val').innerText()
      j.cas(`${width} · délai annulation minimum appliqué`, '0,2 s réellement appliquée', texte, /0[,.]2\s*s/.test(texte))
    }
  }
  await ouvrirPreferences(page, 'gestes')
  await choisirOption(page, 'pref-tap3', 'vider')
  const conflit = await page.locator('#pref-gestes-conflit').innerText()
  const avertit = () => page.locator('#pref-gestes-conflit').evaluate((e) => {
    const temoin = document.createElement('span'); temoin.style.color = 'var(--alerte)'; document.body.appendChild(temoin)
    const couleur = getComputedStyle(temoin).color; temoin.remove()
    return { texte: e.textContent, couleur: getComputedStyle(e).color, attendue: couleur, refus: e.classList.contains('refus') }
  })
  const alerteConflit = (v) => /vider/i.test(v.texte) && /3|trois/.test(v.texte) && v.texte.includes('⚠') && v.refus && v.couleur === v.attendue
  const av = await avertit()
  j.cas(`${width} · conflit Vider conservé`, '⚠ et couleur d’alerte avant geste', { conflit, av }, /vider/i.test(conflit) && /3|trois/.test(conflit) && alerteConflit(av))
  const info = page.locator('[data-ui-info][aria-controls="pref-bulle-gestes"]')
  await info.click()
  const lireRemede = async () => ({ visible: await page.locator('#pref-bulle-gestes').isVisible(), texte: await page.locator('#pref-bulle-gestes').innerText() })
  const remedePresent = (v) => v.visible && /désactive.*frottement/i.test(v.texte)
  const remede = await lireRemede()
  j.cas(`${width} · conflit remède dans ⓘ`, 'désactiver le frottement, bulle visible', remede, remedePresent(remede))
  const resume = page.locator('#pref-bulle-gestes .ui-bulle-texte')
  const texteRemede = await resume.textContent()
  await resume.evaluate((e) => { e.textContent = '' })
  try { j.cas(`${width} · CP conflit sans remède`, 'remède présent', await lireRemede(), remedePresent(await lireRemede()), { contrePreuve: true }) }
  finally { await resume.evaluate((e, s) => { e.textContent = s }, texteRemede) }
  await info.click()
  await page.locator('#pref-gestes-conflit').evaluate((e) => { e.textContent = e.textContent.replace('⚠', '') })
  try { j.cas(`${width} · CP conflit sans indicateur`, 'alerte complète', await avertit(), alerteConflit(await avertit()), { contrePreuve: true }) }
  finally { await page.locator('#pref-gestes-conflit').evaluate((e, s) => { e.textContent = s }, conflit) }
  const styleConflit = await page.locator('#pref-gestes-conflit').evaluate((e) => { const s = e.getAttribute('style'); e.style.color = 'var(--texte)'; return s })
  try { j.cas(`${width} · CP conflit couleur incorrecte`, 'alerte complète', await avertit(), alerteConflit(await avertit()), { contrePreuve: true }) }
  finally { await page.locator('#pref-gestes-conflit').evaluate((e, s) => { if (s === null) e.removeAttribute('style'); else e.setAttribute('style', s) }, styleConflit) }
  await montrerPreference(page, 'pref-prediction')
  await reglerCurseurPreference(page, 'pref-prediction', 12)
  const pred = await page.evaluate(() => window.__encre.prediction())
  j.cas(`${width} · avance pointe modèle`, '12 ms', pred, pred.reglage.horizonMs === 12)
  // Page reload dans le MÊME contexte temporaire : le stockage doit survivre.
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
  const persiste = await stock(page)
  j.cas(`${width} · préférences persistent`, 'texte 160 %, tap 510 ms, maintien 1500 ms', persiste, persiste.echelleTexte === 1.6 && persiste.gesteSeuilMs === 510 && persiste.qsMaintienMs === 1500)
  await montrerPreference(page, 'pref-usine')
  await page.click('#pref-usine')
  const usine = await stock(page)
  const predUsine = await page.evaluate(() => window.__encre.prediction())
  const courbe = await page.evaluate(() => window.__encre.courbeGlobale?.())
  j.cas(`${width} · reset préférences portée entière`, 'usine + prédiction 0', { usine, predUsine, courbe }, usine.main === 'droite' && usine.barreSelection === 'deux' && usine.echelleTexte === 1 && usine.gesteSeuilMs === 350 && usine.qsMaintienMs === 1000 && (predUsine.reglage.horizonMs === 0))
}

async function bulles(page, j, width) {
  await ouvrirPreferences(page)
  const ids = await page.locator('#hub-vue-prefs [data-ui-info]').evaluateAll((es) => es.map((e) => ({ id: e.id, control: e.getAttribute('aria-controls'), page: e.closest('[data-pref-page]')?.dataset.prefPage ?? 'accueil' })))
  j.cas(`${width} · aides atteignables`, 'au moins 7 bulles', ids.length, ids.length >= 7)
  for (const info of ids) {
    await ouvrirPreferences(page, info.page)
    const selector = info.id ? '#' + info.id : `[data-ui-info][aria-controls="${info.control}"]`
    await page.locator(selector).scrollIntoViewIfNeeded()
    // Clic souris → focus souris : Enter/Espace doivent fonctionner aussi
    // dans cette modalité, sans dépendre d'un préalable Tab.
    await page.locator(selector).click()
    await page.keyboard.press('Enter')
    const fermeSouris = await page.locator(selector).getAttribute('aria-expanded')
    j.cas(`${width} · bulle ${info.control} Enter après souris`, 'fermée', fermeSouris, fermeSouris === 'false')
    await page.keyboard.press('Space')
    const ouverteSouris = await page.locator(selector).getAttribute('aria-expanded')
    j.cas(`${width} · bulle ${info.control} Espace après souris`, 'ouverte', ouverteSouris, ouverteSouris === 'true')
    // Un vrai parcours de Tab, puis activation native, même contrôle.
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    const focusTab = await page.locator(selector).evaluate((e) => document.activeElement === e)
    await page.keyboard.press('Enter')
    const fermeTab = await page.locator(selector).getAttribute('aria-expanded')
    j.cas(`${width} · bulle ${info.control} Tab + Enter`, 'focus bouton, fermée', { focusTab, fermeTab }, focusTab && fermeTab === 'false')
    await page.keyboard.press('Space')
    const v = await page.evaluate((s) => {
      const b = document.querySelector(s)
      const cible = document.getElementById(b.getAttribute('aria-controls'))
      const t = cible?.querySelector('.ui-bulle-texte')
      const aide = cible?.querySelector('[data-ui-aide]')
      const lh = t ? Number.parseFloat(getComputedStyle(t).lineHeight) : 0
      return { expanded: b.getAttribute('aria-expanded'), visible: !!cible && !cible.hidden && cible.getClientRects().length > 0, lines: t && lh ? t.getBoundingClientRect().height / lh : Infinity, aide: aide?.getAttribute('data-ui-aide') }
    }, selector)
    j.cas(`${width} · bulle ${info.control} clavier`, 'ouverte, ≤2 lignes, destination Aide', v, v.expanded === 'true' && v.visible && v.lines <= 2.1 && !!v.aide)
    if (v.aide) {
      const lien = page.locator(`#${info.control} [data-ui-aide]`)
      if (!(await lien.isVisible())) {
        j.cas(`${width} · détail ${v.aide} prémisse`, 'lien Aide visible après clavier', 'bulle fermée', false)
        // L'échec reste un KO ; un vrai clic rétablit seulement la prémisse
        // pour éprouver les autres détails et le second cadrage.
        await page.locator(selector).click()
        j.note(`${width} · ${info.control} : reprise par clic après échec clavier`)
      }
      if (!(await lien.isVisible())) {
        j.cas(`${width} · détail ${v.aide} reprise`, 'lien visible après clic', 'toujours caché', false)
        continue
      }
      await lien.click()
      const detail = await page.evaluate((id) => {
        const e = document.getElementById(id)
        return { visible: !!e && e.getClientRects().length > 0, text: e?.textContent.trim(), aide: document.getElementById('aide').classList.contains('ouvert') }
      }, v.aide)
      j.cas(`${width} · détail ${v.aide}`, 'Aide ouverte sur le détail non vide', detail, detail.aide && detail.visible && !!detail.text)
      await page.keyboard.press('Escape')
    }
  }
}

async function reposEtTrait(page, cdp, j, width) {
  await ouvrirPreferences(page, 'pression')
  await attendre(page)
  const repos = await page.evaluate(async () => {
    let n = 0
    const host = document.getElementById('actions')
    const o = new MutationObserver((ms) => { n += ms.length })
    o.observe(host, { subtree: true, attributes: true, attributeFilter: ['style', 'data-pointe'] })
    const before = { ...window.__banc.placement }
    await new Promise((r) => { let i = 0; const t = () => ++i >= 30 ? r() : requestAnimationFrame(t); requestAnimationFrame(t) })
    o.disconnect()
    return { mutations: n, poses: window.__banc.placement.poses - before.poses, ecritures: window.__banc.placement.ecritures - before.ecritures }
  })
  j.cas(`${width} · sous-page repos 30 frames`, '0 mutation, 0 écriture', repos, repos.mutations === 0 && repos.ecritures === 0)
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  await page.click('#btn-couleur'); await detacherCouleurs(page)
  await attendre(page)
  await page.evaluate(() => {
    let n = 0
    const o = new MutationObserver((ms) => { n += ms.length })
    o.observe(document.getElementById('couleur-fenetre'), { subtree: true, attributes: true, attributeFilter: ['style', 'data-pointe'] })
    window.__t1trait = { observer: o, lire: () => n, before: { ...window.__banc.placement }, traits: window.__encre.strokes.filter((s) => !s.deleted && !s.erase).length }
  })
  await geste(cdp, segment(520, 620, 800, 660, 30), { type: 'pen' })
  const trait = await page.evaluate(() => {
    const t = window.__t1trait; t.observer.disconnect()
    const r = { mutations: t.lire(), poses: window.__banc.placement.poses - t.before.poses, ecritures: window.__banc.placement.ecritures - t.before.ecritures, traits: window.__encre.strokes.filter((s) => !s.deleted && !s.erase).length - t.traits }
    delete window.__t1trait; return r
  })
  j.cas(`${width} · vrai trait compagnon ouvert`, '1 trait, 0 pose/mutation', trait, trait.traits === 1 && trait.mutations === 0 && trait.poses === 0 && trait.ecritures === 0)
}

async function collisionsClavier(page, j, width) {
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
  await page.click('#btn-selection'); await page.keyboard.press('Meta+a'); await frame(page, 3)
  const lire = () => page.evaluate(() => ({
    ids: window.__encre.selectionIds(),
    doc: window.__encre.strokes.filter((s) => !s.deleted).map((s) => ({ id: s.id, color: s.color, ox: s.originX, oy: s.originY, points: Array.from(s.points) })),
    pose: window.__encre.pose(),
  }))
  const avant = await lire()
  j.cas(`${width} · prémisse sélection avant clavier Préférences`, 'au moins un trait sélectionné', avant.ids, avant.ids.length > 0)
  await ouvrirPreferences(page)
  const bouton = page.locator('[data-ui-info][aria-controls="pref-bulle-general"]')
  if (!(await bouton.count())) {
    j.cas(`${width} · prémisse clavier Préférences`, 'bulle et switch natif présents', 'bulle absente', false)
    return
  }
  await bouton.click() // Focus laissé par une souris, sélection toujours active.
  await page.keyboard.press('Enter')
  const apres = await lire()
  const ferme = await bouton.getAttribute('aria-expanded')
  j.cas(`${width} · Enter bulle ne valide pas la sélection`, 'bulle fermée, ids et document inchangés', { ferme, idsAvant: avant.ids, idsApres: apres.ids }, ferme === 'false' && JSON.stringify(apres.ids) === JSON.stringify(avant.ids) && JSON.stringify(apres.doc) === JSON.stringify(avant.doc))
  const interrupteur = page.locator('#pref-main-gaucher')
  await interrupteur.setChecked(false)
  await interrupteur.click() // Le focus souris est une prémisse, pas un focus forcé.
  const mainAvant = await stock(page)
  await page.keyboard.press('Space')
  const mainApres = await stock(page)
  const checked = await interrupteur.isChecked()
  const fin = await lire()
  j.cas(`${width} · Espace switch natif ne devient pas un pan`, 'gaucher → droitier, caméra et sélection inchangées', { checked, avant: mainAvant.main, apres: mainApres.main, poseAvant: avant.pose, poseApres: fin.pose }, mainAvant.main === 'gauche' && mainApres.main === 'droite' && !checked && JSON.stringify(fin.pose) === JSON.stringify(avant.pose) && JSON.stringify(fin.ids) === JSON.stringify(avant.ids))
}

/** Causes réelles, pas des alertes DOM injectées. Les écritures de fixtures
 * visent le stockage éphémère du contexte ; les pannes portent sur les API du
 * navigateur, comme les bancs disque/contexte existants. Jamais sur un plan
 * d'export ni sur une deuxième instance d'un module de production. */
function instrumentSurete() {
  const mode = new URLSearchParams(location.search).get('prose-surete')
  window.__t1Surete = { mode, demandes: 0, refusIndex: 0 }
  if (mode === 'stockage-refuse' || mode === 'stockage-accepte') {
    navigator.storage.persisted = async () => false
    navigator.storage.persist = async () => {
      window.__t1Surete.demandes++
      return mode === 'stockage-accepte'
    }
  }
  if (mode === 'index-indisponible') {
    const ouvrir = indexedDB.open.bind(indexedDB)
    indexedDB.open = function (nom, version) {
      if (nom === 'encre-galerie') {
        window.__t1Surete.refusIndex++
        throw new DOMException('Accès au catalogue refusé (banc T1)', 'SecurityError')
      }
      return version === undefined ? ouvrir(nom) : ouvrir(nom, version)
    }
  }
}

async function sceneSurete(page, mode, seed = true) {
  const q = new URLSearchParams({ 'prose-surete': mode })
  if (seed) { q.set('seed', '1'); q.set('labo', '1') }
  await page.goto(BASE + '/?' + q, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
  await frame(page, 4)
}

/** CSS visible ET intersection avec la fenêtre et tous les corps écrêtants.
 * Un texte caché derrière une sous-page/ascenseur n'est pas une preuve. */
function lireAlerte(sel) {
  const e = document.querySelector(sel)
  if (!e) return { present: false, visible: false, texte: '', role: null }
  const r = e.getBoundingClientRect()
  let x0 = Math.max(0, r.left), y0 = Math.max(0, r.top)
  let x1 = Math.min(innerWidth, r.right), y1 = Math.min(innerHeight, r.bottom)
  let visible = r.width > 0 && r.height > 0
  for (let a = e; a; a = a.parentElement) {
    const s = getComputedStyle(a)
    if (a.hidden || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') visible = false
    if (a !== e && /auto|scroll|hidden|clip/.test(s.overflowX + ' ' + s.overflowY)) {
      const b = a.getBoundingClientRect()
      if (/auto|scroll|hidden|clip/.test(s.overflowX)) { x0 = Math.max(x0, b.left); x1 = Math.min(x1, b.right) }
      if (/auto|scroll|hidden|clip/.test(s.overflowY)) { y0 = Math.max(y0, b.top); y1 = Math.min(y1, b.bottom) }
    }
  }
  return { present: true, visible: visible && x1 > x0 && y1 > y0, texte: (e.innerText || e.textContent || '').replace(/\s+/gu, ' ').trim(), role: e.getAttribute('role'), live: e.getAttribute('aria-live') }
}

async function alerteVisible(page, sel) {
  const e = page.locator(sel).first()
  if (await e.count() && await e.isVisible()) {
    for (let essai = 0; ; essai++) {
      try { await e.scrollIntoViewIfNeeded(); break }
      catch (err) { if (essai === 2 || !String(err).includes('not attached')) throw err; await frame(page, 4) }
    }
  }
  return page.evaluate(lireAlerte, sel)
}

/** La cause existe toujours, mais sa perte devient INVISIBLE : la même
 * assertion de sûreté doit tomber. Le DOM est rétabli au même état ensuite. */
async function contrePreuveAlerte(page, j, nom, sel, width) {
  const ancien = await page.locator(sel).first().evaluate((e) => { const v = e.hidden; e.hidden = true; return v })
  try {
    const av = await page.evaluate(lireAlerte, sel)
    j.cas(`${width} · CP sûreté ${nom} masquée`, 'perte active encore visible', av, av.visible, { contrePreuve: true })
  } finally { await page.locator(sel).first().evaluate((e, v) => { e.hidden = v }, ancien) }
}

async function mesureSurete(page, j, nom, root, width, height) {
  const row = { case: 'surete-' + nom, width, height, ...await page.evaluate(snapshot, { root, name: nom }) }
  row.red = row.violations > 0
  row.tranche = ETAPE === 'b' && !['#actions', '#galerie', '#sel-reglages', '#sel-simplify', '#ajust', '#ajust-barre', '#guides', '#texte', '#palette', '#couleur-fenetre', '#studio'].includes(root) ? 'T1b-2 livré' : 'T1b-1'
  records.push(row)
  j.cas(`${width} · sûreté ${nom} prose${row.tranche === 'T1b-2 livré' ? ' · T1b-2 livré' : ''}`, '0 phrase >8 mots, une ligne par donnée', { chars: row.chars, fautes: row.blocks.filter((b) => b.fail) }, !row.red)
  await vocabulaireSurface(page, j, 'sûreté ' + nom, root, width)
  await capture(page, 'surete-' + nom, width, height)
  writeFileSync(join(OUT, 'mesures.json'), JSON.stringify({ BASE, etape: ETAPE, records }, null, 2))
}

/** Signal de sûreté distinct du seul texte : symbole, alerte live et couleur.
 * Les contre-preuves utilisent la même assertion, sur la vraie cause active. */
async function bullesB1(page, j, width, height) {
  for (const [clef, tab, cible] of [['exp', 'partager', 'aide-partager-export'], ['rej', 'partager', 'aide-partager-rejeu'], ['encre', 'partager', 'aide-partager-encre'], ['ref', 'partager', 'aide-partager-reference'], ['info', 'info', 'aide-information'], ['gal', null, 'aide-galerie']]) {
    await page.goto(BASE + '/' + (tab ? '?seed=1' : ''), { waitUntil: 'load' })
    await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
    if (tab) { await page.click('#btn-actions'); await page.click('#hub-tab-' + tab) }
    else await page.click('#btn-galerie')
    const bouton = page.locator(`[data-ui-info][aria-controls="${clef}-bulle"]`)
    const n = await bouton.count()
    j.cas(`${width} · ${clef} porte ⓘ`, 1, n, n === 1)
    if (n !== 1) continue // rouge de structure sur la base, pas un contrôle fictif.
    await bouton.click()
    const bulle = page.locator('#' + clef + '-bulle')
    const resume = await bulle.locator('.ui-bulle-texte').evaluate(e => {
      const r = document.createRange(); r.selectNodeContents(e)
      const lh = parseFloat(getComputedStyle(e).lineHeight), ys = []
      for (const b of r.getClientRects()) if (b.width && b.height && !ys.some(y => Math.abs(y - b.top) < lh / 2)) ys.push(b.top)
      return { lignes: ys.length, texte: e.textContent }
    })
    j.cas(`${width} · ${clef} bulle au toucher`, 'ouverte, résumé sur deux lignes maximum', resume, await bulle.isVisible() && resume.lignes > 0 && resume.lignes <= 2 && await bouton.getAttribute('aria-expanded') === 'true')
    await page.keyboard.press('Escape')
    const ferme = () => page.evaluate(id => ({ hidden: document.getElementById(id).hidden, expanded: document.querySelector(`[aria-controls="${id}"]`).getAttribute('aria-expanded') }), clef + '-bulle')
    const sortie = await ferme()
    j.cas(`${width} · ${clef} Échap ferme la bulle`, 'hidden=true + expanded=false', sortie, sortie.hidden && sortie.expanded === 'false')
    if (tab) { await page.click('#btn-actions'); await page.click('#hub-tab-' + tab) }
    else await page.click('#btn-galerie')
    const retour = await ferme()
    j.cas(`${width} · ${clef} réouverture sans bulle cachée`, 'hidden=true + expanded=false', retour, retour.hidden && retour.expanded === 'false')
    if (tab) {
      await bouton.click(); await page.click('#hub-tab-aide')
      const change = await ferme()
      j.cas(`${width} · ${clef} changement d’onglet ferme la bulle`, 'hidden=true + expanded=false', change, change.hidden && change.expanded === 'false')
      await page.click('#hub-tab-' + tab)
    }
    await bouton.focus(); await page.keyboard.press('Enter')
    j.cas(`${width} · ${clef} bulle au clavier`, 'ouverte', await bulle.isVisible(), await bulle.isVisible())
    await bulle.locator('[data-ui-aide]').click()
    const fin = await page.evaluate(id => ({ aide: document.getElementById('aide').classList.contains('ouvert'), actions: document.getElementById('actions').classList.contains('ouvert'), galerie: document.getElementById('galerie').classList.contains('ouvert'), focus: document.activeElement?.id, contenu: document.getElementById(id)?.textContent }), cible)
    j.cas(`${width} · ${clef} Aide au bon endroit`, 'Aide seule, focus sur le détail non vide', fin, fin.aide && !fin.actions && !fin.galerie && fin.focus === cible && fin.contenu?.trim().length > 30)
    await capture(page, 'aide-' + clef, width, height)
  }
}

async function encreB1(page, cdp, j, width, height) {
  await sceneSurete(page, 'encre-annule')
  await choisirOutil(page, 'pinceau')
  await geste(cdp, segment(430, 460, 670, 460, 16), { type: 'pen', pression: 0.8 })
  await page.keyboard.press('Meta+z'); await frame(page, 4)
  const doc = await page.evaluate(() => ({ vivants: window.__encre.strokes.filter(s => !s.deleted).length, effaces: window.__encre.strokes.filter(s => s.deleted).length }))
  j.cas(`${width} · .encre corbeille réelle`, 'au moins un trait annulé', doc, doc.effaces > 0)
  await page.click('#btn-actions')
  const sel = await page.locator('#encre-exclusions').count() ? '#encre-exclusions' : '#hub-vue-partager > p:last-of-type'
  const av = await alerteVisible(page, sel)
  j.cas(`${width} · .encre exclusion AVANT validation`, 'traits effacés exclus annoncés', av, av.visible && /traits effacés/i.test(av.texte) && /exclus|non|pas/i.test(av.texte))
  if (sel === '#encre-exclusions') { await signauxB1(page, j, '.encre', sel, width); await contrePreuveAlerte(page, j, '.encre corbeille', sel, width) }
  const exp = await page.evaluate(() => window.__encre.encreExporter(false))
  j.cas(`${width} · .encre exclut réellement les traits effacés`, doc.vivants, exp, exp.ok && exp.traits === doc.vivants && exp.octets > 0)
  await mesureSurete(page, j, 'encre-corbeille', '#actions', width, height)
}

async function signauxB1(page, j, nom, sel, width) {
  if (!['b1', 'b'].includes(ETAPE)) return
  const lire = () => page.locator(sel).evaluate((root) => {
    const alertes = [...root.querySelectorAll('.ui-alerte,.gal-secours-regle,.gal-alerte')]
    if (root.getAttribute('role') === 'alert') alertes.unshift(root)
    const probe = document.createElement('span'); probe.style.color = 'var(--alerte)'; root.appendChild(probe)
    const couleur = getComputedStyle(probe).color; probe.remove()
    return { total: alertes.length, valides: alertes.every((e) => e.textContent.trim().startsWith('⚠') && e.getAttribute('role') === 'alert' && getComputedStyle(e).color === couleur), live: root.getAttribute('aria-live') ?? root.getAttribute('role') }
  })
  const bon = m => m.total > 0 && m.valides && ['polite', 'assertive', 'alert'].includes(m.live)
  const m = await lire()
  j.cas(`${width} · ${nom} signal d’alerte`, '⚠ + couleur alerte + rôle live/alert', m, bon(m))
  if (!bon(m)) return // Prémisse déjà KO sur la base ; aucun CP fictif.
  const cible = page.locator(sel).locator('.ui-alerte,.gal-secours-regle,.gal-alerte').first()
  const el = await cible.count() ? cible : page.locator(sel)
  for (const faute of ['symbole', 'couleur', 'rôle']) {
    const ancien = await el.evaluate((e, f) => {
      const a = { text: e.textContent, style: e.getAttribute('style'), role: e.getAttribute('role') }
      if (f === 'symbole') e.textContent = e.textContent.replace('⚠', '')
      if (f === 'couleur') e.style.color = 'rgb(1, 2, 3)'
      if (f === 'rôle') e.removeAttribute('role')
      return a
    }, faute)
    try { const faux = await lire(); j.cas(`${width} · CP ${nom} sans ${faute}`, 'signal complet', faux, bon(faux), { contrePreuve: true }) }
    finally { await el.evaluate((e, a) => { e.textContent = a.text; for (const k of ['style', 'role']) { if (a[k] === null) e.removeAttribute(k); else e.setAttribute(k, a[k]) } }, ancien) }
  }
}

const empreinteDocument = (page) => page.evaluate(() => window.__encre.galerieDoc().empreinte)

async function pertesExportEtRejeu(page, cdp, j, width, height) {
  await sceneSurete(page, 'export-rejeu')
  await choisirOutil(page, 'pinceau'); await reglerTaille(page, 36)
  await geste(cdp, segment(450, 420, 780, 420, 40), { type: 'pen', pression: 0.8 })
  await choisirOutil(page, 'gomme'); await reglerTaille(page, 12)
  await page.evaluate(() => window.__encre.tools.setEraserMode('pixel'))
  await geste(cdp, segment(575, 411, 640, 411, 20), { type: 'pen', pression: 0.8 })
  await choisirOutil(page, 'aerographe')
  await geste(cdp, segment(460, 530, 760, 530, 30), { type: 'pen', pression: 0.8 })
  const poses = await page.evaluate(async () => {
    const E = window.__encre
    const aplat = E.poserAplat({ anneaux: [0, 0, 40, 0, 40, 40, 0, 40], couleur: '#d12c2c', ox: 180, oy: 180 })
    const c = document.createElement('canvas'); c.width = 24; c.height = 24
    c.getContext('2d').fillRect(0, 0, 24, 24)
    const original = await E.images.importer(c.toDataURL('image/png').split(',')[1], 'surete-t1.png', 'image/png')
    const image = original.ok ? E.poserImage({ img: original.img, ox: -180, oy: 180 }) : original
    const vivants = E.strokes.filter((s) => !s.deleted)
    return { aplat, original, image, gommes: vivants.filter((s) => s.erase).length, doux: vivants.filter((s) => s.forme === undefined && s.brush.couverture !== undefined).length, aplats: vivants.filter((s) => s.forme === 'aplat').length, images: vivants.filter((s) => s.forme === 'image').length }
  })
  j.cas(`${width} · sûreté export/rejeu prémisse DOCUMENT`, 'bande partielle + doux + aplat + image réels', poses, poses.gommes >= 1 && poses.doux >= 1 && poses.aplats === 1 && poses.images === 1 && poses.aplat.ok && poses.image.ok)
  if (!(poses.gommes >= 1 && poses.doux >= 1 && poses.images === 1 && poses.aplats === 1)) throw new Error('décor pertes export/rejeu incomplet')
  await page.click('#btn-actions')
  for (const format of ['svg', 'pdf']) {
    await choisirOption(page, 'exp-format', format)
    const plan = await page.evaluate((f) => window.__encre[f === 'svg' ? 'svgPlan' : 'pdfPlan']('tout'), format)
    const av = await alerteVisible(page, '#exp-lecture')
    const go = await page.locator('#exp-go').isEnabled()
    const jamaisExporte = await page.evaluate(() => window.__encre.exportTaille())
    const annonceGomme = /non gomm|gommage (?:absent|ignor)|gomme[^.]*non représent/i.test(av.texte)
    const annonceDoux = /doux/i.test(av.texte) && /contour net|sans[^.]*bord doux|bord net/i.test(av.texte)
    j.cas(`${width} · ${format.toUpperCase()} avertit AVANT validation`, 'encre non gommée + doux devenus nets, bouton non cliqué', { av, plan: plan.avertissements, go, jamaisExporte }, av.visible && annonceGomme && annonceDoux && go && jamaisExporte === null && plan.avertissements.some((s) => /gomme|gomm/i.test(s)) && plan.avertissements.some((s) => /doux/i.test(s)))
    await signauxB1(page, j, format.toUpperCase(), '#exp-lecture', width)
    await mesureSurete(page, j, format + '-gomme-doux', '#actions', width, height)
    if (format === 'svg') await contrePreuveAlerte(page, j, 'export gomme/doux', '#exp-lecture', width)
  }
  const av = await alerteVisible(page, '#rej-lecture')
  j.cas(`${width} · omissions rejeu annoncées AVANT lancement`, 'doux, image et aplat absents ; dessin gelé', av, av.visible && /doux/i.test(av.texte) && /image/i.test(av.texte) && /aplat/i.test(av.texte) && /n.appara|absent|manqu|non rejou/i.test(av.texte) && /gelé|suspendu|dessin[^.]*bloqu|dessin[^.]*indispon/i.test(av.texte))
  await signauxB1(page, j, 'Rejeu', '#rej-lecture', width)
  await contrePreuveAlerte(page, j, 'rejeu omissions', '#rej-lecture', width)
  await mesureSurete(page, j, 'rejeu-omissions', '#actions', width, height)
  const avant = await empreinteDocument(page)
  const lancement = await page.evaluate(() => window.__encre.rejouer(3, false))
  const actif = await page.evaluate(() => window.__encre.rejeuProgres())
  const hud = await alerteVisible(page, '#rejeu-texte')
  j.cas(`${width} · rejeu réellement actif et annoncé`, 'lancement ok + progression active + HUD visible', { lancement, actif, hud }, lancement.ok && actif.actif && hud.visible && /rejeu/i.test(hud.texte))
  await geste(cdp, segment(500, 600, 650, 600, 8), { type: 'pen', pression: 0.8 })
  await page.keyboard.press('Delete'); await page.keyboard.press('Meta+z')
  j.cas(`${width} · rejeu bloque effectivement le dessin`, avant, await empreinteDocument(page), await empreinteDocument(page) === avant)
  if (ETAPE === 'b') await mesureSurete(page, j, 'rejeu-actif', '#rejeu-bandeau', width, height) // HUD : T1b-2 ; gel et Échap restent éprouvés en b1.
  await page.keyboard.press('Escape'); await frame(page, 4)
  const fin = await page.evaluate(() => ({ p: window.__encre.rejeuProgres(), doc: window.__encre.galerieDoc().empreinte }))
  j.cas(`${width} · rejeu Échap sans modification`, 'actif faux, même document', fin, !fin.p.actif && fin.doc === avant)
}

async function palettesEtGlyphes(page, j, width, height) {
  const ancien = await page.evaluate(() => ['encre-palettes-v2', 'encre-palette-v1'].map((k) => [k, localStorage.getItem(k)]))
  try {
    await page.evaluate(() => {
      localStorage.setItem('encre-palettes-v2', '{palettes illisibles')
      localStorage.setItem('encre-palette-v1', JSON.stringify(['#123456', '#abcdef']))
    })
    await page.evaluate(() => localStorage.setItem('encre-couleur-fenetre-v1', JSON.stringify({ detache: false, x: 24, y: 24 })))
    await sceneSurete(page, 'palettes-corrompues')
    await page.click('#btn-couleur')
    if (await page.locator('#couleur-fenetre .cf-barre button').isVisible()) await page.click('#couleur-fenetre .cf-barre button')
    if (await page.locator('#palette #selecteur-couleur').count() !== 1) throw Error('Prémisse : palette rattachée absente')
    await page.locator('#selecteur-couleur .cc-onglets button').nth(4).click()
    const av = await alerteVisible(page, '#selecteur-couleur .cc-alerte')
    const brut = await page.evaluate(() => localStorage.getItem('encre-palettes-v2'))
    const alertes = await page.locator('#selecteur-couleur .cc-alerte .ui-alerte[role="alert"]').count()
    j.cas(`${width} · palettes illisibles vraiment présentes`, 'original gardé, cause/sortie visibles, une alerte live', { av, brut, alertes }, brut === '{palettes illisibles' && av.visible && /palette/i.test(av.texte) && /illisible/i.test(av.texte) && /modifier.*remplace/i.test(av.texte) && /export/i.test(av.texte) && alertes === 1)
    await mesureSurete(page, j, 'palettes-corrompues', '#palette', width, height)
    // Couleurs T9 : la palette se crée par le menu « + », la fixe s'active par l'en-tête de sa carte.
    await page.locator('#selecteur-couleur .cc-pal-creer').click()
    await page.locator('#pal-menu button', { hasText: 'Créer une palette' }).click()
    await page.locator('#selecteur-couleur .pal-carte.fixe .pal-tete .nom').click()
    const activation = await page.evaluate(() => ({ brut: localStorage.getItem('encre-palettes-v2'), visible: getComputedStyle(document.querySelector('#selecteur-couleur .cc-alerte')).display !== 'none' }))
    let paletteValide = false
    try { const v = JSON.parse(activation.brut); paletteValide = v.v === 2 && Array.isArray(v.palettes) && typeof v.active === 'string' } catch {}
    j.cas(`${width} · activer une palette remplace le fichier illisible`, 'écriture v2 réussie avant extinction de l’alerte', { activation, paletteValide }, paletteValide && !activation.visible)
  } finally {
    await page.evaluate((v) => { for (const [k, valeur] of v) if (valeur === null) localStorage.removeItem(k); else localStorage.setItem(k, valeur) }, ancien)
  }
  await sceneSurete(page, 'glyphes-absents')
  await page.evaluate(() => window.__encre.texteOps.pretes())
  await appuyerTexte(page)
  const avant = await empreinteDocument(page)
  const porte = page.locator('[aria-controls="tx-bulle"]')
  j.cas(`${width} · Texte porte avant saisie`, 1, await porte.count(), await porte.count() === 1)
  if (await porte.count() === 1) {
    await porte.click(); await page.click('#tx-aide-lien'); await page.keyboard.press('Escape')
    const fin = await page.evaluate(() => ({ aide: document.getElementById('aide').classList.contains('ouvert'), composition: window.__encre.texte().composition }))
    j.cas(`${width} · Texte Aide Échap sans posé`, 'Aide fermée, aucune composition, document intact', fin, !fin.aide && fin.composition === null && await empreinteDocument(page) === avant)
    await appuyerTexte(page)
  }
  await page.evaluate(() => { window.__encre.texteOps.ouvrir(600, 420); window.__encre.texteOps.taper('A' + String.fromCodePoint(0x10ffff)) })
  const modele = await page.evaluate(() => window.__encre.texte())
  const av = await alerteVisible(page, '#tx-note')
  j.cas(`${width} · glyphe réellement absent AVANT pose`, 'composition contenant U+10FFFF, absence nommée, document inchangé', { ennuis: modele.ennuis, texte: modele.composition?.texte, av }, modele.composition?.texte === 'A' + String.fromCodePoint(0x10ffff) && /absent|manquant/i.test(modele.ennuis ?? '') && av.visible && /absent|manquant/i.test(av.texte) && await empreinteDocument(page) === avant)
  await mesureSurete(page, j, 'glyphes-absents', '#texte', width, height)
  await contrePreuveAlerte(page, j, 'glyphe absent', '#tx-note', width)
  await page.keyboard.press('Escape')
}

async function sauvegardeLectureSeule(page, cdp, j, width, height) {
  await sceneSurete(page, 'lecture-seule', false)
  await page.goto(BASE + '/?ro=1&prose-surete=lecture-seule', { waitUntil: 'load' })
  await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
  const e = await page.evaluate(() => window.__encre.ecriture())
  const av = await alerteVisible(page, '#sans-sauvegarde')
  j.cas(`${width} · lecture seule réellement active et annoncée`, 'écriture coupée, motif visible, Exporter et Recharger accessibles', { e, av }, e.lectureSeule && !e.enabled && av.visible && av.role === 'alert' && av.live === 'assertive' && /lecture seule/i.test(av.texte) && await page.locator('#sans-sauvegarde-export').isVisible() && await page.locator('#sans-sauvegarde-recharger').isVisible())
  const avant = await empreinteDocument(page)
  await geste(cdp, segment(500, 420, 750, 420, 12), { type: 'pen', pression: 0.8 })
  j.cas(`${width} · lecteur ne dessine pas`, avant, await empreinteDocument(page), await empreinteDocument(page) === avant)
  await mesureSurete(page, j, 'lecture-seule', '#sans-sauvegarde', width, height)
  await contrePreuveAlerte(page, j, 'lecture seule', '#sans-sauvegarde', width)

  await sceneSurete(page, 'connexion-morte', false)
  await choisirOutil(page, 'pinceau')
  await geste(cdp, segment(450, 400, 630, 400, 12), { type: 'pen', pression: 0.8 })
  await page.evaluate(() => window.__encre.flushEcritures())
  const date = await page.evaluate(() => window.__encre.ecriture().lastWriteAt)
  await page.evaluate(() => {
    const base = window.__encre.ecriture().base
    const transaction = IDBDatabase.prototype.transaction
    window.__t1Panne = { jets: 0 }
    IDBDatabase.prototype.transaction = function (...a) {
      if (this.name === base && a[1] === 'readwrite') { window.__t1Panne.jets++; throw new DOMException('Connexion fermée (banc T1)', 'InvalidStateError') }
      return transaction.apply(this, a)
    }
  })
  await geste(cdp, segment(450, 460, 630, 460, 12), { type: 'pen', pression: 0.8 })
  await page.evaluate(() => window.__encre.flushEcritures())
  await page.waitForTimeout(1200) // une réouverture, puis un deuxième flush refusé
  const fatal = await alerteVisible(page, '#sans-sauvegarde')
  const panne = await page.evaluate(() => ({ ...window.__t1Panne, e: window.__encre.ecriture() }))
  const fatalAnnonce = (v) => v.visible && /suspendu|plus rien[^.]*enregistr|non sauvegard/i.test(v.texte) && /base|stockage|connexion/i.test(v.texte) && /export/i.test(v.texte)
  j.cas(`${width} · connexion morte réellement refusée`, '≥2 transactions refusées, date disque inchangée, état fatal ET cause visibles', { date, panne, fatal }, date > 0 && panne.jets >= 2 && panne.e.lastWriteAt === date && fatalAnnonce(fatal))
  const texteFatal = await page.locator('#sans-sauvegarde-texte').innerHTML()
  await page.locator('#sans-sauvegarde-texte').evaluate(e => { e.innerHTML = e.innerHTML.replace(/⚠ Sauvegarde suspendue|Enregistrement suspendu|ton travail n'est plus sauvegardé|plus rien[^.]*enregistr[ée]|non sauvegard[ée]/gi, '') })
  try { const v = await alerteVisible(page, '#sans-sauvegarde'); j.cas(`${width} · CP fatal sans état suspendu`, 'état fatal encore nommé', v, fatalAnnonce(v), { contrePreuve: true }) }
  finally { await page.locator('#sans-sauvegarde-texte').evaluate((e, v) => { e.innerHTML = v }, texteFatal) }
  await mesureSurete(page, j, 'connexion-morte', '#sans-sauvegarde', width, height)
}

/** Transaction native observée (complete/abort), jamais un reçu fabriqué. Le
 * sabotage d'IDBObjectStore.put + commit est repris du banc contexte A30. */
async function perteGraphique(page, cdp, j, width, height) {
  for (const saboter of [false, true]) {
    await sceneSurete(page, saboter ? 'contexte-abort' : 'contexte-complete', false)
    await choisirOutil(page, 'pinceau')
    await page.evaluate(() => {
      window.__t1Tx = { tx: [], sabotage: 0, auMomentPerte: null }
      const tx = IDBDatabase.prototype.transaction
      IDBDatabase.prototype.transaction = function (...a) {
        const t = tx.apply(this, a)
        const rec = { mode: a[1] ?? 'readonly', etat: 'en cours', base: this.name }
        if (rec.mode === 'readwrite' && this.name === window.__encre.ecriture().base) window.__t1Tx.tx.push(rec)
        t.addEventListener('complete', () => { rec.etat = 'complete' })
        t.addEventListener('abort', () => { rec.etat = 'ABORT' })
        Object.defineProperty(t, '__t1Rec', { value: rec })
        return t
      }
      const put = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (...a) {
        const r = put.apply(this, a)
        const rec = this.transaction.__t1Rec
        if (window.__t1Tx.sabotage > 0 && rec?.mode === 'readwrite' && rec.base === window.__encre.ecriture().base) {
          window.__t1Tx.sabotage--; rec.saboter = true
          queueMicrotask(() => { try { this.transaction.abort() } catch {} })
        }
        return r
      }
      const commit = IDBTransaction.prototype.commit
      IDBTransaction.prototype.commit = function (...a) { if (!this.__t1Rec?.saboter) return commit.apply(this, a) }
      window.__encre.app.canvas.addEventListener('webglcontextlost', () => {
        window.__t1Tx.auMomentPerte = { texte: document.getElementById('sans-sauvegarde-texte').textContent, etats: window.__t1Tx.tx.map((t) => t.etat) }
      }, { once: true })
    })
    await page.evaluate((s) => { window.__t1Tx.sabotage = s ? 1 : 0; window.__t1Tx.avant = window.__t1Tx.tx.length }, saboter)
    await geste(cdp, segment(450, 510, 680, 510, 8), { type: 'pen', pression: 0.8 })
    const perte = await page.evaluate(() => new Promise((resolve, reject) => {
      const E = window.__encre, ext = E.gl.getExtension('WEBGL_lose_context')
      if (!ext) return reject(new Error('WEBGL_lose_context absente'))
      const timeout = setTimeout(() => reject(new Error('aucun webglcontextlost après 4 s')), 4000)
      E.app.canvas.addEventListener('webglcontextlost', () => { clearTimeout(timeout); setTimeout(() => resolve({ perdu: E.gl.isContextLost(), memoire: E.strokes.filter((s) => !s.deleted).length, debut: window.__t1Tx.auMomentPerte }), 0) }, { once: true })
      ext.loseContext()
    }))
    await page.waitForTimeout(160)
    const av = await alerteVisible(page, '#sans-sauvegarde')
    const etats = await page.evaluate(() => window.__t1Tx.tx.slice(window.__t1Tx.avant).map((t) => t.etat))
    const annonce = perte.debut?.texte ?? ''
    const enCours = /enregistrement[^.]*cours|écriture[^.]*cours/i.test(annonce)
    const refusVisible = saboter && /écriture refusée/i.test(annonce) && !/dessin (?:est )?enregistré/i.test(annonce)
    const annonceCohérente = enCours || refusVisible
    const dernierEtat = etats.at(-1)
    const refusEncoreActif = saboter && dernierEtat === 'ABORT'
    const vraiEtat = refusEncoreActif
      ? /échec|échoué|n.a pas pu|non enregistr|non sauvegard|écriture refusée/i.test(av.texte) && !/dessin (?:est )?enregistré/i.test(av.texte)
      : /dessin (?:est )?enregistré/i.test(av.texte)
    j.cas(`${width} · perte graphique ${saboter ? 'ABORT' : 'complete'} vraie`, 'avant le retour : écriture en cours ou refus explicite, puis issue vérifiée', { perte, etats, av }, perte.perdu && annonceCohérente && av.visible && /affichage|graphique/i.test(av.texte) && etats.includes(saboter ? 'ABORT' : 'complete') && vraiEtat)
    await mesureSurete(page, j, saboter ? 'contexte-abort' : 'contexte-complete', '#sans-sauvegarde', width, height)
  }
}

async function galerieSurete(page, j, width, height) {
  for (const accorde of [false, true]) {
    await sceneSurete(page, accorde ? 'stockage-accepte' : 'stockage-refuse', false)
    await page.waitForFunction(() => window.__encre.ecriture().stockagePersistant !== null, null, { timeout: 4000 })
    await page.click('#btn-galerie')
    const av = await alerteVisible(page, '#gal-note')
    const modele = await page.evaluate(() => ({ ...window.__t1Surete, e: window.__encre.ecriture() }))
    const risque = /peut[^.]*effacer|stockage[^.]*non garanti|documents[^.]*effaçables|navigateur[^.]*effacer/i.test(av.texte)
    j.cas(`${width} · Galerie stockage ${accorde ? 'accepté' : 'refusé'}`, 'demande réelle + état modèle + avertissement selon le refus', { modele, av }, modele.demandes >= 1 && modele.e.stockagePersistant === accorde && av.visible && risque === !accorde && /\.encre/i.test(av.texte))
    if (!accorde) { await signauxB1(page, j, 'Stockage refusé', '#gal-note', width); await contrePreuveAlerte(page, j, 'stockage refusé', '#gal-note', width) }
    await mesureSurete(page, j, accorde ? 'galerie-stockage-accepte' : 'galerie-stockage-refuse', '#galerie', width, height)
  }
  await sceneSurete(page, 'index-indisponible', false)
  await page.click('#btn-galerie')
  const avIndex = await alerteVisible(page, '#gal-note')
  const index = await page.evaluate(() => ({ ...window.__t1Surete, g: window.__encre.galerie(), e: window.__encre.ecriture() }))
  j.cas(`${width} · Galerie index réellement indisponible`, 'catalogue refusé, document vivant, avertissement avant toute commande', { index, avIndex }, index.refusIndex >= 1 && !index.g.indexVivant && index.e.enabled && !index.e.lectureSeule && avIndex.visible && /index|catalogue/i.test(avIndex.texte) && /indisponible|non enregistr|non retenu/i.test(avIndex.texte))
  await signauxB1(page, j, 'Index indisponible', '#gal-note', width)
  await mesureSurete(page, j, 'galerie-index-indisponible', '#galerie', width, height)
  await contrePreuveAlerte(page, j, 'index indisponible', '#gal-note', width)

  await sceneSurete(page, 'index-corrompu', false)
  await page.evaluate(() => new Promise((resolve, reject) => {
    const req = indexedDB.open('encre-galerie')
    const delai = setTimeout(() => reject(new Error('écriture décor index >4 s')), 4000)
    req.onerror = () => { clearTimeout(delai); reject(req.error) }
    req.onsuccess = () => {
      const db = req.result, tx = db.transaction('docs', 'readwrite')
      tx.objectStore('docs').put({ id: 't1-entree-illisible', nom: 'Entrée illisible', base: '', cree: 1, modifie: 1, vignette: null })
      tx.oncomplete = () => { clearTimeout(delai); db.close(); resolve() }
      tx.onerror = tx.onabort = () => { clearTimeout(delai); db.close(); reject(tx.error || new Error('transaction index avortée')) }
    }
  }))
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
  await page.click('#btn-galerie')
  const cause = await page.evaluate(() => window.__encre.galerie().docs.find((d) => d.id === 't1-entree-illisible'))
  const av = await alerteVisible(page, '#galerie .gal-alerte')
  j.cas(`${width} · Galerie entrée abîmée réellement relue`, 'base vide refusée, carte non ouvrable et cause visible', { cause, av }, cause?.base === '' && cause.illisible !== null && av.visible && /indisponible|ne peut pas|aucune base|sans base/i.test(av.texte))
  await mesureSurete(page, j, 'galerie-index-corrompu', '#galerie', width, height)
  // Nettoyage du seul décor fabriqué, par la même commande que Supprimer.
  await page.evaluate(() => window.__encre.galerieOps.supprimer('t1-entree-illisible'))

  await sceneSurete(page, 'galerie-secours', false)
  const copie = await page.evaluate(async () => {
    const E = window.__encre, g = E.galerie(), connus = new Set(g.docs.map((d) => d.id))
    await E.galerieOps.dupliquer(g.courant)
    const neufs = E.galerie().docs.filter((d) => !connus.has(d.id))
    if (neufs.length !== 1) throw new Error(`secours : une vraie copie attendue, ${neufs.length} trouvées`)
    await E.galerieOps.supprimer(neufs[0].id)
    return { entree: neufs[0], encorePresente: E.galerie().docs.some((d) => d.id === neufs[0].id), secours: await E.secoursOps.info() }
  })
  await page.click('#btn-galerie')
  const avSecours = await alerteVisible(page, '#gal-secours')
  j.cas(`${width} · Galerie vrai secours de suppression`, 'copie détruite, réserve relue sur disque, remplacement prochain annoncé', { copie, avSecours }, !copie.encorePresente && copie.secours?.base === copie.entree.base && avSecours.visible && /secours/i.test(avSecours.texte) && /suppression/i.test(avSecours.texte) && /remplac/i.test(avSecours.texte))
  await signauxB1(page, j, 'Secours', '#gal-secours', width)
  await contrePreuveAlerte(page, j, 'secours suppression', '#gal-secours', width)
  await mesureSurete(page, j, 'galerie-secours', '#galerie', width, height)
}

/** Duplication réelle bloquée par une transaction IndexedDB concurrente,
 * sans remplacer une commande, un état métier ni un reçu de sauvegarde. */
async function galerieOccupee(page, j, width) {
  await sceneSurete(page, 'galerie-occupee', false)
  await page.click('#btn-galerie')
  const info = page.locator('#galerie [data-ui-info]')
  const lien = page.locator('#galerie [data-ui-aide]')
  const n = await info.count() + await lien.count()
  j.cas(`${width} · Galerie occupée prémisse portes`, 2, n, n === 2)
  if (n !== 2) return
  await info.click()
  await page.evaluate(() => new Promise((resolve, reject) => {
    const E = window.__encre, g = E.galerie(), base = g.docs.find(d => d.id === g.courant)?.base
    if (!base) return reject(new Error('Galerie occupée : base courante absente'))
    let expire = false
    const delai = setTimeout(() => { expire = true; window.__t1HoldGalerie?.release(); reject(new Error('transaction concurrente >4 s')) }, 4000)
    const req = indexedDB.open(base)
    req.onerror = () => { clearTimeout(delai); reject(req.error) }
    req.onsuccess = () => {
      const db = req.result, stores = [...db.objectStoreNames]
      if (expire) { db.close(); return }
      if (!stores.length) { clearTimeout(delai); db.close(); reject(new Error('base sans magasins')); return }
      const tx = db.transaction(stores, 'readwrite')
      const hold = window.__t1HoldGalerie = { requetes: 0, libere: false, release: () => { hold.libere = true; tx.abort(); db.close() } }
      tx.onabort = () => { clearTimeout(delai); db.close(); reject(new Error('transaction concurrente interrompue')) }
      const lire = () => {
        const r = tx.objectStore(stores[0]).count()
        r.onerror = ev => ev.preventDefault()
        r.onsuccess = () => { if (hold.libere) return; if (++hold.requetes === 1) { clearTimeout(delai); resolve() }; lire() }
      }
      lire()
    }
  }))
  const lire = () => page.evaluate(() => ({
    occupe: window.__encre.galerie().occupe,
    pending: !window.__t1Duplique.done,
    requetes: window.__t1HoldGalerie.requetes,
    disabled: [...document.querySelectorAll('#galerie [data-ui-info],#galerie [data-ui-aide]')].map(b => b.disabled),
  }))
  const protege = v => v.occupe && v.pending && v.requetes > 0 && v.disabled.length === 2 && v.disabled.every(Boolean)
  try {
    await page.evaluate(() => {
      const E = window.__encre, g = E.galerie()
      const empreinte = () => JSON.stringify(E.strokes.map(s => [s.id, s.deleted, s.color, s.originX, s.originY, Array.from(s.points)]))
      const d = window.__t1Duplique = { done: false, ids: g.docs.map(d => d.id), avant: empreinte(), empreinte }
      E.galerieOps.dupliquer(g.courant).then(() => { d.done = true }, err => { d.erreur = String(err); d.done = true })
    })
    await page.waitForFunction(() => window.__encre.galerie().occupe, null, { timeout: 4000 })
    const v = await lire()
    j.cas(`${width} · Galerie vraie duplication en attente`, 'occupe + commande pending + transaction native active', v, v.occupe && v.pending && v.requetes > 0)
    j.cas(`${width} · Galerie occupée interdit les deux portes`, 'deux boutons désactivés', v, protege(v))
    if (protege(v)) for (const bouton of [info, lien]) {
      const ancien = await bouton.evaluate(b => { const a = b.disabled; b.disabled = false; return a })
      try { const faux = await lire(); j.cas(`${width} · CP porte Galerie réactivée`, 'deux portes interdites pendant la duplication', faux, protege(faux), { contrePreuve: true }) }
      finally { await bouton.evaluate((b, a) => { b.disabled = a }, ancien) }
    }
    const box = await lien.boundingBox()
    if (!box) throw new Error('Galerie occupée : lien Aide hors layout')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    const panneaux = await page.evaluate(() => ({ galerie: window.__encre.galerie().ouvert, aide: document.getElementById('aide').classList.contains('ouvert'), occupe: window.__encre.galerie().occupe }))
    j.cas(`${width} · clic Aide pendant duplication ne superpose rien`, 'Galerie seule, toujours occupée', panneaux, panneaux.galerie && panneaux.occupe && !panneaux.aide)
  } finally { await page.evaluate(() => { window.__t1HoldGalerie.release(); delete window.__t1HoldGalerie }) }
  await page.waitForFunction(() => window.__t1Duplique.done, null, { timeout: 20000 })
  const fin = await page.evaluate(() => {
    const d = window.__t1Duplique, g = window.__encre.galerie()
    const v = { occupe: g.occupe, erreur: d.erreur ?? null, neufs: g.docs.filter(x => !d.ids.includes(x.id)).length, intact: d.avant === d.empreinte(), disabled: [...document.querySelectorAll('#galerie [data-ui-info],#galerie [data-ui-aide]')].map(b => b.disabled) }
    delete window.__t1Duplique; return v
  })
  j.cas(`${width} · Galerie après duplication rend les deux portes`, 'une copie réelle, source intacte, portes réactivées', fin, !fin.occupe && fin.erreur === null && fin.neufs === 1 && fin.intact && fin.disabled.length === 2 && fin.disabled.every(b => !b))
}

/** Refus du grain réellement issu des facettes, avant tout réglage. */
async function studioB2(page, j, width, height) {
  for (const outil of ['highlight', 'aerographe']) {
    await page.goto(BASE + '/?seed=1', {waitUntil:'load'}); await page.waitForFunction(() => window.__encre)
    if (outil === 'aerographe') { await ouvrirPreferences(page); await page.locator('#pref-experimental').check(); await page.keyboard.press('Escape') }
    const choisi = await page.evaluate(o => window.__encre.tools.choisirBrosse(o), outil)
    j.cas(`${width} · Studio brosse choisie`, true, choisi, choisi === true)
    if (!choisi) throw Error('Prémisse : brosse refusée')
    await ouvrirStudio(page)
    await page.locator('#studio-sections button').filter({hasText:/^Grain$/}).click()
    const f = await page.evaluate(() => window.__encre.tools.facets().grain)
    const trouves = await page.evaluate(raison => { const es = [...document.querySelectorAll('#studio-reglages .sous-libelle')].filter(e => e.title === raison && e.checkVisibility()); if(es.length === 1) es[0].setAttribute('data-prose-grain',''); return es.length }, f.raison)
    j.cas(`${width} · Studio refus présent`, 1, trouves, trouves === 1)
    if(trouves !== 1) throw Error('Prémisse : refus grain absent')
    const av = await alerteVisible(page, '[data-prose-grain]')
    j.cas(`${width} · Studio ${outil} refus réel`, 'grain inactif, cause et sortie visibles', {f,av}, !f.actif && f.raisonCourte.length > 0 && av.visible && (outil === 'highlight' ? /opaque.*remonte.*100/i.test(av.texte) : /doux.*choisis.*opaque/i.test(av.texte)))
    await signauxB1(page, j, 'Grain refusé', '[data-prose-grain]', width)
    await contrePreuveAlerte(page, j, 'Grain refusé', '[data-prose-grain]', width)
    await mesureSurete(page, j, 'studio-grain-'+outil, '#studio', width, height)
    await page.keyboard.press('Escape')
  }
}

/** Le catalogue du QuickMenu reste lisible par le contrôle, sans répéter la description. */
async function quickmenuB2(page, j, width) {
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
  await page.keyboard.press('q'); await page.waitForTimeout(80)
  const lireCatalogue = () => page.evaluate(() => {
    const choix = document.querySelector('#qm-choix')
    const actions = [...document.querySelectorAll('#qm-actions button')]
    const rows = actions.map((b) => ({ text: (b.textContent ?? '').trim(), title: b.title, description: b.getAttribute('aria-description') ?? '', label: b.getAttribute('aria-label'), id: b.dataset.action ?? '' }))
    const infoButton = choix?.querySelector('[data-ui-info]')
    return { count: actions.length, rows, info: Boolean(infoButton), root: Boolean(choix) }
  })
  const info = await lireCatalogue()
  const catalogueComplet = v => v.root && v.count > 10 && v.rows.every(r => r.id && r.text && !r.text.includes(' — ') && r.title && r.description === r.title && (r.label === null || r.label === r.text))
  j.cas(`${width} · QuickMenu catalogue`, 'nom visible conservé, description séparée du nom', info, catalogueComplet(info))
  const premier = page.locator('#qm-actions button').first()
  if (info.count > 0) {
    const description = await premier.getAttribute('aria-description')
    await premier.evaluate(e => e.removeAttribute('aria-description'))
    try { const faux = await lireCatalogue(); j.cas(`${width} · CP QuickMenu description retirée`, 'catalogue complet', faux, catalogueComplet(faux), {contrePreuve:true}) }
    finally { await premier.evaluate((e, v) => { if (v !== null) e.setAttribute('aria-description', v) }, description) }
  }
  const secteur = await page.locator('.qm-secteur').first().boundingBox()
  if (secteur === null) throw new Error('Prémisse : secteur QuickMenu absent')
  await page.mouse.move(secteur.x + secteur.width / 2, secteur.y + secteur.height / 2)
  await page.mouse.down(); await page.waitForTimeout(650); await page.mouse.up()
  await page.click('#qm-choix [data-ui-info]')
  const bulle = await page.evaluate(() => { const e = document.querySelector('#qm-bulle'); return { visible: e !== null && !e.hidden, texte: e?.textContent?.trim() ?? '' } })
  j.cas(`${width} · QuickMenu aide`, 'bulle courte visible', bulle, bulle.visible && bulle.texte.length > 0)
  await page.keyboard.press('Escape')
  const fin = await page.evaluate(() => ({ ouvert: document.querySelector('#qm-choix').classList.contains('ouvert'), bulle: !document.querySelector('#qm-bulle').hidden, expanded: document.querySelector('#qm-choix [data-ui-info]').getAttribute('aria-expanded') }))
  j.cas(`${width} · QuickMenu fermeture nettoie la bulle`, 'choix fermé, bulle masquée, expanded faux', fin, !fin.ouvert && !fin.bulle && fin.expanded === 'false')
}

/** L’original corrompu reste intact avant édition de la palette récupérée. */
async function couleursB2(page, j, width, height) {
  const ancien = await page.evaluate(() => ['encre-palettes-v2', 'encre-palette-v1'].map(k => [k, localStorage.getItem(k)]))
  try {
    for (const ancienne of [true, false]) {
      await page.evaluate(a => { localStorage.setItem('encre-palettes-v2', '{palettes illisibles'); if(a) localStorage.setItem('encre-palette-v1', JSON.stringify(['#123456','#abcdef'])); else localStorage.removeItem('encre-palette-v1') }, ancienne)
      await page.evaluate(() => localStorage.setItem('encre-couleur-fenetre-v1', JSON.stringify({ detache: false, x: 24, y: 24 })))
      await sceneSurete(page, 'palettes-corrompues'); await page.click('#btn-couleur')
      if (await page.locator('#couleur-fenetre .cf-barre button').isVisible()) await page.click('#couleur-fenetre .cf-barre button')
      await page.locator('#selecteur-couleur .cc-onglets button').nth(4).click()
      const av = await alerteVisible(page, '#selecteur-couleur .cc-alerte'), brut = await page.evaluate(() => localStorage.getItem('encre-palettes-v2'))
      const alertes = await page.locator('#selecteur-couleur .cc-alerte .ui-alerte[role="alert"]').count()
      j.cas(`${width} · Palettes illisibles ${ancienne?'ancienne':'défaut'} cause et sortie`, 'original intact, repli, remplacement et export annoncés', { av, brut, alertes }, brut === '{palettes illisibles' && av.visible && /illisibles/i.test(av.texte) && (ancienne ? /anciennes restaurées/i.test(av.texte) : /couleurs par défaut/i.test(av.texte) && !/anciennes restaurées/i.test(av.texte)) && /modifier.*remplace/i.test(av.texte) && /export/i.test(av.texte) && /original.*expor/i.test(await page.locator('#selecteur-couleur .cc-alerte').getAttribute('title') ?? '') && alertes === 1)
      await signauxB1(page, j, 'Palettes illisibles', '#selecteur-couleur .cc-alerte', width)
      await contrePreuveAlerte(page, j, 'Palettes illisibles', '#selecteur-couleur .cc-alerte', width)
      await mesureSurete(page, j, 'palettes-corrompues-'+(ancienne?'ancienne':'defaut'), '#palette', width, height)
      await page.locator('#selecteur-couleur .cc-pal-creer').click()
      await page.locator('#pal-menu button', { hasText: 'Créer une palette' }).click()
      await page.locator('#selecteur-couleur .pal-carte.fixe .pal-tete .nom').click()
      const activation = await page.evaluate(() => ({ brut: localStorage.getItem('encre-palettes-v2'), visible: getComputedStyle(document.querySelector('#selecteur-couleur .cc-alerte')).display !== 'none' }))
      let ecrit = false
      try { const v = JSON.parse(activation.brut); ecrit = v.v === 2 && Array.isArray(v.palettes) && typeof v.active === 'string' } catch {}
      j.cas(`${width} · activer une palette écrit le fichier v2`, 'sauvegardé avant extinction de l’alerte', { activation, ecrit }, ecrit && !activation.visible)
    }
    await page.keyboard.press('Escape'); await page.evaluate(() => window.__encre.texteOps.pretes()); await appuyerTexte(page)
    await page.evaluate(() => { window.__encre.texteOps.ouvrir(600,420); window.__encre.texteOps.taper('ABC') }); await page.click('#btn-couleur')
    const avant = await empreinteDocument(page), lien = page.locator('#cc-aide-lien')
    const cache = await lien.count() ? await lien.evaluate(e => e.hidden) : false
    if (await lien.count()) await lien.evaluate(e => e.click())
    const fin = await page.evaluate(() => ({ aide: document.getElementById('aide').classList.contains('ouvert'), texte: window.__encre.texte().composition?.texte }))
    j.cas(`${width} · Couleurs Aide préserve le texte actif`, 'porte cachée et refusée, ABC vivant, document intact', {cache,fin}, cache && !fin.aide && fin.texte === 'ABC' && await empreinteDocument(page) === avant)
    await page.keyboard.press('Escape')
    const info = page.locator('[aria-controls="cc-bulle"]')
    if (await info.count()) await info.click()
    const dispo = await lien.count() ? await lien.evaluate(e => !e.hidden) : false
    j.cas(`${width} · Couleurs Aide après fin de texte`, 'porte disponible sans refermer Couleurs', dispo, dispo)
  } finally { await page.evaluate(v => { for (const [k,s] of v) if (s === null) localStorage.removeItem(k); else localStorage.setItem(k,s) }, ancien) }
}

/** Glyphe réellement absent : avertir avant le posé sans changer le document. */
async function texteB2(page, j, width, height) {
  await sceneSurete(page, 'glyphes-absents')
  await page.evaluate(() => window.__encre.texteOps.pretes()); await appuyerTexte(page)
  const avant = await empreinteDocument(page)
  const porte = page.locator('[aria-controls="tx-bulle"]')
  j.cas(`${width} · Texte porte avant saisie`, 1, await porte.count(), await porte.count() === 1)
  if (await porte.count() === 1) {
    await porte.click(); await page.click('#tx-aide-lien'); await page.keyboard.press('Escape')
    const fin = await page.evaluate(() => ({ aide: document.getElementById('aide').classList.contains('ouvert'), composition: window.__encre.texte().composition }))
    j.cas(`${width} · Texte Aide Échap sans posé`, 'Aide fermée, aucune composition, document intact', fin, !fin.aide && fin.composition === null && await empreinteDocument(page) === avant)
    await appuyerTexte(page)
  }
  await page.evaluate(() => { window.__encre.texteOps.ouvrir(600, 420); window.__encre.texteOps.taper('A' + String.fromCodePoint(0x10ffff)) })
  const modele = await page.evaluate(() => window.__encre.texte()), av = await alerteVisible(page, '#tx-note')
  j.cas(`${width} · Texte glyphe absent avant posé`, 'U+10FFFF absent, importer annoncé, document inchangé', { ennuis: modele.ennuis, av }, modele.composition?.texte === 'A' + String.fromCodePoint(0x10ffff) && /absent/i.test(modele.ennuis ?? '') && av.visible && /absents.*importe.*(police|fonte)/i.test(av.texte) && await empreinteDocument(page) === avant)
  await signauxB1(page, j, 'Glyphe absent', '#tx-note', width)
  const lien = await page.locator('#tx-aide-lien').count() ? await page.locator('#tx-aide-lien').evaluate(e => e.hidden) : false
  j.cas(`${width} · Texte porte interdite en composition`, 'lien Aide caché, résumé disponible', lien, lien === true)
  await contrePreuveAlerte(page, j, 'Glyphe absent', '#tx-note', width)
  await mesureSurete(page, j, 'texte-glyphe', '#texte', width, height)
  await page.keyboard.press('Escape')
}

/** Guide réellement hors de portée après plongée décentrée. */
async function guidesB2(page, j, width, height) {
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
  await ouvrirGuides(page); await page.click('#gd-symetrie')
  await page.evaluate(() => { const c = window.__encre.camera; c.zoomAtDirect(900, 300, 1e20 / c.tzoom) })
  await attendre(page)
  const g = await page.evaluate(() => window.__encre.guides())
  j.cas(`${width} · Guides hors de portée réel`, 'hors=loin', g.horsDePortee, g.horsDePortee === 'loin')
  if (g.horsDePortee !== 'loin') throw new Error('Prémisse guide loin absente')
  const av = await alerteVisible(page, '#gd-note')
  j.cas(`${width} · Guides cause et sortie`, 'trop loin et rechoisis visibles', av, av.visible && /trop loin.*rechoisis/i.test(av.texte))
  await signauxB1(page, j, 'Guide hors de portée', '#gd-note', width)
  if (await page.locator('#gd-note .ui-alerte').count()) await contrePreuveAlerte(page, j, 'Guide hors de portée', '#gd-note', width)
  await mesureSurete(page, j, 'guide-loin', '#guides', width, height)
  await page.click('#gd-symetrie'); await attendre(page)
  const retour = await page.evaluate(() => ({ hors: window.__encre.guides().horsDePortee, alerte: document.querySelector('#gd-note .ui-alerte') !== null }))
  j.cas(`${width} · Guides rechoisis`, 'hors vide et alerte retirée', retour, retour.hors === '' && !retour.alerte)
}

/** Pertes réelles de correction, puis masque inversé ; mêmes signaux/CP que B1. */
async function ajustB2(page, cdp, j, width, height) {
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
  await selection(page); await page.click('#btn-sel-plus'); await page.click('#btn-sel-verrouiller')
  await choisirOutil(page, 'pinceau')
  await geste(cdp, segment(600, 300, 700, 320, 12), { type: 'pen' })
  const pose = await page.evaluate(async () => {
    const E = window.__encre, c = document.createElement('canvas'); c.width = c.height = 16
    c.getContext('2d').fillRect(0, 0, 16, 16)
    const r = await E.images.importer(c.toDataURL('image/png').split(',')[1], 'ajust-prose.png', 'image/png')
    if (!r.ok) return r
    const p = E.poserImage({ img: r.img, ox: 0, oy: 0 })
    const s = E.strokes.filter(s => !s.deleted)
    return { ok: p.ok, verrouilles: s.filter(s => s.locked).length, images: s.filter(s => s.forme === 'image').length, libres: s.filter(s => !s.locked && s.forme !== 'image').length }
  })
  const decor = pose.ok && pose.verrouilles === 1 && pose.images === 1 && pose.libres >= 1
  j.cas(`${width} · Ajustements décor réel`, '1 verrouillé + 1 image + encre libre', pose, decor)
  if (!decor) throw new Error('Prémisse calque mixte incomplète')
  const a = await page.evaluate(() => window.__encre.ajustOuvrir('hsb')); await attendre(page)
  const av = await alerteVisible(page, '#ajust-portee')
  // Depuis image-T8b-2, les PHOTOS sont ajustées (« 1 trait(s) · 1 photo(s) ») : ce
  // qui est ignoré, ce sont les verrouillés — et une photo à 8 opérations (plus bas).
  j.cas(`${width} · Ajustements exclusions avant Appliquer`, 'trait et photo ajustés, verrouillés ignorés, cause et sortie', { cible: a.cible, av }, av.visible && /1 trait\(s\) · 1 photo\(s\)/.test(av.texte) && /1.*verrouill.*ignor.*déverrouillez/i.test(av.texte))
  await signauxB1(page, j, 'Ajustements exclusions', '#ajust-portee', width)
  if (await page.locator('#ajust-portee .ui-alerte').count()) await contrePreuveAlerte(page, j, 'Ajustements exclusions', '#ajust-portee', width)
  await mesureSurete(page, j, 'ajust-exclusions', '#ajust-barre', width, height)
  // image-T8b-2 : une photo qui porte DÉJÀ 8 opérations (le plafond) est LAISSÉE,
  // et la barre la NOMME avec sa sortie (« Pixelliser »). Une seconde photo, de
  // contenu distinct (pas de dé-duplication), portée à 8 opérations par le crochet.
  const huit = await page.evaluate(async () => {
    const E = window.__encre
    E.ajustAnnuler()
    const c = document.createElement('canvas'); c.width = c.height = 16
    const g = c.getContext('2d'); g.fillStyle = '#c08030'; g.fillRect(0, 0, 16, 16)
    const r = await E.images.importer(c.toDataURL('image/png').split(',')[1], 'ajust-prose-8.png', 'image/png')
    if (!r.ok) return { ok: false, raison: r.raison }
    const p = E.poserImage({ img: r.img, ox: 40, oy: 0 })
    if (!p.ok) return p
    const im = E.strokes.filter(s => !s.deleted && s.forme === 'image').at(-1)
    E.ajustementsPhotos([im.id], Array.from({ length: 8 }, () => ({ g: 'inverser' })))
    return { ok: true, ops: E.strokes[im.id].ajustements?.length ?? 0 }
  })
  await page.evaluate(() => window.__encre.ajustOuvrir('hsb')); await attendre(page)
  const av8 = await alerteVisible(page, '#ajust-portee')
  j.cas(`${width} · Ajustements photo à 8 opérations laissée et nommée`, '8 ops · « 1 photo(s) à 8 ajustements laissée(s) · « Pixelliser » … »', { huit, av8 },
    huit.ok && huit.ops === 8 && av8.visible && /1 photo\(s\) à 8 ajustements laissée\(s\).*Pixelliser/.test(av8.texte))
  await page.evaluate(() => { const E = window.__encre; E.ajustAnnuler(); E.fxMasquePoser([{ pts: [0,0,0.5,40,0,0.5], r: 10 }]); E.ajustOuvrir('blur') })
  await page.click('#ajust-m-inverser'); await attendre(page)
  const m = await page.evaluate(() => window.__encre.ajust().masque)
  const masque = await alerteVisible(page, '#ajust-masque-info')
  j.cas(`${width} · Ajustements masque réel inversé`, '1 trait, inversion annoncée et sortie', { m, masque }, m.traits === 1 && m.inverse && masque.visible && /inversé.*inversez pour revenir/i.test(masque.texte))
  await signauxB1(page, j, 'Masque inversé', '#ajust-masque-info', width)
  const limites = await page.locator('#ajust-lecture').evaluate(root => ({
    lignes: [...root.querySelectorAll(':scope > *')].map(e => ({ texte: e.textContent.trim(), role: e.getAttribute('role'), alerte: e.classList.contains('ui-alerte') })),
  }))
  // Les deux lignes se reconnaissent à leur LIMITE, pas à leur préfixe : T5 a
  // retiré le jargon « Voie R », l'oracle de vocabulaire juge le mot.
  const neutres = limites.lignes.filter(l => /non rendu en vue dense|grain visible à fort zoom/.test(l.texte))
  j.cas(`${width} · Limites voie R sans fausse alerte`, 'deux notes de limite, sans ⚠ ni role alert', limites, neutres.length === 2 && neutres.every(l => !l.texte.startsWith('⚠') && !l.alerte && l.role !== 'alert') && /vue dense/.test(neutres[0].texte) && /fort zoom/.test(neutres[1].texte))
  await mesureSurete(page, j, 'ajust-masque', '#ajust-barre', width, height)
}

/** Contrats de la sélection : source réelle, alerte avant Appliquer, portes réutilisées. */

async function portesAideActives(page, j, width) {
  const portes = [
    // L'écran des guides (étude UI 4 § 4.1) REFUSE de s'ouvrir sous un bloc de texte en saisie (`refusEcran`).
    { nom: 'Guides', ouvrir: async () => ouvrirGuides(page), info: '#guides [aria-controls="gd-bulle"]', refusSousTexte: /Terminez votre bloc de texte/ },
    // TP2 : la gestion des Repères n'a plus de ⓘ ; leur porte d'Aide est la rangée « Repères » d'Actions › Aide.
    TP2
      ? { nom: 'Repères', ouvrir: async () => { await page.click('#btn-actions'); await page.click('#hub-tab-aide') }, lien: '#hub-vue-aide [data-ui-aide="aide-reperes"]' }
      : { nom: 'Repères', ouvrir: async () => ouvrirReperes(page), info: '#reperes [aria-controls="rep-bulle"]' },
    { nom: 'Sélection', ouvrir: async () => { await page.click('#btn-selection'); await page.click('#btn-sel-reglages') }, info: '#sel-reglages [aria-controls="sel-halo-bulle"]' },
    { nom: 'Ajustements', ouvrir: async () => page.click('#btn-ajust'), info: '#ajust [aria-controls="aj-menu-bulle"]' },
  ]
  for (const mode of ['texte', 'ajustement']) {
    await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
    if (mode === 'texte') await page.evaluate(() => { window.__encre.texteOps.ouvrir(450, 420); window.__encre.texteOps.taper('preuve') })
    else await page.evaluate(() => window.__encre.ajustOuvrir('hsb'))
    for (const porte of portes) {
      try {
        const avant = await page.evaluate(() => ({ strokes: window.__encre.strokes.length, texte: window.__encre.texte().composition?.texte ?? '', ajust: JSON.stringify({ actif: window.__encre.ajust().actif, effet: window.__encre.ajust().effet, reglage: window.__encre.ajust().reglage }) }))
        if (mode === 'texte' && porte.refusSousTexte !== undefined) {
          // Le refus EST la porte : écran fermé, refus dit, bloc intact ; Actions, resté ouvert, se referme par sa clé.
          await porte.ouvrir()
          const r = await page.evaluate(() => ({ ouvert: document.getElementById('guides').classList.contains('ouvert'), toast: document.getElementById('toast').textContent, actif: window.__encre.texte().actif, texte: window.__encre.texte().composition?.texte ?? '' }))
          if (await page.evaluate(() => document.getElementById('actions').classList.contains('ouvert'))) await page.click('#btn-actions')
          j.cas(`${width} · Porte ${porte.nom} sous texte : refus dit, bloc intact`, 'écran fermé · refus au toast · bloc en saisie inchangé', r, !r.ouvert && porte.refusSousTexte.test(r.toast) && r.actif && r.texte === avant.texte)
          continue
        }
        if (porte.lien !== undefined) {
          // Une porte SANS bulle (une rangée d'Aide) : sous l'ajustement modal,
          // son vrai listener déclenché comme une entrée périmée ; sous le
          // texte, le panneau ouvert puis la rangée.
          if (mode !== 'ajustement') await porte.ouvrir()
          await page.locator(porte.lien).evaluate(e => e.click())
        } else if (mode === 'ajustement') {
          // Ajustements est modal : ses portes d'Aide sont masquées tant que
          // l'effet vit. On déclenche le vrai listener de la porte masquée,
          // comme une entrée périmée de la bulle, pour couvrir le callback.
          await page.evaluate(sel => {
            const info = document.querySelector(sel)
            const id = info?.getAttribute('aria-controls')
            info?.click()
            document.querySelector(`#${id} [data-ui-aide]`)?.click()
          }, porte.info)
        } else {
          await porte.ouvrir(); await page.locator(porte.info).click()
          const bulle = porte.info.replace('[aria-controls="', '#').replace('"]', '')
          await page.locator(bulle + ' [data-ui-aide]').evaluate(e => e.click())
        }
        const etat = await page.evaluate(() => ({
          aide: document.getElementById('aide').classList.contains('ouvert'),
          actif: window.__encre.texte().actif || window.__encre.ajust().actif,
          composition: window.__encre.texte().actif,
          effet: window.__encre.ajust().actif,
          texte: window.__encre.texte().composition?.texte ?? '',
          strokes: window.__encre.strokes.length,
          ajust: JSON.stringify({ actif: window.__encre.ajust().actif, effet: window.__encre.ajust().effet, reglage: window.__encre.ajust().reglage }),
          toast: document.getElementById('toast').textContent,
        }))
        const actifAttendu = mode === 'texte' ? etat.composition : etat.effet
        const toastAttendu = mode === 'texte' ? /Posez ou annulez le texte/.test(etat.toast) : /Appliquez ou annulez le réglage/.test(etat.toast)
        j.cas(`${width} · Porte Aide ${porte.nom} sous ${mode}`, 'Aide fermée, état actif et document inchangés', { avant, etat }, !etat.aide && actifAttendu && toastAttendu && etat.strokes === avant.strokes && etat.texte === avant.texte && etat.ajust === avant.ajust && (mode !== 'texte' || etat.texte === 'preuve'))
      } catch (e) {
        j.cas(`${width} · Porte Aide ${porte.nom} sous ${mode} prémisse`, 'bulle et lien d’Aide atteints', String(e).split('\n')[0], false)
      }
    }
  }
}

/** T3b, leçon 209 : Échap dans un menu ne ferme QUE le menu, sous CHAQUE état
 * qui prend Échap ailleurs — un texte en cours (sa capture le pose) et une
 * sélection vivante (la chaîne d'Échap de main.ts la quitterait). Le menu
 * garde aussi ses flèches et son Entrée : le choix arrive au `<select>`, et
 * l'état actif n'a pas bougé. */
async function menusSousEtats(page, j, width) {
  for (const mode of ['texte', 'selection']) {
    try {
      await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
      if (mode === 'texte') await page.evaluate(() => { window.__encre.texteOps.ouvrir(450, 420); window.__encre.texteOps.taper('preuve') })
      else { await page.click('#btn-selection'); await page.keyboard.press('Meta+a'); await frame(page, 2) }
      const lire = () => page.evaluate(() => ({
        format: document.getElementById('exp-format').value,
        liste: document.querySelector('.ui-menu-liste[role="listbox"]:not([hidden])') !== null,
        panneau: document.getElementById('actions').classList.contains('ouvert'),
        texte: window.__encre.texte().actif ? window.__encre.texte().composition?.texte ?? '' : null,
        selection: window.__encre.selectionIds().length,
        strokes: window.__encre.strokes.length,
      }))
      const avant = await lire()
      const premisse = mode === 'texte' ? avant.texte === 'preuve' : avant.selection > 0
      if (!premisse) throw new Error(`état ${mode} non établi : ${JSON.stringify(avant)}`)
      await page.click('#btn-actions')
      const menu = page.locator('#exp-format-menu')
      if (!(await menu.count())) throw new Error('menu Format absent')
      await menu.click(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); await frame(page, 2)
      const echap = await lire()
      j.cas(`${width} · menu sous ${mode} : Échap`, 'menu fermé ; valeur, panneau et état actif intacts', { avant, echap },
        !echap.liste && echap.panneau && echap.format === avant.format && echap.texte === avant.texte && echap.selection === avant.selection && echap.strokes === avant.strokes)
      await menu.click(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await frame(page, 2)
      const choix = await lire()
      j.cas(`${width} · menu sous ${mode} : ↓ + Entrée`, 'le format change, l’état actif reste', { avant, choix },
        !choix.liste && choix.panneau && choix.format !== avant.format && choix.texte === avant.texte && choix.selection === avant.selection && choix.strokes === avant.strokes)
      await menu.click(); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); await frame(page, 2)
      const retour = await lire()
      j.cas(`${width} · menu sous ${mode} : retour`, avant.format, retour.format, retour.format === avant.format && retour.texte === avant.texte)
      if (mode === 'texte') {
        // CONTRE-PREUVE : une liste qui ne se dit plus `listbox` n'est plus un
        // champ (champs.ts) — la capture du texte lui prend Échap et pose le
        // bloc. Le cas doit tomber ; la page est rechargée ensuite.
        await menu.click(); await page.evaluate(() => document.querySelector('.ui-menu-liste[role="listbox"]:not([hidden])')?.setAttribute('role', 'presentation'))
        await page.keyboard.press('Escape'); await frame(page, 2)
        const vole = await lire()
        j.cas(`${width} · CP menu sous texte : liste hors champ`, 'Échap volé par le texte', vole, vole.texte === avant.texte, { contrePreuve: true })
      }
    } catch (e) {
      j.cas(`${width} · menu sous ${mode} prémisse`, 'état actif établi, menu Format atteint', String(e).split('\n')[0], false)
    }
  }
  // Page neuve : la sélection et le panneau ne fuient pas vers les contrats suivants.
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
}

async function selectionB2(page, j, width) {
  for (const nom of ['selection-reglages', 'selection-simplifier']) {
    if (filtre && !filtre.includes(nom)) continue
    const c = cases.find(c => c.name === nom)
    await page.goto(BASE + '/?seed=1', { waitUntil: 'load' })
    await page.waitForFunction(() => window.__encre)
    await c.setup(page); await attendre(page)
    const ids = await page.evaluate(() => window.__encre.selectionIds())
    j.cas(`${width} · ${nom} vraie sélection`, 'au moins un trait', ids.length, ids.length > 0)
    const bouton = page.locator(c.root + ' [data-ui-info]')
    const present = await bouton.count() === 1
    j.cas(`${width} · ${nom} porte ⓘ`, 1, await bouton.count(), present)
    if (!present) continue // Le KO de prémisse reste rouge ; aucun faux contrat dépendant.
    const id = await bouton.getAttribute('aria-controls')
    await bouton.click()
    j.cas(`${width} · ${nom} résumé`, 'bulle visible', await page.locator('#' + id).isVisible(), await page.locator('#' + id).isVisible())
    await page.keyboard.press('Escape')
    // Échap vide déjà la sélection sur HEAD ; ⌘A la recrée sans basculer l’outil.
    await page.keyboard.press('Meta+a')
    await page.click(nom === 'selection-reglages' ? '#btn-sel-reglages' : '#btn-sel-plus')
    if (nom === 'selection-simplifier') await page.click('#btn-sel-simplifier')
    await attendre(page)
    j.cas(`${width} · ${nom} sortie referme la bulle`, 'hidden et aria-expanded=false', await bouton.getAttribute('aria-expanded'), await bouton.getAttribute('aria-expanded') === 'false' && !await page.locator('#' + id).isVisible())
    await bouton.click()
    const lien = page.locator('#' + id + ' [data-ui-aide]')
    const cible = await lien.getAttribute('data-ui-aide')
    await page.keyboard.press('Tab')
    const focalise = await lien.evaluate(e => e === document.activeElement)
    j.cas(`${width} · ${nom} Tab atteint le détail`, 'focus clavier sur le lien', focalise, focalise)
    await page.keyboard.press('Enter')
    const v = await page.evaluate(cible => ({ aide: document.getElementById('aide').classList.contains('ouvert'), focus: document.activeElement?.id, ids: window.__encre.selectionIds() }), cible)
    j.cas(`${width} · ${nom} détail au clavier`, 'Aide focalisée, sélection intacte', v, v.aide && v.focus === cible && JSON.stringify(v.ids) === JSON.stringify(ids))
  }
  if (filtre && !filtre.includes('selection-simplifier')) return
  await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre)
  await cases.find(c => c.name === 'selection-simplifier').setup(page); await attendre(page)
  const sel = '#sel-simp-lecture .ui-alerte'
  async function signal() {
    const v = await page.evaluate(lireAlerte, sel)
    const couleurs = await page.evaluate(sel => {
      const e = document.querySelector(sel); if (!e) return {}
      const p = document.createElement('span'); p.style.color = 'var(--alerte)'; e.appendChild(p)
      const c = { couleur: getComputedStyle(e).color, attendue: getComputedStyle(p).color, live: e.parentElement.getAttribute('aria-live') }; p.remove(); return c
    }, sel)
    return { ...v, ...couleurs }
  }
  const protege = v => v.visible && v.texte.includes('⚠') && /Sans aperçu/.test(v.texte) && /⌘Z/.test(v.texte) && v.role === 'alert' && v.live === 'polite' && v.couleur === v.attendue
  let v = await signal()
  j.cas(`${width} · Simplifier limite avant validation`, 'sans aperçu, retour ⌘Z, signal visible', v, protege(v))
  if (protege(v)) for (const mode of ['hidden', 'role', 'couleur']) {
    const avant = await page.locator(sel).evaluate((e, mode) => { const r = { hidden: e.hidden, role: e.getAttribute('role'), style: e.getAttribute('style') }; if (mode === 'hidden') e.hidden = true; if (mode === 'role') e.removeAttribute('role'); if (mode === 'couleur') e.style.color = 'rgb(1, 2, 3)'; return r }, mode)
    try { v = await signal(); j.cas(`${width} · CP Simplifier ${mode}`, 'même limite encore visible', v, protege(v), { contrePreuve: true }) }
    finally { await page.locator(sel).evaluate((e, v) => { e.hidden = v.hidden; for (const [n, x] of [['role', v.role], ['style', v.style]]) if (x === null) e.removeAttribute(n); else e.setAttribute(n, x) }, avant) }
  }
}

const filtre = process.env.ONLY ? process.env.ONLY.split(',') : null
const PANNEAU_SEUL = process.env.ENCRE_PROSE_CONTROLES === 'panneau'
const PERTE_GRAPH_ONLY = process.env.ENCRE_PROSE_CONTROLES === 'perte-graphique'
if (PANNEAU_SEUL && !filtre?.length) throw new Error('Mode panneau : ONLY doit nommer une surface')
const B2_LIVRES = new Set(['selection-barre', 'selection-avec-trait', 'selection-reglages', 'selection-plus', 'selection-simplifier', 'transformation', 'ajust-menu', 'ajust-actif-hsb', 'ajust-actif-curves', 'ajust-actif-gradient', 'ajust-actif-noise', 'ajust-actif-bloom', 'reperes-vide', 'reperes-40', 'guides-aucun', 'guides-symetrie', 'guides-grille', 'guides-iso', 'guides-points', 'guides-perspective', 'guides-texte160', 'texte', 'texte-composition', 'quickmenu', 'quickmenu-choix', ...cases.filter(c => c.name.startsWith('studio-')).map(c => c.name), ...cases.filter(c => c.name.startsWith('couleurs-')).map(c => c.name)])
const COLLISIONS_SEULES = process.env.ENCRE_PROSE_CONTROLES === 'collisions'
const SURETE_SEULE = process.env.ENCRE_PROSE_CONTROLES === 'surete'
if (SURETE_SEULE && !['b1', 'b'].includes(ETAPE)) throw new Error('Les témoins actifs de sûreté se jouent avec ENCRE_PROSE_ETAPE=b')
const selected = PERTE_GRAPH_ONLY || COLLISIONS_SEULES || SURETE_SEULE ? [] : cases.filter((c) => (ETAPE !== 'b1' || ['actions-partager', 'actions-info', 'actions-aide', 'aide', 'galerie', 'galerie-16', 'partager-reference', 'partager-export', 'partager-jpeg', 'partager-rejeu', 'partager-document'].includes(c.name)) && (ETAPE !== 'a' || c.name === 'actions-prefs' || c.name === 'prefs-variantes' || c.name.startsWith('prefs-')) && (!filtre || filtre.includes(c.name)))

if (PANNEAU_SEUL && !selected.length) throw new Error('Mode panneau : aucune surface retenue')

const bilan = await jouer(`PROSE T1${ETAPE}${PANNEAU_SEUL ? ' PARTIEL · ' + filtre.join(',') : ''} — phrases, Préférences, sûreté`, async (j) => {
  const jB2 = { ...j, cas: (nom, ...args) => j.cas(`${nom} · T1b-2 livré`, ...args) }
  for (const [width, height] of tailles) {
    const { page, cdp, erreurs, fermer } = await ouvrir({ base: BASE, query: '?seed=1', w: width, h: height, ...(['b1', 'b'].includes(ETAPE) ? { init: instrumentSurete } : {}) })
    page.setDefaultTimeout(4000)
    let contrePreuveInfoFaite = false
    const etatControles = { contrePreuveFaite: false }
    const etatMenus = { contrePreuveFaite: false, vus: false }
    const etatTypo = { contrePreuveFaite: false }
    try {
      // Chaque surface commence avec ses valeurs d'usine ; l'IndexedDB est
      // celle du contexte temporaire, jamais celle du navigateur de Reda.
      for (const c of selected) {
        const row = { case: c.name, width, height, tranche: ETAPE === 'b' && !B2_LIVRES.has(c.name) && !['actions-partager', 'actions-info', 'actions-aide', 'aide', 'galerie', 'galerie-16', 'partager-reference', 'partager-export', 'partager-jpeg', 'partager-rejeu', 'partager-document', 'actions-prefs', 'prefs-variantes'].includes(c.name) && !c.name.startsWith('prefs-') ? 'T1b-2 livré' : 'T1b-1 ou T1a livré' }
        try {
          await page.goto(BASE + '/' + (c.seed === false ? '' : '?seed=1'), { waitUntil: 'load' })
          await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
          await page.keyboard.up('q')
          await c.setup(page); await attendre(page)
          // TL : les réglages de la bibliothèque de brosses sont RANGÉS sous
          // « Réglages » (repliés) — dépliés ici, ils restent jugés comme avant
          // (curseurs, valeurs, typographie) ; sans effet avant la TL.
          if (c.root === '#brosses' && await page.evaluate(() => document.getElementById('bib-reglages-btn')?.getAttribute('aria-expanded') === 'false')) {
            await page.click('#bib-reglages-btn'); await attendre(page)
          }
          const infosVisibles = await mesurerInfos(page)
          if (infosVisibles.length) {
            j.cas(`${width}×${height} · ⓘ compacts et transparents · ${c.name}`, 'même taille ≤32×32, fond transparent', infosVisibles, infosConformes(infosVisibles))
            if (!contrePreuveInfoFaite) {
              const injection = await page.evaluate(() => {
                const e = [...document.querySelectorAll('.ui-info')].find(x => x.getClientRects().length)
                if (!e) return null
                const avant = e.getAttribute('style')
                e.style.setProperty('flex', '1', 'important')
                e.style.setProperty('background', 'rgb(31, 91, 214)', 'important')
                const s = getComputedStyle(e), r = e.getBoundingClientRect()
                const bg = s.backgroundColor, flex = s.flexGrow, w = r.width, h = r.height
                const tombe = bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent'
                if (avant === null) e.removeAttribute('style'); else e.setAttribute('style', avant)
                return { tombe, bg, flex, w, h }
              })
              j.cas(`${width}×${height} · contre-preuve ⓘ étiré en bleu`, 'le contrat rejette flex:1 + accent', injection, !injection || infosConformes([injection]), { contrePreuve: true })
              contrePreuveInfoFaite = true
            }
          }
          if (c.asc) {
            row.ascenseurs = await page.evaluate((sel) => [...document.querySelector(sel).querySelectorAll('*'), document.querySelector(sel)].filter((e) => e.getClientRects().length && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).length, c.root)
            if (row.ascenseurs < 1) throw new Error('décor incomplet : aucun ascenseur interne attendu')
          }
          Object.assign(row, await page.evaluate(snapshot, { name: c.name, root: c.root }))
          row.allowedHelp = c.root === '#aide'
          row.tranche = ETAPE === 'b' && !B2_LIVRES.has(c.name) && !['actions-partager', 'actions-info', 'actions-aide', 'aide', 'galerie', 'galerie-16', 'partager-reference', 'partager-export', 'partager-jpeg', 'partager-rejeu', 'partager-document', 'actions-prefs', 'prefs-variantes'].includes(c.name) && !c.name.startsWith('prefs-') ? 'T1b-2 livré' : 'T1b-1 ou T1a livré'
          row.red = row.violations > 0 && !row.allowedHelp
          j.cas(`${width}×${height} · ${c.name}${row.tranche === 'T1b-2 livré' ? ' · T1b-2 livré' : ''}`, '0 phrase >8 mots hors Aide', { chars: row.chars, violations: row.violations, fautes: row.blocks.filter((b) => b.fail) }, !row.red)
          await vocabulaireSurface(page, j, c.name, c.root, `${width}×${height}`)
          if (c.name === 'couleurs-disc') await contrePreuveVocabulaire(page, j, c.root, `${width}×${height}`)
          await typographieSurface(page, j, c.name, c.root, `${width}×${height}`, etatTypo)
          await capture(page, c.name, width, height)
          // Après la capture : l'oracle des contrôles BOUGE les curseurs.
          await controlesSurface(page, j, c.name, c.root, `${width}×${height}`, etatControles)
          await menusSurface(page, j, c.name, c.root, `${width}×${height}`, etatMenus)
        } catch (e) {
          row.error = String(e).split('\n')[0]
          j.cas(`${width}×${height} · ${c.name}${row.tranche === 'T1b-2 livré' ? ' · T1b-2 livré' : ''} prémisse`, 'surface réellement ouverte', row.error, false)
        }
        records.push(row)
        writeFileSync(join(OUT, 'mesures.json'), JSON.stringify({ BASE, etape: ETAPE, records }, null, 2))
      }
      await page.goto(BASE + '/?seed=1', { waitUntil: 'load' }); await page.waitForFunction(() => window.__encre, null, { timeout: 20000 })
      const tousContrats = [
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('quickmenu'))) ? [['quickmenu T1b-2', () => quickmenuB2(page, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('studio-'))) ? [['studio T1b-2', () => studioB2(page, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('couleurs-'))) ? [['couleurs T1b-2', () => couleursB2(page, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('texte'))) ? [['texte T1b-2', () => texteB2(page, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('guides-'))) ? [['guides T1b-2', () => guidesB2(page, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('ajust-'))) ? [['ajustements T1b-2', () => ajustB2(page, cdp, j, width, height)]] : []),
        ...(ETAPE === 'b' && (!filtre || filtre.some(n => n.startsWith('selection-'))) ? [['sélection T1b-2', () => selectionB2(page, j, width)]] : []),
        ...(ETAPE === 'b' ? [['portes Aide sous états actifs', () => portesAideActives(page, j, width)]] : []),
        ...(ETAPE === 'b' && !PANNEAU_SEUL ? [['menus sous états actifs', () => menusSousEtats(page, j, width)]] : []),
        ...(!SURETE_SEULE ? [
          ['contre-preuves', () => contrePreuves(page, j, width)],
          ...(!COLLISIONS_SEULES && !PANNEAU_SEUL ? [
          ['structure', () => prefsStructure(page, j, width, height)],
          ['alignement', () => prefsAlignement(page, j, width)],
          ['modèles', () => prefsModeles(page, j, width)],
          ['bulles', () => bulles(page, j, width)],
          ['repos et trait', () => reposEtTrait(page, cdp, j, width)],
          ] : []),
          ...(!PANNEAU_SEUL ? [['collisions clavier', () => collisionsClavier(page, j, width)]] : []),
        ] : []),
        ...(['b1', 'b'].includes(ETAPE) && !COLLISIONS_SEULES && !PANNEAU_SEUL ? [
          ['portes Aide T1b-1', () => bullesB1(page, j, width, height)],
          ['.encre et corbeille', () => encreB1(page, cdp, j, width, height)],
          ['Galerie occupée', () => galerieOccupee(page, j, width)],
          ['pertes export et rejeu', () => pertesExportEtRejeu(page, cdp, j, width, height)],
          ...(ETAPE === 'b' ? [
          ['T1b-2 livré · palettes et glyphes', () => palettesEtGlyphes(page, jB2, width, height)],
          ['T1b-2 livré · lecture seule et connexion morte', () => sauvegardeLectureSeule(page, cdp, jB2, width, height)],
          ['T1b-2 livré · contexte et transaction', () => perteGraphique(page, cdp, jB2, width, height)],
          ] : []),
          ['Galerie et stockage', () => galerieSurete(page, j, width, height)],
        ] : []),
      ]
      const contrats = PERTE_GRAPH_ONLY
        ? [['contexte et transaction ciblés', () => perteGraphique(page, cdp, jB2, width, height)]]
        : tousContrats
      for (const [nom, jouerContrat] of contrats) {
        try { await jouerContrat() }
        catch (e) { if (PANNEAU_SEUL) console.error(e); j.cas(`${width} · ${nom} prémisse`, 'tous les contrôles réellement atteints', String(e).split('\n')[0], false) }
      }
      if (selected.length && !etatControles.contrePreuveFaite) j.cas(`${width} · prémisse CP contrôles`, 'une surface à curseur valué ET interrupteur conformes', 'aucune', false)
      if (selected.length && !etatTypo.contrePreuveFaite) j.cas(`${width} · prémisse CP typographie`, 'une surface conforme à libellé de rangée', 'aucune', false)
      if (etatMenus.vus && !etatMenus.contrePreuveFaite) j.cas(`${width} · prémisse CP menus`, 'un menu conforme sur une surface jugée', 'aucun', false)
      j.cas(`${width} · erreurs console`, 0, erreurs, erreurs.length === 0)
    } finally { await fermer() }
  }
})
writeFileSync(join(OUT, 'bilan.json'), JSON.stringify({ BASE, etape: ETAPE, mode: PANNEAU_SEUL ? 'panneau-partiel' : 'contrats', filtre, couvertureEtapeComplete: !PANNEAU_SEUL && !filtre && !COLLISIONS_SEULES && !SURETE_SEULE, ...bilan, records }, null, 2))
