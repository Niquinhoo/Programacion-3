// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Optimización de la foto antes de subirla: ancho máximo, WebP liviano y sin agrandar.
// Usa <canvas> y toBlob() del navegador, sin librerías.

function failure(code, message, extra = {}) {
  return Object.assign(new Error(message), { code }, extra);
}

export function isImageFile(file) {
  return typeof file?.type === 'string' && file.type.startsWith('image/');
}

// Tamaño final: nunca agranda una imagen más chica que maxWidth y mantiene la proporción.
export function fitWidth(width, height, maxWidth) {
  if (width <= maxWidth) return { width, height };
  return { width: maxWidth, height: Math.max(1, Math.round((height * maxWidth) / width)) };
}

// Tamaño estándar de una foto de ticket: 720p (lado corto 720 px), sin agrandar.
// El lado largo se limita para que un ticket larguísimo no dispare el costo de la lectura.
export function fitTicket(width, height) {
  const scale = Math.min(1, 720 / Math.min(width, height), 2560 / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// Decodifica con createImageBitmap y, si el navegador no puede, con un <img> temporal.
async function decode(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Algunos formatos solo los decodifica el elemento <img>.
    }
  }
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw failure('decode', 'No se pudo leer la imagen. Probá con otra foto.', { cause: error });
  }
}

// Exporta WebP. Un navegador que no sabe codificarlo (Safari) no falla: devuelve PNG, más pesado.
// En ese caso se sube JPEG y la conversión a WebP queda en manos de Cloudinary.
export async function encodeCanvas(canvas, quality) {
  const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await encode('image/jpeg');
  if (!blob) throw failure('encode', 'No se pudo comprimir la imagen.');
  return blob;
}

// Redimensiona solo si hace falta y exporta con encodeCanvas(). Devuelve el blob y los pesos antes y después.
export async function optimizeImage(fileOrBlob, { maxWidth = 1200, quality = 0.6 } = {}) {
  const decoded = await decode(fileOrBlob);
  try {
    const { width, height } = fitWidth(decoded.width, decoded.height, maxWidth);
    if (!width || !height) throw failure('decode', 'La imagen no tiene un tamaño válido.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw failure('encode', 'No se pudo preparar la imagen para comprimirla.');
    context.imageSmoothingQuality = 'high';
    // El respaldo JPEG no tiene transparencia: el fondo queda blanco en lugar de negro.
    context.fillStyle = '#FFF';
    context.fillRect(0, 0, width, height);
    context.drawImage(decoded.source, 0, 0, width, height);
    const blob = await encodeCanvas(canvas, quality);
    return { blob, width, height, originalBytes: fileOrBlob.size, optimizedBytes: blob.size };
  } finally {
    decoded.release();
  }
}
