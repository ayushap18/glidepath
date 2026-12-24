// Only the two loopback previews served by this process participate.
export function previewPage(token){
 return `<!doctype html><script>
 const read=k=>JSON.parse(localStorage.getItem('gp1:'+k));
 parent.postMessage({token:'${token}',prefs:read('prefs'),log:read('log')||[]},'http://127.0.0.1:4273');
 </script>`
}

export function restorePreview(token){
 if(location.origin!=='http://127.0.0.1:4273'||load('previewImported',false))return;
 return new Promise(resolve=>{
  const frame=document.createElement('iframe');
  frame.hidden=true;
  function done(){
   clearTimeout(timer);removeEventListener('message',receive);frame.remove();resolve()
  }
  function receive(event){
   if(event.origin!=='http://127.0.0.1:4274'||event.source!==frame.contentWindow||event.data?.token!==token)return;
   const {prefs,log}=event.data;
   if(prefs?.country&&Array.isArray(log)){
    if(!pref.country){Object.assign(pref,prefs);save('prefs',pref)}
    if(pref.name===prefs.name&&pref.country===prefs.country){
     const previous=load('log',[]);
     const extra=log.filter(f=>!previous.some(old=>JSON.stringify(old)===JSON.stringify(f)));
     const xp=pilotXP()+extra.reduce((n,f)=>n+(f.mode?0:flightXP(f)),0);
     save('career',extra.reduce(addFlight,progressData()));
     save('pilotXP',xp);
     save('log',[...extra,...previous].sort((a,b)=>b.day.localeCompare(a.day)).slice(0,60));
     if(persistent)save('previewImported',true)
    }
   }
   done()
  }
  const timer=setTimeout(done,1500);
  addEventListener('message',receive);
  frame.src='http://127.0.0.1:4274/preview-log';
  document.body.append(frame)
 })
}
