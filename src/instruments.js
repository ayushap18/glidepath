
let gpsRange=0,powerAim=null,layoutStamp='';
function toggleInstruments(){
 const flight=$('.flight');
 if(!flight||paused&&!$('.watchFlight'))return;
 flight.classList.toggle('cleanView');
 frameTick=-1;refreshPreview()
}
function mountControls(){
 const container=$('#consoleHits');
 container.onpointerdown=e=>{
  const el=e.target.closest('button');
  if(!el||paused||demonstration)return;
  const id=el.dataset.act;
  if(id!=='thrust'&&!id.startsWith('key'))return;
  e.preventDefault();el.setPointerCapture(e.pointerId);
  if(id==='thrust')setLever(e,el);
  else{
   const m=Number(id.slice(3));if(m&48)powerAim=null;
   pointers.set(e.pointerId,m)
  }
 };
 function setLever(e,el){
  const rect=el.getBoundingClientRect();
  powerAim=bound((e.clientX-rect.left-7)/(rect.width-14)*100,0,100);
  frameTick=-1
 }
 container.onpointermove=e=>{
  const el=e.target;
  if(!paused&&!demonstration&&el.dataset.act==='thrust'&&el.hasPointerCapture(e.pointerId))setLever(e,el)
 };
 container.onpointerup=container.onpointercancel=container.onlostpointercapture=e=>pointers.delete(e.pointerId)
}
function paintControls(s,a,mask){
 const canvas=$('#instruments');
 if(!canvas.clientWidth||!canvas.clientHeight)return;
 const [c,w,h]=canvasSize(canvas);
 const buttons=drawConsole(c,w,h,a,s,mask,trail,gpsRange,!OFFLINE&&pref.map,demonstration);
 const stamp=w+'/'+h;
 if(stamp!==layoutStamp){
  hitRegions($('#consoleHits'),buttons);layoutStamp=stamp;
  $('#consoleHits').querySelectorAll('button').forEach(el=>{
   if(el.dataset.act.startsWith('key')||el.dataset.act==='thrust'){
    el.tabIndex=-1;const bits=el.dataset.act==='thrust'?48:Number(el.dataset.act.slice(3));
    el.disabled=demonstration||(a.drill==='steer'&&!(bits&3))||(a.drill==='pitch'&&!(bits&12))
   }
  });
 }
 if(s.t%6===0){
  const pos=position(a,s.x,s.z).map(x=>x.toFixed(5)).join(', ');
  const d=flightReadings(a,s);
  canvas.setAttribute('aria-label','GPS '+pos+'. Heading '+deg(d.heading)+', track '+deg(d.track)+'. Wind from '+deg(d.from)+' at '+Math.round(d.speed)+' knots. '+Math.round(s.v)+' knots. Height '+d.agl+' ft. Vertical speed '+d.vs+' fpm. Offset '+lateral(s.x)+'. Thrust '+Math.round(s.thrust)+' percent.');
  setText('coord',pos)
 }
}
function flightMarkup(a,demo){
 return '<main class="flight"><canvas id="scene" aria-label="Three dimensional approach. Drag to orbit."></canvas><canvas id="glass" aria-hidden="true"></canvas><div id="vector" hidden></div>'+
 '<div class="flightTop"><div class="routeBox">'+icon('PlaneLanding',20)+'<strong>'+esc(a.iata)+' <em>/</em> '+esc(a.runway)+'</strong><span id="dist"></span></div>'+
 '<div class="gateBox" id="flags"></div><div class="flyTools">'+btn('sound','Sound',pref.audio?'Volume2':'VolumeX')+btn('camera','Change camera (C)','Camera')+btn('hide','Toggle instruments (H)','Eye')+btn('pause','Pause (Esc)','Pause')+'</div></div>'+
 '<div id="cue" role="status"></div><div class="consoleBase"><div class="consoleInfo"><span id="coord"></span><span>'+(demo?'INSTRUCTOR DEMO':a.drill?drills[a.drill][0].toUpperCase()+'  ·  TRAINING':'ARROWS  ·  PITCH & BANK     W / S  ·  THRUST     SPACE  ·  BRAKE')+'</span><span id="course"></span></div><canvas id="instruments" role="img"></canvas><div id="consoleHits" class="hits" role="group" aria-label="Aircraft controls and GPS"></div>'+
 '<div id="gpsCredit" '+(!pref.map||OFFLINE?'hidden':'')+'>'+mapCredit+'</div></div></main>'
}
