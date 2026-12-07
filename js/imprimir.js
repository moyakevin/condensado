// La hoja como PDF, para imprimirla desde el iPhone (PLAN §6.7). En la app instalada window.print() no hace nada
// (lo probaste el 2026-12-07), así que cada hoja se dibuja como imagen con el mismo motor del navegador y se arma un
// PDF tamaño carta con esas imágenes. El PDF va a la hoja de compartir del iPhone, que trae Imprimir, Guardar en
// Archivos y AirDrop. La misma imagen es la que se ve en la pantalla: lo que ves es lo que sale en el papel.
//
// Cómo se dibuja: la hoja ya repartida (después del script que acomoda las filas) se copia dentro de un SVG con
// <foreignObject>, como data:, y se pinta en un lienzo. Así WebKit deja sacar la imagen (si fuera blob:, no:
// probado en la Mac el 2026-12-07).

export const ESCALA = 3;          // 3 × 96 = 288 puntos por pulgada: nítido en una impresora láser
const ANCHO = 816;                // carta a 96 px por pulgada, como .page
const ALTO = 1056;
// Dibujada así, WebKit no pinta box-shadow: la barra negra de las zonas críticas (inset 4px en el v7) se pinta con
// un fondo de 4 px, que no mueve nada. Probado en la Mac contra el v7 aprobado.
const RETOQUES = '.runs tr.zone td:first-child{box-shadow:none;background-image:linear-gradient(var(--ink),var(--ink));'
  + 'background-size:4px 100%;background-repeat:no-repeat}';

/** el SVG que dibuja una hoja tal como quedó: el estilo del condensado, los íconos y la hoja, sin el zoom de la pantalla */
export function svgDeHoja(pagina, css, sprite, k = ESCALA) {
  const copia = pagina.cloneNode(true);
  copia.style.removeProperty('zoom');
  const xml = new XMLSerializer();
  // agrandada con transform y no con viewBox: WebKit no escala lo que va dentro de <foreignObject> con viewBox
  // (la dejaba de 816 px en una esquina; probado en la Mac). Con transform la letra se dibuja ya grande, nítida.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO * k}" height="${ALTO * k}">`
    + `<foreignObject x="0" y="0" width="${ANCHO * k}" height="${ALTO * k}">`
    + `<body xmlns="http://www.w3.org/1999/xhtml" style="margin:0;width:${ANCHO}px;height:${ALTO}px;`
    + `transform:scale(${k});transform-origin:0 0"><style><![CDATA[${css}${RETOQUES}]]></style>`
    + xml.serializeToString(sprite) + xml.serializeToString(copia)
    + '</body></foreignObject></svg>';
}

function cargar(src) {
  return new Promise((listo, mal) => {
    const img = new Image();
    img.onload = () => listo(img);
    img.onerror = () => mal(new Error('no se pudo dibujar la hoja'));
    img.src = src;
  });
}

/** pinta el SVG de una hoja en un lienzo y la devuelve como JPEG */
export async function jpegDeHoja(svg, k = ESCALA) {
  const img = await cargar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO * k;
  lienzo.height = ALTO * k;
  const ctx = lienzo.getContext('2d');
  for (let vez = 0; vez < 2; vez++) {   // dos veces: la primera, Safari a veces la pinta sin terminar
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  }
  const blob = await new Promise((listo, mal) => lienzo.toBlob((b) => (b ? listo(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.92));
  const hoja = { blob, bytes: new Uint8Array(await blob.arrayBuffer()), ancho: lienzo.width, alto: lienzo.height };
  lienzo.width = lienzo.height = 0;     // suelta la memoria del lienzo (el iPhone tiene un tope)
  return hoja;
}

/** un PDF tamaño carta (612 × 792 puntos) con una imagen JPEG por página, que llena la hoja */
export function pdfDeJpegs(paginas, ptAncho = 612, ptAlto = 792) {
  const texto = new TextEncoder();
  const partes = [];
  const donde = [];   // dónde empieza cada objeto, en bytes, para la tabla xref
  let largo = 0;
  const poner = (x) => {
    const b = typeof x === 'string' ? texto.encode(x) : x;
    partes.push(b);
    largo += b.length;
  };
  const objeto = (n, cuerpo) => {
    donde[n] = largo;
    poner(`${n} 0 obj\n${cuerpo}\nendobj\n`);
  };
  poner('%PDF-1.4\n%âãÏÓ\n');
  objeto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  objeto(2, `<< /Type /Pages /Kids [${paginas.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${paginas.length} >>`);
  paginas.forEach((p, i) => {
    const hoja = 3 + 3 * i;
    const dibujo = `q ${ptAncho} 0 0 ${ptAlto} 0 0 cm /Im${i} Do Q`;
    objeto(hoja, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptAncho} ${ptAlto}] `
      + `/Resources << /XObject << /Im${i} ${hoja + 2} 0 R >> >> /Contents ${hoja + 1} 0 R >>`);
    objeto(hoja + 1, `<< /Length ${dibujo.length} >>\nstream\n${dibujo}\nendstream`);
    donde[hoja + 2] = largo;
    poner(`${hoja + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.ancho} /Height ${p.alto} /ColorSpace /DeviceRGB `
      + `/BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`);
    poner(p.bytes);
    poner('\nendstream\nendobj\n');
  });
  const total = 3 + 3 * paginas.length;
  const xref = largo;
  let tabla = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let n = 1; n < total; n++) tabla += `${String(donde[n]).padStart(10, '0')} 00000 n \n`;
  poner(`${tabla}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const pdf = new Uint8Array(largo);
  let k = 0;
  for (const b of partes) { pdf.set(b, k); k += b.length; }
  return pdf;
}
