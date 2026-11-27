import { initializeApp } from 'firebase/app';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

// Vite incrusta las variables VITE_ al compilar: en Cloudflare tienen que existir en el build.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const EXPENSES_COLLECTION = 'expenses';
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

// IndexedDB conserva la caché y las escrituras pendientes aunque se cierre la PWA.
// El tab manager evita que una segunda pestaña abierta quede sin caché persistente.
export const db = isFirebaseConfigured
  ? initializeFirestore(initializeApp(firebaseConfig), { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null;

// Convierte un documento al modelo del Sprint. serverTimestamp() vale null mientras la escritura está pendiente.
export function toExpense(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id,
    title: data.title,
    amount: data.amount,
    category: data.category,
    notes: data.notes ?? null,
    receiptUrl: data.receiptUrl ?? null,
    createdAt: data.createdAt?.toDate().toISOString() ?? new Date().toISOString(),
    pending: snapshot.metadata.hasPendingWrites,
  };
}
