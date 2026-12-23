import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {handleApi} from './api.js';
import {makeDB} from './sqlite.js';
import {makePage} from '../scripts/page.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
mkdirSync(root+'.data',{recursive:true,mode:0o700});
const db=new DatabaseSync(root+'.data/glidepath.sqlite');db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000');
db.exec(readFileSync(root+'drizzle/0000_glidepath.sql','utf8'));
const DB=makeDB(db),html=makePage(false),host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||4273);
const local=host==='127.0.0.1'&&!process.env.ADMIN_KEY&&!process.env.PUBLIC_ORIGIN;
if(!local&&(!process.env.ADMIN_KEY||process.env.ADMIN_KEY.length<16))throw Error('Set a private ADMIN_KEY of at least 16 characters for shared access.');
const server=createServer(async(req,res)=>{
 try{
  const hostname=req.headers.host;
  if(local&&!['127.0.0.1:'+port,'localhost:'+port].includes(hostname)){res.writeHead(403).end();return}
  const origin=process.env.PUBLIC_ORIGIN||'http://'+hostname;
  if(req.url==='/'||req.url==='/index.html'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','X-Frame-Options':'SAMEORIGIN','Cache-Control':'no-store'}).end(html);return;
  }
  const headers=new Headers(req.headers);const chunks=[];let n=0;
  for await(const chunk of req){if((n+=chunk.length)>55000){res.writeHead(413).end();return}chunks.push(chunk)}
  const request=new Request(origin+req.url,{method:req.method,headers,body:n?Buffer.concat(chunks):undefined});
  const r=await handleApi(request,{DB,LOCAL_OWNER:local,ADMIN_KEY:process.env.ADMIN_KEY});
  res.writeHead(r.status,Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
 }catch(e){console.error(e.message);res.writeHead(500).end('Server error')}
});
server.listen(port,host,()=>console.log('Glidepath ready at http://'+host+':'+port));
