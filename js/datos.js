// Lo que la app guarda en el teléfono (IndexedDB, PLAN §6.8). Nada sale del teléfono.
//   fotos   las del día, en el orden en que las tomaste (ese es el orden del mazo, P57). Repetir una foto la
//           cambia en su mismo lugar (P58).
//   estado  'dia': lo que va a la hoja ({demo: true} mientras la app no lee los tickets)
const NOMBRE = 'condensado';
let abierta = null;

function abrir() {
  abierta ??= new Promise((ok, mal) => {
    const req = indexedDB.open(NOMBRE, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('fotos', { keyPath: 'id', autoIncrement: true });
      req.result.createObjectStore('estado');
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => mal(req.error);
  });
  return abierta;
}

/** una transacción; devuelve el resultado de la petición que hace fn, cuando ya quedó guardado */
async function hacer(almacen, modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const tx = db.transaction(almacen, modo);
    const req = fn(tx.objectStore(almacen));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = () => mal(tx.error);
    tx.onabort = () => mal(tx.error || new Error('no se pudo guardar'));
  });
}

/** las fotos del día en el orden en que se tomaron (el id crece con cada foto nueva) */
export const fotos = () => hacer('fotos', 'readonly', (s) => s.getAll());
/** guarda una foto nueva al final; devuelve su id */
export const agregarFoto = (f) => hacer('fotos', 'readwrite', (s) => s.add(f));
/** guarda los cambios de una foto que ya estaba (repetida o aceptada), en su mismo lugar */
export const cambiarFoto = (f) => hacer('fotos', 'readwrite', (s) => s.put(f));
export const borrarFoto = (id) => hacer('fotos', 'readwrite', (s) => s.delete(id));
export const borrarFotos = () => hacer('fotos', 'readwrite', (s) => s.clear());

export const leer = (clave) => hacer('estado', 'readonly', (s) => s.get(clave));
export const guardar = (clave, valor) => hacer('estado', 'readwrite', (s) => s.put(valor, clave));
export const borrar = (clave) => hacer('estado', 'readwrite', (s) => s.delete(clave));

/** pide que el teléfono no borre los datos de la app cuando le falte espacio */
export async function persistir() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch {
    // no todos los navegadores lo tienen; instalada en la pantalla de inicio ya está más protegida
  }
}
