// Each phrase occupies a two-second slot in the bundled recording.
const phrases=['line','speed','add','reduce','high','low',500,200,100,50,'flare','brake'];
let voiceBuffer,voiceLoad,voiceSource,voiceSession;
function prepareVoice(){
 if(!voiceLoad&&audio.ctx){
  const bytes=Uint8Array.from(atob(instructorTrack),c=>c.charCodeAt(0));
  voiceLoad=audio.ctx.decodeAudioData(bytes.buffer).then(b=>voiceBuffer=b).catch(()=>{
   voiceLoad=null;toast('Voice unavailable. Follow the flight display.')
  })
 }
 return voiceLoad
}
function stopVoice(){
 if(voiceSource){voiceSource.stop();voiceSource=null}
}
function speakCue(key){
 if(!voiceBuffer)return;
 stopVoice();
 const ctx=audio.ctx,source=voiceSource=ctx.createBufferSource();
 source.buffer=voiceBuffer;source.connect(ctx.destination);
 source.onended=()=>{if(voiceSource===source)voiceSource=null};
 source.start(0,phrases.indexOf(key)*2,1.75)
}
async function previewVoice(){
 enableAudio();await prepareVoice();
 if(panel.open&&state.modal==='settings')speakCue('line')
}
function beginInstruction(s){
 stopVoice();
 voiceSession={height:s.h/.3048,next:0,said:new Set()}
}
function instruct(s,cue,{ref=138,flare=3.75}={}){
 const v=voiceSession,ft=s.h/.3048,previous=v.height;
 v.height=ft;
 if(!pref.audio||pref.voice===false||!voiceBuffer||paused||demonstration||s.end)return;
 let key;
 if(s.touch){
  if(cue==='Brake now')key='brake'
 }else if(s.h<=flare+.55)key='flare';
 else{
  key=[50,100,200,500].find(n=>previous>n&&ft<=n);
  if(!key&&s.t>=v.next&&ft>65){
   const error=s.h-pathHeight(s.z);
   if(s.v<ref-10)key='add';
   else if(s.v>ref+11)key='reduce';
   else if(error>12)key='high';
   else if(error< -12)key='low';
   else if(Math.abs(s.x)>25||s.t<HZ*2)key='line';
   else if(ref===138&&Math.abs(s.v-ref)>8)key='speed';
   if(key){speakCue(key);v.next=s.t+6*HZ}
   return
  }
 }
 if(key&&!v.said.has(key)){
  v.said.add(key);speakCue(key);v.next=s.t+3*HZ
 }
}
