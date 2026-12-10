// El condensado (PLAN §5): el layout A del v7, en HTML listo para imprimir en tamaño carta.
// Es la parte de dibujo de condensado/generar.py, función por función, con los mismos nombres.
import { inch } from './fracciones.js';
import { HAND_FOAM, SHORT, foamParts } from './catalogo.js';
import { CSS, FLOW_JS, SPRITE } from './recursos.js';

const CB = '<span class="cb"></span>';
const SAMPLE_TAG = ' <span class="badge">NOT REAL TICKETS</span>';

const ic = (name, cls = '') => `<svg class="i ${cls}"><use href="#${name}"/></svg>`;
const pic = (name) => `<svg class="pic"><use href="#${name}"/></svg>`;
const hb = (h, icon = '') => `<span class="hb">${icon ? ic(icon) : ''}${h}</span>`;
const badge = (text, inv = false) => `<span class="badge${inv ? ' inv' : ''}">${text}</span>`;
const plural = (n, word) => `${n} ${word}` + (n === 1 ? '' : 's');
const ftag = (c, kind = 'use') => `<span class="ft ${kind}">${c}</span>`;
const isDigits = (s) => /^[0-9]+$/.test(s);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

/** escapa como html.escape(s, quote=True) de Python */
function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
}

/** un decimal como lo escribe Python con str(): 2.0 → "2.0" */
function pyf(x) {
  return Number.isInteger(x) ? `${x}.0` : String(x);
}

/** como f'{x:.2f}' de Python: en un empate exacto redondea al par (JavaScript redondea hacia arriba) */
function fx(x, d) {
  const s = x.toFixed(d);
  const full = Math.abs(x).toFixed(d + 30);
  const tail = full.slice(full.indexOf('.') + 1 + d);
  if (!/^50*$/.test(tail)) return s;
  const down = full.slice(0, full.indexOf('.') + 1 + d);
  const last = parseInt(down[down.length - 1], 10);
  return last % 2 === 0 ? (x < 0 ? '-' : '') + down : s;
}

function flagAfter(doors) {
  if (doors === 0) return ' ' + badge('TIGHT', true);
  return doors <= SHORT ? ' ' + badge('SHORT') : '';
}

/** Tickets en el orden del mazo. Solo se juntan los que van seguidos y con número consecutivo:
 *  ['150', '151', '152', '160', '1MC'] → '150–152 · 160 · 1MC' */
export function tlist(labels, sep = ' · ', wrap = true) {
  labels = [...labels];
  let out = [];
  for (let i = 0; i < labels.length;) {
    let j = i;
    while (j + 1 < labels.length && isDigits(labels[j]) && isDigits(labels[j + 1])
      && parseInt(labels[j + 1], 10) === parseInt(labels[j], 10) + 1) j++;
    out.push(j > i ? `${labels[i]}–${labels[j]}` : labels[i]);
    i = j + 1;
  }
  if (wrap) {
    out = out.map((x) => `<span class="sg">${x}</span>`);
    sep = sep.replace(' ·', ' ·').replace(' ,', ',');
  }
  return out.join(sep);
}

/** de un ticket a otro, en el orden del mazo (no es un rango de números) */
const thru = (a, b) => (a === b ? a : `${a} to ${b}`);
const consecutive = (labels) => labels.every(isDigits)
  && labels.slice(1).every((b, k) => parseInt(b, 10) === parseInt(labels[k], 10) + 1);

// ═══════════════════════════════════════════════════════ encabezado y avisos
function reasons(d) {
  const parts = [
    plural(d.nChanges, 'skin change'),
    d.nSwaps ? plural(d.nSwaps, 'cart swap') + (d.nTight ? ` (${d.nTight} tight)` : '') : 'no cart swaps',
    d.zones.length ? plural(d.zones.length, 'critical zone') : 'no critical zones',
  ];
  return parts.join(' · ');
}

function title(d) {
  const labs = d.ts.map((t) => t.n);
  return consecutive(labs) ? `TICKETS ${labs[0]}–${labs[labs.length - 1]}` : `${labs.length} TICKETS`;
}

