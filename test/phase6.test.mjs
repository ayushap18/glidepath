import test from 'node:test'
import assert from 'node:assert/strict'
import {makePage} from '../scripts/page.mjs'
import {handleApi} from '../server/api.js'
import {initial,step,coach,RULES,validate} from '../src/flight.js'
const js=makePage(true).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const {practiceAirports,filmFrames,sampleFilm,flightLens,showcase,flightWorld}=new Function('Image','Path2D',shared+'\nreturn {practiceAirports,filmFrames,sampleFilm,flightLens,showcase,flightWorld};')(class{},class{});
test('37 fields replay to the same stop without accessing any UI, storage or network',()=>{
 assert.equal(new Set(practiceAirports.map(x=>x.icao)).size,37);
 for(const a of practiceAirports){
  validate({...a,day:'2026-12-25'},'2026-12-25')
  const s=initial(a),controls=[];
  while(!s.end){
   const mask=coach(s,a);step(s,mask,a);controls.push([mask,1])
  }
  const film={airport:a,controls,rules:RULES,end:s.end,points:s.points};
  const {frames,touch}=filmFrames(film);
  assert.equal(s.end,'Parked');assert.equal(frames.length,s.t+1);
  assert.equal(frames.at(-1).z,s.z);assert.ok(!frames[touch-1].touch&&frames[touch].touch);
  const halfway=sampleFilm(frames,touch-.5);
  assert.equal(halfway.t,touch-.5);assert.equal(halfway.touch,null);
  for(const mode of [3,4])assert.ok(flightLens(a,halfway,mode,1280,720).every(Number.isFinite))
 }
})
test('showcase uses a real landing and rejects damaged recordings',()=>{
 const film=showcase()
 assert.equal(film.end,'Parked')
 assert.ok(flightWorld(film.airport).every(mesh=>mesh.every(Number.isFinite)))
 assert.throws(()=>filmFrames({...film,controls:[[0,1]]}))
 assert.throws(()=>filmFrames({...film,rules:'obsolete'}))
})
test('METAR validates station, rejects stale data and caches recent observations',async t=>{
 const now=Date.now();
 const get=id=>handleApi(new Request('https://example.test/api/weather?station='+id),{},now)
 const mock=t.mock.method(globalThis,'fetch',async url=>Response.json([{icaoId:new URL(url).searchParams.get('ids'),obsTime:(now-(url.includes('VHHH')?9000000:0))/1000,wspd:18,wdir:180,visib:2,wxString:'TSRA'}]))
 assert.equal((await get('123')).status,400)
 assert.equal((await get('VHHH')).status,503)
 assert.deepEqual(await (await get('OMDB')).json(),{time:now,wind:180,speed:18,visibility:3218,rain:true,storm:true})
 await get('OMDB');assert.equal(mock.mock.callCount(),2)
})
