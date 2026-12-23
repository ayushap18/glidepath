// A track-up moving map with local metre grid and a north-up plate view.
function chart(canvas,a,s,mode='gps',trail=[]){
 if(!canvas)return;
 const [c,w,h]=canvasSize(canvas),small=mode==='mini',plan=mode==='plan',gps=mode==='gps';
 const tint='#ff834f',teal='#64f0d4',paper=plan?'#dfe7e5':'#112132',ink=plan?'#142f43':'#eef6ff',muted=plan?'#41576b':'#97abbf';
 c.fillStyle=paper;c.fillRect(0,0,w,h);
 const th=plan?a.heading*RAD:small?1.23:0;
 const scale=plan?Math.min((w-75)/(Math.abs(Math.sin(th))+.0001),(h-81)/(Math.abs(Math.cos(th))+.0001))/(a.length-START+320):small?w/5500:h/(s.touch?2200:4150);
 const x0=small?w*.16:w*.5,y0=small?h*.76:gps?h*.78:h*.5;
 const startZ=plan?(a.length+START)/2:gps?s.z:START,xx=gps?s.x:0;
 const pt=(x,z)=>[x0+((x-xx)*Math.cos(th)+(z-startZ)*Math.sin(th))*scale,y0+((x-xx)*Math.sin(th)-(z-startZ)*Math.cos(th))*scale];
 const road=(x,z,u,v,color,size)=>line(c,...pt(x,z),...pt(u,v),color,size);
 const txt=(x,y,t,size=12,color=ink,align='center')=>{c.font='600 '+size+'px Mono,monospace';c.fillStyle=color;c.textAlign=align;c.fillText(t,x,y)};
 c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
 for(let x=-8000;x<=8000;x+=500)road(x,-9000,x,10500,plan?'#cad5d5':'#1d3143',.7);
 for(let z=-8500;z<=10500;z+=500)road(-10000,z,10000,z,plan?'#cad5d5':'#1d3143',.7);
 if(!small)baseTiles(c,a,w,h,scale,th-a.heading*RAD,pt(0,a.length/2),plan);
 const [tx,ty]=pt(0,0);
 for(let r=500;r<=4500;r+=500){c.beginPath();c.arc(tx,ty,r*scale,0,Math.PI*2);c.strokeStyle=plan?'#a3b4b8':'#2c4456';c.setLineDash([3,4]);c.stroke();c.setLineDash([])}
 if(small||gps&&!pref.map){
  for(let i=-4;i<=4;i++){
   road(i*820-240,-4000,i*820+540,5200,'#22394c',1.3);
   road(-5000,i*970+1450,5000,i*970-900,'#20364a',2)
  }
 }
 const rw=small?8:plan?10:9;
 road(0,0,0,a.length,plan?'#43586a':'#cdd8e2',rw+2);road(0,0,0,a.length,plan?'#0e2334':'#40536a',rw);
 c.setLineDash([5,4]);road(0,0,0,a.length,'#eef7ff',1);c.setLineDash([]);
 const routeColor=plan?'#c8491c':tint;
 c.setLineDash([6,4]);road(0,START-180,0,0,routeColor,2);c.setLineDash([]);
 for(const [i,z] of GATES.entries()){
  const [x,y]=pt(0,z);
  dot(c,x,y,4,routeColor);dot(c,x,y,2,paper);
  if(plan)txt(x,y+(i%2===0?-14:24),'G'+(i+1),12);
 }
 if(plan||gps){
  const [x,y]=pt(0,target(a));road(-160,target(a),160,target(a),routeColor,2.5);
  txt(x,y-13,'STOP',11,routeColor);
  if(plan||ty>21)txt(tx,ty+22,'RW'+a.runway,12,ink);
 }
 if(trail.length>1){c.strokeStyle=plan?'#127873':teal;c.lineWidth=2;c.beginPath();for(const p of trail)c.lineTo(...pt(...p));c.stroke()}
 const [px,py]=pt(s.x,s.z);c.translate(px,py);c.rotate(th+s.yaw*RAD);
 c.scale(small?.84:1,small?.84:1);
 polygon(c,[[0,-13],[2,-10],[2,-3],[12,3],[12,5],[2,3],[1.5,9],[5,12],[5,13],[0,12],[-5,13],[-5,12],[-1.5,9],[-2,3],[-12,5],[-12,3],[-2,-3],[-2,-10]],plan?'#007469':'#fff');
 c.restore();
 if(plan){
  txt(16,23,'PLAN   /   TRUE NORTH',12,muted,'left');txt(w-25,22,'N');line(c,w-25,27,w-25,46,ink,2);polygon(c,[[w-25,25],[w-30,35],[w-20,35]],ink);
  txt(16,h-15,'SIMULATION ONLY',12,muted,'left');
  const len=1000*scale;line(c,w-18-len,h-18,w-18,h-18,ink,2);txt(w-18-len/2,h-25,'1 km',11);
 }else if(gps){
  txt(10,18,'GPS  ·  '+a.iata,12,teal,'left');txt(w-10,18,'RWY UP',11,muted,'right');
  const coords=position(a,s.x,s.z);txt(w/2,h-10,coords.map(v=>v.toFixed(4)).join('  '),11,ink);
 }
}
function profile(canvas,a,s){
 const [c,w,h]=canvasSize(canvas);c.fillStyle='#dfe7e5';c.fillRect(0,0,w,h);
 c.textAlign='left';c.fillStyle='#3c5060';c.font='600 12px Mono,monospace';c.fillText('PROFILE   /   3.0°',15,20);
 const point=(z,ht)=>[18+(z-START)/(1000-START)*(w-38),h-31-ht*(h-66)/150];
 line(c,18,h-31,w-20,h-31,'#718290');line(c,...point(0,0),...point(1000,0),'#243a48',5);line(c,...point(START,pathHeight(START)),...point(265,0),'#c8491c',2);
 for(const [i,z] of GATES.entries()){const p=point(z,pathHeight(z));line(c,...p,...point(z,0),'#8c9fa4');dot(c,...p,3,'#c8491c');c.textAlign='center';c.fillText(Math.round(pathHeight(z)*3.28084)+' ft',p[0],p[1]-10);c.fillText('G'+(i+1),p[0],h-11)}
 if(s.z<1000)dot(c,...point(s.z,s.h),5,'#007469')
}
function streetMap(a,s){
 const [lat,lon]=position(a,s.x,s.z);
 return 'https://www.openstreetmap.org/?mlat='+lat.toFixed(6)+'&mlon='+lon.toFixed(6)+'#map=14/'+lat.toFixed(6)+'/'+lon.toFixed(6);
}

