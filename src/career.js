// Career flights never request ranked tickets. Awards are local to the pilot's browser.
const passportRegions={
 BOM:'IN',DEL:'IN',COK:'IN',BLR:'IN',GOI:'IN',MAA:'IN',HYD:'IN',
 DXB:'AE',SIN:'SG',HND:'JP',SYD:'AU',MNL:'PH',TPE:'TW',YYZ:'CA',DEN:'US',
 MEX:'MX',PTY:'PA',LIM:'PE',SCL:'CL',EZE:'AR',DUB:'IE',LIS:'PT',MAD:'ES',
 CDG:'FR',LHR:'GB',AMS:'NL',FRA:'DE',ZRH:'CH',FCO:'IT',ATH:'GR',IST:'TR',
 CAI:'EG',NBO:'KE',DOH:'QA',HKG:'HK',KUL:'MY',ICN:'KR'
};
const qualifications=[
 {id:'PPL',title:'Private pilot',iata:'DEL',aircraft:'C172',min:450,gates:1,sink:450,grant:['A320'],xp:60},
 {id:'CPL',title:'Commercial pilot',iata:'SIN',aircraft:'A320',min:650,gates:2,sink:320,grant:['B738','B777'],xp:100},
 {id:'ATPL',title:'Airline transport',iata:'LHR',aircraft:'B777',min:780,gates:3,sink:230,grant:['B747','A380'],xp:150}
];
const emergencies=[
 {id:'engine',title:'Left engine power loss',iata:'DXB',aircraft:'A320',xp:65,min:400,gates:1,sink:490,
  brief:'At 1.6 km, thrust drops and the nose pulls left. Correct right and watch airspeed.'},
 {id:'brakes',title:'Hydraulic failure',iata:'SYD',aircraft:'B738',xp:85,min:500,gates:1,sink:410,
  brief:'Wheel braking is reduced by 35%. Cut power at contact and follow the revised brake cue.'},
 {id:'shear',title:'Windshear alert',iata:'HKG',aircraft:'B777',xp:110,min:600,gates:2,sink:350,
  brief:'A gust and downdraft strike inside 1.2 km. Watch vertical speed and recover the glide path.'}
];
const careerTypes={exam:'Licence exam',mission:'Emergency',route:'Airline assignment'};
function modeTitle(mode){return careerTypes[mode]||flightModes[mode]?.[0]||'Daily'}
function emptyRecord(){return {seconds:0,stamps:{},earned:{},jobs:0,seasons:{}}}
function addTimeAndStamp(book,r){
 book.seconds+=r.seconds||0;
 if(r.end!=='Parked')return;
 const field=practiceAirports.find(a=>r.iata?a.iata===r.iata:a.city===r.city&&a.runway===r.runway);
 const key=r.iata||field?.iata;
 if(!key||book.stamps[key])return;
 book.stamps[key]={city:r.city||field?.city,day:r.day,runway:r.runway,country:passportRegions[key]||''};
 return key
}
function serviceRecord(){
 let book=load('serviceRecord',null);
 if(!book){
  book=emptyRecord();
  for(const r of load('log',[]).slice().reverse())addTimeAndStamp(book,r);
  save('serviceRecord',book)
 }
 return book
}
function enabledFleet(book){
 return ['C172',...qualifications.filter(q=>book.earned[q.id]).flatMap(q=>q.grant)]
}
function dispatch(day){
 const n=Math.floor(Date.parse(day)/86400000)%practiceAirports.length;
 return [0,9,21].map((offset,i)=>{
  const field=practiceAirports[(n+offset)%practiceAirports.length];
  return {id:day+'-'+field.iata,title:['Regional service','Passenger service','Long haul'][i],
   iata:field.iata,min:[400,550,700][i],gates:i+1,sink:[480,380,300][i],xp:[35,55,80][i]}
 })
}
function operation(id,book,day,code){
 const exam=qualifications.findIndex(q=>q.id===id),mission=emergencies.find(q=>q.id===id);
 const job=exam>=0?qualifications[exam]:mission||dispatch(day).find(q=>q.id===id);
 if(!job)throw Error('Assignment expired. Reopen the career desk.');
 if(exam>0&&!book.earned[qualifications[exam-1].id])throw Error('Complete the preceding licence first.');
 const aircraft=job.aircraft||code;
 if(!mission&&!enabledFleet(book).includes(aircraft))throw Error('Aircraft requires a licence.');
 const mode=exam>=0?'exam':mission?'mission':'route';
 const a={...practiceAirports.find(x=>x.iata===job.iata),day,mode,aircraft,job,guide:true};
 if(exam===0)Object.assign(a,{wind:a.heading,speed:4,light:'Day'});
 if(id==='brakes')Object.assign(a,{rain:true,visibility:3000});
 if(id==='shear')Object.assign(a,{rain:true,storm:true,visibility:2200,light:'Dusk'});
 return a
}
function jobGoal(j){return 'Park safely · '+j.min+'+ pts · '+j.gates+'+ gate'+(j.gates===1?'':'s')+' · ≤ '+j.sink+' fpm'}
function gradeOperation(book,a,r){
 const j=a.job;
 if(!j||r.end!=='Parked'||r.points<j.min||r.gates<j.gates||r.sink>j.sink)return {pass:false,xp:0};
 if(book.earned[j.id])return {pass:true,xp:0};
 book.earned[j.id]=a.day;
 let xp=j.xp;
 if(a.mode==='route'){
  book.jobs++;
  const month=a.day.slice(0,7),season=book.seasons[month]??={count:0};
  season.count++;
  if(season.count===5)xp+=150
 }
 return {pass:true,xp}
}
function logService(a,r){
 const book=serviceRecord(),stamp=addTimeAndStamp(book,{...r,day:a.day,city:a.city,iata:a.iata,runway:a.runway});
 const {pass,xp}=gradeOperation(book,a,r);
 save('serviceRecord',book);
 if(xp)save('pilotXP',pilotXP()+xp);
 const lines=[];
 if(stamp)lines.push('Passport stamped · '+esc(stamp));
 if(a.job){
  lines.push(esc(a.job.title)+' · '+(pass?(xp?'Passed · +'+xp+' XP':'Passed · Already awarded'):'Retry · '+jobGoal(a.job)));
  if(pass&&xp&&a.job.grant)lines.push('Unlocked · '+a.job.grant.join(' / '));
  if(pass&&xp&&xp>a.job.xp)lines.push('Includes 150 XP monthly bonus')
 }
 return lines.length?'<div class="reward">'+lines.join('<br>')+'</div>':''
}
function careerLaunch(id){
 if(starting)return;
 state.practice=operation(id,serviceRecord(),istDay(),$('#dutyPlane')?.value);
 return start(false)
}

