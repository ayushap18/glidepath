import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {makeDB} from '../server/sqlite.js';
import pages,{restoreClassic} from '../server/pages.js';
import {handleApi} from '../server/api.js';
import {RULES,scheduled} from '../src/flight.js';

const day='2026-12-24',now=Date.parse(day+'T09:00:00Z');
const player='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',origin='https://glidepath-3d.pages.dev';
function fixture(){
 const db=new DatabaseSync(':memory:');
 for(const migration of ['0000_glidepath','0001_attempts','0002_competition'])db.exec(readFileSync('drizzle/'+migration+'.sql','utf8'));
 const DB=makeDB(db);
 async function api(path,data,ts=now){
  const r=await handleApi(new Request(origin+'/api/'+path,{method:data?'POST':'GET',headers:{origin,cookie:'gp_id='+player,'content-type':'application/json'},body:data?JSON.stringify(data):undefined}),{DB},ts);
  assert.equal(r.status,200);return r.json()
 }
 return {db,DB,api}
}
test('Cloudflare ranks only the latest physics and never trusts a supplied hosted identity',async t=>{
 const {DB}=fixture();
 t.mock.method(Date,'now',()=>now);
 t.mock.method(globalThis,'fetch',()=>assert.fail('No shared server required for new pilots'));
 const response=await pages.fetch(new Request(origin+'/api/day',{headers:{'oai-authenticated-user-id':'owner'}}),{DB,OWNER_ID:'owner'});
 const info=await response.json();
 assert.equal(info.rules,RULES);assert.deepEqual(info.a,scheduled(day));assert(!info.admin);
 assert.match(response.headers.get('set-cookie'),/gp_id=/);
 const stale=await pages.fetch(new Request(origin+'/api/start',{method:'POST',headers:{origin,cookie:'gp_id='+player,'content-type':'application/json'},body:JSON.stringify({contest:day+'@v1',rules:'classic'})}),{DB});
 assert.equal(stale.status,409)
});
test('unclaimed scores survive and only a verified returning pilot inherits the previous best',async t=>{
 const {db,DB,api}=fixture(),{contest,rules}=await api('day');
 const stats={legacy:true,sink:240,offset:1,stop:4,touch:300,seconds:75,gates:3,parts:[290,220,180,33]};
 db.prepare('INSERT INTO results VALUES(?,?,?,?,?,?)').run('legacy:'+day,'classic:1','SameName',723,JSON.stringify(stats),now-100);
 let me=false;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  assert.equal(options.headers.cookie,'gp_id='+player);
  return Response.json({contest:day+'@v1',rows:[{...stats,name:'SameName',score:723,me}]})
 });
 await restoreClassic(DB,player);
 const prior=await api('board');
 assert.equal(prior.best,null);assert.equal(prior.rows[0].score,723);assert.equal(prior.rows[0].tries,null);
 me=true;await restoreClassic(DB,player);await restoreClassic(DB,player);
 assert.equal((await api('board')).best,723);
 const {token,tries}=await api('start',{contest,rules});assert.equal(tries,1);
 await api('finish',{contest,rules,token,name:'Pilot',country:'IN',inputs:[[1,15],[0,1223],[8,68],[96,533]]},now+90000);
 const b=await api('board');
 assert.equal(b.rows.length,1);assert.equal(b.globalRows.length,1);
 assert.equal(b.rows[0].score,Math.max(723,db.prepare('SELECT score FROM results WHERE contest=?').get(contest).score));
 assert.equal(b.globalRows[0].score,b.best);
 assert.equal(b.rows[0].tries,1);assert.equal(b.globalRows[0].tries,1);
 assert.equal((await api('start',{contest,rules})).tries,2);
 const tomorrow=await api('board',null,now+86400000);
 assert.equal(tomorrow.rows.length,0);assert.equal(tomorrow.tries,0);
 assert.equal(tomorrow.globalRows[0].tries,2);assert.equal(tomorrow.record,b.best)
});
test('global rows count unique pilots, combine starts, and share tied ranks',async()=>{
 const {db,api}=fixture(),{contest}=await api('day');
 const put=db.prepare('INSERT INTO results VALUES(?,?,?,?,?,?)');
 for(const [p,c,score] of [[player,contest,750],[player,'older',900],['peer',contest,900],['third',contest,600]]){
  put.run(c,p,'Name',score,'{}',now);
  db.prepare('INSERT INTO attempts VALUES(?,?,?)').run(c,p,2)
 }
 const board=await api('board');
 assert.equal(board.globalTotal,3);assert.equal(board.dailyRank,2);assert.equal(board.globalRank,1);
 assert.deepEqual(board.globalRows.map(r=>r.rank),[1,1,3]);
 assert.equal(board.globalRows.find(r=>r.me).tries,4);assert.equal(board.tries,2);
 assert.equal(board.record,900);assert.equal(board.best,750)
});

test('pilot totals include tracked starts without scores and pilots outside the global top 100',async()=>{
 const {db,api}=fixture(),{contest}=await api('day');
 const put=db.prepare('INSERT INTO results VALUES(?,?,?,?,?,?)');
 const count=db.prepare('INSERT INTO attempts VALUES(?,?,?)');
 assert.equal((await api('board')).totalTries,0);
 count.run('prior',player,9);
 count.run(contest,player,3);
 const empty=await api('board');
 assert.equal(empty.totalTries,12);assert.equal(empty.tries,3);
 assert.equal(empty.record,null);assert.equal(empty.globalRank,null);
 put.run('prior',player,'Pilot',710,'{}',now);
 for(let i=0;i<100;i++)put.run('prior','peer'+i,'Pilot '+i,900,'{}',now);
 const full=await api('board');
 assert.equal(full.globalRows.length,100);assert.ok(!full.globalRows.some(row=>row.me));
 assert.equal(full.globalRank,101);assert.equal(full.record,710);
 assert.equal(full.totalTries,12);assert.equal(full.tries,3);assert.equal(full.best,null)
});
