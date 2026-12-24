import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {HZ,pathHeight} from '../src/flight.js';

test('voice respects mute, pause, demo, altitude crossings and rollout',()=>{
 const calls=[];
 const context={HZ,pathHeight,pref:{audio:true},paused:false,demonstration:false,
  audio:{ctx:{createBufferSource:()=>({connect(){},stop(){},start(_,offset){calls.push(offset/2)}})}}};
 runInNewContext(readFileSync(new URL('../src/instructor.js',import.meta.url),'utf8')+'\nvoiceBuffer={};',context);
 const s={h:120,z:-2000,t:0,v:124,x:0};
 context.beginInstruction(s);
 for(const field of ['paused','demonstration']){
  context[field]=true;context.instruct(s,'');context[field]=false
 }
 context.pref.audio=false;context.instruct(s,'');context.pref.audio=true;
 context.pref.voice=false;context.instruct(s,'');context.pref.voice=true;
 assert.deepEqual(calls,[]);
 for(const h of [120,119,60,62,59,30,15,4,3]){
  s.h=h;context.instruct(s,'')
 }
 s.touch={};context.instruct(s,'Coast');context.instruct(s,'Brake now');context.instruct(s,'Brake now');
 assert.deepEqual(calls,[2,7,8,9,10,11])
});
