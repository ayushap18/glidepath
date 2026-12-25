let frameTick=-1,sim,renderer,cameraMode=0,cameraZoom=1,trail=[],pressed=0,paused=false,demonstration=false,frameHandle=0,clock=0,acc=0,inputs=[],starting=false,flightResult=null;
const pointers=new Map(),audio={};
let orbit=0,drag=null;
function attachCamera(canvas){
 canvas.onwheel=e=>{
  if(e.ctrlKey||e.metaKey||paused)return;
  e.preventDefault();adjustZoom(-Math.sign(e.deltaY)*.033)
 };
 canvas.onpointerdown=e=>{
  if(paused||cameraMode!==0||drag||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,angle:orbit}
 };
 canvas.onpointermove=e=>{
  if(paused||drag?.id!==e.pointerId)return;
  orbit=bound(drag.angle+(drag.x-e.clientX)*3.56/canvas.clientWidth,-1.71,1.43);
  frameTick=-1
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(drag?.id===e.pointerId)drag=null
 };
}
function changeView(){
 drag=null;orbit=0;
 cameraMode=(cameraMode+1)%3;
 frameTick=-1;refreshPreview();
 toast(['Chase view','Centreline view',renderer?.accelerated()?'Cockpit view':'Nose view'][cameraMode]);
}
function adjustZoom(delta){
 if(cameraMode===2)return;
 cameraZoom=bound(cameraZoom+delta,.71,1.12);
 frameTick=-1;
}
function enableAudio(){
 try{
  if(!audio.ctx){
   const ctx=audio.ctx=new AudioContext();audio.gain=ctx.createGain();audio.gain.gain.value=0;audio.gain.connect(ctx.destination);
   const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=b.getChannelData(0);
   let n=0;for(let i=0;i<data.length;i++){n=.91*n+.09*(2*Math.random()-1);data[i]=n}
   const air=ctx.createBufferSource();air.buffer=b;air.loop=true;air.connect(audio.gain);air.start();
   const osc=audio.osc=ctx.createOscillator(),g=ctx.createGain();g.gain.value=.075;osc.type='triangle';osc.connect(g);g.connect(audio.gain);osc.start()
  }
  audio.ctx.resume();if(pref.voice!==false)prepareVoice();
 }catch{pref.audio=false;toast('Sound unavailable in this browser.')}
}
function volume(){
 if(!audio.ctx)return;
 const ctx=audio.ctx,on=pref.audio&&!paused&&state.view==='flight';
 if(!on)stopVoice();
 audio.gain.gain.setTargetAtTime(on?.22+sim.v*.0009:0,ctx.currentTime,.15);
 if(on)audio.osc.frequency.setTargetAtTime(70+sim.thrust*1.7,ctx.currentTime,.08)
}
function chime(){
 if(!pref.audio||!audio.ctx)return;
 const ctx=audio.ctx,osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=740;gain.gain.setValueAtTime(.08,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.32);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.34)
}
function resetKeys(){powerAim=null;drag=null;orbit=0;pressed=0;pointers.clear();document.querySelectorAll('.held').forEach(el=>el.classList.remove('held'))}
function leave(reload=false){
 renderer?.release();renderer=null;cancelAnimationFrame(frameHandle);resetKeys();
 state.view='home';paused=false;volume();reportTraffic();
 if(reload||state.a.day!==istDay())return boot();
 home()
}
function pause(menu=true){
 if(state.view!=='flight')return;paused=true;resetKeys();cancelAnimationFrame(frameHandle);volume();
 if(menu){
  const a=flightAirport();
  modal('pause','Flight paused',`<div class="reportRoute"><strong>${icon('PlaneLanding',18)}${esc(a.city)}</strong><span>${aircraftFor(a).code} · RWY ${esc(a.runway)}</span></div>
   <div class="pauseControls"><button class="primary" data-act="close">${icon('Play',18)}Resume flight</button>
   <button data-act="plate">${icon('Map',18)}Approach plate</button>
   <button data-act="${demonstration?'demo':'fly'}">${icon('RotateCcw',18)}Restart</button>
   <button data-act="home">${icon('LogOut',17)}Exit to flight deck</button></div>`)
 }
}
function resume(){if(!paused||state.view!=='flight'||$('.watchFlight'))return;paused=false;clock=performance.now();volume();frameHandle=requestAnimationFrame(animate)}
let activeRules,activeDaily,pendingFlight;
function dailyModel(){
 return {initial,step,coach,replay}
}
async function start(demo,rival=null,previewOnly=false){
 const ranked=!demo&&!state.practice;
 if(ranked&&!pref.country)return setupPilot(rival||true);
 if(rival&&rival.contest!==state.contest)return toast('Challenge expired.');
 if(starting)return;starting=true;
 try{
  if(!state.ready&&!state.practice)throw Error('Connect to the flight server first.');
  if(pref.audio&&!previewOnly)enableAudio();
  let daily=null;
  if(!OFFLINE&&ranked){
   const {contest,rules,a,view,modal}=state,source=panel.firstElementChild,screen=root.firstElementChild;
   if(rules!==RULES)throw Error('Daily rules unavailable. Reload the flight deck.');
   const stillHere=()=>state.view===view&&state.modal===modal&&source===panel.firstElementChild&&screen===root.firstElementChild;
   let session;
   try{session=await api('start',{contest,rules})}
   catch(e){if(!stillHere())return;throw e}
   // The ticket was issued, but never replace a different screen or a resumed flight.
   if(!stillHere()){
    refreshBoard().catch(()=>{});return
   }
   if(contest!==state.contest||rules!==state.rules||state.practice||!session.token||
      session.rules!==rules)throw Error('Daily rules changed. Reload the flight deck.');
   daily={contest,rules,token:session.token,a:{...a}};
   if(state.board.totalTries!=null)state.board.totalTries+=Math.max(0,session.tries-state.board.tries);
   state.board.tries=session.tries;
  }
  else if(OFFLINE&&ranked&&state.a.day!==istDay()){await leave(true);return toast('A new challenge just opened.')}
  if(ranked){
   boardRequest++;
   if(OFFLINE){
    state.board.tries=(state.board.tries||0)+1;
    save('attempts',{contest:state.contest,tries:state.board.tries})
   }
  }
  pendingFlight=null;activeDaily=daily;
  activeRace=ranked||rival?.practice?rival:null;
  activeRules=state.practice?{initial,step,coach,replay}:dailyModel();
  cancelAnimationFrame(frameHandle);resetKeys();state.view='flight';state.modal='';panel.close();demonstration=demo;
  const a=flightAirport();sim=activeRules.initial(a);
  if(state.practice&&a.distance){sim.z=-a.distance;sim.h=pathHeight(sim.z)+8}
  renderer?.release();renderer=makeScene(a);cameraMode=2;cameraZoom=1;frameTick=-1;paused=false;trail=[];inputs=[];acc=0;
  gpsRange=0;layoutStamp='';stopInspection();
  root.innerHTML=flightMarkup(a,demo);
  if(a.job)root.querySelector('.flight').insertAdjacentHTML('beforeend','<div id="dutyAlert"></div>');
  if(activeRace)root.querySelector('.flight').insertAdjacentHTML('beforeend','<div id="ghostHud"></div>');
  mountControls();
  if(previewOnly){
   // A stationary, unranked cockpit tour. Only Watch demo starts the clock.
   paused=true;
   $('#flags').outerHTML='<button class="watchFlight" data-act="demo">'+icon('Play',16)+'Watch demo</button>';
   $('.flyTools [data-act=pause]').outerHTML=btn('home','Exit to flight deck','LogOut');
   refreshBoard().catch(()=>{})
  }else reportTraffic();
  beginInstruction(sim);volume();drawHud(0);
  attachCamera($('#scene'));
  if(!renderer.accelerated())toast('Lightweight view · Enable WebGL 2 for full 3D');
  if(previewOnly)return;
  if(document.hidden)return pause();
  clock=performance.now();frameHandle=requestAnimationFrame(animate);
 }catch(e){if(!state.ready||e.message.includes('changed'))await leave(true);toast(e.message)}finally{starting=false}
}
function animate(now){
 if(paused||state.view!=='flight')return;
 acc+=Math.max(0,Math.min(.25,(now-clock)/1000));clock=now;
 let baseMask=pressed;for(const m of pointers.values())baseMask|=m;
 let mask=baseMask;
 while(acc>=STEP&&!sim.end){
  const g=sim.gates.length;
  if(!drag)orbit=Math.abs(orbit)<.002?0:orbit*.81;
  mask=baseMask;
  if(mask&48)powerAim=null;
  if(powerAim!==null){
   const delta=powerAim-sim.thrust;
   if(Math.abs(delta)<=.47&&powerAim!==0&&powerAim!==100||Math.abs(delta)<.001)powerAim=null;
   else mask|=delta>0?16:32
  }
  if(demonstration)mask=activeRules.coach(sim,flightAirport());
  else if(state.practice)mask=lessonMask(state.practice,sim,mask);
  const last=inputs.at(-1);if(last?.[0]===mask)last[1]++;else inputs.push([mask,1]);
  activeRules.step(sim,mask,flightAirport());acc-=STEP;
  if(sim.gates.length>g&&sim.gates[g].ok||sim.t%HZ===0&&sim.t<4*HZ&&demonstration)chime();
  if(sim.t%6===0)trail.push([sim.x,sim.z]);
  if(sim.t%9===0)volume();
 }
 if(frameTick!==sim.t){drawHud(mask);frameTick=sim.t}if(sim.end){finishFlight();return}
 frameHandle=requestAnimationFrame(animate)
}
function setText(id,value){const el=document.getElementById(id),t=String(value);if(el&&el.textContent!==t)el.textContent=t}
function drawHud(mask){
 const a=flightAirport(),s=sim;
 const canvas=$('#scene');
 const ghost=activeRace?ghostPose(activeRace.samples,s.t):null;
 renderer(canvas,s,cameraMode,a.guide??pref.guide,cameraZoom,orbit,ghost);
 if(ghost){
  activeRace.pose=ghost;
  const delta=Math.round(ghost.z-s.z);
  setText('ghostHud',activeRace.name+' · '+activeRace.score+' pts · '+(s.t>=activeRace.samples.at(-1)[0]?'Parked':Math.abs(delta)+' m '+(delta>=0?'ahead':'behind')))
 }
 // In nose view the flight-path marker shows the direction of ground motion,
 // so the displacement from the centre of the view reveals crosswind drift.
 const vector=$('#vector');
 vector.hidden=cameraMode!==2||!!s.touch||!renderer.accelerated();
 if(!vector.hidden){
  const w=canvas.clientWidth,h=canvas.clientHeight,F=Math.min(w*1.19,Math.max(w*.84,h*.89));
  const yaw=s.yaw*RAD,bank=s.bank*RAD,pitch=(2.2+5*s.stick)*RAD-.034;
  const x=s.dx*Math.cos(yaw)-s.gs*Math.sin(yaw),z=s.gs*Math.cos(yaw)+s.dx*Math.sin(yaw);
  const y=s.vs*Math.cos(pitch)-z*Math.sin(pitch),depth=Math.max(.5,z*Math.cos(pitch)+s.vs*Math.sin(pitch));
  vector.style.left=(w*.5+F*(x*Math.cos(bank)-y*Math.sin(bank))/depth)+'px';
  vector.style.top=(h*.415-F*(x*Math.sin(bank)+y*Math.cos(bank))/depth)+'px';
  vector.style.transform='translate(-50%,-50%) rotate('+(-s.bank)+'deg)'
 }
 paintGlass(s,a,cameraMode);
 paintControls(s,a,mask);
 const f=aircraftFor(a),warn=f.flare+.55;
 const dist=target(a)-s.z,roll=Math.max(0,s.gs*s.gs/(2*brakeRate(a))-s.gs/60);
 const remain=s.touch?dist:Math.abs(s.z);
 setText('dist',(remain>=1000?(remain/1000).toFixed(2)+' km':Math.round(remain)+' m')+(s.touch?' to stop':s.z<0?' to runway':' in'));
 setText('course','RWY '+deg(a.heading)+'   TRACK '+deg(a.heading+Math.atan2(s.dx,s.gs)/RAD));
 setText('flags',(demonstration?'DEMO':a.mode?f.code+' · '+f.ref+' KT':'GATES')+'   '+GATES.map((_,i)=>s.gates[i]?(s.gates[i].ok?'●':'×'):'○').join('  '));
 let cue=s.t<90?'Intercept the turquoise gates':'';
 if(s.touch)cue=s.thrust>1?'Idle thrust · Hold S or −':dist-roll>8?'Coast · '+Math.ceil(dist-roll)+' m to brake':!s.braking?'Brake now':'Braking';
 else if(s.v<f.ref-10)cue='Low speed · Add power';else if(s.v>f.ref+11)cue='High speed · Reduce power';
 else if(s.h<=warn)cue='Flare · Hold ↓';else if(s.h<14&&Math.abs(s.bank)>7)cue='Level wings';else if(s.h<12)cue='Prepare to flare';
 if(s.touch&&s.z-s.touch.z<120)cue='Touchdown · '+s.touch.sink+' fpm · Idle thrust';
 if(!s.touch&&s.h<22&&s.h>warn&&Math.abs(s.dx)>3.6)cue='Drifting '+(s.dx>0?'right':'left')+' · Correct into wind';
 if(!(a.guide??pref.guide)&&cue==='Intercept the turquoise gates')cue='Track the runway centre';
 if(a.job){
  const fault=faultOf(a);
  const alert=fault==='engine'&&s.z>=-1600?'LEFT ENGINE · REDUCED POWER':
   fault==='shear'&&s.z>=-1200&&s.z< -640?'WINDSHEAR · CHECK DESCENT':
   fault==='brakes'?'HYDRAULICS · REDUCED BRAKING':'';
  setText('dutyAlert',alert||a.job.title+' · '+a.job.min+' pts');
  $('#dutyAlert').classList.toggle('warning',!!alert)
 }
 instruct(s,cue,f);
 setText('cue',paused&&$('.watchFlight')?'':a.drill?lessonCue(a,s,cue):cue);

}
async function recordOnline(flight){
 if(!flight||flight.sending||flight.closed)return;
 const {payload,airport,result}=flight;
 flight.sending=true;
 const msg=$('#verification');if(msg)msg.textContent='Checking flight…';
 try{
  const {verified}=await api('finish',payload);
  flight.closed=true;flight.verified=true;
  const updated=await refreshBoard().then(()=>true,()=>false);
  const best=state.contest===payload.contest&&state.board.best;
  if(msg)msg.textContent='Verified · '+verified.points+' points'+(flight.rival?
   ' · '+(verified.points===flight.rival.score?'Draw':verified.points>flight.rival.score?'Won by '+(verified.points-flight.rival.score):'Lost by '+(flight.rival.score-verified.points)):'')+
   (!updated?' · Standings unavailable. Reopen the leaderboard.':best>verified.points?' · Daily best stays at '+best:'');
 }catch(e){
  // Keep one reproducible log on this device, without player or session identifiers.
  save('lastRejectedFlight',{contest:payload.contest,rules:payload.rules,a:airport,inputs:payload.inputs,result,error:e.message});
  const transient=!e.status||e.status>=500||[408,429].includes(e.status);
  flight.closed=!transient;
  if(msg)msg.innerHTML=esc(e.message)+(transient?' <button data-act="resubmit">Retry submission</button>':' Check the leaderboard or start a new flight.');
  await refreshBoard().catch(()=>{});
 }finally{flight.sending=false}
}
function finishFlight(){
 const a=flightAirport(),r=stats(sim,a),ok=r.end==='Parked';flightResult=r;state.view='result';resetKeys();volume();
 resultFilm={airport:{...a},controls:inputs,rules:RULES,end:r.end,points:r.points,demo:demonstration,contest:activeDaily?.contest};
 if(!demonstration)save('latestFilm',resultFilm);
 reportTraffic();
 let rewards='';
 if(!demonstration){
  if(!a.mode)rewards=recordProgress({...r,day:a.day});
  rewards+=logService(a,r);
  save('log',[{...r,iata:a.iata,aircraft:aircraftFor(a).code,mode:a.mode,day:a.day,city:a.city,runway:a.runway},...load('log',[])].slice(0,60));
  if(ok&&!a.mode&&OFFLINE){
   const scores=load('scores',[]),match=x=>x.contest===state.contest&&x.name===pref.name;
   if((scores.find(match)?.score??-1)<r.points)save('scores',[...scores.filter(x=>!match(x)),{...r,score:r.points,name:pref.name,country:pref.country,contest:state.contest}].slice(-500));
   refreshBoard();
  }
 }
 showFlightReport(resultFilm,rewards,activeRace,!!activeDaily);
 if(activeDaily&&ok){
  const {a:airport,...session}=activeDaily;
  const payload={...session,name:pref.name,country:pref.country,inputs};
  pendingFlight={payload,airport,result:r,rival:activeRace};
  recordOnline(pendingFlight)
 }
}
window.addEventListener('keydown',e=>{
 if(state.view==='hangar'){
  if(e.code==='Escape')home();
  if(e.code==='Space'){e.preventDefault();if(!e.repeat)inspection?.toggle()}
  if(e.code==='Equal')inspection?.adjust(.05);
  if(e.code==='Minus')inspection?.adjust(-.05);
  return
 }
 if(state.view!=='flight'||paused||panel.open)return;
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause();return}
 if(e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.code==='KeyC'&&!e.repeat)changeView();
 if(e.code==='KeyH'&&!e.repeat)toggleInstruments();
 if(e.code==='Equal'||e.code==='NumpadAdd')adjustZoom(.04);
 if(e.code==='Minus'||e.code==='NumpadSubtract')adjustZoom(-.04);
 if(keys[e.code]){e.preventDefault();if(!demonstration)pressed|=keys[e.code]}
});
window.addEventListener('keyup',e=>{if(keys[e.code])pressed&=~keys[e.code]});
window.addEventListener('blur',()=>{resetKeys();if(state.view==='flight'&&!paused)pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.view==='flight'&&!paused)pause()});
function refreshPreview(){
 if(state.view==='flight'&&paused&&$('.watchFlight'))drawHud(0)
}
window.addEventListener('resize',()=>{
 refreshPreview();
 const a=flightAirport(),s=state.view==='flight'?sim:initial(a);
 frameTick=-1;
 if(state.view==='home')redrawDeck();
 if(routePreview)return routePreview.paint();
 if($('#plan')){const b=state.modal==='review'?draft:a;chart($('#plan'),b,b===a?s:initial(b),'plan');if($('#profile'))profile($('#profile'),a,s)}
});
for(const texture of [skyTexture,districtTexture])texture.addEventListener('load',()=>{redrawDeck();refreshPreview()});
if(document.fonts){
 Promise.all(['400 16px Geist','700 24px Geist','500 12px Mono'].map(f=>document.fonts.load(f))).then(redrawDeck).catch(()=>{});
}
boot();
