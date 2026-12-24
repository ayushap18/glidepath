// Practice configurations are separate from the signed daily contest.
const flightModes={
 free:['Free Flight','PlaneTakeoff','Choose your approach','#6ce5cb'],
 training:['Training','Target','Guided drills','#85bcff'],
 extreme:['Extreme Weather','CloudSunRain','Gusts and rain','#ffc47b'],
 custom:['Custom Flight','SlidersHorizontal','Set conditions','#c0a5ff']
};
const drills={
 steer:['Steering','Use ← and → to line up and steer. The instructor handles pitch, power and braking.'],
 pitch:['Descent and flare','Use ↑ to lower the nose and ↓ to raise it. Flare at 12 ft. The instructor handles steering, power and rollout.'],
 full:['Full landing','Fly all controls with guidance and a light headwind. Follow the cues through touchdown and braking.']
};
const storms={
 squall:['Crosswind squall',26,62,1800,'Day'],
 monsoon:['Monsoon dusk',22,-44,950,'Dusk'],
 night:['Night storm',28,35,1250,'Night']
};
function flightAirport(){
 if(state.practice)return state.practice;
 if(state.view==='flight'||state.view==='result')return activeDaily?.a||state.a;
 return state.a
}
function practiceFlight(mode,form,day){
 const a={...airports.find(x=>x.iata===form.airport),day,mode,guide:true};
 if(!a.icao||!flightModes[mode])throw Error('Choose a runway and flight mode.');
 if(mode==='training')return {...a,light:'Day',wind:a.heading,speed:4,drill:form.drill};
 if(mode==='extreme'){
  const [,speed,angle,visibility,light]=storms[form.storm];
  return {...a,wind:(a.heading+angle+360)%360,speed,visibility,light,rain:true,storm:form.storm}
 }
 a.light=form.light;a.distance=Number(form.distance);
 if(mode==='custom'){
  a.wind=Number(form.wind);a.speed=Number(form.speed);a.guide=!!form.guide;
  a.visibility=Number(form.visibility);a.rain=!!form.rain
 }
 return a
}
function practiceMenu(mode){
 const [name,glyph,,color]=flightModes[mode];
 const saved=load('setup-'+mode,{});
 const airport=airports.find(a=>a.iata===(saved.airport||state.a.iata))||airports[0];
 const options=(label,key,values,def)=>'<label>'+label+'<select name="'+key+'">'+values.map(([v,t])=>'<option value="'+v+'" '+(String(saved[key]??def)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
 const number=(label,key,max,def)=>'<label>'+label+'<input type="number" required min="0" max="'+max+'" name="'+key+'" value="'+esc(saved[key]??def)+'"></label>';
 const toggle=(label,key,def)=>'<label class="toggle">'+label+'<input type="checkbox" name="'+key+'" '+((saved[key]??def)?'checked':'')+'></label>';
 let fields=options('Airport and runway','airport',airports.map(a=>[a.iata,a.city+' · '+a.iata+' / RWY '+a.runway]),airport.iata);
 if(mode==='training'||mode==='extreme'){
  const training=mode==='training';
  fields+=options(training?'Lesson':'Weather preset',training?'drill':'storm',Object.entries(training?drills:storms).map(([k,v])=>[k,v[0]]),training?'steer':'squall')
 }else{
  fields+='<div class="modeGrid">'+options('Lighting','light',['Day','Dusk','Night'].map(v=>[v,v]),airport.light)+options('Final approach','distance',[[2480,'2.48 km'],[3600,'3.6 km'],[4800,'4.8 km']],2480)+'</div>';
  if(mode==='custom')fields+='<div class="modeGrid">'+number('Wind from (°)','wind',360,airport.wind)+number('Wind speed (kt)','speed',28,airport.speed)+'</div>'+
   options('Visibility','visibility',[[0,'Clear'],[3000,'Haze · 3 km'],[1500,'Mist · 1.5 km'],[750,'Fog · 750 m']],0)+
   '<div class="modeGrid">'+toggle('Rain','rain',false)+toggle('3D gates','guide',true)+'</div>'
 }
 modal('practice',name,'<form id="modeForm" style="--accent:'+color+'">'+fields+'<div id="modeBrief" aria-live="polite"></div><small>Practice only · Saved in your logbook. No ranked tries, XP or streaks.</small><button class="primary full">'+icon(glyph,19)+'Start '+name+'</button></form>');
 const form=$('#modeForm');
 function read(){
  const data=Object.fromEntries(new FormData(form));
  for(const key of ['guide','rain'])data[key]=!!data[key];
  return data
 }
 function update(){
  const a=practiceFlight(mode,read(),istDay());
  const detail=a.drill?drills[a.drill][1]:a.storm?'Heavy rain and shifting crosswinds. Watch the drift indicator and reduce your sink rate before touchdown.':'Line up on course '+deg(a.heading)+' at 138 kt. Flare at 12 ft and stop at '+target(a)+' m.';
  $('#modeBrief').innerHTML='<b>'+a.icao+' · '+a.light+' · '+deg(a.wind)+' / '+a.speed+' kt'+(a.visibility?' · '+a.visibility+' m visibility':'')+'</b><p>'+detail+'</p>'
 }
 form.oninput=update;update();
 form.onsubmit=e=>{
  e.preventDefault();const data=read();
  const a=practiceFlight(mode,data,istDay());
  save('setup-'+mode,data);state.practice=a;start(false)
 }
}
function lessonMask(a,s,input){
 if(!a.drill||a.drill==='full')return input;
 const manual=a.drill==='steer'?3:12;
 return (input&manual)|(coach(s,a)&~manual)
}
function lessonCue(a,s,cue){
 if(s.touch&&a.drill==='full')return cue;
 if(s.touch&&a.drill!=='full')return a.drill==='steer'?'Steer on centre · Auto brake':'Instructor rolling out';
 if(a.drill==='steer'||(a.drill==='full'&&!s.touch&&s.h>14&&Math.abs(s.x+s.dx*4)>9)){
  if(s.h<4)return 'Level the wings · Auto flare';
  const projected=s.x+s.dx*4;
  return Math.abs(projected)<4?'Hold centre · Level wings':projected>0?'← Correct left':'Correct right →'
 }
 if(cue&&s.h<14)return cue;
 const error=s.h-pathHeight(s.z);
 if(Math.abs(error)>2)return error>0?'↑ Lower nose · High on path':'↓ Raise nose · Low on path';
 return cue||'On path · Hold 138 kt'
}
