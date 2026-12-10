// La página de la hoja: el condensado (el mismo HTML que el v7 aprobado) más lo que le pone la app, que va aparte:
// CABEZA (para el teléfono) y BARRA (los botones, la vista de la hoja y cómo sale en el papel).
// Es una función sin pantalla para poder probarla con node (pruebas/app.test.mjs).
import { Day, ticketDeJSON } from './motor/dia.js';
import { documento } from './motor/condensado.js';
import { muestra } from './motor/muestra.js';

// El iPhone agranda por su cuenta la letra de lo que es más ancho que la pantalla (la hoja mide 816 px) y eso
// descuadra la hoja: aquí no. Va en <head> para que ya valga cuando el script del v7 mide y reparte las filas.
const CABEZA = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
  + '<meta name="theme-color" content="#1c1c1e">'
  + '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">'
  + '<style id="estilo-cabeza">html{-webkit-text-size-adjust:100%;text-size-adjust:100%}</style>';

// En la pantalla no se ve la hoja de HTML: se ve su imagen, la misma que va en el PDF (js/imprimir.js), así que lo
// que ves es lo que sale en el papel. Imprimir manda el PDF a la hoja de compartir del iPhone, que trae Imprimir.
// Si algo falla al dibujarla, plan B: la hoja de HTML achicada al ancho del teléfono y la impresión del navegador.
const BARRA = (nota) => `
<div id="vista-app"><p id="preparando">Preparando la hoja…</p></div>
<div id="barra-app">
  <button id="ba-volver" type="button">‹ Cámara</button>
  <span id="ba-nota">${nota}</span>
  <button id="ba-imprimir" type="button" disabled>Imprimir</button>
</div>
<style id="estilo-app">
@media screen {
  html, body { background: #3a3a3c !important; }
  body { margin: 0; padding: calc(env(safe-area-inset-top) + 8px) 0 calc(env(safe-area-inset-bottom) + 84px); }
  .page { position: absolute !important; left: -20000px; top: 0; }
  body.sin-vista .page { position: relative !important; left: 0; background: #fff; margin: 0 auto 10px; box-shadow: 0 2px 10px rgba(0,0,0,.45); }
  #vista-app img { display: block; width: calc(100% - 12px); max-width: 816px; height: auto; margin: 0 auto 10px; background: #fff; box-shadow: 0 2px 10px rgba(0,0,0,.45); }
  #preparando { color: #c7c7cc; font: 500 15px/1.4 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; text-align: center; padding: 48px 16px; }
  #barra-app { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 8px;
    padding: 10px 12px calc(env(safe-area-inset-bottom) + 10px); background: rgba(28,28,30,.96); color: #fff;
    font: 600 17px/1.2 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; }
  #barra-app button { border: 0; border-radius: 12px; padding: 12px 14px; font: inherit; background: #3a3a3c; color: #fff; }
  #barra-app #ba-imprimir { background: #ffd60a; color: #000; }
  #barra-app button:disabled { opacity: .45; }
  #ba-nota { flex: 1; min-width: 0; font-size: 12px; font-weight: 500; color: #c7c7cc; }
}
@media print {
  #barra-app, #vista-app { display: none !important; }
  html, body { background: #fff !important; }
  body { margin: 0 !important; padding: 0 !important; }
  .page { position: relative !important; left: 0 !important; zoom: 1 !important; margin: 0 auto !important; box-shadow: none !important; }
  #pA2 { break-before: page; }
}
</style>
<script type="module" id="script-app">
import { svgDeHoja, jpegDeHoja, pdfDeJpegs } from './js/imprimir.js';
const boton = document.getElementById('ba-imprimir');
const nota = document.getElementById('ba-nota');
const vista = document.getElementById('vista-app');
document.getElementById('ba-volver').onclick = () => { location.href = './'; };
let archivo = null;
let direccion = null;
function enPantalla() {
  document.body.classList.add('sin-vista');
  vista.textContent = '';
  const ajustar = () => {
    const z = Math.min(1, (document.documentElement.clientWidth - 12) / 816);
    for (const p of document.querySelectorAll('.page')) p.style.zoom = z;
  };
  ajustar();
  addEventListener('resize', ajustar);
}
try {
  const css = document.querySelector('head style:not([id])').textContent;
  const sprite = document.querySelector('body > svg');
  const hojas = [];
  for (const p of document.querySelectorAll('.page')) hojas.push(await jpegDeHoja(svgDeHoja(p, css, sprite)));
  vista.textContent = '';
  hojas.forEach((h, i) => {
    const img = new Image();
    img.alt = 'Hoja ' + (i + 1);
    img.src = URL.createObjectURL(h.blob);
    vista.appendChild(img);
  });
  archivo = new File([pdfDeJpegs(hojas)], 'condensado.pdf', { type: 'application/pdf' });
  direccion = URL.createObjectURL(archivo);
  window.hojaPDF = archivo;
} catch (e) {
  console.error(e);
  enPantalla();
}
boton.disabled = false;
boton.onclick = () => {
  if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
    navigator.share({ files: [archivo] }).catch((e) => {
      if (e.name !== 'AbortError') nota.textContent = 'No se abrió la hoja de compartir: toca Imprimir otra vez.';
    });
  } else if (direccion) {
    window.open(direccion, '_blank');
  } else {
    window.print();
  }
};
document.body.dataset.hoja = archivo ? 'pdf' : 'pantalla';
</script>
`;

/** el HTML completo de la hoja para lo que guardó la app en 'dia' ({demo: true} o {linea, tickets}) */
export function pagina(dia) {
  const d = dia.demo
    ? new Day(muestra(), 'SAMPLE DAY', { sample: true })
    : new Day(dia.tickets.map(ticketDeJSON), dia.linea || '', { revisar: dia.revisar || [] });
  const nota = dia.demo ? 'Muestra: la app todavía no lee tus tickets.' : '';
  return documento(d, 'Condensado')
    .replace('<head>', `<head>${CABEZA}`)
    .replace('</body>', `${BARRA(nota)}</body>`);
}
