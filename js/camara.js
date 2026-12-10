// La cámara dentro de la app (PLAN §6.2). El visor es video, y un cuadro del video sale corrido con cualquier
// movimiento: así salieron la mayoría de las fotos borrosas del 12/09. Por eso, al tocar el botón, la app le pide
// al iPhone una foto de verdad (ImageCapture.takePhoto, desde iOS 18.4): la saca la cámara de fotos, como la app
// Cámara, no el video. Si el teléfono no la da o tarda demasiado, se queda con el cuadro más nítido de medio
// segundo de video. La foto se guarda completa, sin recortar, y derecha como se ve en el visor.
// Plan B: la cámara normal del iPhone, foto por foto (desdeArchivo).
// Con ?prueba usa una hoja dibujada en vez de la cámara, para probar la app en la compu; con ?prueba=foto, además,
// finge la foto de verdad y la entrega acostada (window.pruebaGiro, 90 o 270), para probar que se endereza.
import { medir } from './calidad.js';

const LADO_REVISION = 1024;   // cada foto se revisa reducida a 1024 px de lado largo, como tus fotos de muestra
const LADO_MINI = 240;
const ESPERA_FOTO = 6000;     // ms: si la foto de verdad no llega en este tiempo, se usa el video
const FALLAS_MAX = 2;         // fotos de verdad fallidas seguidas: con estas, se deja de pedirlas hasta reabrir
const VENTANA = 500;          // ms de video de los que se escoge el cuadro más nítido
const RECORTE = 512;          // px: la nitidez de cada cuadro se mide en un cuadrado del centro, sin reducir
const MIN_LADO_FOTO = 2000;   // una foto de verdad más chica que esto se cambia por el video (el OCR se probó a 2048)
const MAX_PIXELES = 12.5e6;   // una foto más grande (48 MP) se reduce a unos 12 MP: el teléfono se quedaría sin memoria

let stream = null;
let pararPrueba = null;
let captura = null;           // ImageCapture, si el teléfono la tiene
let pedidos = [];             // medidas que se le pueden pedir a la foto de verdad, la que funcionó primero
let fallas = 0;
let ultima = null;            // cómo salió la última foto: { modo, ms, ... }

export async function encender(video) {
  apagar();
  const prueba = new URLSearchParams(location.search).get('prueba');
  if (prueba !== null) {
    stream = hojaDePrueba();
  } else {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sin cámara'), { name: 'SinCamara' });
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      // lo más grande que haya; si el iPhone da 4:3 a 4032×3024 lo toma, si no, lo más cercano (4K, 1080p…)
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } },
    });
  }
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise((ok) => video.addEventListener('loadedmetadata', ok, { once: true }));
  captura = null;
  fallas = 0;
  const pista = stream.getVideoTracks()[0];
  if (prueba === 'foto') captura = capturaDePrueba(video);
  else if (prueba === null && pista && typeof ImageCapture === 'function') {
    try {
      captura = new ImageCapture(pista);
      if (typeof captura.takePhoto !== 'function') captura = null;
    } catch {
      captura = null;
    }
  }
  // la foto se pide del tamaño del video (tu iPhone: 3024×4032). El sensor está acostado, así que primero se pide
  // acostada; si el teléfono no la acepta así, parada, y si tampoco, la que él quiera
  const w = video.videoWidth;
  const h = video.videoHeight;
  pedidos = [{ imageWidth: Math.max(w, h), imageHeight: Math.min(w, h) }, { imageWidth: w, imageHeight: h }, {}];
}

export function apagar() {
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  captura = null;
  if (pararPrueba) pararPrueba();
  pararPrueba = null;
}

/** la cámara sigue dando imagen (al volver de otra app, iOS a veces la apaga) */
export const viva = () => Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live'));

/** cómo toma las fotos: 'foto' (foto de verdad) o 'video' (el cuadro más nítido), y cómo salió la última */
export const modo = () => ({ modo: captura && fallas < FALLAS_MAX ? 'foto' : 'video', ultima });

