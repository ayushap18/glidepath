import test from 'node:test';
import assert from 'node:assert/strict';
import {makePage} from '../scripts/page.mjs';

// Use the actual script shipped in the download so missing bundle members fail here.
const js=makePage(true).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const app=new Function('Image','Path2D',shared+'\nreturn {practiceFlight,lessonMask,coach,windAt,step,streaks,addFlight,milestones,pilotRank,flightXP,approachLevel,drawConsole,deckMarkup,initial,scheduled,approachRange};')(class{},class{});
const a=app.scheduled('2026-12-24');
const canvas=new Proxy({createLinearGradient(){return {addColorStop(){}}},measureText(v){return {width:String(v).length*7}}},{get:(o,k)=>o[k]??(()=>{})});
function verify(hits,w,h,actions){
 for(const action of actions)assert.ok(hits.some(([id])=>id===action),'Missing '+action);
 for(const [id,,x,y,width,height] of hits)assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=w+.01&&y+height<=h+.01,id+' extends past '+w+'x'+h)
}
test('dashboard exposes native controls and switches to reconnect when unavailable',()=>{
 const html=app.deckMarkup(a,true);
 for(const id of ['home','board','book','profile','settings','sound','service','desk','plate','hangar','motion','viewpoint','fly','guide','free','training','custom','extreme'])
  assert.ok(new RegExp('<button[^>]+data-act="'+id+'"').test(html),id);
 assert.ok(!html.includes('data-act="retry"'));
 const unavailable=app.deckMarkup({...a,city:'<tag>'},false);
 assert.ok(unavailable.includes('data-act="retry"')&&!unavailable.includes('data-act="fly"'));
 assert.ok(unavailable.includes('&lt;tag&gt;'))
});
test('bundled instruments paint and expose steering, GPS, throttle and brakes',()=>{
 for(const [w,h] of [[1440,254],[320,290],[390,344],[844,144],[1024,170]]){
  const hits=app.drawConsole(canvas,w,h,a,app.initial(a),0,[],0,false,false);
  verify(hits,w,h,['plate','range','thrust','key1','key2','key4','key8','key16','key32','key64'])
 }
});
test('GPS auto range closes on approach, manual scales stay fixed',()=>{
 const s=app.initial(a);
 assert.equal(app.approachRange(s,a,0),3100);
 s.z=-80;
 assert.equal(app.approachRange(s,a,0),450);
 assert.equal(app.approachRange(s,a,1),900);
 assert.equal(app.approachRange(s,a,2),3600);
});

test('shared flight links only appear on Pages and competition only on connected builds',()=>{
 for(const [offline,host,action] of [[true,'ayushap18.github.io','online'],[true,'',''],[false,'localhost','competition']]){
  const make=new Function('Image','Path2D','location',shared.replace('const OFFLINE=true','const OFFLINE='+offline)+'\nreturn deckMarkup;')(class{},class{},{hostname:host});
  for(const id of ['online','competition'])assert.equal(make(a,true).includes('data-act="'+id+'"'),action===id)
 }
});

test('pilot progression and approach conditions are derived from flight data',()=>{
 assert.equal(app.flightXP({end:'Parked',points:899}),89);
 assert.equal(app.flightXP({end:'Stall',points:500}),0);
 assert.equal(app.pilotRank(125).fraction,.5);
 assert.equal(app.pilotRank(250).name,'First officer');
 assert.equal(app.pilotRank(3200).fraction,1);
 assert.equal(app.approachLevel({...a,wind:a.heading,light:'Day'}),'Easy');
 assert.equal(app.approachLevel({...a,wind:a.heading+90,speed:9,light:'Night'}),'Hard');
});
test('manual landing streaks count distinct days and expire after a missed day',()=>{
 const days=['2026-12-30','2026-12-31','2027-01-01','2027-01-01'];
 const flight={end:'Parked',points:910,gates:3,stop:-8};
 const p=days.reduce((p,day)=>app.addFlight(p,{...flight,day}),{days:[],landings:0,best:0});
 assert.equal(p.landings,4);
 assert.equal(app.addFlight(p,{end:'Stall',day:'2027-01-02'}),p);
 assert.deepEqual(app.streaks(p.days,'2027-01-01'),{current:3,longest:3,done:true});
 assert.deepEqual(app.streaks(p.days,'2027-01-02'),{current:3,longest:3,done:false});
 assert.deepEqual(app.streaks(p.days,'2027-01-03'),{current:0,longest:3,done:false});
 assert.equal(app.milestones(p,3).filter(b=>b[3]).length,5);
 const later=app.addFlight(p,{...flight,day:'2027-01-04',points:250,gates:1,stop:40});
 assert.equal(app.milestones(later,3).filter(b=>b[3]).length,5);
 assert.equal(app.streaks(later.days,'2027-01-04').current,1);
});
test('practice setup keeps ranked fields separate and applies custom settings',()=>{
 const options={airport:'BOM',distance:'4800',light:'Night',speed:'0',wind:'110',visibility:'750',rain:true,guide:false};
 const custom=app.practiceFlight('custom',options,a.day);
 assert.equal(custom.speed,0);assert.equal(custom.distance,4800);
 assert.equal(custom.light,'Night');assert.equal(custom.visibility,750);
 assert.equal(custom.guide,false);assert.equal(custom.rain,true);
 const free=app.practiceFlight('free',options,a.day);
 assert.equal(free.speed,14);assert.equal(free.rain,undefined);
 assert.deepEqual(a,app.scheduled(a.day));
 const p={days:[],landings:0};
 assert.equal(app.addFlight(p,{mode:'free',end:'Parked',points:999}),p)
});
test('training overrides only the controls outside each drill',()=>{
 for(const [drill,bits] of [['steer',3],['pitch',12],['full',127]]){
  const config=app.practiceFlight('training',{airport:'DEL',drill},a.day),s=app.initial(config);
  const teacher=app.coach(s,config);
  for(const m of [0,1,2,4,8,16,32,64,127]){
   const result=app.lessonMask(config,s,m);
   assert.equal(result&bits,m&bits);assert.equal(result&~bits,teacher&~bits)
  }
 }
});
test('each storm preset has gusts, rain and a flyable approach',()=>{
 for(const storm of ['squall','monsoon','night']){
  const config=app.practiceFlight('extreme',{airport:'DEL',storm},a.day),s=app.initial(config);
  assert(config.rain&&config.visibility<2000);
  assert.notEqual(app.windAt(config,0,100).speed,app.windAt(config,75,100).speed);
  while(!s.end)app.step(s,app.coach(s,config),config);
  assert.equal(s.end,'Parked')
 }
});