function header(d) {
  const sub = [`${sum(d.ts.map((t) => t.doors))} doors`, plural(d.runs.length, 'run')];
  let gauge = '';
  for (let k = 0; k < 10; k++) gauge += `<i class="${k < d.score ? 'on' : ''}"></i>`;
  return `<header class="top">
 <div><div class="idl">${d.line}${d.sample ? SAMPLE_TAG : ''}</div><div class="idr">${title(d)}</div><div class="ids">${sub.join(' · ')}</div></div>
 <div class="diff"><div class="diff-label">DIFFICULTY</div>
  <div class="diff-row"><span class="diff-n">${d.score}</span><span class="diff-of">/10</span><span class="gauge">${gauge}</span><span class="diff-word">${d.word}</span></div>
  <div class="diff-why">${reasons(d)}</div></div>
</header>`;
}

function headerCont(d) {
  return `<header class="top slim">
 <div><div class="idl">${d.line}${d.sample ? SAMPLE_TAG : ''}</div><div class="idr sm">${title(d)} <span class="mute">· continued</span></div></div>
 <div class="diff"><div class="diff-label">SHEET 2 OF 2</div></div>
</header>`;
}

/** solo lo que se puede hacer mal: alto que no es 6/8, cortadas, fillers y zonas críticas */
function watch(d) {
  const chips = [];
  for (const h of ['7/0', '8/0']) {
    const ts = d.ts.filter((t) => t.h === h && !t.cut).map((t) => t.n);
    if (ts.length) chips.push(`${hb(h)}<b>${tlist(ts, ', ')}</b>`);
  }
  for (const r of d.runs) {
    if (r.t0.cut) {
      chips.push(`${hb(r.t0.cut, 'i-scissors')}<b>${tlist(r.labels, ', ')}</b> <span class="mute">· Seq# ${r.t0.seq}</span>`);
    }
  }
  const fills = new Map();                       // un aviso por medida de filler, ticket por ticket (ronda 8)
  for (const t of d.ts) {
    if (!t.filler) continue;
    const key = `${t.filler[0].key()}|${t.filler[1]}`;
    if (!fills.has(key)) fills.set(key, [t.filler, []]);
    fills.get(key)[1].push(t.n);
  }
  for (const [[f, ok], labs] of fills.values()) {
    chips.push(`${badge('FILLER ' + inch(f) + '"' + (ok ? '' : ' ?'))}<b>${tlist(labs, ', ')}</b>`);
  }
  if (d.zones.length) {
    chips.push(`${ic('i-warn')}critical zones <b>${d.zones.map((z) => thru(z.a, z.b)).join(' · ')}</b>`);
  }
  let body = chips.map((c) => `<span class="w">${c}</span>`).join('');
  // §6.5: lo que el lector leyó con dudas va primero; el detalle, en CHECK (hoja 2)
  const fuera = d.revisar.filter((e) => !e.enHoja).map((e) => esc(e.n));
  const dudosos = d.revisar.filter((e) => e.enHoja).map((e) => esc(e.n));
  if (fuera.length) body = `<span class="w ww">${ic('i-warn')}not on sheet <b>${fuera.join(', ')}</b> <span class="mute">· see CHECK</span></span>` + body;
  if (dudosos.length) body = `<span class="w ww">${ic('i-warn')}check <b>${dudosos.join(', ')}</b> <span class="mute">· see CHECK</span></span>` + body;
  const clear = [
    ['all 6/8', !d.ts.some((t) => t.h !== '6/8')],
    ['no cut doors', !d.ts.some((t) => t.cut)],
    ['no fillers', !d.ts.some((t) => t.filler)],
  ].filter(([, on]) => on).map(([x]) => x);
  if (clear.length) body += `<span class="w ok">${ic('i-check')}${clear.join(' · ')}</span>`;
  return `<div class="bh">${ic('i-warn')}WATCH OUT</div><div class="wc">${body}</div>`;
}

