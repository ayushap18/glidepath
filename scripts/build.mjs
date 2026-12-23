import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {makePage,engine} from './page.mjs';
for(const d of ['dist/server','dist/.openai','dist/offline'])mkdirSync(d,{recursive:true});
// A fresh clone has no local project binding. Keep its build portable.
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
else writeFileSync('dist/.openai/hosting.json',JSON.stringify({d1:'DB',r2:null})+'\n');
writeFileSync('dist/offline/Glidepath.html',makePage(true));
const api=readFileSync('server/api.js','utf8').replace(/^import .*$/m,'').replace('export async function','async function');
const worker=[engine(),api,'const html='+JSON.stringify(makePage(false))+';',`
export default {
 async fetch(request,env){
  const path=new URL(request.url).pathname;
  if(path==="/"||path==="/index.html")return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
  try{return await handleApi(request,{DB:env.DB,HOSTED:true,OWNER_ID:env.OWNER_ID,ADMIN_KEY:env.ADMIN_KEY})}
  catch{return Response.json({error:"Flight service is unavailable."},{status:500})}
 }
};`].join('\n');
writeFileSync('dist/server/index.js',worker);
console.log('Built connected Worker and self-contained offline flight deck.');
