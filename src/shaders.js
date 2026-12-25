// One camera and one runway frame across all draw passes. U contains the eye,
// lens, aircraft origin, attitude, airport, lighting and time in that order.
const flightHeader=`#version 300 es
precision highp float;
precision highp int;
uniform vec4 U[10];
uniform int pass;
#define eye U[0].xyz
#define lens U[1]
#define origin U[2].xyz
#define attitude U[3].xyz
#define field U[4]
#define clockTime U[5].x
#define day U[5].y
#define night U[5].z
#define dusk (1.-day-night)
#define screenSize U[6].xy
const vec3 solar=vec3(.117,.061,.991);
const vec3 moon=vec3(.38,.51,.77);
vec3 sunDir(){return normalize(mix(mix(solar,vec3(.58,.77,.32),day),moon,night));}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 place(vec3 p){
 p.xy=turn(-attitude.z)*p.xy;
 p.zy=turn(attitude.y)*p.zy;
 p.zx=turn(attitude.x)*p.zx;
 return p;
}
`;
const flightVertex=flightHeader+`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 tint;
layout(location=3) in float material;
out vec3 world,local,normalV,base;
flat out int kind;
void main(){
 vec3 p=position;local=p;normalV=normal;base=tint;kind=int(material+.5);
 if(pass==0||pass==1){
  gl_Position=vec4(p.xy,.9999,1.);
  vec3 ray=vec3(p.x/lens.x,(p.y-lens.z)/lens.y,1.);
  ray.xy=turn(-U[6].z)*ray.xy;
  ray.zy=turn(U[6].w)*ray.zy;
  ray.zx=turn(lens.w)*ray.zx;
  world=ray;return;
 }
 if(pass==2&&kind>=13){
  float direction=(kind==13||kind==15)?1.:-1.;
  if(kind<=14)p.z+=direction>0.?110.+clockTime*10.:field.y-110.-clockTime*9.;
  else p.z+=direction>0.?70.+clockTime*6.:field.y-1700.-clockTime*6.;
 }
 if(pass==2&&kind==12){
  vec2 mast=vec2(p.z<600.?125.:1125.,field.x+22.);
  float along=p.z-mast.x;
  float extension=clamp(U[3].w/15.,.12,1.);
  p.y-=along*(1.-extension)*.82;
  p.x+=.052*along*sin(clockTime*8.-along*2.);
  p.z=mast.x+along*extension;
  p.zx=mast+turn(field.w)*(p.zx-mast);
  normalV.zx=turn(field.w)*normal.zx;
 }
 if(pass==8){
  // Near geometry moves relative to the eye under roll and pitch.
  p.xy-=vec2(.047*U[6].z,.135*U[6].w);
  world=p;
  gl_Position=vec4(p.xy,(.24*p.z-.9)*p.z,p.z);
  return;
 }
 if(pass>=5){
  if(kind==9&&pass!=6){
   float lift=U[5].w*1.03;
   float lengthAlong=(1.37-abs(p.x)*.048)*normal.z;
   p.y+=sin(lift)*lengthAlong;p.z+=(1.-cos(lift))*lengthAlong;
   normalV=vec3(0.,cos(lift),sin(lift));
  }
  if(kind==21&&pass!=6){
   p.xy=turn(clockTime*44.)*(p.xy+vec2(0.,.5))-vec2(0.,.5);
  }
  if(pass==6&&U[9].w==1.){p.y=2.25;p.z=3.5;}
  p*=U[9].xyz;
  normalV/=U[9].xyz;
  p=place(p)+origin;
  normalV=place(normalV);
  if(pass==7){
   vec3 d=sunDir();
   p.xz-=p.y*d.xz/max(.49,d.y);
   p.y=.052;
  }
 }
 world=p;
 vec3 q=p-eye;
 q.zx=turn(-lens.w)*q.zx;
 q.zy=turn(-U[6].w)*q.zy;
 q.xy=turn(U[6].z)*q.xy;
 gl_Position=vec4(q.x*lens.x,q.y*lens.y+lens.z*q.z,q.z*1.00008-1.600064,q.z);
 if(pass==3||pass==6){
  float r=(pass==6?1.28:.83)*screenSize.x/max(q.z,1.);
  gl_PointSize=clamp((clamp(screenSize.x*.006,6.,20.)+r)*normal.x,2.,84.);
  if(pass==3)base*=.5+.5*smoothstep(.0,16.,q.z);
 }
}
`;
const flightFragment=flightHeader+`
in vec3 world,local,normalV,base;
flat in int kind;
out vec4 frag;
uniform bool showcase,sideCamera;
uniform sampler2D skyMap;
uniform sampler2D district;
uniform sampler2D nameplate;
float sat(float f){return clamp(f,0.,1.);}
float sq(float f){return f*f;}
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float bar(float d,float r,float aa){return 1.-smoothstep(max(0.,r-aa),r+aa,abs(d));}
float tick(float v,float span){return abs(mod(v+.5*span,span)-.5*span);}
vec3 lightColor(){return mix(mix(vec3(1.,.68,.44),vec3(1.,.982,.937),day),vec3(.62,.76,1.),night);}
vec3 haze(vec3 v){
 float toward=sat(dot(v,sunDir()));
 vec3 warm=mix(vec3(.71,.491,.507),vec3(1.,.724,.46),pow(toward,15.));
 return mix(mix(warm,vec3(.748,.846,.92),day),vec3(.174,.228,.349),night);
}
vec3 fog(vec3 col,vec3 v,float d){
 float density=U[0].w>0.?3./U[0].w:.000377+night*.000096;
 float f=1.-exp(-max(d-70.,0.)*density);
 return mix(col,haze(v),f*(.88+.12*smoothstep(3500.,15000.,d)));
}
vec3 atmosphere(vec3 v){
 float x=atan(v.x,v.z),y=asin(clamp(v.y,-1.,1.));
 // Side cameras span the mirrored wrap of the forward sky atlas.
 // Project one continuous slice across the entire flyby.
 float u=sideCamera?.5+.43*sin(x*.6):.5+(x+.219*dusk)*.971;
 float t=clamp(.978-y*2.78,.014,.987);
 vec3 c=textureLod(skyMap,vec2(u,(t+day+2.*night)/3.),0.).rgb;
 vec3 zenith=mix(mix(vec3(.066,.124,.263),vec3(.062,.334,.675),day),vec3(.019,.039,.1),night);
 c=mix(c,zenith,smoothstep(.302,.424,y));
 c=mix(haze(v),c,smoothstep(-.003,.028,y));
 if(U[2].w>0.)c=mix(c,mix(haze(v),vec3(.11,.14,.18),smoothstep(.0,.3,y)),.77);
 return c;
}
vec3 ambient(){return mix(mix(vec3(.48,.51,.636),vec3(.68,.749,.834),day),vec3(.198,.25,.38),night);}
vec3 fieldColor(vec3 v,float dist){
 // Intersect each camera ray with the apron. This remains continuous as
 // the near plane moves through the runway, even at very shallow angles.
 vec2 g=eye.xz+v.xz*dist;
 float x=g.x,z=g.y,ax=abs(x),b=field.x,run=field.y;
 float dx=clamp(fwidth(x)*.52,.018,4.),dz=clamp(fwidth(z)*.52,.026,15.);
 float detail=1.-smoothstep(.25,4.,dx+dz*.1);
 float boundary=max(ax-465.,max(-136.-z,z-run-124.));
 vec3 urban=texture(district,vec2(x,-z)/1330.,-.86).rgb;
 float n=noise(g*.04),fine=noise(g*1.53);
 vec3 lamp=lightColor();
 vec3 c=urban*(ambient()*.91+lamp*(.185+.41*day));
 c+=vec3(1.,.46,.16)*smoothstep(.59,.85,urban.r)*(.45*night+.18*dusk);
 if(U[7].x!=0.){
  float shore=max(x*U[7].x-540.,min(-175.-z,x*U[7].x+250.))+24.*sin(z*.012)+12.*sin(x*.022);
  if(shore>0.){
   float ripple=noise(g*vec2(.08,.44)+clockTime*.74);
   vec3 water=mix(vec3(.035,.18,.245),vec3(.13,.36,.41),ripple)*(ambient()+lamp*.32);
   water+=lamp*pow(sat(dot(reflect(v,vec3(0,1,0)),sunDir())),38.)*ripple;
   c=mix(c,water,smoothstep(0.,14.,shore));
  }
 }
 if(boundary<35.){
  vec3 grass=mix(vec3(.207,.262,.142),vec3(.435,.436,.244),n*.48+.23*fine+.26*noise(g*.007));
  if(U[7].y>0.)grass=vec3(.66,.51,.34)*(.77+.26*n+.16*fine);
  grass*=.95+.05*sin(x*.29);
  vec3 tarmac=vec3(.323,.334,.353)*(.89+.17*n+.12*fine);
  float crossRoad=abs(mod(z-55.+290.,580.)-290.);
  float apron=max(max(ax-436.,216.-ax),abs(z-run*.5)-run*.491);
  float taxi=min(max(abs(ax-182.)-15.,max(-z,z-run)),max(max(crossRoad-16.,ax-251.),-z));
  vec3 surface=mix(grass,tarmac*1.16,1.-smoothstep(-dx,dx,min(taxi,apron)));
  float service=max(bar(ax-182.,.18,dx),bar(crossRoad,.18,dz)*step(30.,ax));
  if(taxi<0.)surface=mix(surface,vec3(.93,.69,.263),service*detail);
  float pavement=max(ax-b,max(-z,z-run));
  float paint=0.;
  if(pavement<8.){
   float seams=bar(tick(x,6.),.024,dx)*.46+bar(tick(z,6.),.03,dz)*.5;
   float streak=noise(vec2(x*3.,z*.047))*.6+noise(vec2(x*1.32,z*.007))*.4;
   float rubber=exp(-sq((ax-3.7)*.36))*(.39+.74*streak)*smoothstep(60.,275.,z)*(1.-smoothstep(530.,1500.,z));
   tarmac=tarmac*(.92-.12*seams*detail-.46*rubber)+vec3(.08*(streak-.4)+.08*detail*(fine-.5));
   if(U[2].w>0.)tarmac=mix(tarmac*.62,haze(v),.19+.09*streak);
   float dash=bar(tick(z-145.,60.),15.,dz)*bar(ax,.5,dx)*step(129.,z);
   float side=bar(ax-b+1.4,.62,dx);
   float thresh=bar(z-26.,16.,dz)*bar(tick(ax-4.7,3.35),.96,dx)*step(3.,ax)*step(ax,b-3.);
   float aim=bar(z-314.,23.,dz)*bar(ax-min(13.4,b*.54),3.5,dx);
   float pair=bar(tick(z,150.),11.,dz)*step(136.,z)*step(z,915.)*step(45.,abs(z-314.));
   pair*=bar(tick(ax,2.55),.74,dx)*step(7.,ax)*step(ax,min(b-2.,15.8-floor(z/328.)*2.55));
   paint=max(max(dash,side),max(max(thresh,aim),pair));
   tarmac=mix(tarmac,vec3(.965,.955,.905)*(.875+.125*fine),sat(paint)*(.985-.52*rubber));
   surface=mix(surface,tarmac,1.-smoothstep(-dx,dx,pavement));
   float glint=pow(sat(dot(reflect(v,vec3(0,1,0)),sunDir())),62.);
   surface+=lamp*glint*(.27+.11*streak)*dusk;
  }
  surface*=ambient()+lamp*(.234+.35*day);
  if(pavement<0.){
   float stop=bar(z-field.z,1.32,dz);
   surface=mix(surface,vec3(1.,.537,.121),stop);
   surface+=vec3(1.,.36,.06)*.21*exp(-abs(z-field.z)*.29);
   float pools=exp(-.055*sq(ax-b+.6)-.013*sq(tick(z,60.)));
   surface+=vec3(.268,.309,.39)*pools*(1.-day);
  }
  c=mix(surface,c,smoothstep(-2.,35.,boundary));
 }
 vec2 rel=turn(attitude.x)*(g-origin.xz);
 float beam=smoothstep(0.,18.,rel.y)*(1.-smoothstep(59.,167.,rel.y));
 float spread=5.+.115*max(rel.y,0.);
 c+=vec3(.463,.441,.372)*beam*exp(-sq((abs(rel.x)-5.)/spread))*(1.-smoothstep(8.,41.,origin.y))*(1.-day);
 c*=1.-.42*exp(-sq(rel.x*.133)-sq(rel.y*.064))*(1.-smoothstep(4.,21.,origin.y));
 return fog(c,v,dist);
}
vec3 architecture(vec3 v,float dist){
 vec3 N=normalize(normalV),sun=sunDir();
 vec3 light=ambient()*(.62+.38*N.y)+lightColor()*(.39+.23*day)*sat(dot(N,sun));
 vec3 c=base*light;
 if(kind>=13)return fog(base*(light+vec3(.14)),v,dist);
 if(kind==12)return fog(base*(.72+.34*day),v,dist);
 if(kind==3)return fog(vec3(.95,.94,.89)*(ambient()+.31),v,dist);
 if(kind>0&&N.y<.4){
  float axis=abs(N.x)>.5?local.z:local.x;
  vec2 uv=vec2(axis*.313,world.y*.288);
  vec2 f=fract(uv);
  float q=hash(floor(uv)+floor(world.xz/38.));
  float w=kind==1?.34:.46;
  float glass=bar(f.x-.5,w,.05)*bar(f.y-.54,kind==1?.256:.39,.04);
  float lit=smoothstep(.61,.73,q)*(1.-day);
  vec3 inside=mix(vec3(.081,.117,.173),vec3(.53,.63,.74),.23+.3*q);
  inside*=ambient();
  inside+=vec3(1.,.57+.29*f.x,.39)*lit*(.49+.45*night);
  c=mix(c,inside,mix(glass,.39,smoothstep(490.,2150.,dist)));
  c*=.73+.27*smoothstep(.0,10.,world.y);
 }
 return fog(c,v,dist);
}

vec3 aircraft(vec3 v){
 vec3 N=normalize(normalV);
 if(dot(N,v)>0.)N=-N;
 vec3 r=reflect(v,N),sun=sunDir(),paint=base;
 float x=abs(local.x),y=local.y,z=local.z;
 float panel=0.,metal=kind==6?1.:0.;
 vec3 ink=vec3(.041,.108,.21),orange=vec3(1.,.258,.043);
 float aa=clamp(fwidth(local.y)+fwidth(local.z)*.18,.017,.18);
 if(kind==1){
  // Swept livery, window frames and individual cabin panes.
  float curl=y+1.19-4.25*sq(max(0.,-z-4.)/15.);
  paint=mix(ink,paint,smoothstep(-aa,aa,curl));
  paint=mix(paint,orange,bar(curl-.14,.112,aa));
  paint=mix(paint,ink,bar(curl-.332,.031,aa));
  // Reverse the longitudinal axis on the port side so both sides read left to right.
  vec2 uv=vec2(.5+sign(local.x)*(z-5.45)/10.6,(1.83-y)/.98);
  if(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1))))
   paint=mix(paint,ink,texture(nameplate,uv).a);
  float doors=min(abs(z+9.44),abs(z-11.84));
  float win=tick(z-.22,.708);
  if(z>-10.3&&z<12.8&&doors>.67){
   float q=length(vec2(win/.166,(y-.522)/.232));
   paint=mix(paint,vec3(.44,.495,.573),1.-smoothstep(.98,1.27,q));
   paint=mix(paint,vec3(.025,.075,.136)+vec3(.22,.256,.27)*sq(max(y-.43,0.)*3.),1.-smoothstep(.77,1.,q));
  }
  if(doors<.68&&x>1.32){
   float border=length(max(vec2(doors,abs(y-.164))-vec2(.342,.75),vec2(0)))-.15;
   panel+=bar(border,.018,aa)*.49+bar(doors,.135,aa)*bar(y-.32,.1,aa)*.81;
  }
  if(z>14.66&&z<16.53&&y>.29&&y<1.05-(z-14.7)*.19&&x>.075)paint=ink;
  panel+=.073*bar(tick(z,1.42),.016,aa);
  panel+=.145*bar(z+18.2,.039,aa);
  paint*=1.-.23*exp(-sq((y-.63)*1.11)-sq((z+15.56)*.38));
 }else if(kind==20){
  if(y<-.63)paint=ink;
  if(abs(y+.51)<.12)paint=orange;
  if(y>.24&&y<1.52&&z>-.7&&z<10.-y&&abs(z-4.)>.23)paint=ink;
  vec2 uv=vec2(.5+sign(local.x)*(z+5.6)/8.4,(1.04-y)/.94);
  if(all(greaterThan(uv,vec2(0)))&&all(lessThan(uv,vec2(1))))
   paint=mix(paint,ink,texture(nameplate,uv).a);
 }else if(kind==22){
  if(abs(y-2.12)<.16&&tick(z,.61)<.136)paint=ink;
 }else if(kind==2){
  float stripe=y+.43*(z+15.);
  paint=mix(ink,orange,smoothstep(2.63,2.69,stripe));
  paint=mix(paint,vec3(1.,.637,.148),bar(stripe-2.94,.162,aa));
  // The two strokes form the Glidepath wing insignia.
  float emblem=y-.52*(z+16.6);
  if(z< -14.27&&z> -18.4){
   float a=smoothstep(-18.4,-14.36,z);
   float mark=bar(emblem-5.66,.10+.31*a,.036)*smoothstep(-18.36,-18.2,z);
   if(z< -15.)mark=max(mark,bar(emblem-4.75,.05+.255*a,.034));
   paint=mix(paint,vec3(1.),mark);
  }
  panel=.34*bar(z+17.22+.079*y,.025,.038);
 }else if(kind==3||kind==4){
  float rear=kind==3?-4.52-.24*max(0.,x-6.):-17.6-.19*(x-2.);
  float edge=kind==3?4.94-x*.53:-11.98-x*.657;
  float span=kind==3?17.5:7.22;
  float t=(z-rear)/max(.5,edge-rear);
  panel=.38*bar(t-.29,.006,.014)+.34*bar(t-.836,.009,.012)+.146*bar(t-.39,.008,.01);
  panel+=.117*bar(tick(x,2.15),.012,.046);
  if(t>.84){paint=vec3(.672,.707,.74);metal=.68;}
  if(t<.27)paint*=.89;
  if(x>span-.51&&kind==3)paint=orange;
  if(kind==3)paint*=.71+.29*smoothstep(1.8,5.,x);
  if(kind==4)paint*=.79+.21*smoothstep(.6,2.,x);
 }else if(kind==5){
  panel=.14*bar(tick(x,.82),.011,.043);
 }else if(kind==7){
  paint=mix(ink,orange,smoothstep(1.4,1.48,y));
  paint=mix(paint,vec3(1.),bar(y+.43*(z+6.)-2.19,.136,.035));
 }else if(kind==8){
  paint=mix(ink,orange,smoothstep(-.61,-.56,z));
  panel=.28*bar(tick(z,1.63),.019,.034);
 }
 vec3 warm=lightColor();
 float hemi=sat(.52+.48*N.y);
 float rim=pow(1.-sat(dot(N,-v)),3.25);
 vec3 sky=mix(vec3(.331,.338,.387),vec3(.871,.918,1.),hemi);
 vec3 fill=mix(vec3(.12,.147,.197),vec3(.487,.558,.709),hemi);
 fill=mix(fill,sky*.601,day);
 fill=mix(fill,vec3(.093,.133,.19)+vec3(.24,.31,.46)*hemi,night);
 vec3 sunLight=warm*(.98-.65*night-.57*day)*sat(dot(N,sun));
 vec3 col=paint*(fill+sunLight)*(1.-sat(panel));
 float shine=sat(dot(sun,r));
 float highlight=.32*pow(shine,18.)+.92*pow(shine,128.)+1.38*pow(shine,420.);
 float streak=exp(-sq((r.y-.05)*7.3))*(.19+.8*dusk);
 vec3 env=mix(vec3(.117,.16,.22),ambient(),smoothstep(-.68,.38,r.y));
 env+=warm*streak*.86;
 float spec=smoothstep(.102,.36,length(paint));
 col=mix(col,env,(.048+.21*rim+.21*metal)*spec);
 col+=warm*spec*(highlight*(.81+metal)*(.91-.61*night-.34*day)+rim*.189);
 col+=vec3(.38,.53,.96)*(.067+.17*night)*sat(dot(N,normalize(vec3(-.73,.44,-.56))))*spec;
 if(kind==2)col+=paint*(.24-.074*day);
 float flash=pow(max(cos(clockTime*5.6+1.6),0.),26.);
 col+=vec3(.64,.026,.004)*flash*exp(-dot(local-vec3(0,2,1),local-vec3(0,2,1))*.47);
 return showcase?col*(1.18+.35*night)+vec3(.035,.034,.042):col;
}
// Layer the daily sky over distant ridges travelling at different speeds.
vec3 flybySky(vec2 uv){
 float t=clockTime;
 vec2 sky=vec2(.04+.94*uv.x+sin(t*.06)*.017,(clamp((1.-uv.y)/.71,.012,.987)+day+2.*night)/3.);
 vec3 c=textureLod(skyMap,sky,0.).rgb;
 float glow=exp(-length((uv-vec2(.83,.31))*vec2(5.,3.)));
 vec3 light=mix(mix(vec3(1.,.45,.16),vec3(.72,.89,1.),day),vec3(.25,.46,1.),night);
 c+=light*.27*glow;
 for(int i=0;i<4;i++){
  float k=float(i),x=uv.x*9.+k*46.+t*(.045+.027*k);
  float ridge=.27-.064*k+.14*noise(vec2(x,2.))+.045*noise(vec2(x*4.,4.))+.02*noise(vec2(x*17.,6.));
  vec3 haze=mix(vec3(.39,.265,.29),vec3(.056,.064,.102),k/3.);
  haze=mix(haze,mix(vec3(.38,.53,.67),vec3(.075,.14,.17),k/3.),day);
  haze=mix(haze,vec3(.066,.113,.213)*(1.-.24*k),night);
  haze+=light*.52*glow*(1.-k*.27);
  if(i>0&&night>0.){
   vec2 cell=vec2(x*53.,uv.y*145.);
   float town=smoothstep(.56,.81,noise(cell*.035))*step(.84,hash(floor(cell)));
   haze+=vec3(1.,.66,.32)*town*exp(-16.*sq(length(fract(cell)-.5)));
  }
  c=mix(c,haze,1.-smoothstep(ridge-.008,ridge+.002,uv.y));
 }
 return c;
}
void main(){
 vec3 delta=world-eye;
 float dist=length(delta);vec3 v=normalize(delta);
 vec3 c;
 if(pass==9){
  float rim=1.-abs(dot(normalize(normalV),v));
  frag=vec4(.27,1.,.87,.13+.36*rim*rim);return;
 }
 if(pass==0&&showcase)c=flybySky(gl_FragCoord.xy/screenSize);
 else if(pass==0){if(world.y<0.)discard;c=atmosphere(normalize(world));}
 else if(pass==1){
  if(world.y>=0.)discard;
  v=normalize(world);
  dist=eye.y/max(.000001,-v.y);
  c=dist>18500.?haze(v):fieldColor(v,dist);
 }
 else if(pass==2)c=architecture(v,dist);
 else if(pass==3||pass==6){
  vec2 uv=gl_PointCoord*2.-1.;
  float d=dot(uv,uv);
  if(d>1.)discard;
  float light=1.;
  if(pass==3){
   if(kind==1)light=.26+.74*smoothstep(.45,.9,sin(clockTime*4.+local.x));
   if(kind==2)light=.66+.34*pow(sat(cos(clockTime*9.-world.z*.018)),4.);
   light*=(.87-.35*day)*(1.-smoothstep(1800.,6800.,dist));
   if(kind>=3)light=1.;
   if(kind==0&&normalV.x<.7)light*=1.35-1.25*day;
  }else{
   if(kind==1)light=step(.98,cos(clockTime*5.6+1.));
   if(kind==2)light=pow(sat(cos(clockTime*5.6+1.6)),23.);
  }
  if(pass==3&&U[0].w>0.)light*=exp(-1.6*dist/U[0].w);
  vec3 bulb=base;
  if(pass==3&&kind>=3){
   float error=origin.y-4.*U[9].y-max(0.,265.-origin.z)*.052408;
   bulb=error>(float(kind)-4.5)*3.5?vec3(1.,.944,.891):vec3(1.,.035,.006);
  }
  float core=exp(-d*102.);
  float halo=exp(-d*7.3)*.21+exp(-d*37.)*.48;
  frag=vec4((bulb*(halo+core*2.)+core*vec3(.38))*light,1.);
  return;
 }else if(pass==4){
  float opacity=smoothstep(0.,85.,world.z-origin.z);
  opacity*=1.-.69*smoothstep(500.,1460.,dist);
  frag=vec4(mix(base,vec3(.77,1.,.94),float(kind)),opacity*(kind==1?.95:.62));return;
 }else if(pass==7){
  frag=vec4(.019,.031,.055,.44*(1.-smoothstep(4.,57.,origin.y)));return;
 }else if(pass==8){
  vec3 N=normalize(normalV);
  float edge=abs(dot(sunDir(),place(N)));
  c=base*(.45+.4*day+.18*dusk+.34*edge)+lightColor()*.074*pow(edge,9.);
  c+=vec3(.03,.046,.065)*smoothstep(.82,1.,-local.y);
 }else c=aircraft(v);
 // Twin tyre plumes are anchored at contact. Integrate a fading density
 // along the camera ray, respecting foreground geometry on a fly-by.
 float roll=U[7].w;
 if(roll>=0.&&roll<145.&&pass!=8){
  vec3 ray=normalize(world-eye);
  if(pass<=1)ray=normalize(world);
  float age=roll/70.;
  for(int i=-1;i<=1;i+=2){
   vec3 plume=vec3(U[8].x+float(i)*3.7*U[9].x, .47+age*1.8,U[8].y-2.+roll*.14)-eye;
   float along=dot(plume,ray);
   if(along>0.&&(pass==0||dist>along)){
    vec3 delta=(plume-ray*along)/vec3(.68+age*2.,.54+age*1.6,2.+age*4.);
    float smoke=exp(-dot(delta,delta))*(1.-smoothstep(.12,2.,age));
    c=mix(c,vec3(.84,.87,.92)*(.53+.47*day),smoke*(.39+.29*sat(U[8].z/340.)));
   }
  }
 }
 if(U[7].z>0.&&pass<=2){
  float flash=exp(-abs(mod(clockTime+1.,11.7)-4.)*8.);
  c+=vec3(.22,.26,.33)*flash;
 }
 if(U[2].w>0.&&U[8].w>0.&&pass<=2){
  vec2 drop=gl_FragCoord.xy/screenSize.y*36.;
  drop.y+=clockTime*.72;
  float seed=hash(floor(drop));
  vec2 d=(fract(drop)-vec2(.24+.52*seed,.5))*vec2(1.,.76);
  float r=length(d);
  if(seed>.72&&r<.105)c+=vec3(.24,.27,.3)*exp(-sq((r-.065)*67.))*(d.y*12.+.28);
 }
 // Soft filmic shoulder and a modest lens vignette.
 vec2 p=gl_FragCoord.xy/screenSize-.5;
 c*=1.044-.328*dot(p,p);
 vec3 excess=max(c-.829,vec3(0));
 c=min(c,vec3(.829))+.20*(1.-exp(-excess*5.9));
 frag=vec4(c+vec3((hash(gl_FragCoord.xy)-.5)*.006),1.);
}
`;
