import {RULES,replay} from '../src/flight.js';
import {classic} from '../src/classic.js';

// Recognize only the original unversioned contest IDs from this upstream.
function serverRules(day){
 if(day.rules===RULES&&day.contest.startsWith(day.a.day+'@'+RULES+'-'))return RULES;
 if(day.rules===undefined&&day.contest.startsWith(day.a.day+'@')&&/^\d{4}-\d{2}-\d{2}@(v1|[a-f0-9-]{36})$/.test(day.contest))return 'classic';
 throw Error('Unknown daily rules');
}
const changed=()=>Response.json({error:'Daily flight rules changed. Reload before starting another challenge.'},{status:409});
// Keep the same daily challenges and rankings on both domains.
const upstream = 'https://glidepath-aviation.wryjellyfish16.chatgpt.site';
const routes = new Set(['GET /api/day','GET /api/board','POST /api/start',
  'POST /api/finish','GET /api/schedule','POST /api/schedule']);
const fail = status => Response.json({error:'Flight service unavailable.'},{status});

export default {
  async fetch(request, env) {
    const {origin, pathname, search} = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const {method, headers} = request;
    if (!routes.has(method+' '+pathname)) return fail(404);
    if (headers.get('sec-fetch-site') === 'cross-site' ||
        ((method === 'POST' || headers.has('origin')) && headers.get('origin') !== origin)) return fail(403);

    // Never forward browser identity headers, unrelated cookies or redirects.
    const outgoing = new Headers({Accept:'application/json'});
    const player = headers.get('cookie')?.match(/(?:^|;\s*)gp_id=([a-f0-9-]{36})(?:;|$)/);
    if (player) outgoing.set('cookie','gp_id='+player[1]);
    if (pathname === '/api/schedule' && headers.has('x-admin-key'))
      outgoing.set('x-admin-key', headers.get('x-admin-key'));
    if (method === 'POST') {
      outgoing.set('content-type','application/json');
      outgoing.set('origin', upstream);
    }
    try {
      let body=request.body;
      if(pathname==='/api/start'||pathname==='/api/finish'){
        if(!body)return fail(400);
        const reader=body.getReader(),decoder=new TextDecoder();
        let raw='',size=0;
        for(;;){
          const {value,done}=await reader.read();
          if(done)break;
          if((size+=value.length)>55000)return fail(413);
          raw+=decoder.decode(value,{stream:true});
        }
        body=raw+decoder.decode();
        let data;
        try{data=JSON.parse(body)}catch{return fail(400)}
        const info=await fetch(upstream+'/api/day',{redirect:'error',cache:'no-store'});
        if(!info.ok)return fail(502);
        const day=await info.json(),rules=serverRules(day);
        if(data?.rules!==rules||data.contest!==day.contest)return changed();
        // Diagnose exact replay failures, then pass the unchanged log to the
        // authoritative server for session, duration, replay and record checks.
        if(pathname==='/api/finish'){
          try{(rules==='classic'?classic.replay:replay)(day.a,data.inputs)}
          catch(e){return Response.json({error:e.message},{status:400})}
        }
      }
      const result = await fetch(upstream+pathname+search, {
        method, headers:outgoing, body, redirect:'manual'
      });
      if (!result.headers.get('content-type')?.startsWith('application/json') ||
          (result.status >= 300 && result.status < 400)) return fail(502);
      const response = new Headers({'content-type':'application/json','cache-control':'no-store'});
      const id = result.headers.get('set-cookie')?.match(/(?:^|,\s*)gp_id=([a-f0-9-]{36});/);
      if (id) response.set('set-cookie','gp_id='+id[1]+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax; Secure');
      if(result.ok&&pathname==='/api/day'){
        const day=await result.json();
        return Response.json({...day,rules:serverRules(day)},{headers:response});
      }
      return new Response(result.body, {status:result.status, headers:response});
    } catch {
      return fail(502);
    }
  }
};
