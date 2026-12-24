import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {classic} from '../src/classic.js';
import {replay,scheduled} from '../src/flight.js';
import pages from '../server/pages.js';

// Public day response, 24 December 2026. Deliberately differs from scheduled().
const day='2026-12-24',contest=day+'@v1';
const a={...scheduled(day),heading:290,length:4430,lat:28.55563,lon:77.09519};
// Synthetic manual masks: left, neutral, flare, then S + Space to a full stop.
const parked=[[1,17],[0,1201],[8,83],[96,523]];
const rolling=[[1,15],[0,1223],[8,68],[96,535]];
const outside=[[1,12],[0,1226],[8,69],[96,535]];

test('matched classic manual rollout with held keys parks exactly once',()=>{
 const r=classic.replay(a,parked);
 assert.equal(r.end,'Parked');assert.equal(r.points,774);
 assert.throws(()=>classic.replay(a,[...parked,[96,1]]),/Parked.*1824 of 1825/);
 assert.throws(()=>classic.replay(a,[[1,17]]),/airborne/);
 assert.throws(()=>classic.replay(a,[[0,1248]]),/Outside the runway/);
});
test('same Delhi specification with mismatched rules reproduces both failures',()=>{
 assert.equal(replay(a,rolling).points,589);
 assert.equal(replay(a,outside).points,404);
 assert.throws(()=>classic.replay(a,rolling),/1841.*rolling at 1.92/);
 assert.throws(()=>classic.replay(a,outside),/Outside the runway.*1244 of 1842.*598/);
 assert.throws(()=>replay(scheduled(day),rolling),/Parked.*1839 of 1841/);
});
test('Pages selects only the upstream rules and forwards unchanged logs for authoritative verification',async t=>{
 let forwarded=0;
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  if(url.endsWith('/api/day'))return Response.json({contest,a});
  assert.ok(url.endsWith('/api/finish'));forwarded++;
  assert.deepEqual(JSON.parse(opts.body).inputs,parked);
  return Response.json({error:'Flight already recorded or expired.'},{status:409});
 });
 const origin='https://game.example';
 const send=(inputs,rules='classic')=>pages.fetch(new Request(origin+'/api/finish',{method:'POST',headers:{origin},body:JSON.stringify({contest,rules,inputs})}),{});
 const info=await pages.fetch(new Request(origin+'/api/day'),{});
 assert.equal((await info.json()).rules,'classic');
 assert.equal((await send(parked,'approach2')).status,409);
 assert.match((await (await send(rolling)).json()).error,/rolling/);
 assert.match((await (await send(outside)).json()).error,/Outside the runway/);
 assert.equal(forwarded,0);
 assert.equal((await send(parked)).status,409);
 assert.equal(forwarded,1)
});
function functions(file,start,end,context){
 const src=readFileSync('src/'+file+'.js','utf8');
 runInNewContext(src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start))),context);
}
test('an older board response cannot replace a newer best or rank',async()=>{
 const answers=[],state={contest,rules:'classic',view:'result'};
 const ctx={state,OFFLINE:false,api:()=>new Promise(resolve=>answers.push(resolve)),load:()=>({}),$:()=>null};
 functions('ui','let boardRequest','async function boot',ctx);
 const older=ctx.refreshBoard(),newer=ctx.refreshBoard();
 answers[1]({contest,best:770,rows:[{me:true,rank:1}]});await newer;
 answers[0]({contest,best:723,rows:[]});await older;
 assert.equal(state.board.best,770);assert.equal(state.board.dailyRank,1)
});
test('only temporary failures retry, with the same session and exact controls',async()=>{
 const sent=[],msg={},ctx={state:{contest,board:{best:774}},$:()=>msg,save:()=>{},esc:x=>x,refreshBoard:async()=>{},
  api:async(path,payload)=>{sent.push(payload);throw Object.assign(Error('Rejected'),{status:sent.length===1?503:400})}};
 functions('cockpit','async function recordOnline','function finishFlight',ctx);
 const flight={payload:{contest,inputs:parked,token:'test'},airport:a};
 await ctx.recordOnline(flight);assert.match(msg.innerHTML,/Retry submission/);
 await ctx.recordOnline(flight);assert.doesNotMatch(msg.innerHTML,/Retry submission/);
 await ctx.recordOnline(flight);assert.equal(sent.length,2);assert.equal(sent[0],sent[1])
});

test('manual animation stops recording on the exact parking tick during frame catch-up',()=>{
 const noop=()=>{};
 const ctx={classic,state:{view:'flight',rules:'classic'},paused:false,acc:0,clock:0,pressed:0,
  pointers:new Map(),STEP:1/30,HZ:30,drag:false,orbit:0,powerAim:null,frameTick:-1,
  inputs:[],trail:[],demonstration:false,flightAirport:()=>a,chime:noop,volume:noop,drawHud:noop,
  finishFlight:()=>{ctx.state.view='result'},requestAnimationFrame:noop};
 functions('cockpit','function dailyModel','async function start',ctx);
 ctx.activeRules=ctx.dailyModel();ctx.sim=ctx.activeRules.initial(a);
 functions('cockpit','function animate','function setText',ctx);
 let tick=0;
 for(const [mask,count] of parked){
  ctx.pressed=mask;
  for(let i=0;i<count;i++){
   tick++;
   ctx.animate((tick+.01)*1000/30+(tick===1824?180:0))
  }
 }
 assert.equal(ctx.sim.end,'Parked');assert.equal(ctx.sim.t,1824);
 assert.equal(JSON.stringify(ctx.inputs),JSON.stringify(parked));
 assert.equal(ctx.sim.points,classic.replay(a,ctx.inputs).points)
});
