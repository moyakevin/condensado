// PP-OCR en el navegador: detección (DB) + reconocimiento (CTC) con ONNX Runtime Web, sin OpenCV.
// Hace lo mismo que el pipeline de PaddleOCR (DBPostProcess, get_rotate_crop_image, resize_norm_img,
// CTCLabelDecode), simplificado para hojas impresas casi derechas: cada caja es un rectángulo girado.
// Devuelve renglones como los del OCR de la Mac: {t, c, x, y, w, h} de 0 a 1 desde arriba a la izquierda.

const MEDIA_DET = [0.485, 0.456, 0.406];
const DESV_DET = [0.229, 0.224, 0.225];

/**
 * @param {object} o
 * @param {object} o.ort el módulo de onnxruntime-web
 * @param {ArrayBuffer|Uint8Array} o.det el modelo de detección (.onnx)
 * @param {ArrayBuffer|Uint8Array} o.rec el modelo de reconocimiento (.onnx)
 * @param {string[]} o.dict los caracteres del reconocimiento, en orden
 * @param {ArrayBuffer|Uint8Array} [o.rec2] otro reconocimiento, más fino y más lento, para las cajas dudosas
 * @param {string[]} [o.dict2] sus caracteres
 */
export async function crearOCR({ ort, det, rec, dict, rec2 = null, dict2 = null }) {
  const so = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  const sesion = (m) => ort.InferenceSession.create(m instanceof ArrayBuffer ? new Uint8Array(m) : m, so);
  const sDet = await sesion(det);
  const sRec = await sesion(rec);
  const sRec2 = rec2 ? await sesion(rec2) : null;
  const letras = ['', ...dict, ' '];                    // 0 = blanco del CTC; el espacio va al final
  const vale = soloTeclado(letras);
  const letras2 = sRec2 ? ['', ...dict2, ' '] : null;
  const vale2 = sRec2 ? soloTeclado(letras2) : null;
  return {
    /**
     * @param {{data: Uint8ClampedArray, width: number, height: number}} img los píxeles RGBA de la foto, ya derecha
     * @param {object} [p]
     * @param {number} [p.lado=2048] el lado largo para la detección (la lectura usa la foto entera)
     * @param {number} [p.ladoGrande=768] otra detección, a menos resolución, para la letra grande (la etiqueta del
     *   card): a 2048 sale en pedazos ("95" y "-F"). 0 = sin ella
     * @param {number} [p.dudosa=0.9] con rec2: las cajas leídas con menos confianza que esto se leen otra vez con él
     * @param {number} [p.umbral=0.2] p.cajaMin=0.45 p.unclip=1.4 p.lote=8
     */
    async leer(img, p = {}) {
      const { lado = 2048, ladoGrande = 768, dudosa = 0.9, umbral = 0.2, cajaMin = 0.45, unclip = 1.4, lote = 8 } = p;
      const W = img.width;
      const H = img.height;
      const t0 = performance.now();
      const d = tensorDet(ort, img, lado);
      const salida = await sDet.run({ [sDet.inputNames[0]]: d.tensor });
      const mapa = salida[sDet.outputNames[0]];
      const [, , mh, mw] = mapa.dims;
      const t1 = performance.now();
      let cajas = cajasDB(mapa.data, mw, mh, { umbral, cajaMin, unclip })
        .map((c) => escalar(c, W / mw, H / mh))
        .filter((c) => c.hw > 1 && c.hh > 1);
      let nGrandes = 0;
      if (ladoGrande && cajas.length) {
        const d2 = tensorDet(ort, img, ladoGrande);
        const s2 = await sDet.run({ [sDet.inputNames[0]]: d2.tensor });
        const m2 = s2[sDet.outputNames[0]];
        const [, , h2, w2] = m2.dims;
        const altos = cajas.map((c) => 2 * c.hh).sort((a, b) => a - b);
        const altoMed = altos[Math.floor(altos.length / 2)];
        const grandes = cajasDB(m2.data, w2, h2, { umbral, cajaMin, unclip })
          .map((c) => escalar(c, W / w2, H / h2))
          .filter((c) => 2 * c.hh > 3 * altoMed);
        if (grandes.length) {
          // los pedazos de la pasada fina que caen dentro de una grande se van; queda la grande entera. Un pedazo
          // alto pegado a una orilla (el "1" de "1-sb:MMDD", que a baja resolución se pierde) la alarga
          for (const g of grandes) for (const c of cajas) alargar(g, c);
          cajas = cajas.filter((c) => !grandes.some((g) => dentro(c, g)));
          cajas.push(...grandes);
          nGrandes = grandes.length;
        }
      }
      const t2 = performance.now();
      const textos = await reconocer(ort, sRec, letras, vale, img, cajas, lote);
      const t3 = performance.now();
      let nSegunda = 0;
      if (sRec2) {
        const dudosas = cajas.map((c, i) => i).filter((i) => textos[i].t && textos[i].c < dudosa);
        if (dudosas.length) {
          const otra = await reconocer(ort, sRec2, letras2, vale2, img, dudosas.map((i) => cajas[i]), lote);
          dudosas.forEach((i, j) => { if (otra[j].t) textos[i] = otra[j]; });
          nSegunda = dudosas.length;
        }
      }
      const t4 = performance.now();
      const renglones = [];
      cajas.forEach((c, i) => {
        const { t, c: conf } = textos[i];
        if (!t) return;
        const b = encierra(c);
        const x0 = Math.max(0, b.x0);
        const y0 = Math.max(0, b.y0);
        const x1 = Math.min(W, b.x1);
        const y1 = Math.min(H, b.y1);
        renglones.push({ t, c: Math.round(conf * 1000) / 1000, x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H });
      });
      // en el orden de lectura: de arriba abajo y de izquierda a derecha
      renglones.sort((a, b) => (Math.abs(a.y - b.y) < 0.004 ? a.x - b.x : a.y - b.y));
      return {
        ancho: W, alto: H, renglones,
        ms: { det: Math.round(t1 - t0), cajas: Math.round(t2 - t1), rec: Math.round(t3 - t2), rec2: Math.round(t4 - t3) },
        mapa: [mw, mh], nCajas: cajas.length, nGrandes, nSegunda,
      };
    },
    sesiones: { det: sDet, rec: sRec, rec2: sRec2 },
  };
}

