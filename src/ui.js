const $=s=>document.querySelector(s),root=$('#app'),panel=$('#panel');
const esc=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const icon=(id,size=20)=>'<svg class="icon" width="'+size+'" height="'+size+'" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[id]||'')+'</svg>';
const btn=(id,title,name,cn='round')=>'<button type="button" data-act="'+id+'" class="'+cn+'" title="'+title+'" aria-label="'+title+'">'+icon(name)+'</button>';
const titleDay=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const pad=n=>String(n).padStart(2,'0'),deg=n=>String(Math.round(n+360)%360).padStart(3,'0')+'°';

const cache={};let persistent=true;
const load=(k,def)=>{if(k in cache)return cache[k];try{return JSON.parse(localStorage.getItem('gp1:'+k)??'null')??def}catch{persistent=false;return def}};
const save=(k,v)=>{cache[k]=v;try{localStorage.setItem('gp1:'+k,JSON.stringify(v))}catch{persistent=false}};
const pref=load('prefs',{name:'GP-'+Math.floor(1000+Math.random()*9000),audio:true,guide:true});
save('prefs',pref);
const state={a:scheduled(istDay()),contest:'',admin:OFFLINE,board:{rows:[],total:0,best:null},view:'home',adminKey:'',modal:'',ready:false};
let noticeTimer;
function toast(t){
 let el=$('#toast');
 if(panel.open){el=panel.querySelector('.feedback');if(!el){el=document.createElement('div');el.className='feedback';el.setAttribute('role','status');panel.querySelector('.modalHead').after(el)}}
 el.textContent=t;el.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.classList.remove('show'),3500)}
