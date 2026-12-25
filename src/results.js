// Score caps follow the four components returned by the flight engine.
// A failed approach can still have telemetry, but never earns partial credit.
function scoreRows(r){
 const rows=[
  ['Waypoints','Approach gates',r.gates+' / 3',300],
  ['PlaneLanding','Touchdown',r.sink==null?'—':r.sink+' fpm',300],
  ['Crosshair','Centreline',r.offset==null?'—':r.offset===0?'0.0 m':lateral(r.offset),240],
  ['Flag','Stop accuracy',stopLabel(r.stop),160]
 ];
 return rows.map(([symbol,title,metric,cap],i)=>({symbol,title,metric,cap,points:r.end==='Parked'?r.parts[i]:0}))
}
function stopLabel(n){
 return n==null?'—':n===0?'On target':Math.abs(n)+' m '+(n<0?'short':'long')
}
function scoreDial(r){
 const ok=r.end==='Parked';
 return `<div class="scoreDial" style="--earned:${ok?r.points/10:0}">
  <svg viewBox="0 0 200 200" aria-hidden="true">
   <circle cx="100" cy="100" r="93" stroke="#525962" stroke-width="5" stroke-dasharray="1 4.84"/>
   <circle cx="100" cy="100" r="81" stroke="#272a2f" stroke-width="9"/>
   <circle class="sweep" cx="100" cy="100" r="81" pathLength="100" stroke="currentColor" stroke-width="9" transform="rotate(-90 100 100)"/>
  </svg><div><small>${ok?'Score':'No score'}</small><strong>${ok?r.points:0}</strong><span>/ 1,000</span></div>
 </div>`
}
function resultBody(d,film,rewards='',rival=null,daily=false){
 const {a,stats:r,notes}=d,ok=r.end==='Parked',f=aircraftFor(a),margin=f.engines===1?10:15;
 const why={'Long landing':'Aim for the white touchdown blocks and avoid floating down the runway.','Excessive drift':'Crab into the wind. Keep drift below 3.6 m/s at touchdown.','Unsafe touchdown speed':'Touch down between '+(f.ref-margin)+' and '+(f.ref+margin)+' kt.','Wing strike':'Roll level before touchdown.','Stall':'Target '+f.ref+' kt. Add power with W.','Runway excursion':'Steer gently after touchdown and keep the stripe under the aircraft.','Hard impact':'Pull the nose up near '+Math.round(f.flare/.3048)+' ft to soften the landing.','Short of the runway':'Raise the nose briefly when you are below the glidepath.','Outside the runway':'Turn into the wind earlier to arrest the drift.','Runway overrun':'At touchdown, cut power and watch the projected stop.'};
 const rows=scoreRows(r);
 const action=(act,symbol,name,cls='')=>`<button class="${cls}" data-act="${act}">${icon(symbol,17)}${name}</button>`;
 const status=film.demo?'Instructor demo · Score not submitted':!ok?'No points awarded':a.mode?modeTitle(a.mode)+' · Saved to logbook':OFFLINE?'Device leaderboard · '+pref.name:'Checking flight…';
 const duel=rival?.practice&&ok?'Instructor · '+rival.score+' pts · '+(r.points>rival.score?'You win':r.points===rival.score?'Draw':'Instructor wins'):'';
 const tools=[
  ok&&!film.demo&&action('card','Download','Landing card'),
  ok&&daily&&action('competition','Users','Challenge friends'),
  ok&&!film.demo&&!a.mode&&action('board','Trophy','Leaderboard'),
  a.job&&action('service','Award','Pilot career')
 ].filter(Boolean).join('');
 const note=ok?notes[0]:why[r.end]||notes[0];
 return `<div class="reportRoute"><strong>${icon('PlaneLanding',19)}${esc(a.city)}</strong><span>${esc(a.icao)} · RWY ${esc(a.runway)}</span><span>${f.code} · ${Math.floor(d.end.t/HZ/60)}:${pad(Math.floor(d.end.t/HZ)%60)}</span></div>
 <div class="scoreGrid">
 ${scoreDial(r)}
 <div class="scoreRows"><div class="reportLabel">Score breakdown <span>Earned / Max</span></div>
 ${rows.map(({title,symbol,metric,points,cap},i)=>`<div class="scoreRowFlight" style="--order:${i}">
 <div>${icon(symbol,16)}<strong>${title}</strong><span>${metric}</span><b>${points} <small>/ ${cap}</small></b></div>
 <div class="scoreRail"><i style="width:${100*points/cap}%"></i></div></div>`).join('')}</div></div>
 <div class="reportDetails">
 <section><div class="reportLabel">Runway ${esc(a.runway)} <span>${a.length.toLocaleString('en-US')} m</span></div>${runwayDiagram(d)}${traceKey(d)}</section>
 <section><div class="reportLabel">${icon('Radio',16)} Instructor</div><p>${esc(note)}</p></section>
 </div>
 <div class="reportWatch">${action('cinema','Play','Cinematic replay')}${action('debrief','Activity','Landing analysis')}</div>
 <div class="flightStatus">${rewards}${duel?'<p>'+duel+'</p>':''}<p id="verification" role="status">${esc(status)}</p></div>
 ${tools?'<div class="reportTools">'+tools+'</div>':''}
 <div class="reportExit">${action('home','ChevronLeft','Flight deck')}${action('fly','PlaneTakeoff',film.demo?'Your turn':'Fly again','primary')}</div>`
}
function showFlightReport(film,rewards,rival,daily){
 const d=analyseFlight(film),ok=d.end.end==='Parked';
 modal('result',ok?'Landing complete':d.end.end,resultBody(d,film,rewards,rival,daily),true);
 panel.classList.add('flightReport');
 const title=panel.querySelector('h2');
 title.tabIndex=-1;title.focus({preventScroll:true});
 title.insertAdjacentHTML('afterbegin',icon(ok?'CircleCheck':'CircleAlert',24));
 title.classList.toggle('unsuccessful',!ok)
}
// Generate a read-only instructor recording for the local review link.
function previewReport(){
 home();
 resultFilm=showcase({...state.a});
 state.view='result';
 showFlightReport(resultFilm)
}
