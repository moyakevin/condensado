// La página de la hoja: el condensado (el mismo HTML que el v7 aprobado) más lo que le pone la app, que va aparte:
// CABEZA (para el teléfono) y BARRA (los botones, cómo se ve en la pantalla y cómo sale en el papel).
// Es una función sin pantalla para poder probarla con node (pruebas/app.test.mjs).
import { Day, ticketDeJSON } from './motor/dia.js';
import { documento } from './motor/condensado.js';
import { muestra } from './motor/muestra.js';

const CABEZA = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="theme-color" content="#1c1c1e">'
  + '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';

// La barra de la app y cómo se ve la hoja en la pantalla (cada hoja achicada al ancho del teléfono). En el papel no
// sale la barra, la hoja va a su tamaño y la hoja 2 empieza en otra página. Si la impresora deja margen, WebKit la
// achica sola para que quepa: probado en la Mac con margen de 0, ¼ y ½ pulgada (2 páginas, nada cortado).
// 🟡 Falta probarlo en el iPhone con tu impresora.
const BARRA = (nota) => `
<div id="barra-app">
  <button id="ba-volver" type="button">‹ Cámara</button>
  <span id="ba-nota">${nota}</span>
  <button id="ba-compartir" type="button" hidden>Compartir</button>
  <button id="ba-imprimir" type="button">Imprimir</button>
</div>
<style id="estilo-app">
@media screen {
  html, body { background: #3a3a3c !important; }
  body { margin: 0; padding: calc(env(safe-area-inset-top) + 8px) 0 calc(env(safe-area-inset-bottom) + 84px); }
  .page { background: #fff; margin: 0 auto 10px; box-shadow: 0 2px 10px rgba(0,0,0,.45); }
  #barra-app { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 8px;
    padding: 10px 12px calc(env(safe-area-inset-bottom) + 10px); background: rgba(28,28,30,.96); color: #fff;
    font: 600 17px/1.2 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
  #barra-app button { border: 0; border-radius: 12px; padding: 12px 14px; font: inherit; background: #3a3a3c; color: #fff; }
  #barra-app #ba-imprimir { background: #ffd60a; color: #000; }
  #ba-nota { flex: 1; min-width: 0; font-size: 12px; font-weight: 500; color: #c7c7cc; }
  #barra-app [hidden] { display: none; }
}
@media print {
  #barra-app { display: none !important; }
  html, body { background: #fff !important; }
  body { margin: 0 !important; padding: 0 !important; }
  .page { zoom: 1 !important; margin: 0 auto !important; box-shadow: none !important; }
  #pA2 { break-before: page; }
}
</style>
<script id="script-app">
(function () {
  var paginas = document.querySelectorAll('.page');
  function ajustar() {                       // en la pantalla, cada hoja al ancho del teléfono
    var z = Math.min(1, (document.documentElement.clientWidth - 12) / 816);
    for (var i = 0; i < paginas.length; i++) paginas[i].style.zoom = z;
  }
  ajustar();
  addEventListener('resize', ajustar);
  document.getElementById('ba-imprimir').onclick = function () { window.print(); };
  document.getElementById('ba-volver').onclick = function () { location.href = './'; };
  // plan B si no se puede imprimir desde la app: la hoja ya acomodada, como archivo, para mandarla a otro lado
  function archivo() {
    var copia = document.documentElement.cloneNode(true);
    ['#barra-app', '#estilo-app', '#script-app', 'script', 'meta[name=viewport]'].forEach(function (s) {
      copia.querySelectorAll(s).forEach(function (n) { n.remove(); });
    });
    copia.querySelectorAll('.page').forEach(function (p) { p.style.zoom = ''; });
    var html = '<!DOCTYPE html>\\n' + copia.outerHTML;
    return new File([html], 'condensado.html', { type: 'text/html' });
  }
  var b = document.getElementById('ba-compartir');
  if (navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.html', { type: 'text/html' })] })) {
    b.hidden = false;
    b.onclick = function () {
      navigator.share({ files: [archivo()] }).catch(function () {});
    };
  }
})();
</script>
`;

/** el HTML completo de la hoja para lo que guardó la app en 'dia' ({demo: true} o {linea, tickets}) */
export function pagina(dia) {
  const d = dia.demo
    ? new Day(muestra(), 'SAMPLE DAY', { sample: true })
    : new Day(dia.tickets.map(ticketDeJSON), dia.linea || '');
  const nota = dia.demo ? 'Muestra: la app todavía no lee tus tickets.' : '';
  return documento(d, 'Condensado')
    .replace('<head>', `<head>${CABEZA}`)
    .replace('</body>', `${BARRA(nota)}</body>`);
}
