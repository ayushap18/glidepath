import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Run the actual startup and event handlers with controllable request ordering.
const ui=readFileSync('src/ui.js','utf8'),cockpit=readFileSync('src/cockpit.js','utf8');
function client(){
 const requests=[],events={},messages=[],state={view:'home',modal:'',ready:false},cache={},pref={name:'Pilot',country:'IN'};
 const ctx={state,pref,cache,OFFLINE:false,starting:false,location:{hash:''},
  window:{addEventListener:(name,cb)=>events[name]=cb},panel:{open:false},root:{},
  $:()=>null,home(){state.view='home';ctx.homes++},homes:0,
  load:()=>null,redrawDeck(){},reportTraffic(){},openInvite(){},toast:t=>messages.push(t),
  api:path=>new Promise((resolve,reject)=>requests.push({path,resolve,reject}))};
 runInNewContext(ui.slice(ui.indexOf('let boardRequest'),ui.indexOf('setInterval(countdown')),ctx);
 return {ctx,state,requests,messages,events}
}

test('a late failed standings request cannot interrupt a practice flight',async()=>{
 const {ctx,state,requests,messages}=client();
 const boot=ctx.boot();
 requests[0].resolve({contest:'first'});await Promise.resolve();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(requests[1].path,'board');
 state.view='flight';
 requests[1].reject(Error('unavailable'));await boot;
 assert.equal(state.view,'flight');assert.equal(ctx.homes,1);
 assert.equal(state.ready,true);assert.deepEqual(messages,[])
});

test('only the latest challenge load can update the deck',async()=>{
 const {ctx,state,requests}=client();
 const first=ctx.boot(),second=ctx.boot();
 requests[1].resolve({contest:'new'});
 await new Promise(resolve=>setImmediate(resolve));
 requests[2].resolve({contest:'new',best:800});await second;
 requests[0].resolve({contest:'old'});await first;
 assert.equal(state.contest,'new');assert.equal(state.board.best,800);assert.equal(ctx.homes,1)
});

test('profile changes reach other tabs without clobbering unrelated cached records',()=>{
 const {ctx,events}=client();
 const profile=ctx.pref;
 ctx.cache.log=['old'];ctx.cache.pilotXP=420;
 ctx.load=key=>key==='prefs'?{name:'Aviator',country:'CA'}:null;
 events.storage({key:'gp1:prefs'});events.storage({key:'gp1:log'});
 assert.equal(profile.name,'Aviator');assert.equal(profile.country,'CA');
 assert.equal(ctx.cache.log,undefined);assert.equal(ctx.cache.pilotXP,420);
 events.storage({key:'other:pilotXP'});assert.equal(ctx.cache.pilotXP,420)
});

test('same-tab links navigate the dashboard and never take over a flight',()=>{
 const {ctx,state,events}=client();
 const visits=[];
 ctx.board=()=>visits.push('board');ctx.showProfile=()=>visits.push('profile');
 state.ready=true;ctx.location.hash='#leaderboard';events.hashchange();
 ctx.location.hash='#profile';events.hashchange();
 state.view='flight';events.hashchange();
 assert.deepEqual(visits,['board','profile'])
});

test('a late start ticket cannot replace another screen or discard the prior retry',async()=>{
 const {ctx,state,requests}=client();
 Object.assign(state,{ready:true,contest:'A',rules:'r',board:{tries:1}});
 ctx.pref.audio=false;ctx.RULES='r';ctx.pendingFlight={payload:'pending'};
 runInNewContext(cockpit.slice(cockpit.indexOf('async function start'),cockpit.indexOf('function animate')),ctx);
 const pending=ctx.start(false);
 assert.equal(requests[0].path,'start');
 state.modal='settings';requests[0].resolve({token:'test',rules:'r',tries:2});await pending;
 assert.equal(state.view,'home');assert.equal(state.modal,'settings');
 assert.equal(ctx.pendingFlight.payload,'pending');assert.equal(ctx.starting,false);
 assert.equal(requests[1].path,'board');requests[1].resolve({contest:'A',tries:2})
});

test('an expired restart cannot send a resumed flight back to the deck',async()=>{
 const {ctx,state,requests,messages}=client();
 Object.assign(state,{view:'flight',modal:'pause',ready:true,contest:'A',rules:'r'});
 ctx.pref.audio=false;ctx.RULES='r';
 ctx.leave=()=>assert.fail('Unexpected reload');
 runInNewContext(cockpit.slice(cockpit.indexOf('async function start'),cockpit.indexOf('function animate')),ctx);
 const pending=ctx.start(false);
 state.modal='';requests[0].reject(Error('The daily flight changed.'));
 await pending;assert.equal(ctx.starting,false);assert.deepEqual(messages,[])
});
