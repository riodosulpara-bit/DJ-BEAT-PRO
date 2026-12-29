/**
 * DJ BEAT PRO - Cloudflare Worker + R2
 * Bind an R2 bucket as AUDIO_BUCKET. Configure ADMIN_TOKEN and APP_ORIGIN.
 */
const json = (data, status = 200, headers = {}, env) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', ...corsHeaders(env), ...headers }
});
function corsHeaders(env) {
  const origin = env?.APP_ORIGIN || '*';
  return { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET,POST,DELETE,OPTIONS', 'access-control-allow-headers': 'Content-Type,Authorization,Range', 'access-control-expose-headers': 'Content-Length,Content-Range,Accept-Ranges', 'vary': 'Origin' };
}
function safeName(name) {
  return (name || 'audio').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._ -]/g, '').trim().replace(/\s+/g, '-').slice(0, 120) || 'audio';
}
function authorized(request, env) {
  const token = request.headers.get('authorization') || '';
  return !!env.ADMIN_TOKEN && token === `Bearer ${env.ADMIN_TOKEN}`;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(env) });
    if (url.pathname === '/api/health' && request.method === 'GET') return json({ ok: true, service: 'DJ BEAT PRO Cloud API' }, 200, {}, env);
    if (url.pathname === '/api/admin/check' && request.method === 'GET') {
      if (!authorized(request, env)) return json({ error: 'Token administrativo inválido.' }, 401, {}, env);
      return json({ ok: true }, 200, {}, env);
    }
    if (url.pathname === '/api/tracks' && request.method === 'GET') {
      const listed = await env.AUDIO_BUCKET.list({ prefix: 'tracks/', limit: 1000 });
      const tracks = listed.objects.map(o => ({ key: o.key, name: o.customMetadata?.originalName || o.key.split('/').pop(), folder: o.customMetadata?.folder || o.key.replace(/^tracks\//, '').split('/').slice(0, -1).join('/'), size: o.size, uploaded: o.uploaded?.toISOString?.() || null, contentType: o.httpMetadata?.contentType || 'audio/mpeg', url: `${url.origin}/media/${o.key.split('/').map(encodeURIComponent).join('/')}` }));
      return json({ tracks, truncated: listed.truncated }, 200, {}, env);
    }
    if (url.pathname === '/api/upload' && request.method === 'POST') {
      if (!authorized(request, env)) return json({ error: 'Acesso administrativo não autorizado.' }, 401, {}, env);
      const form = await request.formData();
      const files = form.getAll('files').filter(v => v && typeof v.arrayBuffer === 'function');
      if (!files.length) return json({ error: 'Nenhum arquivo recebido.' }, 400, {}, env);
      if (files.length > 100) return json({ error: 'Envie no máximo 100 arquivos por lote.' }, 400, {}, env);
      let paths = [];
      try { paths = JSON.parse(form.get('paths') || '[]'); } catch (_) { paths = []; }
      const uploaded = [];
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        if (!file.type.startsWith('audio/')) continue;
        const relative = String(paths[index] || file.name).replace(/\\/g, '/').split('/').filter(part => part && part !== '.' && part !== '..');
        const cleanParts = relative.map(part => safeName(part));
        const originalName = cleanParts.pop() || safeName(file.name);
        const folder = cleanParts.join('/');
        const key = `tracks/${folder ? folder + '/' : ''}${crypto.randomUUID()}-${originalName}`;
        await env.AUDIO_BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type || 'application/octet-stream', cacheControl: 'public, max-age=3600' }, customMetadata: { originalName, folder } });
        uploaded.push({ key, name: file.name, folder, size: file.size });
      }
      return json({ uploaded, count: uploaded.length }, 201, {}, env);
    }
    if (url.pathname.startsWith('/api/tracks/') && request.method === 'DELETE') {
      if (!authorized(request, env)) return json({ error: 'Acesso administrativo não autorizado.' }, 401, {}, env);
      const key = decodeURIComponent(url.pathname.slice('/api/tracks/'.length));
      if (!key.startsWith('tracks/') || key.includes('..')) return json({ error: 'Faixa inválida.' }, 400, {}, env);
      await env.AUDIO_BUCKET.delete(key);
      return json({ ok: true }, 200, {}, env);
    }
    if (url.pathname.startsWith('/media/') && request.method === 'GET') {
      const key = decodeURIComponent(url.pathname.slice('/media/'.length));
      if (!key.startsWith('tracks/') || key.includes('..')) return new Response('Not found', { status: 404 });
      const range = request.headers.get('range');
      let object;
      if (range) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(range);
        if (!match) return new Response(null, { status: 416 });
        const offset = Number(match[1]);
        const head = await env.AUDIO_BUCKET.head(key);
        if (!head || offset >= head.size) return new Response(null, { status: 416 });
        const end = match[2] ? Math.min(Number(match[2]), head.size - 1) : head.size - 1;
        object = await env.AUDIO_BUCKET.get(key, { range: { offset, length: end - offset + 1 } });
        if (!object) return new Response('Not found', { status: 404 });
        return new Response(object.body, { status: 206, headers: { ...corsHeaders(env), 'content-type': object.httpMetadata?.contentType || 'audio/mpeg', 'accept-ranges': 'bytes', 'content-range': `bytes ${offset}-${end}/${head.size}`, 'content-length': String(end - offset + 1), 'cache-control': 'public, max-age=3600' } });
      }
      object = await env.AUDIO_BUCKET.get(key);
      if (!object) return new Response('Not found', { status: 404 });
      return new Response(object.body, { headers: { ...corsHeaders(env), 'content-type': object.httpMetadata?.contentType || 'audio/mpeg', 'accept-ranges': 'bytes', 'content-length': String(object.size), 'cache-control': 'public, max-age=3600' } });
    }
    return json({ error: 'Rota não encontrada.' }, 404, {}, env);
  }
};
