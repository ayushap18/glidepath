// Only derive telemetry from a matching replay; no flight session or score is written.
function analyseFlight(film){
 const {frames,touch}=filmFrames(film),a=film.airport,s=frames.at(-1),td=s.touch;
 const airEnd=touch<0?frames.length-1:touch;
 const at=touch<0?null:frames[touch],brake=touch<0?-1:frames.findIndex(f=>f.braking);
 const ref=aircraftFor(a).ref,notes=[];
 const average=(values)=>values.reduce((acc,n)=>acc+n,0)/Math.max(1,values.length);
 const sampleEnd=touch<0?frames.length:touch;
 const final=frames.slice(Math.max(0,sampleEnd-8*HZ),sampleEnd);
 const path=average(final.map(f=>f.h-pathHeight(f.z))),speed=average(final.map(f=>f.v))-ref;
 const rate=i=>i===touch?-td.sink:Math.round(frames[i].vs*196.85);
 if(!td)notes.push('No touchdown recorded. '+s.end+' ended this run before wheel contact.');
 if(Math.abs(speed)>4)notes.push('Final airspeed averaged '+Math.round(Math.abs(speed))+' kt '+(speed>0?'above':'below')+' the '+ref+' kt target. '+(speed>0?'Reduce power earlier.':'Add power earlier.'));
 if(Math.abs(path)>2.5)notes.push('You averaged '+Math.round(Math.abs(path)/.3048)+' ft '+(path>0?'high':'low')+' on short final. '+(path>0?'Lower the nose earlier.':'Raise the nose gently before the last gate.'));
 if(td){
  if(td.sink>180)notes.push('Contact at '+td.sink+' fpm. Begin easing the nose up near '+Math.round(aircraftFor(a).flare/.3048)+' ft.');
  if(Math.abs(td.offset)>2)notes.push('Touchdown was '+lateral(td.offset)+'. Correct '+(td.offset>0?'left':'right')+' earlier, then level the wings.');
  if(Math.abs(td.bank)>6)notes.push('Bank at contact was '+Math.abs(td.bank).toFixed(1)+'°. Level the wings before contact.');
  if(td.z>530)notes.push('You floated past the touchdown blocks. Reduce excess speed before flaring.');
  if(s.end==='Runway overrun'||s.end==='Parked'&&s.z>target(a)+25)notes.push('Long rollout. Cut thrust at contact and start braking sooner.');
  if(s.end==='Parked'&&s.z<target(a)-25)notes.push('You stopped short. Coast longer before applying the brakes.');
 }
 if(brake>=0&&brake-touch>3*HZ&&faultOf(a)==='brakes')notes.push('Reduced braking was active. Check how much runway elapsed before your first brake input.');
 if(!notes.length&&s.end==='Parked'){
  const worst=s.gates.reduce((j,g,i)=>g.accuracy<s.gates[j].accuracy?i:j,0);
  if(s.gates[worst]?.accuracy<.96)notes.push('Gate '+(worst+1)+' had the largest approach error. Centre the aircraft earlier and hold the glide path through the gate.');
  if(s.parts[1]<300)notes.push('Touchdown at '+td.sink+' fpm cost '+(300-s.parts[1])+' points. Ease into the flare near '+Math.round(aircraftFor(a).flare/.3048)+' ft for a softer landing.')
 }
 if(!notes.length)notes.push(s.end==='Parked'?'Stable finish. Keep the same speed and flare timing on your next approach.':'Review the final seconds around '+s.end.toLowerCase()+' and check the runway limits.');
 return {a,frames,touch,td,at,brake,airEnd,rate,ref,notes,stats:stats(s,a),end:s}
}
function approachChart(d,key,title,unit,actual,goal){
 const {frames,airEnd}=d,vals=[],refs=[];
 for(let i=0;i<=airEnd;i++){
  vals.push(actual(frames[i],i));refs.push(goal(frames[i]))
 }
 const min=Math.min(...vals,...refs),max=Math.max(...vals,...refs),extra=Math.max(1,(max-min)*.12);
 const x=i=>20+560*i/Math.max(1,airEnd),y=v=>103-86*(v-min+extra)/(max-min+2*extra);
 const points=list=>list.map((n,i)=>i%Math.max(1,Math.floor(airEnd/500))===0||i===airEnd?x(i).toFixed(2)+','+y(n).toFixed(2):'').join(' ');
 const svg='<svg aria-label="'+title+'" role="img" viewBox="0 0 600 120"><path d="M20 20H580M20 60H580M20 100H580" stroke="#324144"/><polyline points="'+points(refs)+'" stroke="#ffac6e" fill="none" stroke-dasharray="7 5" stroke-width="2"/><polyline points="'+points(vals)+'" fill="none" stroke="#72ebce" stroke-width="2.5"/><path data-marker d="M0 8V111" stroke="white"/><circle data-dot r="5" fill="white"/></svg>';
 return {html:'<article class="trace" id="'+key+'"><header><b>'+title+'</b><output></output></header>'+svg+'</article>',
 update(root,i){
  const chart=root.querySelector('#'+key);
  const fmt=n=>unit==='m'?n.toFixed(1):Math.round(n);
  chart.querySelector('output').textContent=fmt(vals[i])+' / '+fmt(refs[i])+' '+unit;
  chart.querySelector('[data-marker]').setAttribute('transform','translate('+x(i)+' 0)');
  chart.querySelector('[data-dot]').setAttribute('cx',x(i));chart.querySelector('[data-dot]').setAttribute('cy',y(vals[i]))
 }}
}
function runwayDiagram(d){
 const {a,td,brake,frames,end}=d;
 const x=z=>bound(45+510*z/a.length,12,588),y=u=>bound(54+62*u/a.width,9,99);
 const mark=(z,u,color)=>'<circle cx="'+x(z)+'" cy="'+y(u)+'" r="6" stroke="#070c0d" stroke-width="2" fill="'+color+'"/>';
 return '<svg role="img" aria-label="Runway plan, threshold on left" viewBox="0 0 600 112"><rect x="45" y="23" width="510" height="62" rx="2" fill="#262c32" stroke="#95a2aa"/><path stroke="#e7edf4" stroke-width="3" stroke-dasharray="2 2" d="M54 27v54M60 27v54M540 27v54M546 27v54"/><path stroke="#dce9ff" opacity=".7" stroke-width="4" d="M80 36h22M80 72h22M498 36h22M498 72h22"/><path d="M46 54H555" stroke="#eee" stroke-width="2" stroke-dasharray="14 8"/>'+
 '<path d="M'+x(target(a))+' 18v72" stroke="#ffa158" stroke-width="3"/>'+
 (td?'<polyline fill="none" stroke="#77e6c6" stroke-width="2" points="'+frames.slice(d.touch).map(f=>x(f.z).toFixed(1)+','+y(f.x).toFixed(1)).join(' ')+'"/>'+mark(td.z,td.offset,'#72ebce'):'')+
 (brake<0?'':mark(frames[brake].z,frames[brake].x,'#b4a2ff'))+(end.end==='Parked'?mark(end.z,end.x,'white'):'')+'</svg>'
}
function traceKey(d){
 return '<div class="traceLegend">'+[d.td&&'● Contact',d.brake>=0&&'<span>● Brakes</span>','<em>│ Target</em>',d.end.end==='Parked'&&'<strong>● Stop</strong>'].filter(Boolean).join(' ')+'</div>'
}
function landingAnalysis(film){
 const d=analyseFlight(film),{frames,airEnd,touch,td,brake,a,end,stats:r}=d;
 const charts=[
  approachChart(d,'altTrace','Glide path','ft',f=>f.h/.3048,f=>pathHeight(f.z)/.3048),
  approachChart(d,'speedTrace','Airspeed','kt',(f,i)=>i===touch?td.speed:f.v,()=>d.ref),
  approachChart(d,'sinkTrace','Vertical speed','fpm',(_,i)=>d.rate(i),f=>-f.gs*.052408*196.85),
  approachChart(d,'locTrace','Lateral offset','m',f=>f.x,()=>0)
 ];
 const metrics=[['Contact',td?Math.round(td.z)+' m':'—'],['Sink',td?td.sink+' fpm':'—'],['Offset',td?lateral(td.offset):'—'],
  ['Brake delay',brake<0?'—':((brake-touch)/HZ).toFixed(1)+' s'],['Ground roll',td?Math.round(end.z-td.z)+' m':'—'],
  ['Stop error',stopLabel(r.stop)]];
 const root=document.createElement('dialog');
 root.className='wide debrief';root.setAttribute('aria-label','Landing analysis');
 root.innerHTML=`<div class="modalHead"><h2>Landing analysis</h2><button class="round" aria-label="Close analysis">✕</button></div>
 <section class="body">
 <div class="reportRoute"><strong>${esc(a.city)}</strong><span>${film.demo?'DEMO':esc(modeTitle(a.mode))} · ${esc(a.icao)} / ${esc(a.runway)} · ${aircraftFor(a).code}</span><span>${esc(end.end)} · ${r.points} pts</span></div>
 <div class="analysisGrid"><section>${runwayDiagram(d)}${traceKey(d)}</section>
 <div class="flightMetrics">${metrics.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')}</div></div>
 <div class="reportLabel">Instructor notes</div>${d.notes.map(s=>'<p class="advice">'+esc(s)+'</p>').join('')}
 <div id="comparison"></div><div class="places"><b>Approach telemetry</b><output id="elapsed"></output></div>
 <p class="note">Teal shows your flight. Orange shows the 3° reference, target speed and centreline. Positive offset is right of centre.</p>
 <input type="range" aria-label="Inspect approach time" min="0" max="${airEnd}" value="${airEnd}" step="1">
 <div class="charts">${charts.map(c=>c.html).join('')}</div>
 <button class="primary full" id="watchPoint">Replay from this moment</button></section>`;
 document.body.append(root);
 root.onclose=()=>root.remove();root.querySelector('button').onclick=()=>root.close();
 const bar=root.querySelector('input');
 bar.oninput=()=>{
  const i=+bar.value;
  root.querySelector('#elapsed').textContent=(i/HZ).toFixed(1)+' s · '+Math.round(Math.abs(frames[i].z))+' m '+(frames[i].z<0?'out':'in');
  for(const chart of charts)chart.update(root,i)
 };
 root.querySelector('#watchPoint').onclick=()=>cinema(film,+bar.value);
 bar.oninput();root.showModal();
 const comparison=root.querySelector('#comparison');
 if(!OFFLINE&&!film.demo&&!a.mode&&film.contest){
  comparison.textContent='Checking today’s best verified landing…';
  api('board').then(b=>{
   const best=b.contest===film.contest&&b.rows.find(row=>!row.legacy);
   comparison.textContent=best?'Daily leader · '+best.name+' · '+best.score+' pts · '+best.sink+' fpm · '+Math.abs(best.offset)+' m off centre · '+Math.abs(best.stop)+' m stop error. '+(r.points===best.score?'Score matched.':Math.abs(best.score-r.points)+' pts '+(best.score>r.points?'behind.':'ahead of posted score.')):'No comparable verified landing on this challenge.'
  }).catch(()=>comparison.textContent='Comparison unavailable while offline.')
 }
}
