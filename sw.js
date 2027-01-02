// Guarda la aplicación en el teléfono para abrirla sin internet
const CACHE = 'acuses-v12';
const ARCHIVOS = ['./', 'index.html', 'acuses.html', 'folios.html', 'administracion.html', 'config.js', 'envio.js', ...[
  'html5-qrcode.min.js', 'qrcode.min.js', 'tesseract.min.js', 'worker.min.js',
  'tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'eng.traineddata.gz'
].map(a => 'librerias/' + a)];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, {cache:'reload'})))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(n => Promise.all(n.filter(x => x.startsWith('acuses-') && x !== CACHE).map(x => caches.delete(x))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const copia = await c.match(e.request, {ignoreSearch:true});
    if (copia && e.request.url.includes('/librerias/')) return copia;
    const red = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!copia) return red;
    e.waitUntil(red.catch(() => {})); // actualiza para la próxima vez
    return copia;
  }));
});
