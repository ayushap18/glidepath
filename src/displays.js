// All units in metres. The map uses one uniform scale. Fine lateral and
// vertical deviations are displayed separately on the primary flight display.
function approachRange(s,a,range){
 const focus=s.touch?target(a):0;
 return range===0?bound((focus-s.z)*1.25,450,3600):range===1?900:3600
}
function lateral(n,dead=.05){return Math.abs(n)<dead?'CTR':Math.abs(n).toFixed(1)+' m'+(n<0?' L':' R')}
function paintGPS(c,w,h,a,s,trail,range,online){
 const {rect,label,ramp}=brush(c);
 const tight=w<270||h<154,f=tight?10:12,origin=w*.5,tail=h*.755;
 const metres=approachRange(s,a,range),scale=(tail-13)/metres;
 const pt=(x,z)=>[origin+(x-s.x)*scale,tail-(z-s.z)*scale];
 const [cx,cy]=pt(0,0),[tx,ty]=pt(0,target(a));
 rect(0,0,w,h,0,ramp(0,0,w,h,'#102535','#081622','#091e29'));
 c.save();rect(0,0,w,h,0,null);c.clip();
 const space=(scale<.065?1000:scale<.21?500:200)*scale;
 for(let u=cx%space;u<w;u+=space)line(c,u,0,u,h,'#88bfd320');
 for(let v=cy%space;v<h;v+=space)line(c,0,v,w,v,'#88bfd320');
 if(online)baseTiles(c,a,w,h,scale,-a.heading*RAD,pt(0,a.length/2),false);
 const minor=metres>2000?1000:metres>800?500:200;
 for(let k=1;k<=5;k++){
  const r=minor*k*scale;
  c.strokeStyle='#7894aa60';c.lineWidth=.9;c.beginPath();c.arc(origin,tail,r,0,2*Math.PI);c.stroke();
  if(!tight&&tail-r>28&&origin+r*.7<w-20)label(k*minor+' m',origin+r*.7,tail-.71*r-6,9,'#a0bdcc')
 }
 const rad=tail-20;
 for(let d=-65;d<=65;d+=5){
  const ang=d*RAD,r=rad+(d%15?4:8);
  line(c,origin+Math.sin(ang)*rad,tail-Math.cos(ang)*rad,origin+Math.sin(ang)*r,tail-Math.cos(ang)*r,'#8da9be',1);
  if(!tight&&d%30===0&&d!==0)label(deg(a.heading+d),origin+Math.sin(ang)*(r+12),tail-Math.cos(ang)*(r+12),10,zinc,'center')
 }
 const bw=Math.max(9,scale*a.width);
 rect(cx-bw/2,cy-a.length*scale,bw,a.length*scale,1,'#586575','#e8eff5',1.4);
 c.setLineDash([4,4]);line(c,cx,cy,cx,cy-a.length*scale,ice,1.1);c.setLineDash([]);
 line(c,cx-bw/2,cy,cx+bw/2,cy,ice,3);
 if(cy<h-15&&cy>9&&Math.abs(cy-tail)>13)label('RW'+a.runway,cx+13,Math.max(27,cy),11,ice);
 line(c,tx-24,ty,tx+24,ty,coral,3);
 if(ty>15&&ty<h-7)label('STOP',tx+29,ty,10,gold);
 if(cy<h){line(c,cx,cy,cx,h,'#eb6cd42b',8);line(c,cx,cy,cx,h,violet,2)}
 for(const [i,z] of GATES.entries()){
  const [x,y]=pt(0,z);if(y<18||y>h-3||Math.abs(y-tail)<11)continue;
  const done=s.gates[i],color=done?(done.ok?aqua:coral):aqua;
  polygon(c,[[x,y-5],[x+5,y],[x,y+5],[x-5,y]],'#092030',color,1.5);
  if(!tight||i===s.gates.length)label('G'+(i+1),x-10,y,f,color,'right')
 }
 if(trail.length){
  c.strokeStyle='#ffbd72';c.lineWidth=2;c.beginPath();
  for(const pos of trail)c.lineTo(...pt(...pos));
  c.lineTo(origin,tail);c.stroke();
 }
 const angle=Math.atan2(s.dx,Math.max(.01,s.gs)),len=tail*.52;
 if(s.gs>1){
  const endX=origin+Math.sin(angle)*len,endY=tail-Math.cos(angle)*len;
  c.setLineDash([4,4]);line(c,origin,tail,endX,endY,'#fff',1.6);c.setLineDash([]);
  dot(c,endX,endY,2.6,ice)
 }
 jetGlyph(c,origin,tail,tight?22:30,s.yaw*RAD,ice);
 c.restore();
 rect(origin-23,1,46,18,3,'#142d3e','#51778a');
 label(deg(a.heading),origin,10,f,aqua,'center');
 label('GPS',9,12,f,aqua);
 label((range||w<200?'':'A ')+Math.round(metres)+' m',w-8,12,f,ice,'right',w*.29);
 line(c,w-10,20,w-10-Math.min(52,w*.24),20,'#81a6bc');
 const nx=18,ny=36;
 c.save();c.translate(nx,ny);c.rotate(-a.heading*RAD);
 polygon(c,[[0,-9],[5,7],[0,4],[-5,7]],'#bdd6e2');c.restore();
 label('N',nx,ny+15,9,ice,'center');
 const f2=bound(w/17,9,14);
 rect(0,h-19,w,19,0,'#04101bd9');
 label((w<209?'':'XTK ')+lateral(s.x,.25),7,h-9,f2,Math.abs(s.x)<3?aqua:ice,'left',w*.45);
 label((w<285?'':'DRIFT ')+Math.abs(s.dx).toFixed(1)+' m/s '+(Math.abs(s.dx)<.05?'–':s.dx<0?'L':'R'),w-7,h-9,f2,gold,'right',w*.47)
}
function paintPFD(c,w,h,a,s){
 const {rect,label,ramp}=brush(c),cx=w*.5,cy=h*.46;
 const narrow=w<280||h<155,sz=narrow?10:12,tape=Math.min(74,w*.222);
 const field=h-27,slope=(s.h-pathHeight(s.z))*3.28084;
 const pitch=s.touch?0:2.2+s.stick*5,ppu=Math.max(1.35,h*.018);
 c.save();rect(0,0,w,field,0,'#172739');c.clip();
 c.save();c.translate(cx,cy);c.rotate(-s.bank*RAD);c.translate(0,pitch*ppu);
 rect(-w,-2*h,2*w,2*h,0,ramp(0,-field*.7,0,0,'#0c427a','#247cb5','#57add5'));
 rect(-w,0,2*w,2*h,0,ramp(0,0,0,field*.58,'#926039','#673f25','#452916'));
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
  for(const [col,l] of [['#14181ea8',6],['#ffda51',3]]){
   line(c,v,cy,u,cy,col,l);line(c,u,cy,u,cy+7,col,l)
  }
 }
 dot(c,cx,cy,3.3,gold);
 for(const [right,value,inc,unit] of [[false,s.v,10,'IAS KT'],[true,s.h*3.28084,50,'AGL FT']]){
  const x=right?w-tape:0,X=right?x+10:tape-10;
  rect(x,0,tape,field,0,'#041525cb');
  const step=Math.max(18,h*.144);
  for(let i=-5;i<=5;i++){
   const v=(Math.floor(value/inc)+i)*inc,y=cy-(v-value)*step/inc;
   if(v<0||y<25||y>field-6)continue;
   line(c,X,y,X+(right?-8:8),y,'#bad0df',1.4);
   if(Math.abs(cy-y)>19)label(v,x+tape/2,y,sz,'#c4d7e1','center',tape-13)
  }
  if(!right&&!s.touch)line(c,tape-2,cy+(value-145)*step/inc,tape-2,cy+(value-135)*step/inc,aqua,4);
  rect(x,0,tape,18,0,'#102332');
  label(unit,x+tape/2,10,sz-1,zinc,'center',tape-3);
  rect(x+1,cy-14,tape-2,28,3,'#030a12','#98c0d1');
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
 rect(cx-27,0,54,19,3,'#061624e6');label(deg(a.heading+s.yaw),cx,10,sz+1,ice,'center');
 c.restore();
 rect(0,field,w,h-field,0,'#06121c');
 const remain=target(a)-s.z-s.gs*s.gs/7.38+s.gs/60;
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
 rect(0,0,w,h,0,ramp(0,0,0,h,'#344151','#192430','#1a242e','#0c131b'));
 rect(0,0,w,5,0,ramp(0,0,0,5,'#617080','#11171e'));
 for(const [i,[x,y,W,H]] of layout.entries()){
  const rim=H>148?edge:5;
  rect(x,y+2,W,H,12,'#070d15','#070b10',2);
  rect(x,y,W,H-1,12,ramp(x,y,x,y+H,'#4c5964','#25303c','#1a232e'),'#63737f');
  if(H>153&&W>290){
   for(const u of [x+7,x+W-7])for(const v of [y+8,y+H-9]){
    dot(c,u,v,3.1,'#111a25');dot(c,u,v-.7,2.5,'#6f7d88');line(c,u-1.5,v-2,u+1.5,v+1,'#222d39',1.25)
   }
  }
  const r=x+rim,b=y+rim,sw=W-2*rim,sh=H-2*rim;
  if(i!==2){
   rect(r-2,b-2,sw+4,sh+4,8,'#03090f','#111921',2);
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
   label(demo?'INSTRUCTOR':'FLIGHT CONTROLS',r+6,b+12,11,'#d2dbe1','left',sw*.48);
   label('PWR '+Math.round(s.thrust)+'%',r+sw-5,b+12,13,aqua,'right')
  }
  const Y=b+upper,D=sh-upper;
  const steer=sw*.47,powX=r+steer+gap*1.7,powW=sw-(powX-r);
  const key=(id,help,face,x,y,ww,hh,emph=false)=>{
   const active=!!(mask&id),dip=active?2:0;
   rect(x,y+2,ww,hh-1,6,'#070c12','#0a0f14',2);
   rect(x,y+dip,ww,hh-3,6,active?coral:emph?ramp(0,y,0,y+hh,'#9c4d34','#6c3527'):ramp(0,y,0,y+hh,'#455364','#2f3946','#212b37'),active?'#ffb799':emph?'#d08060':'#6b7988');
   const tint=active?'#0b1521':ice;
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
  rect(powX,Y,powW,railH,5,'#0c141e','#64727f');
  const barX=powX+7,barW=powW-14;
  if(!upper)label('PWR '+Math.round(s.thrust)+'%',powX+powW*.5,Y+railH*.31,Math.min(11,railH*.4),aqua,'center',powW-6);
  const lineY=Y+railH*(upper?.5:.77);
  for(let j=0;j<=20;j++){
   const X=barX+j*barW/20;
   line(c,X,lineY-(upper?(j%5?4:8):2),X,lineY+(upper?7:2),j*5<=s.thrust?aqua:'#435363',Math.min(4,barW/30))
  }
  const tx=barX+barW*s.thrust/100;
  rect(tx-4,lineY-(upper?13:4),8,upper?26:8,2,'#f3f6f9','#05101b');
  buttons.push(['thrust','Drag to adjust thrust',powX,Y,powW,railH]);
  key(32,'Decrease thrust (S)',small?'−':'S  −',powX,ky,(powW-gap)/2,kh);
  key(16,'Increase thrust (W)',small?'+':'W  +',powX+(powW+gap)/2,ky,(powW-gap)/2,kh);
  key(64,'Wheel brake (Space)',small?'BRAKE':s.braking?'BRAKING':'BRAKE  ·  SPACE',powX,low,powW,kh,true);
 }
 return buttons
}
