// El lector de fotos (PLAN §6.3), aparte de la pantalla para que la cámara no se trabe: recibe cada foto, la lee
// con PaddleOCR (js/ocr/ppocr.js) y devuelve los renglones. Lee una foto a la vez, en el orden en que llegan.
// Los modelos y el motor se cargan la primera vez y se quedan (el service worker los guarda: funciona sin señal).
import * as ort from './ort/ort.wasm.min.mjs';
import { crearOCR } from './ppocr.js';

ort.env.wasm.wasmPaths = new URL('./ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;          // GitHub Pages no da el aislamiento que piden varios hilos
const MODELO = new URL('../../modelo/', import.meta.url).href;
// el lado largo para buscar los renglones: con 2048 lee lo mismo que con la foto entera y en la mitad de tiempo
const LADO = 2048;

let ocr = null;
let cola = Promise.resolve();

async function cargar() {
  const traer = async (f, como) => {
    const r = await fetch(MODELO + f);
    if (!r.ok) throw new Error(`no se pudo cargar ${f} (${r.status})`);
    return r[como]();
  };
  const [det, rec, letras] = await Promise.all([traer('det.onnx', 'arrayBuffer'), traer('rec.onnx', 'arrayBuffer'), traer('letras.json', 'json')]);
  return crearOCR({ ort, det, rec, dict: letras });
}

async function pixeles(blob) {
  const bmp = await createImageBitmap(blob);
  const cv = new OffscreenCanvas(bmp.width, bmp.height);
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  const img = g.getImageData(0, 0, bmp.width, bmp.height);
  bmp.close();
  return img;
}

async function leer({ id, blob }) {
  try {
    const t0 = performance.now();
    ocr ??= await cargar();
    const r = await ocr.leer(await pixeles(blob), { lado: LADO });
    postMessage({ id, ok: true, r: { ancho: r.ancho, alto: r.alto, renglones: r.renglones, ms: Math.round(performance.now() - t0) } });
  } catch (e) {
    postMessage({ id, ok: false, error: String(e && e.message ? e.message : e) });
  }
}

onmessage = (e) => {
  if (e.data === 'cargar') {
    cola = cola.then(async () => { try { ocr ??= await cargar(); postMessage({ cargado: true }); } catch (err) { postMessage({ cargado: false, error: String(err.message || err) }); } });
    return;
  }
  cola = cola.then(() => leer(e.data));
};
