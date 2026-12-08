// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// De dónde salen los gastos: con Firebase configurado, de Firestore (onSnapshot); si no, de localStorage.
// localStorage es síncrono (isLoaded = true de entrada); Firestore marca isLoaded con el primer snapshot.
import { useEffect, useState } from 'react';
import { db } from '../services/firebase.js';
import { subscribeExpenses } from '../services/expensesStore.js';
import { readJson, writeJson } from '../services/localStore.js';
import { STORAGE_KEYS } from './storageKeys.js';

function readLocalExpenses() {
  const stored = readJson(STORAGE_KEYS.expenses, []);
  return Array.isArray(stored) ? stored : [];
}

export default function useExpenseSource() {
  const [expenses, setExpenses] = useState(() => (db ? [] : readLocalExpenses()));
  const [isLoaded, setIsLoaded] = useState(!db);

  useEffect(() => {
    if (!db) return undefined;
    return subscribeExpenses((items) => {
      setExpenses(items);
      setIsLoaded(true);
    }, (error) => {
      console.error('No se pudieron leer los gastos de Firestore.', error);
      setIsLoaded(true);
    });
  }, []);

  useEffect(() => { if (!db) writeJson(STORAGE_KEYS.expenses, expenses); }, [expenses]);

  return { expenses, setExpenses, isLoaded };
}
