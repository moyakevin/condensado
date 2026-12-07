// El día de muestra de condensado/generar.py, el que sale al tocar Listo mientras no haya lector. Es una función
// porque el planificador anota cosas en cada ticket (su tramo, su grupo de MDF…): cada día necesita sus propios
// tickets. Tu día real del 12/03 está en pruebas/dia1203.mjs, que no se publica.
import { F } from './fracciones.js';
import { CORE68 } from './catalogo.js';
import { Ticket } from './dia.js';

const T = (n, doors, model, w, o) => new Ticket(n, doors, model, w, o);

/** Día simulado de 59 tickets en el orden del mazo, con los números salteados como suelen venir.
 *  NO son tickets reales: sale con "NOT REAL TICKETS" arriba. */
export function muestra() {
  return [
    ...[[112, 20], [113, 20], [117, 20], [120, 20], [121, 8]].map(([n, d]) => T(n, d, 'MONROE', '2/8')),
    ...[[131, 10], [132, 12], [140, 10]].map(([n, d]) => T(n, d, 'MONROE', '3/0')),
    T(88, 6, 'CRAFTSMAN', '2/4'),
    T(145, 4, 'MONROE', '2/4'),
    T(89, 10, 'CRAFTSMAN', '2/4'),
    ...[150, 151, 152, 153, 160, 161, 162, 170].map((n) => T(n, 20, 'MADISON', '2/6')),
    ...[['1MC', 20, 'G50J60'], ['2MC', 17, 'G50J60'], [210, 20, 'G50J50'], [214, 20, 'G50J50'], [219, 12, 'G50J50']]
      .map(([n, d, f]) => T(n, d, 'MADISON', '2/8', { frames: [f], core: [30, CORE68] })),
    T(233, 12, 'MONROE', '2/8', { h: '7/0', frames: ['G50J50'], core: [30, CORE68] }),
    T(236, 10, 'MONROE', '2/8', { h: '7/0', frames: ['G50JX0'], core: [30, CORE68] }),
    T(240, 10, 'MONROE', '2/6', { h: '8/0' }),
    T(241, 8, 'MONROE', '2/6', { h: '8/0' }),
    T(250, 15, 'MADISON', '2/8', { frames: ['G70J5B'], core: [30, CORE68] }),
    ...[255, 258, 259].map((n) => T(n, 10, 'BIRKDALE', '2/6')),
    T(262, 12, 'CONMORE', '2/6'),
    T(263, 10, 'CONMORE', '2/6'),
    T(270, 12, 'CONMORE', '2/6', { frames: ['M50F5A'] }),
    ...[274, 275, 276, 280].map((n) => T(n, 20, 'MONROE', '2/0')),
    ...[[301, 10], [296, 10], [305, 12], [311, 10]]
      .map(([n, d]) => T(n, d, 'MONROE', '2/4', { frames: ['G50J50'], core: [26, CORE68] })),
    ...[315, 316, 317, 318].map((n) => T(n, 10, 'CRAFTSMAN', '2/8')),
    T(322, 10, 'MADISON', '1/6', { frames: ['G50J50'], core: [16, CORE68] }),
    ...[325, 326, 330].map((n) => T(n, 10, 'MADISON', '2/0')),
    T(412, 10, 'CARRARA', '1/6', {
      frames: ['G50J50'], core: [16, F(297, 4)], cut: '6/6', seq: '00230',
      skin: 'Coventry 18×80', stile: F(311, 4), skinDim: [F(147, 8), F(319, 4)], skinCut: 'B',
    }),
    ...[[501, 20, 'P50F50'], [502, 20, 'P50F50'], [504, 20, 'P50F50'], [507, 5, 'P70F50']]   // la 507 es de 7/4 (P70)
      .map(([n, d, fr]) => T(n, d, 'PRIMED WHITE', '2/8', { frames: [fr], core: [29, CORE68] })),
    ...[510, 511, 512].map((n) => T(n, 15, 'OAK', '3/0', { h: '7/0', frames: ['P70F50'], core: [33, CORE68] })),
  ];
}
