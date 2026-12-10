// Las dudas del lector, como salen impresas en la hoja (PLAN §6.5): no hay pantalla de revisión, así que lo dudoso
// va en el papel, corto y en inglés como el resto de la hoja, con el dato tal como se leyó y un "?" para revisarlo
// en el ticket. Es puro: recibe los cards de armarDia y devuelve texto.

const CAMPO = {
  puertas: 'doors', modelo: 'model', ancho: 'width', alto: 'height', frame: 'frame', core: 'core', piel: 'skin',
  estilo: 'stile', seq: 'Seq#', grupo: 'group', rail: 'rail',
};
const NO_LEIDO = {
  puertas: 'doors not counted', modelo: 'model not read', ancho: 'width not read', alto: 'height not read',
  frame: 'frame not read', core: 'core not read', piel: 'skin size or cuts not read', estilo: 'stile length not read',
  seq: 'Seq# not read', grupo: 'group not read',
};

/** una duda en pocas palabras, o null si ya la dice otra cosa (un card sin ticket ya sale como "not on sheet") */
export function dudaCorta(d) {
  const m = d.motivo || '';
  let x;
  if (d.campo === 'card') {
    if ((x = /la foto (\d+) salió borrosa/.exec(m))) return `photo ${x[1]} blurry`;
    if (/faltan datos para armar/.test(m)) return null;
    if (/ninguna secuencia/.test(m)) return 'no sequence read';
    if (/sin la etiqueta grande/.test(m)) return 'big label not read';
    if ((x = /la etiqueta dice (\S+) y el encabezado (\S+)/.exec(m))) return `label ${x[1]}, header ${x[2]}?`;
    if (/no sabe condensar este modelo/.test(m)) return `${d.leido || 'model'}: the sheet can't do it yet`;
    if (/sin número de card/.test(m)) return 'card number not read';
    if (/sale más de una vez/.test(m)) return 'card seen twice?';
    if (/fuera de orden/.test(m)) return 'page out of order?';
    if (/no van en orden/.test(m)) return 'pages out of order?';
    if (/no trae códigos de barra/.test(m)) return 'first page missing?';
    if (/el motor no lo pudo armar/.test(m)) return "can't build: check it";
    return 'check this card';
  }
  if (d.campo === 'puerta') return 'door line not read';
  if (d.campo === 'frame' && d.leido === 'Code') return 'Code stamp?';
  if (!d.leido) return NO_LEIDO[d.campo] || `${CAMPO[d.campo] || d.campo}?`;
  return `${CAMPO[d.campo] || d.campo} ${d.leido}?`;
}

/**
 * Lo que va en "CHECK" en la hoja: un renglón por card con dudas, en el orden del mazo.
 * @param {Array<{n: string|null, ticket: Array|null, dudas: object[], hojas: number[]}>} cards de armarDia
 * @returns {Array<{n: string, enHoja: boolean, cosas: string[]}>}
 */
export function revisarDe(cards) {
  const out = [];
  for (const c of cards) {
    const cosas = [...new Set(c.dudas.map(dudaCorta).filter(Boolean))];
    if (c.ticket && !cosas.length) continue;
    const fotos = c.hojas.map((i) => i + 1);
    const foto = `photo ${fotos.length > 1 ? `${fotos[0]}–${fotos[fotos.length - 1]}` : fotos[0]}`;
    // sin número de card: en la hoja su ticket sale "?", y aquí igual, con su foto para encontrarlo en el mazo
    const n = c.n || (c.ticket ? `? (${foto})` : foto);
    // las dos partes de un card con dos modelos salen juntas
    const ya = out.find((e) => e.n === n && e.enHoja === Boolean(c.ticket));
    if (ya) ya.cosas.push(...cosas.filter((s) => !ya.cosas.includes(s)));
    else out.push({ n: String(n), enHoja: Boolean(c.ticket), cosas });
  }
  return out;
}

/** los tickets del día para la hoja, con la marca de los que llevan dudas (sale ⚠ junto a su número) */
export function ticketsConDudas(cards) {
  return cards.filter((c) => c.ticket).map((c) => {
    const con = c.dudas.some((d) => dudaCorta(d));
    if (!con) return c.ticket;
    const [n, doors, model, w, o = {}] = c.ticket;
    return [n, doors, model, w, { ...o, duda: true }];
  });
}