/** por qué no abrió la cámara, dicho para ti */
export function porQue(e) {
  const iphone = 'Puedes tomar las fotos con la cámara del iPhone.';
  if (e.name === 'NotAllowedError') return `La app no tiene permiso para usar la cámara. ${iphone}`;
  if (e.name === 'SinCamara' || !window.isSecureContext) return `Aquí no se puede abrir la cámara (hace falta https). ${iphone}`;
  if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') return `No se encontró la cámara. ${iphone}`;
  if (e.name === 'NotReadableError') return 'Otra app está usando la cámara. Ciérrala y vuelve a abrir esta.';
  return `No se pudo abrir la cámara (${e.name || e.message}). ${iphone}`;
}

/**
 * La foto: la de verdad si se puede, si no el cuadro más nítido del video. Devuelve el JPEG, su medida, una copia
 * chica para revisarla y cómo se tomó ({ modo, ms, ... }, para ajustar con tus días).
 */
export async function tomar(video) {
  if (!video.videoWidth || !video.videoHeight) throw new Error('La cámara todavía no da imagen');
  const t0 = performance.now();
  let lienzo = null;
  let toma = null;
  if (captura && fallas < FALLAS_MAX) {
    const visto = huella(video, video.videoWidth, video.videoHeight);   // cómo se veía al tocar, para enderezarla
    try {
      const { blob, pedido } = await fotoDeVerdad();
      const img = await cargar(blob);
      if (Math.max(img.naturalWidth, img.naturalHeight) < MIN_LADO_FOTO) {
        throw new Error(`la foto salió de ${img.naturalWidth}×${img.naturalHeight}`);
      }
      const giro = giroPara(img, visto, video.videoWidth > video.videoHeight);
      lienzo = derecha(img, giro);
      toma = { modo: 'foto', original: [img.naturalWidth, img.naturalHeight], giro, pedido: pedidoTexto(pedido) };
      fallas = 0;
    } catch (e) {
      fallas++;
      toma = { error: String(e.message || e.name || e).slice(0, 80) };
      console.warn('la foto de verdad no salió:', e);
    }
  }
  if (!lienzo) {
    const r = await mejorCuadro(video);
    lienzo = r.lienzo;
    toma = { ...toma, modo: 'video', cuadros: r.cuadros };
  }
  const chica = reducir(lienzo, LADO_REVISION);
  const blob = await jpeg(lienzo, 0.9);
  ultima = { ...toma, ms: Math.round(performance.now() - t0) };
  return { blob, ancho: lienzo.width, alto: lienzo.height, chica, toma: ultima };
}

/** pide la foto con las medidas que el teléfono acepte; recuerda las primeras que funcionaron */
async function fotoDeVerdad() {
  let error = null;
  for (const pedido of pedidos) {
    try {
      const blob = await conTiempo(captura.takePhoto(pedido), ESPERA_FOTO);
      if (!blob || !blob.size) throw new Error('la foto salió vacía');
      pedidos = [pedido, ...pedidos.filter((p) => p !== pedido)];
      return { blob, pedido };
    } catch (e) {
      error = e;
      if (e.name === 'Tardo') break;           // si no contesta, no se le vuelve a pedir con otra medida
    }
  }
  throw error;
}

const pedidoTexto = (p) => (p.imageWidth ? `${p.imageWidth}×${p.imageHeight}` : 'la del teléfono');

function conTiempo(promesa, ms) {
  let reloj;
  const tarde = new Promise((ok, mal) => {
    reloj = setTimeout(() => mal(Object.assign(new Error(`no llegó en ${ms / 1000} s`), { name: 'Tardo' })), ms);
  });
  return Promise.race([promesa, tarde]).finally(() => clearTimeout(reloj));
}

// ─────────────────────────────────────────────── enderezar la foto de verdad
// El iPhone puede entregarla acostada (como está el sensor) o de cabeza. Se compara, en chiquito, con lo que se
// veía en el visor al tocar el botón, y se gira lo que haga falta.

const HUELLA = 24;   // lado corto de la huella, en px

