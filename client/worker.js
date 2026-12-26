// Cloudflare Worker in front of the web app (wrangler.jsonc). Files come from web/dist; /api and /auth go to the Django
// API on Render, so the web app and the API share one site and the login cookie works. The cron runs the server's
// periodic jobs, because Render's free plan has no cron; it also keeps the free Render service from sleeping.
// Secrets: `npx wrangler secret put PROXY_SECRET` (same value as on Render). Docs: docs/DECISIONS.md, "Hosting on free plans".

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!/^\/(api|auth)\//.test(url.pathname)) return env.ASSETS.fetch(request)
    const upstream = new Request(new URL(url.pathname + url.search, env.API_ORIGIN), request)
    upstream.headers.set('X-Client-IP', request.headers.get('CF-Connecting-IP') ?? '')
    upstream.headers.set('X-Proxy-Secret', env.PROXY_SECRET)
    return fetch(upstream)
  },

  async scheduled(controller, env, ctx) {
    const tick = fetch(new URL('/api/jobs/tick', env.API_ORIGIN), {
      method: 'POST',
      headers: { 'X-Proxy-Secret': env.PROXY_SECRET },
    })
    ctx.waitUntil(tick.then((r) => console.log('tick', r.status)))
  },
}
