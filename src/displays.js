// All units in metres. The map uses one uniform scale. Fine lateral and
// vertical deviations are displayed separately on the primary flight display.
function approachRange(s,a,range){
 const focus=s.touch?target(a):0;
 return range===0?bound((focus-s.z)*1.25,450,Math.max(3600,(a.distance||0)*1.25)):range===1?900:3600
}
function lateral(n,dead=.05){return Math.abs(n)<dead?'CTR':Math.abs(n).toFixed(1)+' m'+(n<0?' L':' R')}
// Resolve the simulated wind in runway axes, including mission windshear.
// Direction is where the wind comes from. The arrow shows where it blows.
function flightReadings(a,s){
 const heading=a.heading+s.yaw,track=a.heading+Math.atan2(s.dx,s.gs)/RAD;
 const from=a.heading+Math.atan2(-s.wind,s.head)/RAD;
 const speed=Math.hypot(s.wind,s.head)/.51444;
 const slope=(s.h-pathHeight(s.z))*3.28084;
 const roll=Math.max(0,s.gs*s.gs/(2*brakeRate(a))-s.gs/60);
 return {heading,track,from,speed,head:s.head/.51444,cross:s.wind/.51444,slope,
  gs:Math.hypot(s.gs,s.dx)/.51444,vs:Math.round(s.vs*196.85),agl:Math.round(s.h*3.28084),
  remaining:target(a)-s.z,roll,stopError:target(a)-s.z-roll}
}
function paintGPS(c,w,h,a,s,trail,range,online){
 const {rect,label,ramp}=brush(c),data=flightReadings(a,s);
 const compact=w<265||h<145,fs=compact?10:12,bar=compact?19:25;
 const cx=w*.5,cy=h-bar-(compact?16:24),rad=Math.max(23,cy-bar-9);
 const hdg=data.heading,yaw=s.yaw*RAD,drift=(data.track-hdg)*RAD;
 const metres=approachRange(s,a,range),scale=rad/metres;
 const pt=(x,z)=>[cx+((x-s.x)*Math.cos(yaw)-(z-s.z)*Math.sin(yaw))*scale,
  cy-((z-s.z)*Math.cos(yaw)+(x-s.x)*Math.sin(yaw))*scale];
 const segment=(x,z,X,Z,col,size)=>line(c,...pt(x,z),...pt(X,Z),col,size);
 const polar=(ang,r)=>[cx+Math.sin(ang)*r,cy-Math.cos(ang)*r];
 rect(0,0,w,h,0,ramp(0,0,0,h,'#07141e','#0b2028','#05090e'));
 c.save();rect(0,bar,w,h-2*bar,0,null);c.clip();
 if(online)baseTiles(c,a,w,h,scale,-hdg*RAD,pt(0,a.length/2),false);
 // Equal-distance grid anchored to the threshold at all zoom levels.
 const spacing=metres>1800?500:metres>700?200:100,extent=Math.hypot(w/2,h)/scale;
 for(let x=Math.floor((s.x-extent)/spacing)*spacing;x<=s.x+extent;x+=spacing)
  segment(x,s.z-extent,x,s.z+extent,'#79cfdf1b',1);
 for(let z=Math.floor((s.z-extent)/spacing)*spacing;z<=s.z+extent;z+=spacing)
  segment(s.x-extent,z,s.x+extent,z,'#79cfdf1b',1);
 for(const f of [.25,.5,.75,1]){
  c.beginPath();c.arc(cx,cy,rad*f,-Math.PI,0);
  c.strokeStyle=f===1?'#95b8ca':f===.5?'#72c8d47d':'#678da866';c.lineWidth=1;
  if(f!==1)c.setLineDash([3,4]);c.stroke();c.setLineDash([])
 }
 for(let d=Math.ceil((hdg-90)/5)*5;d<=hdg+90;d+=5){
  const ang=(d-hdg)*RAD;
  line(c,...polar(ang,rad),...polar(ang,rad-(d%10?4:8)),ice,1);
  const [x,y]=polar(ang,rad-17);
  if(d%30===0&&Math.abs(x-cx)>30&&x>10&&x<w-10){
   const n=(d+360)%360;
   label(({0:'N',90:'E',180:'S',270:'W'})[n]||pad(n/10),x,y,fs,ice,'center')
  }
 }
 const width=Math.max(7,a.width*scale);
 polygon(c,[pt(-a.width/2,0),pt(-620,-5400),pt(620,-5400),pt(a.width/2,0)],'#ef62f41b','#ea85f54f');
 segment(0,-5400,0,0,'#d675ee55',5);segment(0,-5400,0,0,violet,1.6);
 segment(0,0,0,a.length,'#c3d4e5',width+2);segment(0,0,0,a.length,'#313e4b',width);
 segment(0,125,0,405,'#25897d',width);
 c.setLineDash([4,5]);segment(0,0,0,a.length,ice,1);c.setLineDash([]);
 const [rx,ry]=pt(0,0),[tx,ty]=pt(0,target(a));
 if(ry>bar&&ry<cy-8&&!compact){
  const lx=bound(rx+width/2+8,4,w-47),ly=Math.max(ry,bar+12);
  rect(lx-3,ly-7,46,14,2,'#080d12');label('RW'+a.runway,lx,ly,10,ice)
 }
 segment(-15/scale,target(a),15/scale,target(a),gold,3);
 if(ty>bar&&ty<h-bar)label('STOP',tx+19,ty,fs,gold);
 for(const [i,z] of GATES.entries()){
  const [x,y]=pt(0,z);
  if(y<bar+4||y>cy-9)continue;
  if(i===s.gates.length)dot(c,x,y,8+2*Math.sin(s.t/HZ*4),'#68ffdf33');
  polygon(c,[[x,y-4],[x+4,y],[x,y+4],[x-4,y]],'#09131b',aqua,1.6);
  if((!compact&&rad*695/metres>13)||i===s.gates.length)label('G'+(i+1),x-9,y,fs,aqua,'right')
 }
 if(trail.length){
  c.beginPath();for(const pos of trail)c.lineTo(...pt(...pos));
  c.lineTo(cx,cy);c.strokeStyle=gold;c.lineWidth=1.6;c.stroke()
 }
 const [bx,by]=polar(-yaw,rad);
 polygon(c,[[bx-5,by-5],[bx+5,by-5],[bx,by+3]],violet);
 if(s.gs>1){
  c.setLineDash([4,4]);line(c,cx,cy,...polar(drift,rad*.79),aqua,1.7);c.setLineDash([]);
  dot(c,...polar(drift,rad*.79),3,aqua)
 }
 if(activeRace?.pose){
  const ghost=activeRace.pose;
  const [u,v]=pt(ghost.x,ghost.z);
  c.beginPath();c.arc(u,v,compact?10:14,0,Math.PI*2);c.strokeStyle=aqua;c.lineWidth=2;c.stroke()
 }
 if(!compact&&cx>rad+38){
  const az=-hdg*RAD;
  c.save();c.translate(26,bar+29);c.rotate(az);
  polygon(c,[[0,-11],[6,9],[0,5],[-6,9]],ice);c.restore();
  label('N',26+17*Math.sin(az),bar+29-17*Math.cos(az),10,ice,'center');
  const gate=GATES.findIndex(z=>z>s.z),to=gate>=0?GATES[gate]:s.z<0?0:target(a);
  const distance=to-s.z;
  label(gate>=0?'G'+(gate+1):s.z<0?'RW'+a.runway:'STOP',w-9,bar+15,fs,gate>=0?aqua:gold,'right');
  label(Math.round(distance)+' M',w-9,bar+32,fs,ice,'right')
 }
 jetGlyph(c,cx,cy,compact?19:26,0,ice);c.restore();
 rect(0,0,w,bar,0,'#090c10');
 label(compact?'GPS':'GPS  /  MAP',7,bar/2,fs,'#77d9ff','left',w*.28);
 label((compact?'':'HDG ')+deg(hdg),cx,bar/2,fs+1,ice,'center',w*.34);
 rect(w*.69,2,w*.31-2,bar-4,4,'#143336');
 label((range?'':compact?'A ':'AUTO ')+Math.round(metres)+' m',w*.845,bar/2,fs,aqua,'center',w*.31-8);
 rect(0,h-bar,w,bar,0,'#090c10');
 label((compact?'':'XTK ')+lateral(s.x,.25),6,h-bar/2,fs,Math.abs(s.x)<3?aqua:ice,'left',w*.44);
 label((w<285?'':'DRIFT ')+Math.abs(s.dx).toFixed(1)+' m/s '+(Math.abs(s.dx)<.05?'–':s.dx<0?'L':'R'),w-6,h-bar/2,fs,gold,'right',w*.5)
}
function paintPFD(c,w,h,a,s){
 const {rect,label,ramp}=brush(c),cx=w*.5,data=flightReadings(a,s);
 const narrow=w<280||h<155,sz=narrow?10:12,tape=Math.min(81,w*.221);
 const field=h-(narrow?21:27),cy=field*.49,slope=data.slope;
 const pitch=s.touch?0:2.2+s.stick*5,ppu=Math.max(1.24,field*.021);
 const f=aircraftFor(a),flare=!s.touch&&s.h<f.flare+.55;
 c.save();rect(0,0,w,field,0,'#080d12');c.clip();
 const r=Math.min(cx-tape-5,cy-3);
 c.save();c.beginPath();c.arc(cx,cy,r,0,2*Math.PI);c.clip();
 c.translate(cx,cy);c.rotate(-s.bank*RAD);c.translate(0,pitch*ppu);
 rect(-w,-2*h,2*w,2*h,0,ramp(0,-field*.48,0,0,'#103c78','#1874b8','#5ab8de'));
 rect(-w,0,2*w,2*h,0,ramp(0,0,0,field*.52,'#a66b3e','#74442f','#371e16'));
 line(c,-w,0,w,0,'#ffffff',1.8);
 for(let d=-20;d<=20;d+=2.5){
  if(!d||Math.abs(d*ppu)>r*.75)continue;
  const k=r*(d%10===0?.38:d%5===0?.23:.1);
  line(c,-k,d*ppu,k,d*ppu,'#f7fcffde',1.2);
  if(d%10===0&&r>=60)for(const side of [-1,1])label(Math.abs(d),side*(k+10),d*ppu,10,ice,'center')
 }
 c.restore();
 c.beginPath();c.arc(cx,cy,r,0,2*Math.PI);c.strokeStyle='#a0c2db70';c.lineWidth=1;c.stroke();
 for(const j of [-60,-45,-30,-20,-10,0,10,20,30,45,60]){
  c.save();c.translate(cx,cy);c.rotate(j*RAD);
  if(j===0)polygon(c,[[-4,-r],[4,-r],[0,-r+6]],ice);
  else line(c,0,-r,0,-r+(j%30?5:9),ice,1.6);
  c.restore()
 }
 c.save();c.translate(cx,cy);c.rotate(-s.bank*RAD);polygon(c,[[0,-r+6],[-4,-r+13],[4,-r+13]],gold);c.restore();
 for(const side of [-1,1]){
  const u=cx+side*r*.23,v=cx+side*r*.77;
  for(const [col,l] of [['#131313da',6],['#ffda51',3]]){
   line(c,v,cy,u,cy,col,l);line(c,u,cy,u,cy+6,col,l)
  }
 }
 dot(c,cx,cy,3.3,gold);
 const speed=s.touch?data.gs:s.v;
 for(const [right,value,inc,unit] of [[false,speed,10,'IAS KT'],[true,s.h*3.28084,50,'AGL FT']]){
  const x=right?w-tape:0,X=right?x+10:tape-10;
  rect(x,0,tape,field,0,ramp(x,0,x+tape,0,'#101820','#172331','#111922'));
  const step=Math.max(17,field*.17);
  for(let i=-4;i<=4;i++){
   const v=(Math.floor(value/inc)+i)*inc,y=cy-(v-value)*step/inc;
   if(v<0||y<23||y>field-6)continue;
   line(c,X,y,X+(right?-8:8),y,'#bad0df',1.4);
   if(Math.abs(cy-y)>19)label(v,x+tape/2,y,sz,'#c4d7e1','center',tape-13)
  }
  if(!s.touch){
   const markerY=cy+(value-(right?f.flare*3.28084:f.ref))*step/inc;
   const edge=right?x:tape;
   if(!right)line(c,edge-2,markerY-step*.5,edge-2,markerY+step*.5,aqua,4);
   if(markerY>=20&&markerY<field)polygon(c,[[edge,markerY],[edge+(right?-6:6),markerY-4],[edge+(right?-6:6),markerY+4]],right?gold:violet)
  }
  rect(x,0,tape,18,0,'#0a1016');
  label(!right&&s.touch?'GS KT':unit,x+tape/2,10,sz-1,'#c2d5e3','center',tape-3);
  const caution=right?flare:!s.touch&&Math.abs(s.v-f.ref)>10;
  const color=caution?gold:aqua;
  rect(x+1,cy-14,tape-2,28,3,'#030607',color);
  label(Math.round(value),x+tape/2,cy+1,Math.min(23,tape*.39),color,'center',tape-4)
 }
 const gx=w-tape-9,gy=field-9,spread=(w-2*tape)*.19;
 if(w-2*tape>2*r+91){
  label(s.touch?'BRAKE':'BANK',tape+8,14,10,zinc);
  label(s.touch?s.braking?'ON':'OFF':Math.round(s.bank)+'°',tape+8,31,14,ice);
  label(s.touch?'TD':'FLARE',w-tape-8,14,10,zinc,'right');
  label(s.touch?s.touch.sink+' FPM':Math.round(f.flare*3.28084)+' FT',w-tape-8,31,13,gold,'right',cx-tape-r-10)
 }
 rect(cx-2*spread-7,gy-7,4*spread+14,14,6,'#04070be6');
 for(let i=-2;i<=2;i++){
  dot(c,cx+i*spread,gy,i?1.6:2.5,ice);
  if(!s.touch)dot(c,gx,cy+i*field*.116,i?1.6:2.5,ice)
 }
 const diamond=(x,y)=>polygon(c,[[x,y-6],[x+5,y],[x,y+6],[x-5,y]],violet,'#58134b');
 diamond(cx-bound(s.x/30,-1,1)*2*spread,gy);
 if(!s.touch)diamond(gx,cy+bound(slope/40,-1,1)*field*.232);
 c.restore();
 rect(0,field,w,h-field,0,'#090c10');
 const err=s.touch?data.stopError:slope;
 const status=s.touch
  ?(Math.abs(err)<.5?'ON MARK':Math.abs(Math.round(err))+' m '+(err>0?'short':'long'))
  :flare?'FLARE':Math.abs(slope)<5?'ON PATH':Math.round(Math.abs(slope))+' ft '+(slope>0?'high':'low');
 const baseline=(field+h)/2;
 label(s.touch?'STOP':(narrow?'REF ':'VREF ')+f.ref+' KT',7,baseline,sz,violet,'left',w*.42);
 if(!narrow)label(s.touch?'ROLL':flare?'FLARE':'LOC  /  G/S',cx,baseline,11,ice,'center',w*.27);
 label(status,w-7,baseline,sz,Math.abs(err)<5?aqua:gold,'right',w*.39)
}
function consoleLayout(w,h){
 const stack=w<700&&h>=224,margin=w>1050?10:5,gap=w>1050?10:5;
 const top=stack?Math.round(h*.574):h-2*margin;
 const available=w-2*margin-(stack?gap:gap*2);
 const n=Math.round(available*(stack?.48:.326)),p=Math.round(available*(stack?.52:.348));
 const pilotX=margin+n+p+gap*2;
 return [[margin,margin,n,top],[margin+n+gap,margin,p,top],stack?[margin,top+margin+gap,w-2*margin,h-top-2*margin-gap]:[pilotX,margin,w-margin-pilotX,top]]
}
function drawConsole(c,w,h,a,s,mask,trail,range,online,demo){
 const {rect,ramp,txt,label}=brush(c),buttons=[];
 const layout=consoleLayout(w,h);
 const edge=w>=1080?8:5;
 rect(0,0,w,h,0,ramp(0,0,0,h,'#101114','#060709','#030405','#050608'));
 rect(0,0,w,5,0,ramp(0,0,0,5,'#32353b','#090a0c'));
 for(const [i,[x,y,W,H]] of layout.entries()){
  const rim=H>148?edge:5;
  rect(x,y+2,W,H,12,'#0a0a0a','#080808',2);
  rect(x,y,W,H-1,12,ramp(x,y,x,y+H,'#21242a','#111316','#0b0c0f'),'#383d45');
  if(H>153&&W>290){
   for(const u of [x+7,x+W-7])for(const v of [y+8,y+H-9]){
    dot(c,u,v,3.1,'#141414');dot(c,u,v-.7,2.5,'#484d54');line(c,u-1.5,v-2,u+1.5,v+1,'#232323',1.25)
   }
  }
  const r=x+rim,b=y+rim,sw=W-2*rim,sh=H-2*rim;
  if(i!==2){
   rect(r-2,b-2,sw+4,sh+4,8,'#070707','#131313',2);
   c.save();rect(r,b,sw,sh,6,null);c.clip();c.translate(r,b);
   if(i===0)paintGPS(c,sw,sh,a,s,trail,range,online);
   else paintPFD(c,sw,sh,a,s);
   rect(0,0,sw,sh,0,ramp(0,0,sw*.38,sh,'#d3ecff0c','#c6e2ff03','#00000015'));
   c.restore();
   if(i===0){
    buttons.push(['plate','Open approach plate',r,b,sw,sh]);
    buttons.push(['range','Cycle GPS range',r+sw-Math.max(44,sw*.31),b,Math.max(44,sw*.31),Math.min(42,sh*.4)])
   }
   continue
  }
  const gap=sw>=320?7:4,small=sw<270||sh<133,upper=sh>151?32:0;
  if(upper){
   dot(c,r+9,b+12,3,coral);
   label(demo?'DEMO  /  YOKE':'FLIGHT YOKE',r+19,b+12,12,ice,'left',sw*.52);
   label('THRUST  '+Math.round(s.thrust)+'%',r+sw-5,b+12,13,aqua,'right')
  }
  const Y=b+upper,D=sh-upper;
  const steer=sw*.49,powX=r+steer+gap*2,powW=sw-(powX-r);
  line(c,powX-gap,Y+2,powX-gap,Y+D-2,'#383c43');
  const key=(id,help,face,x,y,ww,hh,emph=false)=>{
   const active=!!(mask&id),dip=active?2:0;
   rect(x,y+2,ww,hh-1,6,'#090909','#0b0b0b',2);
   rect(x,y+dip,ww,hh-3,6,active?coral:emph?ramp(0,y,0,y+hh,'#3d2118','#23150f'):ramp(0,y,0,y+hh,'#262a30','#191c21','#13161b'),active?'#ffb799':emph?'#a55736':'#414751');
   const tint=active?'#101010':emph?'#ff9968':ice;
   if(id<16){
    const caption=hh>55&&ww>46;
    c.save();c.translate(x+ww/2,y+hh/2+dip-(caption?9:1));c.rotate(({1:-1,2:1,4:0,8:2})[id]*Math.PI/2);
    const rad=Math.min(10,hh*.225,ww*.26);
    c.lineCap='round';line(c,0,rad,0,-rad,tint,2.5);line(c,-rad*.8,-rad*.14,0,-rad,tint,2.5);line(c,rad*.8,-rad*.14,0,-rad,tint,2.5);c.restore();
    if(caption)label(({1:'LEFT',2:'RIGHT',4:'NOSE DN',8:'NOSE UP'})[id],x+ww/2,y+hh-15+dip,10,active?tint:'#c2d0de','center',ww-4)
   }else{
    const symbol=id===16?'THR +':id===32?'THR −':s.braking?'BRAKING':'BRAKE';
    if(hh>42&&ww>68){
     label(symbol,x+ww/2,y+hh*.33+dip,13,tint,'center',ww-8);
     label(id===16?'W':id===32?'S':'SPACE',x+ww/2,y+hh*.71+dip,10,active?tint:zinc,'center',ww-6)
    }else label(face,x+ww/2,y+hh/2+dip-1,small?12:14,tint,'center',ww-6)
   }
   buttons.push(['key'+id,help,x,y,ww,hh])
  };
  const rowH=(D-gap)/2,col=(steer-gap*2)/3;
  key(4,'Nose down','↑',r+col+gap,Y,col,rowH);
  key(1,'Bank left','←',r,Y+rowH+gap,col,rowH);
  key(8,'Nose up','↓',r+col+gap,Y+rowH+gap,col,rowH);
  key(2,'Bank right','→',r+2*(col+gap),Y+rowH+gap,col,rowH);
  if(rowH>=42&&col>=40){
   label('BANK',r+col*.48,Y+rowH*.36,10,'#c3cdd6','center',col-4);
   label(Math.round(s.bank)+'°',r+col*.48,Y+rowH*.66,13,ice,'center',col-4);
   label('PITCH',r+steer-col*.48,Y+rowH*.36,10,'#c3cdd6','center',col-4);
   label((s.touch?0:2.2+5*s.stick).toFixed(1)+'°',r+steer-col*.48,Y+rowH*.66,13,ice,'center',col-4)
  }
  const railH=Math.min(46,D*.27),ky=Y+railH+gap,kh=(D-railH-2*gap)/2,low=ky+kh+gap;
  rect(powX,Y,powW,railH,6,'#05090d','#2c343e');
  const barX=powX+7,barW=powW-14;
  if(!upper)label('PWR '+Math.round(s.thrust)+'%',powX+powW*.5,Y+railH*.31,Math.min(11,railH*.4),aqua,'center',powW-6);
  const lineY=Y+railH*(upper?.5:.77);
  for(let j=0;j<=20;j++){
   const X=barX+j*barW/20;
   line(c,X,lineY-(upper?(j%5?4:8):2),X,lineY+(upper?7:2),j*5<=s.thrust?(j>17?gold:aqua):'#303841',Math.min(4,barW/30))
  }
  const tx=barX+barW*s.thrust/100;
  rect(tx-4,lineY-(upper?13:4),8,upper?26:8,2,'#f3f6f9','#0c0c0c');
  buttons.push(['thrust','Drag to adjust thrust',powX,Y,powW,railH]);
  key(32,'Decrease thrust (S)',small?'−':'S  −',powX,ky,(powW-gap)/2,kh);
  key(16,'Increase thrust (W)',small?'+':'W  +',powX+(powW+gap)/2,ky,(powW-gap)/2,kh);
  key(64,'Wheel brake (Space)',s.braking?'BRAKING':small?'BRAKE':'BRAKE  ·  SPACE',powX,low,powW,kh,true);
 }
 return buttons
}

