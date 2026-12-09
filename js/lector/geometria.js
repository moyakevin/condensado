// Dónde está cada texto en la foto (PLAN §6.4). El OCR entrega cajas sueltas; aquí se corrige la inclinación
// de la hoja para saber qué cajas van en el mismo renglón, aunque la foto salga chueca.

/** @typedef {{t: string, x: number, y: number, w: number, h: number, c?: number}} Caja
 *  un texto y su caja, de 0 a 1 desde arriba a la izquierda (como los da cualquier motor de OCR) */

/**
 * Las cajas con su centro en pixeles (cx, cy), su alto (alto) y su alto "enderezado" (yy): el de su renglón,
 * quitando la inclinación de la foto. También el alto típico de un renglón de letra (renglon).
 * @param {Caja[]} cajas
 */
export function enderezar(cajas, ancho, alto) {
  const bs = cajas.map((b, i) => ({
    ...b, i, cx: (b.x + b.w / 2) * ancho, cy: (b.y + b.h / 2) * alto, alto: b.h * alto, ancho: b.w * ancho,
  }));
  const mediana = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : null);
  const renglon = mediana(bs.map((b) => b.alto)) || 10;
  // Qué tan chueca está: una caja derecha que encierra un renglón inclinado sale más alta que la letra; lo que
  // sobra entre lo largo da la inclinación (sin el signo). Así no se confunde con un renglón de más o de menos,
  // que en una tabla pareja también "alinea" las cajas.
  const letra = mediana(bs.filter((b) => b.ancho < 6 * b.alto).map((b) => b.alto)) || renglon;
  const largas = bs.filter((b) => b.ancho > 12 * letra && b.alto < 4 * letra);
  const inclinacion = largas.length >= 3 ? mediana(largas.map((b) => Math.max(0, (b.alto - letra) / b.ancho))) : null;
  const grados = [];
  if (inclinacion === null) {
    for (let g = -6; g <= 6.0001; g += 0.1) grados.push(g);
  } else {
    const g0 = (Math.atan(inclinacion) * 180) / Math.PI;
    for (let d = -1.2; d <= 1.2001; d += 0.1) grados.push(g0 + d, -g0 + d);
  }
  // la etiqueta grande y lo escrito a mano no sirven para medir la inclinación
  const usar = bs.filter((b) => b.alto < 2 * renglon && b.ancho > 2 * renglon);
  const sigma = renglon / 3;
  let mejor = { s: -1, m: 0 };
  // cada pendiente se califica por cuántas cajas quedan en el mismo renglón (las largas pesan más)
  for (const g of grados) {
    const m = Math.tan((g * Math.PI) / 180);
    let s = 0;
    for (let a = 0; a < usar.length; a++) {
      const A = usar[a];
      const ya = A.cy - m * A.cx;
      for (let b = a + 1; b < usar.length; b++) {
        const B = usar[b];
        if (Math.abs(A.cy - B.cy) > 6 * renglon) continue;
        const d = ya - (B.cy - m * B.cx);
        s += A.ancho * B.ancho * Math.exp(-(d * d) / (2 * sigma * sigma));
      }
    }
    if (s > mejor.s) mejor = { s, m };
  }
  for (const b of bs) b.yy = b.cy - mejor.m * b.cx;
  return { cajas: bs, pendiente: mejor.m, renglon };
}

/** ¿van a y b en el mismo renglón? (tol en renglones) */
export function mismoRenglon(a, b, renglon, tol = 0.6) {
  return Math.abs(a.yy - b.yy) < tol * renglon;
}

/**
 * Empareja dos listas ordenadas de arriba abajo sin cruzarlas (como dos columnas de la misma tabla), con el
 * menor costo total. costo(a, b) da lo que cuesta juntar a con b (Infinity = nunca); dejar uno solo cuesta
 * `suelto`. Devuelve los pares [i, j].
 */
export function alinear(A, B, costo, suelto) {
  const n = A.length;
  const m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  const de = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  dp[0][0] = 0;
  for (let i = 0; i <= n; i++) {
    for (let j = 0; j <= m; j++) {
      const v = dp[i][j];
      if (v === Infinity) continue;
      if (i < n && v + suelto < dp[i + 1][j]) { dp[i + 1][j] = v + suelto; de[i + 1][j] = 1; }
      if (j < m && v + suelto < dp[i][j + 1]) { dp[i][j + 1] = v + suelto; de[i][j + 1] = 2; }
      if (i < n && j < m) {
        const c = costo(A[i], B[j]);
        if (v + c < dp[i + 1][j + 1]) { dp[i + 1][j + 1] = v + c; de[i + 1][j + 1] = 3; }
      }
    }
  }
  const pares = [];
  for (let i = n, j = m; i > 0 || j > 0;) {
    const d = de[i][j];
    if (d === 3) { pares.push([i - 1, j - 1]); i--; j--; } else if (d === 1) i--; else j--;
  }
  return pares.reverse();
}
