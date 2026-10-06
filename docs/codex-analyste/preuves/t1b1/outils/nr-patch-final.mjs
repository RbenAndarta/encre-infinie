import fs from'node:fs';import path from'node:path';import{spawn}from'node:child_process';
const wt=process.argv[2],dir=path.dirname(new URL(import.meta.url).pathname);fs.writeFileSync(path.join(dir,'nr-patch.pid'),String(process.pid));
for(const groupe of ['nr','nr-complement']){
 const fichier=path.join(dir,groupe+'.json'),rs=JSON.parse(fs.readFileSync(fichier));
 const noms=[...new Set(rs.filter(x=>x.etat==='base').map(x=>x.nom))];
 for(const nom of noms){
  const log=path.join(dir,'logs',`${groupe==='nr'?'':'complement-'}patch-${nom}.log`),fd=fs.openSync(log,'w'),debut=Date.now();console.log('DÉBUT final',groupe,nom);
  const code=await new Promise((res,rej)=>{const p=spawn('npm',['run','banc:'+(nom==='qs-modificateurs'?'qs-modif':nom)],{cwd:wt,env:{...process.env,ENCRE_URL:'http://127.0.0.1:4199/patch',...(groupe==='nr-complement'&&nom==='couverture-geste'?{BANC_SEUL:'X'}:{}),...(groupe==='nr-complement'&&nom==='stage-repos'?{BANC_SECTIONS:'X',ENCRE_URL_TEMOIN:'http://127.0.0.1:4199/base'}:{})},stdio:['ignore',fd,fd]});p.on('error',rej);p.on('exit',res)});fs.closeSync(fd);
  const t=fs.readFileSync(log,'utf8'),bilan=t.split('\n').filter(x=>/OK.*KO.*contre|BILAN|NON QUALIFI|contre.preuve.*ratée/.test(x));
  const entree={nom,etat:'patch',code,secondes:(Date.now()-debut)/1000,bilan,log},i=rs.findIndex(x=>x.nom===nom&&x.etat==='patch');if(i===-1)rs.push(entree);else rs[i]=entree;fs.writeFileSync(fichier,JSON.stringify(rs,null,2));console.log('FIN final',groupe,nom,code,bilan.join(' | '));
 }
}
