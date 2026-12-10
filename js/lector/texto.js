// El texto que entrega el OCR, limpio, y lo que el lector ya sabe de los tickets (PLAN §1.2, §2, §6.4, A).
// Todo lo de aquí es puro: recibe texto y devuelve texto o números, sin saber de fotos ni de cajas.
import { F } from '../motor/fracciones.js';

// ─────────────────────────────────────────────────────────────── vocabulario

/** modelos de puerta (§1.2). El motor solo sabe condensar los de catalogo.MODELS; los demás salen con ⚠ */
export const MODELOS = [
  'MONROE', 'MADISON', 'CRAFTSMAN', 'BIRKDALE', 'CONMORE',
  'CARRARA', 'CAIMAN', 'SANTA FE', 'CAMDEN', 'ROCKPORT', 'TEXT COLONIST', 'SMOOTH COLONIST', 'COVENTRY',
  'PRIMED WHITE', 'RECOMPOSED POPLAR', 'OAK', 'IMPERIOR OAK', 'BIRCH', 'HARDWOOD',
];
/** las 3 letras del código de barras .OUT (§2.1, punto 5) */
export const OUT = { MDI: 'MADISON', MON: 'MONROE', CRR: 'CARRARA' };
/** el genérico de cada renglón de componentes: la pieza en 4 letras y qué es. En el ticket le siguen 3 caracteres
 *  que son iguales en todos: la app no los trae escritos, los aprende de las hojas (colaDeGenericos) */
export const GENERICOS = { SKIN: 'piel', CORE: 'core', STIL: 'estilo', RAIL: 'rail', BLOC: 'bloque' };
const LARGO_GENERICO = 7;
export const ANCHOS = ['3/0', '2/10', '2/8', '2/6', '2/4', '2/2', '2/0', '1/8', '1/6', '1/4'];
export const ALTOS = ['6/8', '7/0', '8/0'];
/** frame code (A): lo que vale en cada posición */
export const FRAME = ['HMKPGJFSC', '572469', '0FJW', 'FJWM0RS', '0123456XYBDNRS', '0124ABLHIJ'];
/** rails de fibra (su propio renglón) y de madera (salen del renglón de los estilos, con RAIL_LENGTH) */
export const RAIL_FIBRA = '125XBN';
export const RAIL_MADERA = '346YD';
/** lockblocks por puerta según la letra 6 (solo las que se pueden contar) */
export const LOCKBLOCKS = { 0: 0, 1: 1, 2: 2, 4: 4, A: 1, B: 2 };

// ─────────────────────────────────────────────────────────────── limpieza

// letras de otros alfabetos que el OCR confunde con las nuestras (Apple Vision a veces lee cirílico)
const PARECIDAS = {
  а: 'a', в: 'B', е: 'e', к: 'k', м: 'm', н: 'H', о: 'o', р: 'p', с: 'c', т: 'T', у: 'y', х: 'x', з: '3', г: 'r',
  и: 'u', ь: 'b', п: 'n', л: 'n', д: 'A', ш: 'w', ч: '4', я: 'R', й: 'u',
  А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X', З: '3', И: 'N',
  Г: 'r', Ь: 'b', П: 'n', Л: 'n', Д: 'A',
  '₽': 'P', '§': 'S', '«': '=', '»': '=', '—': '-', '–': '-', '−': '-', '“': '"', '”': '"', '‘': "'", '’': "'",
  '×': 'x', '¦': '|',
};

/** sin acentos ni letras raras, con un solo espacio entre palabras */
export function limpiar(s) {
  const t = String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '');
  return [...t].map((c) => PARECIDAS[c] ?? c).join('').replace(/\s+/g, ' ').trim();
}

// lo que se confunde con cada número cuando ahí tiene que ir un número
const A_DIGITO = {
  O: '0', o: '0', Q: '0', D: '0', U: '0', I: '1', l: '1', i: '1', '|': '1', '!': '1', Z: '2', z: '2', S: '5', s: '5',
  $: '5', B: '8', G: '6', b: '6', g: '9', q: '9', T: '7', A: '4',
};
export function digitos(s) {
  return [...s].map((c) => A_DIGITO[c] ?? c).join('');
}

