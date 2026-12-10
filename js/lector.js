// La lectura de los tickets (PLAN §6.3–6.5). Cada foto se lee con el OCR (PaddleOCR, en js/ocr/trabajador.js,
// aparte de la pantalla y sin señal) en cuanto la tomas, mientras tomas la siguiente. Al tocar Listo se espera a las
// que falten y el lector (lector/armar.js) arma los tickets del día, con sus dudas.
import { armarDia } from './lector/armar.js';
import { revisarDe, ticketsConDudas } from './lector/dudas.js';

let trabajador = null;
const pedidas = new Map();            // id → {ok, mal}
let siguiente = 1;
const enCurso = new WeakMap();        // foto → la promesa de su lectura

function hilo() {
  if (trabajador) return trabajador;
  trabajador = new Worker(new URL('./ocr/trabajador.js', import.meta.url), { type: 'module' });
  trabajador.onmessage = (e) => {
    const p = pedidas.get(e.data.id);
    if (!p) return;
    pedidas.delete(e.data.id);
    if (e.data.ok) p.ok(e.data.r);
    else p.mal(new Error(e.data.error));
  };
  trabajador.onerror = (e) => {
    // el trabajador se cayó (sin memoria, o no cargó): lo que estaba pendiente falla y el siguiente pedido lo
    // vuelve a crear
    for (const p of pedidas.values()) p.mal(new Error(e.message || 'el lector se detuvo'));
    pedidas.clear();
    trabajador = null;
  };
  return trabajador;
}

function pedir(blob) {
  return new Promise((ok, mal) => {
    const id = siguiente++;
    pedidas.set(id, { ok, mal });
    hilo().postMessage({ id, blob });
  });
}

/** carga el lector antes de la primera foto, para que la primera no tarde más */
export function prepararLector() {
  hilo().postMessage('cargar');
}

/**
 * Lee una foto con el OCR (una sola vez por foto). Deja lo leído en f.ocr: {ancho, alto, renglones, ms}.
 * @param {{blob: Blob, ocr?: object}} f
 */
export function leerFoto(f) {
  if (f.ocr) return Promise.resolve(f.ocr);
  if (!enCurso.has(f)) {
    const p = pedir(f.blob).then((r) => { f.ocr = r; return r; }).finally(() => enCurso.delete(f));
    enCurso.set(f, p);
  }
  return enCurso.get(f);
}

/**
 * Los tickets del día, de las fotos en el orden del mazo.
 * @param {Array<{blob: Blob, ocr?: object, medidas?: {nitidez: number}, hora?: number}>} fotos
 * @param {(hechas: number, total: number) => void} [progreso]
 * @returns {Promise<{linea: string, tickets: Array, revisar: Array, cards: Array, avisos: Array<{foto: number, motivo: string}>}>}
 *   tickets: los que van a la hoja ([número, puertas, modelo, ancho, opciones]; ver ticketDeJSON en motor/dia.js),
 *   con duda: true los que llevan ⚠ · revisar: lo que sale en CHECK (lector/dudas.js) · cards: cada card con su
 *   ticket (o null) y sus dudas · avisos: fotos que no se pudieron leer o que se repiten
 */
export async function leerDia(fotos, progreso = () => {}) {
  let hechas = fotos.filter((f) => f.ocr).length;
  progreso(hechas, fotos.length);
  // una foto que el lector no pudo leer cuenta como ilegible (te pide repetirla); si no pudo con ninguna, el
  // problema es el lector (no cargó): eso sí se avisa
  const fallas = [];
  await Promise.all(fotos.map((f) => (f.ocr ? null
    : leerFoto(f).catch((e) => { fallas.push(e); }).then(() => progreso(++hechas, fotos.length)))));
  if (fallas.length && !fotos.some((f) => f.ocr)) throw fallas[0];
  const leidas = fotos.map((f, i) => ({
    foto: `foto-${String(i + 1).padStart(2, '0')}.jpg`, ...f.ocr, nitidez: f.medidas ? f.medidas.nitidez : null,
  }));
  const dia = armarDia(leidas);
  return { ...dia, linea: linea(dia, fotos), tickets: ticketsConDudas(dia.cards), revisar: revisarDe(dia.cards) };
}

/** lo que va arriba del título de la hoja: las líneas del día y la fecha en que se tomaron las fotos */
function linea(dia, fotos) {
  const LINEAS = { F: 'FLAT PANEL', L8: 'LINE 8', L7: 'LINE 7' };
  const vistas = [];
  // los remakes (naranjas) vienen en el batch de otra línea: no cuentan para el encabezado
  for (const c of dia.cards.filter((x) => !/-sb:/.test(String(x.n)))) {
    const t = LINEAS[c.linea];
    if (t && !vistas.includes(t)) vistas.push(t);
  }
  const h = fotos.find((f) => f.hora)?.hora;
  const fecha = h ? new Date(h).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: '2-digit' }) : '';
  return [vistas.join(' · '), fecha].filter(Boolean).join(' — ');
}
