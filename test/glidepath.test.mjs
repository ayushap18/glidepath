import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {makeDB} from '../server/sqlite.js';
import {handleApi} from '../server/api.js';
import {airports,initial,step,coach,stats,replay,istDay,scheduled,validate,position} from '../src/flight.js';
import {makePage} from '../scripts/page.mjs';
function fly(a,late=0){
 const s=initial(a),inputs=[];
 while(!s.end){
  let cmd=coach(s,a);if(late&&s.touch&&s.z<late)cmd&=~64;
  step(s,cmd,a);const last=inputs.at(-1);
  if(last?.[0]===cmd)last[1]++;else inputs.push([cmd,1]);
 }
 return {result:stats(s,a),inputs}
}
const day='2026-12-23',now=Date.parse(day+'T09:00:00Z');
function fixture(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync('drizzle/0000_glidepath.sql','utf8')+readFileSync('drizzle/0001_attempts.sql','utf8')+readFileSync('drizzle/0002_competition.sql','utf8'));
 const env={DB:makeDB(sqlite),ADMIN_KEY:'fixture-only-test-owner'};
 async function req(action,{data,cookie='',admin=false,ts=now,extra={}}={}){
  const res=await handleApi(new Request('https://glidepath.example/api/'+action,{headers:{'content-type':'application/json',cookie,...(admin?{'x-admin-key':env.ADMIN_KEY}:{}),...extra},method:data?'POST':'GET',body:data?JSON.stringify(data):undefined}),env,ts);
  return {code:res.status,cookie:res.headers.get('set-cookie')?.split(';')[0],...await res.json()};
 }
 req.db=sqlite;
 return req;
}
test('seven airport challenges can be flown and replayed',()=>{
 for(const a of airports){const {result,inputs}=fly(a);assert.equal(result.end,'Parked');assert.equal(result.gates,3);assert.deepEqual(result,replay(a,inputs));assert(result.points>900&&result.points<=1000)}
});
test('crosswind and input change trajectory',()=>{
 const a=airports[0],s=initial(a),p=initial(a);for(let i=0;i<120;i++){step(s,0,a);step(p,2,a)}
 assert(s.x<p.x&&s.x<initial(a).x);assert(p.bank>15&&p.yaw>0);assert(s.h<initial(a).h);
 const [lt,ln]=position(a,0,a.length/2);assert(Math.abs(lt-a.lat)<.000001&&Math.abs(ln-a.lon)<.000001);
});
test('reject invalid or incomplete control streams',()=>{
 for(const bad of [[],[[0,13000]],[[128,10]],[[2,-10]],[[4,.4]],[[0,30]],[[0,4000]],[[0,34,1]],null])assert.throws(()=>replay(airports[0],bad));
});
test('IST boundary and rotation',()=>{
 assert.equal(istDay(Date.parse('2026-12-23T18:29:59Z')),day);assert.equal(istDay(Date.parse('2026-12-23T18:30:00Z')),'2026-12-24');assert.equal(scheduled(day).iata,'BOM');
});
test('airport validation rejects inconsistent, malformed, or past schedules',()=>{
 for(const patch of [{city:'<x>'},{runway:'00'},{heading:10},{light:'Unknown'},{lat:95},{speed:50},{day:'2027-02-30'},{day:'2020-01-01'},{length:'1234'},{iata:'IN'}])assert.throws(()=>validate({...scheduled(day),...patch},day));
});
test('owner upload is dated, version checked, and advances automatically',async()=>{
 const req=fixture(),next='2026-12-24',flight={...scheduled(day),day:next,city:'Trial Field'};
 assert.equal((await req('schedule',{data:{flight}})).code,403);
 assert.equal((await req('schedule',{admin:true,data:{flight},extra:{origin:'https://other.example'}})).code,403);
 assert.equal((await req('schedule',{admin:true,data:{flight:{...flight,lat:155}}})).code,400);
 assert.equal((await req('schedule',{admin:true,data:{flight}})).ok,true);
 assert.equal((await req('day')).a.city,'Mumbai');assert.equal((await req('day',{ts:now+86400000})).a.city,'Trial Field');
 const old=(await req('schedule',{admin:true})).entries[0];flight.city='New field';
 assert.equal((await req('schedule',{admin:true,data:{flight}})).code,409);
 assert.equal((await req('schedule',{admin:true,data:{flight,replace:old.rev}})).ok,true);
});
test('score calculation ignores submitted numbers, rejects duplicate flights and verifies player ownership',async()=>{
 const req=fixture(),{cookie,contest,a}=await req('day'),other=await req('day');
 const {token}=await req('start',{cookie,data:{contest}}),{inputs,result}=fly(a,1220);
 assert(result.points<1000);const data={name:'Alpha',contest,token,score:1000,inputs};
 assert.equal((await req('finish',{cookie:other.cookie,data})).code,409);
 assert.equal((await req('finish',{cookie,data})).code,400);
 const ok=await req('finish',{cookie,data,ts:now+95000});
 assert.equal(ok.verified.points,result.points);
 assert.equal((await req('finish',{cookie,data,ts:now+97000})).code,409);
 const board=await req('board',{cookie:other.cookie});
 assert.equal(board.rows[0].me,false);assert.equal(board.rows[0].score,result.points);assert.equal(board.rows[0].player,undefined);
});
test('leaderboard sorts multiple players, holds best only and isolates revisions',async()=>{
 const req=fixture(),p1=await req('day'),p2=await req('day');
 async function submit(p,name,late=0){
  const {token}=await req('start',{cookie:p.cookie,data:{contest:p.contest}});
  return await req('finish',{ts:now+100000,cookie:p.cookie,data:{token,name,country:'IN',contest:p.contest,inputs:fly(p.a,late).inputs}});
 }
 assert.equal((await submit(p1,'Zulu',1210)).code,200);await submit(p2,'Echo');await submit(p2,'Echo',1110);
 const board=await req('board',{cookie:p2.cookie});assert.equal(board.total,2);assert.equal(board.rows[0].name,'Echo');assert.equal(board.best,fly(p2.a).result.points);assert.equal(board.tries,2);assert.equal(board.record,fly(p2.a).result.points);assert.equal(board.rows[0].tries,2);assert.equal(board.rows[0].country,'IN');
 await req('schedule',{admin:true,data:{flight:{...p1.a,speed:17}}});
 assert.equal((await req('board',{cookie:p1.cookie})).total,0);
 assert.equal((await req('start',{cookie:p1.cookie,data:{contest:p1.contest}})).code,409);
});
test('standalone build embeds image, fonts and executable scripts',()=>{
 const h=makePage(true);assert.match(h,/data:image\/jpeg;base64,/);assert.match(h,/OFFLINE=true/);assert(!h.includes('/*CLIENT*/'));assert(!h.includes('<script src='));assert.equal(h.match(/<\/script>/g).length,1)
});