/** lo que ya está en grading al empezar la hoja 2 (lo escribe el script de reparto) */
function carry(d, r) {
  const parts = [];
  if (r.fBefore.length) parts.push('foam ' + r.fBefore.map((c) => ftag(c)).join(' '));
  const m = [];
  for (const kind of ['REG', 'MAD']) {
    const gs = d.groups.filter((g) => g.kind === kind);
    let g = gs.find((x) => x.i0 < r.i0 && r.i0 <= x.i1);
    if (g) {
      m.push(`<b>${g.name}</b>`);
      continue;
    }
    g = gs.find((x) => x.i0 >= r.i0);
    if (g) m.push(`<b>${g.name}</b> before ${d.ts[g.i0].n}`);
  }
  if (m.length) parts.push('MDF ' + m.join(' · '));
  return parts.length ? 'In place: ' + parts.join(' · ') : '';
}

// ═══════════════════════════════════════════════════════ celdas de la tabla
function cTickets(r) {
  const plain = tlist(r.labels, ' · ', false);
  const dq = r.ts.some((t) => t.duda) ? `<span class="dq">${ic('i-warn')}</span>` : '';   // §6.5: revisar en el ticket
  return `<td class="tk${plain.length <= 9 ? ' big' : ''}">${tlist(r.labels)}${dq}</td>`;
}

/** dibujo, modelo, ancho × alto; abajo, en gris y chiquito, los frame codes del tramo */
function cDoor(r, p) {
  const t = r.t0;
  const q = p ? p.t0 : null;
  const sameM = q !== null && q.model === t.model;
  const sameW = sameM && q.w === t.w;
  const name = `<span class="${sameM ? 'same' : ''}"><b>${t.m.name.toUpperCase()}</b></span>`;
  const w = `<span class="${sameW ? 'same' : ''}"><b>${t.w}</b></span>`;
  const hh = t.cut ? hb(t.cut, 'i-scissors') : t.h !== '6/8' ? hb(t.h) : '<span class="dim">6/8</span>';
  const size = t.m.name.length >= 12 ? ' xl' : t.m.name.length >= 9 ? ' lg' : '';
  const frames = [...new Set(r.ts.flatMap((x) => x.frames))];
  const tags = [[badge('REMAKE', true), t.remake], [badge('MONO', true), t.mono], [badge('BIFOLD', true), t.bifold],
    [badge('ADA', true), t.ada], [badge('MOLDED', true), t.conm]].filter(([, on]) => on).map(([x]) => ' ' + x).join('');
  return `<td><span class="cell${size}">${pic(t.m.pic)}${name} ${w} × ${hh}</span>`
    + `<span class="sub fc">${frames.join(' · ')}${tags}</span></td>`;
}

/** nombre y medida de la piel. Si viene cortada, el lado cortado lleva la medida final en una etiqueta con la
 *  tijera: "Coventry 18×[✂ 79¾]"; puede ser el ancho, el largo o los dos (ronda 9) */
function skinLabel(t) {
  if (!(t.skinCut.size && t.skinDim)) return t.skin;
  const sp = t.skin.lastIndexOf(' ');
  const name = t.skin.slice(0, sp);
  let [w, h] = t.skin.slice(sp + 1).split('×');
  const cut = (x) => `<span class="hb sk">${ic('i-scissors')}${inch(x)}</span>`;
  if (t.skinCut.has('L') || t.skinCut.has('R')) w = cut(t.skinDim[0]);
  if (t.skinCut.has('T') || t.skinCut.has('B')) h = cut(t.skinDim[1]);
  return `${name} ${w}×${h}`;
}

