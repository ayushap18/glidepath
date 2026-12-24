import {handleApi} from './api.js';
import {istDay} from '../src/flight.js';

// The previous host never exported pilot IDs. Its own cookie-bound "me"
// flag is the only basis for associating an archived result with a pilot.
const previous='https://glidepath-aviation.wryjellyfish16.chatgpt.site';
const migrationDay='2026-12-24';
export async function restoreClassic(db,player){
 const contest='legacy:'+migrationDay;
 const existing=await db.prepare('SELECT player FROM results WHERE contest=? AND player=?').bind(contest,player).first();
 if(existing)return;
 const response=await fetch(previous+'/api/board',{
  headers:{cookie:'gp_id='+player,accept:'application/json'},
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(2500)
 });
 if(!response.ok)return;
 const board=await response.json();
 if(board.contest!==migrationDay+'@v1')return;
 const own=board.rows.find(row=>row.me===true);
 if(!own)return;
 const candidates=await db.prepare('SELECT player,data FROM results WHERE contest=? AND score=? AND callsign=?').bind(contest,own.score,own.name).all();
 const matches=candidates.results.filter(row=>{
  const data=JSON.parse(row.data);
  return ['sink','offset','touch','stop','seconds','gates','parts'].every(k=>JSON.stringify(data[k])===JSON.stringify(own[k]))
 });
 if(matches.length!==1||!matches[0].player.startsWith('classic:'))return;
 await db.prepare('UPDATE OR IGNORE results SET player=? WHERE contest=? AND player=?').bind(player,contest,matches[0].player).run()
}

export default {
 async fetch(request,env){
  const {origin,pathname}=new URL(request.url);
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
  const headers=request.headers;
  if(headers.get('sec-fetch-site')==='cross-site'||
    ((request.method==='POST'||headers.has('origin'))&&headers.get('origin')!==origin))
   return Response.json({error:'Same-origin requests only.'},{status:403});
  try{
   if(pathname==='/api/day'&&istDay()===migrationDay){
    const player=headers.get('cookie')?.match(/(?:^|;\s*)gp_id=([a-f0-9-]{36})(?:;|$)/)?.[1];
    if(player)await restoreClassic(env.DB,player).catch(()=>{});
   }
   // No trust in user-supplied identity headers on the Pages domain.
   return await handleApi(request,{DB:env.DB,ADMIN_KEY:env.ADMIN_KEY})
  }catch{
   return Response.json({error:'Leaderboard temporarily unavailable.'},{status:503})
  }
 }
};
