// Camera 0 is a close three-quarter chase. Camera 1 stays parallel to the
// runway to judge drift. Camera 2 looks over the nose along the aircraft heading.
function flightLens(a,s,mode,w,h,zoom=1,orbit=0){
 const type=aircraftFor(a),[span,tall,long]=type.scale,size=Math.max(span,long);
 const breeze=windAt(a,s.t,s.h);
 const nose=mode===2,yaw=s.yaw*RAD,bank=s.bank*RAD;
 const rollMetres=s.touch?Math.max(0,s.z-s.touch.z):0;
 const settle=bound(rollMetres/50,0,1);
 const pitch=(s.touch?(1-settle*settle*(3-2*settle))*(2.2+5*s.stick):2.2+s.stick*5)*RAD;
 // Strut compression settles over the first metres of rollout.
 const compression=s.touch ? .22*bound((s.touch.sink??0)/400,0,1)*Math.exp(-rollMetres/10)*Math.sin(rollMetres*.34):0;
 const deck=4*tall+1.63*long*Math.sin(pitch)-compression*tall;
 const focal=Math.min(w*1.19,Math.max(w*.84,h*.89));
 const distance=(6.6+(focal/w)*48.3/zoom)*size;
 const angle=mode===0?bound(.245*Math.min(1,.88*w/h+.245)+orbit,-1.46,1.46):0;
 const side=bound((Math.abs(angle)-.245)/1.13,0,1);
 const pivot=4*size*(1-side),back=distance-pivot;
 const horizon=nose?.415:bound(.326-.076*(w/h-1.78),.25,.326)+side*.147;
 const centre=bound(.571+.038*(w/h-1),.487,.632);
 const height=Math.min((12.8-6*side)*size,Math.max(4.2*size,(centre-horizon)*h*distance/focal));
 const ex=s.x+(nose?14*long*Math.sin(yaw):back*Math.sin(angle)),
  ey=s.h+deck+(nose?1.18*tall+14*long*Math.sin(pitch):height),
  ez=s.z+(nose?14*long*Math.cos(yaw):-pivot-back*Math.cos(angle));
 const {sea,sand}=landscape(a);
 const lens=new Float32Array([
  ex,ey,ez,a.visibility||0,
  2*focal/w,2*focal/h,1-2*horizon,nose?yaw:-angle,
  s.x,s.h+deck,s.z,Number(!!a.rain),
  yaw,pitch,bank,breeze.speed,
  a.width/2,a.length,target(a),(breeze.from-a.heading+180)*RAD,
  s.t/HZ,Number(a.light==='Day'),Number(a.light==='Night'),bound(rollMetres/31,0,1),
  w,h,nose?bank:0,nose?pitch-.034:0,
  sea,Number(sand),Number(!!a.storm),s.touch?s.z-s.touch.z:-1,
  s.touch?.offset||0,s.touch?.z||0,s.touch?.sink||0,Number(nose),
  span,tall,long,type.engines
 ]);
 if(mode===5){
  // Dashboard flyby. Frame the wings with room to bank on a narrow screen.
  const az=2.16+orbit,d=66*size,f=Math.min(w/54,h/25)*d/size;
  lens[0]=s.x+d*Math.sin(az);lens[1]=s.h+deck+6*size;lens[2]=s.z-d*Math.cos(az);
  lens[4]=2*f/w;lens[5]=2*f/h;lens[6]=-.06;lens[7]=-az;lens[27]=Math.atan2(-6*size,d);
  lens[11]=lens[30]=0;
 }
 if(mode===3||mode===4){
  // Track from a low dolly or pan from a fixed camera beside touchdown.
  const fixed=mode===4,dx=fixed?-76*size-s.x:53*size,dz=fixed?(s.focusZ??s.touch?.z??350)+22*size-s.z:(10+orbit*25)*size;
  const distance=Math.hypot(dx,dz),height=fixed?2.6*size:s.h+6.5*size;
  const tele=Math.min(w/58,h/33)*distance*zoom/size;
  lens[0]=s.x+dx;lens[1]=height;lens[2]=s.z+dz;
  lens[4]=2*tele/w;lens[5]=2*tele/h;lens[6]=-.06;
  lens[7]=Math.atan2(-dx,-dz);lens[27]=Math.atan2(s.h+deck-height,distance);
 }
 return lens
}
function flightPasses(s,mode,guide){
 if(mode===5)return [0,5,6];
 const order=[0,1,2];
 if(mode!==2&&s.h<53)order.push(7);
 order.push(3);
 if(guide&&!s.touch)order.push(4);
 if(mode!==2)order.push(5,6);else order.push(8);
 return order;
}
function initFlightGPU(gl,a){
 const program=gl.createProgram();
 for(const [kind,code] of [[gl.VERTEX_SHADER,flightVertex],[gl.FRAGMENT_SHADER,flightFragment]]){
  const sh=gl.createShader(kind);gl.shaderSource(sh,code);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const showcase=gl.getUniformLocation(program,'showcase'),sideCamera=gl.getUniformLocation(program,'sideCamera');
 const pass=gl.getUniformLocation(program,'pass'),u=gl.getUniformLocation(program,'U[0]');
 const meshes=flightWorld(a).map(data=>{
  const vao=gl.createVertexArray(),buffer=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let j=0;j<4;j++){
   gl.enableVertexAttribArray(j);
   gl.vertexAttribPointer(j,j===3?1:3,gl.FLOAT,false,40,12*j);
  }
  return {vao,buffer,count:data.length/10};
 });
 // Embedded textures stay available when the HTML is opened from disk.
 let alive=true;
 // A mipmapped alpha mask keeps the name sharp in inspection and chase views.
 const nameplate=document.createElement('canvas');
 nameplate.width=1024;nameplate.height=128;
 const lettering=nameplate.getContext('2d');
 lettering.font='italic 900 144px Arial, sans-serif';
 lettering.textAlign='center';
 lettering.letterSpacing='16px';
 lettering.fillText('SKYLINE',520,115,980);
 const textures=[skyTexture,districtTexture,nameplate].map((image,i)=>{
  const tex=gl.createTexture(),t=gl.TEXTURE_2D;
  const bind=()=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(t,tex)};
  bind();gl.uniform1i(gl.getUniformLocation(program,['skyMap','district','nameplate'][i]),i);
  gl.texImage2D(t,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([105,121,143,255]));
  gl.texParameteri(t,gl.TEXTURE_WRAP_S,i?gl.REPEAT:gl.MIRRORED_REPEAT);
  gl.texParameteri(t,gl.TEXTURE_WRAP_T,i?gl.REPEAT:gl.CLAMP_TO_EDGE);
  gl.texParameteri(t,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(t,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const load=()=>{
   if(!alive||!(image.naturalWidth||image.width))return;
   bind();gl.texImage2D(t,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
   gl.generateMipmap(t);
  };
  if(image===nameplate||image.complete)load();else image.addEventListener('load',load,{once:true});
  return tex
 });
 return {
  draw(canvas,s,mode,guide,zoom,orbit,ghost){
   const cw=Math.max(1,canvas.clientWidth),ch=Math.max(1,canvas.clientHeight);
   const scale=Math.min(window.devicePixelRatio||1,2,Math.sqrt((mode===5?1300000:2450000)/(cw*ch)));
   const w=Math.round(cw*scale),h=Math.round(ch*scale);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   gl.viewport(0,0,w,h);
   gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
   const camera=flightLens(a,s,mode,w,h,zoom,orbit);
   gl.uniform1i(showcase,mode===5?1:0);
   gl.uniform1i(sideCamera,mode===3||mode===4?1:0);
   gl.uniform4fv(u,camera);
   for(const i of flightPasses(s,mode,guide)){
    const mesh=meshes[i===7?5:i===8?7:i],points=i===3||i===6;
    gl.uniform1i(pass,i);gl.bindVertexArray(mesh.vao);
    if(i>=2)gl.enable(gl.DEPTH_TEST);else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(i>=2&&!points&&i!==4);
    // Flatten the shadow depth so overlapping shell triangles darken each
    // ground pixel only once. Other surfaces retain their normal depth.
    if(i===7)gl.depthRange(.999996,.999996);
    if(points||i===4||i===7){
     gl.enable(gl.BLEND);
     if(points)gl.blendFunc(gl.ONE,gl.ONE);else gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    }else gl.disable(gl.BLEND);
    gl.drawArrays(points?gl.POINTS:gl.TRIANGLES,0,mesh.count);
    if(i===7)gl.depthRange(0,1);
    // Keep the pilot's camera. Only the ghost's position, attitude and
    // spoiler extension change. Hide near-overlap to keep the runway readable.
    if(ghost&&i===3&&Math.hypot(ghost.z-s.z,ghost.x-s.x,ghost.h-s.h)>7){
     const pose=flightLens(a,ghost,mode,w,h,zoom,orbit),lens=camera.slice();
     lens.set(pose.subarray(8,15),8);lens[23]=pose[23];
     gl.uniform4fv(u,lens);gl.uniform1i(pass,9);gl.bindVertexArray(meshes[5].vao);
     gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
     gl.depthMask(true);gl.drawArrays(gl.TRIANGLES,0,meshes[5].count);
     gl.uniform4fv(u,camera)
    }
   }
  },
  release(){
   alive=false;
   for(const {vao,buffer} of meshes){gl.deleteVertexArray(vao);gl.deleteBuffer(buffer)}
   for(const t of textures)gl.deleteTexture(t);
   gl.deleteProgram(program);
  }
 }
}
function makeScene(a){
 let gpu,software,gl;
 function fallback(canvas){
  if(gl){
   gpu?.release();gpu=null;
   const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
   gl=null;
  }
  software=makeCanvasScene(a);
  return canvas
 }
 function render(canvas,s,mode,guide,zoom=1,orbit=0,ghost=null){
  if(!gpu&&!software){
   try{
    gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,powerPreference:'high-performance'});
    if(gl)gpu=initFlightGPU(gl,a);else canvas=fallback(canvas);
   }catch(error){console.warn('Using the lightweight view',error);canvas=fallback(canvas)}
  }
  if(gpu&&gl.isContextLost())canvas=fallback(canvas);
  if(gpu)gpu.draw(canvas,s,mode,guide,zoom,orbit,ghost);
  else{
   software(canvas,s,mode===2,guide,zoom,mode===1);
   if(a.visibility){
    const c=canvas.getContext('2d');
    c.save();c.resetTransform();c.fillStyle=a.light==='Night'?'#253346':'#b2bdc7';
    c.globalAlpha=bound(-s.z/a.visibility*.6,.09,.78);c.fillRect(0,0,canvas.width,canvas.height);c.restore()
   }
  }
 }
 render.accelerated=()=>Boolean(gpu);
 render.release=()=>{gpu?.release();gpu=null;gl=null;software=null};
 return render
}
