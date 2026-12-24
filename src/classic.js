// Pinned to the original shared competition (cca4d7d). Never selected by
// the modern scoring API, even if a client requests the classic rules.
import {RAD,HZ,STEP,GATES,START,bound,pathHeight,target,replayWith} from './flight.js';
export const classic=(()=>{
function initial(a){
 const rel=(a.wind-a.heading)*RAD, cross=-a.speed*.51444*Math.sin(rel),head=a.speed*.51444*Math.cos(rel);
 const x=(cross>0?-1:1)*(24+Math.abs(cross)*1.8);
 return {x,z:START,h:pathHeight(START),v:138,thrust:46,t:0,yaw:0,bank:0,stick:0,vs:-3.65,dx:cross,gs:71-head,cross,head,wind:cross,gates:[],touch:null,end:'',points:0,parts:[],braking:false};
}
function step(s,m,a){
 if(s.end)return;
 const btn=b=>Number(Boolean(m&b)),turn=btn(2)-btn(1),pitch=btn(8)-btn(4);
 s.t++;const sec=s.t*STEP;
 s.thrust=bound(s.thrust+STEP*28*(btn(16)-btn(32)),0,100);
 const blend=(x,y,k)=>x+(y-x)*Math.min(k*STEP,1);
 s.braking=!!(m&64)&&!!s.touch;
 if(!s.touch){
  s.wind=s.cross*(1+.085*Math.sin(sec*.53)+.038*Math.sin(sec*1.9));
  s.bank=blend(s.bank,turn*23,2.5);
  s.stick=blend(s.stick,pitch,3.2);
  s.v+=STEP*((s.thrust-46)*.095-(s.v-138)*.043-s.stick*2);
  const v=s.v*.51444;
  s.yaw=bound(s.yaw+STEP*(9.81*Math.tan(s.bank*RAD)/Math.max(40,v)/RAD),-32,32);
  s.dx=Math.sin(s.yaw*RAD)*v+s.wind;s.gs=Math.max(25,Math.cos(s.yaw*RAD)*v-s.head);
  const trim=-s.gs*.05241+(s.v-138)*.035-.06*Math.abs(s.bank)/20;
  s.vs=blend(s.vs,trim+s.stick*(s.h<10?bound(-trim-.4,2.1,3.55):4.35),2.7);
  s.h+=s.vs*STEP;s.z+=s.gs*STEP;s.x+=s.dx*STEP;
  if(s.gates.length<GATES.length&&s.z>=GATES[s.gates.length]){
   const err=Math.hypot(s.x/38,(s.h-pathHeight(s.z))/15);
   s.gates.push({accuracy:bound(1-Math.max(0,err-.24)*.82,0,1),ok:err<=1});
  }
  if(s.v<106||s.v>181)s.end=s.v<106?'Stall':'Overspeed';
  else if(Math.abs(s.x)>380||s.z>a.length-350)s.end='Missed approach';
  else if(s.h<=0){
   s.h=0;s.touch={sink:Math.round(Math.abs(s.vs)*196.85),offset:s.x,z:s.z,speed:s.v,bank:s.bank};
   if(s.z<0)s.end='Short of the runway';
   else if(Math.abs(s.x)>a.width/2-3)s.end='Outside the runway';
   else if(Math.abs(s.bank)>9)s.end='Wing strike';
   else if(s.touch.sink>860)s.end='Hard impact';
   else if(s.v<116||s.v>163)s.end='Unsafe touchdown speed';
   s.v=s.gs/.51444;s.vs=0;
  }
 }else{
  s.bank=blend(s.bank,0,5);s.stick=blend(s.stick,0,3);
  s.yaw=blend(s.yaw,turn*4.3,2.6);s.dx=blend(s.dx,Math.sin(s.yaw*RAD)*s.gs,3.8);
  s.gs=Math.max(0,s.gs+STEP*(s.thrust*.021-.54-(s.braking?3.15:0)));
  s.v=s.gs/.51444;s.z+=STEP*s.gs;s.x+=STEP*s.dx;
  if(Math.abs(s.x)>a.width/2-3)s.end='Runway excursion';
  else if(s.z>a.length)s.end='Runway overrun';
  else if(s.gs<.25){
   s.v=s.gs=s.dx=0;s.end='Parked';
   const td=s.touch,score=(cap,error,free,span)=>Math.round(cap*bound(1-Math.max(0,error-free)/span,0,1));
   s.parts=[Math.round(s.gates.reduce((x,g)=>x+g.accuracy*100,0)),score(300,td.sink,95,760),score(240,Math.abs(td.offset),.5,a.width/2),score(160,Math.abs(s.z-target(a)),2,190)];
   s.points=s.parts.reduce((a,b)=>a+b,0);
  }
 }
 if(!s.end&&s.t>=HZ*135)s.end='Time limit';
}
function coach(s,a){
 let m=0;
 if(s.touch){
  const remain=target(a)-s.z;
  if(s.thrust>0)m|=32;
  if(remain<s.gs*s.gs/7.38+1.25)m|=64;
  if(Math.abs(s.x+s.dx*.55)>1.5)m|=s.x+s.dx*.55>0?1:2;
  return m;
 }
 const v=s.v*.51444;
 const desired=bound(-s.x/5.6,-9,9);
 const moving=Math.sin(s.yaw*RAD)*v+s.cross+.39*9.81*Math.tan(s.bank*RAD);
 if(Math.abs(desired-moving)>.14)m|=desired>moving?2:1;
 const err=s.h-pathHeight(s.z);
 if(s.h<3.75)m|=8;
 else if(err+.65*(s.vs+s.gs*.0524)>.65)m|=4;
 else if(err+.65*(s.vs+s.gs*.0524)<-.65)m|=8;
 return m;
}

 return {initial,step,coach,replay:(a,inputs)=>replayWith(a,inputs,initial,step)}
})();
