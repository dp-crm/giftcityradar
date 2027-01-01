// Keeps pages on the visitor's device so they open at once, and without a connection.
// Every build writes version.json with a short code for each file. A saved copy is used only while its code is still the current one,
// so figures never stay old: at most every 10 minutes the worker asks for version.json and drops the copies that have changed.
const ROOT = new URL('./', self.location).href, SAVED = 'gcr-saved-1', INFO = 'gcr-info-1', CHECK = 10 * 6e4, WAIT = 700;
const info = () => caches.open(INFO), read = async n => { const r = await (await info()).match(ROOT + n); return r ? r.json() : null; };
const write = async (n, x) => (await info()).put(ROOT + n, new Response(JSON.stringify(x)));
const name = u => { const x = new URL(u); return decodeURI(x.origin + x.pathname).slice(ROOT.length).replace(/(^|\/)index\.html$/, '$1'); };
// Pages are saved without their ?choices. Files with a ?v= code keep it.
const key = u => { const x = new URL(u); return x.origin + x.pathname.replace(/\/index\.html$/, '/') + (x.searchParams.has('v') ? '?v=' + x.searchParams.get('v') : ''); };
const code = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-1', b))].slice(0, 4).map(x => x.toString(16).padStart(2, '0')).join('');

let asking = null;
// Returns the names that changed since the last look
const look = () => asking ??= (async () => {
  const r = await fetch(ROOT + 'version.json', { cache: 'no-store', redirect: 'manual' });
  // The site has moved to its own address: throw the copies away and step aside
  if (r.type == 'opaqueredirect') { for (const k of await caches.keys()) if (k.startsWith('gcr-')) await caches.delete(k); await self.registration.unregister(); return []; }
  if (!r.ok) throw Error('version'); const now = await r.json(), old = await read('version.json'); let gone = [];
  if (old?.v != now.v) { const c = await caches.open(SAVED); gone = Object.keys(old?.files || {}).filter(n => old.files[n] != now.files[n]); const g = new Set(gone);
    await write('version.json', now); for (const q of await c.keys()) if (g.has(name(q.url)) || !now.files[name(q.url)]) await c.delete(q); }
  await write('looked', Date.now()); return gone;
})().finally(() => { asking = null; });

// Saves a file only if it is exactly the one the current version.json describes
async function put(url, r) { const v = await read('version.json'), want = v?.files[name(url)]; if (!want || !r.ok || r.redirected) return; const b = await r.clone().arrayBuffer(); if (await code(b) == want) await (await caches.open(SAVED)).put(key(url), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || '' } })); }
async function answer(e) {
  const q = e.request, page = q.mode == 'navigate', hit0 = async () => (await caches.open(SAVED)).match(key(q.url)); let late;
  if (page && !(Date.now() - (await read('looked') || 0) < CHECK)) { const p = look().catch(() => null); e.waitUntil(p); const got = await Promise.race([p.then(x => x || []), new Promise(ok => setTimeout(ok, WAIT))]); if (!got) late = p; }
  const hit = await hit0();
  if (hit) { if (late) e.waitUntil(late.then(async g => { if (g?.includes(name(q.url))) (await self.clients.get(e.resultingClientId))?.postMessage('newer'); })); return hit; }
  try { const r = await fetch(q); if (r.ok && r.type == 'basic') e.waitUntil(put(q.url, r.clone()).catch(() => {})); return r; }
  catch (x) { if (!page) throw x; return new Response(`<!DOCTYPE html><html lang="en-IN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No connection</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:24px;background:#10243a;color:#fff;font:17px/1.6 system-ui;text-align:center"><h1 style="margin:0;font-size:24px">You are offline</h1><p style="margin:0">This page is not saved on your device yet. Pages you have opened before still work.</p><p><a href="${ROOT}" style="color:#d8bd86">Go to the home page</a></p>`, { status: 503, headers: { 'content-type': 'text/html' } }); }
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('gcr-') && k != SAVED && k != INFO) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => { const q = e.request; if (q.method != 'GET' || !q.url.startsWith(ROOT) || q.headers.has('range') || /\/(sw\.js|version\.json)$/.test(new URL(q.url).pathname)) return; e.respondWith(answer(e)); });
// The page asks for more to be saved once it is quiet: "core" for everyone, "all" for laptops and the installed app. One at a time, two in hand.
let filling = null;
self.addEventListener('message', e => { if (e.data != 'core' && e.data != 'all') return; e.waitUntil(filling ??= (async () => {
  if (!await read('version.json') || !(Date.now() - (await read('looked') || 0) < CHECK)) await look(); const v = await read('version.json'), c = await caches.open(SAVED), list = [...v.core, ...(e.data == 'all' ? Object.keys(v.files).filter(n => !n || n.endsWith('/')) : [])]; let i = 0;
  const one = async () => { while (i < list.length) { const u = ROOT + list[i++]; if (!await c.match(key(u))) try { await put(u, await fetch(u, { cache: 'no-cache', priority: 'low' })); } catch {} } }; await Promise.all([one(), one()]);
})().catch(() => {}).finally(() => { filling = null; })); });
