// La app (PLAN §6.1): una sola pantalla, la cámara, con el botón grande para tomar la foto y el de Listo.
// Al tocar Listo, si alguna foto salió mal te la enseña para que la repitas (P58) y luego abre la hoja lista para
// imprimir (P57). Las fotos se guardan en el teléfono en el orden en que las tomas: ese es el orden del mazo.
import * as datos from './datos.js';
import * as camara from './camara.js';
import { medir, problema, MOTIVO } from './calidad.js';
import { leerDia } from './lector.js';

const $ = (id) => document.getElementById(id);
const visor = $('visor');
const fotos = [];          // las del día, en orden: { id, blob, mini, ancho, alto, medidas, problema, aceptada, hora }
let repitiendo = null;     // la foto que se está repitiendo (P58)
let enRevision = null;     // la que enseña la pantalla de repetir
let ocupada = false;       // tomando una foto: así un doble toque no saca dos
const urls = {};           // las imágenes que se están viendo, para soltar la memoria al cambiarlas

addEventListener('unhandledrejection', (e) => aviso(e.reason?.message || String(e.reason)));
addEventListener('error', (e) => aviso(e.message));
iniciar();

async function iniciar() {
  enlazar();
  servicio();
  avisoInstalar();
  fotos.push(...(await datos.fotos()));
  pintar();
  await encender();
  pantallaEncendida();
}

function enlazar() {
  $('disparar').addEventListener('click', disparar);
  $('listo').addEventListener('click', listo);
  $('miniatura').addEventListener('click', abrirMenu);
  $('archivo').addEventListener('change', desdeArchivo);
  $('sin-camara-iphone').addEventListener('click', () => $('archivo').click());
  $('rep-cancelar').addEventListener('click', () => { repitiendo = null; pintar(); });
  $('rev-repetir').addEventListener('click', () => { repitiendo = enRevision; mostrar('camara'); pintar(); });
  $('rev-usar').addEventListener('click', usarAsi);
  // compartir y abrir la cámara del iPhone tienen que salir del mismo toque, sin esperar nada antes
  $('m-compartir').addEventListener('click', () => { cerrarMenu(); compartir(); });
  $('m-iphone').addEventListener('click', () => { cerrarMenu(); $('archivo').click(); });
  $('m-borrar').addEventListener('click', () => { cerrarMenu(); borrarUltima(); });
  $('m-otro').addEventListener('click', () => { cerrarMenu(); otroDia(); });
  $('m-cerrar').addEventListener('click', cerrarMenu);
  $('menu').addEventListener('click', (e) => { if (e.target === $('menu')) cerrarMenu(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    pantallaEncendida();
    if (!camara.viva()) encender();          // al volver de otra app, iOS a veces apaga la cámara
  });
}

// ═══════════════════════════════════════════════════════ la cámara
async function encender() {
  try {
    await camara.encender(visor);
    $('sin-camara').hidden = true;
    $('disparar').disabled = false;
    const w = visor.videoWidth;
    const h = visor.videoHeight;
    $('resolucion').textContent = `${w}×${h} · ${(w * h / 1e6).toFixed(1)} MP`;   // Fase 1: medir la resolución
  } catch (e) {
    $('disparar').disabled = true;
    $('sin-camara').hidden = false;
    $('sin-camara-texto').textContent = camara.porQue(e);
    $('resolucion').textContent = '';
  }
}

/** el botón se queda apretado mientras el iPhone saca la foto; el destello dice que ya quedó: hasta entonces,
 *  quieto (PLAN §6.2) */
async function disparar() {
  if (ocupada || !camara.viva()) return;
  ocupada = true;
  $('disparar').classList.add('tomando');
  try {
    const foto = await camara.tomar(visor);
    $('disparar').classList.remove('tomando');
    destello();
    await guardar(foto);
  } finally {
    $('disparar').classList.remove('tomando');
    ocupada = false;
  }
}

async function desdeArchivo(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) await guardar(await camara.desdeArchivo(file));
}