// Optional online street layer. Only request tiles intersecting the displayed chart.
const tiles=new Map();
function baseTiles(c,a,w,h,scale,angle,center,plan){
 if(typeof pref==="undefined"||!pref.map||OFFLINE||scale<=0)return;
 const circumference=40075016.686,cos=Math.cos(a.lat*RAD);
 const zoom=bound(Math.round(Math.log2(circumference*cos*scale/256)),5,15);
 const count=2**zoom,unit=circumference*cos*scale/count;
 const tx=(a.lon+180)/360*count,ty=(1-Math.asinh(Math.tan(a.lat*RAD))/Math.PI)/2*count;
 c.save();c.translate(...center);c.rotate(angle);c.globalAlpha=plan?.55:.52;
 const cosA=Math.cos(angle),sinA=Math.sin(angle),dx=w/2-center[0],dy=h/2-center[1];
 const x0=dx*cosA+dy*sinA,y0=dy*cosA-dx*sinA;
 const spanX=(Math.abs(w*cosA)+Math.abs(h*sinA))/2,spanY=(Math.abs(h*cosA)+Math.abs(w*sinA))/2;
 for(let i=Math.floor(tx+(x0-spanX)/unit);i<=Math.floor(tx+(x0+spanX)/unit);i++){
  for(let j=Math.floor(ty+(y0-spanY)/unit);j<=Math.floor(ty+(y0+spanY)/unit);j++){
   const x=(i-tx)*unit,y=(j-ty)*unit;
   const u=center[0]+cosA*(x+unit/2)-sinA*(y+unit/2),v=center[1]+sinA*(x+unit/2)+cosA*(y+unit/2);
   const limit=unit*(Math.abs(cosA)+Math.abs(sinA))/2;
   if(u+limit<0||u-limit>w||v+limit<0||v-limit>h||j<0||j>=count)continue;
   const url='https://tile.openstreetmap.org/'+zoom+'/'+((i+count)%count)+'/'+j+'.png';
   let tile=tiles.get(url);
   if(!tile){
    tile=new Image();tiles.set(url,tile);
    tile.onload=()=>{if(state.modal==='plate'&&$('#plan'))chart($('#plan'),state.a,state.view==='flight'?sim:initial(state.a),'plan',state.view==='flight'?trail:[])};
    tile.onerror=()=>{if(pref.map){pref.map=false;save('prefs',pref);if($('#mapToggle'))$('#mapToggle').checked=false;if($('#credit'))$('#credit').hidden=true;if($('#gpsCredit'))$('#gpsCredit').hidden=true;toast('Street map unavailable. Using the runway grid.')}};
    tile.src=url;
   }
   if(tile.complete&&tile.naturalWidth)c.drawImage(tile,x,y,unit+.6,unit+.6);
  }
 }
 c.restore()
}