function cSkins(d, r) {
  const t = r.t0;
  if (!t.bringsSkin) return '<td><span class="dim">—</span></td>';
  const first = !d.runs.slice(0, r.idx).some((x) => x.t0.bringsSkin);
  const same = !t.change && !first;
  const size = t.skin.length >= 17 ? ' xl' : t.skin.length >= 15 ? ' lg' : '';
  let s = `<span class="cell${size}"><span class="${same ? 'same' : ''}"><b>${skinLabel(t)}</b></span></span>`;
  const subs = [];
  if (r.hand.length) {                           // ronda 8: cuántas pieles (2 por puerta)
    const hand = r.ts.filter((x) => x.hand);
    const who = hand.length === r.ts.length ? '' : ` <span class="mute">· ticket ${tlist(r.hand, ', ')}</span>`;
    subs.push(`<b>by hand</b> ×<b>${2 * sum(hand.map((x) => x.doors))}</b>${who}`);
  }
  if (t.cut) subs.push(t.skinDim ? `Seq# ${t.seq}` : `<b>cut</b> · Seq# ${t.seq}`);   // ronda 9
  if (subs.length) s += `<span class="sub ink">${subs.join(' · ')}</span>`;
  return `<td>${s}</td>`;
}

/** lo que dice la columna Foam en cada renglón (rondas 7 y 8). Cada cambio va en el renglón donde ya se puede
 *  hacer; si el carrito nuevo se usa en ese mismo renglón, va en una sola línea: VIEJO → [NUEVO]. Un tramo de 10
 *  puertas o menos va a mano, salvo que su carrito ya esté ahí o llegue en ese mismo renglón. Si el carrito que ya
 *  está sale en ese mismo renglón, el tramo va a mano: así el cambio tiene el tiempo que dice. */
function foamView(d) {
  const at = new Map();
  for (const e of d.events) {
    const { a, b } = e;
    const ri = e.out === null ? 0 : a + 1 <= b - 1 ? d.ts[a + 1].run.idx : d.ts[b].run.idx;
    if (!at.has(ri)) at.set(ri, []);
    at.get(ri).push(e);
  }
  const cur = [...d.startSlots, ...new Array(2 - d.startSlots.length).fill(null)];
  for (const e of d.events) if (e.out === null) cur[e.slot - 1] = e.inn;   // lugar vacío: se trae desde el principio
  let prev = new Set();
  for (const r of d.runs) {
    const t = r.t0;
    let evs = (at.get(r.idx) || []).filter((e) => e.out !== null);
    r.fBefore = cur.filter(Boolean);              // lo que hay en grading al empezar el tramo
    const leaving = new Set(evs.map((x) => x.out));
    const use = [];
    const hand = [];
    const arr = new Map();
    for (const c of t.carts) {
      const e = evs.find((x) => x.inn === c);
      if (e) {                                    // llega en este renglón y se usa aquí mismo
        arr.set(c, e);
        evs = evs.filter((x) => x !== e);
        use.push(c);
      } else if (r.fBefore.includes(c) && !(r.handFoam && leaving.has(c))) {
        use.push(c);
      } else if (r.handFoam) {
        hand.push(c);
      } else {
        throw new Error(`${c} no está en su lugar en ${r.labels}`);
      }
    }
    if (r.idx === 0) {                            // lo que conviene traer desde el principio
      evs = r.fBefore.filter((c) => !use.includes(c)).map((c) => ({ out: null, inn: c, doors: null })).concat(evs);
    }
    r.fUse = use;
    r.fHand = hand;
    r.fArr = arr;
    r.fEvs = evs;
    r.fSame = new Set(use.filter((c) => prev.has(c) && !arr.has(c)));
    for (const e of at.get(r.idx) || []) {
      if (e.out !== null) {
        if (cur[e.slot - 1] !== e.out) throw new Error('carritos desordenados');
        cur[e.slot - 1] = e.inn;
      }
    }
    prev = new Set(use);
  }
}

