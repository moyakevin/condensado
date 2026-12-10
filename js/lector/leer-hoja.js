// Una foto = una hoja de ticket (PLAN §2.2). De las cajas de texto del OCR saca la etiqueta grande, el
// encabezado y, por cada secuencia, el renglón de la puerta y los componentes. Aquí no se decide nada del card
// (eso es armar.js): solo se junta lo que se leyó, pieza por pieza.
import {
  limpiar, digitos, cantidad, generico, colaDeGenericos, normGen, modelo, medida, medidasDim, cortes, pieTicket, OUT,
} from './texto.js';
import { enderezar, alinear } from './geometria.js';
import { F } from '../motor/fracciones.js';

const pon = (b, k, v = null) => { b.k = k; b.v = v; };

/** "74-F" → {n: '74'} · "1MC" → {n: '1MC'} · "1-sb:MMDD" → {n: '1-sb:MMDD'} · "1-s-F" (azul) → {n: '1-s'} ·
 *  "12-8" (Line 8) → {n: '12-8'} · "12-7" (Line 7) → {n: '12-7'} · "4ADA" → {n: '4ADA'} */
export function etiqueta(texto) {
  const s = texto.toUpperCase().replace(/\s+/g, '');
  // la s de la azul es minúscula: así no se confunde con un 5 ("15-F")
  let m = /^([0-9OILZ]{1,3})-?s-?F$/.exec(texto.replace(/\s+/g, ''));
  if (m) return { n: `${Number(digitos(m[1]))}-s`, tipo: 's' };
  m = /^([0-9OILZS]{1,4})-?F$/.exec(s);
  if (m) return { n: String(Number(digitos(m[1]))), tipo: 'F' };
  // las de la Line 8 y la Line 7 llevan el número de la línea: se queda, para no confundir el 10-8 con el 10-F
  m = /^([0-9OILZS]{1,3})-([87])$/.exec(s);
  if (m) return { n: `${Number(digitos(m[1]))}-${m[2]}`, tipo: m[2] };
  m = /^([0-9OILZS]{1,2})ADA$/.exec(s);
  if (m) return { n: `${Number(digitos(m[1]))}ADA`, tipo: 'ADA' };
  m = /^([0-9OILZS]{1,2})MC$/.exec(s);
  if (m) return { n: `${Number(digitos(m[1]))}MC`, tipo: 'MC' };
  m = /^([0-9OILZS]{1,3})-?SB:?([0-9OILZS]{4})$/.exec(s);        // la fecha MMDD entera: "1-sb:120" no es etiqueta
  if (m) return { n: `${Number(digitos(m[1]))}-sb:${digitos(m[2])}`, tipo: 'sb' };
  return null;
}

// la medida nominal "3/00 X 6/08", como la lee el OCR a resolución completa: la X sale "%" (o K, M, Z), la diagonal
// del ancho se pierde ("300") y la del alto sale 7 o se pierde ("6708", "608")
const SEP = '[X%KMZ*]';
const ANCHO = '(\\d)\\s*\\/?\\s*(\\d{2})';
const ALTO = '(\\d)\\s*[\\/7]?\\s*(\\d[0-9O])';
// el OCR del teléfono a veces lee la P de los paneles 9 o 2 ("CARRARA 29 2/04"): solo se acepta en el renglón
// largo, que trae frame y modelo; y a veces se come los espacios ("2P2/10X6/08")
const RE_PUERTA = new RegExp(`([A-Z0-9]{5,7})\\s+([A-Z][A-Z.' ]*?[A-Z])\\s*,?\\s+([0-9ILZS])\\s*(?:[PR]\\b|[29](?=\\s))\\s*,?\\s*${ANCHO}\\s*${SEP}\\s*${ALTO}`);
const RE_MEDIDA_PUERTA = new RegExp(`([0-9ILZS])\\s*[PR]\\s*${ANCHO}\\s*${SEP}\\s*${ALTO}`);
/** la Primed White no dice paneles: "P50J50 PRIM WH Flat 2/10 X 6/08" (o "vRIM WM") */
const RE_PUERTA_PW = new RegExp(`([A-Z0-9]{5,7})\\s+([PVD]R[I1]M\\w*\\s+W[HM]\\w*)(?:\\s+[A-Z0-9]{0,2}AT)?\\s*,?\\s+${ANCHO}\\s*${SEP}\\s*${ALTO}`);
/** el renglón de la puerta que el OCR partió en dos: el primer pedazo acaba en el ancho, el segundo empieza en la X */
const RE_PUERTA_CORTA = new RegExp(`\\d\\s*[PR]\\s+${ANCHO}\\s*$`);
const RE_REAL = new RegExp(`^(?:([0-9OIl]{1,3})\\s+)?(\\d)\\s*\\/\\s*(\\d{2})(?:-(\\d{1,2}\\/\\d{1,2}))?\\s*${SEP}\\s*${ALTO}(?:-(\\d{1,2}\\/\\d{1,2}))?$`);
const RE_LARGO_X = /(\d{2})-(\d)\/(\d)\s*[XN]\s*1-[1I]\/[48]/;   // "80-1/2X1-1/8" (5/4) o "X1-1/4" (7/4 y fuego)

