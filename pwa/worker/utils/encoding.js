// ════════════════════════════════════════════════════════════════════════════
// UTILS — conversiones de bytes (Base64 / Base64URL). Funciones puras.
// ════════════════════════════════════════════════════════════════════════════
// Conversiones de bytes que usan la verificación de tokens, la cuenta de servicio y la lectura con IA.
export const encoder = new TextEncoder();

export const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const decodeJsonPart = (part) => JSON.parse(new TextDecoder().decode(fromBase64Url(part)));

// Base64 estándar por tramos de 32 KB: String.fromCharCode(...bytes) con una foto entera desborda la pila.
export function toBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
