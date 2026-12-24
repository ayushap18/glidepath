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
      const result = await fetch(upstream+pathname+search, {
        method, headers:outgoing, body:request.body, redirect:'manual'
      });
      if (!result.headers.get('content-type')?.startsWith('application/json') ||
          (result.status >= 300 && result.status < 400)) return fail(502);
      const response = new Headers({'content-type':'application/json','cache-control':'no-store'});
      const id = result.headers.get('set-cookie')?.match(/(?:^|,\s*)gp_id=([a-f0-9-]{36});/);
      if (id) response.set('set-cookie','gp_id='+id[1]+'; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax; Secure');
      return new Response(result.body, {status:result.status, headers:response});
    } catch {
      return fail(502);
    }
  }
};
