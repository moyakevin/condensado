// De las hojas leídas a los tickets del día (PLAN §2.3, §2.4, §6.4). Junta las hojas de cada card, en el orden
// del mazo, y decide cada dato con todo lo que el ticket dice de él: casi nada viene una sola vez (el Seq# sale 3
// o 4 veces; las puertas se cuentan por pieles, estilos, rails y lockblocks). Lo que no cuadra o se leyó una
// sola vez sale con una duda, para marcarlo con ⚠. Nada se inventa: lo que se deduce también lleva su duda.
import { F, inch } from '../motor/fracciones.js';
import { MODELS, RAILS, STILE, MAD_INSERT_W, MAD_INSERT_H } from '../motor/catalogo.js';
import { ticketDeJSON } from '../motor/dia.js';
import { leerHoja, barrasDe } from './leer-hoja.js';
import { LIMITES } from '../calidad.js';
import {
  FRAME, RAIL_FIBRA, RAIL_MADERA, LOCKBLOCKS, ALTOS, ANCHOS, pies, pulgadas, distancia, limpiar, colaDeGenericos,
} from './texto.js';

// ─────────────────────────────────────────────────────────────── votos

/** suma los votos [{v, w}]: el ganador (v), su peso (w), el del segundo (w2) y todos, de más a menos */
function votar(votos) {
  const tot = new Map();
  for (const { v, w } of votos) if (v != null) tot.set(v, (tot.get(v) || 0) + w);
  const todos = [...tot.entries()].sort((a, b) => b[1] - a[1]);
  if (!todos.length) return { v: null, w: 0, w2: 0, todos };
  return { v: todos[0][0], w: todos[0][1], w2: todos[1] ? todos[1][1] : 0, todos };
}

/** para números leídos varias veces con algún dígito mal (un 3 que a veces sale 8 o 5): se vota dígito por dígito.
 *  ok = el resultado se leyó entero al menos dos veces (o en el código de barras) y nada lo contradice */
function votarDigitos(votos) {
  const largo = votar(votos.map(({ v, w }) => ({ v: v ? v.length : null, w }))).v;
  const validos = votos.filter((x) => x.v && x.v.length === largo);
  if (!validos.length) return { v: null, ok: false };
  let v = '';
  let empate = false;
  for (let k = 0; k < largo; k++) {
    const r = votar(validos.map((x) => ({ v: x.v[k], w: x.w })));
    v += r.v;
    if (r.w2 >= r.w) empate = true;
  }
  const peso = validos.reduce((s, x) => s + x.w, 0);
  const iguales = validos.filter((x) => x.v === v).reduce((s, x) => s + x.w, 0);
  return { v, ok: !empate && iguales >= 1.5 && iguales === peso };
}

const debil = (r, minimo = 2) => r.w < minimo || r.w2 >= r.w;

// ─────────────────────────────────────────────────────────────── frame code (A)