function cFoam(d, r) {
  const t = r.t0;
  const lines = [];
  if (t.counted) {                               // Madison: sin carrito, contado; el total del tramo (ronda 8)
    lines.push(`<span class="fl"><b>MAD ${t.w}</b> <span class="mute">·</span> <b>${sum(r.ts.map((x) => x.counted))}</b></span>`);
  }
  const tags = r.fUse.filter((c) => !r.fArr.has(c)).map((c) => ftag(c, r.fSame.has(c) ? 'same' : 'use'));
  if (tags.length) lines.push(`<span class="fl">${tags.join('')}</span>`);
  for (const [c, e] of r.fArr) lines.push(`<span class="fl"><span class="old">${e.out}</span> → ${ftag(c)}${flagAfter(e.doors)}</span>`);
  if (r.fHand.length) {                          // ronda 8: cuántas piezas de cada una
    lines.push(`<span class="fl"><b>${r.fHand.join(' + ')}</b> by hand</span>`);
    const parts = [];
    for (const c of r.fHand) {
      const acc = new Map();
      for (const x of r.ts) for (const [lab, n] of foamParts(x).get(c) || []) acc.set(lab, (acc.get(lab) || 0) + n);
      parts.push(...acc);
    }
    lines.push('<span class="fq">' + parts.map(([lab, n]) => `<b>${n}</b>${lab ? ' ' + lab : ''}`).join(' · ') + '</span>');
  }
  for (const e of r.fEvs) {
    if (e.out === null) lines.push(`<span class="fa">+ <b>${e.inn}</b></span>`);
    else lines.push(`<span class="fa"><span class="old">${e.out}</span> → <b>${e.inn}</b>${flagAfter(e.doors)}</span>`);
  }
  if (!lines.length) return '<td class="fm"><span class="dim">—</span></td>';
  return `<td class="fm">${lines.join('')}</td>`;
}

const mdfKinds = (d) => ['REG', 'MAD'].filter((k) => d.groups.some((g) => g.kind === k));

/** las piezas del tramo, una por línea: "10 top", "10 bot", "4 CRA"; una sola pieza: solo el número */
function mdfQty(parts) {
  if (!parts.length) return '';
  return '<span class="mq">' + parts.map(([lab, n]) => `<span class="mp"><b>${n}</b>${lab ? ' ' + lab : ''}</span>`).join('') + '</span>';
}

/** una columna por carrito (pump cart, Madison); cada carga es una caja con su nombre arriba */
function cMdf(d, r, kinds, before = false) {
  const out = [];
  for (const k of kinds) {
    const gs = d.groups.filter((g) => g.kind === k);
    if (before) {                                // renglón de zona crítica, justo antes del tramo r
      const g = gs.find((x) => x.r0 < r.idx && r.idx <= x.r1);
      out.push(g ? `<td class="mb" data-gn="${g.name}"></td>` : '<td class="mn"></td>');
      continue;
    }
    const g = gs.find((x) => x.r0 <= r.idx && r.idx <= x.r1);
    if (!g) {
      out.push('<td class="mn"></td>');
      continue;
    }
    const top = r.idx === g.r0;
    const bot = r.idx === g.r1;
    const cls = 'mb' + (top ? ' b0' : '') + (bot ? ' b1' : '');
    const lab = top ? `<span class="gl">${g.name}</span>` : '';
    out.push(`<td class="${cls}" data-gn="${g.name}">${lab}${mdfQty(r.mdfParts[k])}</td>`);
  }
  return out.join('');
}

/** core sólido (G y monolítica): una casilla por ticket, que es su pallet. Cada ticket con filler va en un
 *  recuadro con SU filler, en el orden del mazo (rondas 7 y 8). En flush, el core y su filler también juntos. */
function cCore(r) {
  const t = r.t0;
  const parts = [];
  const filler = ([size, ok], qty) => `<span class="ci">${CB}filler <b>${size}</b> ×<b>${qty}</b>${ok ? '' : ' <b>?</b>'}</span>`;
  if (t.pallet) {
    for (const x of r.ts) {
      const chip = `<span class="pk">${CB}${x.n}</span>`;
      parts.push(x.fill ? `<span class="cg">${chip}${filler(x.fill, x.doors)}</span>` : chip);
    }
  }
  for (const it of r.cl) {
    if (it.k === 'mdf') {
      const note = it.note ? ` <span class="mute">${it.note}</span>` : '';
      parts.push(`<span class="ci">${CB}insert <b>${it.size}</b> ×<b>${it.qty}</b>${note}</span>`);
    } else if (it.k === 'flush') {
      const th = it.th ? `${it.th} ` : '';
      const core = `<span class="ci">${CB}core ${th}<b>${it.size}</b> ×<b>${it.qty}</b></span>`;
      parts.push(it.fill ? `<span class="cg">${core}${filler(it.fill, it.qty)}</span>` : core);
    }
  }
  if (!parts.length) return '<td class="cl"><span class="dim">—</span></td>';
  return `<td class="cl"><div class="clx">${parts.join('')}</div></td>`;
}

