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
function fitPhoto(c,photo,x,y,w,h,anchor=.5){
 if(!photo.complete||!photo.naturalWidth)return;
 const r=Math.max(w/photo.naturalWidth,h/photo.naturalHeight),sw=w/r,sh=h/r;
 c.drawImage(photo,(photo.naturalWidth-sw)*anchor,(photo.naturalHeight-sh)*.48,sw,sh,x,y,w,h)
}
function jetGlyph(c,x,y,size,angle,color){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size/30,size/30);
 polygon(c,[[0,-16],[2,-12],[2,-4],[14,3],[14,6],[2,3],[1.5,10],[6,13],[6,15],[0,13],[-6,15],[-6,13],[-1.5,10],[-2,3],[-14,6],[-14,3],[-2,-4],[-2,-12]],color,'#061621',.86);c.restore()
}
// Runway coordinate schematic. The approach is tilted to fit a wide briefing card.
function briefingMap(c,x,y,w,h,a){
 const {rect,txt,label,ramp}=brush(c);
 c.save();rect(x,y,w,h,10,'#0b1c2a');c.clip();c.translate(x,y);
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
 rect(rw,-8,dist-rw,16,2,'#60778a','#cbd9e1');
 c.setLineDash([7,6]);line(c,rw+3,0,dist-3,0,ice,1.5);c.setLineDash([]);
 for(const end of [rw+3,dist-10])for(let j=-6;j<7;j+=3)line(c,end,j,end+7,j,ice,1.3);
 const mark=rw+target(a)*sc;line(c,mark,-13,mark,13,coral,3);
 const tag=(x,y,text,color,off=0)=>{c.save();c.translate(x,y);c.rotate(-ang);label(text,off,0,11,color,'center');c.restore()};
 GATES.forEach((z,i)=>{
  const u=(z-START)*sc;
  polygon(c,[[u,-5],[u+5,0],[u,5],[u-5,0]],'#102430',aqua,1.7);
  if(w>415||i===0)tag(u,-16,'G'+(i+1),aqua)
 });
 tag(rw+5,-22,'RWY '+a.runway,ice);tag(mark,23,'STOP',gold);
 jetGlyph(c,0,0,25,Math.PI/2,ice);c.restore();
 label('APP  '+deg(a.heading),x+12,y+15,11,'#bfcede');
 label('3.0°',x+w-12,y+h-14,11,aqua,'right')
}
function deckHeight(w,h){
 return w<720?Math.max(1224,h):w<1020?Math.max(916,h):Math.max(726,Math.min(1160,h))
}
function drawDeck(c,w,h,a,board,log,pilot,ready,photo){
 const {rect,ramp,txt,label,iconAt}=brush(c),hits=[];
 const small=w<720,mid=w<1020,tiny=w<380;
 const width=Math.min(w-(small?28:mid?50:Math.min(136,w*.085)),1650),left=(w-width)/2,right=w-left;
 const head=small?104:78,gap=small?12:mid?15:20;
 const top=head+gap,hero=small?440:mid?390:Math.round((h-153)*.59);
 const hit=(...v)=>hits.push(v);
 rect(0,0,w,h,0,ramp(0,0,w,h,'#0d1826','#070f1b','#091420'));
 const logoY=small?29:head/2;
 c.save();c.translate(left,logoY-15);c.scale(.81,.81);
 polygon(c,[[1,20],[46,2],[25,36],[21,23]],coral);
 polygon(c,[[21,23],[46,2],[16,21]],'#ffc098');polygon(c,[[21,23],[22,35],[27,29]],'#c3522a');c.restore();
 txt('Glidepath',left+44,logoY,small?22:25,ice,700);
 const nav=small?[['home','Deck','Plane'],['board','Rankings','Trophy'],['book','Logbook','BookOpen'],['desk','Airports','TowerControl']]:
 [['home','Flight deck','Plane'],['board','Leaderboard','Trophy'],['book','Logbook','BookOpen'],['desk','Airport desk','TowerControl']];
 const nw=small?width:Math.min(580,width-376),nx=small?left:(w-nw)/2,ny=small?80:logoY;
 nav.forEach(([action,name,glyph],i)=>{
  const size=nw/4,X=nx+(i+.5)*size,color=i?zinc:ice,big=!mid||width>850;
  if(big)iconAt(glyph,X-size*.39,ny,16,i?zinc:coral);
  txt(name,X+(big?10:0),ny,small?12:mid?13:15,color,i?490:620,'center',false,size-(big?30:6));
  hit(action,name,X-size/2,ny-21,size,42);
  if(i===0)rect(X-size*.39,head-3,size*.78,3,2,coral)
 });
 for(const [id,ico,d,title] of [['sound',pilot.audio?'Volume2':'VolumeX',116,'Sound'],['settings','Settings',70,'Settings'],['profile','User',20,'Pilot profile']]){
  const X=right-d;
  if(id==='profile')rect(X-18,logoY-18,36,36,18,'#213343','#526577');
  iconAt(ico,X,logoY,19,'#d4dfeb');hit(id,title,X-21,logoY-21,42,42)
 }
 line(c,0,head,w,head,'#bcd5ff26');
 c.save();rect(left,top,width,hero,21,'#102237');c.clip();
 if(small){
  fitPhoto(c,photo,left,top,width,220,.83);
  rect(left,top,width,245,0,ramp(0,top+123,0,top+220,'#0b192700','#0b1927'));
  rect(left,top+219,width,hero-210,0,'#0b1927')
 }else{
  const pw=width*.846;
  fitPhoto(c,photo,right-pw,top,pw,hero,.7);
  rect(left,top,width,hero,0,ramp(left,0,left+width*.62,0,'#081624','#081624','#081624e3','#08162477','#08162400'));
  rect(left,top,width,hero,0,ramp(0,top,0,top+hero,'#0816241c','#08162400','#040d1b4d'))
 }
 c.restore();rect(left,top,width,hero,21,null,'#aecbfa35');
 const inset=small?17:Math.min(60,width*.041),x=left+inset;
 const textW=small?width-2*inset:width*.43;
 const first=top+(small?189:hero*.151),titleSize=small?41:Math.min(100,hero*.208,width*.069);
 const cityY=first+(small?37:hero*.167),airportY=cityY+titleSize*.74;
 dot(c,x+4,first,4,coral);
 label('DAILY CHALLENGE',x+17,first,small?10:13,'#ff9468');
 label(titleDay(a.day).toUpperCase(),x+(small?128:173),first,small?10:12,'#c5d3e2','left',textW-(small?128:173));
 txt(a.city,x-2,cityY,titleSize,ice,700,'left',false,textW);
 rect(x,airportY-12,48,24,5,'#d9e9ff12','#d9e9ff48');label(a.iata,x+24,airportY,13,ice,'center');
 const name=a.name.length>(small?29:47)?a.name.slice(0,small?28:46)+'…':a.name;
 txt(name,x+59,airportY,small?13:16,'#d6e1ef',450,'left',false,textW-55);
 const condY=top+(small?299:hero*.614),limit=Math.min(textW,480);
 [['PlaneLanding','RUNWAY',a.runway],['Wind','WIND',deg(a.wind)+' / '+a.speed+' kt'],[a.light==='Day'?'CloudSun':a.light==='Night'?'Moon':'Sunset','LIGHT',a.light]].forEach(([ico,name,value],i)=>{
  const X=x+[0,.29,.735][i]*limit;
  if(i&&!tiny)line(c,X-limit*.047,condY-8,X-limit*.047,condY+37,'#ffffff40');
  iconAt(ico,X+8,condY,16,'#bacee3');label(name,X+21,condY,small?10:12,'#bacee3');
  txt(value,X,condY+27,small?16:20,ice,620,'left',false,limit*[.23,.39,.26][i])
 });
 const bh=small?48:Math.min(58,hero*.142),by=top+hero-bh-(small?21:hero*.103),bw=Math.min(196,limit*.51);
 for(const [action,name,ico,X,size,main] of [[ready?'fly':'retry',ready?'Start flight':'Reconnect','Play',x,bw,true],['guide','How to fly','CircleHelp',x+bw+12,Math.min(168,limit-bw-12),false]]){
  rect(X,by,size,bh,11,main?ramp(0,by,0,by+bh,'#ff9465','#ff703a'):'#0e2132c9',main?'#ffae80':'#a9c1d654');
  const col=main?'#111823':ice;
  iconAt(ico,X+size*.19,by+bh/2,18,col);
  txt(name,X+size*.56,by+bh/2,small?14:16,col,650,'center',false,size*.67);
  hit(action,name,X,by,size,bh)
 }
 const badgeX=small?left+13:right-135,badgeY=top+14;
 rect(badgeX,badgeY,116,30,15,'#071727ee','#8af4da88');
 label('3D · v'+VERSION,badgeX+58,badgeY+15,12,aqua,'center',103);
 if(OFFLINE&&typeof location!=='undefined'&&location.hostname==='ayushap18.github.io'){
  const posX=right-151,posY=top+61;
  rect(posX,posY,138,42,21,aqua,'#ffffff80');
  iconAt('Trophy',posX+22,posY+21,16,'#092328');
  txt('Play online',posX+39,posY+21,14,'#092328',700);
  hit('online','Play online',posX,posY,138,42)
 }
 const ux=right-137,uy=small?top+13:top+hero-60;
 rect(ux,uy,118,39,20,'#07111fcb','#ffffff55');iconAt('Move',ux+21,uy+19,16,aqua);
 txt('3D view',ux+41,uy+19,14,ice,600);hit('hangar','Inspect aircraft in 3D',ux,uy,118,39);
 const bottom=top+hero+gap,cardH=small?Math.floor((h-bottom-76)/3):mid?Math.floor((h-bottom-67)/2):h-bottom-59;
 const mapWidth=small||mid?width:(width-gap*2)*.458;
 const shortW=small?width:mid?(width-gap)/2:(width-gap*2-mapWidth)/2;
 const card=(X,Y,W,H,title,glyph,action)=>{
  rect(X,Y,W,H,16,ramp(X,Y,X+W*.35,Y+H,'#132437','#0e1b2b'),'#a7bddb29');
  iconAt(glyph,X+27,Y+28,19,aqua);txt(title,X+47,Y+28,17,ice,600);
  iconAt('ChevronRight',X+W-24,Y+28,17,zinc);hit(action,title,X,Y,W,H)
 };
 card(left,bottom,mapWidth,cardH,'Approach plate','Map','plate');
 label(a.icao,left+mapWidth-48,bottom+28,12,zinc,'right');
 briefingMap(c,left+15,bottom+52,mapWidth-30,cardH-96,a);
 label(a.length.toLocaleString('en-US')+' × '+a.width+' m',left+19,bottom+cardH-22,12,'#d3dfed');
 label('3 GATES   /   2.48 km',left+mapWidth-18,bottom+cardH-22,11,zinc,'right');
 const X=mid?left:left+mapWidth+gap,Y=mid?bottom+cardH+gap:bottom;
 const lastX=small?left:X+shortW+gap,lastY=small?Y+cardH+gap:Y;
 card(X,Y,shortW,cardH,'Landing brief','ClipboardList','guide');
 const brief=[['Approach','138 kt'],['Glidepath','3.0°'],['Flare','12 ft AGL'],['Stop marker',target(a).toLocaleString('en-US')+' m']];
 brief.forEach(([k,v],i)=>{
  const row=(cardH-64)/4,ry=Y+52+row*(i+.5);
  if(i)line(c,X+19,ry-row/2,X+shortW-19,ry-row/2,'#9db4cc23');
  txt(k,X+19,ry,14,'#adbdce',460);
  label(v,X+shortW-19,ry,14,i===3?gold:ice,'right')
 });
 card(lastX,lastY,shortW,cardH,'Pilot record','Trophy','board');
 const lx=lastX+19,ly=lastY+cardH*.42;
 txt(board.best??'—',lx,ly,Math.min(40,cardH*.174),ice,660);
 label('/ 1,000',lx+(board.best==null?49:94),ly+3,14,zinc);
 txt('Best today',lx,ly+28,13,zinc,450);
 if(shortW>280){
  const rx=lastX+shortW-59,ry=ly+7;
  for(let j=0;j<32;j++){
   const ang=j*Math.PI/16;
   line(c,rx+29*Math.cos(ang),ry+29*Math.sin(ang),rx+36*Math.cos(ang),ry+36*Math.sin(ang),j<32*(board.best||0)/1000?aqua:'#425c73',2.6)
  }
  iconAt('Award',rx,ry,28,board.best?gold:zinc)
 }
 const countY=lastY+cardH-30;
 line(c,lx,countY-24,lastX+shortW-19,countY-24,'#b7cee72a');
 txt('Flights logged',lx,countY,14,'#adbdce',450);label(log.length,lastX+shortW-19,countY,15,aqua,'right');
 const foot=lastY+cardH+26;
 label(OFFLINE?'DEVICE SCORES':'CONNECTED',left,foot,small?10:12,zinc);
 const seconds=Math.max(0,Math.ceil((Date.parse(plusDays(a.day,1)+'T00:00:00+05:30')-Date.now())/1000));
 label('NEXT FLIGHT  '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':'),right,foot,small?10:12,zinc,'right');
 return hits
}

