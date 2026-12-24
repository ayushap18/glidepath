// Right, up, forward, in metres. All surfaces, including the flight controls,
// live in aircraft coordinates until the attitude is applied by the vertex shader.
function flightMesh(){
 const buffer=[];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]);
 function normal(a,b,c){
  const [x,y,z]=sub(b,a),[u,v,w]=sub(c,a);
  const n=[y*w-z*v,z*u-x*w,x*v-y*u],m=Math.hypot(...n)||1;
  return n.map(f=>f/m);
 }
 function vertex(p,n,color,id){buffer.push(...p,...n,...color,id)}
 function quad(a,b,c,d,color,id=0,normals=null){
  const n=normals||Array(4).fill(normal(a,b,c));
  vertex(a,n[0],color,id);vertex(b,n[1],color,id);vertex(c,n[2],color,id);
  vertex(c,n[2],color,id);vertex(d,n[3],color,id);vertex(a,n[0],color,id);
 }
 function box(x,y,z,w,h,l,color,id=0,roofOnly=false){
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]],ring=side=>corners.map(([i,j])=>[x+w*i/2,y+side*h/2,z+l*j/2]);
  const top=ring(1),bottom=ring(-1);
  quad(...top,color,id);
  if(!roofOnly)quad(...bottom,color,id,Array(4).fill([0,-1,0]));
  for(let i=0;i<4;i++){
   const j=(i+1)%4;quad(bottom[i],bottom[j],top[j],top[i],color,id);
  }
 }
 // Each cross section is [lengthwise coordinate, radius, optional vertical shift].
 // Blend adjacent slopes to round seams without smoothing across part boundaries.
 function lathe(x,y,sections,color,id=0,count=32,axle=false){
  const rings=sections.map(([z,r,h=0],i)=>{
   const [l,rl,hl=0]=sections[Math.max(0,i-1)],[u,ru,hu=0]=sections[Math.min(i+1,sections.length-1)];
   return Array.from({length:count},(_,j)=>{
    const a=j*2*Math.PI/count,c=Math.cos(a),s=Math.sin(a);
    const p=[x+r*c,y+h+r*s,z],slope=(rl-ru+s*(hl-hu))/(u-l||.0001);
    const n=[c,s,slope].map(t=>t/Math.hypot(1,slope));
    return axle?[p.reverse(),n.reverse()]:[p,n];
   })
  });
  for(let i=1;i<rings.length;i++)for(let k=0;k<count;k++){
   const j=(k+1)%count,A=rings[i-1],B=rings[i],verts=[A[k],A[j],B[j],B[k]];
   quad(...verts.map(v=>v[0]),color,id,verts.map(v=>v[1]));
  }
 }
 return {vertex,quad,box,lathe,done:()=>new Float32Array(buffer)}
}
function airliner(a){
 const type=aircraftFor(a);
 if(type.engines===1)return trainerMesh();
 const m=flightMesh(),{box,lathe,quad}=m;
 const white=[.945,.96,.982],foil=[.71,.77,.82],titanium=[.38,.425,.475],
   rubber=[.083,.09,.102],black=[.018,.025,.036],ink=[.044,.10,.19],orange=[1,.278,.065];
 // Aft cone, pressure cabin and contoured nose.
 lathe(0,0,[[-19.3,.254,.93],[-18.96,.39,.91],[-18.1,.59,.84],[-16.3,.94,.65],
  [-14,1.36,.42],[-11.9,1.70,.20],[-10.4,1.9,.07],[-8.65,1.99],[10.8,1.99],
  [12.7,1.96],[13.9,1.88,-.035],[15,1.74,-.13],[15.65,1.57,-.225],
  [16.25,1.36,-.34],[17,1.16,-.40],[17.64,.934,-.43],[18.13,.665,-.45],[18.42,.335,-.47],[18.51,.01,-.47]],white,1,64);
 lathe(0,.93,[[-19.41,.214],[-19.3,.26]],titanium,6);
 lathe(0,.93,[[-19.42,0],[-19.415,.192]],black);
 lathe(0,-1.16,[[-6.4,.61],[-4.1,1.04],[-.4,1.2],[2.7,1.03],[4,.75]],ink);
 if(type.engines===4){
  const aft=type.code==='B747'?2:-11;
  lathe(0,1.18,[[aft-2,.35],[aft,1.25],[aft+2,1.51],[11.8,1.51],[14.2,1.24],[16,.4]],white,22,36)
 }
 // A tapered vertical stabilizer. The rudder, inlay and emblem are in fin coordinates.
 const fin=[[-18.26,-7.8,1.45,.24],[-18.39,-10.88,2.28,.24],[-18.55,-11.9,2.85,.215],
  [-18.95,-16.12,8.08,.09],[-18.93,-16.32,8.22,.064]];
 for(let i=1;i<fin.length;i++){
  const A=fin[i-1],B=fin[i],ring=([aft,fwd,h,r])=>[[0,h,aft],[r,h,aft+.55],[r,h,fwd-.6],[r*.7,h,fwd-.16],[0,h,fwd],[-r*.7,h,fwd-.16],[-r,h,fwd-.6],[-r,h,aft+.55]];
  const lo=ring(A),hi=ring(B);
  for(let k=0;k<lo.length;k++){const j=(k+1)%lo.length;quad(lo[k],lo[j],hi[j],hi[k],orange,2)}
  if(i===fin.length-1)quad(hi[1],hi[2],hi[6],hi[7],orange,2);
 }
 // Loft each wing from root to tip. Slats and extended flaps are distinct surfaces.
 for(const side of [-1,1]){
  const wing=(x,front,chord,h,t)=>[[0,0],[.05,.61],[.26,1],[.68,.36],[.82,-.04],[1,-.19],
   [1,-.29],[.72,-.49],[.23,-.79],[.05,-.48]].map(([u,v])=>[x*side,h+t*v,front-chord*u]);
  function foilPart(stations,tail=false){
   const shapes=stations.map(s=>wing(...s));
   for(let i=1;i<shapes.length;i++){
    const a=shapes[i-1],b=shapes[i];
    for(let k=0;k<a.length;k++){
     const j=(k+1)%a.length;
     quad(a[k],a[j],b[j],b[k],k===0||k===9?foil:k===5?titanium:k>=6?foil:white,tail?4:3);
    }
   }
  }
  foilPart([[1.08,4.7,9.15,-.77,.72],[2.4,3.79,8.38,-.71,.6],[6.1,1.82,6.42,-.41,.42],
   [9.4,.04,5.58,-.16,.33],[14,-2.3,4.12,.29,.215],[16.6,-3.69,3.08,.62,.135],[17.52,-4.24,2.62,.84,.08]]);
  foilPart([[.15,-12.22,4.96,1.01,.29],[2.4,-13.61,3.98,1.36,.25],[6.86,-16.44,1.74,2.19,.10],[7.3,-16.92,1.39,2.28,.07]],true);
  // Six independently hinged spoiler panels per wing. The aft edge lifts
  // during rollout, at a rate driven by distance from the touchdown point.
  const spoilerLine=[[2.55,-.44,-1.91],[4.21,-.363,-2.055],[5.95,-.26,-2.23],
   [7.48,-.17,-2.72],[9.21,-.063,-3.41],[11.33,.08,-4.11],[13.44,.293,-4.9]];
  for(let j=1;j<spoilerLine.length;j++){
   const pair=([x,h,z],d)=>[[side*(x+d),h,z],[side*(x+d),h-.12,z-1.37+x*.048]];
   const [a,b]=pair(spoilerLine[j-1],.026),[c,d]=pair(spoilerLine[j],-.026);
   quad(a,b,d,c,foil,9,[[0,1,0],[0,1,1],[0,1,1],[0,1,0]]);
  }
  const flap=[[2.18,-4.31,-.80,1.85],[6,-4.36,-.49,1.55],[9.27,-5.29,-.21,1.21],[13.58,-6.17,.22,.80]];
  for(let i=1;i<flap.length;i++){
   function panel([x,z,y,l],delta){return [[side*(x+delta),y,z],[side*(x+delta),y-l*.44,z-l],[side*(x+delta),y-l*.44-.08,z-l],[side*(x+delta),y-.16,z]]}
   const a=panel(flap[i-1],.033),b=panel(flap[i],-.033);
   for(let k=0;k<4;k++){const j=(k+1)%4;quad(a[k],a[j],b[j],b[k],k===0?foil:titanium,5)}
  }
  for(const [x,z,h] of [[3.52,-5.85,-1.24],[7.65,-5.94,-.91],[11.9,-6.62,-.34]]){
   lathe(x*side,h,[[z-.62,.035],[z-.21,.135],[z+.42,.195],[z+1.6,.18],[z+2.3,.05]],white,0,12)
  }
  const tip=[[17.32,.77,-4.14,-6.85],[17.63,.97,-4.37,-6.9],[17.88,1.42,-4.76,-6.98],[18.44,3.03,-6.03,-7.29],[18.49,3.11,-6.17,-7.3]];
  if(type.code==='B777')quad([side*17.32,.77,-4.14],[side*17.32,.77,-6.85],[side*18.85,1,-7],[side*18.85,1,-6],white);
  if(type.code==='B738')quad([side*17.32,.77,-4.14],[side*17.32,.77,-6.85],[side*18.5,-.6,-7],[side*18.5,-.6,-6],orange,7);
  for(let i=1;type.code!=='B777'&&i<tip.length;i++){
   const edge=([x,h,f,b])=>[[side*x,h,b],[side*x,h,f]];
   const [a,b]=edge(tip[i-1]),[c,d]=edge(tip[i]);quad(a,b,d,c,orange,7);
  }
  // Bypass nacelles, polished lips, shadowed exhausts and inner turbine cones.
  const ex=side*5.97,ey=-1.81;
  lathe(ex,-.94,[[-2.82,.07],[-1.5,.28],[1.8,.36],[3.96,.18],[4.24,.02]],foil,0,20);
  lathe(ex,ey,[[-1.86,.89],[-1.32,1.11],[-.2,1.28],[1.72,1.36],[2.91,1.32],[3.04,1.3]],white,8,44);
  lathe(ex,ey,[[3.04,1.3],[3.19,1.27],[3.24,1.16]],foil,6,44);
  lathe(ex,ey,[[-1.94,.91],[-1.86,.90]],foil,6,44);
  lathe(ex,ey,[[-1.91,0],[-1.93,.86]],black);
  lathe(ex,ey,[[-2.69,.53],[-2.37,.6],[-1.91,.71]],titanium,6);
  lathe(ex,ey,[[-2.71,0],[-2.7,.49]],black);
  lathe(ex,ey,[[-3.03,.042],[-2.69,.28]],titanium,6);
  if(type.engines===4){
   const outer=side*11.3;
   box(outer,-.51,-1.37,.34,1.57,3.5,foil);
   lathe(outer,-1.43,[[-4.5,.59],[-3.5,.94],[-1.3,1.14],[.5,1.1]],white,8,36);
   lathe(outer,-1.43,[[.5,1.1],[.68,1.03],[.7,.94]],foil,6,36);
   lathe(outer,-1.43,[[.69,.94],[.67,.01]],black,0,36)
  }
  // Main gear oleos, braces and paired tyres with inset metal hubs.
  const gx=side*3.65;
  box(gx,-2.08,-1.6,.245,2.85,.31,foil,6);
  quad([gx,-3.41,-1.72],[gx,-3.15,-1.72],[side*1.64,-1,-1.72],[side*1.32,-1,-1.72],titanium);
  box(gx,-2.63,-1.6,.31,.26,.37,titanium);
  box(gx+.25*side,-1.69,-1.61,.07,1.37,.84,white);
  function tyre(x,y,z,r){
   const ring=(s,col,id=0)=>lathe(z,y,s.map(([u,v])=>[x+r*u,r*v]),col,id,24,true);
   ring([[-.37,.47],[-.36,.77],[-.28,.96],[-.19,1],[.19,1],[.28,.96],[.36,.77],[.37,.47]],rubber);
   ring([[-.375,.01],[-.37,.51],[.37,.51],[.375,.01]],foil,6);
  }
  for(const d of [-.27,.27])tyre(gx+d,-3.43,-1.63,.57);
  if(type.scale[2]>1.5){
   box(gx,-3.37,-1.63,.35,.24,2.42,titanium);
   for(const dz of [-1.18,1.18])for(const d of [-.27,.27])tyre(gx+d,-3.43,-1.63+dz,.57)
  }
  tyre(side*.159,-3.62,12.92,.38);
 }
 box(0,-2.58,12.92,.20,2.17,.2,foil);
 box(0,-2.34,13.26,.58,.86,.09,white);
 return m.done()
}

