// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deleteReceipt, uploadReceipt } from '../services/cloudinary.js';
import { cancelUploads, enqueueDelete, enqueueUpload, indexedDbStorage, isQueueSupported, memoryStorage, runQueue } from '../services/receiptQueue.js';

const RETRY_DELAY_MS = 15000;

// Maneja la cola de comprobantes para ExpensesProvider: la vacía al abrir la app, al volver la conexión
// y al volver a la pestaña. Expone, por gasto, la vista previa local de la foto que espera subirse.
// getExpense y setReceiptUrl vienen del Provider; ready indica que ya llegó el primer snapshot de gastos.
export default function useReceiptQueue({ getExpense, setReceiptUrl, ready }) {
  const storage = useMemo(() => (isQueueSupported() ? indexedDbStorage() : memoryStorage()), []);
  const [pending, setPending] = useState({}); // { [expenseId]: { previewUrl, error } }
  const previews = useRef(new Map()); // id de tarea → object URL
  const callbacks = useRef({ getExpense, setReceiptUrl });
  useEffect(() => { callbacks.current = { getExpense, setReceiptUrl }; });
  const running = useRef(false);
  const again = useRef(false);
  const retryTimer = useRef(null);
  const readyRef = useRef(ready);
  useEffect(() => { readyRef.current = ready; }, [ready]);

  // Rearma el mapa de pendientes a partir de IndexedDB y libera las vistas previas que ya no se usan.
  const refresh = useCallback(async () => {
    const uploads = (await storage.list()).filter((task) => task.type === 'upload');
    const alive = new Set(uploads.map((task) => task.id));
    for (const [id, url] of previews.current) if (!alive.has(id)) { URL.revokeObjectURL(url); previews.current.delete(id); }
    const next = {};
    for (const task of uploads) {
      if (!previews.current.has(task.id)) previews.current.set(task.id, URL.createObjectURL(task.blob));
      next[task.expenseId] = { previewUrl: previews.current.get(task.id), error: task.error };
    }
    setPending(next);
  }, [storage]);

  const flush = useCallback(async () => {
    if (!readyRef.current) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    clearTimeout(retryTimer.current);
    try {
      let result;
      do {
        again.current = false;
        result = await runQueue({
          storage,
          getExpense: (id) => callbacks.current.getExpense(id),
          setReceiptUrl: (id, url) => callbacks.current.setReceiptUrl(id, url),
          upload: (blob) => uploadReceipt(blob),
          deleteRemote: (url) => deleteReceipt(url),
        });
        await refresh();
      } while (again.current);
      // Un borrado que Firestore todavía no confirmó, o una subida que se cortó: se reintenta en un rato.
      if (result.retryLater && navigator.onLine) retryTimer.current = setTimeout(flush, RETRY_DELAY_MS);
    } catch (error) {
      console.warn('No se pudo procesar la cola de comprobantes.', error);
    } finally {
      running.current = false;
    }
  }, [storage, refresh]);

  useEffect(() => { refresh().catch((error) => console.warn('No se pudo leer la cola de comprobantes.', error)); }, [refresh]);
  useEffect(() => { if (ready) flush(); }, [ready, flush]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') flush(); };
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', onVisible);
    const urls = previews.current;
    return () => {
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(retryTimer.current);
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, [flush]);

  const run = useCallback((work) => work().then(refresh).then(flush).catch((error) => console.warn('No se pudo actualizar la cola de comprobantes.', error)), [refresh, flush]);

  return {
    pending,
    flush,
    queueUpload: useCallback((expenseId, blob) => run(() => enqueueUpload(storage, expenseId, blob)), [run, storage]),
    queueDelete: useCallback((url) => run(() => enqueueDelete(storage, url)), [run, storage]),
    cancelUploads: useCallback((expenseId) => run(() => cancelUploads(storage, expenseId)), [run, storage]),
  };
}
