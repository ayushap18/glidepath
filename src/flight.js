// Shared by the browser, the server replay validator and the flight tests.
// Distances are metres in a local east/right, forward runway frame. Headings are degrees.
export const RAD=Math.PI/180, HZ=30, STEP=1/HZ, GATES=[-1900,-1120,-425], START=-2480;
export const bound=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
export const istDay=(ms=Date.now())=>new Date(ms+19800000).toISOString().slice(0,10);
export const plusDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
export const countryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
// OurAirports runways.csv. Coordinates are the midpoint of the modeled landing
// segment, from threshold to far end. Winds and lighting are game scenarios.
export const airports=[
 ['Mumbai','BOM','VABB','Chhatrapati Shivaji Maharaj International','27',269,3027,60,19.0885872,72.862138,39,322,14,'Dusk'],
 ['New Delhi','DEL','VIDP','Indira Gandhi International','29L',283,3780,60,28.5428617,77.084221,777,258,11,'Day'],
 ['Kochi','COK','VOCI','Cochin International','09',87.9,3400,45,10.1519592,76.4019021,30,126,12,'Night'],
 ['Bengaluru','BLR','VOBL','Kempegowda International','27R',270.5,4000,45,13.2070038,77.7045154,3000,310,8,'Day'],
 ['Goa','GOI','VOGO','Dabolim Airport','26',259,3458,45,15.3809364,73.831385,150,217,16,'Dusk'],
 ['Chennai','MAA','VOMM','Chennai International','07',71,3661,45,12.9894535,80.1689557,52,15,10,'Night'],
 ['Hyderabad','HYD','VOHS','Rajiv Gandhi International','27L',270,4260,60,17.229103,78.4328331,2024,243,13,'Dusk']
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
// Game balance presets only. Ranked schedules never supply a practice mode.
export const fleet=[
 // code, name, handling level, engines, reference kt, roll response, braking, flare m, visual scale
 ['A320','Airbus A320','Intermediate',2,138,1,3.69,3.75,[1,1,1]],
 ['C172','Cessna 172','Beginner',1,68,1.23,2.42,1.72,[.30,.32,.22]],
 ['B738','Boeing 737-800','Intermediate',2,142,1.06,3.65,3.85,[.98,.94,1.045]],
 ['B777','Boeing 777','Advanced',2,147,.84,3.48,4.1,[1.78,1.55,1.93]],
 ['B747','Boeing 747','Expert',4,152,.72,3.36,4.4,[1.81,1.71,1.87]],
 ['A380','Airbus A380','Extreme',4,145,.64,3.19,4.35,[2.18,1.91,1.91]]
].map(([code,name,level,engines,ref,response,brake,flare,scale])=>({code,name,level,engines,ref,response,brake,flare,scale}));
export const aircraftFor=a=>a?.mode&&a.aircraft?fleet.find(f=>f.code===a.aircraft)||fleet[0]:fleet[0];
export const faultOf=a=>a.mode==='mission'?a.job?.id:null;
export const brakeRate=a=>aircraftFor(a).brake*(faultOf(a)==='brakes'?.65:1);
export const flightLimit=a=>aircraftFor(a).engines===1?360:135;
export const target=a=>aircraftFor(a).engines===1?650:Math.round(Math.min(0.76*a.length,1230+a.length*.05+(aircraftFor(a).scale[2]>1.5?310:0))/10)*10;
// Deterministic wind in runway axes. Gusts vary with altitude, time and field.
export function windAt(a,t,h){
 const phase=a.lon*.17,sec=t*STEP,low=bound(1-h/130,0,1);
 const gust=.19*Math.sin(sec*.61+phase)+.095*Math.sin(sec*1.43)+.08*Math.cos(sec*2.12+phase);
 const exposure=(.25+.75*bound(h/24,0,1))*(a.storm?1.45:1);
 const speed=a.speed*(1+gust*exposure-.16*low);
 const from=a.wind+exposure*(9*Math.sin(sec*.39+phase)+4*Math.sin(sec*1.2));
 const rel=(from-a.heading)*RAD;
 return {from,speed,cross:-speed*.51444*Math.sin(rel),head:speed*.51444*Math.cos(rel)}
}
export function initial(a){
 const {cross,head}=windAt(a,0,pathHeight(START));
 const x=(cross>0?-1:1)*(24+Math.abs(cross)*1.8);
 const {ref,engines}=aircraftFor(a),v=ref+(engines===1?2:4);
 return {x,z:START,h:pathHeight(START)+8,v,thrust:46,t:0,yaw:0,bank:0,stick:0,vs:engines===1?-1.8:-3.65,dx:cross,gs:v*.51444-head,cross,head,wind:cross,gates:[],touch:null,end:'',points:0,parts:[],braking:false};
}
// Bitmask: left/right bank, nose down/up, power up/down, wheel brakes.
export const keys={ArrowLeft:1,ArrowRight:2,ArrowUp:4,ArrowDown:8,KeyW:16,KeyS:32,Space:64};
export function step(s,m,a){
 if(s.end)return;
 const {ref,response,engines}=aircraftFor(a),light=engines===1;
 const btn=b=>Number(Boolean(m&b)),turn=btn(2)-btn(1),pitch=btn(8)-btn(4);
 s.t++;const sec=s.t*STEP;
 const gust=windAt(a,s.t,s.h);
 const fault=faultOf(a),engine=fault==='engine'&&s.z>=-1600;
 const shear=fault==='shear'&&s.z>-1200&&s.z< -640?Math.sin(Math.PI*(s.z+1200)/560):0;
 gust.cross+=shear*4.2;
 s.wind=gust.cross;s.head=gust.head;
 s.thrust=bound(s.thrust+STEP*28*(btn(16)-btn(32)),0,100);
 const blend=(x,y,k)=>x+(y-x)*Math.min(k*STEP,1);
 s.braking=!!(m&64)&&!!s.touch;
 if(!s.touch){

  s.bank=blend(s.bank,turn*23,2.5*response);
  s.stick=blend(s.stick,pitch,3.2*response);
  s.v+=STEP*((s.thrust-46-(engine?7:0))*.095-(s.v-ref)*.043-s.stick*(light?1:2));
  const v=s.v*.51444;
  s.yaw=bound(s.yaw+STEP*((engine?-.43:0)+9.81*Math.tan(s.bank*RAD)/Math.max(40,v)/RAD),-32,32);
  s.dx=Math.sin(s.yaw*RAD)*v+s.wind;s.gs=Math.max(25,Math.cos(s.yaw*RAD)*v-s.head);
  // Air-relative sink, not ground-speed glide lock. Pitch exchanges speed for height.
  const turbulence=a.speed/14*(.30*Math.sin(sec*.88+a.lat)+.18*Math.sin(sec*1.78))*bound(s.h/14,0,1);
  const trim=-3.76*(ref/138)+(s.v-ref)*.085+(s.thrust-46)*.023-.27*(s.bank/20)**2+turbulence-shear*1.55;
  s.vs=blend(s.vs,trim+s.stick*(light?(s.h<5?bound(-trim-.28,0,2.9):2.6):s.h<10?bound(-trim-.4,2.1,3.55):4.35),2.7*response);
  s.h+=s.vs*STEP;s.z+=s.gs*STEP;s.x+=s.dx*STEP;
  if(s.gates.length<GATES.length&&s.z>=GATES[s.gates.length]){
   const err=Math.hypot(s.x/26,(s.h-pathHeight(s.z))/10);
   s.gates.push({accuracy:bound(1-Math.max(0,err-.13)*.82,0,1),ok:err<=1});
  }
  if(s.v<ref-(light?20:32)||s.v>ref+43)s.end=s.v<ref?'Stall':'Overspeed';
  else if(Math.abs(s.x)>380||s.z>a.length-350)s.end='Missed approach';
  else if(s.h<=0){
   s.h=0;s.touch={sink:Math.round(Math.abs(s.vs)*196.85),offset:s.x,z:s.z,speed:s.v,bank:s.bank};
   if(s.z<0)s.end='Short of the runway';
   else if(Math.abs(s.x)>a.width/2-3)s.end='Outside the runway';
   else if(Math.abs(s.bank)>9)s.end='Wing strike';
   else if(s.touch.sink>535)s.end='Hard impact';
   else if(s.z>Math.min(790,a.length*.32))s.end='Long landing';
   else if(Math.abs(s.dx)>3.6)s.end='Excessive drift';
   else if(Math.abs(s.v-ref)>(light?10:15))s.end='Unsafe touchdown speed';
   s.v=s.gs/.51444;s.vs=0;
  }
 }else{
  s.bank=blend(s.bank,0,5);s.stick=blend(s.stick,0,3);
  s.yaw=blend(s.yaw,turn*4.3,2.6);s.dx=blend(s.dx,Math.sin(s.yaw*RAD)*s.gs,3.8);
  s.gs=Math.max(0,s.gs+STEP*(s.thrust*.021-.54-(s.braking?brakeRate(a)-.54:0)));
  s.v=s.gs/.51444;s.z+=STEP*s.gs;s.x+=STEP*s.dx;
  if(Math.abs(s.x)>a.width/2-3)s.end='Runway excursion';
  else if(s.z>a.length)s.end='Runway overrun';
  else if(s.gs<.25){
   s.v=s.gs=s.dx=0;s.end='Parked';
   const td=s.touch,score=(cap,error,free,span)=>Math.round(cap*bound(1-Math.max(0,error-free)/span,0,1));
   s.parts=[Math.round(s.gates.reduce((x,g)=>x+g.accuracy*100,0)),score(300,td.sink,95,470),score(240,Math.abs(td.offset),.5,a.width*.32),score(160,Math.abs(s.z-target(a)),2,125)];
   s.points=s.parts.reduce((a,b)=>a+b,0);
  }
 }
 if(!s.end&&s.t>=HZ*flightLimit(a))s.end='Time limit';
}
export function stats(s,a){
 return {points:s.points,end:s.end,sink:s.touch?.sink??null,offset:s.touch?+s.touch.offset.toFixed(1):null,touch:s.touch?Math.round(s.touch.z):null,stop:s.end==='Parked'?+(s.z-target(a)).toFixed(1):null,parts:s.parts,gates:s.gates.filter(g=>g.ok).length,seconds:Math.round(s.t/HZ)};
}
// Bump this when simulation, terminal conditions or scoring change.
export const RULES='approach2';
export function replay(a,controls){
 return replayWith(a,controls,initial,step)
}
export function replayWith(a,controls,init,advance){
 if(!Array.isArray(controls)||controls.length===0||controls.length>HZ*flightLimit(a))throw Error('Invalid flight log.');
 let ticks=0;
 for(const pair of controls){
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)||pair[0]<0||pair[0]>127||pair[1]<1||ticks+pair[1]>HZ*flightLimit(a))throw Error('Invalid control sequence.');
  ticks+=pair[1];
 }
 const s=init(a);
 for(const [mask,count] of controls){
  for(let i=0;i<count;i++){
   advance(s,mask,a);
   if(s.end&&s.t<ticks)throw Error('Replay ended with “'+s.end+'” at tick '+s.t+' of '+ticks+'. The log continues for '+(ticks-s.t)+' more ticks.');
  }
 }
 if(!s.end)throw Error('Log ended at tick '+s.t+' while still '+(s.touch?'rolling at '+s.gs.toFixed(2)+' m/s':'airborne')+'. No verified stop.');
 if(s.end!=='Parked')throw Error('Replay ended with “'+s.end+'” at tick '+s.t+'. No verified stop.');
 return stats(s,a);
}
// A practice-only instructor uses the same flight controls as a human pilot.
export function coach(s,a){
 const {ref,response,flare}=aircraftFor(a);
 let m=0;
 if(s.touch){
  const remain=target(a)-s.z;
  if(s.thrust>0)m|=32;
  if(remain<s.gs*s.gs/(2*brakeRate(a))+1.25)m|=64;
  if(Math.abs(s.x+s.dx*.55)>1.5)m|=s.x+s.dx*.55>0?1:2;
  return m;
 }
 const v=s.v*.51444;
 const desired=bound(-s.x/5.6,-9,9);
 const moving=Math.sin(s.yaw*RAD)*v+s.wind+.39/response*9.81*Math.tan(s.bank*RAD);
 if(s.h>1.35&&Math.abs(desired-moving)>.14)m|=desired>moving?2:1;
 if(s.h>8&&s.v>ref+.25&&s.thrust>40)m|=32;
 else if(s.h>8&&s.v<ref-.25&&s.thrust<52)m|=16;
 else if(s.h>8&&Math.abs(s.v-ref)<=.25&&Math.abs(s.thrust-46)>.55)m|=s.thrust>46?32:16;
 const err=s.h-pathHeight(s.z);
 if(s.h<flare)m|=8;
 else if(err+.65*(s.vs+s.gs*.0524)>.65)m|=4;
 else if(err+.65*(s.vs+s.gs*.0524)<-.65)m|=8;
 return m;
}
