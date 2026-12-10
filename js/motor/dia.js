// Reglas por ticket (PLAN §3.1) y el planificador del día (§4): tramos, cambios de piel, zonas críticas,
// carritos de foam, guía de carga del MDF, línea de cores, estilos y dificultad. Es condensado/generar.py
// pasado a JavaScript, renglón por renglón; la prueba compara el HTML que sale de aquí con el v7.
import { F, Frac, inch } from './fracciones.js';
import {
  RAIL, RAILS, STILE, STILE_TYPE, MAX_STACK, MIN_STACK, SMALL_TICKET, HAND_FOAM, ZONE_WIN, ZONE_CHANGES,
  MAD_INSERT_W, MAD_INSERT_H, MON80_INSERT_H, MODELS, PIECES_PER, FIRE, PUSH, REMAKE_FIRST, REMAKE_EVERY,
  mdfParts, ftin, wclass,
} from './catalogo.js';

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

export class Ticket {
  /**
   * @param {string|number} n   número del ticket (= el del pallet): '233', '1MC'
   * @param {number} doors
   * @param {string} model     'MONROE', 'MADISON'… (catalogo.MODELS)
   * @param {string} w         ancho: '2/8'
   * @param {object} [o]
   * @param {string} [o.h]          alto nominal: '6/8', '7/0', '8/0'
   * @param {string[]} [o.frames]   frame codes: ['G50J50']
   * @param {[number, Frac]} [o.core]  ancho del core y largo: [30, CORE68]
   * @param {string} [o.cut]        medida de la puerta cortada: '6/6'
   * @param {string} [o.seq]        Seq# de la piel cortada
   * @param {string} [o.skin]       nombre y medida de la piel si no es la normal: 'Coventry 18×80'
   * @param {Frac} [o.stile]        largo del estilo si no es el normal
   * @param {[Frac, Frac]} [o.skinDim]  medida final de la piel cortada (DimInst): [18⅜, 79¾]
   * @param {string} [o.skinCut]    lados cortados: 'L', 'R', 'T', 'B' (ronda 9)
   * @param {Frac} [o.rail]         ancho de cada rail si no es 1-1/8 (las 7/4 y las de fuego: 1-1/4, P93)
   * @param {boolean} [o.bifold]    bifold (P81, P86)    · [o.ada] ADA (P87)    · [o.remake] naranja (P85, P89)
   * @param {boolean} [o.mismo]     comparte la prensa y el ticket con el anterior: un card con dos modelos (P88)
   * @param {boolean} [o.duda]      el lector tiene dudas de este ticket: sale ⚠ junto a su número (§6.5; solo la app)
   */
  constructor(n, doors, model, w, o = {}) {
    const { h = '6/8', frames = ['J50F52'], core = null, cut = null, seq = null, skin = null, stile = null,
      skinDim = null, skinCut = '', rail = null, bifold = false, ada = false, remake = false, mismo = false,
      duda = false } = o;
    this.n = String(n);
    this.doors = doors;
    this.model = model;
    this.w = w;
    this.h = h;
    this.frames = [...frames];
    this.core = core;
    this.cut = cut;
    this.seq = seq;
    // piel cortada (ronda 9): la medida final sale del DimInst de la piel ("SKIN=[18 3/8]x[79 3/4]") y los
    // cortes dicen qué lado cambia: LeftCut/RightCut el ancho, TopCut/BtmCut el largo; pueden ser los dos
    this.skinDim = skinDim;
    this.skinCut = new Set(skinCut);
    const m = this.m = MODELS[model];
    if (!m) throw new Error(`modelo desconocido: ${model}`);
    const f0 = this.frames[0];
    this.kind = f0[0];
    this.thick = parseInt(f0[1], 10);
    this.fam = m.fam;
    const flat = this.fam === 'flat';
    this.mono = flat && this.thick === 7;                                  // R3
    this.conm = model === 'CONMORE' && this.kind === 'M';                  // R17
    // P81/P86: la bifold lleva su marca y solo pide la piel y, si es sólida, su core (ni foam ni MDF).
    // P87: la ADA lleva su marca y por lo demás va como las otras. P85/P89: el remake (naranja) lleva su marca y
    // va donde lo pone ponerRemakes. P88: "mismo" = comparte la prensa y el ticket con el anterior
    this.bifold = Boolean(bifold);
    this.ada = Boolean(ada);
    this.remake = Boolean(remake);
    this.mismo = Boolean(mismo);
    this.duda = Boolean(duda);
    this.fire = FIRE.includes(f0[1]);                                      // el core de fuego ya es de flat panel
    this.rail = rail || RAIL;
    this.hshow = cut || h;
    const tag = (ada ? ' ADA' : '') + (bifold ? ' Bifold' : '');
    this.skin = skin || `${m.name}${tag} ${ftin(w)}×${ftin(this.hshow)}`;  // nombre y pulgadas
    this.bringsSkin = !this.mono;
    // R4 foam: carritos que pide y foam contado de la Madison
    this.carts = [];
    this.counted = 0;
    if (flat && !this.mono && !this.conm && !this.bifold) {
      if (model === 'MONROE') this.carts.push(`MON ${wclass('MM', w)}`);
      else if (model === 'CRAFTSMAN' || model === 'BIRKDALE') this.carts.push(`CRA ${wclass('CB', w)}`);
      else if (model === 'CONMORE') this.carts.push('CON');
      else if (model === 'MADISON') this.counted = doors - 1;
      if (h === '8/0' && (model === 'MONROE' || model === 'MADISON')) this.carts.push(`CRA ${wclass('CB', w)}`);
    }
    // R5 MDF de grading: lo de UNA pila (la otra lleva lo mismo)
    this.mdf = null;
    if (flat && !this.conm && !this.bifold) {
      let pcs = m.mdf;
      if (h === '8/0') pcs = model === 'CONMORE' ? 'D' : pcs + ((model === 'MONROE' || model === 'MADISON') ? 's' : '');
      this.mdf = pcs;
      this.mdfGroup = model === 'MADISON' ? 'MAD' : 'REG';
      this.mdfHigh = 2;                                                    // P51: todas ocupan 2
      this.mdfLabel = `${m.abbr} ${w}`;
      this.mdf80 = h === '8/0';
      this.mdfPieces = 2 * sum([...pcs].map((c) => PIECES_PER[c] ?? 1));
      this.mdfParts = mdfParts(model, w, h);                               // ronda 7: por pieza
    }
    // R8 insertos (el MDF que va a la línea de cores), con su medida
    this.ins = 0;
    this.insSize = '';
    this.insNote = '';
    if (this.bifold || this.fire) {
      // sin inserto (las ADA no lo traen)
    } else if (model === 'MADISON' && (this.kind === 'J' || (this.kind === 'G' && !this.mono))) {
      this.ins = doors;
      const wi = MAD_INSERT_W[w];
      this.insSize = wi && MAD_INSERT_H[h] ? `${inch(wi)}×${inch(MAD_INSERT_H[h])}` : 'see ticket';
      this.insNote = w === '1/6' ? 'cut' : '';
    } else if (model === 'MONROE' && h === '8/0' && 'JG'.includes(this.kind) && !this.mono) {
      this.ins = doors;
      this.insSize = MAD_INSERT_W[w] ? `${inch(MAD_INSERT_W[w])}×${inch(MON80_INSERT_H)}` : 'see ticket';
      this.insNote = '';
    }
    // R18 cores y R9 filler
    this.pallet = this.kind === 'G';
    this.flush = this.fam === 'flush' && this.kind === 'P';
    this.filler = null;
    this.gap = null;
    const st0 = stile || STILE[h];
    if ('GP'.includes(this.kind) && core && st0 && Object.hasOwn(RAILS, f0[4])) {  // P64: la flush sólida (P) también
      this.gap = st0.sub(this.rail.mul(RAILS[f0[4]])).sub(core[1]);
      if (this.gap.cmp(PUSH) >= 0) {                                       // P93: menos de 1", rails empujados
        this.filler = this.gap.sub(4).abs().cmp(F(1, 8)) <= 0 ? [F(4), true] : [this.gap, false];
      }
    }
    const cw = core ? (typeof core[0] === 'number' ? String(core[0]) : inch(core[0])) : '';   // el de fuego: 33-13/16
    this.fill = this.filler ? [`${cw}×${inch(this.filler[0])}`, this.filler[1]] : null;
    // R11 estilos del día
    const st = stile || STILE[h] || null;
    this.stiles = this.frames.map((f) => [st, STILE_TYPE[f[3]] ?? f[3], this.hshow]);
    this.change = false;
    this.hand = false;
  }