/** lo que es cada caja, por su texto: b.k (qué es) y b.v (lo que trae) */
function clasificar(b, renglon, cola) {
  const u = b.u;
  const sin = u.replace(/\s+/g, '');
  let m;
  // la etiqueta grande del pie; lo demás que es grande es escrito a mano
  if (b.alto > 2.5 * renglon && (m = etiqueta(b.s))) return pon(b, 'etiqueta', m);
  if (/C[O0]DE\W{0,2}X/.test(u)) return pon(b, 'nota', 'Code X');
  // sello: los rails cambian a código 5 (P90). A veces sale pegado a lo escrito a mano: "203-Code 5"
  if (/\bC[O0]DE\W{0,2}[5S]\b/.test(u)) return pon(b, 'nota', 'Code 5');
  if (/^\W*C[O0]DE\W+[A-Z0-9]/.test(u)) return pon(b, 'nota', 'Code ?');      // un sello mal leído: "Code F, BAY;"
  // códigos de barra: los números impresos debajo (§2.2). En los azules el batch lleva una S ("MMDDAAS…")
  if ((m = /^(\d{6})S?(\d{4})(\d{3})$/.exec(sin))) return pon(b, 'barra-grupo', { batch: m[1], grupo: `${m[2]}-${m[3]}` });
  if ((m = /^(\d{6})SB(\d{5})$/.exec(sin))) return pon(b, 'barra-seq', { batch: m[1], seq: m[2] });
  if ((m = /^(\d{6})S?(\d{5})\.?C\w{1,2}$/.exec(sin))) return pon(b, 'barra-seq', { batch: m[1], seq: m[2] });
  if ((m = /^([A-Z]{3})(\d{2,3})(\d{2})(\d)\.?OU\w?$/.exec(sin)) && OUT[m[1]]) {
    return pon(b, 'barra-out', {
      modelo: OUT[m[1]], w: pieTicket(m[2][0], m[2].slice(1)), h: pieTicket(m[3][0], m[3][1]), esp: Number(m[4]),
    });
  }
  // pie de la hoja: firmas
  if (/GRA[DC]ED|BU[IL1]?LT BY|BUILD|PRESSED|PRESS ?[#LB]|STOCKED|ROUTED|SKIN P[LH]AN|SKIN M\w{1,2} ?DATE/.test(u)) {
    return pon(b, 'pie');
  }
  if (sin.length >= 20 && (sin.match(/[=EBSA3MUN:.\-]/g) || []).length > 0.8 * sin.length) return pon(b, 'separador');
  // el renglón de la puerta: frame, modelo, paneles, medida nominal y prefit (§2.2)
  const prefit = () => [...u.matchAll(/PR[EB][FPB]\s*([WHKNM])\s*(\d{1,2}\/\d{1,2})/g)].map((p) => `${p[1] === 'H' ? 'H' : 'W'}${p[2]}`);
  if ((m = RE_PUERTA_PW.exec(u))) {
    return pon(b, 'puerta', {
      frame: m[1], modeloLeido: m[2], modelo: 'PRIMED WHITE', paneles: null, w: pieTicket(m[3], m[4]), h: pieTicket(m[5], m[6]),
      prefit: prefit(), texto: b.s, notas: [], bifold: false,
    });
  }
  if ((m = RE_PUERTA.exec(u)) || (m = RE_MEDIDA_PUERTA.exec(u))) {
    const larga = m.length === 8;
    const off = larga ? 2 : 0;
    const v = {
      frame: larga ? m[1] : null,
      modeloLeido: larga ? m[2] : null,
      modelo: larga ? modelo(m[2]) : null,
      paneles: Number(digitos(m[1 + off])),
      w: pieTicket(m[2 + off], m[3 + off]),
      h: pieTicket(m[4 + off], m[5 + off]),
      prefit: prefit(),
      texto: b.s,
      notas: /NO BEV/.test(u) ? ['No bevel'] : [],
      bifold: /\b2\s*-\s*D\s*R\b/.test(u),               // "2-DR": bifold de dos hojas
    };
    if (!larga) {                                      // sin frame legible: quizá el modelo sí
      const antes = u.slice(0, m.index).trim().split(/\s+/);
      // el frame (6) y el modelo pegados: "G5OJ5OCAIMAN"
      const pegados = /^([A-Z0-9]{6})([A-Z]{4,})$/.exec(antes[antes.length - 1] || '');
      if (pegados && /\d/.test(pegados[1])) antes.splice(-1, 1, pegados[1], pegados[2]);
      v.modeloLeido = antes.slice(-1)[0] || null;
      v.modelo = v.modeloLeido ? modelo(v.modeloLeido) : null;
      v.frame = antes.length >= 2 ? antes[antes.length - 2] : null;
    }
    return pon(b, 'puerta', v);
  }
  if (/SPECIAL ORDER|SHIP EXACT|SPECIAL MACHINING|SPEC MACH|FINGER PULL|NO BEV/.test(u)) {
    const notas = [];
    if (/SPECIAL ORDER/.test(u)) notas.push('Special order');
    if (/SHIP EXACT/.test(u)) notas.push('Ship exact');
    if (/MACH/.test(u)) notas.push('Special machining');
    if (/FINGER PULL/.test(u)) notas.push('Finger pull');
    if (/NO BEV/.test(u)) notas.push('No bevel');
    return pon(b, 'nota', notas.join(' · '));
  }
  if ((m = RE_REAL.exec(u.replace(/^[^0-9OIl]+/, '')))) {
    // la medida real (con el prefit): "2/03-13/16X 6/08". Sin fracción, el alto es el nominal
    return pon(b, 'real', {
      qty: m[1] ? Number(digitos(m[1])) : null, w: pieTicket(m[2], m[3]), h: pieTicket(m[5], m[6]), wFrac: m[4] || null, hFrac: m[7] || null,
    });
  }
  // DimInst: la medida real de cada componente (va en el renglón de abajo de su descripción)
  if (/CUT/.test(u)) return pon(b, /SKIN/.test(u) ? 'i-piel' : 'i-cortes', { cortes: cortes(u), medidas: medidasDim(b.s, 2) });
  if (/SKIN/.test(u) && /DIM|NST|[=\[(]/.test(u)) return pon(b, 'i-piel', { cortes: {}, medidas: medidasDim(b.s.split(/SKIN/i)[1] || '', 2) });
  if (/(DIM|NST|INST).{0,6}ST[I1L]|ST[I1][LUBDE]{1,2}[_ ]?\s*L?[EB]NG/.test(u)) {
    return pon(b, 'i-estilo', { medidas: medidasDim(despuesDe(b.s, /NGTH\w?|STIL\w*|=/i), 1) });
  }
  if (/(DIM|NST|INST).{0,6}RA[I1T]|RAIL[_ ]\s*L?[EBD]?NG/.test(u)) {
    return pon(b, 'i-rail', { medidas: medidasDim(despuesDe(b.s, /NGTH\w?|RAI\w*|=/i), 1) });
  }
  if (/CO[RP][EBR]|C0RB/.test(u) && !/\bP[CE]\b|FOAM|FOM|PAN|\.4[13]5/.test(u) && /DIM|NST|=|[\[(]/.test(u)) {
    return pon(b, 'i-core', { medidas: medidasDim(despuesDe(b.s, /CO[RP][EBR]\w?|C0RB\w?|=/i), 2) });
  }
  if (/NGTH|GTH[=E\s]|ENCE\d/.test(u)) return pon(b, 'i-cont', { medidas: medidasDim(despuesDe(b.s, /GTH\w?|ENCE|=/i), 2) });
  // genérico y cantidad de cada renglón de componentes
  if ((m = /(\d{1,3}[.,]\d{2})\s*([A-Z][A-Z0-9]{3,8})\b/.exec(u.replace(/O(?=[.,]\d)/g, '0')))) {
    const gen = generico(m[2], false, cola);
    // sin pieza clara, vale si empieza con 4 letras o si acaba como los genéricos del día
    if (gen || /^[A-Z]{4}/.test(m[2]) || (cola && normGen(m[2]).slice(-3, -1) === cola.slice(0, 2))) return pon(b, 'qgen', { qty: cantidad(m[1]), gen });
  }
  if ((m = /^\W*([0-9OIl]{1,3}[.,][0-9O]{2})\W*$/.exec(b.s))) return pon(b, 'q', { qty: cantidad(m[1]) });
  if (/^\W*[A-Z][A-Z0-9]{4,8}\W*$/.test(u) && generico(u, true, cola)) return pon(b, 'gen', { gen: generico(u, true, cola) });
  // descripción de cada componente
  if (/FOAM|\bFOM\b|40X1-3\/8|1\.130/.test(u)) return pon(b, 'd-foam');
  if (/CO[RP]E\s+M[LI1]D|\bMLD\b/.test(u)) {                          // "Core MLD 4320Sx": frame M o K (A)
    m = /X\s*([57])\s*\/\s*4\b/.exec(u);                                 // "CORE MLD 2P x5/4": el espesor
    return pon(b, 'd-mld', { esp: m ? Number(m[1]) : null });
  }
  if (/P[CE]\s*\d\s*\/\s*\d{1,2}\s*X\s*\d\s*\/\s*\d/.test(u)) {
    m = /P[CE]\s*(\d)\s*\/\s*(\d{1,2})\s*X\s*(\d)\s*\/\s*(\d)(?:\s*X\s*(\d)\s*\/\s*(\d))?/.exec(u);
    return pon(b, 'd-core', { w: pieTicket(m[1], m[2]), h: pieTicket(m[3], m[4]), esp: m[5] ? Number(m[5]) : null });
  }
  // el core de fuego: "Core … FLAT PANEL 3/0X6/8 - 20 MIN" (las ADA, P87). Es el core, no un inserto
  if (/CO[RPF]E|C0RE/.test(u) && /\b[2Z][0O]\s*M(?:IN)?\b|\d\s*MIN\b/.test(u)) {
    m = /(\d)\s*\/\s*(\d{1,2})\s*[XN]\s*(\d)\s*\/\s*(\d)/.exec(u);
    return pon(b, 'd-core', { ...(m ? { w: pieTicket(m[1], m[2]), h: pieTicket(m[3], m[4]) } : {}), fuego: true });
  }
  if (/PAN[EBSF]|PANS\b|\.4\d5|FLAT P|[PBR]LAT P|BLAR P/.test(u) && /CO[RY]E|\bP[CE0]\b|\d-\d\/\d|\.4\d5/.test(u)) {
    m = /(\d{1,2})-(\d)\/(\d)\s*X\s*(\d{2})(?:-(\d)\/(\d))?\s*X\s*\.4/.exec(u);
    return pon(b, 'd-insert', m ? { w: medida(`${m[1]}-${m[2]}/${m[3]}`), h: medida(m[5] ? `${m[4]}-${m[5]}/${m[6]}` : m[4]) } : {});
  }
  if (/^\W*[EB8]R\.?$/.test(sin)) return pon(b, null);            // el prefijo del rail, separado de su medida
  if (/^\W*[EB8]R\b\.?\s*\d{0,2}/.test(u) && !/RAIL/.test(u) && !(cola && u.includes(cola))) return pon(b, 'd-rail', { ancho: anchoPieza(u) });
  if ((m = RE_LARGO_X.exec(u))) {
    const largo = medida(`${m[1]}-${m[2]}/${m[3]}`);
    if (largo && largo.cmp(60) < 0) return pon(b, 'd-rail', { largo, ancho: anchoPieza(u) });
    return pon(b, 'd-estilo', { largo, tipo: tipoEstilo(u), ancho: anchoPieza(u) });
  }
  if (/\b(LB|L8|18|0B|SB|TB|8B)\s*3\s*X\s*16|3\s*X\s*16\s*X|X16\s*X\s*[1I]\.1|^LB$/.test(u)) return pon(b, 'd-bloque');
  if (/^\W*SK[A-Z]?\b|^\W*SK[A-Z]/.test(u) && !/SKINS/.test(u)) return pon(b, 'd-piel', piel(u));
  if (/\d\s*P\s+\d{2}\s*X\s*\d{2}\s*$/.test(u)) return pon(b, 'd-piel', piel(u));
  if (/^(MDF|MDE|NDF|NDE|MD:|MDP|FJ|PJ|RJ|2J)$/.test(sin)) return pon(b, 'tipo-estilo', tipoEstilo(sin));
  // encabezado de la secuencia
  if ((m = /(?:SEQ|SEC|SEG|SEA|SER)[A-Z]*\s*[:;=.]?\s*(\d[\d ]{3,6}\d)/.exec(u))) {
    const v = m[1].replace(/\s/g, '');
    if (v.length === 5) return pon(b, 'parent', v);
  }
  if (sin.length <= 13 && !/\//.test(sin) && (m = /(\d{4})-(\d{3})/.exec(digitos(sin.replace(/^[\[({]/, ''))))) {
    return pon(b, 'grupo', `${m[1]}-${m[2]}`);
  }
  // el Seq# entre corchetes, con el número de orden al lado (sin corchete ni orden es un comp de la tabla)
  if ((m = /^([\[({])?\s*(0[0-9OIl]{4,5})\s*([\])}1lIJ])?(\s+\d{5,6})?$/.exec(b.s)) && (m[1] || m[3] || m[4])) {
    return pon(b, 'seq', digitos(m[2]).slice(0, 5));
  }
  if (/\bOF\b|\bOR\b/.test(u)) return pon(b, 'de');
  if ((m = /^[_\s.]*([0-9OIlZS]{1,3})[_\s.]*$/.exec(b.s))) {
    const n = Number(digitos(m[1]));
    if (n > 0) return pon(b, 'num', n);
  }
  if (/[\[(]\s*\d|\d\s*[\])]/.test(u)) return pon(b, 'i-cont', { medidas: medidasDim(b.s, 2) });
  return pon(b, null);
}

/** lo que los códigos de barra de una hoja dan a su primera secuencia, con lo que vale cada uno en los votos */
export function barrasDe(hoja) {
  const { grupo, seq } = hoja.barras;
  return {
    barraGrupo: grupo ? (grupo.dudosa ? 1 : 1.5) : 0,
    barraSeq: seq ? seq.seq : null,
    pesoBarraSeq: seq ? (seq.dudosa ? 1 : 1.5) : 0,
  };
}

function despuesDe(s, re) {
  const m = re.exec(s);
  return m ? s.slice(m.index + m[0].length) : s;
}

function tipoEstilo(u) {
  if (/\b(MDF|MDE|NDF|NDE|MDP|MD)\b|MD:|MDF/.test(u)) return 'MDF';
  if (/\b(FJ|PJ|RJ|2J|EJ)\b/.test(u)) return 'FJ';
  return null;
}

/** "SK Monroe (Smth) 2P 36X80" → {nombre: 'MONROE', paneles: 2, w: 36, h: 80} · "SK CRAFTSMAN Bifold 36X80" →
 *  {nombre: 'CRAFTSMAN', bifold: true, w: 36, h: 80} */
/** el ancho de un estilo o un rail, de su descripción: "ER 33-7/8X1-1/4X1.490" → 1-1/4 (las 7/4 y las de fuego,
 *  P93). Si el ancho no se lee, lo dice el grueso: 1.490 es de 7/4 (1-1/4) y 1.125 de 5/4 (1-1/8) */
function anchoPieza(u) {
  let m = /[XN%K*]\s*[1I]\s*-\s*[1I]\s*\/\s*([48])\s*[XN%K*(]/.exec(u);
  if (m) return m[1] === '4' ? F(5, 4) : F(9, 8);
  m = /[XN%K*(]\s*[1I]\s*[.,/(]\s*(490|125)\b/.exec(u);
  if (m) return m[1] === '490' ? F(5, 4) : F(9, 8);
  return null;
}

/** un número de la medida de la piel con letras que parecen números ("S0" es 80): el único que es posible, o null */
function numPiel(s, posible) {
  const ALT = { O: '0', D: '0', I: '1', L: '1', Z: '2', S: '58', B: '8' };
  let opciones = [''];
  for (const c of s) opciones = opciones.flatMap((o) => [...(/\d/.test(c) ? c : ALT[c] || '')].map((d) => o + d));
  const buenas = [...new Set(opciones.map(Number).filter(posible))];
  return buenas.length === 1 ? buenas[0] : null;
}

function piel(u) {
  // "28X80" al final; el OCR del teléfono lo lee también "28XS0" o "30Z80"
  const m = /([0-9OILZSBD]{2})\s*[X%Z*K]\s*([0-9OILZSBD]{2})\s*$/.exec(u);
  const w = m ? numPiel(m[1], (n) => n >= 12 && n <= 48 && n % 2 === 0) : null;
  const h = m ? numPiel(m[2], (n) => [80, 84, 96].includes(n)) : null;
  const p = /([0-9ILZS])\s*P\b/.exec(u);
  const bifold = /B[I1L]F[O0]LD/.test(u);
  const ada = /-\s*ADA\b/.test(u);                     // "SK Madison 1P 36X80 -ADA"
  const palabras = u.replace(/^\W*SK\b/, '').replace(/\(?\bSM[A-Z]{1,3}\b\)?|\(S\w{2,3}\)?/g, ' ')
    .replace(/B[I1L]F[O0]LD.*$/, '').replace(/\d\s*P\b.*$/, '').replace(/\d[0-9OILZSBD]\s*[X%Z*K]\s*[0-9OILZSBD]{2}.*$/, '')
    .replace(/[^A-Z0-9 ]/g, ' ').trim();
  return {
    nombre: palabras ? modelo(palabras) : null,
    paneles: p ? Number(digitos(p[1])) : null,
    w: w && h ? w : null,
    h: w && h ? h : null,
    ...(bifold ? { bifold } : {}),
    ...(ada ? { ada } : {}),
  };
}

/**
 * El renglón de la puerta que el OCR partió en cajas: el pedazo que empieza en la X se pega al que acaba en el
 * ancho ("J50F52 MADISON 1P 2/04" + "X 6/08 ,PREF…"), y el frame code (o el modelo) que quedó solo a la izquierda
 * se pega al principio ("N50F52" + "CRAFISNAN 3P 2/02 X 6/08").
 */
function juntarPuerta(cajas, renglon) {
  const mismo = (a, b) => Math.abs(a.yy - b.yy) < 0.6 * renglon;
  const hueco = (izq, der) => (der.cx - der.ancho / 2) - (izq.cx + izq.ancho / 2);
  const empiezaEnX = new RegExp(`^\\W*${SEP}\\s*\\d`);
  for (const a of cajas) {
    if (a.k === 'puerta' || !RE_PUERTA_CORTA.test(a.u)) continue;
    const b = cajas.filter((x) => x !== a && mismo(a, x) && x.cx > a.cx && hueco(a, x) < 4 * renglon && empiezaEnX.test(x.u))
      .sort((x, y) => x.cx - y.cx)[0];
    if (!b) continue;
    const prueba = { ...a, s: `${a.s} ${b.s}`, u: `${a.u} ${b.u}` };
    clasificar(prueba, renglon);
    if (prueba.k !== 'puerta') continue;
    Object.assign(a, { s: prueba.s, u: prueba.u, k: prueba.k, v: prueba.v });
    pon(b, null);
  }
  for (const a of cajas) {
    if (a.k !== 'puerta' || (a.v.frame && a.v.modelo)) continue;
    const izq = cajas.filter((x) => x !== a && mismo(a, x) && x.cx < a.cx && hueco(x, a) < 2 * renglon && /^[A-Z0-9]{4,8}$|^[A-Z]{3,}/.test(x.u.trim()))
      .sort((x, y) => y.cx - x.cx)[0];
    if (!izq) continue;
    const prueba = { ...a, s: `${izq.s} ${a.s}`, u: `${izq.u} ${a.u}` };
    clasificar(prueba, renglon);
    if (prueba.k !== 'puerta' || !prueba.v.frame || (a.v.modelo && !prueba.v.modelo)) continue;
    Object.assign(a, { s: prueba.s, u: prueba.u, v: prueba.v });
    pon(izq, null);
  }
}

// qué genérico va con cada descripción, y qué DimInst con cada descripción
const GEN_DESC = { piel: ['d-piel'], core: ['d-foam', 'd-insert', 'd-core', 'd-mld'], estilo: ['d-estilo'], rail: ['d-rail'], bloque: ['d-bloque'] };
const DIM_DESC = { 'd-piel': ['i-piel'], 'd-foam': ['i-core'], 'd-insert': ['i-core'], 'd-core': ['i-core'], 'd-estilo': ['i-estilo', 'i-rail'], 'd-rail': ['i-rail'] };

/** junta en componentes los pedazos de una zona de la hoja: cantidad y genérico, descripción y DimInst */
function componentes(zona, paso) {
  const fila = (a, b) => Math.abs(a.yy - b.yy) < 0.7 * paso;
  // cantidad y genérico que el OCR leyó separados
  const Q = zona.filter((b) => b.k === 'qgen').map((b) => ({ yy: b.yy, ...b.v }));
  const sueltas = zona.filter((b) => b.k === 'q');
  for (const g of zona.filter((b) => b.k === 'gen')) {
    const q = sueltas.find((s) => s.cx < g.cx && fila(s, g) && !s.usada);
    if (q) q.usada = true;
    Q.push({ yy: g.yy, gen: g.v.gen, qty: q ? q.v.qty : null });
  }
  for (const s of sueltas) if (!s.usada) Q.push({ yy: s.yy, gen: null, qty: s.v.qty });
  Q.sort((a, b) => a.yy - b.yy);
  // las descripciones (el tipo de estilo a veces sale aparte, a la derecha); dos pedazos de la misma
  // descripción en un renglón se juntan
  const D = [];
  for (const d of zona.filter((b) => b.k && b.k.startsWith('d-')).sort((a, b) => a.cx - b.cx)) {
    const otra = D.find((x) => x.k === d.k && fila(x, d));
    if (!otra) { D.push(d); continue; }
    for (const [k, v] of Object.entries(d.v || {})) if (v != null && (otra.v || {})[k] == null) otra.v = { ...otra.v, [k]: v };
  }
  D.sort((a, b) => a.yy - b.yy);
  for (const t of zona.filter((b) => b.k === 'tipo-estilo')) {
    const d = D.find((x) => x.k === 'd-estilo' && fila(x, t) && x.cx < t.cx);
    if (d && !d.v.tipo) d.v.tipo = t.v;
  }
  // los DimInst, con los pedazos que el OCR separó a la derecha en el mismo renglón
  const I = zona.filter((b) => ['i-piel', 'i-core', 'i-estilo', 'i-rail'].includes(b.k)).sort((a, b) => a.yy - b.yy);
  for (const c of zona.filter((b) => b.k === 'i-cont' || b.k === 'num' || b.k === 'i-cortes')) {
    const i = I.filter((x) => x.cx < c.cx && fila(x, c)).sort((a, b) => b.cx - a.cx)[0];
    if (!i) continue;
    c.pegada = true;
    i.extra = `${i.extra || ''} ${c.s}`;
  }
  for (const i of I) {
    if (!i.extra) continue;
    const n = i.k === 'i-estilo' || i.k === 'i-rail' ? 1 : 2;
    const todo = `${i.k === 'i-piel' ? (i.s.split(/SKIN/i)[1] || '') : despuesDe(i.s, /NGTH\w?|STIL\w*|RAI\w*|CO[RP][EBR]\w?|=/i)} ${i.extra}`;
    const med = medidasDim(todo, n);
    if (med.length > i.v.medidas.length) i.v.medidas = med;
    if (i.k === 'i-piel') Object.assign(i.v.cortes, cortes(`${i.u} ${i.extra.toUpperCase()}`));
  }
  // cantidad ↔ descripción: mismo renglón y genérico que cuadra con la descripción
  const comps = D.map((d) => ({ tipo: d.k.slice(2), desc: d.v || {}, qty: null, gen: null, dim: null, yy: d.yy, caja: d.i }));
  const pq = alinear(Q, D, (q, d) => {
    const dy = Math.abs(q.yy - d.yy) / paso;
    if (dy > 2.5) return Infinity;
    return dy + (q.gen ? (GEN_DESC[q.gen].includes(d.k) ? 0 : 3) : 0.3);
  }, 1);
  const usadasQ = new Set();
  for (const [a, b] of pq) {
    comps[b].qty = Q[a].qty;
    comps[b].gen = Q[a].gen;
    usadasQ.add(a);
  }
  Q.forEach((q, a) => { if (!usadasQ.has(a)) comps.push({ tipo: null, desc: {}, qty: q.qty, gen: q.gen, dim: null, yy: q.yy }); });
  // descripción ↔ DimInst: el DimInst va un renglón abajo
  const pi = alinear(D, I, (d, i) => {
    const dy = Math.abs(i.yy - d.yy - paso) / paso;
    if (dy > 2) return Infinity;
    return dy + ((DIM_DESC[d.k] || []).includes(i.k) ? 0 : 3);
  }, 1);
  for (const [a, b] of pi) comps[a].dim = { tipo: I[b].k.slice(2), ...I[b].v };
  // los cortes de la piel van en el segundo renglón del DimInst
  for (const c of zona.filter((b) => b.k === 'i-cortes' && !b.pegada)) {
    const p = comps.filter((x) => x.tipo === 'piel' && c.yy > x.yy && c.yy - x.yy < 3.5 * paso).pop();
    if (!p) continue;
    if (!p.dim) p.dim = { tipo: 'piel', cortes: {}, medidas: [] };
    Object.assign(p.dim.cortes, c.v.cortes);
    if (!p.dim.medidas.length && c.v.medidas.length === 2) p.dim.medidas = c.v.medidas;
  }
  return comps.sort((a, b) => a.yy - b.yy);
}

/**
 * Lee una hoja.
 * @param {{renglones?: import('./geometria.js').Caja[], cajas?: import('./geometria.js').Caja[], ancho: number, alto: number}} foto
 */
export function leerHoja(foto, cola) {
  const { cajas, renglon } = enderezar(foto.renglones || foto.cajas || [], foto.ancho, foto.alto);
  const paso = 1.2 * renglon;                          // de un renglón al siguiente
  for (const b of cajas) {
    b.s = limpiar(b.t);
    b.u = b.s.toUpperCase();
  }
  if (cola === undefined) cola = colaDeGenericos(cajas.map((b) => b.u));   // una hoja sola: lo que diga ella
  for (const b of cajas) clasificar(b, renglon, cola);
  juntarPuerta(cajas, renglon);
  const de = (k) => cajas.filter((b) => b.k === k);
  const hoja = {
    etiqueta: null, card: null, batch: null, fecha: null, tipo: null, barras: {}, bloques: [], previo: [], notas: [],
    esTicket: false,
  };
  // encabezado (está en todas las hojas)
  const et = de('etiqueta').sort((a, b) => b.alto - a.alto)[0];
  if (et) hoja.etiqueta = et.v;
  for (const b of cajas) {
    let m;
    if (!hoja.batch && (m = /BATCH[:.]?\s*([0-9OIl]{6})/.exec(b.u))) hoja.batch = digitos(m[1]);
    if (!hoja.fecha && (m = /[SB5]CHE[D0O].{0,2}[D0O]ATE\w?[:.]?\s*(\d\d\/\d\d\/\d\d)/.exec(b.u))) hoja.fecha = m[1];
    if (!hoja.tipo) {
      // "m-intbtFlat", que el OCR también lee "m-intbt71at" (y entonces no es la Line 7)
      if (/FLAT P|[PB]LAT P|INTBT[FPB]LAT|INTBT\w?[L1I]AT\b/.test(b.u)) hoja.tipo = 'F';
      else if (/\bADA\b|INTBTADA/.test(b.u)) hoja.tipo = 'ADA';      // "Lay-Up - ADA - ** SKINS **"
      else if (/\bSKINS\b|INTBTMCS/.test(b.u)) hoja.tipo = 'MC';
      else if (/[LH]INE 7|INTBT7\b/.test(b.u)) hoja.tipo = 'L7';
      else if (/[LH]INE 8|INTBT8\b/.test(b.u)) hoja.tipo = 'L8';
    }
    // "Card:", que el OCR también lee "Caxa:"
    if (!hoja.card && (m = /\b(?:CAR[DCEX]|CA[XK][AD])\w?[:.]?\s+([0-9OIl]{1,4}|\d{1,2}MC)$/.exec(b.u))) hoja.card = digitos(m[1]).replace(/^0+/, '');
    if (!hoja.card && /\b(?:CAR[DCEX]|CA[XK][AD])\w?[:.]?$/.test(b.u)) {      // el número quedó en otra caja, a la derecha
      const d = cajas.filter((x) => x.cx > b.cx && Math.abs(x.yy - b.yy) < 0.8 * paso && /^[0-9OIl]{1,4}$|^\d{1,2}MC$/.test(x.u))
        .sort((x, y) => x.cx - y.cx)[0];
      if (d) hoja.card = digitos(d.u).replace(/^0+/, '');
    }
  }
  for (const k of ['barra-grupo', 'barra-seq', 'barra-out']) {
    const b = de(k)[0];
    if (b) hoja.barras[k.slice(6)] = b.v;
  }
  // en las 24 hojas de muestra el batch es la fecha (Sched-date) sin diagonales: un código de barras cuyo batch
  // no cuadra con la fecha se leyó mal en algo, y vale menos
  const lote = hoja.batch || (hoja.fecha && hoja.fecha.replace(/\//g, ''));
  for (const k of ['grupo', 'seq']) if (hoja.barras[k] && lote && hoja.barras[k].batch !== lote) hoja.barras[k].dudosa = true;
  if (!hoja.batch && hoja.barras.grupo && !hoja.barras.grupo.dudosa) hoja.batch = hoja.barras.grupo.batch;
  if (!hoja.batch && hoja.barras.seq && !hoja.barras.seq.dudosa) hoja.batch = hoja.barras.seq.batch;
  // dónde empieza cada secuencia: el grupo-prensa y el Seq# van uno o dos renglones arriba de la puerta
  const puertas = de('puerta').sort((a, b) => a.yy - b.yy);
  const inicios = puertas.map((p) => {
    const arriba = cajas.filter((b) => (b.k === 'grupo' || b.k === 'seq') && b.yy < p.yy && p.yy - b.yy < 3.2 * paso);
    return arriba.length ? Math.min(...arriba.map((b) => b.yy)) - 0.5 * paso : p.yy - 2 * paso;
  });
  const pies = de('pie').map((b) => b.yy);
  const fin = pies.length ? Math.min(...pies.filter((y) => !puertas.length || y > puertas[puertas.length - 1].yy), Infinity) : Infinity;
  const enZona = (b, a, z) => b.yy >= a && b.yy < z;
  const zona0 = cajas.filter((b) => enZona(b, -Infinity, inicios.length ? inicios[0] : fin));
  hoja.previo = componentes(zona0, paso);
  // el encabezado de esa zona: sirve cuando el renglón de la puerta no se pudo leer
  hoja.cabecera = {
    grupos: zona0.filter((b) => b.k === 'grupo').map((b) => b.v),
    seqs: zona0.filter((b) => b.k === 'seq').map((b) => b.v),
    parents: zona0.filter((b) => b.k === 'parent').map((b) => b.v),
  };
  puertas.forEach((p, k) => {
    const zona = cajas.filter((b) => enZona(b, inicios[k], k + 1 < inicios.length ? inicios[k + 1] : fin));
    const fila = (b, tol) => Math.abs(b.yy - p.yy) < tol * paso;
    // la medida real y, a su izquierda, la cantidad de puertas (subrayada: el OCR casi no la lee)
    const real = zona.filter((b) => b.k === 'real' && b.cx < p.cx && fila(b, 1.1)).sort((a, b) => a.cx - b.cx)[0];
    let qty = real && real.v.qty;
    if (!qty) {
      const ancla = real || p;
      const n = zona.filter((b) => b.k === 'num' && b.cx < ancla.cx - ancla.ancho / 2 && Math.abs(b.yy - ancla.yy) < 0.9 * paso)
        .sort((a, b) => b.cx - a.cx)[0];
      if (n) qty = n.v;
    }
    const bloque = {
      puerta: p.v, qty: qty || null, real: real ? real.v : null,
      grupos: zona.filter((b) => b.k === 'grupo' && b.yy < p.yy + 0.5 * paso).map((b) => b.v),
      seqs: zona.filter((b) => b.k === 'seq' && b.yy < p.yy + 0.5 * paso).map((b) => b.v),
      parents: zona.filter((b) => b.k === 'parent').map((b) => b.v),
      notas: zona.filter((b) => b.k === 'nota').map((b) => b.v),
      out: (zona.find((b) => b.k === 'barra-out') || {}).v || null,
      comps: componentes(zona, paso),
    };
    if (k === 0) {                                     // los códigos de barra de la hoja son de su primera secuencia
      Object.assign(bloque, barrasDe(hoja));
      if (hoja.barras.grupo) bloque.grupos.push(hoja.barras.grupo.grupo);
      if (!bloque.out && hoja.barras.out) bloque.out = hoja.barras.out;
    }
    hoja.bloques.push(bloque);
  });
  hoja.notas = [...new Set(cajas.filter((b) => b.k === 'nota' && (!puertas.length || b.yy < inicios[0])).map((b) => b.v))];
  hoja.esTicket = Boolean(hoja.etiqueta || hoja.batch || hoja.fecha || puertas.length
    || hoja.previo.some((c) => c.gen || c.tipo));
  return hoja;
}
