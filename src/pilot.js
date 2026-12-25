// Connected standings use the server's ranks, including ties and ranks beyond the top 100.
// XP, licences and milestones belong to the pilot on this device.
function pilotPanel(id,title,body){
 const pages=[['board','Trophy','Leaderboard'],['profile','User','Profile'],['service','PlaneTakeoff','Career'],['awards','Medal','Achievements']];
 modal(id,title,body,true);
 panel.classList.add('pilotPanel');
 panel.querySelector('h2').outerHTML='<nav aria-label="Pilot screens">'+pages.map(([key,glyph,label])=>
  `<button data-act="${key}" ${key===id?'aria-current="page"':''}>${icon(glyph,17)}${label}</button>`).join('')+'</nav>';
 const heading=panel.querySelector('h2');
 heading.tabIndex=-1;heading.focus({preventScroll:true})
}
function flightMapArt(){
 return `<svg class="flightMapArt" aria-hidden="true" viewBox="0 0 720 320">
 <defs><pattern id="mapMesh" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.9" fill="#fea27a"/></pattern></defs>
 <path fill="url(#mapMesh)" opacity=".47" d="${landPath}"/>
 <g fill="none" stroke="#ff9865" stroke-width="2"><path opacity=".6" class="flightRoute" stroke-dasharray="6 7" d="M112 104Q210 0 356 79T605 112"/><path d="M235 231Q383 9 527 125"/></g>
 <g fill="#ffac78"><circle cx="112" cy="104" r="6"/><circle cx="356" cy="79" r="6"/><circle cx="605" cy="112" r="6"/><circle cx="235" cy="231" r="6"/><circle cx="527" cy="125" r="6"/><circle class="beacon" cx="527" cy="125" r="17" opacity=".28"/></g>
 <path fill="#fff2db" transform="translate(440 78) rotate(8)" d="M-18 0l-8-9h5l10 5h8l-12-23h6L9-4h13q13 4 0 8H9L-9 27h-6L-3 4h-8l-10 5h-5z"/></svg>`
}
function pilotHero(kicker,title,detail,action=''){
 return `<section class="pilotHero">${flightMapArt()}<small>${kicker}</small><h2>${title}</h2><div>${detail}</div>${action}</section>`
}
function statStrip(items){
 return '<div class="pilotStats'+(items.length===4?' localStats':'')+'">'+items.map(([glyph,k,v])=>`<div>${icon(glyph,17)}<span>${k}</span><b>${esc(v??'—')}</b></div>`).join('')+'</div>'
}
function standingsFor(b,global){
 const rows=global?b.globalRows||[]:b.rows||[];
 return {rows,total:global?b.globalTotal||0:b.total||0,rank:global?b.globalRank:b.dailyRank,
  tries:global?b.totalTries??rows.find(row=>row.me)?.tries:b.tries,best:global?b.record:b.best}
}
function rankStats(b){
 const all=standingsFor(b,true);
 return statStrip(OFFLINE?[['Trophy','Device rank',rankText(b.dailyRank)],['RotateCcw','Tries today',b.tries],['Star','Best today',b.best],['Award','Best ever',b.record]]:
  [['Globe','Global rank',rankText(all.rank)],['RotateCcw','Total tries',all.tries],['Trophy','All-time best',all.best]])+
  (OFFLINE?'':statStrip([['Flag','Daily rank',rankText(b.dailyRank)],['RotateCcw','Tries today',b.tries],['Star','Best today',b.best]]))
}
function boardHTML(b,global){
 const {rows,total,rank,tries,best}=standingsFor(b,global);
 const stage=global?'All airports · All time':esc(state.a.iata)+' · RWY '+esc(state.a.runway);
 const explanation=OFFLINE?'Device scores stay in this browser.':(global?'Equal best scores share a rank. Total tries include all tracked daily starts.':'Earlier landings win ties. Every daily start counts as a try.')+(rows.some(r=>r.tries==null)?' A dash in Tries means no attempts were tracked.':'');
 const list=rows.map(r=>`<tr class="${r.me?'own':''}"><td><span class="rankNo place${r.rank}">${rankText(r.rank)}</span></td>
 <td><div class="pilotCell"><span class="pilotInitials">${esc((r.name||'GP').slice(0,2).toUpperCase())}</span><div><strong>${esc(r.name)}</strong>${r.me?'<em>You</em>':''}<small>${esc(countryLabel(r.country)||'—')}${r.legacy?' · Classic':''}</small></div></div></td>
 <td>${r.tries??'—'}</td><td>${r.score}</td></tr>`).join('');
 return statStrip([['Trophy',global?'Global rank':OFFLINE?'Device rank':'Daily rank',rankText(rank)],['RotateCcw',global?'Total tries':'Tries today',tries],['Star',global?'All-time best':'Best today',best]])+
 `<div class="standingsHead"><strong>${stage}</strong><span>${total.toLocaleString('en-US')} pilot${total===1?'':'s'}${total>100?' · Top 100':''}</span></div>
 ${rows.length?`<div class="rankingScroll"><table class="rankTable"><thead><tr><th>Rank</th><th>Pilot</th><th>Tries</th><th>Best</th></tr></thead><tbody>${list}</tbody></table></div>`:
 '<div class="clearBoard">'+icon('Trophy',30)+'<b>No scores yet</b><span>Complete a daily landing to set the first score.</span></div>'}
 <p class="pilotHint">${explanation}</p>`
}
function updateStandings(){
 const list=$('#rankings'),stats=$('#profileStats');
 if(stats){const html=rankStats(state.board);if(stats.saved!==html){stats.innerHTML=html;stats.saved=html}}
 if(!list)return;
 const global=!!state.globalBoard;
 for(const button of panel.querySelectorAll('.boardSwitch button'))button.setAttribute('aria-pressed',String((button.dataset.act==='globalBoard')===global));
 const summary=panel.querySelector('.pilotHero>div');
 summary.textContent=global?'Best daily score per pilot across all airports':titleDay(state.a.day)+' · Daily reset at 00:00 IST';
 const html=boardHTML(state.board,global);
 if(list.saved===html)return;
 const scroll=list.dataset.scope===String(global)?list.querySelector('.rankingScroll')?.scrollTop:0;
 list.dataset.scope=global;list.saved=html;list.innerHTML=html;
 if(scroll)list.querySelector('.rankingScroll')?.scrollTo(0,scroll)
}
function board(global=true){
 state.globalBoard=!OFFLINE&&global;
 const tabs=OFFLINE?'':`<div class="boardSwitch"><button data-act="globalBoard">${icon('Globe',16)}Global</button><button data-act="dailyBoard">${icon('CalendarDays',16)}Daily</button></div>`;
 pilotPanel('board','Leaderboard',pilotHero(OFFLINE?'Local standings':'Flight standings','Leaderboard',titleDay(state.a.day)+' · Midnight reset (IST)')+tabs+
 '<section id="rankings"></section><div class="pilotActions">'+(OFFLINE?'':'<button class="secondary" data-act="competition">'+icon('Users',17)+'Competition</button>')+'<button class="primary" data-act="fly">'+icon('PlaneTakeoff',18)+'Fly challenge</button></div>');
 updateStandings();refreshBoard().catch(()=>toast('Could not refresh standings.'))
}
function levelGauge({xp,rank}){
 return `<div class="levelGauge"><div><strong>${rank.name}</strong><b>${xp.toLocaleString('en-US')} XP</b></div>
 <div class="xpLine" role="meter" aria-label="Pilot level progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(rank.fraction*100)}"><i style="width:${100*rank.fraction}%"></i></div>
 <small>${rank.next?(rank.next-xp).toLocaleString('en-US')+' XP to '+rank.nextName:'Highest level reached'}</small></div>`
}
function showProfile(){
 const snap=pilotSnapshot(),{earned,awards}=snap,book=serviceRecord();
 const pilot=esc(pref.name),country=esc(countryLabel(pref.country)||'Select your country');
 pilotPanel('profile','Pilot profile',pilotHero('Pilot profile',pilot,country+' · '+snap.rank.name,
  '<button data-act="editPilot">'+icon('User',15)+'Edit profile</button>')+
 `<div class="pilotLevel">${levelGauge(snap)}<button data-act="awards">${icon('Medal',25)}<span>Achievements<b>${earned} / ${awards.length}</b></span>${icon('ChevronRight',16)}</button></div>
 <div class="standingsHead"><strong>Flight record</strong><button data-act="board">Leaderboard ${icon('ChevronRight',15)}</button></div>
 <section id="profileStats">${rankStats(state.board)}</section>
 <div class="pilotLinks"><button data-act="service">${icon('Plane',18)}Pilot career <span>${Object.keys(book.stamps).length} airport${Object.keys(book.stamps).length===1?'':'s'}</span></button>
 <button data-act="awards">${icon('CalendarDays',18)}Daily streak <span>${snap.streak.current} day${snap.streak.current===1?'':'s'}</span></button></div>
 <div class="pilotActions"><button class="secondary" data-act="settings">${icon('Settings',16)}Settings</button><button class="secondary" data-act="book">${icon('BookOpen',16)}Logbook</button></div>`);
 refreshBoard().catch(()=>toast('Could not refresh standings.'))
}
function editPilot(){
 pilotPanel('profile','Edit pilot profile','<form class="pilotEdit" id="pilotEdit"><h2>Edit profile</h2>'+pilotFields()+'<div class="pilotActions"><button type="button" class="secondary" data-act="profile">Cancel</button><button class="primary">Save profile</button></div></form>');
 $('#pilotEdit').onsubmit=e=>{
  e.preventDefault();if(!savePilot(e.target))return;
  redrawDeck();showProfile();toast('Profile saved')
 }
}
function showAwards(){
 const snap=pilotSnapshot(),{awards,earned,p,streak}=snap;
 const goals=[[p.landings,1],[Number(!!p.gates),1],[Number(!!p.precise),1],[p.best,900],[streak.longest,3],[p.best,1000],[streak.longest,7],[p.landings,25]];
 const badges=awards.map(([glyph,title,goal,won],i)=>{
  const [value,max]=goals[i];
  return `<article class="awardCard ${won?'won':''}"><div class="badgeIcon">${icon(glyph,24)}</div><div><strong>${title}</strong><p>${goal}</p>
  <div class="xpLine"><i style="width:${100*Math.min(1,value/max)}%"></i></div></div>
  <small>${icon(won?'CircleCheck':'Lock',13)}${won?'Earned':value+' / '+max}</small></article>`
 }).join('');
 const levels=[0,250,1000,3000].map(n=>`<span class="${n<=snap.xp?'reached':''}">${pilotRank(n).name}<small>${n} XP</small></span>`).join('');
 pilotPanel('awards','Achievements',pilotHero('Daily challenges','Achievements',earned+' of '+awards.length+' earned · '+snap.xp+' XP')+
 statStrip([['PlaneLanding','Landings',p.landings],['CalendarDays','Day streak',streak.current],['Flag','Longest streak',streak.longest]])+
 `<div class="awardGrid">${badges}</div><div class="rankSteps">${levels}</div>
 <p class="pilotHint">Land manually in the Daily Challenge to earn badges and keep your streak. Each successful landing earns 1 XP per 10 points. The day resets at midnight IST.</p>
 <div class="pilotActions"><button class="secondary" data-act="service">Pilot career</button><button class="primary" data-act="fly">Fly challenge</button></div>`)
}
