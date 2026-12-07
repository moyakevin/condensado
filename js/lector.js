// La lectura de los tickets (PLAN §6.3–6.5): de las fotos a los tickets del día, en el orden en que las tomaste.
// Todavía no existe. Es la Fase 1 (medir dos motores de OCR con tus fotos) y la Fase 2 (el parser).
// Mientras tanto devuelve null, y al tocar Listo sale la hoja de muestra.

/**
 * @param {{blob: Blob}[]} fotos en el orden del mazo
 * @returns {Promise<{linea: string, tickets: Array}|null>} los tickets como los guarda la app
 *          ([número, puertas, modelo, ancho, opciones]; ver ticketDeJSON en motor/dia.js), o null si no sabe leer
 */
export async function leerDia(fotos) {
  return null;
}