function redrawDeck(){
 if(state.view!=='home')return;
 const canvas=$('#deck');
 if(!canvas)return;
 const height=deckHeight(canvas.clientWidth,window.innerHeight);
 canvas.style.height=height+'px';
 const [c,w,h]=canvasSize(canvas);
 const buttons=drawDeck(c,w,h,state.a,state.board,load('log',[]),pref,state.ready,deckPhoto);
 hitRegions($('#menuHits'),buttons);
 const a=state.a;
 canvas.setAttribute('aria-label',a.city+' · '+a.name+' · Runway '+a.runway+' · '+a.light+' · Wind '+deg(a.wind)+' at '+a.speed+' kt. Approach at 138 kt. Flare at 12 ft. Best score '+(state.board.best??'none')+'.')
}
function home(){
 stopInspection();renderer?.release();renderer=null;
 state.view='home';state.modal='';if(panel.open)panel.close();
 root.innerHTML='<main class="deck" aria-label="Glidepath 3D v'+VERSION+' flight deck"><canvas id="deck" role="img"></canvas><nav id="menuHits" class="hits" aria-label="Flight deck controls"></nav></main>';
 redrawDeck()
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
 if(!inspection)return;
 cancelAnimationFrame(inspection.frame);inspection.scene.release();inspection=null
}
function inspectAircraft(){
 if(!state.ready)return toast('Reconnect first.');
 stopInspection();
 state.view='hangar';state.modal='';
 const a=state.a;
 root.innerHTML='<main class="showroom"><canvas id="inspection" aria-label="3D aircraft preview"></canvas><div class="inspectHead"><button class="secondary" data-act="home">'+icon('ChevronLeft')+'Flight deck</button><button class="primary" data-act="fly">'+icon('Play',17)+'Start flight</button></div>'+
 '<div class="inspectFoot"><small>'+a.iata+' / RWY '+a.runway+'</small><h2>'+esc(a.city)+'</h2><p id="orbitTip">Drag to orbit · Scroll to zoom</p><div class="buttons">'+btn('less','Zoom out','Minus')+btn('spin','Toggle rotation','Pause')+btn('more','Zoom in','Plus')+'</div></div></main>';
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
