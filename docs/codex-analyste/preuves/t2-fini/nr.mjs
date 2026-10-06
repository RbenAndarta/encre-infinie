import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const repo=process.argv[2],state=process.argv[3],here=path.dirname(new URL(import.meta.url).pathname);
const banks=['drag-rangees','ui-studio','ui-p0b','texte','filet-toast','contexte','popover','import-panneaux','echap','barres','ui-p0','ui-barre','habillage','texte-colonne','reference','harmonie','u11','gestes','brosses','bibliotheque','vignettes','visee-calques','alpha-lock','export-teinte','gomme-ordre','gomme-echelle','gomme-apercu-calques','gomme-regle','gomme-stylet','effets-zoom','overlays-zoom','naissance-profonde','opacite-zoom','paume-variantes','premiere-frame','selection-sortie','selections-nommees','symetrie-profonde','tap','uni-sous-loupe','fusion-bas','couverture-geste','tuiles-doux','surete','avertissements-pixi','stage-repos'];
const results=[];
for(const bank of banks){
 const start=Date.now(),log=path.join(here,'logs',state+'-'+bank+'.log'),fd=fs.openSync(log,'w');
 const code=await new Promise(resolve=>{const p=spawn('npm',['run','banc:'+bank],{cwd:repo,env:{...process.env,ENCRE_URL:'http://127.0.0.1:4199'+(state==='base'?'':'/'+state),ENCRE_HEADED:'0',ENCRE_LIVE:'0'},stdio:['ignore',fd,fd]});p.on('close',resolve)});
 fs.closeSync(fd);const txt=fs.readFileSync(log,'utf8');
 const bilans=[...txt.matchAll(/── (\d+) OK · (\d+) KO · (\d+) contre-preuve\(s\), (\d+) ratée\(s\)([^\n]*)/g)].map(m=>({ok:+m[1],ko:+m[2],cp:+m[3],cpRatee:+m[4],notes:m[5]}));
 const r={bank,code,seconds:Math.round((Date.now()-start)/1000),bilans,tail:txt.trim().split('\n').slice(-3)};results.push(r);fs.writeFileSync(path.join(here,state+'-nr.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(r));
}
