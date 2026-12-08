// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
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

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

// IndexedDB conserva la caché y las escrituras pendientes aunque se cierre la PWA.
// El tab manager evita que una segunda pestaña abierta quede sin caché persistente.
export const db = app
  ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
  : null;

// Sesión anónima: identifica a cada instalación para limitar las lecturas con IA, sin pedir datos.
// Authentication se carga recién cuando hace falta.
export async function getIdToken() {
  if (!app) return null;
  const { getAuth, signInAnonymously } = await import('firebase/auth');
  const auth = getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return user.getIdToken();
}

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
