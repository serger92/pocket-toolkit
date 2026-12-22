/*
 * Keeps the whole app on this device so it opens without a connection or a running server.
 * Registered by js/offline.js as sw.js?v=N, the same N as in index.html: raising N there is enough to release an update.
 * Only files of this app are handled; user data never goes through here.
 */
const V = new URL(self.location).searchParams.get('v') || '0', APP = 'pk-app-' + V, OCR = 'pk-ocr';
const HOME = new URL('./', self.location).href;
const EXTRA = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png', 'icons/icon-180.png',
  ...['pdf-lib', 'pdf', 'pdf.worker', 'qrcode', 'jsqr', 'libheif', 'tesseract', 'tesseract.worker', 'tesseract-core-lstm.wasm', 'tesseract-core-simd-lstm.wasm'].map(n => `lib/${n}.js`)];

self.addEventListener('install', e => e.waitUntil((async () => {
  const res = await fetch(HOME, { cache: 'reload' }); if (!res.ok) throw new Error('index ' + res.status);
  const own = [...(await res.clone().text()).matchAll(/<(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]);
  const c = await caches.open(APP);
  await c.addAll([...own, ...EXTRA].map(u => new Request(new URL(u, HOME), { cache: 'reload' }))); // all or nothing
  await c.put(HOME, res); await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pk-app-') && k !== APP) await caches.delete(k);
  await self.clients.claim();
})()));

/* The page itself: newest version when the server answers, saved copy otherwise. */
async function page(req) {
  const saved = await caches.match(HOME, { cacheName: APP });
  const net = fetch(req).then(r => { if (!r.ok && saved) throw 0; return r; });
  if (!saved) return net;
  return Promise.race([net, new Promise((_, no) => setTimeout(no, 3000))]).catch(() => saved.clone());
}
/* Everything else: saved copy first. Text recognition languages are big, so they are kept when first used. */
async function asset(req, ocr) {
  const name = ocr ? OCR : APP, hit = await caches.match(req.url, { cacheName: name }); if (hit) return hit;
  const r = await fetch(req); if (ocr && r.ok) await (await caches.open(OCR)).put(req.url, r.clone()); return r;
}
self.addEventListener('fetch', e => {
  const r = e.request, u = r.url.split(/[?#]/)[0]; if (r.method !== 'GET' || !u.startsWith(HOME)) return;
  if (r.mode === 'navigate') { if (u === HOME || u === HOME + 'index.html') e.respondWith(page(r)); return; }
  e.respondWith(asset(r, u.startsWith(HOME + 'ocr/')));
});
