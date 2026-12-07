// Revisión de cada foto apenas la tomas (PLAN §6.2), sin interrumpirte: si salió borrosa, oscura o con reflejo,
// al tocar Listo te la enseña para que la repitas (P58). Se mide sobre la copia de 1024 px de lado largo.
// 🟡 Los límites son provisionales: salen de tus 26 fotos de muestra (todas se leen bien) y se ajustan en la Fase 1
// con fotos tomadas desde la app. Con tus fotos (2026-12-07): nitidez 1118–5319; las mismas con 1 px de
// desenfoque, 27–223; con 2 px, 2–13. Brillo 123–161. Quemado en blanco: 0,02 % como mucho.
export const LIMITES = {
  nitidez: 150,    // por debajo: borrosa
  brillo: 55,      // por debajo: oscura
  reflejo: 0.02,   // más del 2 % de la foto quemada en blanco: reflejo
};
export const MOTIVO = { borrosa: 'borrosa', oscura: 'muy oscura', reflejo: 'con reflejo' };

const CUADRO = 32;   // se mide por cuadritos: la nitidez de la foto es la de sus cuadritos con letra

/** nitidez (variación del laplaciano en los cuadritos con más detalle), brillo medio y parte quemada */
export function medir(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  let suma = 0;
  let quemados = 0;
  for (let i = 0, j = 0; j < g.length; i += 4, j++) {
    const v = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    g[j] = v;
    suma += v;
    if (v >= 252) quemados++;
  }
  const vars = [];
  const n = CUADRO * CUADRO;
  for (let y0 = 1; y0 + CUADRO < h; y0 += CUADRO) {
    for (let x0 = 1; x0 + CUADRO < w; x0 += CUADRO) {
      let s = 0;
      let s2 = 0;
      for (let y = y0; y < y0 + CUADRO; y++) {
        for (let k = y * w + x0, fin = k + CUADRO; k < fin; k++) {
          const l = 4 * g[k] - g[k - 1] - g[k + 1] - g[k - w] - g[k + w];
          s += l;
          s2 += l * l;
        }
      }
      vars.push(s2 / n - (s / n) ** 2);
    }
  }
  vars.sort((a, b) => a - b);
  const p90 = vars.length ? vars[Math.floor(0.9 * (vars.length - 1))] : 0;
  return { nitidez: Math.round(p90), brillo: Math.round(suma / g.length), reflejo: Number((quemados / g.length).toFixed(4)) };
}

/** qué tiene de malo la foto, o null si está bien */
export function problema(m) {
  if (m.nitidez < LIMITES.nitidez) return 'borrosa';
  if (m.brillo < LIMITES.brillo) return 'oscura';
  if (m.reflejo > LIMITES.reflejo) return 'reflejo';
  return null;
}
