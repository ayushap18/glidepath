import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {engine,makePage} from '../scripts/page.mjs';
import {initial,airports,step,coach} from '../src/flight.js';

const source=['scene','airframe','airport','shaders','renderer'].map(name=>readFileSync('src/'+name+'.js','utf8')).join('\n');
const graphics=new Function(engine()+'\n'+source+'\nreturn {flightWorld,flightLens,flightPasses,airliner}')();
const {flightWorld,flightLens,flightPasses,airliner}=graphics;
test('every mesh is complete and finite, including an uploaded runway with a suffix',()=>{
 for(const a of [airports[0],{...airports[1],runway:'18C',length:6000,width:30},airports[3]]){
  const meshes=flightWorld(a);
  assert.equal(meshes.length,8);
  for(const [i,m] of meshes.entries()){
   assert.equal(m.length%([3,6].includes(i)?10:30),0);
   assert(m.length>0&&m.every(Number.isFinite));
  }
  assert(meshes[5].length>100000);
 }
});
test('airframe is fully framed and larger than 70 percent of the viewport in level chase',()=>{
 const jet=airliner();
 const a=airports[0],s=initial(a);
 for(const [w,h] of [[1920,1080],[1280,800],[390,844],[844,390]]){
  const u=flightLens(a,s,0,w,h);
  let min=1,max=0,top=1,bottom=0;
  for(let i=0;i<jet.length;i+=10){
   const pr=u[13],x=jet[i]+u[8]-u[0],y=jet[i+1]*Math.cos(pr)+jet[i+2]*Math.sin(pr)+u[9]-u[1];
   const z=jet[i+2]*Math.cos(pr)-jet[i+1]*Math.sin(pr)+u[10]-u[2];
   const d=z*Math.cos(u[7])+x*Math.sin(u[7]);
   const fx=.5+.5*u[4]*(x*Math.cos(u[7])-z*Math.sin(u[7]))/d;
   const fy=.5-.5*(u[6]+u[5]*y/d);
   min=Math.min(min,fx);max=Math.max(max,fx);
   top=Math.min(top,fy);bottom=Math.max(bottom,fy);
  }
  assert(max-min>.70&&min>0&&max<1&&top>0&&bottom<1,JSON.stringify({w,h,min,max,top,bottom}));
 }
});
test('nose camera hides the jet and every airport has a finite view through touchdown',()=>{
 for(const a of airports){
  const s=initial(a);
  while(!s.end){
   if(s.t%24===0){
    for(const mode of [0,1,2]){
     const u=flightLens(a,s,mode,1280,720);
     assert(u.every(Number.isFinite));
     assert.equal(flightPasses(s,mode,true).includes(5),mode!==2);
     assert.equal(flightPasses(s,mode,true).includes(8),mode===2);
     assert.equal(flightPasses(s,mode,true).includes(4),!s.touch);
     assert(!flightPasses(s,mode,false).includes(4));
    }
   }
   step(s,coach(s,a),a);
  }
  assert.equal(s.end,'Parked');
  assert.equal(flightLens(a,s,0,1280,720)[23],1);
 }
});
test('offline game embeds the district, sky, interactive preview and both WebGL 2 shaders',()=>{
 const page=makePage(true);
 assert.equal(page.match(/data:image\/jpeg;base64,/g)?.length,2);
 assert(page.includes('<canvas id="preview"'));
 assert(page.includes("canvas.getContext('webgl2'"));
 assert(page.includes('const flightVertex=')&&page.includes('const flightFragment='));
 assert(!page.includes('<script src='));
});

test('dashboard flyby follows daily lighting and leaves the flight camera untouched',()=>{
 for(const light of ['Day','Dusk','Night']){
  const a={...airports[0],light},s=initial(a);
  const before=flightLens(a,s,2,720,320);
  for(const angle of [0,1.57,-3.1]){
   const lens=flightLens(a,s,5,340,190,1,angle);
   assert.ok(lens.every(Number.isFinite));
   assert.deepEqual([...lens.slice(21,23)],[Number(light==='Day'),Number(light==='Night')]);
   assert.deepEqual(flightPasses(s,5,false),[0,5,6])
  }
  assert.deepEqual(flightLens(a,s,2,720,320),before)
 }
});