function careerDesk(section='licences'){
 const book=serviceRecord(),snap=pilotSnapshot(),codes=enabledFleet(book),day=istDay();
 const stamps=Object.entries(book.stamps),regions=new Set(stamps.map(([,r])=>r.country).filter(Boolean));
 const count=book.seasons[day.slice(0,7)]?.count||0;
 const tabs=[['licences','Licences'],['jobs','Airline'],['emergency','Emergencies'],['passport','Passport']];
 const row=(j,locked=false)=>{
  const a=practiceAirports.find(x=>x.iata===j.iata),won=!!book.earned[j.id];
  const badge=j.grant?j.id:icon(j.brief?'CircleAlert':'PlaneTakeoff',23);
  const grant=j.grant?.map(c=>fleet.find(f=>f.code===c).name).join(' and ');
  return `<article class="assignment ${locked?'locked':won?'passed':'available'}"><span class="assignmentCode">${badge}</span>
   <div><small>${esc(a.city)} · ${a.iata} / ${a.runway} ${j.aircraft?' · '+j.aircraft:''}</small>
   <h3>${j.title} <em>${won?'Completed':'+'+j.xp+' XP'}</em></h3>
   ${j.brief?'<p>'+j.brief+'</p>':''}<p>${jobGoal(j)}</p>${grant?'<p class="grant">'+(won?'Unlocked ':'Unlocks ')+grant+'</p>':''}</div>
   <button class="${locked||won?'secondary':'primary'}" data-act="duty" data-job="${j.id}" ${locked?'disabled':''}>${icon(locked?'Lock':won?'RotateCcw':'PlaneTakeoff',16)}${locked?'Locked':won?'Retry':'Fly'}</button></article>`
 };
 const time=book.seconds<3600?Math.floor(book.seconds/60)+'m '+pad(book.seconds%60)+'s':Math.floor(book.seconds/3600)+'h '+pad(Math.floor(book.seconds/60)%60)+'m';
 const head=pilotHero('Skyline · '+esc(pref.name),'Pilot career',levelGauge(snap))+
  statStrip([['Clock','Flight time',time],['Plane','Fleet unlocked',codes.length+' / '+fleet.length],['MapPin','Airports',stamps.length]]);
 let body='';
 if(section==='licences')body='<p>Pass each exam in order to unlock aircraft for airline assignments. All aircraft are available in practice.</p>'+qualifications.map((q,i)=>row(q,i>0&&!book.earned[qualifications[i-1].id])).join('');
 if(section==='jobs')body='<h3>SKYLINE · '+(book.jobs>=12?'Line captain':book.jobs>=5?'Line pilot':book.jobs?'Junior pilot':'Recruit')+'</h3><p>'+book.jobs+' routes completed · '+day.slice(0,7)+' season · '+count+' assignments. '+(count>=5?'150 XP bonus earned.':'Finish five this month for 150 bonus XP.')+'</p>'+
  '<label>Dispatch aircraft<select id="dutyPlane">'+codes.map(c=>'<option value="'+c+'">'+fleet.find(f=>f.code===c).name+'</option>').join('')+'</select></label>'+dispatch(day).map(j=>row(j)).join('');
 if(section==='emergency')body='<p>Unranked simulator scenarios with assigned aircraft. Each first pass earns XP.</p>'+emergencies.map(j=>row(j)).join('');
 if(section==='passport')body='<p>'+regions.size+' countries or regions · '+stamps.length+' airports. Park in a manual flight to earn a first-arrival stamp.</p><div class="passportGrid">'+
  [...stamps,...practiceAirports.filter(a=>!book.stamps[a.iata]).map(a=>[a.iata,a])].map(([key,r])=>'<div class="'+(book.stamps[key]?'stamped':'')+'"><small>'+esc(countryLabel(passportRegions[key])||'Custom field')+'</small><b>'+esc(key)+'</b>'+esc(r.city)+'<small>'+esc(r.day||'Not visited')+'</small></div>').join('')+'</div>';
 pilotPanel('service','Pilot career',head+'<div class="boardSwitch careerSwitch">'+tabs.map(([id,label])=>'<button data-act="service" data-tab="'+id+'" aria-pressed="'+(id===section)+'">'+label+'</button>').join('')+'</div><div class="assignments">'+body+
 '</div><p class="pilotHint">Saved in this browser. Career flights don’t count as daily tries. Repeating a completed task earns no extra XP.</p>')
}