/** revisa la foto y la guarda al final, o en el lugar de la que se está repitiendo */
async function guardar({ blob, ancho, alto, chica, toma }) {
  const medidas = medir(chica);
  const f = { blob, ancho, alto, medidas, problema: problema(medidas), aceptada: false, mini: await camara.miniatura(chica), hora: Date.now(), toma };
  if (repitiendo) {
    f.id = repitiendo.id;
    await datos.cambiarFoto(f);
    fotos[fotos.indexOf(repitiendo)] = f;
    repitiendo = null;
    pintar();
    await listo();                           // la siguiente que salió mal, o la hoja
    return;
  }
  f.id = await datos.agregarFoto(f);
  fotos.push(f);
  if (fotos.length === 1) datos.persistir();
  pintar();
}

function destello() {
  const d = $('destello');
  d.classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.remove('on')));
}

// ═══════════════════════════════════════════════════════ Listo
async function listo() {
  if (!fotos.length) {
    aviso('Todavía no hay fotos');
    return;
  }
  const mala = fotos.find((f) => f.problema && !f.aceptada);
  if (mala) {
    revisar(mala);
    return;
  }
  $('listo').disabled = true;
  try {
    const leido = await leerDia(fotos);       // Fase 1–2: todavía no lee, así que sale la muestra
    await datos.guardar('dia', leido ? { ...leido, fotos: fotos.length } : { demo: true, fotos: fotos.length });
    camara.apagar();
    location.href = 'hoja.html';
  } finally {
    $('listo').disabled = false;
  }
}

/** la foto que salió mal, para repetirla (P58) */
function revisar(f) {
  enRevision = f;
  ver('rev-img', f.blob);
  $('rev-titulo').textContent = `Foto ${fotos.indexOf(f) + 1} de ${fotos.length}`;
  $('rev-motivo').textContent = `Salió ${MOTIVO[f.problema]}. Repítela.`;
  const m = f.medidas;                        // Fase 1: los números, para ajustar los límites
  $('rev-datos').textContent = `nitidez ${m.nitidez} · brillo ${m.brillo} · quemado ${(m.reflejo * 100).toFixed(1)} %`;
  mostrar('revisar');
}

async function usarAsi() {
  enRevision.aceptada = true;
  await datos.cambiarFoto(enRevision);
  pintar();
  await listo();
}

function mostrar(cual) {
  $('camara').hidden = cual !== 'camara';
  $('revisar').hidden = cual !== 'revisar';
}

// ═══════════════════════════════════════════════════════ el menú de la miniatura
async function abrirMenu() {
  const version = 'caches' in window ? (await caches.keys()).find((k) => k.startsWith('condensado-')) : null;
  const cam = visor.videoWidth ? `cámara ${visor.videoWidth}×${visor.videoHeight}` : '';
  $('menu-info').textContent = [nFotos(fotos.length), cam, comoToma(), version].filter(Boolean).join(' · ');
  $('m-compartir').disabled = !fotos.length;
  $('m-borrar').disabled = !fotos.length;
  $('menu').showModal();
}

/** cómo está sacando las fotos: de verdad o del video, y cuánto tardó la última (para ajustar con tus días) */
function comoToma() {
  if (!visor.videoWidth) return '';
  const { modo, ultima } = camara.modo();
  const u = ultima ? ` (la última: ${ultima.modo === 'foto' ? 'foto' : 'video'}, ${(ultima.ms / 1000).toFixed(1)} s${ultima.error ? `, ${ultima.error}` : ''})` : '';
  return (modo === 'foto' ? 'fotos de verdad' : 'cuadros del video') + u;
}

function cerrarMenu() {
  if ($('menu').open) $('menu').close();
}

