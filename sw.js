// Service worker (PLAN §6.8): guarda la app entera en el teléfono la primera vez y desde entonces la sirve de ahí,
// con o sin señal. Cuando sale una versión nueva, la baja pero espera a que toques Actualizar.
// ⚠ Cada vez que cambie cualquier archivo de la app, cambia VERSION (si no, el teléfono se queda con la vieja).
// La prueba pruebas/app.test.mjs revisa que ARCHIVOS y ARCHIVOS_OCR tengan todos los archivos de la app.
const VERSION = 'condensado-2026-12-09g';
// El lector (unos 18 MB) va en su propia copia, que no cambia con cada versión de la app: se baja una sola vez.
// ⚠ Si cambia algún archivo de ARCHIVOS_OCR, cambia OCR.
const OCR = 'condensado-ocr-v6tiny-1';
const ARCHIVOS = [
  './',
  'index.html',
  'hoja.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/calidad.js',
  'js/camara.js',
  'js/datos.js',
  'js/hoja.js',
  'js/imprimir.js',
  'js/lector.js',
  'js/ocr/ppocr.js',
  'js/ocr/trabajador.js',
  'js/lector/armar.js',
  'js/lector/dudas.js',
  'js/lector/geometria.js',
  'js/lector/leer-hoja.js',
  'js/lector/texto.js',
  'js/pagina.js',
  'js/motor/catalogo.js',
  'js/motor/condensado.js',
  'js/motor/dia.js',
  'js/motor/fracciones.js',
  'js/motor/muestra.js',
  'js/motor/recursos.js',
  'iconos/icono-180.png',
  'iconos/icono-192.png',
  'iconos/icono-512.png',
];
const ARCHIVOS_OCR = [
  'js/ocr/ort/ort.wasm.min.mjs',
  'js/ocr/ort/ort-wasm-simd-threaded.mjs',
  'js/ocr/ort/ort-wasm-simd-threaded.wasm',
  'modelo/det.onnx',
  'modelo/rec.onnx',
  'modelo/letras.json',
  'modelo/LEEME.txt',
  'modelo/LICENSE-APACHE-2.0.txt',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await (await caches.open(VERSION)).addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })));
    // el lector: solo lo que todavía no está guardado
    const ocr = await caches.open(OCR);
    const faltan = [];
    for (const u of ARCHIVOS_OCR) if (!(await ocr.match(u))) faltan.push(new Request(u, { cache: 'reload' }));
    await ocr.addAll(faltan);
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // borra solo las copias viejas de esta app: en github.io todas tus páginas comparten el mismo origen
    for (const k of await caches.keys()) if (k.startsWith('condensado-') && k !== VERSION && k !== OCR) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (e) => {
  if (e.data === 'activar') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const guardada = await (await caches.open(VERSION)).match(req, { ignoreSearch: true })
      || await (await caches.open(OCR)).match(req, { ignoreSearch: true });
    return guardada || fetch(req);
  })());
});