/** la imagen en gris, chiquita y normalizada (media 0), con el lado corto de HUELLA px */
function huella(fuente, w, h) {
  const k = HUELLA / Math.min(w, h);
  const c = pintar(fuente, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  const px = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const g = new Float32Array(c.width * c.height);
  let suma = 0;
  for (let i = 0, j = 0; j < g.length; i += 4, j++) {
    g[j] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    suma += g[j];
  }
  const media = suma / g.length;
  for (let j = 0; j < g.length; j++) g[j] -= media;
  return { g, w: c.width, h: c.height };
}

/** el giro (0, 90, 180 o 270, en el sentido del reloj) que deja la foto como se veía el visor */
function giroPara(img, visto, visorAcostado) {
  const acostada = img.naturalWidth > img.naturalHeight;
  const opciones = acostada === visorAcostado ? [0, 180] : [90, 270];
  let mejor = opciones[0];
  let mejorV = -Infinity;
  for (const giro of opciones) {
    const c = derecha(img, giro, visto.w, visto.h);
    const hf = huella(c, c.width, c.height);
    if (hf.w !== visto.w || hf.h !== visto.h) continue;
    let v = 0;
    for (let j = 0; j < hf.g.length; j++) v += hf.g[j] * visto.g[j];
    if (v > mejorV) {
      mejorV = v;
      mejor = giro;
    }
  }
  return mejor;
}

/** la foto girada en un lienzo nuevo; con medida, reducida a esa medida (si no, a 12 MP como mucho) */
function derecha(img, giro, aw, ah) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const lado = giro % 180 !== 0;
  let w = lado ? ih : iw;
  let h = lado ? iw : ih;
  if (aw) {
    w = aw;
    h = ah;
  } else if (w * h > MAX_PIXELES) {
    const k = Math.sqrt(MAX_PIXELES / (w * h));
    w = Math.round(w * k);
    h = Math.round(h * k);
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: Boolean(aw) });
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(w / 2, h / 2);
  ctx.rotate((giro * Math.PI) / 180);
  const [dw, dh] = lado ? [h, w] : [w, h];
  ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
  return c;
}

// ─────────────────────────────────────────────── sin foto de verdad: el cuadro más nítido
// Al tocar el botón el teléfono se mueve, y los primeros cuadros salen corridos. Se miran los cuadros de medio
// segundo y se queda el más nítido (medido en el centro, a tamaño completo). Dos lienzos: en uno está el mejor
// hasta ahora y en el otro se pinta el siguiente.
const lienzos = [document.createElement('canvas'), document.createElement('canvas')];

async function mejorCuadro(video) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  for (const c of lienzos) {
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  }
  let [mejor, otro] = lienzos;
  let mejorV = -1;
  let cuadros = 0;
  const fin = performance.now() + VENTANA;
  do {
    otro.getContext('2d').drawImage(video, 0, 0, w, h);
    const v = nitidezCentro(otro);
    cuadros++;
    if (v > mejorV) {
      mejorV = v;
      [mejor, otro] = [otro, mejor];
    }
    await siguienteCuadro(video);
  } while (performance.now() < fin);
  return { lienzo: mejor, cuadros };
}

const recorte = document.createElement('canvas');

function nitidezCentro(c) {
  const r = Math.min(RECORTE, c.width, c.height);
  recorte.width = r;
  recorte.height = r;
  recorte.getContext('2d', { willReadFrequently: true })
    .drawImage(c, (c.width - r) / 2, (c.height - r) / 2, r, r, 0, 0, r, r);
  return medir(recorte).nitidez;
}

function siguienteCuadro(video) {
  return new Promise((ok) => {
    const reloj = setTimeout(ok, 120);         // por si el video no avisa del cuadro nuevo
    if (video.requestVideoFrameCallback) {
      video.requestVideoFrameCallback(() => {
        clearTimeout(reloj);
        ok();
      });
    }
  });
}

// ─────────────────────────────────────────────── plan B y utilidades

/** plan B: una foto de la cámara normal del iPhone; se guarda tal cual */
export async function desdeArchivo(file) {
  const img = await cargar(file);
  return {
    blob: file, ancho: img.naturalWidth, alto: img.naturalHeight, chica: reducir(img, LADO_REVISION),
    toma: { modo: 'archivo' },
  };
}

export const miniatura = (chica) => jpeg(reducir(chica, LADO_MINI), 0.8);