/** distancia de edición (cuántas letras hay que cambiar, quitar o poner) */
export function distancia(a, b) {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** la opción más parecida a s, si se parece lo suficiente y no empata con otra: {v, d} o null */
export function parecido(s, opciones, max) {
  let mejor = null;
  let empate = false;
  for (const o of opciones) {
    const d = distancia(s, o);
    if (!mejor || d < mejor.d) {
      mejor = { v: o, d };
      empate = false;
    } else if (d === mejor.d && o !== mejor.v) {
      empate = true;
    }
  }
  if (!mejor || mejor.d > max || empate) return null;
  return mejor;
}

// ─────────────────────────────────────────────────────────────── piezas del ticket

/** "10.00" → 10 · "7.50" → 7.5 (las cantidades del ticket aceptan decimales, §2.1 punto 6) */
export function cantidad(s) {
  const m = /^(\d{1,3})[.,](\d{2})$/.exec(digitos(s));
  if (!m) return null;
  const v = Number(`${m[1]}.${m[2]}`);
  return v > 0 ? v : null;
}

/** un genérico como lo compara el lector: solo letras y números, con 0 → O y 1 → I */
export const normGen = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/0/g, 'O').replace(/1/g, 'I');

/**
 * El genérico de un renglón de componentes (el de las pieles, el del core…) → 'piel', 'core'… o null.
 * `cola`: los 3 caracteres que siguen a la pieza en los genéricos del día (colaDeGenericos); sin ella, solo cuenta
 * el principio, y una palabra suelta (estricto) no se toma por genérico.
 */
export function generico(s, estricto = false, cola = null) {
  const t = normGen(s);
  if (t.length < 4) return null;
  const piezas = Object.keys(GENERICOS);
  const opciones = cola ? piezas.map((p) => p + cola) : [];
  if (estricto) {                                       // sin la cantidad al lado: tiene que parecerse entero
    const r = cola ? parecido(t, opciones, 2) : null;
    return r ? GENERICOS[r.v.slice(0, 4)] : null;
  }
  // el principio es lo que más pesa: SKIN, CORE, STIL, RAIL, BLOC
  const p = parecido(t.slice(0, 4), piezas, 2);
  const c = cola ? parecido(t.slice(0, 4 + cola.length), opciones, 3) : null;
  const v = c ? c.v.slice(0, 4) : p && p.v;
  if (!v) return null;
  if (p && c && p.v !== c.v.slice(0, 4)) return null;          // cada pista dice otra cosa
  return GENERICOS[v];
}

/** lo que sigue a la pieza en los genéricos: lo más repetido en los renglones con cantidad ("12.00 XXXXyyy") cuyo
 *  principio está a una letra de una pieza. Es igual en todos los tickets, así que se aprende del día entero */
export function colaDeGenericos(textos) {
  const cuenta = new Map();
  const piezas = Object.keys(GENERICOS);
  for (const u of textos) {
    const m = /(\d{1,3}[.,]\d{2})\s*([A-Z][A-Z0-9]{3,8})\b/.exec(u.replace(/O(?=[.,]\d)/g, '0'));
    if (!m) continue;
    const t = normGen(m[2]);
    if (t.length !== LARGO_GENERICO || !parecido(t.slice(0, 4), piezas, 1)) continue;
    cuenta.set(t.slice(4), (cuenta.get(t.slice(4)) || 0) + 1);
  }
  let mejor = null;
  for (const [c, n] of cuenta) if (!mejor || n > mejor[1]) mejor = [c, n];
  return mejor ? mejor[0] : null;
}

/** "2/06" → "2/6" · "3/00" → "3/0" · "2/10" → "2/10" */
export function pieTicket(a, b) {
  const pies = Number(a);
  const pulg = Number(String(b).replace(/O/g, '0'));    // el alto "8/0O"
  if (!(pies >= 1 && pies <= 9) || !(pulg >= 0 && pulg <= 11)) return null;
  return `${pies}/${pulg}`;
}

/** "2/6" → 30 pulgadas */
export function pulgadas(pi) {
  const [a, b] = pi.split('/').map(Number);
  return a * 12 + b;
}

/** 30 pulgadas → "2/6" */
export function pies(pul) {
  if (!Number.isInteger(pul) || pul <= 0) return null;
  return `${Math.floor(pul / 12)}/${pul % 12}`;
}

/** el modelo de puerta más parecido ("MADIS0N", "Vadison", "Birkdale") */
export function modelo(s) {
  // un número entre letras es una letra mal leída: "MADI80N", "MA0ISON"
  const LETRA = { 0: 'O', 1: 'I', 5: 'S', 8: 'B', 6: 'G', 2: 'Z' };
  let t = s.toUpperCase().replace(/(?<=[A-Z])\d{1,2}(?=[A-Z])/g, (d) => [...d].map((c) => LETRA[c] || '').join(''))
    .replace(/[^A-Z ]/g, '').trim();
  // la Primed White viene como "PRIM WH Flat", en la puerta y en su piel
  if (/^[PVD]R[I1]M\w*\s+W[HM]/.test(t)) t = 'PRIMED WHITE';
  if (t.length < 3) return null;
  const sinEsp = MODELOS.map((m) => m.replace(/ /g, ''));
  const r = parecido(t.replace(/ /g, ''), sinEsp, t.length >= 6 ? 2 : 1);
  return r ? MODELOS[sinEsp.indexOf(r.v)] : null;
}

