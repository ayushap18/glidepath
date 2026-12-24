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
function modeHeight(w){return w<720?146:w<1020?85:98}
function deckHeight(w,h){
 return modeHeight(w)+(w<720?Math.max(1320,h):w<1020?Math.max(946,h):Math.max(740,Math.min(1100,h)))
}
function deckLayout(w,h){
 const small=w<720,mid=w<1020,tiny=w<380;
 const width=Math.min(w-(small?28:mid?44:Math.min(136,w*.074)),1650),left=(w-width)/2,right=w-left;
 const head=small?106:74,gap=small?12:mid?15:20;
 const top=head+gap,hero=small?472:mid?Math.min(520,370+(h-modeHeight(w)-946)*.55):Math.round((h-modeHeight(w)-153)*.59);
 const previewWidth=small?width:Math.round(width*.535);
 return {small,mid,tiny,width,left,right,head,gap,top,hero,previewWidth,previewHeight:small?193:hero}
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
function windshieldHUD(c,x,y,w,h,a){
 const {rect,label}=brush(c),cx=x+w/2,cy=y+h*.50,col='#a1ffcf';
 const span=Math.min(138,w*.27),unit=span/22,bar=y+h*.17;
 c.save();c.shadowColor='#000';c.shadowBlur=4;
 rect(cx-span-8,bar-16,span*2+16,34,5,'#030805ad');
 for(let d=Math.ceil((a.heading-22)/5)*5;d<=a.heading+22;d+=5){
  const u=cx+(d-a.heading)*unit;
  if(Math.abs(u-cx)<24)continue;
  line(c,u,bar+11,u,bar+(d%10?7:4),col);
  if(d%10===0)label(pad(((d+360)%360)/10),u,bar-4,10,col,'center')
 }
 rect(cx-22,bar-12,44,25,3,'#040907',col);
 label(deg(a.heading),cx,bar+1,14,col,'center');
 for(const side of [-1,1]){
  const u=cx+side*w*.29;
  rect(u-22,cy-20,44,40,4,'#020604bc','#a1ffcf88');
  label(side<0?'IAS':'AGL',u,cy-9,10,col,'center');
  label(side<0?'138':Math.round(pathHeight(-850)*3.28084),u,cy+7,15,col,'center');
  for(let i=-3;i<=3;i++)line(c,u-side*26,cy+i*9,u-side*(i%3?30:35),cy+i*9,col);
  line(c,cx+side*9,cy,cx+side*27,cy,col,2);
  line(c,cx+side*9,cy,cx+side*9,cy+5,col,2)
 }
 dot(c,cx,cy,2,col);
 if(w>430)label('RWY '+a.runway+'   /   850 M',x+26,y+h-38,12,col);
 c.restore()
}
function drawDeck(c,w,h,a,board,log,pilot,ready,accelerated,external=false){
 const {rect,ramp,txt,label,iconAt}=brush(c),hits=[];
 const {small,mid,tiny,width,left,right,head,gap,top,hero,previewWidth,previewHeight}=deckLayout(w,h);
 const hit=(...v)=>hits.push(v);
 rect(0,0,w,h,0,ramp(0,0,w,h,'#080808','#000000','#050505'));
 const logoY=small?29:head/2;
 c.save();c.translate(left,logoY-15);c.scale(.81,.81);
 polygon(c,[[1,20],[46,2],[25,36],[21,23]],coral);
 polygon(c,[[21,23],[46,2],[16,21]],'#ffc098');polygon(c,[[21,23],[22,35],[27,29]],'#c3522a');c.restore();
 txt('Glidepath',left+44,logoY,small?22:25,ice,700);
 const full=w>=1100,compact=w<940;
 const nav=compact?[['home','Deck','Plane'],['board','Rankings','Trophy'],['book','Logbook','BookOpen'],['desk','Airports','TowerControl']]:
 [['home','Flight deck','Plane'],['board','Leaderboard','Trophy'],['book','Logbook','BookOpen'],['desk','Airport desk','TowerControl']];
 const nw=small?width:Math.min(600,width-(full?440:335)),nx=small?left:left+180+(width-180-nw-(full?240:138))/2,ny=small?81:logoY;
 nav.forEach(([action,name,glyph],i)=>{
  const size=nw/4,X=nx+(i+.5)*size,big=size>=133;
  if(!i)rect(X-size/2+2,ny-19,size-4,38,10,'#ff78451b','#ff915133');
  if(big)iconAt(glyph,X-size*.39,ny,16,i?zinc:coral);
  txt(name,X+(big?10:0),ny,small?12:14,i?'#b5c6d8':'#ff996b',i?500:650,'center',false,size-(big?31:6));
  hit(action,name,X-size/2,ny-21,size,42)
 });
 const px=right-(full?136:19);
 for(const [id,ico,d,title] of [['sound',pilot.audio?'Volume2':'VolumeX',91,'Sound'],['settings','Settings',48,'Settings']]){
  iconAt(ico,px-d,logoY,19,'#d4dfeb');hit(id,title,px-d-20,logoY-21,40,42)
 }
 const callsign=pilot.name||'GP',xp=pilot.xp||0,rank=pilotRank(xp);
 rect(px-17,logoY-17,34,34,17,'#232323','#5ec3ba');
 label(callsign.slice(0,2).toUpperCase(),px,logoY,14,aqua,'center');
 if(full){
  txt(callsign,px+26,logoY-8,14,ice,600,'left',false,106);
  label(rank.name.toUpperCase()+' · '+xp+' XP',px+26,logoY+10,10,aqua,'left',106)
 }
 hit('profile','Pilot profile · '+callsign+' · '+rank.name+' · '+xp+' XP',px-20,logoY-21,right-px+20,42);
 line(c,0,head,w,head,'#bcd5ff26');
 // A recessed flight display alongside the simulator windshield.
 const vx=right-previewWidth;
 rect(left,top,width,hero,12,ramp(0,top,0,top+hero,'#282828','#101010','#171717'),'#515151');
 c.save();rect(vx+7,top+7,previewWidth-14,previewHeight-14,7,null);c.clip();
 c.clearRect(vx,top,previewWidth,previewHeight);
 rect(vx,top,previewWidth,previewHeight,0,ramp(0,top,0,top+previewHeight,'#00000080','#00000005','#00000014','#000000b0'));
 if(!external)windshieldHUD(c,vx,top,previewWidth,previewHeight,a);
 c.restore();
 rect(vx+7,top+7,previewWidth-14,previewHeight-14,7,null,'#030303',3);
 const panelY=small?top+previewHeight:top+7;
 rect(left+7,panelY,small?width-14:vx-left-9,top+hero-panelY-7,7,'#050505','#393939');
 const inset=small?21:Math.min(54,width*.034),x=left+inset;
 const textW=small?width-2*inset:vx-x-inset;
 const first=top+(small?217:hero*.124),titleSize=small?41:Math.min(100,hero*.19,width*.066);
 const cityY=first+(small?38:hero*.161),airportY=cityY+titleSize*.74;
 dot(c,x+4,first,4,coral);
 label('DAILY CHALLENGE',x+17,first,small?10:13,'#ff9468');
 label(titleDay(a.day).toUpperCase(),x+(small?128:173),first,small?10:12,'#c5d3e2','left',textW-(small?128:173));
 txt(a.city,x-2,cityY,titleSize,ice,700,'left',false,textW);
 rect(x,airportY-12,48,24,5,'#d9e9ff12','#d9e9ff48');label(a.iata,x+24,airportY,13,ice,'center');
 const name=a.name.length>(small?29:47)?a.name.slice(0,small?28:46)+'…':a.name;
 txt(name,x+59,airportY,small?13:16,'#d6e1ef',450,'left',false,textW-55);
 const condY=top+(small?327:hero*.56),limit=Math.min(textW,480);
 [['PlaneLanding','RUNWAY',a.runway],['Wind','WIND',deg(a.wind)+' / '+a.speed+' kt'],[a.light==='Day'?'CloudSun':a.light==='Night'?'Moon':'Sunset','LIGHT',a.light]].forEach(([ico,name,value],i)=>{
  const X=x+[0,.29,.735][i]*limit;
  const cell=limit*[.26,.415,.265][i];
  rect(X-4,condY-14,cell,54,4,'#101110','#323432');

  iconAt(ico,X+8,condY,13,'#b6bab9');label(name,X+18,condY,small?10:11,'#c6ccca','left',cell-24);
  label(value,X+2,condY+23,small?15:19,'#94f5ce','left',cell-11)
 });
 const bh=small?48:Math.min(58,hero*.142),by=top+hero-bh-(small?19:hero*.078),bw=Math.min(196,limit*.51);
 for(const [action,name,ico,X,size,main] of [[ready?'fly':'retry',ready?'Start flight':'Reconnect','Play',x,bw,true],['guide','How to fly','CircleHelp',x+bw+12,Math.min(168,limit-bw-12),false]]){
  rect(X,by,size,bh,6,main?ramp(0,by,0,by+bh,'#ff9465','#ff703a'):'#202020',main?'#ffae80':'#a9c1d654');
  const col=main?'#131313':ice;
  iconAt(ico,X+size*.19,by+bh/2,18,col);
  txt(name,X+size*.56,by+bh/2,small?14:16,col,650,'center',false,size*.67);
  hit(action,name,X,by,size,bh)
 }
 const level=approachLevel(a),infoY=by-(small?22:hero*.069);
 const levelColor=level==='Hard'?coral:level==='Medium'?gold:aqua;
 for(let i=0;i<3;i++){
  const n=[ 'Easy','Medium','Hard' ].indexOf(level);
  rect(x+i*6,infoY+6-(i+1)*4,4,(i+1)*4,1,i<=n?levelColor:'#414141')
 }
 label(level.toUpperCase(),x+24,infoY,11,levelColor);
 line(c,x+81,infoY-6,x+81,infoY+6,'#ffffff42');
 label('TWIN-ENGINE JET',x+95,infoY,11,'#c5d5e8');
 {
  const X=vx+15,Y=top+18;
  rect(X,Y,104,34,6,'#0b1016ef','#a4bfea88');
  iconAt('Award',X+17,Y+17,16,aqua);
  txt('Career',X+32,Y+17,14,ice,620);
  hit('service','Pilot career',X,Y,104,34)
 }
 if(!OFFLINE){
  const X=right-142,Y=top+18;
  rect(X,Y,124,34,6,'#061715ed','#81e7cb99');
  dot(c,X+14,Y+17,4,aqua);
  txt('Compete',X+25,Y+17,14,ice,620);
  label(typeof traffic!=='undefined'&&traffic?String(traffic.online):'↗',X+114,Y+17,12,aqua,'right',28);
  hit('competition','Competition and live pilots',X,Y,124,34)
 }
 if(OFFLINE&&typeof location!=='undefined'&&location.hostname==='ayushap18.github.io'){
  const posX=right-151,posY=top+61;
  rect(posX,posY,138,42,21,aqua,'#ffffff80');
  iconAt('Trophy',posX+22,posY+21,16,'#151515');
  txt('Play online',posX+39,posY+21,14,'#151515',700);
  hit('online','Play online',posX,posY,138,42)
 }
 const uy=top+previewHeight-(small?48:56),ux=right-118;
 const previewKey=(id,name,glyph,X,size,title)=>{
  rect(X,uy,size,34,5,'#060606ef','#757977');
  iconAt(glyph,X+17,uy+17,15,aqua);
  txt(name,X+32,uy+17,12,ice,580,'left',false,size-39);
  hit(id,title,X,uy,size,34)
 };
 previewKey('hangar','Fleet','Move',ux,100,'Fleet · Inspect aircraft in 3D');
 previewKey('viewpoint',external?'Cockpit':'Exterior','Camera',ux-116,108,external?'Cockpit view':'Exterior view');
 if(external&&accelerated&&previewWidth>395)label('DRAG TO ORBIT',vx+24,uy+17,11,ice);
 const cols=small?2:4,mGap=small?10:gap,modeW=(width-(cols-1)*mGap)/cols;
 const modeH=small?62:modeHeight(w)-gap;
 Object.entries(flightModes).forEach(([id,[name,glyph,note,color]],i)=>{
  const X=left+(i%cols)*(modeW+mGap),Y=top+hero+gap+Math.floor(i/cols)*(modeH+mGap);
  const badge=modeW>195,offset=badge?62:36;
  rect(X,Y,modeW,modeH,8,ramp(X,Y,X,Y+modeH,'#242424','#121212','#0b0b0b'),'#414141');
  line(c,X+9,Y+2,X+modeW-9,Y+2,'#ffffff12');
  rect(X+14,Y+1,25,2,1,color);
  if(badge)rect(X+13,Y+modeH/2-19,38,38,6,'#060606','#353535');
  iconAt(glyph,X+(badge?32:19),Y+modeH/2,badge?21:17,color);
  txt(name,X+offset,Y+modeH/2-10,small?13:15,ice,650,'left',false,modeW-offset-8);
  txt(note,X+offset,Y+modeH/2+11,small?11:12,'#acbfd2',450,'left',false,modeW-offset-8);
  hit(id,name,X,Y,modeW,modeH)
 });
 const bottom=top+hero+gap+modeHeight(w),cardH=small?Math.floor((h-bottom-76)/3):mid?Math.floor((h-bottom-67)/2):h-bottom-59;
 const mapWidth=small||mid?width:(width-gap*2)*.458;
 const shortW=small?width:mid?(width-gap)/2:(width-gap*2-mapWidth)/2;
 const card=(X,Y,W,H,title,glyph,action)=>{
  rect(X,Y,W,H,9,ramp(X,Y,X,Y+H,'#171717','#080808'),'#3a3a3a');
  iconAt(glyph,X+27,Y+28,19,aqua);txt(title,X+47,Y+28,17,ice,600);
  iconAt('ChevronRight',X+W-24,Y+28,17,zinc);hit(action,title,X,Y,W,H)
 };
 card(left,bottom,mapWidth,cardH,'Approach map','Map','plate');
 label(a.icao,left+mapWidth-48,bottom+28,12,zinc,'right');
 briefingMap(c,left+15,bottom+52,mapWidth-30,cardH-96,a);
 label(a.length.toLocaleString('en-US')+' × '+a.width+' m',left+19,bottom+cardH-22,12,'#d3dfed');
 label('3 GATES   /   2.48 km',left+mapWidth-18,bottom+cardH-22,11,zinc,'right');
 const X=mid?left:left+mapWidth+gap,Y=mid?bottom+cardH+gap:bottom;
 const lastX=small?left:X+shortW+gap,lastY=small?Y+cardH+gap:Y;
 card(X,Y,shortW,cardH,'Landing targets','ClipboardList','guide');
 landingDials(c,X+12,Y+45,shortW-24,cardH-53,a);
 card(lastX,lastY,shortW,cardH,'Pilot record','Trophy','board');
 const lx=lastX+19;
 const trackW=shortW-38,trackY=lastY+cardH-47;
 rect(lx,trackY,trackW,3,1.5,'#373737');
 if(rank.fraction)rect(lx,trackY,trackW*rank.fraction,3,1.5,aqua);
 const stats=[['Tries today',board.tries??0],['Best today',board.best??'—'],['All-time best',board.record??'—'],[OFFLINE?'Device rank':'Global rank',rankText(OFFLINE?board.dailyRank:board.globalRank)]];
 stats.forEach(([k,v],i)=>{
  const row=(cardH-102)/stats.length,y=lastY+45+(i+.5)*row;
  txt(k,lx,y,14,'#c6d5e4',500);
  label(v,lastX+shortW-19,y,16,i===2?gold:ice,'right')
 });
 const countY=lastY+cardH-24;
 txt(rank.name,lx,countY,14,'#c1d4e4',550,'left',false,trackW*.49);
 label(xp+(rank.next?' / '+rank.next:'')+' XP',lastX+shortW-19,countY,12,aqua,'right',trackW*.5);
 return hits
}

// Render on demand so an idle dashboard does not run a second flight loop.
let preview=null;
function drawPreview(w,h){
 const {right,top,previewWidth,previewHeight}=deckLayout(w,h);
 const canvas=$('#preview');
 if(!preview){
  const a=state.a,s=initial(a);
  Object.assign(s,{x:0,z:-850,h:pathHeight(-850),yaw:0,bank:0});
  preview={scene:makeScene(a),s,angle:.19,drag:null,external:false};
 }
 const m=preview;
 function paint(){
  m.scene($('#preview'),m.s,m.external?0:2,false,.97,m.angle)
 }
 const key=[w,h,m.external,devicePixelRatio,skyTexture.complete,districtTexture.complete].join('/');
 if(key!==m.key){
  Object.assign(canvas.style,{left:(right-previewWidth)+'px',top:top+'px',width:previewWidth+'px',height:previewHeight+'px'});
  paint();m.key=key
 }
 if(m.scene.accelerated()){
  canvas.style.cursor=m.external?'grab':'default';
  canvas.onpointerdown=e=>{
   if(!m.external)return;
   canvas.setPointerCapture(e.pointerId);
   m.drag={x:e.clientX,id:e.pointerId,angle:m.angle}
  };
  canvas.onpointermove=e=>{
   if(e.pointerId!==m.drag?.id)return;
   m.angle=bound(m.drag.angle+(m.drag.x-e.clientX)*3.4/previewWidth,-1.69,1.19);
   if(!m.frame)m.frame=requestAnimationFrame(()=>{m.frame=0;paint()})
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=()=>m.drag=null;
 }
 return m.scene.accelerated()
}
function redrawDeck(){
 if(state.view!=='home')return;
 const canvas=$('#deck');
 if(!canvas)return;
 const height=deckHeight(document.documentElement.clientWidth,window.innerHeight);
 canvas.style.height=height+'px';
 const [c,w,h]=canvasSize(canvas);
 const buttons=drawDeck(c,w,h,state.a,state.board,load('log',[]),{...pref,xp:pilotXP()},state.ready,drawPreview(w,h),preview.external);
 hitRegions($('#menuHits'),buttons);
 renderCareer(deckLayout(w,h).width);
 const a=state.a;
 canvas.setAttribute('aria-label',a.city+' · '+a.name+' · '+approachLevel(a)+' · Twin-engine jet · Runway '+a.runway+' · '+a.light+' · Wind '+deg(a.wind)+' at '+a.speed+' kt. Approach at 138 kt. Flare at 12 ft. Best score '+(state.board.best??'none')+'.')
}
function home(){
 state.practice=null;
 stopInspection();renderer?.release();renderer=null;
 state.view='home';state.modal='';if(panel.open)panel.close();
 root.innerHTML='<main class="deck" aria-label="Glidepath 3D v'+VERSION+' flight deck"><canvas id="preview" aria-hidden="true"></canvas><canvas id="deck" role="img"></canvas><nav id="menuHits" class="hits" aria-label="Flight deck controls"></nav><section id="career" aria-label="Pilot progress"></section><footer id="deckFooter"></footer></main>';
 redrawDeck()
 if(typeof ResizeObserver!=='undefined'){
  preview.observer=new ResizeObserver(redrawDeck);
  preview.observer.observe($('#deck'))
 }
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
 if(preview){preview.observer?.disconnect();cancelAnimationFrame(preview.frame);preview.scene.release();preview=null}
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