/** reduce a la mitad las veces que haga falta y luego al tamaño final: así sale parecido en cualquier teléfono */
function reducir(fuente, lado) {
  let w = fuente.naturalWidth || fuente.width;
  let h = fuente.naturalHeight || fuente.height;
  let src = fuente;
  const k = Math.min(1, lado / Math.max(w, h));
  const fw = Math.max(1, Math.round(w * k));
  const fh = Math.max(1, Math.round(h * k));
  while (w / 2 >= fw * 1.5) {
    w = Math.round(w / 2);
    h = Math.round(h / 2);
    src = pintar(src, w, h);
  }
  return pintar(src, fw, fh);
}

function pintar(src, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, w, h);
  return c;
}

const jpeg = (c, calidad) => new Promise((ok, mal) => {
  c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo guardar la foto'))), 'image/jpeg', calidad);
});

function cargar(blob) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); ok(img); };
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error('No se pudo abrir la foto')); };
    img.src = url;
  });
}

/** ?prueba: una hoja de ticket dibujada, para probar sin cámara. window.pruebaBorrosa = true la desenfoca;
 *  window.pruebaTemblor = true desenfoca 2 de cada 3 cuadros, como la mano al tocar el botón. Con
 *  window.pruebaImagen (una foto de verdad ya cargada) el visor la muestra a ella: para probar un día completo */
function hojaDePrueba() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 2048;
  const ctx = c.getContext('2d');
  let k = 0;
  const dibujar = () => {
    ctx.filter = 'none';
    if (window.pruebaImagen) {
      ctx.drawImage(window.pruebaImagen, 0, 0, c.width, c.height);
      return;
    }
    ctx.fillStyle = '#5a5248';
    ctx.fillRect(0, 0, c.width, c.height);
    if (window.pruebaBorrosa || (window.pruebaTemblor && k++ % 3)) ctx.filter = 'blur(8px)';
    ctx.fillStyle = '#f4f2ee';
    ctx.fillRect(150, 180, 1236, 1600);
    ctx.fillStyle = '#151515';
    ctx.font = '600 34px Menlo, monospace';
    for (let i = 0; i < 36; i++) {
      ctx.fillText(`${String(230 + i * 7).padStart(5, '0')}  J50F52  MONROE 2/8  6/8   20`, 200, 260 + i * 42);
    }
    ctx.fillStyle = '#151515';
    ctx.fillRect(150, 180, 1236, 60);          // una franja arriba: así se nota si la foto sale de cabeza
    ctx.filter = 'none';
  };
  dibujar();
  const reloj = setInterval(dibujar, 100);
  pararPrueba = () => clearInterval(reloj);
  return c.captureStream(10);
}

/** ?prueba=foto: finge la foto de verdad del iPhone. Sale acostada, girada window.pruebaGiro grados (90 si no se
 *  dice), con window.pruebaFotoFalla = true falla, y con window.pruebaFotoChica = true sale de 1600 px. Con
 *  window.pruebaImagen sale de esa foto, a su tamaño */
function capturaDePrueba(video) {
  return {
    async takePhoto() {
      await new Promise((ok) => setTimeout(ok, 250));
      if (window.pruebaFotoFalla) throw Object.assign(new Error('falla de prueba'), { name: 'UnknownError' });
      const giro = window.pruebaGiro ?? 90;
      const fuente = window.pruebaImagen || video;
      const fw = window.pruebaImagen ? fuente.naturalWidth || fuente.width : video.videoWidth;
      const fh = window.pruebaImagen ? fuente.naturalHeight || fuente.height : video.videoHeight;
      const k = window.pruebaFotoChica ? 1600 / Math.max(fw, fh) : 1;
      const w = Math.round(fw * k);
      const h = Math.round(fh * k);
      const lado = giro % 180 !== 0;
      const c = document.createElement('canvas');
      c.width = lado ? h : w;
      c.height = lado ? w : h;
      const ctx = c.getContext('2d');
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate((-giro * Math.PI) / 180);       // la deja como saldría: hay que girarla `giro` para enderezarla
      ctx.drawImage(fuente, -w / 2, -h / 2, w, h);
      return jpeg(c, 0.92);
    },
  };
}
