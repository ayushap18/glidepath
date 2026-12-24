// All units in metres. The map uses one uniform scale. Fine lateral and
// vertical deviations are displayed separately on the primary flight display.
function approachRange(s,a,range){
 const focus=s.touch?target(a):0;
 return range===0?bound((focus-s.z)*1.25,450,Math.max(3600,(a.distance||0)*1.25)):range===1?900:3600
}
function lateral(n,dead=.05){return Math.abs(n)<dead?'CTR':Math.abs(n).toFixed(1)+' m'+(n<0?' L':' R')}
function paintGPS(c,w,h,a,s,trail,range,online){
 const {rect,label,ramp}=brush(c);
 const compact=w<245||h<148,fs=compact?10:12;
 const cx=w*.5,cy=(h-20)*.78+9,rad=Math.max(29,cy-26);
 const hdg=a.heading+s.yaw,yaw=s.yaw*RAD,drift=Math.atan2(s.dx,s.gs)-yaw;
 const metres=approachRange(s,a,range),scale=rad/metres;
 // Rotate runway-frame coordinates into aircraft heading, including the tile layer.
 const pt=(x,z)=>[cx+((x-s.x)*Math.cos(yaw)-(z-s.z)*Math.sin(yaw))*scale,
  cy-((z-s.z)*Math.cos(yaw)+(x-s.x)*Math.sin(yaw))*scale];
 const segment=(x,z,X,Z,col,size)=>line(c,...pt(x,z),...pt(X,Z),col,size);
 const polar=(ang,r)=>[cx+Math.sin(ang)*r,cy-Math.cos(ang)*r];
 rect(0,0,w,h,0,ramp(0,0,0,h,'#030303','#030303'));
 c.save();rect(0,19,w,h-38,0,null);c.clip();
 if(online)baseTiles(c,a,w,h,scale,-hdg*RAD,pt(0,a.length/2),false);
 for(const f of [.5,1]){
  c.beginPath();c.arc(cx,cy,rad*f,-Math.PI,0);c.strokeStyle=f===1?'#97afbe':'#4e4e4e';c.lineWidth=1;c.stroke()
 }
 const width=Math.max(7,a.width*scale);
 segment(0,-5400,0,0,'#d675ee66',5);segment(0,-5400,0,0,violet,1.5);
 segment(0,0,0,a.length,'#c3d4e5',width+2);segment(0,0,0,a.length,'#383838',width);
 segment(0,125,0,405,'#319985',width);
 c.setLineDash([4,5]);segment(0,0,0,a.length,ice,1);c.setLineDash([]);
 const [rx,ry]=pt(0,0),[tx,ty]=pt(0,target(a));
 if(ry>24&&ry<h-23&&!compact){
  const lx=Math.min(w-46,rx+width/2+8),ly=Math.max(ry,45);
  rect(lx-3,ly-7,46,14,2,'#121212');
  label('RW'+a.runway,lx,ly,10,ice)
 }
 line(c,tx-17,ty,tx+17,ty,coral,3);
 if(ty>24&&ty<h-24)label('STOP',tx+21,ty,fs,gold);
 for(const [i,z] of GATES.entries()){
  const [x,y]=pt(0,z);
  if(y<26||y>cy-9)continue;
  polygon(c,[[x,y-4],[x+4,y],[x,y+4],[x-4,y]],'#111111',aqua,1.6);
  if(!compact||i===s.gates.length)label('G'+(i+1),x-9,y,fs,aqua,'right')
 }
 if(trail.length){
  c.beginPath();for(const pos of trail)c.lineTo(...pt(...pos));
  c.lineTo(cx,cy);c.strokeStyle=gold;c.lineWidth=1.6;c.stroke()
 }
 for(let d=Math.ceil((hdg-90)/5)*5;d<=hdg+90;d+=5){
  const ang=(d-hdg)*RAD;
  line(c,...polar(ang,rad),...polar(ang,rad-(d%10?4:8)),ice,1);
  const [x,y]=polar(ang,rad-17);
  if(d%30===0&&Math.abs(x-cx)>32&&x>11&&x<w-11&&!(x>rx&&x<rx+60&&Math.abs(y-Math.max(45,ry))<14)){
   const n=(d+360)%360;
   label(({0:'N',90:'E',180:'S',270:'W'})[n]||pad(n/10),x,y,fs,ice,'center')
  }
 }
 const [bx,by]=polar(-yaw,rad);
 polygon(c,[[bx-5,by-5],[bx+5,by-5],[bx,by+3]],violet);
 if(s.gs>1){
  c.setLineDash([4,4]);line(c,cx,cy,...polar(drift,rad*.79),aqua,2);c.setLineDash([]);
  dot(c,...polar(drift,rad*.79),3,aqua)
 }
 if(activeRace?.pose){
  const ghost=activeRace.pose;
  const [u,v]=pt(ghost.x,ghost.z);
  c.beginPath();c.arc(u,v,compact?10:14,0,Math.PI*2);c.strokeStyle=aqua;c.lineWidth=2;c.stroke()
 }
 jetGlyph(c,cx,cy,compact?19:26,0,ice);c.restore();
 rect(0,0,w,19,0,'#0d0d0d');
 label('TRK '+deg(a.heading+Math.atan2(s.dx,s.gs)/RAD),5,10,fs,aqua,'left',w*.3);
 label((compact?'':'HDG ')+deg(hdg),cx,10,fs,ice,'center',w*.34);
 label((range?'':'A ')+Math.round(metres)+' m',w-5,10,fs,ice,'right',w*.28);
 rect(0,h-19,w,19,0,'#0b0b0b');
 label((compact?'':'XTK ')+lateral(s.x,.25),6,h-9,fs,Math.abs(s.x)<3?aqua:ice,'left',w*.44);
 label((w<285?'':'DRIFT ')+Math.abs(s.dx).toFixed(1)+' m/s '+(Math.abs(s.dx)<.05?'–':s.dx<0?'L':'R'),w-6,h-9,fs,gold,'right',w*.5)
}
function paintPFD(c,w,h,a,s){
 const {rect,label,ramp}=brush(c),cx=w*.5,cy=h*.46;
 const narrow=w<280||h<155,sz=narrow?10:12,tape=Math.min(74,w*.222);
 const field=h-27,slope=(s.h-pathHeight(s.z))*3.28084;
 const pitch=s.touch?0:2.2+s.stick*5,ppu=Math.max(1.35,h*.018);
 c.save();rect(0,0,w,field,0,'#1e1e1e');c.clip();
 c.save();c.translate(cx,cy);c.rotate(-s.bank*RAD);c.translate(0,pitch*ppu);
 rect(-w,-2*h,2*w,2*h,0,ramp(0,-field*.7,0,0,'#12548c','#2579b2','#5cb3dc'));
 rect(-w,0,2*w,2*h,0,ramp(0,0,0,field*.58,'#986438','#7a4d28','#432918'));
 line(c,-w,0,w,0,'#ffffff',1.8);
 for(let d=-20;d<=20;d+=5){
  if(!d||Math.abs(d*ppu)>field*.364)continue;
  const k=d%10===0?Math.min(w*.09,34):Math.min(w*.055,18);
  line(c,-k,d*ppu,k,d*ppu,'#f7fcffcc',1.3);
  if(d%10===0&&!narrow)label(Math.abs(d),k+6,d*ppu,10,ice)
 }
 c.restore();
 const r=cy*.79;
 for(let j=-40;j<=40;j+=10){
  c.save();c.translate(cx,cy);c.rotate(j*RAD);line(c,0,-r,0,-r+(j%30?4:8),ice,1.6);c.restore()
 }
 c.save();c.translate(cx,cy);c.rotate(-s.bank*RAD);polygon(c,[[0,-r+5],[-5,-r+12],[5,-r+12]],gold);c.restore();
 for(const side of [-1,1]){
  const u=cx+side*w*.047,v=cx+side*w*.165;
  for(const [col,l] of [['#131313a8',6],['#ffda51',3]]){
   line(c,v,cy,u,cy,col,l);line(c,u,cy,u,cy+7,col,l)
  }
 }
 dot(c,cx,cy,3.3,gold);
 for(const [right,value,inc,unit] of [[false,s.v,10,'IAS KT'],[true,s.h*3.28084,50,'AGL FT']]){
  const x=right?w-tape:0,X=right?x+10:tape-10;
  rect(x,0,tape,field,0,'#101010cb');
  const step=Math.max(18,h*.144);
  for(let i=-5;i<=5;i++){
   const v=(Math.floor(value/inc)+i)*inc,y=cy-(v-value)*step/inc;
   if(v<0||y<25||y>field-6)continue;
   line(c,X,y,X+(right?-8:8),y,'#bad0df',1.4);
   if(Math.abs(cy-y)>19)label(v,x+tape/2,y,sz,'#c4d7e1','center',tape-13)
  }
  if(!right&&!s.touch)line(c,tape-2,cy+(value-aircraftFor(a).ref-5)*step/inc,tape-2,cy+(value-aircraftFor(a).ref+5)*step/inc,aqua,4);
  rect(x,0,tape,18,0,'#1a1a1a');
  label(!right&&s.touch?'GS KT':unit,x+tape/2,10,sz-1,zinc,'center',tape-3);
  rect(x+1,cy-14,tape-2,28,3,'#080808','#98c0d1');
  label(Math.round(value),x+tape/2,cy+1,Math.min(21,tape*.373),aqua,'center',tape-4)
 }
 const gx=w-tape-9,gy=field-9,spread=(w-2*tape)*.19;
 for(let i=-2;i<=2;i++){
  dot(c,cx+i*spread,gy,2,ice);
  if(!s.touch)dot(c,gx,cy+i*h*.116,2,ice)
 }
 const diamond=(x,y)=>polygon(c,[[x,y-6],[x+5,y],[x,y+6],[x-5,y]],violet,'#58134b');
 diamond(cx-bound(s.x/30,-1,1)*2*spread,gy);
 if(!s.touch)diamond(gx,cy+bound(slope/40,-1,1)*h*.232);
 rect(cx-27,0,54,19,3,'#101010e6');label(deg(a.heading+s.yaw),cx,10,sz+1,ice,'center');
 c.restore();
 rect(0,field,w,h-field,0,'#0d0d0d');
 const remain=target(a)-s.z-s.gs*s.gs/(2*aircraftFor(a).brake)+s.gs/60;
 const status=s.touch?Math.abs(Math.round(remain))+' m '+(remain>0?'short':'long'):Math.abs(slope)<5?'ON PATH':Math.round(Math.abs(slope))+' ft '+(slope>0?'high':'low');
 label(s.touch?'STOP':Math.round(s.vs*19.685)*10+' fpm',8,h-13,sz+1,ice,'left',w*.44);
 label(status,w-8,h-13,sz+1,Math.abs(s.touch?remain:slope)<5?aqua:gold,'right',w*.48)
}

