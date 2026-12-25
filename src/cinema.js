// Re-run the recorded controls in an isolated simulation. No tickets, network,
// progression or flight-loop callbacks are used while watching a recording.
let resultFilm=null;
function filmFrames(film){
 if(film.rules!==RULES)throw Error('This flight used an earlier physics version.');
 const {airport:a,controls}=film,s=initial(a);
 if(a.mode&&a.distance){s.z=-a.distance;s.h=pathHeight(s.z)+8}
 const frames=[{...s,gates:[]}];
 let touch=-1;
 for(const [mask,count] of controls){
  if(!Number.isInteger(mask)||mask<0||mask>127||!Number.isInteger(count)||count<1||frames.length+count>flightLimit(a)*HZ+1)throw Error('Invalid recording.');
  for(let i=0;i<count;i++){
   if(s.end)throw Error('Recording does not match the flight.');
   step(s,mask,a);
   if(s.touch&&touch<0)touch=s.t;
   frames.push({...s,gates:s.gates.slice()})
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
function showcase(a={...international.find(x=>x.iata==='HKG'),mode:'free',day:istDay(),light:'Dusk'}){
 const s=initial(a),controls=[];
 while(!s.end){
  const k=coach(s,a);
  if(controls.at(-1)?.[0]===k)controls.at(-1)[1]++;else controls.push([k,1]);
  step(s,k,a)
 }
 return {airport:a,controls,rules:RULES,points:s.points,end:s.end,demo:true}
}
function replayEvents(frames,touch){
 const events=[];
 for(let i=1;i<frames.length;i++){
  const now=frames[i],prev=frames[i-1];
  if(now.gates.length>prev.gates.length)events.push([i,'Gate '+now.gates.length,now.gates.at(-1).ok?'passed':'missed']);
  if(i===touch)events.push([i,'Touchdown','contact']);
  if(now.braking&&!prev.braking&&!events.some(e=>e[2]==='brake'))events.push([i,'Brakes','brake'])
 }
 return events
}
function cinema(film,startTick){
 const {frames,touch}=filmFrames(film),a=film.airport,last=frames.length-1;
 const marker=touch<0?last:touch,scene=makeScene(a),events=replayEvents(frames,touch);
 const movie=document.createElement('dialog');
 movie.className='movie';movie.setAttribute('aria-label','Cinematic flight replay');
 const stamp=n=>Math.floor(n/HZ/60)+':'+pad(Math.floor(n/HZ)%60);
 const skip=(id,glyph,label)=>`<button id="${id}" aria-label="${label}" title="${label}">${icon(glyph,18)}5s</button>`;
 movie.innerHTML=`<canvas aria-label="Flight playback"></canvas>
 <header><div><small>${icon('Plane',17)} Glidepath / ${film.demo?'Instructor demo':'Flight replay'}</small>
 <h2>${esc(a.city)} <span>${aircraftFor(a).code} · ${esc(a.icao)} · RWY ${esc(a.runway)}</span></h2></div>
 <button id="filmExit" aria-label="Close replay">${icon('X',19)}</button></header>
 <footer><div class="filmInfo"><div><small id="shot"></small><b id="phase"></b></div>
 <div class="filmData">${['speed','height','rate','offset'].map(k=>'<div id="film-'+k+'"><small></small><output></output></div>').join('')}</div></div>
 <div class="filmDeck"><div class="filmTrack">
 <input type="range" aria-label="Replay timeline" min="0" max="${last}" step="1">
 ${events.map(([t,name,kind])=>`<button class="pin ${kind}" data-tick="${t}" style="left:${100*t/last}%" title="${name} · ${stamp(t)}" aria-label="Inspect ${name} at ${stamp(t)}"></button>`).join('')}
 </div>
 <div class="filmTools">
 <div class="transport">${skip('filmBack','ChevronLeft','Back five seconds')}<button id="filmPlay"></button>${skip('filmForward','ChevronRight','Forward five seconds')}<time></time></div>
 <button id="filmJump">${icon('PlaneLanding',17)}${touch<0?'Final seconds':'Touchdown'}</button>
 <div class="filmSelect"><label>${icon('Camera',16)}<select aria-label="Camera" id="filmCam"><option value="auto">Director</option><option value="3">Tracking</option><option value="4">Runway</option><option value="0">Chase</option><option value="1">Centreline</option><option value="2">Cockpit</option></select></label>
 <label>${icon('Gauge',16)}<select aria-label="Playback speed" id="filmRate"><option value="auto">Auto speed</option><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select></label></div>
 </div></div></footer>`;
 document.body.append(movie);movie.showModal();
 const el=q=>movie.querySelector(q),bar=el('input'),play=el('#filmPlay'),cam=el('#filmCam'),rate=el('#filmRate');
 let tick=bound(startTick??marker-9*HZ,0,last),playing=true,handle=0,previous=performance.now();
 const put=(selector,value)=>{const n=el(selector);if(n.textContent!==value)n.textContent=value};
 function metric(id,name,value){
  put('#film-'+id+' small',name);put('#film-'+id+' output',value)
 }
 function draw(){
  const s=sampleFilm(frames,tick),d=(tick-marker)/HZ;
  s.focusZ=frames[marker].z;
  const mode=cam.value==='auto'?(d< -5?0:d< -1.6?3:d<1.4?4:d<6?3:0):Number(cam.value);
  const angle=mode===3?.62*Math.sin(d*.42):.32*Math.sin(d*.29);
  scene(el('canvas'),s,mode,false,mode===0?.81:1,angle);
  const lite=!scene.accelerated();
  if(lite)for(const opt of cam.options)if(['3','4'].includes(opt.value))opt.disabled=true;
  bar.value=tick;
  bar.style.setProperty('--played',100*tick/last+'%');
  put('time',stamp(tick)+' / '+stamp(last));
  put('#shot',lite&&mode>2?'Chase · Lite':['Chase','Centreline','Cockpit','Tracking','Runway'][mode]);
  put('#phase',tick>=last?film.end:s.touch?(d<1.4?'Touchdown':s.braking?'Braking':'Rollout'):s.h<=aircraftFor(a).flare+.55?'Flare':'Final approach');
  metric('speed',s.touch?'Ground speed':'Airspeed',Math.round(s.v)+' kt');
  metric('height',s.touch?'To target':'Altitude',s.touch?Math.round(target(a)-s.z)+' m':Math.round(s.h/.3048)+' ft');
  metric('rate',s.touch?'Touchdown':'Vert speed',(s.touch?s.touch.sink:Math.round(s.vs*196.85))+' fpm');
  metric('offset','Offset',lateral(s.x));
  const title=playing?'Pause':tick>=last?'Restart':'Play';
  if(play.title!==title){
   play.title=title;play.setAttribute('aria-label',title);
   play.innerHTML=icon(playing?'Pause':tick>=last?'RotateCcw':'Play',19)
  }
 }
 function animateFilm(now){
  const d=(tick-marker)/HZ;
  const speed=rate.value==='auto'?(d>-.9&&d<1.3?.28:d>5?2:1):Number(rate.value);
  tick=Math.min(last,tick+bound(now-previous,0,200)*HZ*.001*speed);
  previous=now;playing=tick<last;draw();
  if(playing)handle=requestAnimationFrame(animateFilm)
 }
 function seek(t,run){
  cancelAnimationFrame(handle);tick=bound(t,0,last);playing=run&&tick<last;previous=performance.now();draw();
  if(playing)handle=requestAnimationFrame(animateFilm)
 }
 play.onclick=()=>seek(tick>=last?0:tick,!playing);
 el('#filmJump').onclick=()=>seek(touch<0?last-4*HZ:marker-1.5*HZ,true);
 el('#filmBack').onclick=()=>seek(tick-5*HZ,playing);
 el('#filmForward').onclick=()=>seek(tick+5*HZ,playing);
 for(const pin of movie.querySelectorAll('[data-tick]'))pin.onclick=()=>seek(+pin.dataset.tick,false);
 bar.oninput=()=>seek(+bar.value,false);cam.onchange=draw;
 el('#filmExit').onclick=()=>movie.close();
 const onResize=()=>{if(!playing)draw()};
 window.addEventListener('resize',onResize);
 movie.onclose=()=>{cancelAnimationFrame(handle);window.removeEventListener('resize',onResize);scene.release();movie.remove()};
 movie.onkeydown=e=>{
  if(e.target.tagName==='SELECT')return;
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play.click()}
  if(e.target!==bar&&['ArrowLeft','ArrowRight'].includes(e.code)){
   e.preventDefault();seek(tick+(e.code==='ArrowLeft'?-5:5)*HZ,playing)
  }
 };
 seek(tick,true);play.focus({preventScroll:true})
}
