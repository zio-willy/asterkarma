const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});

function b64url(value) {
  const text = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, c => c.charCodeAt(0));
}

async function requireAdmin(request, env) {
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token || !env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD || !env.ADMIN_EMAIL) return false;
  try {
    const [head, body, signature] = token.split(".");
    const header = JSON.parse(new TextDecoder().decode(b64url(head)));
    const claims = JSON.parse(new TextDecoder().decode(b64url(body)));
    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== issuer || !audience.includes(env.ACCESS_AUD) || claims.email?.toLowerCase() !== env.ADMIN_EMAIL.toLowerCase() || claims.exp < Date.now() / 1000) return false;
    const response = await fetch(`${issuer}/cdn-cgi/access/certs`, { cf: { cacheTtl: 3600, cacheEverything: true } });
    if (!response.ok) return false;
    const { keys } = await response.json();
    const jwk = keys.find(key => key.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(signature), new TextEncoder().encode(`${head}.${body}`));
  } catch { return false; }
}

const fields = ["title", "slug", "category", "description", "url"];
function normalize(input) {
  const value = {};
  for (const key of fields) value[key] = String(input?.[key] ?? "").trim();
  value.status = ["draft", "active", "upcoming"].includes(input?.status) ? input.status : "draft";
  value.sort_order = Math.max(0, Math.min(9999, Number(input?.sort_order) || 0));
  value.cover_data = String(input?.cover_data ?? "");
  value.cover_type = String(input?.cover_type ?? "");
  if (!value.title || !value.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.slug)) throw new Error("Titolo e URL breve valido sono obbligatori.");
  if (value.title.length > 80 || value.slug.length > 80 || value.category.length > 80 || value.description.length > 420 || value.url.length > 2000) throw new Error("Uno o più campi superano la lunghezza consentita.");
  if (value.url) {
    const url = new URL(value.url);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("Il link deve iniziare con http:// o https://.");
  }
  if (value.cover_data && (!/^data:image\/(webp|jpeg|png);base64,/.test(value.cover_data) || value.cover_data.length > 1200000)) throw new Error("La copertina non è valida o supera il limite consentito.");
  return value;
}

