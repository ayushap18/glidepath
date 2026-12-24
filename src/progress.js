// Daily wins survive logbook rotation. Use the challenge date, including across midnight.
function rankText(n){return n?'#'+n.toLocaleString('en-US'):'—'}
function addFlight(p,f){
 if(f.mode||f.end!=='Parked')return p;
 const days=p.days.includes(f.day)?p.days:[...p.days,f.day].sort();
 return {days,landings:p.landings+1,best:Math.max(p.best,f.points),gates:p.gates||f.gates===3,
  precise:p.precise||(f.stop!=null&&Math.abs(f.stop)<=10)}
}
function progressData(){
 const stored=load('career',null);
 if(stored)return stored;
 const p=load('log',[]).reduce(addFlight,{days:[],landings:0,best:0,gates:false,precise:false});
 save('career',p);return p
}
function streaks(days,today){
 let run=0,longest=0,last;
 for(const day of days){
  if(day>today)break;
  run=last&&plusDays(last,1)===day?run+1:1;
  longest=Math.max(run,longest);last=day
 }
 return {current:last===today||last===plusDays(today,-1)?run:0,longest,done:last===today}
}
function milestones(p,longest){
 return [
  ['PlaneLanding','First landing','Complete a manual landing',p.landings>0],
  ['Waypoints','Through the gates','Land after clearing all three gates',p.gates],
  ['Target','On the mark','Stop within 10 m of the target',p.precise],
  ['Star','High flyer','Earn at least 900 points',p.best>=900],
  ['CalendarDays','Three in a row','Land on three consecutive days',longest>=3],
  ['Medal','Perfect flight','Earn 1,000 points',p.best>=1000],
  ['Calendar','Full week','Land on seven consecutive days',longest>=7],
  ['Award','Frequent flyer','Complete 25 successful landings',p.landings>=25]
 ]
}
function recordProgress(f){
 if(f.end!=='Parked')return '';
 const before=progressData(),after=addFlight(before,f),xp=pilotXP(),gain=flightXP(f);
 const prior=milestones(before,streaks(before.days,f.day).longest);
 const wins=milestones(after,streaks(after.days,f.day).longest).filter((v,i)=>v[3]&&!prior[i][3]);
 save('career',after);save('pilotXP',xp+gain);
 const level=pilotRank(xp+gain).name;
 return '<div class="reward">+'+gain+' XP'+(level!==pilotRank(xp).name?' · Promoted to '+level:'')+
 wins.map(v=>'<div>'+icon(v[0],16)+' Unlocked · '+v[1]+'</div>').join('')+'</div>'
}
function pilotSnapshot(){
 const p=progressData(),xp=pilotXP(),rank=pilotRank(xp),streak=streaks(p.days,state.a.day);
 const awards=milestones(p,streak.longest);
 return {p,xp,rank,streak,awards,earned:awards.filter(a=>a[3]).length}
}
function rankMeter({xp,rank}){
 return '<div class="places"><strong>'+rank.name+'</strong><b>'+xp.toLocaleString('en-US')+' XP</b></div>'+
 '<progress aria-label="Pilot level progress" max="1" value="'+rank.fraction+'"></progress><small>'+
 (rank.next?(rank.next-xp).toLocaleString('en-US')+' XP to '+rank.nextName:'Highest level reached')+'</small>'
}
function showCareer(){
 const snap=pilotSnapshot(),{p,streak}=snap;
 modal('career','Pilot progression',rankMeter(snap)+'<div class="personal">'+
 [['Landings',p.landings],['Day streak',streak.current],['Longest streak',streak.longest]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
 '<p class="note">Complete one successful Daily Challenge landing each day to extend your streak. The day resets at midnight IST. Demos do not count.</p>'+
 '<p class="note">Earn 1 XP per 10 points on successful Daily Challenge landings. Career tasks also award XP on first completion. Your progress stays in this browser.</p>'+
 [0,250,1000,3000].map(n=>'<div class="places">'+pilotRank(n).name+'<b>'+(n<=snap.xp?'✓ ':'')+n+' XP</b></div>').join('')+
 '<button class="secondary full" data-act="awards">View achievements</button><button class="primary full" data-act="service">Open pilot career</button>')
}
function showAwards(){
 const {awards,earned}=pilotSnapshot();
 modal('awards','Achievements','<p>'+earned+' of '+awards.length+' unlocked</p>'+awards.map(([glyph,title,goal,won])=>
 '<div class="badgeRow '+(won?'earned':'')+'">'+icon(glyph,23)+'<div><b>'+title+'</b><p>'+goal+'</p></div><span>'+(won?'Earned':'Locked')+'</span></div>').join(''))
}
function renderCareer(width){
 const el=$('#career'),footer=$('#deckFooter');
 el.style.width=footer.style.width=width+'px';
 const day=state.a.day;
 const seconds=Math.max(0,Math.ceil((Date.parse(plusDays(day,1)+'T00:00:00+05:30')-Date.now())/1000));
 footer.innerHTML='<span>'+(OFFLINE?'DEVICE SCORES':state.ready?'CONNECTED':'OFFLINE')+'</span><span>NEXT CHALLENGE  '+[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(pad).join(':')+'</span>';
 if(el.dataset.day===day)return;
 el.dataset.day=day;
 const snap=pilotSnapshot(),{streak,awards,earned,p}=snap;
 const week=Array.from({length:7},(_,i)=>plusDays(day,i-6));
 const recent=load('log',[]).slice(0,3);
 const tile=(action,glyph,title,body)=>'<button class="careerTile" data-act="'+action+'"><span class="tileHead">'+icon(glyph,19)+title+icon('ChevronRight',16)+'</span>'+body+'</button>';
 el.innerHTML=tile('career','CalendarDays','Daily streak',
 '<span class="streakCount">'+streak.current+' '+(streak.current===1?'day':'days')+' <small>Best '+streak.longest+'</small></span>'+
 '<span class="week">'+week.map(d=>'<span title="'+d+'" class="'+(p.days.includes(d)?'won':d===day?'today':'')+'">'+titleDay(d).slice(0,2)+'</span>').join('')+'</span><small>'+(streak.done?'Today’s landing complete':'Land today to '+(streak.current?'extend':'start')+' your streak')+'</small>')+
 tile('awards','Medal','Achievements','<span class="streakCount">'+earned+' <small>of '+awards.length+' earned</small></span>'+
 '<span class="badges">'+awards.map(([glyph,title,goal,won])=>'<span title="'+title+' · '+goal+'" class="'+(won?'won':'')+'">'+icon(glyph,17)+'</span>').join('')+'</span><small>'+(awards.find(a=>!a[3])?.[2]||'All achievements earned')+'</small>')+
 tile('book','BookOpen','Recent flights',recent.length?recent.map(r=>'<span class="recent"><span>'+esc(r.city)+'<small>'+esc(r.day)+' · '+esc(modeTitle(r.mode))+' · '+esc(r.end)+'</small></span><b>'+(r.end==='Parked'?r.points:'—')+'</b></span>').join(''):'<span class="emptyFlights">'+icon('PlaneTakeoff',27)+'<small>Your last three manual flights will appear here.</small></span>')
}