// lo que el OCR confunde en cada posición: lo leído → la letra que puede ser
const CONFUSION = [
  { 6: 'G', C: 'G', 0: 'G', O: 'G', Q: 'G', I: 'J', L: 'J', 1: 'J', 3: 'J', T: 'J', R: 'P', F: 'P' },
  { S: '5', T: '7', Z: '2', A: '4', G: '6', B: '6' },
  { O: '0', D: '0', Q: '0', U: '0', P: 'F', E: 'F', 7: 'F', 3: 'J', I: 'J', 1: 'J' },
  { P: 'F', E: 'F', 7: 'F', B: 'F', 3: 'J', I: 'J', 1: 'J', T: 'J', O: '0', D: '0', N: 'M' },
  { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', A: '4', G: '6', K: 'X', V: 'Y', 8: 'B', S: '5' },
  { O: '0', D: '0', Q: '0', Z: '2', 8: 'B', I: '1', L: '1' },
];

// lo que el OCR confunde sin que quepa otra: en esa posición ninguna otra letra válida se le parece. Se corrige
// sin duda (la O por el 0 sale en casi todas las hojas)
const SEGURA = [{}, { S: '5' }, { O: '0', D: '0', Q: '0' }, { O: '0' }, {}, { O: '0', Q: '0' }];

/**
 * El frame code leído, corregido con lo que dicen los componentes (§2.3, A): el core sólido o el foam (letra 1),
 * el espesor del core o del .OUT (2), el tipo de estilo (4) y los rails y lockblocks por puerta (5 y 6). Una letra
 * mal leída se cambia por la que cuadra; una letra válida que no cuadra se respeta, con su duda (puede ser un
 * Code X escrito a mano). Lo que nadie dice queda en "?".
 */
function corregirFrame(leido, b, puertas, familia) {
  const raw = (leido || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const dudas = [];
  const c = b.comps;
  const esperado = [];
  const solido = c.some((x) => x.tipo === 'core');
  const foam = c.some((x) => x.tipo === 'foam');
  const moldeado = c.some((x) => x.tipo === 'mld');                 // "Core MLD": M o K, Molded Hollow Core (A)
  // la K es la M de invierno (Winter Build): las dos llevan "Core MLD"
  esperado[0] = solido ? [familia === 'flush' ? 'P' : 'G'] : moldeado ? ['M', 'K'] : foam ? ['J'] : null;
  const esp = (c.find((x) => (x.tipo === 'core' || x.tipo === 'mld') && x.desc.esp) || {}).desc?.esp || (b.out && b.out.esp);
  esperado[1] = esp === 5 || esp === 7 ? String(esp) : null;
  esperado[2] = null;
  const tipoEst = (c.find((x) => x.tipo === 'estilo' && x.desc.tipo) || {}).desc?.tipo;
  esperado[3] = tipoEst === 'MDF' ? 'F' : tipoEst === 'FJ' ? 'J' : null;
  let posibles5 = null;
  let posibles6 = null;
  if (puertas) {
    const fibra = c.find((x) => (x.tipo === 'rail' || (!x.tipo && x.gen === 'rail')) && x.qty);
    const madera = c.find((x) => x.tipo === 'estilo' && x.dim && x.dim.tipo === 'rail' && x.qty);
    if (fibra) posibles5 = [...RAIL_FIBRA].filter((k) => RAILS[k] * puertas === fibra.qty);
    else if (madera) posibles5 = [...RAIL_MADERA].filter((k) => (RAILS[k] / 2) * puertas === madera.qty);
    const bl = c.find((x) => (x.tipo === 'bloque' || (!x.tipo && x.gen === 'bloque')) && x.qty);
    if (bl) posibles6 = Object.keys(LOCKBLOCKS).filter((k) => LOCKBLOCKS[k] * puertas === bl.qty);
  }
  const notas = { contra: [], corregidas: [], deComps: [], faltan: [], vecinos: null };
  let v = '';
  for (let k = 0; k < 6; k++) {
    const r = raw[k] || '';
    const valido = Boolean(r) && FRAME[k].includes(r);
    const alterno = CONFUSION[k][r];
    let posibles = k === 4 ? posibles5 : k === 5 ? posibles6 : k === 0 ? esperado[0] : esperado[k] ? [esperado[k]] : null;
    if (posibles && !posibles.length) posibles = null;
    let x;
    if (valido && (!posibles || posibles.includes(r))) x = r;
    else if (alterno && FRAME[k].includes(alterno) && (!posibles || posibles.includes(alterno))) x = alterno;
    else if (posibles) x = posibles.includes('5') ? '5' : posibles.includes('2') ? '2' : posibles[0];
    else if (valido) x = r;
    else if (alterno && FRAME[k].includes(alterno)) x = alterno;
    else x = null;
    if (x === null) {
      notas.faltan.push(k + 1);
      x = '?';
    } else if (valido && x !== r && alterno === x) {
      notas.corregidas.push(`la letra ${k + 1} se leyó ${r}: va ${x}, como dicen los componentes`);   // la S por el 5
    } else if (valido && x !== r) {
      notas.contra.push(`la letra ${k + 1} dice ${r} y los componentes ${x}`);
      x = r;                                            // se respeta lo impreso
    } else if (!valido && alterno !== x) {
      notas.deComps.push(k + 1);
    } else if (!valido && !(posibles && posibles.includes(x)) && SEGURA[k][r] !== x) {
      notas.corregidas.push(`la letra ${k + 1} se leyó ${r}: va ${x}`);   // por parecido, sin comprobar
    }
    v += x;
  }
  return { v, notas, leido: raw };
}

/** lo que hay que revisar del frame code, en una línea (o '' si nada) */
function textoFrame(f) {
  const lista = (ks) => (ks.length === 1 ? `la letra ${ks[0]}` : `las letras ${ks.slice(0, -1).join(', ')} y ${ks[ks.length - 1]}`);
  const n = (ks) => (ks.length > 1 ? 'n' : '');
  const { contra, corregidas, deComps, faltan, vecinos } = f.notas;
  const partes = [...contra, ...corregidas];
  if (deComps.length) partes.push(`${lista(deComps)} sale${n(deComps)} de los componentes`);
  if (vecinos) partes.push(`${lista(vecinos.ks)} sale${n(vecinos.ks)} del card de al lado, del mismo grupo-prensa (${vecinos.de})`);
  if (faltan.length) partes.push(`falta${n(faltan)} ${lista(faltan)}`);
  return partes.join('; ');
}

// ─────────────────────────────────────────────────────────────── cada secuencia

const pulgAPies = (n) => (Number.isInteger(n) ? pies(n) : null);
const ALTO_PIEL = { 80: '6/8', 84: '7/0', 96: '8/0' };
const MAIN = ['CARRARA', 'CAIMAN', 'SANTA FE', 'CAMDEN', 'ROCKPORT', 'TEXT COLONIST', 'SMOOTH COLONIST', 'COVENTRY'];
const familiaDe = (m) => (!m ? null : MODELS[m] ? MODELS[m].fam : MAIN.includes(m) ? 'main' : 'flush');

/** las puertas de una secuencia, contadas de todas las formas que da el ticket (§2.3). El foam no: cambia
 *  según el modelo y el alto */
function votosPuertas(b, frame) {
  const votos = [];
  const pon = (n, w, de) => { if (Number.isInteger(n) && n > 0 && n <= 300) votos.push({ v: n, w, de }); };
  if (b.qty) pon(b.qty, 2, 'renglón de la puerta');
  const c = b.comps;
  const paneles = b.puerta?.paneles || (c.find((x) => x.tipo === 'piel' && x.desc.paneles) || {}).desc?.paneles;
  const insertos = c.filter((x) => x.tipo === 'insert');
  c.filter((x) => x.tipo === 'estilo' && x.qty).forEach((x, k) => {
    const deRails = x.dim ? x.dim.tipo === 'rail' : k > 0;   // en los MC, el segundo renglón de estilos son rails de madera
    if (!deRails) pon(x.qty / 2, 1.5, 'estilos');
    else if (frame && RAIL_MADERA.includes(frame[4])) pon(x.qty / (RAILS[frame[4]] / 2), 1, 'rails de madera');
  });
  for (const x of c) {
    if (!x.qty) continue;
    const t = x.tipo || x.gen;
    if (t === 'piel') pon(x.qty / 2, 2, 'pieles');
    else if (t === 'rail' && frame && RAIL_FIBRA.includes(frame[4])) pon(x.qty / RAILS[frame[4]], 1, 'rails');
    else if (t === 'bloque' && frame && LOCKBLOCKS[frame[5]]) pon(x.qty / LOCKBLOCKS[frame[5]], 1, 'lockblocks');
    else if (x.tipo === 'core') pon(x.qty, 1.5, 'core');
  }
  // un inserto por panel: la Craftsman de 3 paneles lleva 2 de una medida y 1 de otra (40 + 20 = 20 puertas)
  if (paneles && insertos.length && insertos.every((x) => x.qty)) pon(insertos.reduce((s, x) => s + x.qty, 0) / paneles, 1, 'insertos');
  return votos;
}

/** sin el renglón de la puerta: un solo inserto de alto completo es de Madison, y su medida da la de la puerta */
function porInserto(b) {
  const ins = b.comps.filter((x) => x.tipo === 'insert');
  if (ins.length !== 1) return {};
  const med = (ins[0].dim && ins[0].dim.medidas) || [];
  const iw = med[0] || ins[0].desc.w;
  const ih = med[1] || ins[0].desc.h;
  const anchos = iw ? Object.keys(MAD_INSERT_W).filter((k) => MAD_INSERT_W[k].eq(iw)) : [];
  const altos = ih ? ALTOS.filter((k) => MAD_INSERT_H[k].eq(ih)) : [];
  if (!altos.length) return {};
  return { modelo: 'MADISON', w: anchos.length === 1 ? anchos[0] : null, h: altos.length === 1 ? altos[0] : null };
}

/** un ancho nominal de puerta: de 1 a 3 pies */
const ANCHO_POSIBLE = /^[1-3]\/(?:\d|1[01])$/;

/** una secuencia: cada dato con todo lo que lo apoya, y sus dudas */
function resolverBloque(b) {
  const dudas = [];
  const duda = (campo, leido, motivo) => dudas.push({ campo, leido: leido == null ? '' : String(leido), motivo });
  const p = { ...(b.puerta || {}) };
  if (p.w && !ANCHO_POSIBLE.test(p.w)) {
    duda('ancho', p.w, 'el renglón de la puerta trae un ancho que no existe: no cuenta');
    p.w = null;
  }
  const piel = b.comps.find((x) => x.tipo === 'piel' && (x.desc.w || x.desc.nombre)) || b.comps.find((x) => x.tipo === 'piel');
  const core = b.comps.find((x) => x.tipo === 'core');
  const estilo = b.comps.find((x) => x.tipo === 'estilo' && !(x.dim && x.dim.tipo === 'rail'));
  const ins = b.puerta ? {} : porInserto(b);
  // Seq# y grupo-prensa: entre corchetes, Parent Seq, Parent Sequence y el código de barras
  const seq = votarDigitos([...b.seqs.map((v) => ({ v, w: 1 })), ...b.parents.map((v) => ({ v, w: 1 })),
    ...(b.barraSeq ? [{ v: b.barraSeq, w: b.pesoBarraSeq || 1.5 }] : [])]);
  const grupo = votarDigitos(b.grupos.map((v, k) => ({
    v: v.replace('-', ''), w: k === b.grupos.length - 1 && b.barraGrupo ? b.barraGrupo : 1,
  })));
  if (!seq.v) duda('seq', '', 'no se leyó el Seq#');
  else if (!seq.ok) duda('seq', seq.v, 'el Seq# no se leyó igual en sus lugares');
  if (!grupo.ok) duda('grupo', grupo.v, 'el grupo-prensa no se leyó igual en sus lugares');
  // modelo: el renglón de la puerta, el .OUT y la piel (sin renglón, el inserto)
  const vm = [
    { v: p.modelo, w: 2, de: 'del renglón de la puerta' }, { v: b.out && b.out.modelo, w: 1.5, de: 'del código .OUT' },
    { v: piel && piel.desc.nombre, w: 1, de: 'de la piel' }, { v: ins.modelo, w: 1, de: 'del inserto' },
  ];
  // ancho: el nominal de la puerta, la piel, el .OUT, el core sólido y la medida real con su prefit
  const va = [
    { v: p.w, w: 2, de: 'del renglón de la puerta' }, { v: piel && pulgAPies(piel.desc.w), w: 1, de: 'de la piel' },
    { v: b.out && b.out.w, w: 1.5, de: 'del código .OUT' }, { v: core && core.desc.w, w: 1, de: 'del core' }, { v: ins.w, w: 1, de: 'del inserto' },
    { v: anchoReal(b.real, p.prefit), w: 1, de: 'de la medida real' },
  ];
  // alto: el nominal de la puerta (si es raro, es cortada) y el de las piezas (piel, .OUT, core): el de la base.
  // La medida real sin fracción ("X 6/08") también: es la nominal
  const vb = [
    { v: ALTOS.includes(p.h) ? p.h : null, w: 2, de: 'del renglón de la puerta' }, { v: piel && ALTO_PIEL[piel.desc.h], w: 1, de: 'de la piel' },
    { v: b.out && b.out.h, w: 1.5, de: 'del código .OUT' }, { v: core && core.desc.h, w: 1, de: 'del core' }, { v: ins.h, w: 1, de: 'del inserto' },
    { v: b.real && !b.real.hFrac && ALTOS.includes(b.real.h) ? b.real.h : null, w: 1, de: 'de la medida real' },
  ];
  // el alto de la base solo puede ser uno de los normales: "6/3" es un 6/8 mal leído (lo cortado va aparte)
  for (const x of vb) if (x.v != null && !ALTOS.includes(x.v)) x.v = null;
  const [modelo, ancho, base] = [vm, va, vb].map(votar);
  if (!b.puerta) duda('puerta', '', 'no se leyó el renglón de la puerta');
  // un alto nominal fuera de lo normal (cortada, bifold) solo vale si algo más lo dice: "6/08" se lee "6/03"
  let nomH = p.h || null;
  if (nomH && !ALTOS.includes(nomH)) {
    const st = estilo && ((estilo.dim && estilo.dim.medidas[0]) || estilo.desc.largo);   // "79-1/2X1-1/8" también lo dice
    const pd = piel && piel.dim;
    const largo = piel && LARGO_PIEL[piel.desc.h];
    const porReal = Boolean(b.real && !b.real.hFrac && b.real.h === nomH);
    const porEstilo = Boolean(st && Math.abs(st.n / st.d - (pulgadas(nomH) + 0.5)) <= 0.75);
    const porPiel = Boolean(pd && (pd.cortes.T || pd.cortes.B) && pd.medidas.length === 2 && largo && !pd.medidas[1].eq(largo));
    if (!porReal && !porEstilo && !porPiel) {
      duda('alto', nomH, `el renglón de la puerta dice ${nomH} y nada más lo dice: va ${base.v || '6/8'}`);
      nomH = null;
    }
  }
  const bifold = Boolean(p.bifold || b.comps.some((x) => x.tipo === 'piel' && x.desc.bifold));
  // el ancho de los rails (P93: los de 7/4 y los de fuego miden 1-1/4): el de su descripción; si no se leyó, el de
  // los estilos, que en esas puertas miden igual
  const anchoDe = (tipo) => b.comps.filter((x) => x.tipo === tipo && x.desc && x.desc.ancho).map((x) => x.desc.ancho);
  const rail = [...anchoDe('rail'), ...anchoDe('estilo')][0] || null;
  for (const [campo, r, votos] of [['modelo', modelo, vm], ['ancho', ancho, va], ['alto', base, vb]]) {
    if (campo === 'alto' && bifold && nomH) continue;  // la bifold va con su alto (6/7): el de su piel no cuenta
    const de = votos.filter((x) => x.v != null && x.v === r.v).map((x) => x.de).join(' y ');
    if (!r.v) duda(campo, '', 'no se leyó');
    else if (r.todos.length > 1 && r.w2 >= r.w / 2) duda(campo, r.todos.map((t) => t[0]).join(' / '), 'cada lectura dice otra cosa');
    else if (debil(r)) duda(campo, r.v, `sale solo ${de}`);
  }
  const familia = familiaDe(modelo.v);
  // puertas: primero sin el frame code; con eso se corrige el frame; luego se cuentan otra vez con todo
  // la bifold sale de dos hojas por puerta: sus rails y lockblocks no cuadran con los de una puerta, así que no se
  // cuentan ni se usan para comprobar el frame (P86: en las bifold no hay que ser tan estrictos)
  const frame = corregirFrame(p.frame, b, bifold ? null : votar(votosPuertas(b, null)).v, familia);
  const votos = votosPuertas(b, bifold ? null : frame.v);
  const puertas = votar(votos);
  if (!puertas.v) duda('puertas', '', 'no se pudieron contar');
  else if (puertas.w < 2.5 || puertas.w2 >= puertas.w / 2) {
    duda('puertas', puertas.todos.map((t) => t[0]).join(' / '), puertas.todos.length > 1 ? 'las cuentas no cuadran' : 'contadas de una sola forma');
  }
  return {
    seq, grupo, modelo, ancho, base, frame, puertas, votos, familia, dudas, bifold, rail,
    nominal: { w: p.w || null, h: nomH }, piel, core, estilo, prefit: p.prefit || [], notas: [...(p.notas || []), ...b.notas],
  };
}

/** el ancho nominal que da la medida real y el prefit: "2/03-13/16" con W3/16 → 2/4. Sin prefit, la real es la nominal */
function anchoReal(real, prefit) {
  if (!real || !real.w) return null;
  const pw = (prefit || []).find((x) => x[0] === 'W');
  if (!real.wFrac) return pw ? null : real.w;
  if (!pw) return null;
  const fr = (s) => { const [n, d] = s.split('/').map(Number); return d ? n / d : NaN; };
  const tot = fr(real.wFrac) + fr(pw.slice(1));
  return Number.isInteger(tot) ? pies(pulgadas(real.w) + tot) : null;
}

// ─────────────────────────────────────────────────────────────── el card

const NOMBRE = (m) => (MODELS[m] ? MODELS[m].name : m ? m.split(' ').map((s) => s[0] + s.slice(1).toLowerCase()).join(' ') : '?');
const fracJSON = (x) => [x.n, x.d];
const lados = (cortes) => Object.entries(cortes || {}).filter(([, v]) => v).map(([k]) => k).join('');
// una piel sin cortar, en su DimInst: el ancho + 3/8 (la Birch, + 1/2) y el largo de 6/8 o 7/0 (la Birch, + 1/2).
// Solo sirve para ver si unos cortes se leyeron mal: lo que importa es saber que es cortada y su secuencia (P84)
const LARGO_PIEL = { 80: F(1291, 16), 84: F(1351, 16) };
const pielSinCortar = (pd, med) => Boolean(pd && pd.w && med.length === 2
  && [F(3, 8), F(1, 2)].some((m) => med[0].eq(F(pd.w).add(m)))
  && (!LARGO_PIEL[pd.h] || [LARGO_PIEL[pd.h], F(pd.h).add(F(1, 2))].some((x) => med[1].eq(x))));
// las dudas que se imprimen: el grupo no sale en la hoja, y el Seq# solo en las cortadas
const SE_IMPRIME = (d, cortada) => d.campo !== 'grupo' && (d.campo !== 'seq' || cortada);

/** el número del card sin su línea ni su color: "12-8" → "12", "4ADA" → "4", "1-sb:0101" → "1" */
const numeroCard = (s) => String(s).replace(/-(?:[87s]|sb:\d+)$|ADA$|MC$/, '');
/** el número del encabezado ("Card: 12") con la línea de la hoja, como la etiqueta: "12-8", "12-7", "12ADA" */
const conLinea = (n, tipo) => (!n ? n : tipo === 'L8' ? `${n}-8` : tipo === 'L7' ? `${n}-7` : tipo === 'ADA' ? `${n}ADA` : n);

/** un card con dos modelos bien leídos (10 Caiman y 20 Rockport de la misma medida, en la misma prensa) sale como un
 *  ticket por modelo, con el mismo número y en el orden del card; el segundo lleva "mismo" (P88). Si un modelo se
 *  leyó a medias, no se parte: sale uno con la duda de siempre */
function partirPorModelo({ card, rs }) {
  const modelos = [...new Set(rs.map((x) => x.modelo.v))];
  const claro = (r) => r.v && r.w >= 2 && r.w2 < r.w / 2;
  if (modelos.length < 2 || !rs.every((x) => claro(x.modelo))) return [{ card, rs }];
  return modelos.map((m, parte) => ({ card: { ...card, modelos, parte }, rs: rs.filter((x) => x.modelo.v === m) }));
}

/** de las secuencias de un card al ticket del motor ([n, puertas, modelo, ancho, opciones]) y sus dudas */
function armarCard(card, rs) {
  const dudas = [];
  const duda = (campo, leido, motivo) => dudas.push({ campo, leido: leido == null ? '' : String(leido), motivo });
  const n = card.id;
  const resumen = () => rs.map((x) => ({
    seq: x.seq.v, grupo: x.grupo.v ? `${x.grupo.v.slice(0, 4)}-${x.grupo.v.slice(4)}` : null, puertas: x.puertas.v,
    frame: x.frame.v, modelo: x.modelo.v, w: x.ancho.v, h: x.nominal.h || x.base.v, dudas: [...new Set(x.dudas.map((d) => d.campo))],
  }));
  for (const x of rs) {
    const t = textoFrame(x.frame);
    if (t) x.dudas.push({ campo: 'frame', leido: x.frame.v, motivo: t });
  }
  if (!rs.length) {
    duda('card', n, 'no se leyó ninguna secuencia');
    return { n, ticket: null, dudas, notas: card.notas, hojas: card.hojas, seqs: [] };
  }
  if (!card.etiqueta) duda('card', n, 'sin la etiqueta grande');
  else if (card.card && card.card !== card.etiqueta && card.card !== numeroCard(card.etiqueta)) {
    duda('card', n, `la etiqueta dice ${card.etiqueta} y el encabezado ${card.card}`);
  }
  // P88: dos modelos en la misma prensa (mismo ticket) es normal en mainline; en flat panel y en los especiales (MC)
  // no se hace, así que ahí es más bien una mala lectura
  if (card.modelos && (card.modelos.some((m) => familiaDe(m) === 'flat') || /MC$/.test(String(n)))) {
    duda('modelo', card.modelos.map(NOMBRE).join(' / '), `el card trae ${card.modelos.length} modelos, y aquí no se combinan: revísalo`);
  }
  // modelo, ancho y alto: iguales en todas las secuencias de un card
  const uno = (campo, sel) => {
    const r = votar(rs.map((x) => ({ v: sel(x).v, w: sel(x).w })));
    if (r.todos.length > 1) duda(campo, r.todos.map((t) => t[0]).join(' / '), 'las secuencias del card dicen distinto');
    return r.v;
  };
  const modelo = uno('modelo', (x) => x.modelo);
  const w = uno('ancho', (x) => x.ancho);
  const base = uno('alto', (x) => x.base);
  if (modelo && !MODELS[modelo]) duda('card', NOMBRE(modelo), 'la hoja todavía no sabe condensar este modelo');
  if (w && !ANCHOS.includes(w)) duda('ancho', w, 'ancho fuera de las medidas normales');
  const doors = rs.reduce((s, x) => s + (x.puertas.v || 0), 0);
  // el sello "Code 5" corrige el frame code: los rails son de código 5 (K50J12 → K50J52, P90)
  const sellos = [...card.notas, ...rs.flatMap((x) => x.notas)];
  const code5 = Boolean(card.code5) || sellos.includes('Code 5');
  if (!code5 && sellos.includes('Code ?')) duda('frame', 'Code', 'trae un sello "Code" que no se leyó bien: revisa el frame code');
  const frames = [...new Set(rs.map((x) => (code5 && x.frame.v.length === 6 ? `${x.frame.v.slice(0, 4)}5${x.frame.v.slice(5)}` : x.frame.v)))];
  const o = { frames };
  if (card.parte) o.mismo = true;                       // la segunda parte de un card con dos modelos (P88)
  if (/-sb:\d+$/.test(String(n))) o.remake = true;      // los naranjas: "1-sb:MMDD" (P85)
  const h = base || '6/8';
  if (h !== '6/8') o.h = h;
  // cortada (§2.4): medida nominal fuera de lo normal, o piel con cortes. Si solo lo dicen los cortes (LeftCut…)
  // y la puerta es de medida normal, se comprueba con la medida de la piel: un [0] se lee [1] con facilidad
  const nomH = votar(rs.map((x) => ({ v: x.nominal.h, w: 1 }))).v;
  const nomW = votar(rs.map((x) => ({ v: x.nominal.w, w: 1 }))).v;
  const altoRaro = Boolean(nomH && !ALTOS.includes(nomH));
  const anchoRaro = Boolean(nomW && !ANCHOS.includes(nomW));
  const conCorte = rs.find((x) => x.piel && x.piel.dim && lados(x.piel.dim.cortes));
  // la bifold (6/7, "2-DR", piel "Bifold") no es una cortada: el motor todavía no la sabe armar (P81)
  const bifold = rs.some((x) => x.bifold);
  // una piel más ancha que la puerta: la puerta sale de una piel más grande (la 2/2 de una piel de 28), es cortada
  // aunque no se lean los cortes
  const conAncho = rs.find((x) => x.piel && x.piel.desc.w);
  const pielAncha = Boolean(conAncho && w && conAncho.piel.desc.w > pulgadas(w));
  let cortada = !bifold && (altoRaro || anchoRaro || pielAncha);
  if (!cortada && !bifold && conCorte) {
    const med = conCorte.piel.dim.medidas;
    const l = lados(conCorte.piel.dim.cortes);
    if (med.length === 2 && conCorte.piel.desc.w && !pielSinCortar(conCorte.piel.desc, med)) cortada = true;
    else if (med.length === 2 && conCorte.piel.desc.w) duda('piel', l, 'los cortes dicen cortada, pero la piel mide lo normal: va como no cortada');
    else duda('piel', l, 'los cortes dicen cortada, pero la puerta es de medida normal: va como no cortada, revísala');
  }
  if (cortada) {
    const r = conCorte || rs.find((x) => x.piel && x.piel.dim) || rs[0];
    o.cut = altoRaro ? nomH : h;
    o.seq = r.seq.v;
    const pd = r.piel && r.piel.desc;
    if (pd && pd.nombre && pd.w && pd.h) o.skin = `${NOMBRE(pd.nombre)} ${pd.w}×${pd.h}`;
    else duda('piel', '', 'cortada: no se leyó el nombre o la medida de la piel');
    const st = r.estilo && r.estilo.dim && r.estilo.dim.medidas[0];
    if (st && !(STILE[h] && st.eq(STILE[h]))) o.stile = fracJSON(st);
    else if (!st && altoRaro) duda('estilo', '', 'cortada: no se leyó el largo del estilo (DimInst)');
    const l = conCorte ? lados(conCorte.piel.dim.cortes) : '';
    if (l) {
      o.skinCut = l;
      // la medida final de la piel va en la etiqueta de la tijera; si no se leyó, la etiqueta sale sin ella. No lleva
      // duda: el ticket la trae, y en la hoja basta con saber que es cortada y su secuencia (P84)
      const med = conCorte.piel.dim.medidas;
      if (med.length === 2) o.skinDim = med.map(fracJSON);
    } else if (pielAncha) {
      duda('piel', '', `la piel es de ${conAncho.piel.desc.w}" y la puerta de ${pulgadas(w)}": es cortada, pero no se leyó qué lados se cortan`);
    } else {
      duda('piel', '', 'cortada, pero no se leyó qué lado de la piel se corta');
    }
  }
  // sin la medida de la piel ni los cortes de los lados no se sabe si es cortada: una 2/2 sale de una piel de 28 y
  // solo esos dos datos lo dicen
  const ladosSinCorte = rs.some((x) => x.piel?.dim?.cortes?.L === 0 && x.piel.dim.cortes.R === 0);
  if (!cortada && !bifold && !conAncho && !ladosSinCorte) duda('piel', '', 'no se leyó la medida de la piel ni sus cortes: ¿es cortada?');
  // la bifold (P81, P86): su marca, su alto (6/7), su piel ("Craftsman Bifold 36×80") y el largo de su estilo
  const conNombre = rs.find((x) => x.piel && x.piel.desc.nombre);
  const pn = conNombre && conNombre.piel.desc;
  if (bifold) {
    o.bifold = true;
    if (altoRaro) o.h = nomH;
    // la piel es de 6/8 (36×80), no de 6/7: la que se leyó
    if (pn && pn.w && pn.h) o.skin = `${NOMBRE(pn.nombre || modelo)} Bifold ${pn.w}×${pn.h}`;
    else duda('piel', '', 'bifold: no se leyó la medida de la piel');
    // el 6/7 no tiene estilo en el catálogo: el de su DimInst o el de su descripción ("79-1/2X1-1/8")
    const st = rs.map((x) => x.estilo && ((x.estilo.dim && x.estilo.dim.medidas[0]) || x.estilo.desc.largo)).find(Boolean);
    if (!STILE[o.h || h]) {
      if (st) o.stile = fracJSON(st);
      else duda('estilo', '', 'bifold: no se leyó el largo del estilo');
    }
  }
  // la ADA (P87): su marca; su piel la pone el motor ("Madison ADA 36×80"). Por lo demás, como las otras
  const ada = card.tipo === 'ADA' || card.linea === 'ADA' || rs.some((x) => x.piel && x.piel.desc.ada);
  if (ada) o.ada = true;
  // piel de otro nombre: en mainline es normal (Carrara con piel Coventry); en flat panel no debería pasar
  if (pn && modelo && pn.nombre !== modelo) {
    if (familiaDe(modelo) === 'flat') duda('piel', NOMBRE(pn.nombre), `la piel dice ${NOMBRE(pn.nombre)} y la puerta ${NOMBRE(modelo)}`);
    else if (!o.skin && pn.w && pn.h) o.skin = `${NOMBRE(pn.nombre)}${ada ? ' ADA' : ''} ${pn.w}×${pn.h}`;
  }
  // core sólido (G y P): ancho y largo de su DimInst. En las G de tus muestras el ancho es el de la puerta menos 2"
  if (frames.some((f) => 'GP'.includes(f[0]))) {
    const r = rs.find((x) => x.core);
    const med = r && r.core.dim ? r.core.dim.medidas : [];
    const esperado = w && frames.some((f) => f[0] === 'G') ? pulgadas(w) - 2 : null;   // visto solo en las G
    const fuego = Boolean(r && r.core.desc.fuego);     // el de fuego mide 2-3/16 menos que la puerta: 33-13/16
    // el ancho de los rails (P93): el leído; si no se leyó, las 7/4 y las de fuego llevan de 1-1/4
    const railLeido = rs.map((x) => x.rail).find(Boolean);
    if (railLeido ? railLeido.eq(F(5, 4)) : frames.some((f) => '72469'.includes(f[1]))) o.rail = [5, 4];
    if (med.length === 2 && (med[0].d === 1 || fuego) && med[0].cmp(8) > 0 && med[1].cmp(40) > 0) {
      o.core = [med[0].d === 1 ? med[0].n : fracJSON(med[0]), fracJSON(med[1])];
      // el de fuego de las ADA de las fotos de prueba mide 2-3/16 menos que la puerta y 75-7/8 de largo (🟡): otra medida, con duda
      const deFuego = w && F(pulgadas(w)).sub(F(35, 16));
      if (fuego && deFuego && (!med[0].eq(deFuego) || (h === '6/8' && !med[1].eq(F(607, 8))))) {
        duda('core', med.map(inch).join('×'), `el core de fuego de una ${w} suele ser de ${inch(deFuego)}${h === '6/8' ? '×75-7/8' : ''}`);
      } else if (!fuego && esperado && med[0].d === 1 && med[0].n !== esperado) {
        duda('core', med[0].n, `el core de una ${w} suele ser de ${esperado}`);
      }
    } else if (fuego && w && h === '6/8') {
      // el de fuego que no se leyó entero: va el de las ADA de las fotos de prueba (33-13/16 × 75-7/8 en una 3/0), con duda
      o.core = [fracJSON(F(pulgadas(w)).sub(F(35, 16))), [607, 8]];
      duda('core', med.map(inch).join('×'), 'no se leyó bien la medida del core de fuego: revísala');
    } else if (esperado && h === '6/8' && !o.cut) {
      o.core = [esperado, [617, 8]];
      if (!(r && r.core.desc.w === w && r.core.desc.h === '6/8')) {
        duda('core', `${esperado}×77⅛`, r ? 'no se leyó la medida del core: va la normal' : 'no se leyó el core: va el normal de esta medida');
      }
    } else {
      duda('core', '', 'no se leyó el core sólido');
    }
  }
  for (const x of rs) for (const d of x.dudas) if (SE_IMPRIME(d, cortada && x.seq.v === o.seq)) dudas.push(d);
  const unicas = [...new Map(dudas.map((d) => [`${d.campo}|${d.leido}|${d.motivo}`, d])).values()];
  // sin número de card, el ticket sale con "?" (y su duda): en la hoja no puede decir "null"
  let ticket = modelo && w && doors ? [n || '?', doors, modelo, w, o] : null;
  if (!ticket) unicas.push({ campo: 'card', leido: n || '', motivo: 'faltan datos para armar el ticket' });
  if (ticket && !MODELS[modelo]) ticket = null;
  // lo que la hoja todavía no sabe condensar: sale sin ticket y con su duda
  const noSabe = [];
  if (familiaDe(modelo) === 'flat' && h === '8/0' && (modelo === 'BIRKDALE' || modelo === 'CRAFTSMAN')) {
    noSabe.push(`${NOMBRE(modelo)} 8/0: falta saber su MDF (P14)`);
  }
  for (const motivo of noSabe) unicas.push({ campo: 'card', leido: n || '', motivo });
  if (noSabe.length) ticket = null;
  const notas = [...new Set(rs.flatMap((x) => x.notas).concat(card.notas, code5 ? ['Code 5'] : []))].filter((x) => x !== 'Code ?');
  for (const x of rs) if (x.prefit.length) notas.push(`PREF ${x.prefit.join(' ')}`);
  return { n, ticket, dudas: unicas, notas: [...new Set(notas)], hojas: card.hojas, seqs: resumen() };
}

// ─────────────────────────────────────────────────────────────── el día

/** el grupo-prensa sin la parte: "0390" */
const grupo4 = (rs) => ((rs.find((x) => x.grupo.v) || {}).grupo?.v || '').slice(0, 4) || null;

/**
 * Las letras del frame code que ni la hoja ni sus componentes dicen se toman de los cards de al lado en el mazo,
 * si son del mismo grupo-prensa y todos dicen lo mismo en esa letra. Siempre con duda.
 */
function frameDeVecinos(resueltos) {
  resueltos.forEach(({ rs }, i) => {
    const g = grupo4(rs);
    const vecinos = [resueltos[i - 1], resueltos[i + 1]].filter((v) => v && g && grupo4(v.rs) === g);
    for (const x of rs) {
      if (!x.frame.v.includes('?') || !vecinos.length) continue;
      const suyos = vecinos.flatMap((v) => v.rs.map((y) => y.frame.v));
      const nuevo = [...x.frame.v].map((c, k) => {
        if (c !== '?') return c;
        const letras = new Set(suyos.map((f) => f[k]));
        return letras.size === 1 && !letras.has('?') ? [...letras][0] : '?';
      }).join('');
      if (nuevo === x.frame.v) continue;
      const ks = [...nuevo].map((c, k) => (c !== x.frame.v[k] ? k + 1 : 0)).filter(Boolean);
      x.frame.notas.vecinos = { ks, de: vecinos.map((v) => v.card.id).join(' y ') };
      x.frame.notas.faltan = x.frame.notas.faltan.filter((k) => !ks.includes(k));
      x.frame.v = nuevo;
    }
  });
}

/**
 * El sello "Code 5" (P90) corrige el frame code de toda una secuencia, así que va en todos sus cards; pero el OCR no
 * siempre lo lee ("Code F, BAY;", o nada en una foto borrosa). Leído en un card, vale para los cards que tienen su
 * mismo Seq# y su mismo frame code.
 */
function code5PorSecuencia(resueltos) {
  const clave = (x) => (x.seq.v && !x.frame.v.includes('?') ? `${x.seq.v}|${x.frame.v}` : null);
  const con = new Set();
  for (const { card, rs } of resueltos) {
    if ([...card.notas, ...rs.flatMap((x) => x.notas)].includes('Code 5')) for (const x of rs) if (clave(x)) con.add(clave(x));
  }
  for (const { card, rs } of resueltos) if (rs.some((x) => con.has(clave(x)))) card.code5 = true;
}

/**
 * Los códigos de barra se leen como texto. Un batch que sale en una sola hoja y está a uno o dos dígitos de otro del
 * día se leyó mal, y con él puede estar mal el resto del código (con un dígito cambiado, el batch da otra fecha y
 * puede traer otro grupo-prensa). Ese código vale menos en los votos.
 */
function barrasDudosas(hojas) {
  const cuenta = new Map();
  for (const h of hojas) {
    for (const b of new Set([h.batch, h.barras.grupo?.batch, h.barras.seq?.batch].filter(Boolean))) cuenta.set(b, (cuenta.get(b) || 0) + 1);
  }
  const comunes = [...cuenta].filter(([, n]) => n >= 2).map(([b]) => b);
  // el batch es la fecha del ticket (010526 = 01/05/26): uno que no es fecha (un mes 14) se leyó mal
  const fecha = (b) => /^(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d\d$/.test(b || '');
  for (const h of hojas) {
    let cambio = false;
    for (const x of [h.barras.grupo, h.barras.seq]) {
      // un batch que sale una sola vez y se parece al de otras hojas: el OCR cambió uno o dos dígitos
      if (x && !x.dudosa && (!fecha(x.batch) || (!comunes.includes(x.batch) && comunes.some((b) => distancia(b, x.batch) <= 2)))) {
        x.dudosa = true;
        cambio = true;
      }
    }
    if (cambio && h.bloques.length) Object.assign(h.bloques[0], barrasDe(h));
  }
}

/** con menos cajas de texto que esto, la foto no se pudo leer (una hoja de ticket da 40 o más; una borrosa, casi nada) */
const POCAS_CAJAS = 15;

/** lo que dice una hoja, sin lo que cambia de una foto a otra: dos fotos de la misma hoja dan lo mismo */
const firma = (h) => JSON.stringify([
  h.bloques.map((b) => [b.puerta && [b.puerta.modelo, b.puerta.w, b.puerta.h], b.comps.map((c) => [c.tipo || c.gen, c.qty])]),
  h.previo.map((c) => [c.tipo || c.gen, c.qty]),
]);

/**
 * Lee las fotos del día, en el orden del mazo, y arma los tickets.
 * @param {Array<{renglones?: object[], cajas?: object[], ancho: number, alto: number}>} fotos lo que dio el OCR de cada foto
 * @returns {{tickets: Array, cards: Array, avisos: Array<{foto: number, motivo: string}>}}
 *   tickets: los que el motor puede condensar · cards: cada card con su ticket (o null), dudas, notas, hojas y
 *   secuencias · avisos: fotos que no son ticket o que se repiten
 */
export function armarDia(fotos) {
  const avisos = [];
  const cards = [];
  // lo que sigue a SKIN, CORE… en los genéricos es igual en todos los tickets: se aprende de todas las fotos juntas
  const cola = colaDeGenericos(fotos.flatMap((f) => (f.renglones || f.cajas || []).map((b) => limpiar(b.t).toUpperCase())));
  const hojas = fotos.map((f) => leerHoja(f, cola));
  barrasDudosas(hojas.filter((h) => h.esTicket));
  fotos.forEach((f, i) => {
    const h = hojas[i];
    // una hoja de ticket de la que no se sacó nada que sirva (ni etiqueta, ni renglón de la puerta, ni componentes)
    const vacia = h.esTicket && !h.etiqueta && !h.card && !h.bloques.length && !h.previo.some((c) => c.tipo || c.gen);
    if (!h.esTicket || vacia) {
      // casi nada de texto: la foto salió borrosa o movida (una hoja que no es ticket sí trae texto)
      const pocas = (f.renglones || f.cajas || []).length < POCAS_CAJAS;
      const borrosa = f.nitidez != null && f.nitidez < LIMITES.nitidez;
      avisos.push({
        foto: i,
        motivo: borrosa ? 'salió borrosa y no se pudo leer: tómala otra vez'
          : pocas || vacia ? 'no se pudo leer: ¿salió borrosa o movida? Tómala otra vez' : 'no parece una hoja de ticket',
      });
      return;
    }
    const id = h.etiqueta ? h.etiqueta.n : conLinea(h.card, h.tipo);
    const primera = Boolean(h.barras.grupo || h.barras.seq || h.barras.out);   // la primera hoja de un card los trae
    const prev = cards[cards.length - 1];
    // de qué card es: el de la hoja anterior si es el mismo número (sin número: si no es la primera hoja de un
    // card); o uno de antes con el mismo número, si es una hoja de en medio que quedó fuera de orden
    let card = null;
    if (prev && (id && prev.id ? id === prev.id : !primera)) card = prev;
    else if (id && !primera) card = cards.find((c) => c.id === id) || null;
    // la misma hoja dos veces: los mismos códigos de barra, o lo mismo leído
    const s0 = h.barras.seq && h.barras.seq.seq;
    const fh = firma(h);
    if (card && ((s0 && card.seqsBarra.includes(s0)) || ((h.bloques.length || h.previo.length) && card.firmas.includes(fh)))) {
      avisos.push({ foto: i, motivo: `foto repetida del card ${card.id}` });
      return;
    }
    // otra primera hoja (la de los códigos de barra) con la misma etiqueta: es otro ticket. Los naranjas de un día
    // llevan todos la misma (1-sb:fecha)
    if (card && primera && card.barras.some(Boolean)) card = null;
    if (card && card !== prev) card.desorden = true;
    if (!card) {
      card = {
        id, etiqueta: h.etiqueta ? h.etiqueta.n : null, tipo: h.etiqueta ? h.etiqueta.tipo : null, card: h.card,
        linea: h.tipo, hojas: [], barras: [], firmas: [], bloques: [], notas: [], seqsBarra: [], borrosas: [],
      };
      cards.push(card);
    }
    card.hojas.push(i);
    if (f.nitidez != null && f.nitidez < LIMITES.nitidez) card.borrosas.push(i);
    if (!card.linea && h.tipo) card.linea = h.tipo;
    card.barras.push(primera);
    card.firmas.push(fh);
    if (h.barras.seq) card.seqsBarra.push(h.barras.seq.seq);
    if (!card.id && id) card.id = id;
    if (!card.etiqueta && h.etiqueta) [card.etiqueta, card.tipo] = [h.etiqueta.n, h.etiqueta.tipo];
    if (!card.card && h.card) card.card = h.card;
    card.notas.push(...h.notas);
    const conComps = h.previo.some((c) => c.tipo || c.gen);
    if (conComps && card.bloques.length) {
      // lo que va antes de la primera secuencia de la hoja sigue la secuencia de la hoja anterior
      card.bloques[card.bloques.length - 1].comps.push(...h.previo);
    } else if (conComps && !h.bloques.length) {
      // primera hoja del card sin el renglón de la puerta legible: la secuencia sale de sus componentes
      card.bloques.push({
        puerta: null, qty: null, real: null, notas: [], comps: h.previo, out: h.barras.out || null, ...barrasDe(h),
        grupos: [...h.cabecera.grupos, ...(h.barras.grupo ? [h.barras.grupo.grupo] : [])],
        seqs: h.cabecera.seqs, parents: h.cabecera.parents,
      });
    }
    card.bloques.push(...h.bloques);
  });
  const resueltos = cards.map((card) => ({ card, rs: card.bloques.map(resolverBloque) }));
  frameDeVecinos(resueltos);
  code5PorSecuencia(resueltos);
  const partes = resueltos.flatMap(partirPorModelo);
  const armados = partes.map(({ card, rs }) => armarCard(card, rs));
  armados.forEach((c, k) => {
    const duda = (motivo) => c.dudas.push({ campo: 'card', leido: c.n || '', motivo });
    const card = partes[k].card;
    c.linea = card.linea || null;                       // F, L8, L7… (para el encabezado de la hoja)
    // los naranjas (1-sb:fecha) comparten etiqueta: son tickets distintos mientras no compartan un Seq#. Las dos
    // partes de un card con dos modelos son el mismo card
    const mismaSeq = (x) => x.seqs.some((s) => s.seq && c.seqs.some((t) => t.seq === s.seq));
    // un card que solo sale de fotos borrosas no cuenta contra el de las fotos buenas: él lleva sus dudas
    const soloBorrosas = (x) => x.borrosas.length === x.hojas.length;
    const otros = armados.filter((x, j) => j !== k && x.n === c.n && partes[j].card.hojas !== card.hojas && !soloBorrosas(partes[j].card));
    if (!c.n) duda('sin número de card');
    else if (otros.length && (card.tipo !== 'sb' || otros.some(mismaSeq))) duda(`el card ${c.n} sale más de una vez: ¿una hoja fuera de orden?`);
    // una foto borrosa se lee, pero lo que dio puede estar mal: se revisa todo el card
    for (const i of card.borrosas) duda(`la foto ${i + 1} salió borrosa: revisa lo que se leyó de ella o tómala otra vez`);
    const { barras, desorden } = card;
    if (desorden) duda('una de sus hojas estaba fuera de orden en el mazo: revisa que sea de este card');
    if (!barras[0]) {
      duda(barras.some(Boolean) ? 'sus hojas no van en orden: la de los códigos de barra va primero'
        : 'su primera hoja no trae códigos de barra: ¿es una hoja de en medio de otro card?');
    }
  });
  // lo último: que el motor pueda armar cada ticket. Si no, sale sin ticket y con su duda
  for (const c of armados) {
    if (!c.ticket) continue;
    try {
      ticketDeJSON(c.ticket);
    } catch (e) {
      c.ticket = null;
      c.dudas.push({ campo: 'card', leido: c.n || '', motivo: `el motor no lo pudo armar (${e.message}): revisa sus datos` });
    }
  }
  return { tickets: armados.filter((c) => c.ticket).map((c) => c.ticket), cards: armados, avisos };
}
