import test from 'node:test';
import assert from 'node:assert/strict';
import {makePage} from '../scripts/page.mjs';

// Use the actual script shipped in the download so missing bundle members fail here.
const js=makePage(true).split('<script>')[1].split('</script>')[0];
const shared=js.slice(0,js.indexOf('const cache={}')).replace(/^const \$=s=>document.*$/m,'');
const app=new Function('Image','Path2D',shared+'\nreturn {drawConsole,drawDeck,deckHeight,initial,scheduled,approachRange};')(class{},class{});
const a=app.scheduled('2026-12-24');
const canvas=new Proxy({createLinearGradient(){return {addColorStop(){}}},measureText(v){return {width:String(v).length*7}}},{get:(o,k)=>o[k]??(()=>{})});
function verify(hits,w,h,actions){
 for(const action of actions)assert.ok(hits.some(([id])=>id===action),'Missing '+action);
 for(const [id,,x,y,width,height] of hits)assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=w+.01&&y+height<=h+.01,id+' extends past '+w+'x'+h)
}
test('dashboard includes aircraft inspection and keeps actions in bounds',()=>{
 for(const [w,v] of [[320,680],[390,844],[800,760],[1024,768],[1440,900]]){
  const h=app.deckHeight(w,v);
  verify(app.drawDeck(canvas,w,h,a,{best:null},[],{audio:false},true,{complete:false}),w,h,['hangar','fly','guide'])
 }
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

test('Pages offers a separate shared flight on desktop and mobile',()=>{
 const pages=new Function('Image','Path2D','location',shared+'\nreturn drawDeck;')(class{},class{},{hostname:'ayushap18.github.io'});
 for(const [w,h] of [[320,1224],[1440,900]]){
  const hits=pages(canvas,w,h,a,{best:null},[],{audio:false},true,{complete:false});
  verify(hits,w,h,['online','fly','guide','hangar']);
  const [,,x,y,b,d]=hits.find(([id])=>id==='online');
  for(const [id,,u,v,p,q] of hits)if(id!=='online')assert.ok(x+b<=u||u+p<=x||y+d<=v||v+q<=y,id);
 }
});
