// Générateur : docs/dossier-de-gate-global.md → pupitre HTML à cases cochables.
// Zéro dépendance. Cases : `- [ ]` du md, lignes de tables, sections h2/h3.
// Persistance localStorage, IDs = hash du texte normalisé + slug de section.
import { readFileSync, writeFileSync } from 'node:fs'

const SRC = '/Users/redabenlaid/Bureau - MacBook Air de Reda/endless paper/docs/dossier-de-gate-global.md'
const OUT = process.argv[2] || 'pupitre-de-gate.html'
const md = readFileSync(SRC, 'utf8')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// inline : code, gras, italique simple, liens — dans cet ordre (code d'abord).
function inline(s) {
  let out = ''
  const parts = s.split(/(`[^`]+`)/)
  for (const p of parts) {
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) { out += '<code>' + esc(p.slice(1, -1)) + '</code>'; continue }
    let t = esc(p)
    t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    t = t.replace(/(^|[\s(«—])\*([^*\n]+)\*(?=[\s).,;:»—!?]|$)/g, '$1<em>$2</em>')
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
    out += t
  }
  return out
}
function hash(s) { let h = 5381; for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36) }
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

const lines = md.split('\n')
let html = []
let curSlug = 'racine'
let openDetails = 0
let i = 0
const cb = (id, label, extra = '') => `<label class="cb${extra}"><input type="checkbox" data-k="${id}"><span class="box" aria-hidden="true"></span><span class="lb">${label}</span></label>`

function closeDetails(toLevel) {
  while (openDetails >= toLevel && openDetails > 0) { html.push('</div></details>'); openDetails-- }
}
while (i < lines.length) {
  const L = lines[i]
  // table ?
  if (L.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1])) {
    const heads = L.split('|').slice(1, -1).map((c) => c.trim())
    i += 2
    const rows = []
    while (i < lines.length && lines[i].startsWith('|')) { rows.push(lines[i].split('|').slice(1, -1).map((c) => c.trim())); i++ }
    html.push('<div class="tw"><table><thead><tr><th class="ck"></th>' + heads.map((h) => `<th>${inline(h)}</th>`).join('') + '</tr></thead><tbody>')
    for (const r of rows) {
      const id = 'r:' + curSlug + ':' + hash(r.join('|').slice(0, 120))
      html.push(`<tr data-row><td class="ck"><label class="cb tcb"><input type="checkbox" data-k="${id}"><span class="box"></span></label></td>` + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>')
    }
    html.push('</tbody></table></div>')
    continue
  }
  // headings
  let m
  if ((m = L.match(/^# (.*)/))) { html.push(`<h1>${inline(m[1])}</h1>`); i++; continue }
  if ((m = L.match(/^## (.*)/))) {
    closeDetails(1)
    curSlug = slug(m[1])
    const id = 'h2:' + curSlug
    html.push(`<details open data-sec><summary><span class="sect">${inline(m[1])}</span><span class="scount" data-count></span>${cb(id, 'section faite', ' hcb')}</summary><div class="body">`)
    openDetails = 1
    i++; continue
  }
  if ((m = L.match(/^### (.*)/))) {
    curSlug = slug(m[1])
    const id = 'h3:' + curSlug
    html.push(`<h3><span>${inline(m[1])}</span>${cb(id, 'fait', ' hcb')}</h3>`)
    i++; continue
  }
  if (/^---\s*$/.test(L)) { html.push('<hr>'); i++; continue }
  // listes (avec cases md)
  if (/^\s*- /.test(L)) {
    html.push('<ul>')
    while (i < lines.length && (/^\s*- /.test(lines[i]) || /^\s{2,}\S/.test(lines[i]))) {
      // item potentiellement multi-lignes (continuation indentée)
      let item = lines[i].replace(/^\s*- /, '')
      i++
      while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*- /.test(lines[i])) { item += ' ' + lines[i].trim(); i++ }
      const box = item.match(/^\[( |x)\]\s*(.*)$/s)
      if (box) {
        const id = 'c:' + curSlug + ':' + hash(box[2].slice(0, 120))
        html.push(`<li class="task">${cb(id, inline(box[2]))}</li>`)
      } else html.push(`<li>${inline(item)}</li>`)
    }
    html.push('</ul>')
    continue
  }
  if (/^\s*$/.test(L)) { i++; continue }
  // paragraphe (fusionne les lignes contiguës)
  let p = L
  i++
  while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#|\||- |---)/.test(lines[i]) && !/^\s*- /.test(lines[i])) { p += ' ' + lines[i]; i++ }
  const warn = /^⚠️|^\*\*⚠️/.test(p.trim()) ? ' class="warn"' : ''
  html.push(`<p${warn}>${inline(p)}</p>`)
}
closeDetails(1)

const page = `<title>Pupitre de gate</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{
  --bg:#F5F2EA; --surface:#FFFFFF; --ink:#26221B; --muted:#6E675C; --line:#DED8CB;
  --accent:#3B6FD4; --done:#4E7A44; --warn-bg:#F3E8D2; --warn-ink:#6B5220;
  --code-bg:#ECE7DC; --head:#26221B; --row-done:#EDEAE0;
}
:root:not([data-theme="light"]){ --x:0 }
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --bg:#14120F; --surface:#1D1A15; --ink:#E9E4D9; --muted:#9A9184; --line:#332E26;
    --accent:#6FA0F2; --done:#7FB069; --warn-bg:#2A2314; --warn-ink:#D9B96A;
    --code-bg:#26221B; --head:#F3EFE6; --row-done:#181510;
  }
}
:root[data-theme="dark"]{
  --bg:#14120F; --surface:#1D1A15; --ink:#E9E4D9; --muted:#9A9184; --line:#332E26;
  --accent:#6FA0F2; --done:#7FB069; --warn-bg:#2A2314; --warn-ink:#D9B96A;
  --code-bg:#26221B; --head:#F3EFE6; --row-done:#181510;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Avenir Next",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.wrap{max-width:76ch;margin:0 auto;padding:0 20px 96px}
header{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 20px}
.hrow{max-width:76ch;margin:0 auto;display:flex;align-items:baseline;gap:14px;flex-wrap:wrap}
.hrow h2{margin:0;font-size:17px;font-weight:600;letter-spacing:.01em;color:var(--head)}
.hrow .pct{font-variant-numeric:tabular-nums;color:var(--accent);font-weight:600}
.hrow .sub{color:var(--muted);font-size:13px}
.bar{max-width:76ch;margin:8px auto 0;height:4px;background:var(--line);border-radius:2px;overflow:hidden}
.bar i{display:block;height:100%;width:0%;background:var(--done);transition:width .25s}
h1{font-size:30px;line-height:1.2;text-wrap:balance;font-weight:700;letter-spacing:-.01em;margin:34px 0 6px;color:var(--head)}
h3{display:flex;align-items:baseline;gap:12px;justify-content:space-between;font-size:17px;margin:26px 0 8px;color:var(--head)}
details{border:1px solid var(--line);border-radius:8px;background:var(--surface);margin:16px 0;overflow:hidden}
summary{display:flex;align-items:baseline;gap:12px;padding:12px 16px;cursor:pointer;list-style:none;user-select:none}
summary::-webkit-details-marker{display:none}
summary::before{content:"▸";color:var(--muted);font-size:13px;transition:transform .15s}
details[open] summary::before{transform:rotate(90deg)}
.sect{font-weight:650;font-size:16.5px;color:var(--head);flex:1;min-width:0}
.scount{font-size:12.5px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.body{padding:2px 18px 16px;border-top:1px solid var(--line)}
p{margin:10px 0}
p.warn{background:var(--warn-bg);color:var(--warn-ink);padding:10px 14px;border-radius:6px}
code{font:13px ui-monospace,"SF Mono",Menlo,monospace;background:var(--code-bg);padding:1px 5px;border-radius:4px}
hr{border:0;border-top:1px solid var(--line);margin:20px 0}
ul{padding-left:22px;margin:10px 0}
li{margin:5px 0}
li.task{list-style:none;margin-left:-22px}
.tw{overflow-x:auto;margin:12px 0;border:1px solid var(--line);border-radius:6px}
table{border-collapse:collapse;width:100%;font-size:14.5px}
th{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);text-align:left}
th,td{padding:7px 10px;border-bottom:1px solid var(--line);vertical-align:top}
tbody tr:last-child td{border-bottom:0}
td.ck,th.ck{width:30px;padding-right:0}
tr.done td{background:var(--row-done)}
tr.done td:not(.ck){opacity:.55}
.cb{display:inline-flex;align-items:flex-start;gap:9px;cursor:pointer}
.cb input{position:absolute;opacity:0;pointer-events:none}
.cb .box{flex:0 0 17px;width:17px;height:17px;margin-top:2px;border:1.5px solid var(--muted);border-radius:4px;position:relative;transition:all .12s}
.cb input:checked + .box{background:var(--done);border-color:var(--done)}
.cb input:checked + .box::after{content:"";position:absolute;left:4.5px;top:1px;width:5px;height:9px;border:solid var(--bg);border-width:0 2px 2px 0;transform:rotate(42deg)}
.cb input:focus-visible + .box{outline:2px solid var(--accent);outline-offset:2px}
.cb input:checked ~ .lb{color:var(--muted)}
.hcb{font-size:12.5px;color:var(--muted);white-space:nowrap;align-items:center}
.hcb .box{margin-top:0}
.tools{display:flex;gap:10px;margin:26px 0 0}
button{font:13px "Avenir Next",sans-serif;color:var(--muted);background:none;border:1px solid var(--line);border-radius:6px;padding:5px 12px;cursor:pointer}
button:hover{color:var(--ink);border-color:var(--muted)}
a{color:var(--accent)}
@media (prefers-reduced-motion: reduce){*{transition:none!important}}
</style>
<header><div class="hrow"><h2>Pupitre de gate</h2><span class="pct" id="pct">0 %</span><span class="sub" id="cnt"></span><span class="sub">source : docs/dossier-de-gate-global.md · 43478c8</span></div><div class="bar"><i id="fill"></i></div></header>
<div class="wrap">
${html.join('\n')}
<div class="tools"><button id="reset">Tout décocher</button><button id="openall">Tout déplier</button><button id="closeall">Tout replier</button></div>
</div>
<script>
const KEY='encre-gate-v1';
let st={};try{st=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const boxes=[...document.querySelectorAll('input[data-k]')];
function save(){localStorage.setItem(KEY,JSON.stringify(st))}
function paint(){
  let done=0;
  for(const b of boxes){const on=!!st[b.dataset.k];b.checked=on;if(on)done++;
    const tr=b.closest('tr[data-row]');if(tr)tr.classList.toggle('done',on)}
  const pc=boxes.length?Math.round(done/boxes.length*100):0;
  document.getElementById('pct').textContent=pc+' %';
  document.getElementById('cnt').textContent=done+' / '+boxes.length+' cases';
  document.getElementById('fill').style.width=pc+'%';
  for(const d of document.querySelectorAll('details[data-sec]')){
    const bs=[...d.querySelectorAll('input[data-k]')];const dn=bs.filter(b=>st[b.dataset.k]).length;
    d.querySelector('[data-count]').textContent=dn+'/'+bs.length;
  }
}
document.addEventListener('change',e=>{const b=e.target.closest('input[data-k]');if(!b)return;st[b.dataset.k]=b.checked;if(!b.checked)delete st[b.dataset.k];save();paint()});
document.getElementById('reset').onclick=()=>{if(confirm('Tout décocher ?')){st={};save();paint()}};
document.getElementById('openall').onclick=()=>document.querySelectorAll('details').forEach(d=>d.open=true);
document.getElementById('closeall').onclick=()=>document.querySelectorAll('details').forEach(d=>d.open=false);
paint();
</script>`
writeFileSync(OUT, page)
const n = (page.match(/data-k=/g) || []).length
console.log('OK →', OUT, '·', n, 'cases ·', Math.round(page.length / 1024), 'Ko')
