// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Lecturas y escrituras de la colección de gastos en Firestore. Solo se usa si db existe (Firebase configurado).
// Sin conexión las escrituras quedan en la caché persistente y se sincronizan solas: por eso no se esperan.
import { collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, EXPENSES_COLLECTION, toExpense } from './firebase.js';

// Escucha la lista ordenada por fecha (más nuevo primero). Devuelve la función para dejar de escuchar.
export function subscribeExpenses(onExpenses, onError) {
  const expensesQuery = query(collection(db, EXPENSES_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(expensesQuery, { includeMetadataChanges: true }, (snapshot) => onExpenses(snapshot.docs.map(toExpense)), onError);
}

// El id se genera antes de escribir (doc() sin id), así se conoce aunque no haya conexión.
export function createExpense(data) {
  const ref = doc(collection(db, EXPENSES_COLLECTION));
  setDoc(ref, {
    title: data.title, amount: data.amount, category: data.category, notes: data.notes ?? null, receiptUrl: data.receiptUrl ?? null, createdAt: serverTimestamp(),
  }).catch((error) => console.error('No se pudo guardar el gasto en Firestore.', error));
  return ref.id;
}

// Se resuelve cuando Firestore confirma (o falla, ya registrado).
export function updateExpenseDoc(id, changes) {
  return updateDoc(doc(db, EXPENSES_COLLECTION, id), changes).catch((error) => console.error('No se pudo actualizar el gasto en Firestore.', error));
}

export function deleteExpenseDoc(id) {
  return deleteDoc(doc(db, EXPENSES_COLLECTION, id));
}
