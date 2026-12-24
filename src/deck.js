// Common artwork for the briefing screen and the cockpit. All positions are CSS pixels.
// The DOM buttons over this surface share the exact bounds of their painted faces.
const zinc='#96aabe',ice='#f3f7ff',aqua='#62e4c7',coral='#ff7848',gold='#ffcb77',violet='#ff78f1';
function brush(c){
 const rect=(x,y,w,h,r,fill,stroke='',b=1)=>{
  c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=b;c.stroke()}
 };
 const ramp=(x,y,u,v,...colors)=>{
  const g=c.createLinearGradient(x,y,u,v);colors.forEach((k,i)=>g.addColorStop(i/(colors.length-1),k));return g
 };
 const txt=(v,x,y,f=14,color=ice,b=500,align='left',mono=false,width=5000)=>{
  c.font=(Math.round(b/100)*100)+' '+f+'px '+(mono?'Mono, monospace':'Geist, system-ui, sans-serif');
  c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(String(v),x,y,Math.max(1,width))
 };
 const label=(v,x,y,f=12,color=zinc,align='left',width)=>txt(v,x,y,f,color,550,align,true,width);
 const iconAt=(key,x,y,size,color=ice)=>{
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/24,size/24);
  c.lineWidth=1.85;c.strokeStyle=color;c.lineCap=c.lineJoin='round';
  for(const match of (icons[key]||'').matchAll(/<(path|circle|rect|line|polyline|polygon) ([^>]+)>/g)){
   const t=Object.fromEntries([...match[2].matchAll(/([a-z0-9]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
   if(t.d)c.stroke(new Path2D(t.d));
   else if(t.r){c.beginPath();c.arc(+t.cx,+t.cy,+t.r,0,Math.PI*2);c.stroke()}
   else if(t.width)rect(+t.x||0,+t.y||0,+t.width,+t.height,+t.rx||0,null,color,1.85);
   else if(t.x1)line(c,+t.x1,+t.y1,+t.x2,+t.y2,color,1.85);
   else if(t.points)c.stroke(new Path2D('M'+t.points+(match[1]==='polygon'?'Z':'')));
  }
  c.restore()
 };
 return {rect,ramp,txt,label,iconAt}
}
function hitRegions(container,buttons){
 const hits=container.querySelectorAll('button');
 if(hits.length!==buttons.length||buttons.some((b,i)=>hits[i].dataset.act!==b[0]))
  container.innerHTML=buttons.map(([act,name])=>'<button type="button" data-act="'+act+'" title="'+esc(name)+'" aria-label="'+esc(name)+'"></button>').join('');
 container.querySelectorAll('button').forEach((el,i)=>{
  const [,name,x,y,w,h]=buttons[i];
  if(el.title!==name){el.setAttribute('aria-label',name);el.title=name}
  Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
 })
}
function jetGlyph(c,x,y,size,angle,color){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/30,size/30);
 polygon(c,[[0,-16],[2,-12],[2,-4],[14,3],[14,6],[2,3],[1.5,10],[6,13],[6,15],[0,13],[-6,15],[-6,13],[-1.5,10],[-2,3],[-14,6],[-14,3],[-2,-4],[-2,-12]],color,'#0f0f0f',.86);c.restore()
}
// Runway coordinate schematic. The approach is tilted to fit a wide briefing card.
function briefingMap(c,x,y,w,h,a){
 const {rect,txt,label,ramp}=brush(c);
 c.save();rect(x,y,w,h,10,'#030303');c.clip();c.translate(x,y);
 const rng=seedRand(a.length);
 for(let i=0;i<140;i++){
  const X=rng()*w,Y=rng()*h;
  c.save();c.translate(X,Y);c.rotate(i%2?-.34:.32);
  rect(0,0,18+rng()*85,2+rng()*14,1,'#557b9e0e');c.restore()
 }
 for(let i=-h;i<w+h;i+=25)line(c,i,0,i,h,'#88b9da15');
 for(let i=0;i<h;i+=25)line(c,0,i,w,i,'#88b9da15');
 const dx=w*.82,dy=h*.49,ang=-Math.atan2(dy,dx);
 const dist=Math.hypot(dx,dy),sc=dist/(a.length-START),rw=-START*sc;
 c.translate(w*.09,h*.765);c.rotate(ang);
 for(let r=500;r<6800;r+=500){c.beginPath();c.arc(rw,0,r*sc,0,Math.PI*2);c.strokeStyle='#85c4eb2e';c.lineWidth=.9;c.stroke()}
 line(c,0,0,rw,0,'#ff91e032',9);line(c,0,0,rw,0,violet,2);
 rect(rw,-8,dist-rw,16,2,'#5b5b5b','#cbd9e1');
 rect(rw+125*sc,-7,280*sc,14,1,'#54e7bd99');
 c.setLineDash([7,6]);line(c,rw+3,0,dist-3,0,ice,1.5);c.setLineDash([]);
 for(const end of [rw+3,dist-10])for(let j=-6;j<7;j+=3)line(c,end,j,end+7,j,ice,1.3);
 const mark=rw+target(a)*sc;line(c,mark,-13,mark,13,coral,3);
 const tag=(x,y,text,color,off=0)=>{c.save();c.translate(x,y);c.rotate(-ang);label(text,off,0,11,color,'center');c.restore()};
 GATES.forEach((z,i)=>{
  const u=(z-START)*sc;
  polygon(c,[[u,-5],[u+5,0],[u,5],[u-5,0]],'#1a1a1a',aqua,1.7);
  if(w>415||i===0)tag(u,-16,'G'+(i+1),aqua)
 });
 tag(rw+5,-22,'RWY '+a.runway,ice);tag(mark,23,'STOP',gold);
 jetGlyph(c,0,0,25,Math.PI/2,ice);c.restore();
 label('APP  '+deg(a.heading),x+12,y+15,11,'#bfcede');
 windDial(c,x+w-24,y+h-25,a.wind-a.heading+ang/RAD+90);
 label(a.speed+' kt',x+w-48,y+h-24,11,aqua,'right')
}
function windDial(c,x,y,from){
 c.save();c.translate(x,y);dot(c,0,0,17,'#1a1a1a');
 for(let i=0;i<8;i++){line(c,0,-16,0,-13,'#91afc6');c.rotate(Math.PI/4)}
 c.rotate(from*RAD);line(c,0,-10,0,9,aqua,2);
 polygon(c,[[-5,4],[5,4],[0,11]],aqua);c.restore()
}
function landingDials(c,x,y,w,h,a){
 const {txt,label}=brush(c),cw=w/2,ch=h/2;
 const entries=[['Airspeed','138 kt',138/200,aqua],['Glidepath','3.0°',.5,'#88beff'],['Flare','12 ft',12/30,'#d8a0ff'],['Stop',target(a).toLocaleString('en-US')+' m',target(a)/a.length,gold]];
 entries.forEach(([name,value,f,color],i)=>{
  const X=x+i%2*cw,Y=y+ch*(.5+Math.floor(i/2)),r=Math.min(22,ch*.32,cw*.145),cx=X+r+6;
  const arc=(v,col)=>{c.beginPath();c.arc(cx,Y, r,Math.PI*.75,Math.PI*(.75+1.5*v));c.strokeStyle=col;c.lineWidth=3;c.stroke()};
  arc(1,'#363636');arc(f,color);
  const angle=Math.PI*(.75+1.5*f);
  line(c,cx,Y,cx+Math.cos(angle)*(r-4),Y+Math.sin(angle)*(r-4),ice,1.6);dot(c,cx,Y,2.3,color);
  const tx=cx+r+8,room=X+cw-tx-3;
  txt(name,tx,Y-10,12,'#b8c9dc',500,'left',false,room);
  label(value,tx,Y+10,15,ice,'left',room)
 });
 line(c,x+4,y+ch,x+w-4,y+ch,'#9db4cc29')
}
// Experience stays on this device and never changes a submitted score.
function flightXP(flight){
 return flight.end==='Parked'?Math.floor((flight.points||0)/10):0
}
function pilotRank(xp){
 const levels=[['Cadet',0],['First officer',250],['Captain',1000],['Senior captain',3000]];
 const i=levels.findLastIndex(([,min])=>xp>=min);
 const [name,min]=levels[i],next=levels[i+1]?.[1];
 return {name,next,nextName:levels[i+1]?.[0],fraction:next?(xp-min)/(next-min):1}
}
function approachLevel(a){
 const cross=Math.abs(a.speed*Math.sin((a.wind-a.heading)*RAD));
 const difficulty=cross+(a.light==='Night'?4:a.light==='Dusk'?2:0);
 return difficulty>=11?'Hard':difficulty>=5?'Medium':'Easy'
}
function modeSketch(id){
 const art={
  free:'<g class="floatJet"><path d="M0 98Q74 96 131 43M0 105Q74 101 132 46" fill="none" stroke="currentColor"/><path d="M126 42l9-1-2-20 5-3 10 16 17-8q9-2 4 5l-16 12 1 20-5 4-8-19-9 3-6 9-4 1 1-11-8-7 4-3z"/></g>',
  training:'<g fill="none" stroke="currentColor" stroke-width="2"><path d="M39 114l85-62h12l52 62M116 58v-17h29v20M98 71V27h64v51M60 98V9h122v90"/><path stroke-width="4" stroke-dasharray="9 6" d="M109 114l21-59"/></g>',
  extreme:'<g stroke="currentColor" fill="none" stroke-width="2"><path d="M85 60a16 16 0 0 1 4-32q12-29 36-13a23 23 0 0 1 38 12 17 17 0 0 1 0 34h-21M69 69L54 89m34-23L65 98m88-31-17 23m35-21-24 34"/></g><path class="bolt" d="M123 29h17l-20 26h16L92 99l16-35H94z"/>',
  custom:'<g stroke="currentColor" stroke-width="2" fill="none" transform="translate(84 23) skewX(-18)"><path d="M0 9H94M0 33H94M0 57H94"/><g fill="#261f38"><circle cx="62" cy="9" r="7"/><circle cx="23" cy="33" r="7"/><circle cx="46" cy="57" r="7"/></g></g>'
 };
 return '<svg class="sketch" viewBox="0 0 190 110" fill="currentColor" aria-hidden="true"><circle opacity=".12" cx="129" cy="58" r="48"/><path opacity=".19" d="M0 110l50-33 15 7 31-23 33 28 36-27 25 16v32Z"/><path opacity=".27" d="M0 110l57-16 25 5 44-18 19 9 45-22v42Z"/>'+art[id]+'</svg>'
}
function deckMarkup(a,ready){
 const github=OFFLINE&&typeof location!=='undefined'&&location.hostname==='ayushap18.github.io';
 const nav=[['home','Flight deck','Plane'],['service','Career','Award'],['board','Leaderboard','Trophy'],['book','Logbook','BookOpen'],['desk','Airports','TowerControl']];
 const section=(action,glyph,title,body)=>`<button class="brief" data-act="${action}"><span class="tileHead">${icon(glyph,18)}${title}${icon('ChevronRight',16)}</span>${body}</button>`;
 const info=(glyph,label,value)=>`<span>${icon(glyph,17)}<small>${label}</small><b>${esc(value)}</b></span>`;
 return `<main class="deck" aria-label="Glidepath 3D v${VERSION} flight deck">
 <header class="deckBar"><div class="wordmark"><svg width="37" height="37" viewBox="0 0 46 40" aria-hidden="true"><path fill="#ff7845" d="M0 16 46 1 32 37 19 24 8 31 12 21Z"/><path fill="#ffbd91" d="M12 21 46 1 19 24 8 31Z"/></svg>Glidepath</div>
 <nav>${nav.map(([id,name,glyph],i)=>`<button data-act="${id}" ${i?'':'aria-current="page"'}>${icon(glyph,16)}${name}</button>`).join('')}</nav>
 <div class="deckTools">${btn('sound','Sound','Volume2')}${btn('settings','Settings','Settings')}
 <button data-act="profile"><span id="monogram"></span><span><strong id="pilotName"></strong><small id="pilotLevel"></small></span></button></div></header>
 <section class="dailyHero">
 <div class="skyStage"><canvas id="preview" aria-hidden="true"></canvas></div>
 <div class="mission">
 <div class="missionDay"><b>Daily challenge</b><time>${titleDay(a.day)}</time></div>
 <h1>${esc(a.city)}</h1>
 <p><span>${esc(a.iata||a.icao)}</span>${esc(a.name)}</p>
 <div class="conditions">${info('PlaneLanding','Runway',a.runway+' · '+deg(a.heading))}${info('Wind','Wind',deg(a.wind)+' · '+a.speed+' kt')}${info(a.light==='Night'?'Moon':a.light==='Day'?'Sun':'Sunset','Light',a.light)}</div>
 <div class="launch"><button class="primary" data-act="${ready?'fly':'retry'}">${icon(ready?'PlaneTakeoff':'RefreshCw')}${ready?'Start flight':'Reconnect'}</button><button class="secondary" data-act="guide">${icon('CircleHelp',18)}How to fly</button></div>
 </div>
 <span class="difficulty">${icon('Signal',16)}${approachLevel(a)} approach</span>
 <div class="cameras"><button data-act="viewpoint">${icon('Camera',16)}<span></span></button><button data-act="hangar">${icon('Plane',16)}Fleet</button>${btn('motion','Pause animation','Pause','')}</div>
 </section>
 <div class="modeHead"><h2>Flight modes</h2>${github?'<button data-act="online">Play online ↗</button>':OFFLINE?'':'<button data-act="competition">'+icon('Users',17)+'Competition <span id="livePilots"></span>'+icon('ChevronRight',14)+'</button>'}</div>
 <section class="modeGrid" aria-label="Practice flights">${Object.entries(flightModes).map(([id,[name,glyph,note,color]])=>`<button data-act="${id}" style="--accent:${color}">${modeSketch(id)}${icon(glyph,23)}<strong>${name}</strong><span>${note}</span></button>`).join('')}</section>
 <section class="briefGrid" aria-label="Flight briefing">
 ${section('plate','Map','Approach map',`<canvas id="miniChart" aria-label="${esc(a.icao)} runway ${esc(a.runway)}"></canvas><span class="mapLegend">${esc(a.icao)} · ${a.length.toLocaleString('en-US')} × ${a.width} m <span>3 gates · 2.48 km</span></span>`)}
 ${section('guide','Gauge','Landing targets',`<canvas id="targets" aria-label="138 kt, glidepath 3 degrees, flare at 12 ft, stop at ${target(a)} m"></canvas>`)}
 ${section('board','Trophy','Pilot record',['Tries today','Best today','All-time best',OFFLINE?'Device rank':'Global rank'].map((s,i)=>'<span class="recordLine">'+s+'<b id="record'+i+'"></b></span>').join('')+'<span id="rankInfo"></span><span class="levelTrack"><i></i></span>')}
 </section>
 <section id="career" aria-label="Pilot progress"></section><footer id="deckFooter"></footer></main>`
}

let preview=null,deckPaused=null;
function mountPreview(){
 const a=state.a,s=initial(a),stage=$('.skyStage'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 Object.assign(s,{x:0,z:-850,h:pathHeight(-850),yaw:0,bank:0});
 const m=preview={scene:makeScene(a),s,angle:0,external:true,paused:deckPaused??motion.matches,visible:true,time:0};
 function paint(){
  s.t=m.time*HZ;s.bank=m.external?-7+2*Math.sin(m.time*.43):0;
  m.scene($('#preview'),s,m.external?5:2,false,.97,m.angle+.14*Math.sin(m.time*.23));
 }
 function animate(now){
  m.frame=0;
  if(m!==preview||m.paused||!m.external||!m.visible||document.hidden||panel.open||!m.scene.accelerated()){m.last=0;return}
  if(!m.last||now-m.last>=40){
   m.time+=m.last?Math.min(80,now-m.last)/1000:0;m.last=now;paint()
  }
  m.frame=requestAnimationFrame(animate)
 }
 m.update=()=>{
  const key=[stage.clientWidth,stage.clientHeight,devicePixelRatio,m.external,skyTexture.complete,districtTexture.complete,document.fonts.status].join('/');
  if(key!==m.key){
   m.key=key;paint();
   for(const [id,draw] of [['#miniChart',briefingMap],['#targets',landingDials]]){
    const [c,w,h]=canvasSize($(id));c.clearRect(0,0,w,h);draw(c,0,0,w,h,a)
   }
  }
  const orbit=m.external&&m.scene.accelerated();
  stage.style.cursor=orbit?'grab':'default';
  stage.title=orbit?'Drag to orbit the aircraft':'';
  if(!m.frame&&m.external&&!m.paused&&m.visible&&m.scene.accelerated())m.frame=requestAnimationFrame(animate)
 };
 stage.onpointerdown=e=>{
  if(!m.external||!m.scene.accelerated())return;
  stage.setPointerCapture(e.pointerId);m.drag={x:e.clientX,id:e.pointerId,angle:m.angle}
 };
 stage.onpointermove=e=>{
  if(e.pointerId!==m.drag?.id)return;
  m.angle=m.drag.angle+(m.drag.x-e.clientX)*4/stage.clientWidth;paint()
 };
 stage.onpointerup=stage.onlostpointercapture=stage.onpointercancel=()=>m.drag=null;
 m.observer=new ResizeObserver(()=>{if(preview===m){m.key=null;m.update()}});
 m.observer.observe(stage);m.observer.observe($('#miniChart'));m.observer.observe($('#targets'));
 m.visibility=new IntersectionObserver(([entry])=>{if(preview===m){m.visible=entry.isIntersecting;m.update()}});
 m.visibility.observe(stage);
 motion.onchange=()=>{if(m===preview&&deckPaused===null){m.paused=motion.matches;redrawDeck()}};
 m.detach=()=>{motion.onchange=null;m.visibility.disconnect()}
}
function redrawDeck(){
 if(state.view!=='home'||!preview)return;
 preview.update();
 const xp=pilotXP(),rank=pilotRank(xp),name=pref.name||'GP',board=state.board;
 const put=(id,text)=>{const el=$(id);if(el&&el.textContent!==String(text))el.textContent=text};
 put('#monogram',Array.from(name).slice(0,2).join('').toUpperCase());
 put('#pilotName',name);put('#pilotLevel',rank.name+' · '+xp+' XP');
 put('#livePilots',traffic?traffic.online+' online':'');
 put('#rankInfo',rank.name+' · '+xp+(rank.next?' / '+rank.next:'')+' XP');
 $('.levelTrack i').style.width=100*rank.fraction+'%';
 [board.tries??0,board.best??'—',board.record??'—',rankText(OFFLINE?board.dailyRank:board.globalRank)].forEach((value,i)=>put('#record'+i,value));
 put('.cameras button span',preview.external?'Cockpit':'Exterior');
 $('.deck').classList.toggle('still',preview.paused);
 for(const [id,label,glyph] of [['sound',pref.audio?'Mute sound':'Enable sound',pref.audio?'Volume2':'VolumeX'],['motion',preview.paused?'Play animation':'Pause animation',preview.paused?'Play':'Pause']]){
  const el=$('.deck [data-act="'+id+'"]');
  if(el.title!==label){el.title=label;el.setAttribute('aria-label',label);el.innerHTML=icon(glyph,18)}
 }
 renderCareer()
}
function home(){
 state.practice=null;
 stopInspection();renderer?.release();renderer=null;
 state.view='home';state.modal='';if(panel.open)panel.close();
 root.innerHTML=deckMarkup(state.a,state.ready);
 mountPreview();redrawDeck()
}
function countdown(){
 if(state.view!=='home'||document.hidden||state.modal)return;
 if(state.ready&&state.a.day!==istDay()&&!state.reloading){
  state.reloading=true;boot().finally(()=>state.reloading=false);return
 }
 redrawDeck()
}
let inspection=null;
function stopInspection(){
 stopRoute();
 if(preview){preview.detach();preview.observer?.disconnect();cancelAnimationFrame(preview.frame);preview.scene.release();preview=null}
 if(!inspection)return;
 cancelAnimationFrame(inspection.frame);inspection.scene.release();inspection=null
}
function inspectAircraft(code=load('fleetChoice','A320')){
 if(!state.ready)return toast('Reconnect first.');
 stopInspection();
 state.view='hangar';state.modal='';
 const f=aircraftFor({mode:'free',aircraft:code});
 const a={...state.a,mode:'free',aircraft:f.code};
 root.innerHTML='<main class="showroom"><canvas id="inspection" aria-label="3D aircraft preview"></canvas><div class="inspectHead"><button class="secondary" data-act="home">'+icon('ChevronLeft')+'Flight deck</button><button class="primary" data-act="fleetFly">'+icon('Play',17)+'Free Flight</button></div>'+
 '<div class="inspectFoot"><small>SKYLINE &nbsp; / &nbsp; '+f.level.toUpperCase()+' &nbsp; / &nbsp; PRACTICE</small><select aria-label="Select aircraft" id="fleetSelect">'+fleet.map(item=>'<option value="'+item.code+'" '+(item===f?'selected':'')+'>'+item.name+'</option>').join('')+'</select><div class="fleetCard">'+fleetStats(f)+'</div><p id="orbitTip">Drag to orbit · Scroll to zoom</p><div class="buttons">'+btn('less','Zoom out','Minus')+btn('spin','Toggle rotation','Pause')+btn('more','Zoom in','Plus')+'</div></div></main>';
 $('#fleetSelect').onchange=e=>{inspectAircraft(e.target.value);$('#fleetSelect').focus()};
 const s=initial(a),canvas=$('#inspection'),reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 s.z=-520;s.h=pathHeight(s.z);s.x=0;s.yaw=3;s.bank=-4;
 const model=inspection={scene:makeScene(a),zoom:1,angle:.46,drag:null,spin:!reduced,time:0,frame:0,dirty:true};
 const spinner=$('[data-act="spin"]');
 function spinning(on){model.spin=on;spinner.innerHTML=icon(on?'Pause':'Play');spinner.setAttribute('aria-pressed',String(on))}
 spinning(!reduced);
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);spinning(false);
  model.drag={id:e.pointerId,x:e.clientX,angle:model.angle}
 };
 canvas.onpointermove=e=>{
  if(model.drag?.id===e.pointerId){model.angle=bound(model.drag.angle+(model.drag.x-e.clientX)*3.4/canvas.clientWidth,-1.69,1.19);model.dirty=true}
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>model.drag=null;
 model.adjust=by=>{model.zoom=bound(model.zoom+by,.7,1.12);model.dirty=true};
 model.toggle=()=>spinning(!model.spin);
 canvas.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();model.adjust(-Math.sign(e.deltaY)*.04)}};
 let sign=1;
 function frame(now){
  if(inspection!==model)return;
  if(!document.hidden&&(model.dirty||now-model.time>=42)){
   if(model.spin){
    model.angle+=sign*.00018*Math.min(80,now-model.time);
    if(model.angle>=1.18||model.angle<=-1.65)sign*=-1
   }
   model.time=now;model.dirty=false;s.t=Math.round(now*.03);
   model.scene($('#inspection'),s,0,false,model.zoom,model.angle)
  }
  model.frame=requestAnimationFrame(frame)
 }
 frame(performance.now());
 if(!model.scene.accelerated()){
  $('#orbitTip').textContent='Lightweight view · Zoom with + and −';
  spinner.hidden=true
 }
}
