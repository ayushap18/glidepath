// Re-run the recorded controls in an isolated simulation. No tickets, network,
// progression or flight-loop callbacks are used while watching a recording.
let resultFilm=null;
function filmFrames(film){
 if(film.rules!==RULES)throw Error('This flight used an earlier physics version.');
 const {airport:a,controls}=film,s=initial(a);
 if(a.mode&&a.distance){s.z=-a.distance;s.h=pathHeight(s.z)+8}
 const frames=[{...s}];
 let touch=-1;
 for(const [mask,count] of controls){
  if(!Number.isInteger(mask)||mask<0||mask>127||!Number.isInteger(count)||count<1||frames.length+count>flightLimit(a)*HZ+1)throw Error('Invalid recording.');
  for(let i=0;i<count;i++){
   if(s.end)throw Error('Recording does not match the flight.');
   step(s,mask,a);
   if(s.touch&&touch<0)touch=s.t;
   frames.push({...s})
  }
 }
 if(!s.end||film.end!==s.end||film.points!==s.points)throw Error('Recording does not match the flight.');
 return {frames,touch}
}
function sampleFilm(frames,tick){
 const n=Math.floor(tick),a=frames[n],b=frames[n+1]||a,s={...a};
 for(const k of ['t','x','z','h','v','gs','vs','yaw','bank','stick','thrust','dx','wind'])s[k]+=(b[k]-a[k])*(tick-n);
 return s
}
function showcase(){
 const a={...international.find(x=>x.iata==='HKG'),mode:'free',day:istDay(),light:'Dusk'};
 const s=initial(a),controls=[];
 while(!s.end){
  const k=coach(s,a);
  if(controls.at(-1)?.[0]===k)controls.at(-1)[1]++;else controls.push([k,1]);
  step(s,k,a)
 }
 return {airport:a,controls,rules:RULES,points:s.points,end:s.end,demo:true}
}
function cinema(film,startTick){
 const {frames,touch}=filmFrames(film),a=film.airport,last=frames.length-1;
 const marker=touch<0?last:touch,scene=makeScene(a);
 const movie=document.createElement('dialog');
 movie.className='movie';movie.setAttribute('aria-label','Cinematic flight replay');
 movie.innerHTML='<canvas aria-label="Flight playback"></canvas><header><div><small>GLIDEPATH &nbsp; / &nbsp; '+(film.demo?'INSTRUCTOR DEMO':'FLIGHT REPLAY')+'</small><h2>'+esc(a.city)+' <span> / '+aircraftFor(a).code+' · '+esc(a.icao)+' · RWY '+esc(a.runway)+'</span></h2></div><button id="filmExit">Close ✕</button></header>'+
 '<footer><div class="filmInfo"><b></b><output></output></div><div class="filmTrack"><i></i><input type="range" aria-label="Replay timeline" min="0" max="'+last+'" step="1"></div><div class="filmTools"><button id="filmPlay">Pause</button><button id="filmJump">'+(touch<0?'Final seconds':'Touchdown')+'</button><select aria-label="Camera" id="filmCam"><option value="auto">Director</option><option value="3">Tracking</option><option value="4">Runway</option><option value="0">Chase</option><option value="1">Centreline</option><option value="2">Cockpit</option></select><select aria-label="Playback speed" id="filmRate"><option value="auto">Auto speed</option><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select><time></time></div></footer>';
 document.body.append(movie);movie.showModal();
 const el=q=>movie.querySelector(q),bar=el('input'),play=el('#filmPlay'),cam=el('#filmCam'),rate=el('#filmRate');
 el('i').style.left=marker/last*100+'%';
 let tick=startTick??Math.max(0,marker-9*HZ),playing=true,handle=0,previous=performance.now();
 const stamp=n=>Math.floor(n/HZ/60)+':'+pad(Math.floor(n/HZ)%60);
 function draw(){
  const s=sampleFilm(frames,tick),d=(tick-marker)/HZ;
  s.focusZ=frames[marker].z;
  const mode=cam.value==='auto'?(d< -5?0:d< -1.6?3:d<1.4?4:d<6?3:0):Number(cam.value);
  const angle=mode===3?.62*Math.sin(d*.42):.32*Math.sin(d*.29);
  scene(el('canvas'),s,mode,false,mode===0?.81:1,angle);
  if(!scene.accelerated()){
   for(const option of cam.options)if(['3','4'].includes(option.value))option.disabled=true;
   cam.options[0].text='Director · Lite'
  }
  bar.value=tick;
  el('time').textContent=stamp(tick)+' / '+stamp(last);
  el('b').textContent=tick>=last?film.end:s.touch?(d<1.4?'Touchdown':'Rollout'):d> -1.6&&touch>=0?'Flare':'Final approach';
  el('output').textContent=Math.round(s.v)+' kt  ·  '+(s.touch?s.touch.sink+' fpm at contact':Math.round(s.h*3.28084)+' ft')+'  ·  '+Math.abs(s.x).toFixed(1)+' m '+(s.x<0?'L':'R');
  play.textContent=playing?'Pause':tick>=last?'Restart':'Play'
 }
 function animateFilm(now){
  const d=(tick-marker)/HZ;
  const speed=rate.value==='auto'?(d>-.9&&d<1.3?.28:d>5?2:1):Number(rate.value);
  tick=Math.min(last,tick+bound(now-previous,0,200)*HZ*.001*speed);
  previous=now;playing=tick<last;draw();
  if(playing)handle=requestAnimationFrame(animateFilm)
 }
 function seek(t,run){
  cancelAnimationFrame(handle);tick=bound(t,0,last);playing=run;previous=performance.now();draw();
  if(run)handle=requestAnimationFrame(animateFilm)
 }
 play.onclick=()=>seek(tick>=last?0:tick,!playing);
 el('#filmJump').onclick=()=>seek(touch<0?last-4*HZ:marker-1.5*HZ,true);
 bar.oninput=()=>seek(+bar.value,false);cam.onchange=draw;
 el('#filmExit').onclick=()=>movie.close();
 movie.onclose=()=>{cancelAnimationFrame(handle);scene.release();movie.remove()};
 movie.onkeydown=e=>{
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play.click()}
 };
 seek(tick,true)
}