  /** lo que tiene que ser igual para ir en el mismo tramo. Ni el filler (ronda 8) ni el espesor (P70)
   *  separan tramos; en flat panel la 7/4 es monolítica, y eso sí separa (mono) */
  key() {
    return [this.model, this.w, this.h, this.cut, this.kind, this.mono, this.conm, this.skin, this.bifold, this.ada,
      this.remake];
  }
}

/** un ticket guardado como [número, puertas, modelo, ancho, opciones], con las fracciones como [n, d]. Así lo
 *  guarda la app en el teléfono y así vienen los días de prueba (pruebas/casos.json) */
export function ticketDeJSON([n, doors, model, w, o = {}]) {
  const x = { ...o };
  if (x.core) x.core = [Array.isArray(x.core[0]) ? F(...x.core[0]) : x.core[0], F(...x.core[1])];
  if (x.stile) x.stile = F(...x.stile);
  if (x.rail) x.rail = F(...x.rail);
  if (x.skinDim) x.skinDim = x.skinDim.map((p) => F(...p));
  return new Ticket(n, doors, model, w, x);
}

/**
 * P85/P89: los remakes (naranjas) van lo antes posible, pero separados, porque cada uno ocupa una prensa entera: el
 * primero después del primer ticket normal y luego uno cada REMAKE_EVERY tickets normales, en el orden en que vienen
 * en el mazo. Los que no caben van al final. Un ticket de dos modelos (mismo) no se parte.
 */
