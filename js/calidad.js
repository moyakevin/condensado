// Revisión de cada foto apenas la tomas (PLAN §6.2), sin interrumpirte: si salió borrosa, oscura o con reflejo,
// al tocar Listo te la enseña para que la repitas (P58). Se mide sobre la copia de 1024 px de lado largo.
// La nitidez sale de las fotos tomadas desde la app (3024×4032): en las 44 del 12/08, las que el OCR no pudo leer o
// leyó a medias midieron 473–772, y las que leyó bien, 994 en adelante (las 26 de muestra, 1118–5319). En las 58 del
// 12/09 salieron 20 por debajo de 900: todas se leyeron mal o a medias (la de 867 perdió su card; la de 890 se leyó
// con dudas, y a 1536 px ya no), y la menos nítida que se leyó bien midió 950. Con 150, solo 3 de esas 20 pedían
// repetirse.
// 🟡 El brillo y el reflejo siguen provisionales: en las 70 fotos, brillo 113–161 y quemado en blanco 0,02 % como
// mucho; ninguna salió oscura ni con reflejo.
export const LIMITES = {
  nitidez: 900,    // por debajo: borrosa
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
