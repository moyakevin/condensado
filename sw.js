// Service worker (PLAN §6.8): guarda la app entera en el teléfono la primera vez y desde entonces la sirve de ahí,
// con o sin señal. Cuando sale una versión nueva, la baja pero espera a que toques Actualizar.
// ⚠ Cada vez que cambie cualquier archivo de la app, cambia VERSION (si no, el teléfono se queda con la vieja).
// La prueba pruebas/app.test.mjs revisa que ARCHIVOS tenga todos los archivos de la app.
const VERSION = 'condensado-2026-12-09c';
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
  'js/lector/armar.js',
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

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // borra solo las copias viejas de esta app: en github.io todas tus páginas comparten el mismo origen
    for (const k of await caches.keys()) if (k.startsWith('condensado-') && k !== VERSION) await caches.delete(k);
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
    const guardada = await (await caches.open(VERSION)).match(req, { ignoreSearch: true });
    return guardada || fetch(req);
  })());
});