export function ponerRemakes(ts) {
  const gs = [];
  for (const t of ts) {
    if (t.mismo && gs.length) gs[gs.length - 1].push(t);
    else gs.push([t]);
  }
  const rem = gs.filter((g) => g[0].remake);
  if (!rem.length) return ts.slice();
  const out = [];
  let k = 0;
  let hechos = 0;
  for (const g of gs) {
    if (g[0].remake) continue;
    out.push(...g);
    hechos++;
    if (k < rem.length && hechos >= REMAKE_FIRST + k * REMAKE_EVERY) out.push(...rem[k++]);
  }
  for (const g of rem.slice(k)) out.push(...g);
  return out;
}

/** Tickets seguidos (en el orden del mazo) que piden exactamente lo mismo. */
export class Run {
  constructor(ts, i0) {
    this.ts = ts;
    this.t0 = ts[0];
    this.i0 = i0;
    this.i1 = i0 + ts.length - 1;
    this.labels = ts.map((t) => t.n);
    this.doors = sum(ts.map((x) => x.doors));
    this.ins = sum(ts.map((x) => x.ins));
    const t = this.t0;
    this.hi = Boolean(t.cut) || t.h !== '6/8';
    this.special = this.hi || ts.some((x) => x.filler) || t.mono || t.conm;
    this.zone = null;
    this.hand = [];
    this.cl = [];
  }
}

function permutations(xs) {                  // en el mismo orden que itertools.permutations
  if (xs.length <= 1) return [xs.slice()];
  const out = [];
  xs.forEach((x, i) => {
    for (const p of permutations(xs.slice(0, i).concat(xs.slice(i + 1)))) out.push([x, ...p]);
  });
  return out;
}

function cmpList(a, b) {                     // como comparar listas en Python
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return a.length - b.length;
}

export class Day {
  /**
   * @param {Ticket[]} tickets en el orden del mazo
   * @param {string} line lo que va arriba del título ("SAMPLE DAY")
   * @param {{sample?: boolean, revisar?: Array<{n: string, enHoja: boolean, cosas: string[]}>}} [o] sample: es la
   *   muestra (sale "NOT REAL TICKETS") · revisar: lo que el lector leyó con dudas, card por card (§6.5; solo la app)
   */
  constructor(tickets, line = '', o = {}) {
    if (!tickets.length) throw new Error('no hay tickets');
    tickets = ponerRemakes(tickets);
    this.ts = tickets;
    this.line = line;
    this.sample = Boolean(o.sample);
    this.revisar = o.revisar || [];
    tickets.forEach((t, i) => { t.i = i; });
    this.pre = [0];
    for (const t of tickets) this.pre.push(this.pre[this.pre.length - 1] + t.doors);
    this._changes();
    this.groups = this._mdf();                 // los grupos del MDF salen de los tickets, no de los tramos
    // un tramo nunca cruza una recarga del MDF
    const rkey = (t) => JSON.stringify([...t.key(), t.mdf ? [t.group.kind, t.group.n] : null]);
    this.runs = [];
    for (let k = 0, i = 0; k < tickets.length;) {
      let e = k;
      const key = rkey(tickets[k]);
      while (e + 1 < tickets.length && rkey(tickets[e + 1]) === key) e++;
      const r = new Run(tickets.slice(k, e + 1), i);
      r.idx = this.runs.length;
      for (const t of r.ts) t.run = r;
      this.runs.push(r);
      i += r.ts.length;
      k = e + 1;
    }
    for (const r of this.runs) {               // P60: con 10 puertas o menos el foam va a mano
      r.handFoam = r.t0.carts.length > 0 && r.doors <= HAND_FOAM;
      for (const t of r.ts) t.handFoam = r.handFoam;
    }
    this.zones = this._zones();
    this._carts();
    this._mdfRuns();
    this._coreline();
    this.stiles = this._stiles();
    this._score();
  }