function localDay(){
 const day=istDay(),a=load('schedule',{})[day]||scheduled(day);
 return {a,contest:day+'@'+JSON.stringify(a),admin:true};
}
async function api(path,data){
 const headers={};if(data)headers['content-type']='application/json';
 if(state.adminKey&&path==='schedule')headers['x-admin-key']=state.adminKey;
 const res=await fetch('/api/'+path,{headers,method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,cache:'no-store'});
 const body=await res.json().catch(()=>null);
 if(!res.ok||!body)throw Object.assign(Error(body?.error||'Flight service unavailable.'),{status:res.status});
 return body;
}
let boardRequest=0;
async function refreshBoard(){
 if(!OFFLINE){
  const request=++boardRequest,b=await api('board');
  if(request!==boardRequest)return;
  if(b.contest!==state.contest){if(state.view==='home')return boot();return}
  state.board=b
 }
 else{
  const list=load('scores',[]).filter(v=>v.contest===state.contest).sort((a,b)=>b.score-a.score);
  const rows=list.map((v,i)=>({...v,rank:i+1,me:v.name===pref.name}));
  const attempts=load('attempts',{});
  const tries=attempts.contest===state.contest?attempts.tries:0;
  const records=load('scores',[]).filter(r=>r.name===pref.name);
  state.board={dailyRank:rows.find(r=>r.me)?.rank??null,rows:rows.map(r=>r.me?{...r,tries}:r),tries,record:records.length?Math.max(...records.map(r=>r.score)):null,total:rows.length,best:rows.find(r=>r.me)?.score??null};
 }
 if(state.view==='home')redrawDeck();
 if($('#rankings'))$('#rankings').innerHTML=boardHTML();
}
async function boot(){
 boardRequest++;state.ready=false;
 try{const r=OFFLINE?localDay():await api('day');Object.assign(state,r);state.ready=true;state.board={rows:[],best:null,total:0};
  if(location.hash==='#results'){previewReport();return}
  if(location.hash==='#cockpit'){
   if(!OFFLINE)history.replaceState(null,'',location.pathname+location.search);
   await start(true,null,true);return
  }
  home();if(!pref.country&&!load('welcomed',false)){save('welcomed',true);setupPilot()}await refreshBoard();reportTraffic();openInvite()}
 catch(e){home();toast('Could not connect to the flight server. Retry when connected.')}
}
setInterval(countdown,1000);
if(!OFFLINE){
 setInterval(reportTraffic,15000);
 window.addEventListener('hashchange',()=>{if(state.ready)openInvite()});
 document.addEventListener('visibilitychange',reportTraffic)
}
setInterval(()=>{if(!document.hidden&&state.view==='home'&&state.ready&&!OFFLINE){if(state.modal==='competition'){refreshBoard().then(rivalSummary).catch(()=>{});const tab=$('[data-scope][aria-pressed=true]');if(tab&&tab.dataset.scope!=='live')league(tab.dataset.scope)}else if(state.modal==='board'||!state.modal)refreshBoard().catch(()=>{})}},15000);
function modal(id,title,html,wide=false){
 stopRoute();
 state.modal=id;panel.className=wide?'wide':'';panel.setAttribute('aria-label',title);
 panel.innerHTML='<div class="modalHead"><h2>'+title+'</h2>'+btn('close','Close','X')+'</div><section class="body">'+html+'</section>';if(!panel.open)panel.showModal();panel.scrollTop=0;
}
function closeModal(){
 if(state.modal==='settings')stopVoice();
 stopRoute();
 if(state.modal==='result'){home();return}
 state.modal='';panel.close();if(state.view==='flight')resume();
}
panel.addEventListener('cancel',ev=>{ev.preventDefault();closeModal()});
panel.addEventListener('click',ev=>{if(ev.target===panel){const b=panel.getBoundingClientRect();if(ev.clientX<b.left||ev.clientX>b.right||ev.clientY<b.top||ev.clientY>b.bottom)closeModal()}});
function guide(){
 modal('guide','How to fly','<p>Fly through three turquoise gates, land near the centreline and stop on the amber strip. This is a simulation only.</p>'+
 [['1. Intercept the route','← →','Bank briefly, then turn back to arrest drift. Watch the signed offset and drift on the GPS. Aim for less than 1 m/s sideways.'],
 ['2. Follow the glidepath','↑ ↓','Up lowers the nose. Down raises it. Use short pitch corrections to hold the 3° descent. Wind changes your ground speed. Keep the height error near zero.'],
 ['3. Manage speed','W S','Add or reduce power. Start at 142 kt and adjust power toward 138 kt. The wind changes your ground speed.'],
 ['4. Flare','↓','At about 12 ft above the runway, hold nose up to slow your descent. Keep sink below 535 fpm and speed between 123 and 153 kt. Level the wings and arrest sideways drift.'],
 ['5. Roll out','S + Space','Reduce power to zero. Use small steering taps. Hold the brake when the stopping prediction reaches the amber mark. Release briefly if you will stop short.']].map(([t,k,p])=>'<div class="lesson"><b>'+t+'</b><kbd>'+k+'</kbd><p>'+p+'</p></div>').join('')+
 '<p class="note">Tap GPS to expand the plate. Tap the range in the top right of GPS to zoom. Two red and two white lights indicate the glidepath. More red means low. The teal dashed line shows ground track. The wind arrow points downwind. XTK shows lateral offset. The magenta speed marker is your reference speed and the amber altitude marker is flare height. On rollout the teal dot predicts a full-braking stop and the white dot marks your position. The magenta pointer marks runway course. The horizontal diamond points toward the centreline. The vertical diamond points toward the glidepath.</p><p class="note">Drag the thrust bar or hold + and −. Start flight opens the cockpit. Press C or tap the camera for chase view, then centreline and cockpit. Drag the chase view to look around the jet. Release to return. Use + and − to zoom and H to hide or show the instruments.</p><p class="note">Gates 300 · Soft landing 300 · Alignment 240 · Stop 160. Only completed manual daily flights enter the standings.</p><div class="buttons"><button class="secondary" data-act="demo">'+icon('Eye',17)+'Watch demo</button><button class="primary" data-act="fly">Start flight</button></div>')
}
const mapCredit='<a class="attribution" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>';
function plate(){
 const a=flightAirport(),s=state.view==='flight'?sim:dailyModel().initial(a);
 const opt=OFFLINE?'':'<label class="toggle">Street map on plate and GPS<input id="mapToggle" type="checkbox" '+(pref.map?'checked':'')+'></label><div id="credit" '+(!pref.map?'hidden':'')+'>'+mapCredit+'</div>';
 modal('plate','Approach map','<div class="plateTitle"><div><b>'+a.icao+' / '+esc(a.city)+'</b><p>'+esc(a.name)+'</p></div><b>RWY '+a.runway+'</b></div><div class="plateInfo"><span>COURSE <b>'+deg(a.heading)+'</b></span><span>FIELD <b>'+a.elevation+' ft</b></span><span>LANDING <b>'+a.length+' × '+a.width+' m</b></span></div>'+opt+'<div class="paper"><canvas id="plan"></canvas><canvas id="profile"></canvas></div><p class="note">Game chart only. Heights are above runway level. Built-in approaches use OurAirports runway geometry. Length runs from the modeled threshold to the far end. Simulated winds and terrain. Not for navigation.</p><div class="buttons"><a class="secondary" href="'+streetMap(a,s)+'" target="_blank" rel="noopener noreferrer">'+icon('MapPin',16)+'View location</a><button class="primary" data-act="'+(state.view==='flight'?'close':'fly')+'">'+(state.view==='flight'?'Resume':'Start flight')+'</button></div>',true);
 if(state.view==='home')exploreRoute(a);
 if($('#mapToggle'))$('#mapToggle').onchange=ev=>{pref.map=ev.target.checked;save('prefs',pref);$('#credit').hidden=!pref.map;if($('#gpsCredit'))$('#gpsCredit').hidden=!pref.map;frameTick=-1;refreshPreview();if(routePreview)return routePreview.paint();chart($('#plan'),a,s,'plan',state.view==='flight'?trail:[])};
 if(routePreview)return;
 chart($('#plan'),a,s,'plan',state.view==='flight'?trail:[]);profile($('#profile'),a,s);
}
const regions=new Intl.DisplayNames(['en'],{type:'region'});
function countryLabel(code){
 return countryCodes.includes(code)?regions.of(code):''
}
function pilotFields(){
 const options=countryCodes.map(code=>[code,countryLabel(code)]).sort((a,b)=>a[1].localeCompare(b[1]));
 const name=!pref.country&&/^GP-\d{4}$/.test(pref.name)?'':pref.name;
 return '<label>Pilot nickname<input name="name" required minlength="2" maxlength="18" placeholder="Your callsign" autocomplete="nickname" value="'+esc(name)+'"></label>'+
 '<label>Country<select name="country" required><option value="">Select your country</option>'+options.map(([code,label])=>'<option value="'+code+'" '+(code===pref.country?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>'+
 '<p class="note">'+(OFFLINE?'Your profile and scores stay in this browser.':'Verified daily bests share your nickname, country and a ghost flight path. Live counts use simulator airports only.')+'</p>'
}
function savePilot(form,settings=false){
 const f=new FormData(form),name=f.get('name').trim(),country=f.get('country');
 if(!/^[-a-zA-Z0-9_ ]{2,18}$/.test(name)){toast('Use 2–18 letters, digits, spaces, underscores or hyphens.');return false}
 if(!countryCodes.includes(country)){toast('Select your country.');return false}
 Object.assign(pref,{name,country});
 if(settings)Object.assign(pref,{audio:f.has('audio'),voice:f.has('voice'),guide:f.has('guide')});
 save('prefs',pref);return true
}
function setupPilot(fly=false){
 modal('welcome','Welcome to Glidepath','<form id="pilotSetup"><div class="pilotIntro">'+icon('PlaneTakeoff',27)+'<div><b>Create your pilot profile</b><p>Track your tries and personal best.</p></div></div>'+pilotFields()+'<button class="primary full">'+(fly?'Save and start flight':'Enter flight deck')+'</button></form>');
 $('#pilotSetup').onsubmit=e=>{
  e.preventDefault();if(!savePilot(e.target))return;
  closeModal();redrawDeck();if(fly)start(false,fly===true?null:fly);else{refreshBoard().catch(()=>{});openInvite()}
 }
}
function boardHTML(){
 const b=state.board,global=!OFFLINE&&state.globalBoard;
 const rows=global?(b.globalRows||[]):b.rows,total=global?(b.globalTotal||0):b.total;
 const tabs=OFFLINE?'':'<div class="buttons">'+[['dailyBoard','Daily'],['globalBoard','Global']].map(([action,title])=>
  '<button class="'+((title==='Global')===global?'primary':'secondary')+'" data-act="'+action+'">'+title+'</button>').join('')+'</div>';
 return '<div class="personal">'+[['Tries today',b.tries??0],['Best today',b.best??'—'],['All-time best',b.record??'—']].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
 '<div class="places"><span>'+(OFFLINE?'Device':'Daily')+' rank <b>'+rankText(b.dailyRank)+'</b></span>'+(OFFLINE?'':'<span>Global rank <b>'+rankText(b.globalRank)+'</b></span>')+'</div>'+tabs+
 '<div class="boardInfo"><b>'+(global?'All airports · All time':esc(state.a.iata)+' · RWY '+esc(state.a.runway))+'</b><span>'+total+' pilot'+(total===1?'':'s')+'</span></div>'+
 (rows.length?'<div class="scoreRow caption"><span>Rank</span><span>Pilot / Country</span><span>Tries</span><span>Best</span></div>'+rows.map(r=>'<div class="scoreRow '+(r.me?'mine':'')+'"><b>'+r.rank+'</b><strong>'+esc(r.name)+(r.me?' <small>You</small>':'')+'<small class="nation">'+esc(countryLabel(r.country))+(r.legacy?' · Classic':'')+'</small></strong><span>'+(r.tries??'—')+'</span><b>'+r.score+'</b></div>').join(''):'<div class="empty">'+icon('Trophy',40)+'<h3>Be first to land</h3><p>Complete today’s flight to set the first score.</p></div>')+
 '<p class="note">'+(OFFLINE?'Scores stay in this browser.':(global?'Top 100 all-time bests. Equal scores share a rank. Tries include all tracked daily starts.':'Top 100 daily bests. Earlier scores win ties. Each daily start counts as a try.')+(rows.some(r=>r.legacy)?' Classic scores predate try tracking.':''))+'</p>';
}
function board(){
 state.globalBoard=false;
 modal('board',OFFLINE?'Daily leaderboard':'Leaderboard','<p>'+titleDay(state.a.day)+'</p>'+(!OFFLINE?'<button class="secondary full" data-act="competition">Competition · Friends, championships &amp; live map</button>':'')+'<section id="rankings">'+boardHTML()+'</section><button class="primary full" data-act="fly">Fly challenge</button>');
 refreshBoard().catch(()=>toast('Could not refresh standings.'))
}
function logBook(){
 const rows=load('log',[]);
 modal('book','Flight logbook',(load('latestFilm')?'<button class="primary full" data-act="lastFilm">Replay last flight</button><button class="secondary full" data-act="lastAnalysis">Analyse last flight</button>':'')+'<button class="secondary full" data-act="showcase">Watch Hong Kong landing · Demo</button><button class="secondary full" data-act="sampleAnalysis">Explore sample debrief</button><p>Last 60 manual flights on this device</p>'+(rows.length?rows.map(r=>'<div class="logRow"><div><b>'+esc(r.city)+(r.aircraft?' · '+esc(r.aircraft):'')+' · '+esc(r.runway)+'</b><p>'+esc(r.day)+' · '+esc(modeTitle(r.mode))+' · '+(r.end==='Parked'?r.sink+' fpm · '+Math.abs(r.offset)+' m off':esc(r.end))+'</p></div><strong>'+r.points+'</strong></div>').join(''):'<div class="empty">'+icon('BookOpen',40)+'<h3>Your logbook is clear</h3><p>Your first approach will appear here.</p></div>')+'<button class="secondary full" data-act="home">Back to flight deck</button>')
}
function pilotXP(){
 return load('pilotXP',null)??load('log',[]).reduce((total,r)=>total+(r.mode?0:flightXP(r)),0)
}
function preferences(){
 const xp=pilotXP(),rank=pilotRank(xp);

 modal('settings','Pilot settings','<p>'+rank.name+' · '+xp+' XP · '+load('log',[]).length+' flights logged</p><p class="note">Earn 1 XP per 10 points on successful Daily Challenge landings. Progress stays on this device.</p><form id="prefs">'+pilotFields()+'<label class="toggle">Master sound<input type="checkbox" name="audio" '+(pref.audio?'checked':'')+'></label><label class="toggle">Spoken flight instructions<input type="checkbox" name="voice" '+(pref.voice!==false?'checked':'')+'></label><button type="button" class="secondary full" data-act="previewVoice">Preview instructor</button><label class="toggle">Show guidance gates<input type="checkbox" name="guide" '+(pref.guide?'checked':'')+'></label><button class="primary full">Save preferences</button></form><button class="secondary full" data-act="desk">'+icon('CalendarDays',18)+'Airport desk</button><p class="note">'+(OFFLINE?(persistent?'Offline edition · Scores and schedules stay on this device.':'Storage unavailable. Progress lasts until you close this page.'):'Connected edition · Shared, replay-checked scores.')+' Daily reset at 00:00 IST.</p><p class="note">Glidepath 3D · v'+VERSION+'</p>');
 $('#prefs').onsubmit=e=>{e.preventDefault();if(!savePilot(e.target,true))return;stopVoice();home();refreshBoard().catch(()=>{});toast('Preferences saved')};
}
let scheduledEntries=[],draft=null;
async function desk(){
 if(!OFFLINE&&!state.admin&&!state.adminKey){
  modal('unlock','Airport desk','<p>Only the owner can schedule an airport. Enter the owner key set on your server.</p><form id="unlock"><label>Owner key<input type="password" name="key" autocomplete="off" required></label><button class="primary full">Unlock schedule</button></form>');
  $('#unlock').onsubmit=e=>{e.preventDefault();state.adminKey=new FormData(e.target).get('key');desk()};return;
 }
 try{scheduledEntries=OFFLINE?Object.values(load('schedule',{})).filter(a=>a.day>=state.a.day).map(flight=>({flight})).sort((a,b)=>a.flight.day.localeCompare(b.flight.day)):(await api('schedule')).entries}
 catch(e){state.adminKey='';toast(e.message);return}
 modal('desk','Airport desk','<p>Schedule a runway for a date in India. Unassigned days cycle through seven airports. '+(OFFLINE?'This edition changes only this device.':'Changes apply to all players on this server.')+'</p><div class="buttons"><button class="primary" data-act="new">'+icon('Plus',18)+'Add airport</button><button class="secondary" data-act="example">'+icon('Download',17)+'Sample JSON</button></div><label class="uploader">'+icon('Upload')+' Import airport JSON<input type="file" accept=".json,application/json" id="file"></label><h3>Schedule · IST</h3><div id="agenda"></div>'+(state.adminKey?'<button class="secondary full" data-act="lock">Lock desk</button>':''),true);
 const dates=[...new Set([...Array.from({length:7},(_,i)=>plusDays(state.a.day,i)),...scheduledEntries.map(e=>e.flight.day)])].sort();
 $('#agenda').innerHTML=dates.map(d=>{
  const entry=scheduledEntries.find(e=>e.flight.day===d),a=entry?.flight||scheduled(d);
  return '<button class="agendaRow" data-act="edit" data-day="'+d+'"><div><b>'+esc(a.city)+' · '+a.runway+'</b><p>'+titleDay(d)+'</p></div><span>'+(entry?'Custom':'Rotation')+'</span>'+icon('ChevronRight',16)+'</button>'
 }).join('');
 $('#file').onchange=async e=>{const f=e.target.files?.[0];if(!f)return;try{if(f.size>16000)throw Error('Maximum upload size is 16 KB.');const parsed=JSON.parse(await f.text());editor(validate(parsed,state.a.day))}catch(err){toast(err.message);e.target.value=''}};
}
function downloadJSON(a){
 const url=URL.createObjectURL(new Blob([JSON.stringify(a,null,2)],{type:'application/json'}));const link=document.createElement('a');link.download=a.day+'-'+a.icao+'.json';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const labels={day:'Challenge date (IST)',city:'City',iata:'IATA',icao:'ICAO',name:'Airport name',runway:'Runway ID',heading:'Course (°)',length:'Length (m)',width:'Width (m)',lat:'Latitude',lon:'Longitude',elevation:'Field elevation (ft)',wind:'Wind from (°)',speed:'Wind (kt)',light:'Lighting'};
function editor(a){
 draft={...a};modal('edit','Schedule an airport','<form id="editor"><div class="fields">'+Object.keys(labels).map(k=>{
  const n=typeof a[k]==='number';
  return '<label class="'+(k==='name'?'spanAll':'')+'">'+labels[k]+(k==='light'?'<select name="light">'+['Day','Dusk','Night'].map(v=>'<option '+(v===a.light?'selected':'')+'>'+v+'</option>').join('')+'</select>':'<input name="'+k+'" required type="'+(k==='day'?'date':n?'number':'text')+'" '+(n?'step="any"':k==='day'?'min="'+state.a.day+'" max="'+plusDays(state.a.day,366)+'"':'')+' value="'+esc(a[k])+'">')+'</label>'
 }).join('')+'</div><p class="note">Use the landing segment midpoint and true course. Runways must be 1,800–6,000 m long and 30–90 m wide. Wind limit 28 kt.</p><div class="buttons"><button class="secondary" type="button" data-act="desk">Cancel</button><button class="primary">Review flight</button></div></form>',true);
 $('#editor').onsubmit=e=>{e.preventDefault();const fields=new FormData(e.target);
  for(const k in labels)draft[k]=typeof a[k]==='number'?Number(fields.get(k)):fields.get(k).trim();
  for(const k of ['iata','icao','runway'])draft[k]=draft[k].toUpperCase();
  try{draft=validate(draft,state.a.day)}catch(err){return toast(err.message)}
  const d=draft,exists=scheduledEntries.some(v=>v.flight.day===d.day);
  modal('review','Review daily flight','<div class="plateTitle"><div><b>'+esc(d.city)+' · '+d.icao+'</b><p>'+titleDay(d.day)+'</p></div><b>RWY '+d.runway+'</b></div><canvas id="plan"></canvas><p>'+d.length+' × '+d.width+' m · '+deg(d.heading)+' · '+d.light+' · '+deg(d.wind)+' wind at '+d.speed+' kt</p><p class="note">'+(exists?'Replaces the custom flight. ':'Overrides the rotation. ')+(d.day===state.a.day?'Changing today’s course opens a new ranking and invalidates active flights.':'The challenge becomes available at midnight IST.')+'</p><div class="buttons"><button class="secondary" data-act="backEdit">Edit</button><button class="primary" data-act="schedule">Confirm schedule</button></div>');
  chart($('#plan'),d,initial(d),'plan');
 };
}
async function commitSchedule(){
 const d=validate(draft,state.a.day),old=scheduledEntries.find(x=>x.flight.day===d.day);
 if(OFFLINE){save('schedule',{...load('schedule',{}),[d.day]:d})}
 else await api('schedule',{flight:d,replace:old?.rev});
 await boot();await desk();toast('Scheduled '+d.city+' for '+d.day);
}
function act(id,el){
 if(Object.hasOwn(flightModes,id))return practiceMenu(id);
 switch(id){
  case 'motion':deckPaused=!preview.paused;preview.paused=deckPaused;redrawDeck();return;
  case 'viewpoint':preview.external=!preview.external;redrawDeck();return;
  case 'hangar':return inspectAircraft();
  case 'fleetFly':{
   const code=$('#fleetSelect').value;
   save('fleetChoice',code);home();return practiceMenu('free',code)
  }
  case 'spin':return inspection?.toggle();
  case 'less':return inspection?.adjust(-.08);
  case 'more':return inspection?.adjust(.08);
  case 'range':if(state.view==='flight'&&(!paused||$('.watchFlight'))){gpsRange=(gpsRange+1)%3;frameTick=-1;refreshPreview();toast(['GPS · Automatic range','GPS · 900 m','GPS · 3,600 m'][gpsRange])}return;
  case 'hide':return toggleInstruments();
  case 'home':return leave();
  case 'retry':return boot();
  case 'previewVoice':return previewVoice();
  case 'sound':pref.audio=!pref.audio;save('prefs',pref);if(state.view==='home')redrawDeck();else el.innerHTML=icon(pref.audio?'Volume2':'VolumeX');if(pref.audio)enableAudio();volume();return toast(pref.audio?'Sound on':'Sound off');
  case 'settings':case 'profile':return preferences();
  case 'desk':return desk();
  case 'lock':state.adminKey='';return home();
  case 'example':return downloadJSON(scheduled(plusDays(state.a.day,1)));
  case 'new':return editor(scheduled(plusDays(state.a.day,1)));
  case 'edit':return editor(scheduledEntries.find(r=>r.flight.day===el.dataset.day)?.flight||scheduled(el.dataset.day));
  case 'backEdit':return editor(draft);
  case 'schedule':return commitSchedule();
  case 'plate':if(state.view==='flight')pause(false);return plate();
  case 'guide':return guide();
  case 'globalBoard':case 'dailyBoard':state.globalBoard=el.dataset.act==='globalBoard';$('#rankings').innerHTML=boardHTML();return;
  case 'ghostPractice':return practiceRace();
  case 'competition':return competition();
  case 'card':return resultCard();
  case 'race':return race(el.dataset.code);
  case 'invite':return invite();
  case 'board':if(state.view==='result')home();return board();
  case 'cinema':return cinema(resultFilm);
  case 'lastFilm':return cinema(load('latestFilm'));
  case 'showcase':return cinema(showcase());
  case 'book':return logBook();
  case 'awards':return showAwards();
  case 'service':if(state.view==='result')home();return careerDesk(el.dataset.tab);
  case 'duty':return careerLaunch(el.dataset.job);
  case 'debrief':return landingAnalysis(resultFilm);
  case 'lastAnalysis':return landingAnalysis(load('latestFilm'));
  case 'sampleAnalysis':return landingAnalysis(showcase());
  case 'career':return showCareer();
  case 'online':return location.assign('https://glidepath-3d.pages.dev/');
  case 'fly':return start(false);
  case 'demo':return start(true);
  case 'pause':return pause(true);
  case 'camera':return changeView();
  case 'close':return closeModal();
  case 'resubmit':return recordOnline(pendingFlight);
 }
}
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-act]');if(!el||el.disabled)return;Promise.resolve(act(el.dataset.act,el)).catch(err=>toast(err.message))});