async function handleApi(request, env, ctx) {
  const url = new URL(request.url);
  const path = url.pathname;
  const publicRead = request.method === "GET" && path === "/api/projects";
  const publicImage = request.method === "GET" && path.startsWith("/api/image/");
  if (!publicRead && !publicImage && !(await requireAdmin(request, env))) return json({ error: "Accesso amministrativo richiesto." }, 401);

  if (publicRead) {
    const { results } = await env.DB.prepare("SELECT id,title,slug,category,description,url,status,sort_order FROM projects WHERE status IN ('active','upcoming') ORDER BY status='upcoming',sort_order,created_at").all();
    return json(results.map(row => ({ ...row, cover: `/api/image/${encodeURIComponent(row.id)}` })));
  }
  if (publicImage) {
    const id = decodeURIComponent(path.slice("/api/image/".length));
    const row = await env.DB.prepare("SELECT cover_data,cover_type,status FROM projects WHERE id=?").bind(id).first();
    if (!row?.cover_data || !["active", "upcoming"].includes(row.status)) return new Response("Not found", { status: 404 });
    const bytes = Uint8Array.from(atob(row.cover_data.split(",")[1]), c => c.charCodeAt(0));
    return new Response(bytes, { headers: { "content-type": row.cover_type || "image/webp", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
  }

  if (path === "/api/admin/projects" && request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT id,title,slug,category,description,url,status,sort_order,cover_type,updated_at FROM projects ORDER BY status,sort_order,updated_at").all();
    return json(results.map(row => ({ ...row, cover: row.cover_type ? `/api/admin/image/${encodeURIComponent(row.id)}` : "" })));
  }
  if (path.startsWith("/api/admin/image/") && request.method === "GET") {
    const id = decodeURIComponent(path.slice("/api/admin/image/".length));
    const row = await env.DB.prepare("SELECT cover_data,cover_type FROM projects WHERE id=?").bind(id).first();
    if (!row?.cover_data) return new Response("Not found", { status: 404 });
    return new Response(Uint8Array.from(atob(row.cover_data.split(",")[1]), c => c.charCodeAt(0)), { headers: { "content-type": row.cover_type || "image/webp", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  }
  if (path === "/api/admin/projects" && request.method === "POST") {
    const project = normalize(await request.json());
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await env.DB.prepare("INSERT INTO projects(id,title,slug,category,description,url,status,cover_data,cover_type,sort_order,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(id, project.title, project.slug, project.category, project.description, project.url, "draft", project.cover_data, project.cover_type, project.sort_order, now, now).run();
    return json({ id, status: "draft" }, 201);
  }
  const match = path.match(/^\/api\/admin\/projects\/([^/]+)$/);
  if (match && (request.method === "PUT" || request.method === "PATCH")) {
    const id = decodeURIComponent(match[1]);
    const current = await env.DB.prepare("SELECT * FROM projects WHERE id=?").bind(id).first();
    if (!current) return json({ error: "Progetto non trovato." }, 404);
    const incoming = await request.json();
    const project = normalize({ ...current, ...incoming, cover_data: incoming.cover_data ?? current.cover_data, cover_type: incoming.cover_type ?? current.cover_type });
    const status = request.method === "PATCH" && ["active", "upcoming"].includes(incoming.status) ? incoming.status : "draft";
    await env.DB.prepare("UPDATE projects SET title=?,slug=?,category=?,description=?,url=?,status=?,cover_data=?,cover_type=?,sort_order=?,updated_at=? WHERE id=?")
      .bind(project.title, project.slug, project.category, project.description, project.url, status, project.cover_data, project.cover_type, project.sort_order, new Date().toISOString(), id).run();
    return json({ id, status });
  }
  return json({ error: "Percorso non trovato." }, 404);
}

const publicEnhancement = `
(async()=>{
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const validURL=v=>{try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
  try{
    const r=await fetch('/api/projects',{headers:{accept:'application/json'}});if(!r.ok)return;const data=await r.json();if(!Array.isArray(data))return;
    const active=data.filter(p=>p.status==='active'),future=data.filter(p=>p.status==='upcoming');
    const a=document.querySelector('.project-grid'),f=document.querySelector('.future-grid');
    const img=p=>p.cover?'<img class="ak-cover" src="'+esc(p.cover)+'" alt="" loading="lazy">':'';
    if(a)a.innerHTML=active.map((p,i)=>{const href=validURL(p.url),body='<div class="visual ak-visual"><small>'+String(i+1).padStart(2,'0')+'</small>'+img(p)+'<strong>'+esc(p.title)+'</strong><em>'+esc(p.category||'PROJECT')+'</em>'+(href?'<b>↗</b>':'')+'</div><div class="project-info"><div><h3>'+esc(p.title)+'</h3><p>'+esc(p.description)+'</p></div><span>'+(href?'↗':'')+'</span></div><label>'+esc((p.url||'').replace(/^https?:\\/\\//,''))+'</label>';return '<article class="project reveal">'+(href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+body+'</a>':'<div>'+body+'</div>')+'</article>'}).join('');
    if(f)f.innerHTML=future.map((p,i)=>{const href=validURL(p.url),body='<div class="symbol ak-symbol">'+(p.cover?img(p):'✳')+'<i></i></div><div class="meta"><span>'+String(active.length+i+1).padStart(2,'0')+' / '+esc(p.category||'NEW HORIZONS')+'</span><b>● IN ARRIVO</b></div><h3>'+esc(p.title)+'</h3><p>'+esc(p.description)+'</p><label>'+esc((p.url||'').replace(/^https?:\\/\\//,''))+'</label>';return '<article class="future-card reveal">'+(href?'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+body+'</a>':body)+'</article>'}).join('');
    const count=document.querySelector('.projects .heading>p');if(count)count.innerHTML=active.length+' '+(active.length===1?'percorso indipendente':'percorsi indipendenti')+'.<br>Un\'unica attitudine: creare.';
    document.querySelectorAll('.project-grid .reveal,.future-grid .reveal').forEach(el=>el.classList.add('visible'));
  }catch{}
})();`;
const publicStyles = `<style>.ak-visual{background:linear-gradient(135deg,#151b4b,#24123f 55%,#102647)}.ak-cover{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1;opacity:.72}.ak-visual{isolation:isolate}.ak-visual:after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(5,7,24,.82),rgba(5,7,24,.16));pointer-events:none}.ak-visual strong,.ak-visual em,.ak-visual small,.ak-visual b{z-index:1}.ak-symbol{position:relative;overflow:hidden}.ak-symbol .ak-cover{z-index:0;opacity:.9}.ak-symbol i{position:relative;z-index:1}.project-info p,.future-card p{overflow-wrap:anywhere}</style>`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/admin.html") {
      if (!(await requireAdmin(request, env))) return new Response("Accesso amministrativo richiesto.", { status: 401 });
      return env.ASSETS.fetch(request);
    }
    if (url.pathname.startsWith("/api/")) {
      try { return await handleApi(request, env, ctx); }
      catch (error) { return json({ error: error.message || "Errore del servizio." }, 400); }
    }
    const response = await env.ASSETS.fetch(request);
    if (request.method !== "GET" || !["/", "/index.html"].includes(url.pathname) || !response.headers.get("content-type")?.includes("text/html")) return response;
    const html = await response.text();
    const modified = html.replace(/<\/body>/i, `${publicStyles}<script>${publicEnhancement}</script></body>`);
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.delete("content-encoding");
    headers.delete("etag");
    return new Response(modified, { status: response.status, statusText: response.statusText, headers });
  }
};