/** los tickets solo traen letras y signos del teclado inglés: lo demás (chino, acentos) no se lee nunca */
function soloTeclado(letras) {
  return Uint8Array.from(letras, (c, i) => (i === 0 || (c.length === 1 && c.charCodeAt(0) >= 32 && c.charCodeAt(0) < 127) ? 1 : 0));
}

// Los píxeles se remuestrean aquí y no con el canvas: así sale igual en Safari que en Chrome.

// ─────────────────────────────────────────────────────────────── detección

function tensorDet(ort, img, lado) {
  const k = Math.min(1, lado / Math.max(img.width, img.height));
  const w = Math.max(32, Math.round((img.width * k) / 32) * 32);
  const h = Math.max(32, Math.round((img.height * k) / 32) * 32);
  const n = w * h;
  const t = new Float32Array(3 * n);
  // el modelo se entrenó con la foto en BGR y la media/desviación en ese orden
  const a = [0, 1, 2].map((c) => 1 / (255 * DESV_DET[c]));
  const b = [0, 1, 2].map((c) => MEDIA_DET[c] / DESV_DET[c]);
  reducir(img, w, h, (x, y, r, g, bl) => {
    const i = y * w + x;
    t[i] = bl * a[0] - b[0];
    t[n + i] = g * a[1] - b[1];
    t[2 * n + i] = r * a[2] - b[2];
  });
  return { tensor: new ort.Tensor('float32', t, [1, 3, h, w]), w, h };
}

/** los pesos de cada píxel de salida en una dimensión (promedio por área) */
function pesos(N, n) {
  const k = N / n;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i * k;
    const b = Math.min(N, (i + 1) * k);
    const idx = [];
    const ws = [];
    for (let s = Math.floor(a); s < Math.ceil(b); s++) {
      const wgt = Math.min(b, s + 1) - Math.max(a, s);
      if (wgt > 1e-6) { idx.push(Math.min(N - 1, s)); ws.push(wgt / (b - a)); }
    }
    out.push({ idx, ws });
  }
  return out;
}

