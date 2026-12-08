// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio CLOUDINARY · publicIdFromUrl(): valida la URL y extrae el public_id.
// ════════════════════════════════════════════════════════════════════════════
// De la secure_url guardada en Firestore obtiene el public_id que pide Cloudinary.
// https://res.cloudinary.com/<cloud>/image/upload/v1700000000/expense-tracker/receipts/abc.jpg → expense-tracker/receipts/abc
// Devuelve null si la URL no es una imagen subida a ese cloud y a la carpeta de comprobantes.
export const RECEIPTS_FOLDER = 'expense-tracker/receipts/';

export function publicIdFromUrl(url, cloudName) {
  if (typeof url !== 'string' || url.length > 500 || !cloudName) return null;
  const prefix = `https://res.cloudinary.com/${cloudName}/image/upload/`;
  if (!url.startsWith(prefix)) return null;
  const path = url.slice(prefix.length).replace(/^v\d+\//, '');
  const publicId = path.replace(/\.[a-z0-9]+$/i, '');
  if (!publicId.startsWith(RECEIPTS_FOLDER) || publicId.length === RECEIPTS_FOLDER.length) return null;
  // Sin transformaciones, sin subir de carpeta y sin caracteres raros.
  if (!/^[\w\-/]+$/.test(publicId) || publicId.includes('..') || publicId.includes('//')) return null;
  return publicId;
}
