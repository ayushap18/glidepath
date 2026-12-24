import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {makeDB} from '../server/sqlite.js';
import {handleApi} from '../server/api.js';
import {coach,initial,step} from '../src/flight.js';

const now=Date.parse('2026-12-24T08:00Z'),origin='https://sim.example';
const ghostPose=new Function('bound',readFileSync('src/competition.js','utf8')+';return ghostPose')((x,a,b)=>Math.max(a,Math.min(b,x)));
const pilot1=crypto.randomUUID(),pilot2=crypto.randomUUID();
function setup(){
 const db=new DatabaseSync(':memory:');
 for(const file of ['0000_glidepath','0001_attempts','0002_competition'])db.exec(readFileSync('drizzle/'+file+'.sql','utf8'));
 const DB=makeDB(db);
 async function call(path,pilot=pilot1,data=null,ts=now,status=200){
  const req=new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{origin,cookie:'gp_id='+pilot,'content-type':'application/json'},body:data?JSON.stringify(data):undefined});
  const res=await handleApi(req,{DB},ts);
  const result=await res.json();
  assert.equal(res.status,status,path+' '+result.error);
  return result
 }
 return {db,call}
}
async function finish(call,pilot,late=false,ts=now){
 const {a,contest,rules}=await call('day',pilot,null,ts);
 const {token}=await call('start',pilot,{contest,rules},ts);
 const s=initial(a),inputs=[];
 while(!s.end){
  let k=coach(s,a);
  if(late&&s.touch&&s.z<1000)k&=~64;
  step(s,k,a);
  if(inputs.at(-1)?.[0]===k)inputs.at(-1)[1]++;else inputs.push([k,1])
 }
 assert.equal(s.end,'Parked');
 const payload={token,contest,rules,name:pilot===pilot1?'Orion':'Atlas',country:pilot===pilot1?'IN':'JP',inputs,score:999999};
 const {verified}=await call('finish',pilot,payload,ts+100000);
 assert.equal(verified.points,s.points);
 return {payload,s}
}
test('two pilots share a verified ghost without exposing identity or control logs',async()=>{
 const {call}=setup();
 await call('race',pilot1,null,now,404);
 const first=await finish(call,pilot1,true);
 const {invite}=await call('board');
 const race=()=>call('race?code='+invite,pilot2);
 const before=await race();
 assert.equal(before.score,first.s.points);
 assert.equal((await call('board',pilot2)).tries,0);
 assert(!JSON.stringify(before).includes(pilot1));
 assert(!('inputs' in before));
 const win=await finish(call,pilot1,false,now+110000);
 await call('finish',pilot1,win.payload,now+220000,409);
 const after=await race();
 assert.ok(after.score>before.score);
 assert.equal(after.score,win.s.points);
 assert.equal(after.code,invite);
 assert.equal(ghostPose(after.samples,0).z,-2480);
 assert.equal(ghostPose(after.samples,win.s.t+300).z,Number(win.s.z.toFixed(2)));
 await finish(call,pilot1,true,now+240000);
 assert.deepEqual(await race(),after);
 await finish(call,pilot2);
 assert.equal((await call('board',pilot2)).tries,1);
 assert.equal((await call('board')).tries,3);
 const country=await call('competition?scope=country&country=JP');
 assert.equal(country.total,1);assert.equal(country.rank,null);assert.equal(country.rows[0].name,'Atlas');
 const weekly=await call('competition?scope=week');
 assert.deepEqual(weekly.rows.map(r=>r.rank),[1,1]);
 assert.equal(weekly.points,win.s.points);
 await call('race?code='+invite,pilot2,null,now+86400000,404);
});
test('period standings use current revisions, IST dates and distinct days',async()=>{
 const {db,call}=setup();
 const add=db.prepare('INSERT INTO results VALUES(?,?,?,?,?,?)');
 for(const [d,score] of [['2026-11-30',999],['2026-12-01',85],['2026-12-20',40],['2026-12-21',300],['2026-12-24',500],['2026-12-25',400]]){
  add.run(d+'@approach2-v1',pilot1,'One',score,'{}',now)
 }
 add.run('2026-12-24@approach2-stale',pilot1,'One',999,'{}',now);
 const week=await call('competition?scope=week');
 assert.equal(week.from,'2026-12-21');assert.equal(week.points,800);assert.equal(week.rows[0].days,2);
 assert.equal((await call('competition?scope=month')).points,925);
 assert.equal((await call('competition?scope=week',pilot1,null,Date.parse('2026-12-24T18:30Z'))).points,1200);
 await call('competition?scope=country&country=XX',pilot1,null,now,400)
});
test('presence groups simulated airports, counts one pilot per session and expires',async()=>{
 const {call}=setup();
 await call('presence',pilot1,{field:'DEL'});
 await call('presence',pilot1,{field:'HKG'});
 assert.deepEqual(await call('presence',pilot2,{field:'HKG'}),{online:2,fields:[{field:'HKG',n:2}]});
 assert.deepEqual(await call('presence',pilot2,{},now+46000),{online:1,fields:[]});
 await call('presence',pilot1,{field:'<script>'},now,400)
})
