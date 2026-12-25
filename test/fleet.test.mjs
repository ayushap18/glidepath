import test from 'node:test'
import assert from 'node:assert/strict'
import {makePage} from '../scripts/page.mjs'
import {RULES,aircraftFor,fleet,initial,step,coach,replay,scheduled,flightLimit,target} from '../src/flight.js'

const js=makePage(true).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const app=new Function('Image','Path2D',shared+'\nreturn {practiceAirports,practiceFlight,filmFrames,flightLens,airliner,windshieldMesh};')(class{},class{});
const day='2026-12-24';
test('aircraft selection is confined to practice and cannot change the ranked replay',()=>{
 const a=scheduled(day)
 for(const f of fleet){
  const daily={...a,aircraft:f.code}
  assert.equal(aircraftFor(daily).code,'A320')
  assert.deepEqual(initial(daily),initial(a))
  assert.equal(target(daily),target(a))
  assert.equal(flightLimit(daily),135)
  for(const mode of ['free','custom','training','extreme']){
   const p=app.practiceFlight(mode,{airport:'DEL',aircraft:f.code,storm:'squall',drill:'full',speed:12,wind:200,distance:2480,light:'Day',visibility:0},day)
   assert.equal(aircraftFor(p).code,f.code)
  }
 }
})
test('fleet models, lenses and windshields have finite geometry',()=>{
 assert.equal(new Set(fleet.map(f=>f.ref)).size,6)
 for(const f of fleet){
  const a={...scheduled(day),mode:'free',aircraft:f.code}
  for(const mesh of [app.airliner(a),app.windshieldMesh(a)]){
   assert.ok(mesh.length>0&&mesh.length%30===0&&mesh.every(Number.isFinite))
  }
  for(let mode=0;mode<5;mode++){
   const lens=app.flightLens(a,initial(a),mode,1280,720)
   assert.ok(lens.every(Number.isFinite));assert.equal(lens[39],f.engines)
  }
 }
})
test('all 222 fleet and field combinations can park and replay the same flight',()=>{
 for(const f of fleet)for(const airport of app.practiceAirports){
  const a={...airport,mode:'free',aircraft:f.code},s=initial(a),controls=[]
  while(!s.end){
   const k=coach(s,a)
   if(controls.at(-1)?.[0]===k)controls.at(-1)[1]++;else controls.push([k,1])
   step(s,k,a)
  }
  assert.equal(s.end,'Parked',f.code+' '+a.iata)
  assert.equal(replay(a,controls).points,s.points)
  const film=app.filmFrames({airport:a,controls,points:s.points,end:s.end,rules:RULES})
  assert.equal(film.frames.at(-1).z,s.z)
 }
})

test('hangar choice overrides a saved Free Flight selection and reaches launch',()=>{
 const state={},saved={'setup-free':{aircraft:'C172',airport:'DEL'}};
 let markup='',started=false;
 const form={querySelector:()=>null},brief={},specs={};
 const elements={'#fleetSelect':{value:'B747'},'#modeForm':form,'#modeBrief':brief,'#fleetSpecs':specs};
 const actions=js.slice(js.indexOf('function act(id,el)'),js.indexOf("document.addEventListener('click'",js.indexOf('function act(id,el)')));
 const run=new Function('Image','Path2D','$','state','load','save','resetDeck','modal','FormData','start',shared+"\n"+actions+'\nlet starting=false;home=resetDeck;return act');
 class Fields{
  constructor(){
   const values=[...markup.matchAll(/<select name="(.*?)">([^]*?)<\/select>/g)].map(([,key,opts])=>[key,opts.match(/value="([^"]+)" selected/)[1]]);
   return values
  }
 }
 const act=run(class{},class{},q=>elements[q],state,(k,d)=>saved[k]??d,(k,v)=>saved[k]=v,()=>{},(id,name,html)=>markup=html,Fields,()=>started=true);
 act('fleetFly');
 assert.match(specs.innerHTML,/152 kt/);
 assert.match(specs.innerHTML,/4 jets/);
 form.onsubmit({preventDefault(){}});
 assert.ok(started);
 assert.equal(state.practice.aircraft,'B747');
 assert.equal(state.practice.mode,'free');
 assert.equal(state.practice.iata,'DEL');
})