// ─────────────────────────────────────────────────────────────── medidas en pulgadas

const DEN = new Set([2, 4, 8, 16, 32]);
const fraccion = (n, d) => (DEN.has(d) && n > 0 && n < d && n % 2 === 1 ? F(n, d) : null);

/** "80-1/2" o "80 1/2" → 80½ (Frac) · "36" → 36 */
export function medida(s) {
  const m = /^(\d{1,3})(?:[-\s]+(\d{1,2})\s*\/\s*(\d{1,2}))?$/.exec(s.trim());
  if (!m) return null;
  const w = F(Number(m[1]));
  if (!m[2]) return w;
  const f = fraccion(Number(m[2]), Number(m[3]));
  return f ? w.add(f) : null;
}

/**
 * Las medidas que vienen entre corchetes en un DimInst: "[ 26 3/4 ] x [ 21 5/8 ]" → [26¾, 21⅝].
 * Tolera lo que el OCR hace con los corchetes ("[ 80 1/2 1", "(30 3/8]", "{ 16 )") y con la diagonal
 * ("80 172" = 80½, "20 3 4" = 20¾). Devuelve hasta `cuantas` medidas, o menos si no se leyeron.
 */
export function medidasDim(s, cuantas) {
  const t = s.split(/CUT|LEFT|RIGHT/i)[0].replace(/[\[\](){}|~]/g, ' ').replace(/\s*\/\s*/g, '/')   // "18~3/8" = 18 3/8
    .replace(/(\d)\/[sS$]/g, '$1/8')                       // "26 3/s" = 26⅜ (en una fracción, la s es un 8)
    .replace(/([A-Za-z]{2,})(\d)/g, '$1 $2');            // "ENCE80" = "ENCE 80"; "8O" se queda (es 80)
  // en un pedazo con números, una letra suelta es un número mal leído ("8O" = 80); lo demás se descarta
  const tok = t.split(/[\s,xX]+/)
    .map((w) => (/\d/.test(w) && w.replace(/[^A-Za-z]/g, '').length <= 1 ? digitos(w) : w))
    .filter((w) => /^\d[\d/]*$/.test(w));
  const out = [];
  for (let i = 0; i < tok.length && out.length < cuantas; i++) {
    const a = tok[i];
    if (!/^\d{1,3}$/.test(a)) continue;
    let v = F(Number(a));
    const b = tok[i + 1];
    let f = null;
    if (b && /^\d{1,2}\/$/.test(b)) break;                          // "75 7/": la fracción quedó a medias
    if (b && /^\d{1,2}\/\d{1,3}$/.test(b)) {                       // 3/4 · 1/21 = 1/2 y el corchete
      const [n, d] = b.split('/').map(Number);
      f = fraccion(n, d) || (d > 9 && d % 10 === 1 ? fraccion(n, Math.floor(d / 10)) : null);
    } else if (b && /^\d[71]\d{1,2}$/.test(b)) {                   // 172 = 1/2 (la diagonal se leyó 7 o 1)
      f = fraccion(Number(b[0]), Number(b.slice(2)));
    } else if (b && tok[i + 2] && /^\d$/.test(b) && /^\d{1,2}$/.test(tok[i + 2])) {   // 3 4 = 3/4
      f = fraccion(Number(b), Number(tok[i + 2]));
      if (f) i++;
    }
    if (f) {
      v = v.add(f);
      i++;
    } else if (a === '1' && out.length) {
      continue;                                                    // un corchete que se leyó 1
    }
    out.push(v);
  }
  return out;
}

/** los cortes de la piel: {L, R, T, B} con 0 o 1. El número es lo que se corta de ese lado, en pulgadas
 *  (LeftCut=[6]: una piel de 36 queda en 30), así que cualquier número que no sea 0 es corte (§2.4) */
export function cortes(s) {
  const out = {};
  const t = s.toUpperCase();
  const re = /(LEFT|RIGHT|IGHT|TOP|BTM|BOTTOM|BIM|BEM|BTN)\s*C\s*U\s*T\w?\s*[=\-:»«]?\s*[\[(\{|]?\s*([0-9OoQDIl|]{1,2})/g;
  let m;
  while ((m = re.exec(t))) {
    const lado = { LEFT: 'L', RIGHT: 'R', IGHT: 'R', TOP: 'T' }[m[1]] || 'B';
    // un corchete se lee 1 o l: "[01" y "1O)" son 0; "[1]", "(11", "[6]" y "[12]" son corte
    const v = digitos(m[2]);
    if (/^\d+$/.test(v)) out[lado] = /^1?0+1?$/.test(v) ? 0 : 1;
  }
  return out;
}
