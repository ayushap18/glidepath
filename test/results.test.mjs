import test from 'node:test';
import assert from 'node:assert/strict';
import {makePage} from '../scripts/page.mjs';
import {initial,scheduled,step,RULES} from '../src/flight.js';

const js=makePage(false).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const {showcase,analyseFlight,scoreRows,resultBody,replayEvents,stopLabel}=new Function('Image','Path2D',shared+'\nreturn {showcase,analyseFlight,scoreRows,resultBody,replayEvents,stopLabel};')(class{},class{});
const airport=scheduled('2026-12-25');

test('landing report reconciles the four scores and keeps ranked actions out of demos',()=>{
 const film=showcase(airport),d=analyseFlight(film),rows=scoreRows(d.stats);
 assert.equal(d.stats.end,'Parked');
 assert.equal(rows.reduce((sum,row)=>sum+row.points,0),film.points);
 assert.deepEqual(rows.map(r=>r.cap),[300,300,240,160]);
 assert.equal(d.rate(d.airEnd),-d.stats.sink);
 const html=resultBody(d,film);
 assert.match(html,/Score not submitted/);
 assert.doesNotMatch(html,/NaN|undefined|data-act="(card|competition|board)"/);
 const ranked=resultBody(d,{...film,demo:false},'',null,true);
 for(const id of ['debrief','cinema','home','fly','card','competition','board'])assert.match(ranked,new RegExp('data-act="'+id+'"'));
 assert.equal(stopLabel(0),'On target');
 assert.equal(stopLabel(-0.6),'0.6 m short');
 assert.equal(stopLabel(24.5),'24.5 m long')
});

test('timeline uses actual gate crossings, touchdown and first braking tick',()=>{
 const d=analyseFlight(showcase(airport)),events=replayEvents(d.frames,d.touch);
 assert.equal(d.frames[0].gates.length,0);
 assert.deepEqual(events.map(e=>e[1]),['Gate 1','Gate 2','Gate 3','Touchdown','Brakes']);
 for(const [i,,kind] of events.slice(0,3)){
  assert.equal(d.frames[i].gates.length,d.frames[i-1].gates.length+1);
  assert.equal(kind,d.frames[i].gates.at(-1).ok?'passed':'missed')
 }
 assert.equal(events[3][0],d.touch);assert.equal(events[4][0],d.brake)
});

test('failed approach has no invented contact, brake markers, score or download',()=>{
 const s=initial(airport);
 while(!s.end)step(s,16,airport);
 const film={airport,controls:[[16,s.t]],end:s.end,points:0,rules:RULES};
 const d=analyseFlight(film),html=resultBody(d,film);
 assert.equal(d.touch,-1);
 assert.ok(scoreRows(d.stats).every(row=>row.points===0));
 assert.ok(replayEvents(d.frames,d.touch).every(e=>!['contact','brake'].includes(e[2])));
 assert.match(html,/No points awarded/);assert.doesNotMatch(html,/NaN|undefined|data-act="card"/)
});
