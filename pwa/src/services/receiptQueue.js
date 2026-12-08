// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Cola de comprobantes pendientes (Bonus 4). Guarda en IndexedDB dos tipos de tareas:
//   upload: { type: 'upload', expenseId, blob }  → subir a Cloudinary y completar receiptUrl con updateDoc()
//   delete: { type: 'delete', url }              → borrar de Cloudinary un comprobante que ya no usa ningún gasto
// IndexedDB guarda el Blob tal cual y sobrevive al cierre de la PWA, como la caché de Firestore.
// runQueue() no sabe de IndexedDB, Cloudinary ni Firestore: recibe todo por parámetro, así se prueba en Node.

const DB_NAME = 'expensetracker-receipts';
const STORE = 'tasks';
export const MAX_ATTEMPTS = 8;
export const ORPHAN_GRACE_MS = 60000;
// Errores de conexión: no tiene sentido seguir con la cola hasta que vuelva internet.
const CONNECTION_ERRORS = new Set(['offline', 'network', 'timeout', 'aborted']);

function request(idbRequest) {
  return new Promise((resolve, reject) => {
    idbRequest.onsuccess = () => resolve(idbRequest.result);
    idbRequest.onerror = () => reject(idbRequest.error);
  });
}

export function isQueueSupported() {
  return typeof indexedDB !== 'undefined';
}

// Almacenamiento real en el navegador.
export function indexedDbStorage(name = DB_NAME) {
  let opening;
  const open = () => {
    opening ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return opening;
  };
  const store = async (mode) => (await open()).transaction(STORE, mode).objectStore(STORE);
  return {
    async list() { return request((await store('readonly')).getAll()); },
    async put(task) { const id = await request((await store('readwrite')).put(task)); return { ...task, id }; },
    async remove(id) { await request((await store('readwrite')).delete(id)); },
  };
}

// Almacenamiento en memoria, para los tests y para navegadores sin IndexedDB.
export function memoryStorage(initial = []) {
  const tasks = new Map(initial.map((task) => [task.id, task]));
  let next = Math.max(0, ...tasks.keys()) + 1;
  return {
    async list() { return [...tasks.values()].map((task) => ({ ...task })); },
    async put(task) { const saved = { ...task, id: task.id ?? next++ }; tasks.set(saved.id, saved); return { ...saved }; },
    async remove(id) { tasks.delete(id); },
  };
}

const sorted = (tasks) => [...tasks].sort((a, b) => a.id - b.id);

// Encola la foto de un gasto. Si ya había una pendiente para ese gasto, la reemplaza.
export async function enqueueUpload(storage, expenseId, blob, now = Date.now()) {
  await cancelUploads(storage, expenseId);
  return storage.put({ type: 'upload', expenseId, blob, createdAt: now, attempts: 0, error: null });
}

export async function enqueueDelete(storage, url, now = Date.now()) {
  if (!url) return null;
  const existing = (await storage.list()).find((task) => task.type === 'delete' && task.url === url);
  return existing ?? storage.put({ type: 'delete', url, createdAt: now, attempts: 0, error: null });
}

export async function cancelUploads(storage, expenseId) {
  for (const task of await storage.list()) if (task.type === 'upload' && task.expenseId === expenseId) await storage.remove(task.id);
}

// Procesa la cola en orden. Devuelve { retryLater }: true si quedó algo que conviene reintentar pronto
// (sin conexión, o un borrado que Firestore todavía no confirmó).
//   getExpense(id)          → el gasto actual o undefined si ya no existe
//   upload(blob)            → secure_url (uploadReceipt)
//   deleteRemote(url)       → borra en Cloudinary (deleteReceipt)
//   setReceiptUrl(id, url)  → actualiza el gasto (updateExpense del Context)
export async function runQueue({ storage, getExpense, upload, deleteRemote, setReceiptUrl, now = Date.now() }) {
  let retryLater = false;
  let deletesAvailable = true;

  for (const task of sorted(await storage.list())) {
    if (task.type === 'upload') {
      if (!getExpense(task.expenseId)) {
        // Recién creado, el gasto puede no haber llegado todavía al listado: se espera un poco.
        // Si después de eso no está, se eliminó (también desde otro dispositivo) y la foto no se sube.
        if (now - task.createdAt > ORPHAN_GRACE_MS) await storage.remove(task.id);
        else retryLater = true;
        continue;
      }
      let url;
      try {
        url = await upload(task.blob);
      } catch (error) {
        if (CONNECTION_ERRORS.has(error.code)) return { retryLater: true };
        // Error de Cloudinary (preset, tamaño, configuración): se conserva la foto y se muestra el motivo.
        await storage.put({ ...task, attempts: task.attempts + 1, error: error.message });
        continue;
      }
      const expense = getExpense(task.expenseId);
      await storage.remove(task.id);
      if (!expense) { await enqueueDelete(storage, url, now); retryLater = true; continue; } // Se eliminó mientras subía.
      const previous = expense.receiptUrl;
      setReceiptUrl(task.expenseId, url);
      // El comprobante anterior queda huérfano: se borra cuando Firestore confirme el cambio.
      if (previous && previous !== url) { await enqueueDelete(storage, previous, now); retryLater = true; }
      continue;
    }

    if (task.type === 'delete' && deletesAvailable) {
      try {
        await deleteRemote(task.url);
        await storage.remove(task.id);
      } catch (error) {
        if (CONNECTION_ERRORS.has(error.code)) return { retryLater: true };
        if (error.code === 'not-configured') { deletesAvailable = false; continue; } // Se deja para un servidor que sí borre.
        const attempts = task.attempts + 1;
        // still-referenced: Firestore todavía no aplicó la baja. Si sigue en uso tras varios intentos, se conserva la imagen.
        if (attempts >= MAX_ATTEMPTS) await storage.remove(task.id);
        else { await storage.put({ ...task, attempts, error: error.message }); retryLater = true; }
      }
    }
  }
  return { retryLater };
}
