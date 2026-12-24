import test from 'node:test';
import assert from 'node:assert/strict';
import {makePage} from '../scripts/page.mjs';
import {step,coach,initial,stats,RULES,replay,scheduled,brakeRate} from '../src/flight.js';
const js=makePage(true).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const app=new Function('Image','Path2D',shared+'\nreturn {emptyRecord,gradeOperation,operation,dispatch,enabledFleet,qualifications,emergencies,analyseFlight,approachChart,addTimeAndStamp,practiceAirports,passportRegions,runwayDiagram};')(class{},class{});
const day='2026-12-25';
function fly(a,manual=false){
 const s=initial(a),controls=[];
 while(!s.end){
  const k=manual?0:coach(s,a);
  step(s,k,a);
  if(controls.at(-1)?.[0]===k)controls.at(-1)[1]++;else controls.push([k,1]);
 }
 const result=stats(s,a),film={airport:a,controls,rules:RULES,points:s.points,end:s.end};
 return {result,film}
}
test('licences gate assignments, and rewards are idempotent across browser saves',()=>{
 let book=app.emptyRecord();
 assert.throws(()=>app.operation('CPL',book,day));
 assert.throws(()=>app.operation(app.dispatch(day)[0].id,book,day,'A380'));
 for(const q of app.qualifications){
  const a=app.operation(q.id,book,day),{result}=fly(a);
  assert.equal(app.gradeOperation(book,a,{...result,points:q.min-1}).pass,false);
  assert.equal(app.gradeOperation(book,a,{...result,sink:q.sink+1}).pass,false);
  assert.equal(app.gradeOperation(book,a,result).xp,q.xp);
  book=JSON.parse(JSON.stringify(book));
  assert.equal(app.gradeOperation(book,a,result).xp,0);
  assert.ok(q.grant.every(c=>app.enabledFleet(book).includes(c)))
 }
 assert.equal(app.enabledFleet(book).length,6)
});
test('monthly assignments rotate and bonus triggers on the fifth distinct pass only',()=>{
 const book=app.emptyRecord();
 for(const date of [day,'2026-12-26','2027-01-01'])for(const job of app.dispatch(date)){
  const a=app.operation(job.id,book,date,'C172'),{result}=fly(a);
  assert.equal(app.gradeOperation(book,a,result).xp,job.xp+(book.jobs===5?150:0));
  assert.equal(app.gradeOperation(book,a,result).xp,0)
 }
 assert.equal(book.seasons['2026-12'].count,6);assert.equal(book.seasons['2027-01'].count,3)
});
test('emergencies alter flight dynamics, replay correctly and stay isolated from daily',()=>{
 const book=app.emptyRecord();
 for(const j of app.emergencies){
  const a=app.operation(j.id,book,day),{film,result}=fly(a);
  assert.equal(app.gradeOperation(book,a,result).pass,true);
  assert.deepEqual(replay(a,film.controls),result);
  const d=app.analyseFlight(film);
  assert.equal(d.stats.points,result.points);assert.ok(d.brake>d.touch&&d.touch>0);
  assert.equal(d.rate(d.touch),-result.sink);
  assert.doesNotMatch(app.runwayDiagram(d),/NaN/);
  const normal={...a,mode:'free'};
  if(j.id==='brakes')assert.ok(brakeRate(a)<brakeRate(normal));
  else{
   const x=initial(a),y=initial(normal);
   for(let t=0;t<750;t++){step(x,0,a);step(y,0,normal)}
   assert.notEqual(x.x,y.x)
  }
  const daily=scheduled(day),regular=initial(daily),injected=initial(daily);
  for(let t=0;t<780;t++){step(regular,0,daily);step(injected,0,{...daily,job:j})}
  assert.deepEqual(regular,injected)
 }
});
test('passport imports older log entries and keeps one stamp per airport',()=>{
 const book=app.emptyRecord();
 for(const a of app.practiceAirports){
  assert.ok(app.passportRegions[a.iata]);
  const old={city:a.city,day,runway:a.runway,seconds:70,end:'Parked'};
  assert.equal(app.addTimeAndStamp(book,{...old,end:'Stall'}),undefined);
  assert.equal(app.addTimeAndStamp(book,old),a.iata);
  assert.equal(app.addTimeAndStamp(book,old),undefined)
 }
 assert.equal(Object.keys(book.stamps).length,37);assert.equal(book.seconds,37*210)
});
test('analysis handles an aborted approach without inventing a touchdown',()=>{
 const a=scheduled(day),s=initial(a);s.end='';
 const controls=[];while(!s.end){step(s,16,a);controls.push([16,1])}
 const d=app.analyseFlight({airport:a,controls,rules:RULES,points:0,end:s.end});
 assert.equal(d.td,null);assert.equal(d.brake,-1);assert.ok(d.notes.length);
 assert.doesNotMatch(app.approachChart(d,'test','Height','ft',f=>f.h,()=>0).html,/NaN/)
});