function consoleLayout(w,h){
 const stack=w<700&&h>=224,margin=w>1050?14:6,gap=w>1050?12:6;
 const top=stack?Math.round(h*.574):h-2*margin;
 const available=w-2*margin-(stack?gap:gap*2);
 const n=Math.round(available*(stack?.48:.302)),p=Math.round(available*(stack?.52:.354));
 const pilotX=margin+n+p+gap*2;
 return [[margin,margin,n,top],[margin+n+gap,margin,p,top],stack?[margin,top+margin+gap,w-2*margin,h-top-2*margin-gap]:[pilotX,margin,w-margin-pilotX,top]]
}
function drawConsole(c,w,h,a,s,mask,trail,range,online,demo){
 const {rect,ramp,txt,label}=brush(c),buttons=[];
 const layout=consoleLayout(w,h);
 const edge=w>=1080?10:6;
 rect(0,0,w,h,0,ramp(0,0,0,h,'#282828','#151515','#0f0f0f','#080808'));
 rect(0,0,w,5,0,ramp(0,0,0,5,'#575757','#121212'));
 for(const [i,[x,y,W,H]] of layout.entries()){
  const rim=H>148?edge:5;
  rect(x,y+2,W,H,12,'#0a0a0a','#080808',2);
  rect(x,y,W,H-1,12,ramp(x,y,x,y+H,'#353535','#1c1c1c','#121212'),'#585858');
  if(H>153&&W>290){
   for(const u of [x+7,x+W-7])for(const v of [y+8,y+H-9]){
    dot(c,u,v,3.1,'#141414');dot(c,u,v-.7,2.5,'#606060');line(c,u-1.5,v-2,u+1.5,v+1,'#232323',1.25)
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
    buttons.push(['range','Cycle GPS range',r+sw-Math.min(83,sw*.44),b,Math.min(83,sw*.44),Math.min(42,sh*.4)])
   }
   continue
  }
  const gap=sw>=320?7:4,small=sw<270||sh<133,upper=sh>151?31:0;
  if(upper){
   label(demo?'INSTRUCTOR':a.mode?aircraftFor(a).code+' / '+aircraftFor(a).ref+' KT':'FLIGHT CONTROLS',r+6,b+12,11,'#d2dbe1','left',sw*.48);
   label('PWR '+Math.round(s.thrust)+'%',r+sw-5,b+12,13,aqua,'right')
  }
  const Y=b+upper,D=sh-upper;
  const steer=sw*.47,powX=r+steer+gap*1.7,powW=sw-(powX-r);
  const key=(id,help,face,x,y,ww,hh,emph=false)=>{
   const active=!!(mask&id),dip=active?2:0;
   rect(x,y+2,ww,hh-1,6,'#090909','#0b0b0b',2);
   rect(x,y+dip,ww,hh-3,6,active?coral:emph?ramp(0,y,0,y+hh,'#9c4d34','#6c3527'):ramp(0,y,0,y+hh,'#414141','#2d2d2d','#222222'),active?'#ffb799':emph?'#d08060':'#5e5e5e');
   const tint=active?'#101010':ice;
   if(id<16){
    const caption=hh>55&&ww>46;
    c.save();c.translate(x+ww/2,y+hh/2+dip-(caption?9:1));c.rotate(({1:-1,2:1,4:0,8:2})[id]*Math.PI/2);
    const rad=Math.min(10,hh*.225,ww*.26);
    c.lineCap='round';line(c,0,rad,0,-rad,tint,2.5);line(c,-rad*.8,-rad*.14,0,-rad,tint,2.5);line(c,rad*.8,-rad*.14,0,-rad,tint,2.5);c.restore();
    if(caption)label(({1:'LEFT',2:'RIGHT',4:'NOSE DN',8:'NOSE UP'})[id],x+ww/2,y+hh-15+dip,10,active?tint:'#c2d0de','center',ww-4)
   }else txt(face,x+ww/2,y+hh/2+dip-1,small?12:15,tint,650,'center',false,ww-6);
   buttons.push(['key'+id,help,x,y,ww,hh])
  };
  const rowH=(D-gap)/2,col=(steer-gap*2)/3;
  key(4,'Nose down','↑',r+col+gap,Y,col,rowH);
  key(1,'Bank left','←',r,Y+rowH+gap,col,rowH);
  key(8,'Nose up','↓',r+col+gap,Y+rowH+gap,col,rowH);
  key(2,'Bank right','→',r+2*(col+gap),Y+rowH+gap,col,rowH);
  if(!small){
   label('BANK',r+col*.48,Y+rowH*.36,10,'#c3cdd6','center',col-4);
   label(Math.round(s.bank)+'°',r+col*.48,Y+rowH*.66,13,ice,'center',col-4);
   label('PITCH',r+steer-col*.48,Y+rowH*.36,10,'#c3cdd6','center',col-4);
   label((s.touch?0:2.2+5*s.stick).toFixed(1)+'°',r+steer-col*.48,Y+rowH*.66,13,ice,'center',col-4)
  }
  const railH=Math.min(48,D*.30),ky=Y+railH+gap,kh=(D-railH-2*gap)/2,low=ky+kh+gap;
  rect(powX,Y,powW,railH,5,'#101010','#585858');
  const barX=powX+7,barW=powW-14;
  if(!upper)label('PWR '+Math.round(s.thrust)+'%',powX+powW*.5,Y+railH*.31,Math.min(11,railH*.4),aqua,'center',powW-6);
  const lineY=Y+railH*(upper?.5:.77);
  for(let j=0;j<=20;j++){
   const X=barX+j*barW/20;
   line(c,X,lineY-(upper?(j%5?4:8):2),X,lineY+(upper?7:2),j*5<=s.thrust?aqua:'#404040',Math.min(4,barW/30))
  }
  const tx=barX+barW*s.thrust/100;
  rect(tx-4,lineY-(upper?13:4),8,upper?26:8,2,'#f3f6f9','#0c0c0c');
  buttons.push(['thrust','Drag to adjust thrust',powX,Y,powW,railH]);
  key(32,'Decrease thrust (S)',small?'−':'S  −',powX,ky,(powW-gap)/2,kh);
  key(16,'Increase thrust (W)',small?'+':'W  +',powX+(powW+gap)/2,ky,(powW-gap)/2,kh);
  key(64,'Wheel brake (Space)',small?'BRAKE':s.braking?'BRAKING':'BRAKE  ·  SPACE',powX,low,powW,kh,true);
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
 const {rect,label,ramp}=brush(c),hdg=a.heading+s.yaw;
 const wind=windAt(a,s.t,s.h),track=Math.atan2(s.dx,s.gs)/RAD;
 const compact=w<650,short=h<310,fs=compact||short?10:12;
 const y=h-(short?39:compact?53:64),bw=compact?92:short?125:161;
 const side=compact?5:14,mid=w/2,r=w-side-bw,height=h-y-5;
 if(mode===2){
  c.beginPath();c.moveTo(0,y-16);c.lineTo(w*.23,y-5);c.lineTo(w*.77,y-5);c.lineTo(w,y-16);c.lineTo(w,h);c.lineTo(0,h);c.closePath();
  c.fillStyle=ramp(0,y-12,0,h,'#414141','#1e1e1e','#0d0d0d','#171717');c.fill();
  c.strokeStyle='#6a6a6a';c.lineWidth=1;c.stroke()
 }
 for(const x of [side,r])rect(x,y,bw,height,6,'#0c0c0cf5','#444444');
 const row=y+height*.29,second=y+height*.73;
 windDial(c,side+(compact?17:23),y+height/2,wind.from-hdg);
 const textX=side+(compact?35:45);
 label(deg(wind.from)+' '+Math.round(wind.speed)+(compact?'':' KT'),textX,row,fs,ice,'left',side+bw-textX-3);
 const cross=Math.round(Math.abs(s.wind)/.51444);
 label((compact?'X ':'XWIND ')+cross+(cross?(s.wind>0?' →':' ←'):''),textX,second,fs,aqua,'left',side+bw-textX-3);
 const sink=Math.round(-s.vs*196.85);
 const danger=!s.touch&&s.h<4&&sink>535;
 label(s.touch?'TD '+s.touch.sink+' FPM':Math.round(s.h*3.28084)+' FT AGL',r+bw/2,row,fs+1,ice,'center',bw-7);
 label(s.touch?Math.round(target(a)-s.z)+' M TO STOP':(sink>=0?'↓ ':'↑ ')+Math.abs(sink)+' FPM',r+bw/2,second,fs,danger?coral:s.touch?gold:aqua,'center',bw-7);
 const half=Math.min(246,r-mid-6),k=half/33;
 const space=mid-half-side-bw;
 if(space>128&&!short){
  const left=side+bw+12,right=mid+half+12,span=space-24;
  const component=Math.round(s.head/.51444);
  label(component<0?'TAILWIND':'HEADWIND',left+span/2,row,11,zinc,'center');
  label(Math.abs(component)+' KT',left+span/2,second,14,component<0?gold:ice,'center');
  const error=s.h-pathHeight(s.z);
  if(!s.touch&&s.z<0){
   label('GLIDE  3.0°',right+span/2,row,11,zinc,'center');
   for(let i=0;i<4;i++){
    const x=right+span/2+(i-1.5)*18;
    const color=error>(i-1.5)*3.5?'#ffffff':'#ff4a37';
    dot(c,x,second,8,color+'25');dot(c,x,second,4,color)
   }
  }else{
   label(s.touch?'ROLLOUT':'TOUCHDOWN',right+span/2,row,11,gold,'center');
   line(c,right,second,right+span,second,'#5c5c5c',4);
   const mark=right+span*target(a)/a.length;
   line(c,mark,second-6,mark,second+6,coral,3);
   dot(c,right+span*bound(s.z/a.length,0,1),second,4,ice)
  }
 }

 c.save();rect(mid-half,y,half*2,height,6,'#0b0b0bef','#444444');c.clip();
 const base=y+height*.51;
 for(let d=Math.floor(hdg-35);d<=hdg+35;d++){
  if(d%5)continue;
  const x=mid+(d-hdg)*k,n=(d+360)%360;
  line(c,x,base,x,base-(d%10?4:8),'#bcd2da',1.4);
  if(!(d%(compact?20:10))&&Math.abs(x-mid)>37&&Math.abs(x-mid)<half-14&&!short)label(({0:'N',90:'E',180:'S',270:'W'})[n]||pad(n/10),x,y+10,fs,ice,'center')
 }
 const bug=mid-s.yaw*k,diamond=mid+(track-s.yaw)*k;
 polygon(c,[[bug-6,base+6],[bug,base],[bug+6,base+6]],violet);
 polygon(c,[[diamond,base-6],[diamond+4,base-2],[diamond,base+2],[diamond-4,base-2]],aqua);
 rect(mid-21,y,42,base-y-5,2,'#181818');
 label(deg(hdg),mid,y+height*.19,fs+1,ice,'center');
 if(compact||short)label('TRK '+deg(a.heading+track),mid,h-12,10,aqua,'center',half*2-4);
 else{
  label('CRS '+deg(a.heading),mid-half+12,h-17,fs,violet);
  label('TRK '+deg(a.heading+track),mid+half-12,h-17,fs,aqua,'right');
  if(half>150)label(Math.round(s.gs/.51444)+' KT GS',mid,h-17,fs,ice,'center')
 }
 c.restore()
}