/** reduce la foto a w×h promediando por área; entrega cada píxel (r, g, b de 0 a 255) */
function reducir(img, w, h, poner) {
  const { data, width: W, height: H } = img;
  const px = pesos(W, w);
  const py = pesos(H, h);
  const fila = new Float32Array(3 * w);
  const acum = new Float32Array(3 * w);
  for (let y = 0; y < h; y++) {
    acum.fill(0);
    const { idx: ys, ws: wys } = py[y];
    for (let m = 0; m < ys.length; m++) {
      const base = ys[m] * W * 4;
      for (let x = 0; x < w; x++) {
        const { idx, ws } = px[x];
        let r = 0, g = 0, bl = 0;
        for (let q = 0; q < idx.length; q++) {
          const j = base + idx[q] * 4;
          r += data[j] * ws[q]; g += data[j + 1] * ws[q]; bl += data[j + 2] * ws[q];
        }
        fila[3 * x] = r; fila[3 * x + 1] = g; fila[3 * x + 2] = bl;
      }
      const wy = wys[m];
      for (let q = 0; q < 3 * w; q++) acum[q] += fila[q] * wy;
    }
    for (let x = 0; x < w; x++) poner(x, y, acum[3 * x], acum[3 * x + 1], acum[3 * x + 2]);
  }
}

/**
 * Las cajas del mapa de probabilidad (DBPostProcess): manchas conexas por encima del umbral, cada una en su
 * rectángulo girado, con su puntaje (la probabilidad media dentro del rectángulo) y agrandada (unclip).
 * El giro de las manchas cortas (un número suelto) es el de los renglones largos de la hoja.
 */
export function cajasDB(prob, w, h, { umbral = 0.2, cajaMin = 0.45, unclip = 1.4, ladoMin = 3 } = {}) {
  const n = w * h;
  const marca = new Uint8Array(n);
  const cola = new Int32Array(n);
  const manchas = [];
  for (let i0 = 0; i0 < n; i0++) {
    if (marca[i0] || prob[i0] <= umbral) continue;
    marca[i0] = 1;
    let ini = 0;
    let fin = 0;
    cola[fin++] = i0;
    let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    while (ini < fin) {
      const i = cola[ini++];
      const x = i % w;
      const y = (i - x) / w;
      sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const j = yy * w + xx;
          if (!marca[j] && prob[j] > umbral) { marca[j] = 1; cola[fin++] = j; }
        }
      }
    }
    const m = fin;
    if (m < 4) continue;
    const mx = sx / m, my = sy / m;
    const cxx = sxx / m - mx * mx, cyy = syy / m - my * my, cxy = sxy / m - mx * my;
    const ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy);              // eje principal
    const l1 = (cxx + cyy) / 2 + Math.sqrt(((cxx - cyy) / 2) ** 2 + cxy * cxy);
    const l2 = (cxx + cyy) / 2 - Math.sqrt(((cxx - cyy) / 2) ** 2 + cxy * cxy);
    manchas.push({ px: cola.slice(0, m), mx, my, ang, alargada: l2 <= 0 || l1 / Math.max(l2, 1e-6) > 6 });
  }
  // el giro de la hoja: la mediana de los renglones largos (casi horizontales)
  const largos = manchas.filter((s) => s.alargada && Math.abs(s.ang) < Math.PI / 6).map((s) => s.ang).sort((a, b) => a - b);
  const angHoja = largos.length ? largos[Math.floor(largos.length / 2)] : 0;
  const cajas = [];
  for (const s of manchas) {
    let ang = s.alargada && Math.abs(s.ang - angHoja) < Math.PI / 12 ? s.ang : angHoja;
    const ux = Math.cos(ang), uy = Math.sin(ang);
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const i of s.px) {
      const x = i % w;
      const y = (i - x) / w;
      const a = (x - s.mx) * ux + (y - s.my) * uy;
      const b = -(x - s.mx) * uy + (y - s.my) * ux;
      if (a < a0) a0 = a;
      if (a > a1) a1 = a;
      if (b < b0) b0 = b;
      if (b > b1) b1 = b;
    }
    const lw = a1 - a0;
    const lh = b1 - b0;
    if (Math.min(lw, lh) < ladoMin) continue;
    const cx = s.mx + ((a0 + a1) / 2) * ux - ((b0 + b1) / 2) * uy;
    const cy = s.my + ((a0 + a1) / 2) * uy + ((b0 + b1) / 2) * ux;
    const caja = { cx, cy, ux, uy, hw: lw / 2, hh: lh / 2 };
    if (puntaje(prob, w, h, caja) < cajaMin) continue;
    const d = (lw * lh * unclip) / (2 * (lw + lh));
    caja.hw += d;
    caja.hh += d;
    if (Math.min(2 * caja.hw, 2 * caja.hh) < ladoMin + 2) continue;
    cajas.push(caja);
  }
  return cajas;
}

