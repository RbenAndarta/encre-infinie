import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
const here=path.dirname(new URL(import.meta.url).pathname);
const types={'.html':'text/html','.js':'text/javascript','.ts':'text/javascript','.json':'application/json','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf','.otf':'font/otf','.svg':'image/svg+xml'};
http.createServer((q,r)=>{
 const root=path.join(here,'site');
 let f=path.resolve(root,'.'+decodeURIComponent(new URL(q.url,'http://local').pathname));
 if(!f.startsWith(root+path.sep)&&f!==root){r.writeHead(403);r.end();return;}
 if(fs.existsSync(f)&&fs.statSync(f).isDirectory()){
  const u=new URL(q.url,'http://local');
  if(!u.pathname.endsWith('/')){r.writeHead(308,{Location:u.pathname+'/'+u.search});r.end();return;}
  f=path.join(f,'index.html');
 }
 if(!fs.existsSync(f)){r.writeHead(404);r.end();return;}
 r.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');r.setHeader('Cache-Control','no-store');fs.createReadStream(f).pipe(r);
}).listen(4199,'127.0.0.1',()=>console.log('PID '+process.pid+' port 4199'));
