// [CAPA UTILS (dominio) — funciones puras, sin red ni React; se prueban en Node.]
// Limpieza del texto del OCR, compartida por los buscadores de campos.

export const normalize = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Confusiones típicas del OCR dentro de los números.
// Solo se corrigen letras pegadas a dígitos, para no convertir «Total» en «T0ta1».
export const fixDigits = (value) => value
  .replace(/(?<=[\d.,])[Oo]|[Oo](?=[.,]?\d)/g, '0')
  .replace(/(?<=[\d.,])[Il|]|[Il|](?=[.,]?\d)/g, '1')
  .replace(/S(?=\d)/g, '$');

export const titleCase = (value) => value.toLowerCase().replace(/(^|[\s.-])(\p{L})/gu, (_, sep, letter) => sep + letter.toUpperCase());
