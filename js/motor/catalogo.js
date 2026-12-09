// Catálogo (PLAN §3.2): medidas, modelos y topes. Es lo mismo que condensado/generar.py.
import { F } from './fracciones.js';

export const RAIL = F(9, 8);                                   // cada rail mide 1-1/8 (7/4 y fuego, 1-1/4: lo trae el ticket)
export const FIRE = '2469';                                     // 2.ª letra del frame: fuego de 20, 45, 60 y 90 min
export const PUSH = F(1);                                       // hueco de menos de 1": rails empujados hasta el core, sin filler (P93)
export const REMAKE_FIRST = 1;                                  // remakes: el primero después del primer ticket (P89)
export const REMAKE_EVERY = 3;                                  // y luego uno cada 3 tickets
export const RAILS = { 1: 2, 2: 4, 3: 2, 4: 4, 5: 3, 6: 3, X: 4, Y: 4, B: 5, D: 5, N: 3 };
export const STILE = { '6/8': F(161, 2), '7/0': F(169, 2), '8/0': F(193, 2) };
export const STILE_TYPE = { F: 'MDF', J: 'FJ', W: 'wood', M: 'matching' };
export const CORE68 = F(617, 8);                               // core de 6/8: 77-1/8
export const MAX_STACK = 34;                                    // alto máximo de cada pila del pump cart
export const MIN_STACK = 26;                                    // un grupo se puede cerrar desde 26 si así queda tiempo para recargar
export const SMALL_TICKET = 8;                                  // ticket chico: 8 puertas o menos
export const HAND_FOAM = 10;                                    // tramo de 10 puertas o menos: foam a mano, sin carrito (P60)
export const ZONE_WIN = 5;                                      // zona crítica: 3 cambios de piel en 5 tickets
export const ZONE_CHANGES = 3;
export const SHORT = 20;                                        // cambio con poco tiempo: 20 puertas o menos (0 = TIGHT)

export const CLASSES = {                                        // medidas que comparten carrito de foam y tablero de MDF
  MM: [['3/0'], ['2/10', '2/8'], ['2/6'], ['2/4'], ['2/2', '2/0']],   // Monroe, Madison
  CB: [['3/0', '2/10'], ['2/8', '2/6'], ['2/4', '2/2'], ['2/0']],     // Craftsman, Birkdale
};
export const MAD_INSERT_W = {                                   // panel + 1/4 (1/6: el X2374 cortado por otros)
  '3/0': F(107, 4), '2/10': F(91, 4), '2/8': F(91, 4), '2/6': F(83, 4), '2/4': F(75, 4),
  '2/2': F(63, 4), '2/0': F(63, 4), '1/6': F(129, 16),
};
export const MAD_INSERT_H = { '6/8': F(269, 4), '7/0': F(269, 4), '8/0': F(325, 4) };
export const MON80_INSERT_H = F(50);  // SOLO PARA LA MUESTRA: no hay ticket de Monroe 8/0; en la app sale del ticket

