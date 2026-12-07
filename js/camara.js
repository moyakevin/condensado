// La cámara dentro de la app (PLAN §6.2). Pide la resolución más alta que dé el iPhone y guarda el cuadro
// completo del video, sin recortar: lo que ves en el visor es lo que queda en la foto.
// Plan B: la cámara normal del iPhone, foto por foto (desdeArchivo).
// Con ?prueba en la dirección usa una hoja dibujada en vez de la cámara, para probar la app en la compu.
const LADO_REVISION = 1024;   // cada foto se revisa reducida a 1024 px de lado largo, como tus fotos de muestra
const LADO_MINI = 240;

let stream = null;
let pararPrueba = null;

export async function encender(video) {
  apagar();
  if (new URLSearchParams(location.search).has('prueba')) {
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
}

export function apagar() {
  if (stream) for (const t of stream.getTracks()) t.stop();
  stream = null;
  if (pararPrueba) pararPrueba();
  pararPrueba = null;
}

/** la cámara sigue dando imagen (al volver de otra app, iOS a veces la apaga) */
export const viva = () => Boolean(stream?.getVideoTracks().some((t) => t.readyState === 'live'));

/** por qué no abrió la cámara, dicho para ti */
export function porQue(e) {
  const iphone = 'Puedes tomar las fotos con la cámara del iPhone.';
  if (e.name === 'NotAllowedError') return `La app no tiene permiso para usar la cámara. ${iphone}`;
  if (e.name === 'SinCamara' || !window.isSecureContext) return `Aquí no se puede abrir la cámara (hace falta https). ${iphone}`;
  if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') return `No se encontró la cámara. ${iphone}`;
  if (e.name === 'NotReadableError') return 'Otra app está usando la cámara. Ciérrala y vuelve a abrir esta.';
  return `No se pudo abrir la cámara (${e.name || e.message}). ${iphone}`;
}

const grande = document.createElement('canvas');

/** la foto: el cuadro del video en JPEG y una copia chica para revisarla */
export async function tomar(video) {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) throw new Error('La cámara todavía no da imagen');
  grande.width = w;
  grande.height = h;
  grande.getContext('2d').drawImage(video, 0, 0, w, h);
  const chica = reducir(grande, LADO_REVISION);
  const blob = await jpeg(grande, 0.9);
  return { blob, ancho: w, alto: h, chica };
}

/** plan B: una foto de la cámara normal del iPhone; se guarda tal cual */
export async function desdeArchivo(file) {
  const img = await cargar(file);
  return { blob: file, ancho: img.naturalWidth, alto: img.naturalHeight, chica: reducir(img, LADO_REVISION) };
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

/** ?prueba: una hoja de ticket dibujada, para probar sin cámara. window.pruebaBorrosa = true la desenfoca. */
function hojaDePrueba() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 2048;
  const ctx = c.getContext('2d');
  const dibujar = () => {
    ctx.filter = 'none';
    ctx.fillStyle = '#5a5248';
    ctx.fillRect(0, 0, c.width, c.height);
    if (window.pruebaBorrosa) ctx.filter = 'blur(8px)';
    ctx.fillStyle = '#f4f2ee';
    ctx.fillRect(150, 180, 1236, 1600);
    ctx.fillStyle = '#151515';
    ctx.font = '600 34px Menlo, monospace';
    for (let k = 0; k < 36; k++) {
      ctx.fillText(`${String(230 + k * 7).padStart(5, '0')}  J50F52  MONROE 2/8  6/8   20`, 200, 260 + k * 42);
    }
    ctx.filter = 'none';
  };
  dibujar();
  const reloj = setInterval(dibujar, 100);
  pararPrueba = () => clearInterval(reloj);
  return c.captureStream(10);
}