test('minimum-length runway supports extreme wind directions without a missed approach in demo mode',()=>{
 for(let wind=0;wind<360;wind+=30){
  const a={...airports[0],length:1800,width:30,wind,speed:28};
  assert.equal(fly(a).result.end,'Parked');
 }
});
test('flight expires on the server and impossible input cannot be ranked',async()=>{
 const req=fixture(),p=await req('day'),{cookie,contest}=p;
 const {token}=await req('start',{cookie,data:{contest}}),data={name:'Beta',contest,token,inputs:[[0,12000]]};
 assert.equal((await req('finish',{cookie,data,ts:now+85000})).code,400);
 assert.equal((await req('finish',{cookie,data,ts:now+905000})).code,409);
 assert.equal((await req('board')).total,0);
});
test('a signed in host pilot can see the same best in another browser with the same site identity',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(readFileSync('drizzle/0000_glidepath.sql','utf8')+readFileSync('drizzle/0001_attempts.sql','utf8')+readFileSync('drizzle/0002_competition.sql','utf8'));
 const env={DB:makeDB(db),HOSTED:true,OWNER_ID:'example-owner'};
 const call=async(path,payload,t=now)=>{
  const headers={'oai-authenticated-user-id':'example-owner','content-type':'application/json'};
  const req=new Request('https://glidepath.example/api/'+path,{method:payload?'POST':'GET',headers,body:payload?JSON.stringify(payload):undefined});
  const res=await handleApi(req,env,t);return res.json();
 };
 const {a,contest,admin}=await call('day');assert(admin);
 const {token}=await call('start',{contest});await call('finish',{contest,token,name:'Flyer',inputs:fly(a).inputs},now+95000);
 assert.equal((await call('board')).best,fly(a).result.points);
});
test('rank outside the first 100, shared global ties and one best per pilot',async()=>{
 const req=fixture(),{cookie,contest}=await req('day');
 assert.equal((await req('board',{cookie})).globalRank,null);
 const put=req.db.prepare('INSERT INTO results VALUES(?,?,?,?,?,?)');
 const me=cookie.split('=')[1];
 put.run(contest,me,'Test',800,'{}',now);
 put.run(contest,'earlier','Peer',800,'{}',now-1);
 for(let i=0;i<100;i++){
  put.run(contest,'other'+i,'Other',900,'{}',now);
  put.run('older','other'+i,'Other',950,'{}',now)
 }
 const b=await req('board',{cookie});
 assert.equal(b.rows.length,100);assert.equal(b.dailyRank,102);assert.equal(b.globalRank,101);
 put.run('older',me,'Test',950,'{}',now);
 assert.equal((await req('board',{cookie})).globalRank,1)
});
test('hands-off approach in calm air requires intervention and a flare',()=>{
 const a={...airports[1],speed:0},s=initial(a);
 s.x=0;
 while(!s.end&&!s.touch)step(s,0,a);
 assert.equal(s.end,'Hard impact');
 assert(s.touch.sink>535)
});
test('late and sideways touchdowns fail even at a low sink rate',()=>{
 const a={...airports[1],speed:0};
 for(const [z,yaw,why] of [[820,0,'Long landing'],[300,6,'Excessive drift']]){
  const s=Object.assign(initial(a),{h:.001,vs:-1,z,x:0,yaw});
  step(s,0,a);assert.equal(s.end,why)
 }
});
test('modeled thresholds include the two displaced runway starts',()=>{
 for(const [a,lat,lon] of [[airports[0],19.0889,72.881104],[airports[1],28.537729,77.109528]]){
  const [x,y]=position(a,0,0);
  const metres=Math.hypot((x-lat)*111320,(y-lon)*111320*Math.cos(lat*Math.PI/180));
  assert(Math.abs(metres-(a.iata==='BOM'?482:650))<2);
 }
});

