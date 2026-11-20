import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Expo solo incrusta EXPO_PUBLIC_ cuando se leen como process.env.NOMBRE, sin desestructurar.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const EXPENSES_COLLECTION = 'expenses';
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

// React Native no tiene IndexedDB: getFirestore usa caché en memoria.
// Funciona sin conexión con la app abierta, pero lo no sincronizado se pierde al cerrarla.
export const db = isFirebaseConfigured ? getFirestore(initializeApp(firebaseConfig)) : null;

/** Convierte un documento al modelo del Sprint. serverTimestamp() vale null mientras la escritura está pendiente. */
export function toExpense(snapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id,
    title: data.title,
    amount: data.amount,
    category: data.category,
    notes: data.notes ?? null,
    createdAt: data.createdAt?.toDate().toISOString() ?? new Date().toISOString(),
    pending: snapshot.metadata.hasPendingWrites,
  };
}
