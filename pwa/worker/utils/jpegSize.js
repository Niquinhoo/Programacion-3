// ════════════════════════════════════════════════════════════════════════════
// UTILS — función pura, sin estado ni red. La usa middlewares/readJpeg.js.
// ════════════════════════════════════════════════════════════════════════════
// Ancho y alto leídos de la cabecera del JPEG, o null si no es un JPEG legible.
// Se lee sin decodificar la imagen: el Worker solo necesita el tamaño para acotar el costo de la lectura.
export function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let i = 2; i + 8 < bytes.length;) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xff) { i++; continue; }
    // SOF0 a SOF15, sin DHT (C4), JPG (C8) ni DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return width && height ? { width, height } : null;
    }
    i += 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
  }
  return null;
}