/** la probabilidad media dentro del rectángulo girado (box_score_fast de DB) */
function puntaje(prob, w, h, c) {
  const b = encierra(c);
  const x0 = Math.max(0, Math.floor(b.x0)), x1 = Math.min(w - 1, Math.ceil(b.x1));
  const y0 = Math.max(0, Math.floor(b.y0)), y1 = Math.min(h - 1, Math.ceil(b.y1));
  let s = 0;
  let k = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - c.cx, dy = y - c.cy;
      const a = dx * c.ux + dy * c.uy;
      const bb = -dx * c.uy + dy * c.ux;
      if (Math.abs(a) <= c.hw + 0.5 && Math.abs(bb) <= c.hh + 0.5) { s += prob[y * w + x]; k++; }
    }
  }
  return k ? s / k : 0;
}

/** si c es un pedazo de la misma letra grande que g, en su renglón y pegado a una orilla, g crece hasta cubrirlo */
function alargar(g, c) {
  if (c.hh < 0.3 * g.hh) return;
  const dx = c.cx - g.cx, dy = c.cy - g.cy;
  const a = dx * g.ux + dy * g.uy;
  const b = -dx * g.uy + dy * g.ux;
  if (Math.abs(b) > 0.6 * g.hh) return;
  const hueco = Math.abs(a) - c.hw - g.hw;
  if (hueco > 1.5 * g.hh || Math.abs(a) <= g.hw) return;
  const a0 = Math.min(-g.hw, a - c.hw);
  const a1 = Math.max(g.hw, a + c.hw);
  g.cx += ((a0 + a1) / 2) * g.ux;
  g.cy += ((a0 + a1) / 2) * g.uy;
  g.hw = (a1 - a0) / 2;
}

/** el centro de c cae dentro del rectángulo g (con un poco de margen) */
function dentro(c, g) {
  const dx = c.cx - g.cx, dy = c.cy - g.cy;
  return Math.abs(dx * g.ux + dy * g.uy) <= g.hw * 1.05 && Math.abs(-dx * g.uy + dy * g.ux) <= g.hh * 1.05;
}

/** la caja derecha que encierra un rectángulo girado */
export function encierra(c) {
  const ex = Math.abs(c.hw * c.ux) + Math.abs(c.hh * c.uy);
  const ey = Math.abs(c.hw * c.uy) + Math.abs(c.hh * c.ux);
  return { x0: c.cx - ex, x1: c.cx + ex, y0: c.cy - ey, y1: c.cy + ey };
}

/** de las coordenadas del mapa a las de la foto (la escala puede no ser igual en x y en y) */
function escalar(c, kx, ky) {
  // los ejes del rectángulo cambian un poco si kx ≠ ky: se recalculan
  const ax = c.ux * c.hw * kx, ay = c.uy * c.hw * ky;      // medio eje largo
  const bx = -c.uy * c.hh * kx, by = c.ux * c.hh * ky;     // medio eje corto
  const hw = Math.hypot(ax, ay);
  const hh = Math.hypot(bx, by);
  return { cx: (c.cx + 0.5) * kx - 0.5, cy: (c.cy + 0.5) * ky - 0.5, ux: ax / hw, uy: ay / hw, hw, hh };
}

// ─────────────────────────────────────────────────────────────── reconocimiento

const ALTO_REC = 48;