  /** puertas de los tickets que hay entre los índices a y b (sin contar a ni b) */
  doors(a, b) {
    return b > a + 1 ? this.pre[b] - this.pre[a + 1] : 0;
  }

  // R12 cambio de piel = otro nombre o medida de piel (la monolítica no cuenta: no la traes)
  _changes() {
    let prev = null;
    for (const t of this.ts) {
      if (!t.bringsSkin) continue;
      const k = JSON.stringify([t.skin, t.cut]);
      t.change = prev !== null && k !== prev;
      prev = k;
    }
    this.nChanges = this.ts.filter((t) => t.change).length;
  }

  // §4.5 zonas críticas y R13 pieles a mano
  _zones() {
    const ts = this.ts;
    const n = ts.length;
    const chg = ts.map((t) => t.change);
    const hot = new Array(n).fill(false);
    for (let i = 0; i < Math.max(0, n - ZONE_WIN + 1); i++) {
      if (chg.slice(i, i + ZONE_WIN).filter(Boolean).length >= ZONE_CHANGES) hot.fill(true, i, i + ZONE_WIN);
    }
    const zones = [];
    for (let i = 0; i < n;) {
      if (!hot[i]) { i++; continue; }
      let j = i;
      while (j + 1 < n && hot[j + 1]) j++;
      const idx = [];
      for (let k = i; k <= j; k++) if (chg[k]) idx.push(k);
      const z = {
        a: ts[idx[0]].n, b: ts[idx[idx.length - 1]].n, ia: idx[0], ib: idx[idx.length - 1], changes: idx.length,
        tickets: idx[idx.length - 1] - idx[0] + 1, hand: idx.filter((k) => ts[k].doors <= SMALL_TICKET).map((k) => ts[k].n),
      };
      for (const k of idx) ts[k].hand = ts[k].doors <= SMALL_TICKET;
      zones.push(z);
      i = j + 1;
    }
    for (const r of this.runs) {
      r.hand = r.ts.filter((x) => x.hand).map((x) => x.n);
      r.zone = zones.find((z) => z.ia <= r.i0 && r.i0 <= z.ib) || null;
    }
    return zones;
  }