// mdf = piezas de UNA pila por ticket: B grande · L largo · S corto · s pequeño · C Conmore
export const MODELS = {
  MONROE: { name: 'Monroe', abbr: 'MON', fam: 'flat', pic: 'p-monroe', mdf: 'LS' },
  MADISON: { name: 'Madison', abbr: 'MAD', fam: 'flat', pic: 'p-madison', mdf: 'B' },
  CRAFTSMAN: { name: 'Craftsman', abbr: 'CRA', fam: 'flat', pic: 'p-craftsman', mdf: 'LLs' },
  BIRKDALE: { name: 'Birkdale', abbr: 'BIRK', fam: 'flat', pic: 'p-birkdale', mdf: 'sss' },
  CONMORE: { name: 'Conmore', abbr: 'CON', fam: 'flat', pic: 'p-conmore', mdf: 'C' },
  CARRARA: { name: 'Carrara', abbr: 'CAR', fam: 'main', pic: 'p-door' },
  CAIMAN: { name: 'Caiman', abbr: 'CAI', fam: 'main', pic: 'p-door' },
  'SANTA FE': { name: 'Santa Fe', abbr: 'SF', fam: 'main', pic: 'p-door' },
  CAMDEN: { name: 'Camden', abbr: 'CAM', fam: 'main', pic: 'p-door' },
  ROCKPORT: { name: 'Rockport', abbr: 'ROCK', fam: 'main', pic: 'p-door' },
  'TEXT COLONIST': { name: 'Text Colonist', abbr: 'TCOL', fam: 'main', pic: 'p-door' },
  'SMOOTH COLONIST': { name: 'Smooth Colonist', abbr: 'SCOL', fam: 'main', pic: 'p-door' },
  COVENTRY: { name: 'Coventry', abbr: 'COV', fam: 'main', pic: 'p-door' },
  'PRIMED WHITE': { name: 'Primed White', abbr: 'PW', fam: 'flush', pic: 'p-door' },
  OAK: { name: 'Oak', abbr: 'OAK', fam: 'flush', pic: 'p-door' },
  // mainline y flush (§1.2): no tienen reglas propias, solo el nombre (Birch: P82)
  'RECOMPOSED POPLAR': { name: 'Recomposed Poplar', abbr: 'RPOP', fam: 'flush', pic: 'p-door' },
  'IMPERIOR OAK': { name: 'Imperior Oak', abbr: 'IOAK', fam: 'flush', pic: 'p-door' },
  BIRCH: { name: 'Birch', abbr: 'BIR', fam: 'flush', pic: 'p-door' },
  HARDWOOD: { name: 'Hardwood', abbr: 'HW', fam: 'flush', pic: 'p-door' },
};
export const PIECES_PER = { C: 5, D: 6 };                       // la Conmore se dibuja como un juego de 5 (8/0: 6)

/** MDF de grading de un ticket, por pieza: 2 por panel (uno arriba y otro abajo de la pila de la prensa).
 *  Monroe y Craftsman: top y bot (la Craftsman lleva 2 bot por cara). La 8/0 de Monroe o Madison suma el
 *  pequeño de Craftsman del mismo ancho ("CRA", ronda 7). Las de una sola pieza van sin nombre. */
export function mdfParts(model, w, h) {
  let parts;
  if (model === 'MONROE') parts = [['top', 2], ['bot', 2]];
  else if (model === 'CRAFTSMAN') parts = [['top', 2], ['bot', 4]];
  else if (model === 'BIRKDALE') parts = [['', 6]];             // 3 pequeños de Craftsman por cara (P47)
  else if (model === 'CONMORE') parts = [['', h === '8/0' ? 12 : 10]];
  else parts = [['', 2]];                                       // Madison
  if (h === '8/0' && (model === 'MONROE' || model === 'MADISON')) {
    parts = parts.map(([lab, n]) => [lab || 'MAD', n]).concat([['CRA', 2]]);
  }
  return parts;
}

/** foam de grading de un ticket, por carrito y por pieza: (puertas − 1) por panel (§1.3). Mismos nombres que el
 *  MDF. La Madison no va aquí: no tiene carrito, se cuenta aparte. */
export function foamParts(t) {
  const k = t.doors - 1;
  const out = new Map();
  if (!t.carts.length) return out;
  if (t.model === 'MONROE') out.set(t.carts[0], [['top', k], ['bot', k]]);
  else if (t.model === 'CRAFTSMAN') out.set(t.carts[0], [['top', k], ['bot', 2 * k]]);
  else if (t.model === 'BIRKDALE') out.set(t.carts[0], [['', 3 * k]]);       // 3 pequeños de Craftsman (P35)
  else if (t.model === 'CONMORE') out.set(t.carts[0], [['', (t.h === '8/0' ? 6 : 5) * k]]);  // 🟡 P36
  if (t.h === '8/0' && (t.model === 'MONROE' || t.model === 'MADISON')) out.set(t.carts[t.carts.length - 1], [['CRA', k]]);
  return out;
}

/** "2/8" → 32 pulgadas */
export function ftin(s) {
  const [a, b] = s.split('/');
  return parseInt(a, 10) * 12 + parseInt(b, 10);
}

/** clase de ancho del carrito: "2/10–2/8"; los anchos angostos van solos (P16) */
export function wclass(kind, w) {
  for (const c of CLASSES[kind]) if (c.includes(w)) return c.join('–');
  return w;
}
