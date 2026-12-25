import {istDay,scheduled,validate,replay,initial,step,plusDays,countryCodes,RULES} from '../src/flight.js';

const send=(data,status=200,extra={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const bad=(message,status=400)=>send({error:message},status);
const id=()=>crypto.randomUUID();
async function body(req){
 if(!req.headers.get('content-type')?.startsWith('application/json'))throw Error('JSON required.');
 const reader=req.body?.getReader();if(!reader)throw Error('Empty request.');
 let size=0,raw='';const decoder=new TextDecoder();
 while(true){const r=await reader.read();if(r.done)break;
  if((size+=r.value.length)>55000){await reader.cancel();throw Error('Upload too large.')}
  raw+=decoder.decode(r.value,{stream:true});
 }
 const val=JSON.parse(raw+decoder.decode());if(!val||typeof val!=='object')throw Error('JSON object required.');return val;
}
export async function handleApi(req,env,now=Date.now()){
 const url=new URL(req.url),path=url.pathname,post=req.method==='POST';
 if(post&&(req.headers.get('origin')&&req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site'))return bad('Same-origin requests only.',403);
 if(path==='/api/weather'&&req.method==='GET')return airportWeather(url.searchParams.get('station'),now);
 const db=env.DB;if(!db)return bad('The shared database is not connected.',503);
 const query=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
 const get=(sql,...args)=>query(sql,...args).first();
 const rows=async(sql,...args)=>(await query(sql,...args).all()).results;
 const day=istDay(now),account=env.HOSTED?req.headers.get('oai-authenticated-user-id'):null;
 const cookie=req.headers.get('Cookie')?.match(/(?:^|;\s*)gp_id=([a-f0-9-]{36})(?:;|$)/)?.[1];
 const player=account?'u:'+account:cookie||id();
 const headers=account||cookie?{}:{'Set-Cookie':'gp_id='+player+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax'+(url.protocol==='https:'?'; Secure':'')};
 const admin=!!(env.LOCAL_OWNER||(account&&account===env.OWNER_ID)||(env.ADMIN_KEY&&env.ADMIN_KEY.length>=16&&req.headers.get('x-admin-key')===env.ADMIN_KEY));
 let data={};
 if(post){try{data=await body(req)}catch{return bad('Supply valid JSON up to 55 KB.')}}
 if(path==='/api/schedule'){
  if(!admin)return bad('An owner key is required.',403);
  if(post){
   let a;try{a=validate(data.flight,day)}catch(e){return bad(e.message)}
   const spec=JSON.stringify(a),rev=id();
   const prior=await get('SELECT rev,spec FROM flights WHERE day=?',a.day);
   if(prior?.spec===spec)return send({ok:true,day:a.day});
   if(prior&&data.replace!==prior.rev)return bad('Another flight is already scheduled. Reload and review it before replacing.',409);
   const r=prior?await query('UPDATE flights SET spec=?,rev=? WHERE day=? AND rev=?',spec,rev,a.day,prior.rev).run():await query('INSERT OR IGNORE INTO flights(day,spec,rev) VALUES(?,?,?)',a.day,spec,rev).run();
   if(!r.meta.changes)return bad('Schedule changed. Refresh before replacing.',409);
   return send({ok:true,day:a.day});
  }
  if(req.method!=='GET')return bad('Method not supported.',405);
  return send({entries:(await rows('SELECT spec,rev FROM flights WHERE day>=? ORDER BY day',day)).map(r=>({flight:JSON.parse(r.spec),rev:r.rev}))});
 }
 const entry=await get('SELECT spec,rev FROM flights WHERE day=?',day);
 const a=entry?JSON.parse(entry.spec):scheduled(day),contest=day+'@'+RULES+'-'+(entry?.rev||'v1');
 if(path==='/api/day'&&req.method==='GET')return send({a,contest,rules:RULES,admin,account:!!account},200,headers);
 if(path==='/api/presence'&&post){
  if(!cookie&&!account)return bad('Open the flight deck first.',403);
  const field=data.field??null;
  if(field!==null&&!/^[A-Z]{3}$/.test(typeof field==='string'?field:''))return bad('Invalid airport.');
  await query(`INSERT INTO presence VALUES(?,?,?) ON CONFLICT(player) DO UPDATE SET
   field=excluded.field,seen=excluded.seen WHERE presence.seen<=excluded.seen`,player,field,now).run();
  if(now%60===0)await query('DELETE FROM presence WHERE seen<?',now-90000).run();
  const groups=await rows('SELECT field,count(*) AS n FROM presence WHERE seen>? GROUP BY field ORDER BY n DESC',now-45000);
  return send({online:groups.reduce((n,g)=>n+g.n,0),fields:groups.filter(g=>g.field)})
 }
 if(path==='/api/competition'&&req.method==='GET'){
  const monday=plusDays(day,-((new Date(day+'T00:00Z').getUTCDay()+6)%7));
  const scope=url.searchParams.get('scope')||'week',country=url.searchParams.get('country');
  if(!['month','week','country'].includes(scope)||scope==='country'&&!countryCodes.includes(country))return bad('Choose a championship or country.');
  const from=scope==='country'?day:scope==='week'?monday:day.slice(0,8)+'01';
  // Discard superseded schedules. Only one best per pilot per IST date counts.
  const ranked=await rows(`WITH eligible AS (
    SELECT r.*,substr(r.contest,1,10) AS d,json_extract(r.data,'$.country') AS nation
    FROM results r LEFT JOIN flights f ON f.day=substr(r.contest,1,10)
    WHERE r.contest>=? AND r.contest<? AND r.contest=substr(r.contest,1,10)||'@'||?||'-'||coalesce(f.rev,'v1')
   ), totals AS (
    SELECT player,callsign,nation,SUM(score) OVER(PARTITION BY player) AS points,
     COUNT(*) OVER(PARTITION BY player) AS days,
     ROW_NUMBER() OVER(PARTITION BY player ORDER BY d DESC) AS latest FROM eligible
   ), places AS (
    SELECT *,RANK() OVER(ORDER BY points DESC) AS place,COUNT(*) OVER() AS total
    FROM totals WHERE latest=1 AND (? IS NULL OR nation=?)
   ) SELECT * FROM places WHERE place<=100 OR player=? ORDER BY place,callsign,player`,
    from,plusDays(day,1),RULES,scope==='country'?country:null,scope==='country'?country:null,player);
  const own=ranked.find(r=>r.player===player);
  return send({from,day,total:ranked[0]?.total||0,rank:own?.place||null,points:own?.points??null,
   rows:ranked.slice(0,100).map(r=>({name:r.callsign,country:r.nation,score:r.points,days:r.days,rank:r.place,me:r.player===player}))})
 }
 if(path==='/api/race'&&req.method==='GET'){
  const code=url.searchParams.get('code');
  const track=await get(`SELECT t.code,t.samples,r.callsign,r.score FROM race_tracks t
    JOIN results r USING(contest,player) WHERE t.contest=? AND (? IS NULL OR t.code=?)
    ORDER BY r.score DESC,r.ts,r.player LIMIT 1`,contest,code,code);
  if(!track)return bad(code?'This invitation expired or the runway changed.':'No verified ghost yet today.',404);
  return send({contest,code:track.code,name:track.callsign,score:track.score,samples:JSON.parse(track.samples)})
 }
 if(path==='/api/board'&&req.method==='GET'){
  // Include preserved scores from the cutover only on the matching day.
  // A replaced airport always gets a fresh daily board.
  const archived=entry?contest:'legacy:'+day;
  const list=await rows(`WITH candidates AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY player ORDER BY score DESC,ts,contest) AS pick
    FROM results WHERE contest IN (?,?)
   ), ranked AS (
    SELECT *,ROW_NUMBER() OVER (ORDER BY score DESC,ts,player) AS position,
      COUNT(*) OVER () AS total FROM candidates WHERE pick=1
   )
   SELECT ranked.*,attempts.tries FROM ranked LEFT JOIN attempts
   ON attempts.player=ranked.player AND attempts.contest=?
   WHERE position<=100 OR ranked.player=? ORDER BY position`,contest,archived,contest,player);
  const global=await rows(`WITH candidates AS (
    SELECT *,ROW_NUMBER() OVER (PARTITION BY player ORDER BY score DESC,ts,contest) AS pick FROM results
   ), ranked AS (
    SELECT *,RANK() OVER (ORDER BY score DESC) AS position,COUNT(*) OVER () AS total FROM candidates WHERE pick=1
   ), starts AS (SELECT player,SUM(tries) AS tries FROM attempts GROUP BY player)
   SELECT ranked.*,starts.tries FROM ranked LEFT JOIN starts USING(player)
   ORDER BY score DESC,ts,player LIMIT 100`);
  const races=await rows(`SELECT t.code,r.callsign,r.score,t.player FROM race_tracks t JOIN results r USING(contest,player)
    WHERE t.contest=? ORDER BY r.score DESC,r.ts,r.player LIMIT 1`,contest);
  const invite=await get('SELECT code FROM race_tracks WHERE contest=? AND player=?',contest,player);
  const leader=races[0];
  const own=list.find(r=>r.player===player);
  const counts=await get('SELECT SUM(CASE WHEN contest=? THEN tries ELSE 0 END) AS tries,SUM(tries) AS lifetime FROM attempts WHERE player=?',contest,player);
  const personal=await get('SELECT MAX(score) AS record FROM results WHERE player=?',player);
  const ahead=personal.record==null?null:await get('SELECT COUNT(DISTINCT player) AS n FROM results WHERE score>?',personal.record);
  const row=r=>({...JSON.parse(r.data),rank:r.position,me:r.player===player,name:r.callsign,tries:r.tries,score:r.score});
  return send({contest,invite:invite?.code??null,leader:leader?{name:leader.callsign,score:leader.score,code:leader.code}:null,dailyRank:own?.position??null,globalRank:ahead?ahead.n+1:null,
   tries:counts?.tries??0,totalTries:counts?.lifetime??0,record:personal.record,total:list[0]?.total??0,best:own?.score??null,
   rows:list.slice(0,100).map(row),globalRows:global.map(row),globalTotal:global[0]?.total??0},200,headers);
 }
 if(!post)return bad('Route not found.',404);
 if(!cookie&&!account)return bad('Enable first-party cookies for ranked flights.',403);
 if(data.contest!==contest||data.rules!==undefined&&data.rules!==RULES)return bad('The daily flight changed. Refresh to start the new approach.',409);
 if(path==='/api/start'){
  const count=await get('SELECT count(*) AS n FROM sessions WHERE player=? AND started>?',player,now-60000);
  if(count.n>=12)return bad('Too many starts. Wait a minute.',429);
  const token=id();
  await db.batch([query('DELETE FROM sessions WHERE started<?',now-900000),query('INSERT INTO sessions(token,player,contest,started) VALUES(?,?,?,?)',token,player,contest,now),query('INSERT INTO attempts(contest,player,tries) VALUES(?,?,1) ON CONFLICT(contest,player) DO UPDATE SET tries=tries+1',contest,player)]);
  const attempts=await get('SELECT tries FROM attempts WHERE contest=? AND player=?',contest,player);
  return send({token,rules:RULES,tries:attempts.tries});
 }
 if(path==='/api/finish'){
  if(typeof data.token!=='string'||typeof data.name!=='string'||!/^[-a-zA-Z0-9_ ]{2,18}$/.test(data.name.trim()))return bad('Choose a callsign with 2–18 letters, numbers, spaces, underscores or hyphens.');
  if(data.country!=null&&!countryCodes.includes(data.country))return bad('Choose a valid country.');
  const session=await get('SELECT started FROM sessions WHERE token=? AND player=? AND contest=? AND used=0',data.token,player,contest);
  if(!session||now-session.started>900000)return bad('Flight already recorded or expired.',409);
  let out;try{out=replay(a,data.inputs)}catch(e){return bad(e.message)}
  if(now-session.started<(out.seconds-1)*1000)return bad('Flight duration does not match the log.');
  // Consume the token and store the best in one transaction. A failed
  // write leaves the original session available for a network retry.
  // Persist the same winner as the score upsert, atomically. A pilot's
  // invitation follows their best for this contest, including improvements.
  const samples=sampleRace(a,data.inputs);
  const [,,used]=await db.batch([
   query(`INSERT INTO race_tracks(contest,player,code,samples)
      SELECT s.contest,s.player,?,? FROM sessions s LEFT JOIN results r USING(contest,player)
      WHERE s.token=? AND s.player=? AND s.contest=? AND s.used=0
       AND (r.score IS NULL OR r.score<? OR (r.score=? AND NOT EXISTS
        (SELECT 1 FROM race_tracks WHERE player=s.player AND contest=s.contest)))
      ON CONFLICT(contest,player) DO UPDATE SET samples=excluded.samples`,
     id(),JSON.stringify(samples),data.token,player,contest,out.points,out.points),
   query(`INSERT INTO results(contest,player,callsign,score,data,ts)
     SELECT contest,player,?,?,?,? FROM sessions
     WHERE token=? AND player=? AND contest=? AND used=0
     ON CONFLICT(contest,player) DO UPDATE SET callsign=excluded.callsign,
     score=excluded.score,data=excluded.data,ts=excluded.ts WHERE excluded.score>results.score`,
     data.name.trim(),out.points,JSON.stringify({...out,country:data.country??null}),now,data.token,player,contest),
   query('UPDATE sessions SET used=1 WHERE token=? AND player=? AND contest=? AND used=0',data.token,player,contest)
  ]);
  if(!used.meta.changes)return bad('Flight already recorded.',409);
  return send({verified:out});
 }
 return bad('Route not found.',404);
}

// Share one observation per station for five minutes, including concurrent requests.
const observations=new Map();
async function airportWeather(id,now){
 if(!/^[A-Z]{4}$/.test(id||''))return bad('Invalid station.');
 const cached=observations.get(id);
 if(cached?.until>now)return cached.value.then(report=>send(report)).catch(()=>bad('No recent METAR available.',503));
 if(observations.size>=128)observations.delete(observations.keys().next().value);
 const value=(async()=>{
  const res=await fetch('https://aviationweather.gov/api/data/metar?ids='+id+'&format=json',{
   headers:{'User-Agent':'Glidepath-3D flight simulator (glidepath-3d.pages.dev)'},redirect:'error',signal:AbortSignal.timeout(6500)});
  if(!res.ok)throw Error();
  const [m]=await res.json();
  if(m?.icaoId!==id||!Number.isFinite(m.obsTime)||Math.abs(now-m.obsTime*1000)>7200000||!Number.isFinite(m.wspd))throw Error();
  const miles=parseFloat(m.visib);
  return {time:m.obsTime*1000,wind:Number.isFinite(m.wdir)?m.wdir:null,speed:m.wspd,
   visibility:Number.isFinite(miles)&&miles<6?Math.max(400,Math.round(miles*1609)):0,
   rain:/RA|DZ/.test(m.wxString||''),storm:/TS/.test(m.wxString||'')};
 })();
 observations.set(id,{until:now+300000,value});
 try{return send(await value)}catch{if(observations.has(id))observations.get(id).until=now+60000;return bad('No recent METAR available.',503)}
}

// Four tenths of a second between poses. Never send control masks or account IDs.
function sampleRace(a,inputs){
 const s=initial(a),samples=[];
 const capture=()=>samples.push([s.t,...[s.x,s.h,s.z,s.bank,s.yaw,s.stick].map(x=>Math.round(x*100)/100),s.touch?.z??null]);
 capture();
 for(const [mask,count] of inputs)for(let i=0;i<count;i++){
  step(s,mask,a);
  if(s.t%12===0||s.end)capture()
 }
 return samples
}