  // §4.1 carritos de foam: 2 lugares; mínimo de viajes y, a igualdad, cambios con más tiempo
  _carts() {
    const ts = this.ts;
    const n = ts.length;
    const need = ts.map((t) => new Set(t.handFoam ? [] : t.carts));
    const allc = [...new Set(need.flatMap((s) => [...s]))].sort();
    const LU = {};                               // último uso antes de i
    const NU = {};                               // siguiente uso desde i
    for (const c of allc) {
      LU[c] = new Array(n + 1).fill(-1);
      NU[c] = new Array(n + 1).fill(n);
      for (let i = 1; i <= n; i++) LU[c][i] = need[i - 1].has(c) ? i - 1 : LU[c][i - 1];
      for (let i = n - 1; i >= 0; i--) NU[c][i] = need[i].has(c) ? i : NU[c][i + 1];
    }
    const pen = (d) => (d === 0 ? 40 : d <= 10 ? 20 : d <= 25 ? 8 : 0);
    const trans = (s1, s2, i) => {
      const nw = s2.filter((c) => !s1.includes(c));
      const out = s1.filter((c) => !s2.includes(c));
      if (out.length !== Math.max(0, s1.length + nw.length - 2)) return null;   // solo sale si hace falta el lugar
      let best = null;
      const outs = [...out].sort();
      for (const perm of permutations([...nw].sort())) {
        const m = Math.min(outs.length, perm.length);
        const pairs = [];
        for (let k = 0; k < m; k++) pairs.push([outs[k], perm[k]]);
        const fills = perm.slice(outs.length);
        const p = sum(pairs.map(([o, c]) => pen(this.doors(LU[o][i], NU[c][i]))));
        if (best === null || p < best[0]) best = [p, pairs, fills];
      }
      return [100 * nw.length + best[0], best[1], best[2]];
    };
    const states = [[], ...allc.map((c) => [c])];
    for (let a = 0; a < allc.length; a++) for (let b = a + 1; b < allc.length; b++) states.push([allc[a], allc[b]]);
    const sk = (s) => s.join('\u0001');
    const covers = (s, req) => [...req].every((c) => s.includes(c));
    const dp = [];
    for (let i = 0; i < n; i++) dp.push(new Map());
    for (const s of states) if (covers(s, need[0])) dp[0].set(sk(s), { cost: 0, s, prev: null, tr: null });  // lo que traes al empezar no cuenta
    for (let i = 1; i < n; i++) {
      for (const s2 of states) {
        if (!covers(s2, need[i])) continue;
        let best = null;
        for (const v of dp[i - 1].values()) {
          const tr = trans(v.s, s2, i);
          if (tr && (best === null || v.cost + tr[0] < best.cost)) best = { cost: v.cost + tr[0], s: s2, prev: v.s, tr };
        }
        if (best) dp[i].set(sk(s2), best);
      }
    }
    let end = null;
    for (const v of dp[n - 1].values()) {
      if (end === null || v.cost < end.cost || (v.cost === end.cost && (v.s.length < end.s.length
        || (v.s.length === end.s.length && cmpList(v.s, end.s) < 0)))) end = v;
    }
    const path = [end.s];
    const trs = [];
    for (let i = n - 1; i > 0; i--) {
      const v = dp[i].get(sk(path[path.length - 1]));
      trs.push(v.tr);
      path.push(v.prev);
    }
    path.reverse();
    trs.reverse();
    const NUc = NU;
    const cur = [null, null];
    [...path[0]].sort().sort((a, b) => NUc[a][0] - NUc[b][0]).forEach((c, k) => { cur[k] = c; });
    this.startSlots = cur.filter(Boolean);
    this.events = [];
    this.slotAt = [];
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const [, pairs, fills] = trs[i - 1];
        for (const [o, c] of pairs) {
          const k = cur.indexOf(o);
          cur[k] = c;
          const a = LU[o][i];
          const b = NU[c][i];
          this.events.push({ slot: k + 1, out: o, inn: c, i, a, b, doors: this.doors(a, b) });
        }
        for (const c of fills) {
          const k = cur.indexOf(null);
          cur[k] = c;
          const b = NU[c][i];
          this.events.push({ slot: k + 1, out: null, inn: c, i, a: -1, b, doors: this.doors(-1, b) });
        }
      }
      const at = {};
      cur.forEach((c, k) => { if (c) at[c] = k + 1; });
      this.slotAt.push(at);
    }
    this.nSwaps = this.events.length;
    this.nTight = this.events.filter((e) => e.doors === 0).length;
  }

  // §4.2 guía de carga del MDF: grupos de hasta 34 de alto por pila; la Madison en su propio carrito
  _mdf() {
    const groups = [];
    for (const kind of ['REG', 'MAD']) {
      const idx = this.ts.filter((t) => t.mdf && t.mdfGroup === kind).map((t) => t.i);
      let k = 0;
      let num = 1;
      while (k < idx.length) {
        const cum = [];
        let e = k;
        const top = () => (cum.length ? cum[cum.length - 1] : 0);
        while (e < idx.length && top() + this.ts[idx[e]].mdfHigh <= MAX_STACK) {
          cum.push(top() + this.ts[idx[e]].mdfHigh);
          e++;
        }
        let end = e;
        if (e < idx.length) {                    // no cabe todo: se cierra donde quede más tiempo para recargar
          let best = null;
          for (let j = k; j < e; j++) {
            if (cum[j - k] >= MIN_STACK) {
              const sc = [this.doors(idx[j], idx[j + 1]), j];
              if (best === null || sc[0] > best[0] || (sc[0] === best[0] && sc[1] > best[1])) best = sc;
            }
          }
          if (best) end = best[1] + 1;
        }
        const ts = idx.slice(k, end).map((x) => this.ts[x]);
        groups.push({ kind, n: num, ts, high: sum(ts.map((t) => t.mdfHigh)), i0: ts[0].i, i1: ts[ts.length - 1].i });
        num++;
        k = end;
      }
    }
    const manyMad = groups.filter((g) => g.kind === 'MAD').length > 1;
    const last = {};
    for (const g of groups) {
      if (g.kind === 'REG') {
        g.name = `GROUP ${g.n}`;
        g.where = 'pump cart';
      } else {
        g.name = manyMad ? `MADISON ${g.n}` : 'MADISON';
        g.where = 'Madison cart';
      }
      g.prev = last[g.kind] || null;
      last[g.kind] = g;
      for (const t of g.ts) t.group = g;
      const lines = [];
      for (const t of g.ts) {
        const lab = [t.mdfLabel, t.mdf, t.mdf80];
        const prev = lines[lines.length - 1];
        if (prev && JSON.stringify(prev.lab) === JSON.stringify(lab)) prev.ts.push(t);
        else lines.push({ lab, ts: [t] });
      }
      lines.reverse();                           // orden de carga: el primer renglón va al fondo
      let h = 0;
      for (const ln of lines) {
        ln.high = sum(ln.ts.map((t) => t.mdfHigh));
        h += ln.high;
        ln.cum = h;
      }
      g.lines = lines;
    }
    this.mdfPieces = sum(this.ts.filter((t) => t.mdf).map((t) => t.mdfPieces));
    return groups;
  }

  /** la caja de cada grupo en la tabla: del tramo de su primer ticket al de su último */
  _mdfRuns() {
    for (const g of this.groups) {
      g.r0 = this.ts[g.i0].run.idx;
      g.r1 = this.ts[g.i1].run.idx;
    }
    for (const r of this.runs) {                 // ronda 7: por pieza ("10 top", "10 bot"), no el total
      r.mdfParts = {};
      for (const k of ['REG', 'MAD']) {
        const ts = r.ts.filter((t) => t.mdf && t.mdfGroup === k);
        r.mdfParts[k] = ts.length ? ts[0].mdfParts.map(([lab, n]) => [lab, n * ts.length]) : [];
      }
    }
  }

  // §4.3 línea de cores: el pallet de cada ticket de core sólido va como casilla con su número y, si lleva
  // filler, en un recuadro con el suyo. Aparte, el insert y el core de flush, con medida y cantidad
  _coreline() {
    for (const r of this.runs) {
      const t = r.t0;
      const items = [];
      if (r.ins) items.push({ k: 'mdf', size: t.insSize, qty: r.ins, note: t.insNote });
      if (t.flush) {                             // P63: solo la cantidad; un recuadro por core y su filler
        const mixed = new Set(r.ts.map((x) => x.thick)).size > 1;          // P70: si se mezclan 5/4 y 7/4
        for (const x of r.ts) {
          const size = x.core ? `${x.core[0]}×${inch(x.core[1])}` : '?';   // sin leer: sale con ?, no tumba la hoja
          const th = mixed ? `${x.thick}/4` : '';
          const last = items.length && items[items.length - 1].k === 'flush' ? items[items.length - 1] : null;
          if (last && last.size === size && last.th === th && JSON.stringify(last.fill) === JSON.stringify(x.fill)) {
            last.qty += x.doors;
          } else {
            items.push({ k: 'flush', size, th, qty: x.doors, fill: x.fill });
          }
        }
      }
      r.cl = items;
    }
  }

  _stiles() {
    const d = new Map();
    for (const t of this.ts) {
      for (const s of t.stiles) {
        const key = `${s[0] ? s[0].key() : '-'}|${s[1]}|${s[2]}`;
        if (!d.has(key)) d.set(key, [s, []]);
        const nums = d.get(key)[1];
        if (!nums.includes(t.n)) nums.push(t.n);
      }
    }
    const first = (nums) => Math.min(...nums.map((x) => this.index(x)));
    return [...d.values()].sort((a, b) => first(a[1]) - first(b[1]));
  }

  index(label) {
    return this.ts.find((t) => t.n === label).i;
  }

  /** ventana para recargar el grupo g: [último ticket del grupo anterior, primero de g, puertas] */
  reload(g) {
    const p = g.prev;
    return [p.i1, g.i0, this.doors(p.i1, g.i0)];
  }

  _score() {
    this.nSpecial = this.runs.filter((r) => r.special).length;
    const s = 1 + 0.12 * this.nChanges + 0.15 * this.nSwaps + 0.6 * this.zones.length + 0.2 * this.nSpecial;
    this.score = Math.max(1, Math.min(10, Math.trunc(s + 0.5)));
    this.word = ['EASY', 'NORMAL', 'HARD', 'VERY HARD'][(this.score > 3) + (this.score > 6) + (this.score > 8)];
  }
}

export { Frac };