test('manual Delhi finish is atomic, bound to server rules and updates only a better best',async()=>{
 const req=fixture(),ts=now+86400000;
 const {cookie,contest,rules}=await req('day',{ts});
 const start=()=>req('start',{cookie,ts,data:{contest,rules}});
 const {token}=await start();
 const data={token,contest,name:'Manual',rules,inputs:[[1,15],[0,1223],[8,68],[96,533]]};
 const finish=overrides=>req('finish',{cookie,ts:ts+80000,data:{...data,...overrides}});
 assert.equal((await finish({rules:'classic'})).code,409);
 assert.match((await finish({inputs:[[0,50]]})).error,/airborne/);
 assert.match((await finish({inputs:[...data.inputs,[96,1]]})).error,/Parked.*1839 of 1840/);
 req.db.exec("CREATE TRIGGER fail_score BEFORE INSERT ON results BEGIN SELECT RAISE(ABORT,'score write failed'); END");
 await assert.rejects(finish(),/score write failed/);
 req.db.exec('DROP TRIGGER fail_score');
 const ok=await finish();
 assert.equal(ok.code,200);assert.equal(ok.verified.end,'Parked');
 const board=await req('board',{cookie,ts});
 assert.equal(board.best,ok.verified.points);assert.equal(board.dailyRank,1);assert.equal(board.total,1);
 assert.equal((await finish()).code,409)
});
