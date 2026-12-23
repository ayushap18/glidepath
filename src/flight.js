// Shared by the browser, the server replay validator and the flight tests.
// Distances are metres in a local east/right, forward runway frame. Headings are degrees.
export const RAD=Math.PI/180, HZ=30, STEP=1/HZ, GATES=[-1900,-1120,-425], START=-2480;
export const bound=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const istDay=(ms=Date.now())=>new Date(ms+19800000).toISOString().slice(0,10);
export const plusDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const airports=[
 ['Mumbai','BOM','VABB','Chhatrapati Shivaji Maharaj International','27',270,3509,60,19.088699,72.867897,39,322,14,'Dusk'],
 ['New Delhi','DEL','VIDP','Indira Gandhi International','29L',290,4430,60,28.55563,77.09519,777,258,11,'Day'],
 ['Kochi','COK','VOCI','Cochin International','09',90,3400,45,10.151047,76.400838,30,126,12,'Night'],
 ['Bengaluru','BLR','VOBL','Kempegowda International','27R',270,4000,45,13.1979,77.706299,3000,310,8,'Day'],
 ['Goa','GOI','VOGO','Dabolim Airport','26',260,3458,45,15.380062,73.833328,150,217,16,'Dusk'],
 ['Chennai','MAA','VOMM','Chennai International','07',70,3661,45,12.990005,80.169296,52,15,10,'Night'],
 ['Hyderabad','HYD','VOHS','Rajiv Gandhi International','27L',270,4260,60,17.231318,78.429855,2024,243,13,'Dusk']
].map(([city,iata,icao,name,runway,heading,length,width,lat,lon,elevation,wind,speed,light])=>({city,iata,icao,name,runway,heading,length,width,lat,lon,elevation,wind,speed,light}));
export function scheduled(day){
 const n=Math.round((Date.parse(day)-Date.parse('2026-12-23'))/86400000);
 return {day,...airports[((n%7)+7)%7]};
}
export function validate(input,today){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Choose one airport JSON object.');
 const a={};
 for(const k of Object.keys(scheduled(today))){
  if(!(k in input))throw Error('Missing '+k+'.');
  a[k]=typeof input[k]==='string'?input[k].trim():input[k];
 }
 if(typeof a.day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(a.day)||!Number.isFinite(Date.parse(a.day))||plusDays(a.day,0)!==a.day||a.day<today||a.day>plusDays(today,366))throw Error('Choose a valid date from today through the next 366 days (IST).');
 for(const [k,limit] of [['city',32],['name',80]])if(typeof a[k]!=='string'||!a[k]||a[k].length>limit||/[<>\x00-\x1f]/.test(a[k]))throw Error('Invalid '+k+'.');
 for(const [k,rule] of [['iata',/^[A-Z]{3}$/],['icao',/^[A-Z0-9]{4}$/],['runway',/^(?:0[1-9]|[12]\d|3[0-6])[LRC]?$/],['light',/^(Day|Dusk|Night)$/]])if(typeof a[k]!=='string'||!rule.test(a[k]))throw Error('Invalid '+k+'.');
 for(const [k,lo,hi] of [['heading',0,360],['lat',-80,80],['lon',-180,180],['length',1800,6000],['width',30,90],['wind',0,360],['speed',0,28],['elevation',-1300,16000]])if(!Number.isFinite(a[k])||a[k]<lo||a[k]>hi)throw Error(k+' must be '+lo+' to '+hi+'.');
 if(Math.abs((((a.heading-parseInt(a.runway)*10)+540)%360)-180)>12)throw Error('Runway number and heading differ by more than 12°.');
 return a;
}
export function position(a,x,z){
 const th=a.heading*RAD,along=z-a.length/2;
 return [a.lat+(along*Math.cos(th)-x*Math.sin(th))/111320,((a.lon+(along*Math.sin(th)+x*Math.cos(th))/(111320*Math.cos(a.lat*RAD))+540)%360)-180];
}
export const pathHeight=z=>Math.max(0,(265-z)*Math.tan(3*RAD));
export const target=a=>Math.round(Math.min(0.76*a.length,1230+a.length*.05)/10)*10;
export function initial(a){
 const rel=(a.wind-a.heading)*RAD, cross=-a.speed*.51444*Math.sin(rel),head=a.speed*.51444*Math.cos(rel);
 const x=(cross>0?-1:1)*(24+Math.abs(cross)*1.8);
 return {x,z:START,h:pathHeight(START),v:138,thrust:46,t:0,yaw:0,bank:0,stick:0,vs:-3.65,dx:cross,gs:71-head,cross,head,wind:cross,gates:[],touch:null,end:'',points:0,parts:[],braking:false};
}
// Bitmask: left/right bank, nose down/up, power up/down, wheel brakes.
export const keys={ArrowLeft:1,ArrowRight:2,ArrowUp:4,ArrowDown:8,KeyW:16,KeyS:32,Space:64};
export function step(s,m,a){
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
export function stats(s,a){
 return {points:s.points,end:s.end,sink:s.touch?.sink??null,offset:s.touch?+s.touch.offset.toFixed(1):null,touch:s.touch?Math.round(s.touch.z):null,stop:s.end==='Parked'?+(s.z-target(a)).toFixed(1):null,parts:s.parts,gates:s.gates.filter(g=>g.ok).length,seconds:Math.round(s.t/HZ)};
}
export function replay(a,controls){
 if(!Array.isArray(controls)||controls.length===0||controls.length>HZ*135)throw Error('Invalid flight log.');
 const s=initial(a);
 for(const pair of controls){
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)||pair[0]<0||pair[0]>127||pair[1]<1||s.t+pair[1]>HZ*135)throw Error('Invalid control sequence.');
  for(let i=0;i<pair[1];i++){if(s.end)throw Error('Extra input after landing.');step(s,pair[0],a)}
 }
 if(s.end!=='Parked')throw Error('The flight did not finish safely.');
 return stats(s,a);
}
// A practice-only instructor uses the same flight controls as a human pilot.
export function coach(s,a){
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
