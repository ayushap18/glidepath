// Camera space in metres. The airframe, landscape, runway and gates share one projection.
function seedRand(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
function polygon(c,vertices,fill,stroke,line=1){
 if(vertices.some(v=>!v))return;
 c.beginPath();for(const v of vertices)c.lineTo(v[0],v[1]);c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
}
function line(c,x,y,u,v,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function dot(c,x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function canvasSize(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(1.65,window.devicePixelRatio||1);
 const c=canvas.getContext('2d');if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
 c.setTransform(d,0,0,d,0,0);return [c,w,h]
}
function makeCanvasScene(a){
 const rng=seedRand(Math.round(10000*(a.lat+90))),night=a.light==='Night',day=a.light==='Day';
 const towers=[],hills=[],stars=[],blocks=[],lots=[];
 for(let i=0;i<370;i++)towers.push([rng(),rng()**3,rng(),rng()]);
 for(let i=0;i<85;i++)hills.push(Math.sin(i*.17)*.36+Math.cos(i*.29)*.25+rng()*.17);
 for(let i=0;i<190;i++)stars.push([rng(),rng(),rng()]);
 for(let j=0;j<2400;j++){const x=rng()*4200-2100,z=rng()*6700-3000; if(Math.abs(x)>(z<-80?42:280))lots.push([x,z,rng()*42+16,rng()])}
 for(let i=0;i<1850;i++){
  const z=rng()*(a.length+4550)-2600,side=rng()>.5?1:-1;
  const x=side*((z>0?370:125)+rng()**1.85*2750),h=Math.min(Math.abs(x)*.24,7+rng()**3*96);
  blocks.push({x,z,h,size:12+rng()*24,n:Math.floor(rng()*3),glow:rng()>.25});
 }
 blocks.sort((p,q)=>q.z-p.z);
 return (canvas,s,view,guide,zoom=1,centred=false)=>{
  const [c,w,h]=canvasSize(canvas),cx=w/2,cy=h*(view?.43:.33),F=Math.min(w*1.07,Math.max(.77*w,h*.85)),gap=view?-8:8.1+F/w*51/zoom;
  const bank=s.bank*RAD,yaw=s.yaw*RAD,ax=s.x,az=s.z,ay=s.h+2.8;
  const cz=az-gap,camX=ax+(view?8*Math.sin(yaw):centred?0:3.6),camY=ay+(view?1:Math.min(12.8,.25*h*gap/F));
  const P=(x,y,z)=>{const d=z-cz;if(d<=.7)return null;return [cx+F*(x-camX)/d,cy+F*(camY-y)/d]};
  const poly=(points,col,out='',lw=1)=>polygon(c,points.map(v=>P(...v)),col,out,lw);
  function strip(x1,x2,z1,z2,col,ht=0){
   if(z2<cz+1)return;z1=Math.max(cz+1,z1);
   poly([[x1,ht,z1],[x2,ht,z1],[x2,ht,z2],[x1,ht,z2]],col)
  }
  const light=(x,y,z,col,size=1)=>{
   const v=P(x,y,z);if(!v||v[0]<-10||v[0]>w+10||v[1]>h+10)return;
   let r=bound(175/(z-cz),.56,3)*size;dot(c,...v,r*3.4,col+'25');dot(c,...v,r*1.7,col+'60');dot(c,...v,r,col)
  };
  const sky=c.createLinearGradient(0,0,0,cy);
  (night?['#050a19','#0d2039','#334365','#b7847c']:day?['#28618f','#4e94c0','#a4d3ed','#dfe5db']:['#102542','#47577c','#ec9076','#ffe0aa']).forEach((col,i)=>sky.addColorStop([0,.46,.86,1][i],col));
  c.fillStyle=sky;c.fillRect(0,0,w,cy+1);
  if(!day)for(const [x,y,r] of stars)dot(c,w*x,y*cy*.6,r*.85,'#fff9');
  let sx=w*(.73+Math.sin(a.lat)*.06),sy=cy*(night?.49:day?.55:.83);
  const halo=c.createRadialGradient(sx,sy,2,sx,sy,h*.23);halo.addColorStop(0,night?'#eef6ff33':'#ffeea9aa');halo.addColorStop(1,'#ffba7900');c.fillStyle=halo;c.fillRect(0,0,w,cy);
  dot(c,sx,sy,h*.024,night?'#e5f0ff':'#fff6ca');
  if(typeof skyTexture!=='undefined'&&skyTexture.complete&&skyTexture.naturalWidth>0){
   const slice=Math.floor(skyTexture.naturalHeight/3),srcY=(day?1:night?2:0)*slice;
   c.drawImage(skyTexture,0,srcY+3,skyTexture.naturalWidth,slice-6,0,0,w,cy+2);
  }
  polygon(c,[[0,cy+1],...hills.map((k,i)=>[i*w/84,cy-h*(.029+.029*k)]),[w,cy+1]],day?'#839aa7':night?'#1b2940':'#795f6a');
  for(const [x,b,q,j] of towers){
   const height=(.01+b*.047)*h;const px=x*w-s.x*.03;
   c.fillStyle=day?'#596e7c':night?'#111e32':'#374051';c.fillRect(px,cy-height,w*.009*q+1,height+2);
   if(!day&&j>.51)dot(c,px,cy-height+2,.7,'#ffcb95');
  }
  c.fillStyle=day?'#587253':night?'#0c1920':'#343d39';c.fillRect(0,cy,w,h-cy);
  // Scanline texture mapping for devices without WebGL 2.
  if(typeof districtTexture!=='undefined'&&districtTexture.complete&&districtTexture.naturalWidth){
   c.save();c.globalAlpha=day?.84:night?.23:.61;
   const tile=1380,px=districtTexture.naturalWidth/tile;
   for(let y=Math.ceil(cy+12);y<h;y+=3){
    const depth=F*camY/(y-cy),width=F*tile/depth;
    if(width<.23*w)continue;
    const sy=(((-cz-depth)%tile+tile)%tile)*px;
    const stripHeight=Math.min(districtTexture.naturalHeight-sy,Math.max(.25,3*px*depth/(y-cy)));
    let left=(cx-(camX+tile*.5)*F/depth)%width;
    if(left>0)left-=width;
    for(;left<w;left+=width)c.drawImage(districtTexture,0,sy,districtTexture.naturalWidth,stripHeight,left,y,width+.5,3.25);
   }
   c.restore();
  }
  // Airport service roads and gridded streets with depth-dependent detail.
  for(let z=Math.floor(cz/95)*95;z<cz+3400;z+=95){
   const tone=Math.abs(z/95)%3;strip(-4800,4800,z,z+93,['#05081918','#b2a77d0d','#11192027'][tone]);
   strip(-4800,4800,z+90,z+95,'#14202e55');
   for(const k of [-1,1])for(let x=180;x<1500;x+=172){
    const u=x*k;strip(u,u+8,z,z+95,'#85919a2c');if(!day)light(u,.9,z+40,'#ffb967',.62)
   }
  }
  for(const [x,z,sz,b] of lots){
   if(z<cz+3||Math.abs(x-camX)>(z-cz)*.72+sz)continue;
   strip(x,x+sz,z,z+sz,b<.55?'#11182c5a':'#b5aa9630');
   if(b>.68&&!day)light(x+sz,.5,z,'#ffd596',.59)
  }
  for(let j=-2600;j<0;j+=45){
   for(const side of [-1,1]){
    const tx=side*(66+.06*Math.abs(j));
    strip(tx-8,tx+8,j,j+44,'#242a34');strip(tx,tx+.28,j,j+35,'#ffeeb4');
    if(!day){light(tx-3,.4,j,'#ffa95d',.8);light(tx+3,.4,j+9,'#ff8060',.65)}
   }
  }
  strip(-128,128,-70,a.length+90,day?'#627548':'#2c3434');
  for(const x of [-135,135]){
   strip(x-12,x+12,-32,a.length+30,'#313946');
   strip(x-.22,x+.22,-32,a.length+30,'#e9b439');
   for(let z=0;z<a.length;z+=42)light(x,.32,z,'#66bbff',.88);
   for(let z=220;z<a.length;z+=520)strip(Math.min(0,x),Math.max(0,x),z,z+21,'#353d46');
  }
  // Inset apron and terminal.
  strip(-345,-147,300,a.length-80,night?'#222937':'#60656a');
  const half=a.width/2;
  strip(-half-4,half+4,-32,a.length,'#1d232b');
  strip(-half,half,0,a.length,day?'#494e52':'#2a303a');
  for(let i=-1;i<=1;i+=2){
   strip(i*half-.26,i*half+.26,0,a.length,'#e8e4d9');
   for(let z=0;z<a.length;z+=32)light(i*(half+1),.2,z,'#fff3ce',1.16);
   for(let z=90;z<a.length;z+=64)strip(i*3-1.1,i*3+1.1,z,z+45,'#151a2238');
   for(let n=0;n<7;n++){const x=i*(2.4+n*(half-4)/7);strip(x-.85,x+.85,5,38,'#d9dddc')}
   for(let z=170;z<=920;z+=150)strip(i*14-1.7,i*14+1.7,z,z+24,'#dadbd8');
   strip(i*10-3,i*10+3,278,325,'#f8f4e7');
   for(let z=-700;z<0;z+=28)light(i*2,.5,z,'#fff4d6',1.04)
  }
  for(let z=120;z<a.length-70;z+=55){strip(-.55,.55,z,z+28,'#fafaf4');light(0,.06,z,'#f5faff',.66)}
  for(let x=-half;x<=half;x+=2.5){light(x,.1,0,'#69ffbd');light(x,.1,a.length,'#ff5e4c')}
  for(let z=-680;z<0;z+=140)for(let x=-11;x<=11;x+=2.2)light(x,.4,z,'#ffdbad',1.05);
  const nums=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111'];
  for(let n=0;n<2;n++)for(let i=0;i<15;i++)if(nums[+a.runway[n]][i]==='1'){
   const x=(n*4+i%3-3.5)*2.2,z=86-6*Math.floor(i/3);strip(x,x+2.22,z,z+6.05,'#f3f4ea')
  }
  const stop=target(a);strip(-half,half,stop-10,stop+10,'#ff932348');strip(-half,half,stop-1,stop+1,'#ffaf46');
  for(let x=-half;x<half;x+=3)light(x,.15,stop,'#ffb74d');
  const faceColors=night?['#131e30','#1c2536','#151e2f']:day?['#95a0a5','#8d9394','#98938c']:['#343746','#464554','#3b4049'];
  function block(x,z,ht,b,n,glow){
   if(z<=cz+4||z>cz+4300||Math.abs(x-camX)>w/F*(z-cz+b)*.6+b)return;
   const l=x-b/2,r=x+b/2,back=z+b,x0=x>camX?l:r;
   poly([[x0,0,z],[x0,ht,z],[x0,ht,back],[x0,0,back]],day?'#737f89':'#202937');
   poly([[l,ht,z],[l,ht,back],[r,ht,back],[r,ht,z]],day?'#bdbab9':night?'#243046':'#906f65');
   poly([[l,0,z],[l,ht,z],[r,ht,z],[r,0,z]],faceColors[n]);
   if(glow&&z-cz<2300){
    for(let f=4;f<ht;f+=8){
     const v=P(l+b*.12,f,z),u=P(r-b*.12,f,z);
     if(v&&u){
      const color=day?'#40556477':f%3===0?'#f9b863c9':'#839aab84';
      if(u[0]-v[0]>9){c.setLineDash([Math.max(1,(u[0]-v[0])/9),Math.max(1,(u[0]-v[0])/14)])}
      line(c,...v,...u,color,bound(F*1.6/(z-cz),.7,5));c.setLineDash([])
     }
    }
    if(ht>50)light(x,ht+1,z,'#ff7760',.8)
   }
  }
  for(const b of blocks)block(b.x,b.z,b.h,b.size,b.n,b.glow);
  for(let z=a.length-230;z>360;z-=108)block(-255,z,20,101,1,true);
  block(197,940,56,15,1,true);block(197,937,60,22,0,true);
  const fog=c.createLinearGradient(0,cy-h*.045,0,cy+Math.max(20,h*.13));fog.addColorStop(0,'#9fa6b800');
  fog.addColorStop(.26,day?'#dde4ee6b':night?'#58456970':'#efb49845');fog.addColorStop(1,'#9fa6b800');c.fillStyle=fog;c.fillRect(0,cy-h*.045,w,h*.19);
  if(!s.touch&&guide){
   for(let i=GATES.length-1;i>=s.gates.length;i--){
    const z=GATES[i];if(z-s.z<5)continue;
    const y=pathHeight(z)+2.8;
    const pts=[[-26,y+10,z],[26,y+10,z],[26,y-10,z],[-26,y-10,z]].map(k=>P(...k));
    polygon(c,pts,'#68f6ff08',i===s.gates.length?'#8dfff0ce':'#66e5dd70',2);
    for(let k=0;k<4;k++)if(pts[k])dot(c,...pts[k],2.7,'#abffef');
   }
  }
  if(!view){
   if(s.h<68){c.globalAlpha=.45*(1-s.h/68);poly([[ax-18,0,az-4],[ax,0,az+5],[ax+18,0,az-4],[ax,0,az-2],[ax,0,az-17]],'#050c15');c.globalAlpha=1}
   drawJet(c,P,s,ax,ay,az,bank,yaw,day,aircraftFor(a));
  }else{
   const px=cx+Math.sin(yaw)*F,py=cy-bound(s.vs/s.gs,-.12,.12)*F;
   c.save();c.translate(px,py);c.rotate(bank);line(c,-54,0,-13,0,'#fff',2);line(c,13,0,54,0,'#fff',2);dot(c,0,0,3,'#ff8849');c.restore();
  }
  if(guide&&!s.touch){
   let p=P(0,pathHeight(s.z+300)+3,s.z+300);
   if(p){const [x,y]=p;line(c,x-10,y,x+10,y,'#86ffe7',1.5);line(c,x,y-10,x,y+10,'#86ffe7',1.5)}
  }
 };
}

function drawJet(c,P,s,x,y,z,roll,yaw,day,type){
 const pitch=RAD*(s.touch?0:2.2+s.stick*5);
 function point([u,v,w]){
  const r=u*Math.cos(roll)+v*Math.sin(roll),h=v*Math.cos(roll)-u*Math.sin(roll);
  return P(x+r*Math.cos(yaw)+w*Math.sin(yaw),y+h+w*Math.sin(pitch),z+w*Math.cos(yaw)-r*Math.sin(yaw))
 }
 const face=(pts,col,border)=>polygon(c,pts.map(point),col,border,.72);
 const silver=day?'#eef3f6':'#c2cbd4';
 function tube(x0,y0,sections,cols){
  const n=16;
  const ring=([l,r],i)=>[x0+r*Math.cos(i*2*Math.PI/n),y0+r*Math.sin(i*2*Math.PI/n),l];
  for(let j=1;j<sections.length;j++){
   const a=sections[j-1],b=sections[j];
   for(let i=0;i<n;i++){
    const vs=[ring(a,i),ring(a,i+1),ring(b,i+1),ring(b,i)].map(point);
    const [A,B,C]=vs;
    if((B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0])<0)polygon(c,vs,cols[i],cols[i],.6)
   }
  }
 }
 const metal=['#8999ac','#afbdce','#e7eaf1','#feefe0','#fffff2','#e5e9ed','#b1bdd0','#7c889a','#516072','#394457','#263040','#192335','#1b2430','#293240','#35475e','#5d6b81'];
 for(const side of [-1,1]){
  const wing=(points,col,b)=>face(points.map(([u,v,w])=>[u*side,v,w]),col,b);
  if(type.engines===1){
   wing([[0,1.9,4],[18,2,4],[18,2,-2],[0,1.9,-2]],silver,'#677789');
   wing([[1,-1,2],[10,2,2],[10,2,1.5],[1,-1,1.5]],silver);
   wing([[1,-.6,1],[3,-2.8,1],[3,-2.8,.3],[1,-.6,.3]],'#384756');
   continue
  }
  if(type.engines===4)tube(side*11,-1.15,[[.6,1],[-2,1.11],[-4,.82]],metal);
  tube(side*5.5,-1.55,[[5.7,1.13],[5,1.26],[2.4,1.23],[.7,1]],metal);
  const eng=point([side*5.5,-1.55,.63]),rad=Math.abs(point([side*5.5,-.55,.63])[1]-eng[1]);dot(c,...eng,rad,'#738294');dot(c,...eng,rad*.88,'#172436');dot(c,...eng,rad*.52,'#303d50');dot(c,...eng,rad*.29,'#101923');
  wing([[.5,.1,5],[6,.15,2.6],[17.8,1,-6.4],[17.8,.9,-8],[6,-.5,-3],[.6,-.4,-3.2]],silver,'#677789');
  wing([[1,-.25,-1.3],[7,-.06,-1.5],[17,.87,-7.6],[7,-.7,-4],[1,-.8,-3.8]],'#7f90a4','#415068');
  wing([[1,-.6,-2.4],[7,-.5,-3],[12,.05,-5.4],[6,-.85,-4.25],[1,-1,-4]],'#afbac8','#566076');
  wing([[17.6,1,-6.4],[18.8,3.15,-7.5],[18.95,3.1,-8.4],[17.6,.9,-8]],'#ff672d','#bf4d21');
  for(const d of [5.5,9,13]){
   const v=(d-7)*.12;wing([[d,v,-2.6],[d+.24,v,-3],[d+.11,v-.35,-5-d*.14],[d-.13,v-.21,-4.5]],'#65748a')
  }
  wing([[2,-.5,-1],[2.2,-.5,-1],[2.2,-2.6,-1],[2,-2.6,-1]],'#364152');
  for(const u of [1.9,2.36])wing([[u,-2,-.8],[u+.34,-2,-.8],[u+.34,-2.85,-1.4],[u,-2.85,-1.4]],'#111726');
  const at=point([side*17.7,1,-7]),color=side===1?'#6affad':'#ff514d';dot(c,...at,6,color+'44');dot(c,...at,2,color);
 }
 tube(0,0,[[18,.18],[16,1.4],[12,1.83],[0,1.9],[-9,1.8],[-13,1.36],[-17,.52]],metal);
 for(const side of [-1,1]){
  const pts=[[0,.32,-11],[6.6,.9,-16.3],[6.6,.8,-17.6],[0,.3,-15.3]].map(([u,v,w])=>[u*side,v,w]);face(pts,'#e0e5ed','#57667b')
 }
 const fin=[[-.16,1,-7],[0,7.1,-14.5],[.2,7,-17.3],[.43,.76,-16.7],[-.45,.8,-16.7],[-.16,1,-7]];
 face([fin[0],fin[1],fin[2],fin[3]],'#ec5a25','#ff9d64');
 face([fin[0],fin[1],fin[2],fin[4]],'#c54619','#c44721');
 face([fin[4],fin[2],fin[3]],'#ff763f','#f56a2d');
 face([[-.2,4.9,-11.2],[.06,5.57,-12.1],[.24,3.2,-16.95],[-.3,2.9,-16.95]],'#fff2df');
 const rear=point([0,0,-17.2]);dot(c,...rear,3,'#ffffff');
 if(s.t%39<4){const st=point([0,2,-4]);dot(c,...st,9,'#ff391755');dot(c,...st,3,'#ff5633')}
}