const rowCls = (r) => [r.hi ? 'hi' : '', r.zone ? 'zone' : ''].filter(Boolean).join(' ');
const zoneText = (z) => `${ic('i-warn')}CRITICAL ZONE · ${z.changes} skin changes in ${z.tickets} tickets`;
const trOpen = (d, r, g) => `<tr class="${rowCls(r)}" data-g="${g}" data-carry="${esc(carry(d, r))}">`;

// ═══════════════════════════════════════════════════════ la tabla de tramos (layout A)
const FIXED = [['Tickets', 92], ['Doors', 34], ['Door', 130], ['Skins', 102], ['Foam', 144]];
const LANE = 44;
const TABLE_W = 740;

function thead(d) {
  const kinds = mdfKinds(d);
  const core = TABLE_W - sum(FIXED.map(([, w]) => w)) - LANE * kinds.length;
  const cg = FIXED.map(([, w]) => `<col style="width:${w}px">`).join('') + `<col style="width:${LANE}px">`.repeat(kinds.length);
  let th = FIXED.map(([n]) => `<th>${n}</th>`).join('');
  if (kinds.length) th += `<th colspan="${kinds.length}" class="mh">Grading MDF</th>`;
  return `<colgroup>${cg}<col style="width:${core}px"></colgroup><thead><tr>${th}<th>Core line</th></tr></thead>`;
}

function tableA(d, tid, withRows = true) {
  const kinds = mdfKinds(d);
  foamView(d);
  const rows = [];
  let prev = null;
  (withRows ? d.runs : []).forEach((r, g) => {
    if (r.zone && r.zone.ia === r.i0) {
      rows.push(`<tr class="zh" data-g="${g}"><td colspan="${FIXED.length}">${zoneText(r.zone)}</td>`
        + `${cMdf(d, r, kinds, true)}<td class="zc"></td></tr>`);
    }
    rows.push(trOpen(d, r, g) + cTickets(r) + `<td class="dn">${r.doors}</td>` + cDoor(r, prev)
      + cSkins(d, r) + cFoam(d, r) + cMdf(d, r, kinds) + cCore(r) + '</tr>');
    prev = r;
  });
  return `<table class="runs" id="${tid}">${thead(d)}<tbody>${rows.join('')}</tbody></table>`;
}

// ═══════════════════════════════════════════════════════ paneles
// Paneles de la puerta grande de la hoja 2, en una caja de 12 de ancho por 22 de alto (la 8/0, 26).
// La 8/0 de Monroe y Madison lleva arriba, punteado, el pequeño de Craftsman.
const PANELS = {
  'MONROE|false': [[2.0, 1.9, 8.0, 9.3, 'pn'], [2.0, 12.5, 8.0, 5.6, 'pn']],
  'MONROE|true': [[2.0, 1.9, 8.0, 3.9, 'px'], [2.0, 6.3, 8.0, 9.3, 'pn'], [2.0, 16.9, 8.0, 5.6, 'pn']],
  'MADISON|false': [[2.0, 1.9, 8.0, 17.2, 'pn']],
  'MADISON|true': [[2.0, 1.9, 8.0, 3.9, 'px'], [2.0, 6.3, 8.0, 16.8, 'pn']],
  'CRAFTSMAN|false': [[2.0, 1.85, 8.0, 4.15, 'pn'], [2.0, 7.2, 3.7, 11.9, 'pn'], [6.3, 7.2, 3.7, 11.9, 'pn']],
  'BIRKDALE|false': [0, 1, 2].map((k) => [2.0, 1.9 + k * 6.1, 8.0, 4.9, 'pn']),
  'CONMORE|false': [0, 1, 2, 3, 4].map((k) => [2.0, 1.2 + k * 4.05, 8.0, 3.3, 'pn']),
  'CONMORE|true': [0, 1, 2, 3, 4, 5].map((k) => [2.0, 1.2 + k * 4.05, 8.0, 3.3, 'pn']),
};