// Pilot-space windscreen. Frame coordinates are given on a reference lens at z=1.
// Rubber seals, aluminium struts and the glareshield have separate depth profiles.
function windshieldMesh(a){
 const f=aircraftFor(a);
 const m=flightMesh(),black=[.052,.069,.088],coal=[.089,.116,.146],slate=[.225,.267,.31],silver=[.42,.463,.51];
 const pt=(x,y,z)=>[x*z,y*z,z];
 const patch=(a,b,c,d,color)=>m.quad(pt(...a),pt(...b),pt(...c),pt(...d),color);
 for(const k of [-1,1]){
  const strip=(x,u,d,depth,col)=>{
   const pos=(t,r,z)=>[k*(x+(u-x)*t+r),1.12-2.22*t,z+.56*t];
   patch(pos(0,0,depth),pos(0,d,depth-.03),pos(1,d,depth-.03),pos(1,0,depth),col)
  };
  const post=f.code.startsWith('A')?.014:f.engines===1?0:.026;
  if(post)strip(0,0,post,.64,black);
  if(f.engines===1)strip(.53,.89,.044,.65,coal);
  if(f.engines===4)patch([0,1,.6],[k*.85,1,.6],[k*.85,.65,.61],[0,.78,.61],slate);
  // Outer frame, gasket, bevel, inner lip and trim.
  strip(.676,.89,.151,.772,black);
  strip(.691,.907,.127,.731,slate);
  strip(.713,.926,.099,.694,coal);
  strip(.783,.996,.022,.683,black);
  strip(.69,.906,.005,.69,silver);
  for(let j=0;j<6;j++){
   const y=.785-j*.29,x=.748+.21*(1.12-y)/2.22,z=.646+.56*(1.12-y)/2.22;
   for(const [r,col] of [[.0078,slate],[.0041,black]]){
    patch([k*(x-r),y-r*2,z],[k*(x+r),y-r*2,z],[k*(x+r),y+r*2,z],[k*(x-r),y+r*2,z],col)
   }
  }
  patch([0,1.25,.56],[1.3*k,1.25,.55],[1.3*k,.71,.68],[0,.89,.72],coal);
  patch([0,.89,.72],[1.3*k,.71,.68],[1.3*k,.676,.71],[0,.855,.75],black);
  patch([0,-.768,1.36],[1.3*k,-.626,1.22],[1.3*k,-1.21,.98],[0,-1.2,.99],slate);
  patch([0,-.779,1.23],[1.3*k,-.638,1.12],[1.3*k,-1.21,.94],[0,-1.2,.95],black);
  patch([0,-.82,1.1],[1.21*k,-.76,1.07],[1.21*k,-.936,.61],[0,-.918,.63],coal);
  patch([0,-.918,.63],[1.21*k,-.936,.61],[1.21*k,-1.4,.59],[0,-1.4,.61],black);
  for(let i=0;i<16;i++){
   const x=.48+i*.018,y=-.862+x*.037;
   patch([x*k,y,.79],[(x+.009)*k,y,.79],[(x+.013)*k,y-.059,.76],[(x+.004)*k,y-.059,.76],black)
  }
 }
 return m.done()
}