// Independent heading scale, runway bug and ground-track diamond on the glareshield.
function paintGlass(s,a,mode){
 const glass=$('#glass'),[c,w,h]=canvasSize(glass);
 c.clearRect(0,0,w,h);
 if(a.rain){
  const rng=seedRand(1347),time=s.t/HZ;
  c.save();
  if(mode===2&&renderer.accelerated()){
   c.beginPath();c.moveTo(w*.14,h*.1);c.lineTo(w*.86,h*.1);
   c.lineTo(w*.94,h*.86);c.lineTo(w*.06,h*.86);c.closePath();c.clip()
  }
  c.beginPath();
  for(let i=0;i<Math.min(1200,w*h/960);i++){
   const speed=270+rng()*520,x=((rng()+time*(s.wind*5+15)/w)%1+1)%1*w;
   const y=(rng()+time*speed/h)%1*h;
   c.moveTo(x,y);c.lineTo(x+s.wind*.14,y+speed*.022)
  }
  c.strokeStyle='#cfebff55';c.lineWidth=.85;c.stroke();c.restore()
 }
 if($('.flight').classList.contains('cleanView'))return;
 instrumentStrip(c,w,h,a,s,mode)
}
// Glare shield instruments. The heading scale moves under the fixed index.
// Course (magenta) and actual track (teal) stay independent in a crosswind.
function headingTape(c,x,y,w,h,a,s,d){
 const {rect,label}=brush(c),mid=x+w/2,small=w<280||h<44;
 const k=w/(small?50:68),base=y+h*.51;
 c.save();rect(x,y,w,h,7,'#06090c','#303743');c.clip();
 for(let tick=Math.ceil((d.heading-36)/2)*2;tick<=d.heading+36;tick+=2){
  const X=mid+(tick-d.heading)*k,major=tick%10===0,n=(tick+360)%360;
  line(c,X,base,X,base-(major?8:3),major?ice:'#8795a3',major?1.6:1);
  if(major&&Math.abs(X-mid)>(small?31:43)&&X>x+12&&X<x+w-12&&h>=43)
   label(({0:'N',90:'E',180:'S',270:'W'})[n]||String(n).padStart(3,'0'),X,y+h*.18,small?10:12,ice,'center')
 }
 const bug=bound(mid-s.yaw*k,x+5,x+w-5),track=bound(mid+(d.track-d.heading)*k,x+4,x+w-4);
 line(c,x,base,x+w,base,'#495963',1);
 polygon(c,[[bug-6,base+7],[bug,base],[bug+6,base+7]],violet);
 polygon(c,[[track,base-9],[track+4,base-5],[track,base-1],[track-4,base-5]],aqua);
 const bw=small?39:58,bh=Math.min(25,h*.38);
 rect(mid-bw/2,y+1,bw,bh,4,'#211712','#f48953');
 label(deg(d.heading),mid,y+1+bh/2,small?12:17,'#ffad78','center');
 const low=y+h*.83;
 if(small)label('TRK '+deg(d.track),mid,low,10,aqua,'center',w-5);
 else{
  label('CRS '+deg(a.heading),x+12,low,12,violet);
  label('TRK '+deg(d.track),x+w-12,low,12,aqua,'right');
  label(Math.round(d.gs)+' KT GS',mid,low,12,ice,'center')
 }
 c.restore()
}
function windPanel(c,x,y,w,h,d){
 const {rect,label}=brush(c),small=w<215,rad=Math.min(h*.39,w*.165,27);
 const cx=x+rad+(small?3:10),cy=y+h/2;
 rect(x,y,w,h,7,'#080c10','#303743');
 c.save();c.translate(cx,cy);
 dot(c,0,0,rad,'#13232a');
 for(let i=0;i<24;i++){
  line(c,0,-rad,0,-rad+(i%6?1.7:4),i%6?'#6c8c9b':ice,1.2);c.rotate(Math.PI/12)
 }
 if(d.speed>.05){
  c.rotate((d.from-d.heading)*RAD);
  line(c,0,-rad*.66,0,rad*.46,aqua,2.3);
  polygon(c,[[0,rad*.76],[rad*.31,rad*.23],[0,rad*.32],[-rad*.31,rad*.23]],aqua)
 }else dot(c,0,0,2,aqua);
 c.restore();
 const start=cx+rad+(small?3:10),room=x+w-start-5;
 const speed=Math.round(d.speed)+' KT',cross=Math.round(Math.abs(d.cross));
 const arrow=cross?(d.cross>0?' →':' ←'):'';
 if(small){
  label(d.speed<.05?'CALM':deg(d.from)+' '+speed,start,y+h*.3,11,ice,'left',room);
  label('XW '+cross+arrow,start,y+h*.72,11,aqua,'left',room);
  return
 }
 const col=room/3;
 for(const [i,title,value,color] of [
  [0,'WIND FROM',d.speed<.05?'CALM':deg(d.from)+' '+speed,ice],
  [1,'CROSSWIND',cross+' KT'+arrow,aqua],
  [2,d.head<0?'TAILWIND':'HEADWIND',Math.round(Math.abs(d.head))+' KT',d.head<0?gold:ice]
 ]){
  const u=start+col*i;
  if(i)line(c,u,y+11,u,y+h-11,'#2a323b',1);
  label(title,u+col/2,y+h*.31,11,zinc,'center',col-6);
  label(value,u+col/2,y+h*.7,bound(col*.154,11,15),color,'center',col-5)
 }
}
function landingPanel(c,x,y,w,h,a,s,d){
 const {rect,label}=brush(c),small=w<215;
 rect(x,y,w,h,7,'#080c10','#303743');
 const sink=s.touch?s.touch.sink:-d.vs;
 const danger=!s.touch&&s.h<aircraftFor(a).flare+.55&&sink>535;
 const rate=(s.touch?'TD ':sink>=0?'↓ ':'↑ ')+Math.abs(sink)+' FPM';
 const altitude=s.touch?Math.round(d.remaining)+' M':d.agl+' FT';
 if(small){
  label(altitude+(s.touch?' STOP':' AGL'),x+w/2,y+h*.3,12,ice,'center',w-6);
  label(rate,x+w/2,y+h*.73,11,danger?coral:aqua,'center',w-6);return
 }
 const col=w/3;
 for(let i=1;i<3;i++)line(c,x+i*col,y+11,x+i*col,y+h-11,'#2a323b',1);
 const mid=x+col*.5,row=y+h*.31,low=y+h*.7;
 const flare=s.h<aircraftFor(a).flare+.55;
 label(s.touch?'ROLLOUT':flare?'FLARE':s.z>=0?'THRESHOLD':'GLIDE  3.0°',mid,row,11,flare?gold:zinc,'center',col-5);
 if(s.touch){
  const left=x+10,len=col-20,mark=left+len*target(a)/a.length;
  line(c,left,low,left+len,low,'#455464',4);
  line(c,mark,low-8,mark,low+8,gold,3);
  dot(c,left+len*bound((s.z+d.roll)/a.length,0,1),low,4,aqua);
  dot(c,left+len*bound(s.z/a.length,0,1),low,3,ice)
 }else{
  for(let i=0;i<4;i++){
   const u=mid+(i-1.5)*Math.min(17,col*.21);
   const color=d.slope>(i-1.5)*3.5*3.28084?'#ffffff':'#ff443a';
   dot(c,u,low,8,color+'26');dot(c,u,low,4,color)
  }
 }
 label(s.touch?'TO STOP':'RADIO ALT',mid+col,row,11,zinc,'center',col-7);
 label(altitude,mid+col,low,16,flare?gold:ice,'center',col-7);
 const u=x+2*col,v=x+w-12;
 if(!s.touch){
  const dy=h*.35;
  line(c,v,y+h/2-dy,v,y+h/2+dy,'#586b7c',2);
  for(let i=-2;i<=2;i++)line(c,v-3,y+h/2+i*dy/2,v+3,y+h/2+i*dy/2,ice,1);
  const b=y+h/2-bound(d.vs/2000,-1,1)*dy;
  polygon(c,[[v-1,b],[v-8,b-4],[v-8,b+4]],danger?coral:aqua)
 }
 const center=u+(col-(s.touch?0:21))*.5;
 label(s.touch?'TOUCHDOWN':col<100?'V/S':'VERT SPEED',center,row,11,zinc,'center',col-25);
 label(s.touch?Math.abs(sink)+' FPM':rate,center,low,col<100?12:15,danger?coral:aqua,'center',col-(s.touch?7:28))
}
function instrumentStrip(c,w,h,a,s,mode){
 const {rect,ramp}=brush(c),d=flightReadings(a,s);
 const short=h<285,compact=w<700,margin=compact?4:10,gap=compact?4:10;
 const height=short?35:compact?46:Math.min(69,Math.max(54,h*.118));
 const y=h-height-(compact?4:7),midW=Math.round(w*(compact?.428:.348)),side=(w-midW)*.5-margin-gap;
 if(mode===2){
  c.beginPath();c.moveTo(0,y-17);c.lineTo(w*.25,y-7);c.lineTo(w*.75,y-7);c.lineTo(w,y-17);c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  c.fillStyle=ramp(0,y-16,0,h,'#292c31','#101215','#050607');c.fill();
  c.strokeStyle='#52555c';c.lineWidth=1;c.stroke()
 }
 windPanel(c,margin,y,side,height,d);
 headingTape(c,(w-midW)/2,y,midW,height,a,s,d);
 landingPanel(c,w-margin-side,y,side,height,a,s,d)
}