/** la puerta del modelo con el número de MDF que lleva cada panel (2 por ticket en cada panel) */
function doorIcon(model, h, n) {
  const tall = h === '8/0' && `${model}|true` in PANELS;
  const hh0 = tall ? 26 : 22;
  const s = String(n);
  const out = [`<rect x=".6" y=".6" width="10.8" height="${fx(hh0 - 1.2, 1)}" rx=".6" class="do"/>`];
  for (const [x, y, w, hh, cls] of PANELS[`${model}|${tall}`]) {
    const fs = Math.min(4.3, hh * 0.8, w / (0.56 * s.length + 0.3));
    out.push(`<rect x="${pyf(x)}" y="${fx(y, 2)}" width="${pyf(w)}" height="${fx(hh, 2)}" rx=".3" class="${cls}"/>`
      + `<text x="${fx(x + w / 2, 2)}" y="${fx(y + hh / 2 + fs * 0.36, 2)}" font-size="${fx(fs, 2)}">${s}</text>`);
  }
  return `<svg class="dr${tall ? ' tall' : ''}" viewBox="0 0 12 ${hh0}">${out.join('')}</svg>`;
}

function mdfLine(ln) {
  const [lab, , is80] = ln.lab;
  const t = ln.ts[0];
  const extra = is80 && (t.model === 'MONROE' || t.model === 'MADISON') ? `<div class="ex">+ CRA ${t.w}</div>` : '';
  return `<div class="ml"><span class="cb"></span>${doorIcon(t.model, t.h, 2 * ln.ts.length)}`
    + `<div class="mt"><div class="lab"><b>${lab}</b>${is80 ? ' ' + hb('8/0') : ''}</div>${extra}`
    + `<div class="tks">${tlist(ln.ts.map((x) => x.n))}</div></div></div>`;
}

/** guía de carga: un grupo por carga, lado a lado; cada renglón, la puerta con sus MDF por panel */
function mdfPanel(d) {
  const out = [`<div class="ph">${ic('i-mdf')}GRADING MDF · STACKING GUIDE</div>`,
    `<div class="loadnote">${ic('i-down')}<span><b>Load in this order.</b> The last line ends on top: `
    + 'it is the first ticket. The number in each panel is how many MDF go in that panel.</span></div>'];
  const cards = d.groups.map((g) => {
    const when = g.prev === null ? '' : ` · before ${d.ts[g.i0].n}`;
    return `<div class="mg"><div class="gh"><b>${g.name}</b><span class="mute">${g.where}${when}</span></div>`
      + '<div class="stackwrap"><div class="loadarrow"></div>'
      + `<div class="mls">${g.lines.map(mdfLine).join('')}</div></div></div>`;
  });
  const cols = Math.max(1, Math.min(4, cards.length));
  out.push(`<div class="mgrid" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${cards.join('')}</div>`);
  return out.join('\n');
}

function stilesPanel(d) {
  const rows = d.stiles.map(([[st, typ, hh], nums]) => {
    const bdg = hh !== '6/8' ? ` ${hb(hh)}` : '';
    const refs = nums.length <= 4 ? tlist(nums, ', ') : plural(nums.length, 'ticket');
    return `<div class="li">${ic('i-stile')}<b>ST ${st ? inch(st) : '?'} ${typ}</b>${bdg}<span class="r mute">${refs}</span></div>`;
  });
  return `<div class="ph">${ic('i-stile')}STILES TODAY</div><div class="list stl3">${rows.join('')}</div>`;
}