async function reconocer(ort, sRec, letras, vale, img, cajas, lote) {
  const res = new Array(cajas.length);
  const orden = cajas.map((c, i) => ({ i, r: c.hw / Math.max(c.hh, 1e-3) })).sort((a, b) => a.r - b.r);
  for (let k = 0; k < orden.length; k += lote) {
    const grupo = orden.slice(k, k + lote);
    const rmax = Math.max(320 / ALTO_REC, ...grupo.map((g) => g.r));
    const anchoLote = Math.min(3200, Math.ceil(ALTO_REC * rmax));
    const n = ALTO_REC * anchoLote;
    const datos = new Float32Array(grupo.length * 3 * n);          // el relleno queda en 0 (gris), como en Paddle
    grupo.forEach((g, j) => recorte(img, cajas[g.i], anchoLote, datos, j * 3 * n));
    const t = new ort.Tensor('float32', datos, [grupo.length, 3, ALTO_REC, anchoLote]);
    const out = await sRec.run({ [sRec.inputNames[0]]: t });
    const p = out[sRec.outputNames[0]];
    const [, T, C] = p.dims;
    if (C !== letras.length) throw new Error(`el modelo da ${C} clases y el diccionario tiene ${letras.length}`);
    grupo.forEach((g, j) => { res[g.i] = ctc(p.data, j * T * C, T, C, letras, vale); });
  }
  return res;
}

/** recorta el rectángulo girado de la foto a 48 de alto y lo pone en el lote (BGR, de -1 a 1). Fuera de la foto
 *  repite el borde, como Paddle; si el recorte achica, promedia varias muestras por píxel */
function recorte(img, c, anchoLote, datos, off) {
  const { data, width: W, height: H } = img;
  const wc = Math.max(1, Math.min(anchoLote, Math.ceil((ALTO_REC * c.hw) / Math.max(c.hh, 1e-3))));
  const sx = (2 * c.hw) / wc;
  const sy = (2 * c.hh) / ALTO_REC;
  const nx = Math.max(1, Math.ceil(sx / 1.25));
  const ny = Math.max(1, Math.ceil(sy / 1.25));
  const vx = -c.uy, vy = c.ux;
  const n = ALTO_REC * anchoLote;
  const rgb = [0, 0, 0];
  const muestra = (xs, ys) => {
    const x = Math.min(W - 1, Math.max(0, xs - 0.5));
    const y = Math.min(H - 1, Math.max(0, ys - 0.5));
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
    const fx = x - x0, fy = y - y0;
    const j00 = (y0 * W + x0) * 4, j01 = (y0 * W + x1) * 4, j10 = (y1 * W + x0) * 4, j11 = (y1 * W + x1) * 4;
    for (let q = 0; q < 3; q++) {
      const top = data[j00 + q] * (1 - fx) + data[j01 + q] * fx;
      const bot = data[j10 + q] * (1 - fx) + data[j11 + q] * fx;
      rgb[q] += top * (1 - fy) + bot * fy;
    }
  };
  for (let Y = 0; Y < ALTO_REC; Y++) {
    for (let X = 0; X < wc; X++) {
      rgb[0] = 0; rgb[1] = 0; rgb[2] = 0;
      for (let iy = 0; iy < ny; iy++) {
        const b = (Y + (iy + 0.5) / ny) * sy - c.hh;
        for (let ix = 0; ix < nx; ix++) {
          const a = (X + (ix + 0.5) / nx) * sx - c.hw;
          muestra(c.cx + a * c.ux + b * vx, c.cy + a * c.uy + b * vy);
        }
      }
      const k = 1 / (255 * nx * ny);
      const i = off + Y * anchoLote + X;
      datos[i] = rgb[2] * k * 2 - 1;
      datos[n + i] = rgb[1] * k * 2 - 1;
      datos[2 * n + i] = rgb[0] * k * 2 - 1;
    }
  }
}

/** CTC voraz: el más probable en cada paso, sin repetidos ni blancos; la confianza es la media de los que quedan */
function ctc(p, off, T, C, letras, vale) {
  let t = '';
  let suma = 0;
  let k = 0;
  let prev = -1;
  for (let s = 0; s < T; s++) {
    const base = off + s * C;
    let mejor = 0;
    let pm = p[base];
    for (let c = 1; c < C; c++) if (vale[c] && p[base + c] > pm) { pm = p[base + c]; mejor = c; }
    if (mejor !== 0 && mejor !== prev) { t += letras[mejor]; suma += pm; k++; }
    prev = mejor;
  }
  return { t: t.trim(), c: k ? suma / k : 0 };
}
