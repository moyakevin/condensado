// La hoja lista para imprimir (PLAN §5, el v7). Aquí el condensado ES la página (lo arma pagina.js), con una barra
// que no sale en el papel. Imprimir no usa la impresión del navegador (en la app instalada del iPhone no hace nada):
// arma un PDF con js/imprimir.js y lo manda a la hoja de compartir, donde está Imprimir.
import { leer } from './datos.js';
import { pagina } from './pagina.js';

try {
  const dia = await leer('dia');
  if (!dia) {
    location.replace('./');
  } else {
    const html = pagina(dia);
    if (document.readyState !== 'complete') await new Promise((ok) => addEventListener('load', ok, { once: true }));
    // la hoja reemplaza a esta página: así corren sus scripts (el que reparte las filas entre las 2 hojas)
    document.open();
    document.write(html);
    document.close();
  }
} catch (e) {
  document.body.innerHTML = '<p style="color:#fff;font:17px -apple-system,system-ui,sans-serif;padding:24px">'
    + 'No se pudo armar la hoja.</p><p style="color:#c7c7cc;font:14px -apple-system,system-ui,sans-serif;padding:0 24px">'
    + String(e && e.message ? e.message : e).replace(/</g, '&lt;')
    + '</p><p style="padding:0 24px"><a href="./" style="color:#ffd60a;font:600 17px -apple-system,system-ui,sans-serif">‹ Volver a la cámara</a></p>';
}
