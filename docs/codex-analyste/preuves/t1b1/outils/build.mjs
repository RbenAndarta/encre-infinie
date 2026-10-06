import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const repo=process.argv[2], state=process.argv[3], base=path.dirname(new URL(import.meta.url).pathname);
const root=path.join(base,state+'-src'),dist=path.join(base,state+'-dist');
fs.mkdirSync(root,{recursive:true});
if(state==='base') {
 const r=spawnSync('git',['archive','717ba87','src','index.html','public','package.json'],{cwd:repo,maxBuffer:64*1024*1024});
 if(r.status)throw Error(r.stderr);
 const t=spawnSync('tar',['-xf','-','-C',root],{input:r.stdout});if(t.status)throw Error(t.stderr);
} else {
 for(const name of ['src','index.html','public','package.json'])fs.cpSync(path.join(repo,name),path.join(root,name),{recursive:true});
}
if(!fs.existsSync(path.join(root,'node_modules')))fs.symlinkSync(path.join(repo,'node_modules'),path.join(root,'node_modules'),'dir');
if(state==='rowdrag-sans-garde') {
 const file=path.join(root,'src/rowdrag.ts'),s=fs.readFileSync(file,'utf8'),needle="(rows.parentElement?.closest('.panneau-corps') ?? host).getBoundingClientRect()";
 if(s.split(needle).length!==2)throw Error('Prémisse : une garde à retirer');
 fs.writeFileSync(file,s.replace(needle,'host.getBoundingClientRect()'));
}
const {build}=await import(path.join(repo,'node_modules/vite/dist/node/index.js'));
await build({root,configFile:false,cacheDir:path.join(base,'cache-'+state),define:{__ENCRE_BUILD__:JSON.stringify('Bloc7 '+state)},esbuild:{target:'es2022'},build:{target:'es2022',outDir:dist,emptyOutDir:true,rollupOptions:{output:{manualChunks:id=>(id.includes('/node_modules/pixi.js/')||id.includes('/node_modules/@pixi/'))?'pixi':undefined}}}});
fs.cpSync(dist,path.join(base,'site',state),{recursive:true});fs.cpSync(path.join(dist,'assets'),path.join(base,'site','assets'),{recursive:true});console.log(JSON.stringify({state,root,dist}));