/** Fase 1: las fotos tal como las toma la app (y sus medidas), para probar los motores de OCR */
function compartir() {
  const nombre = (i) => `foto-${String(i + 1).padStart(2, '0')}.jpg`;
  const archivos = fotos.map((f, i) => new File([f.blob], nombre(i), { type: f.blob.type || 'image/jpeg' }));
  const medidas = fotos.map((f, i) => ({ foto: nombre(i), ancho: f.ancho, alto: f.alto, ...f.medidas, problema: f.problema, aceptada: f.aceptada, toma: f.toma }));
  const conMedidas = { files: [...archivos, new File([JSON.stringify(medidas, null, 1)], 'medidas.json', { type: 'application/json' })] };
  const paquete = navigator.canShare?.(conMedidas) ? conMedidas : { files: archivos };
  if (!navigator.canShare?.(paquete)) {
    aviso('Este navegador no puede compartir las fotos');
    return;
  }
  navigator.share(paquete).catch((e) => { if (e.name !== 'AbortError') aviso(`No se pudieron compartir: ${e.message}`); });
}

async function borrarUltima() {
  const f = fotos[fotos.length - 1];
  if (!f || !confirm(`¿Borrar la foto ${fotos.length}?`)) return;
  await datos.borrarFoto(f.id);
  fotos.pop();
  if (repitiendo === f) repitiendo = null;
  pintar();
}

async function otroDia() {
  const n = fotos.length;
  if (n && !confirm(n === 1 ? '¿Borrar la foto y empezar otro día?' : `¿Borrar las ${n} fotos y empezar otro día?`)) return;
  await datos.borrarFotos();
  await datos.borrar('dia');
  fotos.length = 0;
  repitiendo = null;
  pintar();
}

// ═══════════════════════════════════════════════════════ pantalla
function pintar() {
  const n = fotos.length;
  const ult = fotos[n - 1];
  $('cuenta').textContent = nFotos(n);
  ver('mini-img', ult?.mini);
  $('miniatura').classList.toggle('vacia', !ult);
  $('miniatura').classList.toggle('mala', Boolean(ult?.problema && !ult.aceptada));
  $('repitiendo').hidden = !repitiendo;
  if (repitiendo) $('rep-n').textContent = `${fotos.indexOf(repitiendo) + 1} de ${n}`;
  $('listo').hidden = Boolean(repitiendo);
}

const nFotos = (n) => (n === 1 ? '1 foto' : `${n} fotos`);

function ver(id, blob) {
  const img = $(id);
  if (urls[id]) URL.revokeObjectURL(urls[id]);
  urls[id] = blob ? URL.createObjectURL(blob) : null;
  if (urls[id]) img.src = urls[id];
  else img.removeAttribute('src');
}

let relojAviso = null;
function aviso(texto) {
  const a = $('aviso');
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(relojAviso);
  relojAviso = setTimeout(() => { a.hidden = true; }, 4000);
}

let candado = null;
/** la pantalla no se apaga mientras la app está abierta (en iPhone, desde iOS 18.4 en la app instalada) */
async function pantallaEncendida() {
  try {
    if ('wakeLock' in navigator && !candado) {
      candado = await navigator.wakeLock.request('screen');
      candado.addEventListener('release', () => { candado = null; });
    }
  } catch {
    // sin permiso o sin soporte: la pantalla se apaga como siempre
  }
}

/** instalada en la pantalla de inicio funciona sin señal y iOS no le borra los datos (PLAN §6.8) */
function avisoInstalar() {
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (instalada || localStorage.getItem('condensado-aviso-instalar') === 'no') return;
  $('instalar').hidden = false;
  $('instalar-no').addEventListener('click', () => {
    localStorage.setItem('condensado-aviso-instalar', 'no');
    $('instalar').hidden = true;
  });
}

/** el service worker guarda la app para usarla sin señal; si hay versión nueva, avisa y se actualiza cuando tú
 *  digas (PLAN §6.8) */
async function servicio() {
  if (!('serviceWorker' in navigator)) return;
  let pedida = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (pedida) location.reload(); });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const avisar = (w) => {
      $('actualizar').hidden = false;
      $('actualizar-si').onclick = () => {
        pedida = true;
        w.postMessage('activar');
      };
    };
    if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  } catch (e) {
    console.warn('sin service worker:', e);
  }
}
