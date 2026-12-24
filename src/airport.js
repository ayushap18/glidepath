// Static scenery is built once per approach. All airport dimensions come from the daily record.
function flightWorld(a){
 const sky=flightMesh(),ground=flightMesh(),city=flightMesh(),lamps=flightMesh(),gates=flightMesh(),beacons=flightMesh();
 const random=seedRand(Math.round(18000+100*a.lat+a.lon*197)),up=[0,1,0],none=[0,0,0];
 // The upper and lower hemispheres use the same full-screen triangle.
 for(const p of [[-1,-1,0],[3,-1,0],[-1,3,0]]){
  sky.vertex(p,up,none,0);ground.vertex(p,up,none,0);
 }
 const light=(x,y,z,rgb,size=1,type=0)=>lamps.vertex([x,y,z],[size,0,0],rgb,type);
 const warm=[1,.71,.37],cool=[.72,.88,1],red=[1,.06,.015],green=[.06,1,.54];
 const {box,quad}=city;
 const L=a.length,B=a.width/2;
 const {sea,sand,hub}=landscape(a);
 const water=(x,z)=>sea&&(x*sea>540||z< -175&&x*sea> -250);
 // Group homes and towers into irregular neighbourhoods outside the approach corridor.
 for(let i=0;i<1180;i++){
  const z=-3050+random()*(L+6050),clear=z< -160?105+Math.max(0,470+z)*.42:500;
  const x=(random()<.5?-1:1)*(clear+random()**1.65*3090);
  if(water(x,z))continue;
  const high=random()>.85,base=high?25+random()**2*94:6+random()**3*22;
  const w=11+random()*22,d=13+random()*26,shade=random();
  const tint=high&&random()>.4?[.42,.55,.63]:[.53+shade*.34,.525+shade*.29,.504+shade*.24];
  const n=1+Math.floor(random()*5);
  for(let j=0;j<n;j++){
   const X=x+Math.floor(j/2)*(w+7)*Math.sign(x),Z=z+(j%2)*(d+11);
   const h=Math.min(base*(.68+random()*.59),Math.abs(X)*.21);
   box(X,h/2,Z,w,h,d,tint,1,true);
   if(h>20){
    box(X+w*.15,h+1.5,Z,w*.52,3,d*.61,tint,0,true);
    if(h>48)light(X,h+3.5,Z,red,.62,1);
   }
   if(Math.abs(X)<1350)light(X+w*.55,.7,Z-d*.58,warm,.64);
  }
 }
 // Roadside lamps trace the highways on the approach.
 for(let k=-3;k<=3;k++)for(let z=-2800;z< -180;z+=27){
  const x=k*151-52+104*Math.sin(z*.0025+k);
  if(water(x,z))continue;
  light(x,7,z,warm,.61);
  if(z%4===0)light(x+9,.9,z,red,.55);
 }
 // Apron, concourses, jet bridges, hangars and control tower.
 const concrete=[.70,.72,.77],glass=sand?[.48,.37,.24]:hub?[.08,.33,.42]:[.2,.37,.5],steel=[.36,.41,.46];
 for(const side of [-1,1]){
  for(let j=0;j<7;j++){
   const z=L*(.07+j*.129),x=side*365;
   if(j%3===2){
    box(x,10,z,110,20,116,concrete,0,true);
    box(x-54*side,8,z,3,16,92,steel,2,true);
    box(x,20,z,113,1.4,119,steel);
   }else{
    box(x,6,z,95,12,235,concrete,0,true);
    box(x,14,z,99,11,238,glass,2);
    box(x,20,z,106,2,247,concrete);
    for(let k=-2;k<3;k++){
     const Z=z+46*k;
     box(x-side*62,5,Z,34,4.5,7,foilColor(k),0);
     box(x-side*80,5,Z,8,5,11,steel,2);
     box(x-side*93,11,Z+16,.58,22,.58,steel);
     light(x-side*93,22,Z+16,[1,.89,.68],1.45);
    }
   }
  }
  function foilColor(i){return i%2?concrete:steel}
 }
 apronLife(a,city,light,random);
 const tower=hub?-293:295;
 box(tower,35,270,13,70,13,concrete,0,true);box(tower,56,270,17,10,17,steel,2);
 box(tower,69,270,25,4,25,concrete);box(tower,75,270,27,8,27,glass,2);
 box(tower,79,270,29,1.6,29,steel);box(tower,86,270,.55,14,.55,concrete);
 light(tower,93,270,red,1.5,1);
 // Runway number and optional L, C or R suffix. Decals use the runway material.
 const glyphs={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgecd',7:'abc',8:'abcdefg',9:'abfgcd',L:'fed',C:'afed',R:'abfeg'};
 const bars={a:[0,1,1,.17],b:[.41,.5,.18,1],c:[.41,-.5,.18,1],d:[0,-1,1,.17],e:[-.41,-.5,.18,1],f:[-.41,.5,.18,1],g:[0,0,1,.17]};
 const scale=Math.min(1.1,B/22);
 for(let i=0;i<a.runway.length;i++){
  const ch=a.runway[i],cx=i===2?0:((i-.5)*13-(ch==='1'?4:0))*scale,cz=i===2?111:78;
  const mark=(u,v)=>[cx+u*9*scale,.022,cz+v*13];
  for(const b of glyphs[ch]){
   const [x,z,w,h]=bars[b];quad(mark(x-w/2,z-h/2),mark(x-w/2,z+h/2),mark(x+w/2,z+h/2),mark(x+w/2,z-h/2),concrete,3);
  }
  if(ch==='R')quad(mark(-.13,0),mark(.1,0),mark(.55,-1.06),mark(.32,-1.06),concrete,3);
 }
 for(let z=0;z<L;z+=30){
  for(const side of [-1,1]){
   if(z%60===0)light(side*(B+1.7),.36,z,z>L-580?warm:cool,1.05);
   light(side*181,.24,z,[.12,.44,1],.68);
  }
  light(0,.045,z,z>L-300?red:cool,.76);
 }
 for(let x=-B;x<=B;x+=3){light(x,.19,0,green,1.13);light(x,.12,L,red)}
 for(let z=-30;z>=-810;z-=30){
  const n=z%150===0?6:1;
  for(let i=-n;i<=n;i++)light(i*2.5,1.6,z,warm,.95,2);
  if(z>=-270)for(const side of [-1,1])light(side*12,1.6,z,red,.8);
 }
 for(let i=0;i<4;i++){
  const x=-B-14-i*6.5;box(x,.47,265,2,.94,1.2,concrete);
  light(x,1.08,264.2,cool,1.75,3+i);
 }
 // Wind sleeves pivot around the masts in the vertex shader.
 for(const z of [125,1125]){
  box(B+22,4,z,.19,8,.19,cool);
  light(B+22,8.5,z,red,1.1);
  for(let j=0;j<5;j++)city.lathe(B+22,8,[[z+j,.78-j*.094],[z+j+1,.78-(j+1)*.094]],j%2?cool:[1,.19,.015],12,16)
 }
 // Four-corner flight director frames. Transparency increases on passage.
 for(const z of GATES){
  const y=pathHeight(z)+4,teal=[.25,1,.87];
  for(const side of [-1,1]){
   gates.box(26*side,y,z,.62,20,.1,teal);
   gates.box(0,y+10*side,z,52,.56,.1,teal);
   for(const hand of [-1,1]){
    gates.box(22*side,y+10*hand,z,8,1.45,.15,teal,1);
    gates.box(26*side,y+7.8*hand,z,1.46,4.66,.15,teal,1);
   }
  }
 }
 for(const side of [-1,1]){
  beacons.vertex([side*17.67,1.02,-6.93],[1.12,0,0],side===1?green:red,0);
  beacons.vertex([side*17.7,1.06,-6.97],[1.8,0,0],cool,1);
 }
 beacons.vertex([0,2.10,1],[1.3,0,0],red,2);
 beacons.vertex([0,1.27,-19.04],[.79,0,0],cool,0);
 return [sky.done(),ground.done(),city.done(),lamps.done(),gates.done(),airliner(a),beacons.done(),windshieldMesh(a)]
}

// Scenic interpretations, not surveyed airport layouts. Signed side of the coast
// is relative to the selected final approach, not map north.
function landscape(a){
 const inGroup=list=>list.split(' ').includes(a.iata);
 const sea=inGroup('SYD SIN HND HKG BOM ICN GOI MAA PTY')?1:inGroup('FCO LIM MNL LIS IST TPE COK')?-1:0;
 const sand=inGroup('CAI DOH DXB LIM');
 const ridge=inGroup('HKG ZRH DEN MEX SCL NBO ATH LIS TPE BLR HYD GOI')?1:0;
 const hub=inGroup('DXB SIN HND HKG ICN CDG DOH KUL');
 return {sea,sand,ridge,hub}
}

function apronLife(a,city,light,random){
 const {box,quad,lathe}=city,{hub,ridge,sand,sea}=landscape(a);
 const pearl=[.93,.95,.98],blue=[.06,.25,.49],rubber=[.08,.09,.11],amber=[1,.49,.07];
 // The two taxi lanes and service road never intersect the runway.
 for(const side of [-1,1]){
  const x=182*side,id=side>0?13:14;
  const point=(u,v,w)=>[x+side*u,v,side*w];
  lathe(x,4,[[ -19,.18,1],[-13,1.6],[-8,1.93],[11,1.93],[15,1.66],[17,.95,-.4],[18,.1,-.65]].map(([z,r,h])=>[side*z,r,h]),pearl,id,12);
  for(const sign of [-1,1]){
   quad(point(sign,3,4),point(sign*17,4,-5),point(sign*17,4,-7),point(sign,3,-3),pearl,id);
   quad(point(sign,5,-12),point(sign*6,6,-16),point(sign*6,6,-18),point(sign,5,-16),pearl,id);
   lathe(x+sign*6,1.7,[[-1,1],[2.5,1],[3,.85]],pearl,id,10);
   box(x+sign*3,1,-side*2,.65,2,1.6,rubber,id);
   box(x+sign*1.85,4.4,0,.19,.48,23,blue,id);
  }
  quad(point(0,5,-11),point(0,12,-17),point(0,12,-19),point(0,5,-18),side>0?blue:amber,id);
  box(x,.98,side*13,.4,2,.65,rubber,id);
  for(let j=0;j<6;j++){
   const road=side*231,z=j*270,k=side>0?15:16;
   box(road,1.5,z,2.8,2.3,7,pearl,k);
   box(road,2,z+side*4,2.7,1.6,2,blue,k);
   box(road,3,z+side*4,1,.42,.65,amber,k);
   for(const u of [-1,1])for(const w of [-2,2])box(road+u*1.2,.52,z+w,.55,1,1,rubber,k);
  }
 }
 // Ribbed concourse roofs and glass observation galleries.
 for(const side of [-1,1])for(let i=0;i<7;i++){
  if(i%3===2)continue;
  const z=a.length*(.07+i*.129),x=side*365,spacing=hub?12:24;
  for(let d=-108;d<=108;d+=spacing){
   const rise=hub?7+5*Math.cos(d*.056):3;
   for(const dir of [-1,1]){
    quad([x,21+rise,z+d],[x+dir*55,21,z+d],[x+dir*55,21,z+d+spacing-1],[x,21+rise,z+d+spacing-1],sand?[.94,.8,.56]:pearl);
   }
  }
 }
 // Regional skyline silhouettes beyond the approach corridor.
 if(hub||a.iata==='KUL'){
  const x=sea? -sea*760:790;
  for(let j=0;j<9;j++){
   const h=(a.iata==='DXB'?560:295)*(j===4?1:.19+random()*.4),u=x+67*(j-4);
   for(let n=0;n<5;n++)box(u,(n+.5)*h/5,2350,50-n*9,h/5,50-n*8,blue,2);
   box(u,h+13,2350,1,26,1,pearl);light(u,h+26,2350,[1,.1,.04],1.3,1);
  }
 }
 if(ridge){
  for(let layer=0;layer<2;layer++){
   const ring=[];
   for(let i=0;i<=160;i++){
    const r=4400+layer*1100+random()*280,theta=i*.03927;
    const h=(240+layer*240+random()*190+170*Math.sin(theta*7+a.lon))*(1-.7*Math.max(0,-Math.cos(theta)));
    ring.push([Math.sin(theta)*r,h,Math.cos(theta)*r+600]);
    if(i){
     const p=ring[i-1],q=ring[i];
     quad([p[0],0,p[2]],p,q,[q[0],0,q[2]],layer?[.46,.52,.59]:[.23,.32,.29]);
    }
   }
  }
 }
}
