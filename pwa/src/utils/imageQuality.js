// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Funciones puras para decidir si una foto de ticket sirve para el OCR.
// Trabajan sobre píxeles en escala de grises, así se pueden probar en Node sin canvas.

// Umbrales iniciales: calibrarlos con fotos reales en el teléfono (ver DISPOSITIVOS.md).
export const QUALITY_THRESHOLDS = {
  minBrightness: 75, // Promedio 0-255: por debajo falta luz.
  maxGlare: 0.12, // Fracción de píxeles quemados (> 250): reflejo del flash o de una lámpara.
  minContrast: 22, // Desvío estándar: papel y tinta casi iguales.
  minSharpness: 150, // Varianza del laplaciano: por debajo la imagen está movida o desenfocada.
  minTextDensity: 0.04, // Fracción de píxeles con borde fuerte: casi cero es que no hay texto en el recuadro.
  maxMotion: 14, // Diferencia media con el cuadro anterior: el teléfono se está moviendo.
};

export const QUALITY_MESSAGES = {
  dark: 'Falta luz: acercate a una ventana o encendé la linterna.',
  glare: 'Hay un reflejo: inclinalo un poco o apagá la linterna.',
  contrast: 'No se distingue el texto: buscá más luz y un fondo oscuro.',
  empty: 'Acercá el ticket hasta que llene el recuadro.',
  blur: 'Está borrosa: acercá el ticket, sostené firme y esperá que enfoque.',
  moving: 'Quedate quieto un momento…',
  ok: 'Perfecto, no te muevas.',
};

// Luminancia BT.601 en enteros: rápida y suficiente para medir calidad.
export function toGray(rgba, width, height) {
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) gray[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  return gray;
}

export function analyzeFrame(gray, width, height, previous = null) {
  const total = width * height;
  let sum = 0;
  let sumSq = 0;
  let glare = 0;
  for (let i = 0; i < total; i++) {
    const value = gray[i];
    sum += value;
    sumSq += value * value;
    if (value > 250) glare++;
  }
  const brightness = sum / total;
  const contrast = Math.sqrt(Math.max(0, sumSq / total - brightness ** 2));

  // Laplaciano de 4 vecinos: mide qué tan nítidos son los bordes de las letras.
  let lapSum = 0;
  let lapSq = 0;
  let edges = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const lap = gray[i - 1] + gray[i + 1] + gray[i - width] + gray[i + width] - 4 * gray[i];
      lapSum += lap;
      lapSq += lap * lap;
      if (Math.abs(lap) > 40) edges++;
      count++;
    }
  }
  const lapMean = count ? lapSum / count : 0;
  const sharpness = count ? lapSq / count - lapMean ** 2 : 0;

  let motion = 0;
  if (previous && previous.length === total) {
    let diff = 0;
    for (let i = 0; i < total; i += 4) diff += Math.abs(gray[i] - previous[i]);
    motion = diff / Math.ceil(total / 4);
  }

  return { brightness, contrast, sharpness, glare: glare / total, textDensity: count ? edges / count : 0, motion };
}

// Devuelve el primer problema en orden de importancia: no tiene sentido pedir nitidez sin luz.
export function evaluateQuality(metrics, thresholds = QUALITY_THRESHOLDS) {
  let issue = null;
  if (metrics.brightness < thresholds.minBrightness) issue = 'dark';
  else if (metrics.glare > thresholds.maxGlare) issue = 'glare';
  else if (metrics.contrast < thresholds.minContrast) issue = 'contrast';
  else if (metrics.motion > thresholds.maxMotion) issue = 'moving';
  else if (metrics.sharpness < thresholds.minSharpness) issue = 'blur';
  else if (metrics.textDensity < thresholds.minTextDensity) issue = 'empty';
  return { ok: !issue, issue, message: QUALITY_MESSAGES[issue ?? 'ok'] };
}

// Traduce un rectángulo de la pantalla a píxeles del video cuando el <video> usa object-fit: cover.
export function mapRectToSource(rect, element, source) {
  const scale = Math.max(element.width / source.width, element.height / source.height);
  const offsetX = (element.width - source.width * scale) / 2;
  const offsetY = (element.height - source.height * scale) / 2;
  const x = Math.max(0, (rect.x - offsetX) / scale);
  const y = Math.max(0, (rect.y - offsetY) / scale);
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(Math.min(source.width - x, rect.width / scale)),
    height: Math.round(Math.min(source.height - y, rect.height / scale)),
  };
}

// Umbral adaptativo de Bradley: compara cada píxel con el promedio de su vecindario.
// Corrige sombras y luz despareja, que son el error más común en fotos de tickets térmicos.
export function binarize(gray, width, height, { windowRatio = 1 / 16, sensitivity = 0.15 } = {}) {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 1; y <= height; y++) {
    let row = 0;
    for (let x = 1; x <= width; x++) {
      row += gray[(y - 1) * width + (x - 1)];
      integral[y * (width + 1) + x] = integral[(y - 1) * (width + 1) + x] + row;
    }
  }
  const half = Math.max(4, Math.round(width * windowRatio / 2));
  const out = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - half);
    const y2 = Math.min(height, y + half + 1);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - half);
      const x2 = Math.min(width, x + half + 1);
      const area = (x2 - x1) * (y2 - y1);
      const sum = integral[y2 * (width + 1) + x2] - integral[y1 * (width + 1) + x2] - integral[y2 * (width + 1) + x1] + integral[y1 * (width + 1) + x1];
      out[y * width + x] = gray[y * width + x] * area <= sum * (1 - sensitivity) ? 0 : 255;
    }
  }
  return out;
}
