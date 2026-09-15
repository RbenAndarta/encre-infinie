#!/usr/bin/env node
// Décode les captures d'écran jointes par Reda dans le pupitre (collection `captures` de la base
// de l'artifact) en fichiers JPEG lisibles par l'outil Read.
//
// 1. Outil Artifact : action read_db, db_op list, collection captures, out_dir <dossier>
//    → un JSON par capture dans <dossier>/captures/<id>.json ({cat, cible, data, w, h, octets, quand}).
// 2. node docs/pupitre-captures.cjs <dossier>/captures <sortie>
//    → <sortie>/<id>.jpg + une ligne par image (cible, taille, date). Puis Read sur chaque .jpg.
const fs = require('fs'), path = require('path');
const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('usage : node docs/pupitre-captures.cjs <dossier des .json> <dossier de sortie>'); process.exit(1); }
fs.mkdirSync(dst, { recursive: true });
const fichiers = fs.readdirSync(src).filter(f => f.endsWith('.json')).sort();
for (const f of fichiers) {
  const j = JSON.parse(fs.readFileSync(path.join(src, f), 'utf8'));
  const d = j.data || j.fields?.data || '';
  const m = /^data:image\/(\w+);base64,(.*)$/s.exec(d);
  if (!m) { console.log(`${f} : pas d'image`); continue; }
  const out = path.join(dst, f.replace(/\.json$/, '.' + (m[1] === 'jpeg' ? 'jpg' : m[1])));
  fs.writeFileSync(out, Buffer.from(m[2], 'base64'));
  console.log(`${j.cat || '?'} ${j.cible || '?'} · ${j.w}×${j.h} · ${j.quand || ''} → ${out}`);
}
if (!fichiers.length) console.log('aucune capture');