function legend() {
  return '<div class="legend">'
    + `<span>${ftag('MON 2/6')} foam cart in use</span>`
    + '<span><span class="old">A</span>&nbsp;→&nbsp;<b>B</b>&nbsp;swap A for B</span>'
    + '<span><b>+&nbsp;B</b>&nbsp;bring it too</span>'
    + `<span>${badge('TIGHT', true)} no time to swap</span>`
    + `<span>${badge('SHORT')} 20 doors or less</span>`
    + `<span><b>by hand</b>&nbsp;${HAND_FOAM} doors or less</span>`
    + '</div>';
}

const foot = (text, withLegend = true) => `<div class="foot">${withLegend ? legend() : '<span></span>'}<span>${text}</span></div>`;
const NOTES = `<div class="notes"><div class="ph">${ic('i-note')}NOTES</div><div class="lines">${'<i></i>'.repeat(40)}</div></div>`;
const runsH = (hint) => `<div class="sec-h">${ic('i-cards')}RUNS<span class="hint">· ${hint}</span></div>`;
const contBlock = (tbl) => `<div class="cont" style="display:none"><div class="sec-h">${ic('i-cards')}RUNS · CONTINUED`
  + `<span class="hint carry"></span></div>${tbl}</div>`;

// ═══════════════════════════════════════════════════════ hojas
function pages(d) {
  const p1 = `<section class="page" id="pA1">
${header(d)}
<div class="box watch">${watch(d)}</div>
${runsH('in deck order · gray = same as the line above')}
${tableA(d, 'runsA1')}
${foot('sheet 1 of 2')}
</section>`;
  const p2 = `<section class="page" id="pA2">
${headerCont(d)}
${contBlock(tableA(d, 'runsA2', false))}
<div class="panel">${mdfPanel(d)}</div>
<div class="panel wide">${stilesPanel(d)}</div>
${checkPanel(d)}${NOTES}
${foot('sheet 2 of 2', false)}
</section>`;
  return p1 + '\n' + p2;
}

// §6.5 (solo la app): lo que el lector leyó con dudas, card por card, para revisarlo en el ticket. Sin dudas no sale
// nada y la hoja queda idéntica al v7.
const CHECK_MAX = 30;
const CSS_CHECK = '.w.ww{white-space:normal;display:inline}.w.ww>.i{vertical-align:-3px}'
  + 'td.tk .dq{display:inline-block;margin-left:3px;vertical-align:-1px}td.tk .dq .i{width:12px;height:12px}'
  + '.check{flex:0 0 auto}.check .ph .hint{font-weight:500;letter-spacing:0;color:var(--mute);font-size:10px}'
  + '.check .cks{columns:2;column-gap:16px;font-size:10.5px;line-height:13.5px}'
  + '.check .ck{break-inside:avoid;padding:1px 0}.check .ck .badge{margin-left:0}';

function checkPanel(d) {
  if (!d.revisar.length) return '';
  const xs = d.revisar.length > CHECK_MAX ? d.revisar.slice(0, CHECK_MAX - 1) : d.revisar;
  const rows = xs.map((e) => `<div class="ck"><b>${esc(e.n)}</b> ${e.enHoja ? '' : `${badge('NOT ON SHEET', true)} `}`
    + `${esc(e.cosas.join(' · '))}</div>`);
  if (xs.length < d.revisar.length) rows.push(`<div class="ck"><b>+ ${d.revisar.length - xs.length} more cards</b> with doubts</div>`);
  return `<div class="panel check"><div class="ph">${ic('i-warn')}CHECK ON THE TICKET`
    + '<span class="hint">· read with doubts, or not read: check it on the ticket</span></div>'
    + `<div class="cks">${rows.join('')}</div></div>\n`;
}

/** el documento completo, listo para imprimir en carta; el script de reparto mueve a la hoja 2 lo que no quepa */
export function documento(d, titulo = 'Condensed sheet') {
  // en el mismo <style>: la app dibuja la hoja como imagen con ese CSS (js/imprimir.js)
  const extra = d.revisar.length || d.ts.some((t) => t.duda) ? CSS_CHECK : '';
  return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>' + titulo + '</title>'
    + `<style>${CSS}${extra}</style></head><body>${SPRITE}\n${pages(d)}\n${FLOW_JS}\n</body></html>\n`;
}
