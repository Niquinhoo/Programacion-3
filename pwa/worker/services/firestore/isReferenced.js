// ════════════════════════════════════════════════════════════════════════════
// CAPA SERVICIO — lógica de negocio y acceso a servicios externos. No conoce HTTP
// (no lee Request ni arma Response): recibe datos, devuelve datos o lanza error.
// Servicio FIRESTORE · isReceiptReferenced(): ¿un gasto usa todavía la URL?
// ════════════════════════════════════════════════════════════════════════════
// ¿Algún gasto de Firestore usa todavía esta URL? Consulta por REST. La colección es de lectura pública,
// así que no hace falta credencial; si se define FIREBASE_API_KEY (la API Key web, que es pública) se agrega.
export async function isReceiptReferenced(url, env, send = fetch) {
  const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents:runQuery${env.FIREBASE_API_KEY ? `?key=${encodeURIComponent(env.FIREBASE_API_KEY)}` : ''}`;
  const response = await send(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ structuredQuery: {
      from: [{ collectionId: 'expenses' }],
      where: { fieldFilter: { field: { fieldPath: 'receiptUrl' }, op: 'EQUAL', value: { stringValue: url } } },
      limit: 1,
    } }),
  });
  if (!response.ok) throw new Error(`Firestore respondió ${response.status}.`);
  const rows = await response.json();
  return Array.isArray(rows) && rows.some((row) => row.document);
}
