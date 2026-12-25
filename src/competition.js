// Competition lives on the connected server. Presence is intentionally coarse:
// only an airport identifier is shared while a simulated flight is in progress.
let traffic=null,trafficRequest=0,leagueRequest=0,activeRace=null;
async function reportTraffic(){
 if(OFFLINE||document.hidden||!state.ready)return;
 const request=++trafficRequest;
 const field=state.view==='flight'&&!paused?flightAirport().iata:null;
 try{
  const result=await api('presence',{field});
  if(request!==trafficRequest)return;
  traffic=result
 }catch{if(request===trafficRequest)traffic=null}
 if(state.view==='home'&&!panel.open)redrawDeck();
 if($('#radar'))$('#radar').innerHTML=radarMarkup()
}
function radarMarkup(){
 const fields=traffic?.fields||[],count=fields.reduce((n,r)=>n+r.n,0);
 const airports=[state.a,...practiceAirports];
 const point=a=>[Math.round(360+a.lon*2),Math.round(180-a.lat*2)];
 const marks=fields.map(({field,n})=>{
  const a=airports.find(x=>x.iata===field);
  if(!a)return '';
  const [x,y]=point(a);
  return '<g transform="translate('+x+' '+y+')"><title>'+esc(field)+' · '+n+'</title><circle r="12" fill="#79ebca40"/><circle r="5" fill="#82ffdc"/></g>'
 }).join('');
 const [x,y]=point(state.a);
 return '<div class="trafficHead"><b>'+(traffic?traffic.online+' online':'Live count unavailable')+'</b><span>'+(traffic?count+' flying':'')+'</span></div>'+
 '<svg role="img" aria-label="Live simulator airports" viewBox="0 0 720 320"><defs><pattern id="grid8" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#395557" stroke-width="1"/></pattern></defs><path fill="#234442" d="'+landPath+'"/><rect width="720" height="320" fill="url(#grid8)"/><circle cx="'+x+'" cy="'+y+'" r="8" stroke="#ff925b" stroke-width="3" fill="none"/>'+marks+'</svg>'+
 '<div class="radarLegend"><span>◯ Daily · '+esc(state.a.iata)+'</span><span>● Airborne &amp; rollout</span></div>'+
 '<div class="airportsLive">'+fields.map(g=>'<span>'+esc(g.field)+' × '+g.n+'</span>').join('')+'</div>'
}
function competition(){
 if(OFFLINE)return board();
 if(state.view==='result')home();
 const options=countryCodes.map(c=>[c,countryLabel(c)]).sort((a,b)=>a[1].localeCompare(b[1]));
 modal('competition','Competition','<div class="raceHero"><small>DAILY DUEL &nbsp; / &nbsp; '+esc(state.a.icao)+' · RWY '+esc(state.a.runway)+'</small><div id="rival"></div>'+
 '<button class="secondary full" data-act="ghostPractice">Practice against instructor ghost</button>'+
 '<div class="buttons"><button class="primary" data-act="invite">Copy challenge link</button><button class="secondary" data-act="board">Leaderboard</button></div><p class="note" id="inviteInfo"></p></div>'+
 '<div class="leagueTabs">'+[['week','Weekly'],['month','Monthly'],['country','Country'],['live','Live map']].map(([k,v])=>'<button data-scope="'+k+'">'+v+'</button>').join('')+'</div>'+
 '<div id="countryBox" hidden><label>Daily standings by country<select id="leagueCountry">'+options.map(([c,n])=>'<option value="'+c+'" '+(c===(pref.country||'IN')?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label></div>'+
 '<section id="standings"></section>',true);
 for(const button of panel.querySelectorAll('[data-scope]'))button.onclick=()=>league(button.dataset.scope);
 $('#leagueCountry').onchange=()=>league('country');
 rivalSummary();league('week');
 refreshBoard().then(rivalSummary).catch(()=>toast('Standings unavailable.'))
}
function rivalSummary(){
 if(!$('#rival'))return;
 const rival=state.board.leader;
 $('#rival').innerHTML=rival?'<h3>'+esc(rival.name)+' <strong>'+rival.score+' pts</strong></h3><button data-act="race" data-code="'+esc(rival.code)+'" class="secondary full">Race leading ghost</button>':
 '<h3>Set the first ghost</h3><button data-act="fly" class="secondary full">Fly today’s challenge</button>';
 $('#inviteInfo').textContent=(state.board.invite?'Your link follows your verified best today.':'Share today’s runway. A new verified best unlocks your ghost.')+
 (['localhost','127.0.0.1'].includes(location.hostname)?' Local links work on this computer only.':'')
}
async function league(scope){
 const ticket=++leagueRequest,box=$('#standings');
 for(const b of panel.querySelectorAll('[data-scope]'))b.setAttribute('aria-pressed',String(b.dataset.scope===scope));
 $('#countryBox').hidden=scope!=='country';
 if(scope==='live'){
  box.innerHTML='<div id="radar">'+radarMarkup()+'</div><p class="note">Active in the last 45 seconds · Simulator airports only. Updates every 15 seconds. Land outlines by Natural Earth.</p>';
  return reportTraffic()
 }
 box.textContent='Loading standings…';
 try{
  const b=await api('competition?scope='+scope+(scope==='country'?'&country='+$('#leagueCountry').value:''));
  if(ticket!==leagueRequest||!box.isConnected)return;
  box.innerHTML='<div class="places"><span>Your rank <b>'+rankText(b.rank)+'</b></span><span>'+b.total+' pilots · '+(b.points??'—')+' pts for you</span></div>'+
   '<p class="note">'+(scope==='country'?'Today’s verified bests by country.':'One verified best per day, added together. '+b.from+' to '+b.day+' IST.')+' Equal totals share rank.</p>'+
   (b.rows.length?'<div class="scoreRow caption"><span>Rank</span><span>Pilot</span><span>Days</span><span>Pts</span></div>'+b.rows.map(r=>'<div class="scoreRow '+(r.me?'mine':'')+'"><b>'+r.rank+'</b><strong>'+esc(r.name)+(r.me?' · You':'')+'<small class="nation">'+esc(countryLabel(r.country))+'</small></strong><span>'+r.days+'</span><b>'+r.score+'</b></div>').join(''):'<p class="empty">No verified landings yet.</p>')
 }catch(e){if(ticket===leagueRequest)box.textContent=e.message}
}
async function invite(){
 const url=new URL('/',location.origin);
 url.hash=state.board.invite?'race='+state.board.invite:'daily='+encodeURIComponent(state.contest);
 try{await navigator.clipboard.writeText(url.href);toast('Challenge link copied')}
 catch{
  const input=document.createElement('input');input.readOnly=true;input.value=url.href;
  input.setAttribute('aria-label','Challenge link');$('#inviteInfo').replaceChildren(input);input.select()
 }
}
async function openInvite(){
 const hash=new URLSearchParams(location.hash.slice(1));
 if(OFFLINE||(!hash.has('race')&&!hash.has('daily'))||panel.open)return;
 history.replaceState(null,'',location.pathname+location.search);
 try{
  const code=hash.get('race');
  if(!code&&hash.get('daily')!==state.contest)throw Error('That daily challenge has ended.');
  const rival=code?await api('race?code='+encodeURIComponent(code)):null;
  if(state.view!=='home'||panel.open)return;
  modal('invitation','Friend challenge','<div class="raceHero"><small>'+esc(state.a.city)+' / RWY '+esc(state.a.runway)+'</small><h3>'+(rival?'Beat '+esc(rival.name)+' · '+rival.score+' pts':'Fly today’s approach')+'</h3><p>One ranked try starts when you take control. Highest landing score wins.</p><button class="primary full" data-act="'+(rival?'race':'fly')+'" data-code="'+esc(code)+'">Accept challenge</button></div>')
 }catch(e){toast(e.message)}
}
async function race(code){
 const race=await api('race?code='+encodeURIComponent(code));
 if(state.view!=='home'||!['invitation','competition'].includes(state.modal))return;
 if(state.contest!==race.contest)throw Error('Challenge changed. Refresh the deck.');
 if(!pref.country)return setupPilot(race);
 return start(false,race)
}
function practiceRace(){
 if(starting)return;
 const a={...state.a,mode:'free',aircraft:'A320'},s=initial(a),samples=[];
 const capture=()=>samples.push([s.t,s.x,s.h,s.z,s.bank,s.yaw,s.stick,s.touch?.z??null]);
 capture();
 while(!s.end){
  step(s,coach(s,a),a);
  if(s.t%12===0||s.end)capture()
 }
 if(s.end!=='Parked')return toast('Instructor unavailable in these conditions.');
 state.practice=a;
 return start(false,{contest:state.contest,name:'Instructor',score:s.points,samples,practice:true})
}
function ghostPose(samples,t){
 const i=Math.min(Math.floor(t/12),samples.length-2),a=samples[i],b=samples[i+1];
 const mix=bound((t-a[0])/(b[0]-a[0]),0,1);
 const [,x,h,z,bank,yaw,stick]=a.slice(0,7).map((v,k)=>v+(b[k]-v)*mix);
 const contact=b[7]??a[7];
 return {t,x,h,z,bank,yaw,stick,touch:contact!=null&&z>=contact?{z:contact}:null}
}
function resultCard(){
 const a=resultFilm.airport,r=flightResult,c=document.createElement('canvas');
 c.width=1200;c.height=630;
 const ctx=c.getContext('2d'),bg=ctx.createLinearGradient(0,0,1200,630);
 bg.addColorStop(0,'#132725');bg.addColorStop(1,'#070a10');ctx.fillStyle=bg;ctx.fillRect(0,0,1200,630);
 ctx.save();ctx.translate(970,320);ctx.rotate(.38);ctx.fillStyle='#202c34';ctx.fillRect(-134,-500,268,1000);
 ctx.fillStyle='#81929a';for(const x of [-123,121])ctx.fillRect(x,-500,3,1000);
 for(let y=-480;y<500;y+=70)ctx.fillRect(-4,y,8,34);
 ctx.fillStyle='#ff8650';ctx.fillRect(-132,65,264,8);ctx.restore();
 const print=(txt,x,y,size,color='#f6fafb')=>{ctx.fillStyle=color;ctx.font='650 '+size+'px Geist, sans-serif';ctx.fillText(txt,x,y,700)};
 print('GLIDEPATH   /   '+(a.mode?'PRACTICE':OFFLINE?'OFFLINE':pendingFlight?.verified?'VERIFIED DAILY':'LOCAL RESULT'),65,81,26,'#74efd4');
 print(a.city+'  ·  '+a.iata+' / '+a.runway,65,168,49);
 print(r.points+' / 1,000',58,324,110);
 print(pref.name+'   ·   '+aircraftFor(a).code+'   ·   '+a.day,65,404,30,'#ff9965');
 print(r.sink+' fpm    /    '+Math.abs(r.offset)+' m off centre    /    '+Math.abs(r.stop)+' m '+(r.stop<0?'short':'long'),65,550,26);
 const link=document.createElement('a');link.download='Glidepath-'+a.iata+'-'+a.day+'.png';link.href=c.toDataURL('image/png');link.click()
}
