import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';
const wt=process.argv[2],dir=path.dirname(new URL(import.meta.url).pathname);
const noms=['panneaux','ui-p0b','ui-studio','filet-toast','contexte','surete','secours','pannes','ecriture-refusee','export-teinte','import-panneaux','reference','stage-repos'];
const resultats=[];
for(const nom of noms) for(const etat of ['base','patch']) {
 const log=path.join(dir,'logs',`${etat}-${nom}.log`),fd=fs.openSync(log,'w'); const debut=Date.now();
 console.log(`DÉBUT ${etat} ${nom}`);
 const code=await new Promise((res,rej)=>{const p=spawn('npm',['run','banc:'+nom],{cwd:wt,env:{...process.env,ENCRE_URL:'http://127.0.0.1:4199/'+etat},stdio:['ignore',fd,fd]});p.on('error',rej);p.on('exit',res)});fs.closeSync(fd);
 const t=fs.readFileSync(log,'utf8');const ligne=t.split('\n').filter(x=>/OK.*KO.*contre|BILAN|NON QUALIFI|contre.preuve.*ratée/.test(x));
 resultats.push({nom,etat,code,secondes:(Date.now()-debut)/1000,bilan:ligne,log});fs.writeFileSync(path.join(dir,'nr.json'),JSON.stringify(resultats,null,2));console.log(`FIN ${etat} ${nom} code ${code} ${ligne.join(' | ')}`);
}