// High wing trainer in the same local frame as the jets. Scale is applied in the vertex shader.
function trainerMesh(){
 const m=flightMesh(),{lathe,box,quad}=m;
 const white=[.94,.96,.98],dark=[.035,.083,.15],tip=[1,.29,.06];
 lathe(0,0,[[-19,.18,1],[-16,.49,1],[-6,1.46,.45],[-1,2.02],[6,2],[9,1.67,-.2],[11,1.31,-.48],[16,1.18,-.5],[16.6,.1,-.5]],white,20);
 quad([0,1,-18],[0,6.8,-19],[0,6.6,-16],[0,1,-11],tip,2);
 for(const k of [-1,1]){
  box(k*9,2.04,3.5,18,.41,6.6,white);
  box(k*17.9,2.04,3.5,.5,.46,6.65,tip);
  box(k*3.7,1,-15.7,7.5,.22,4,white);
  quad([k*1,-.84,4],[k*10,2,4],[k*10,2,4.45],[k*1,-.84,4.45],white);
  quad([k*.7,-1,1],[k*3.4,-3.5,.9],[k*3.4,-3.5,1.45],[k*.7,-1,2],dark);
  lathe(1.2,-3.4,[[k*3.1,.53],[k*3.4,.60],[k*3.7,.53]],dark,0,16,true);
 }
 box(0,-2.39,12,.24,2.3,.32,white);
 lathe(12,-3.5,[[-.24,.45],[0,.5],[.24,.45]],dark,0,16,true);
 lathe(0,-.5,[[16,.68],[17.8,.05]],tip);
 box(0,-.5,16.75,.4,5.9,.13,dark,21);
 return m.done()
}
