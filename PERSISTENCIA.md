# ExpenseTracker — Sprint 3: persistencia

La rama `STP3` tiene la app Expo en la raíz y la PWA en `pwa/`. Las dos comparten el modelo de datos, la colección de Firestore y el comportamiento. [Consigna de la cátedra](https://programacion3.notion.site/ExpenseTracker-Sprint-3-41a28c25041380349619f419429b2ead)

Qué avanzó respecto del sprint anterior: [informe de STP3](docs/informe-sprint-3.md).

## Guía rápida para la revisión

| Qué | Dónde |
| --- | --- |
| PWA de STP3 publicada | [expense-tracker-pwa-stp3.nicotrib699.workers.dev](https://expense-tracker-pwa-stp3.nicotrib699.workers.dev) |
| PWA de STP2 (sigue online, con D1) | [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev) |
| Proyecto de Firebase | `expensetracker-prog3`, Firestore en `southamerica-east1`, colección `expenses` |
| Capturas de la US 6 | [`docs/evidence/stp3/`](docs/evidence/stp3/) |
| Video de la US 6 (PWA) | [Demostración de sincronización sin conexión (MP4)](docs/evidence/stp3/pwa-sincronizacion-offline.mp4) |
| Prueba automática de la US 6 (PWA) | [`pwa/checks/us6-offline.mjs`](pwa/checks/us6-offline.mjs) |

### Ejecutar las apps con Firestore

La configuración web de Firebase no es secreta: identifica al proyecto, pero no da permisos. Lo que protege la base son las reglas. Los `.env` no se versionan, así que hay que crearlos con estos valores:

**`.env` en la raíz (Expo):**

```sh
EXPO_PUBLIC_FIREBASE_API_KEY=AIzaSyBc9G7XPYX1Mu4IF0ZxI3yqVTQR68rVAdY
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=expensetracker-prog3.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=expensetracker-prog3
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=expensetracker-prog3.firebasestorage.app
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=982084469956
EXPO_PUBLIC_FIREBASE_APP_ID=1:982084469956:web:5b9a7039323008096cf591
```

**`pwa/.env` (PWA):** las mismas seis claves, con el prefijo `VITE_FIREBASE_` en lugar de `EXPO_PUBLIC_FIREBASE_`.

```sh
# Expo (raíz): abrir con Expo Go compatible con SDK 57
npm install
npx expo start --clear

# PWA
cd pwa
npm install
npm run dev
```

Sin `.env`, las dos apps funcionan igual, pero guardan los gastos solo en el dispositivo (modo de las US 3 y 4).

### Ver los datos de Firestore

- **Firebase Console:** solo pueden entrar las cuentas invitadas al proyecto. Si la cátedra necesita acceso, hay que agregar su correo en *Configuración del proyecto → Usuarios y permisos*.
- **Sin cuenta, por REST** (lectura, mientras sigan vigentes las reglas de prueba):

  ```sh
  curl "https://firestore.googleapis.com/v1/projects/expensetracker-prog3/databases/(default)/documents/expenses?key=AIzaSyBc9G7XPYX1Mu4IF0ZxI3yqVTQR68rVAdY"
  ```

> **Vigencia:** las reglas de prueba permiten leer y escribir hasta el **20/12/2026 a las 00:00 UTC**. Después Firestore rechaza las lecturas y escrituras remotas hasta que se actualicen las reglas publicadas.

## Estado de las historias

| Historia | Expo | PWA |
| --- | --- | --- |
| US 1 — Context de gastos | Hecha | Hecha |
| US 2 — Registrar y eliminar | Hecha | Hecha |
| US 3 — AsyncStorage | Hecha; falta la prueba de cierre en Expo Go | — |
| US 4 — localStorage | — | Hecha y verificada al cerrar y reabrir la PWA instalada en Chrome para Windows |
| US 5 — Cloud Firestore | Hecha; falta verificarla en Expo Go | Hecha, publicada y verificada contra Firestore |
| US 6 — Pruebas sin conexión | Pendiente en Expo Go en un teléfono | Hecha, con capturas y video |

## 1. Qué se guarda en cada lugar (arquitectura por capas)

| Capa | Qué guarda | Expo | PWA | Por qué |
| --- | --- | --- | --- | --- |
| 1 — Local, clave-valor | Ajustes (`notifications`, `darkMode`) | AsyncStorage | localStorage | Son preferencias de cada dispositivo: no tiene sentido compartirlas |
| 2 — Remota | Gastos | Firestore con caché en memoria | Firestore con caché en IndexedDB | Tienen que ser los mismos en el teléfono y en la PWA, y actualizarse en tiempo real |

Las pantallas no acceden al almacenamiento: solo usan `useExpenses()`. Pasar de almacenamiento local a Firestore cambió el `ExpensesProvider` y nada más.

Las claves locales son las mismas en las dos plataformas:

| Clave | Contenido |
| --- | --- |
| `@expensetracker/settings` | `{ notifications, darkMode }` en JSON |
| `@expensetracker/expenses` | Arreglo de gastos en JSON. Solo se usa sin configuración de Firebase |

**Modelo de datos.** Ambas apps escriben el mismo documento en `expenses`:

```js
{
  title: 'Supermercado',   // string, 1 a 100 caracteres
  amount: 25000,           // número mayor que cero
  category: 'Alimentos',   // Alimentos | Transporte | Servicios | Otros
  notes: null,             // string de hasta 1000 caracteres o null
  createdAt: serverTimestamp(),
}
```

El `id` es el `doc.id` de Firestore. Al leer, el Provider convierte `createdAt` a fecha ISO, así que las pantallas reciben el mismo formato que en la etapa local. El color y el ícono de la categoría no se guardan: salen de la lista de categorías del código. La consigna usa `"Alimentación"` como ejemplo; las apps mantienen `"Alimentos"` desde STP1.

## 2. Hidratación y la bandera `isLoaded`

**React Native.** AsyncStorage es asíncrono, así que el primer render siempre arranca vacío. Un `useEffect` de montaje lee la clave, hace `JSON.parse` y recién entonces marca los datos como cargados. Un segundo `useEffect` guarda con `JSON.stringify` cada vez que cambian los datos, pero solo después de esa lectura. Mientras `isLoaded` sea `false`, Inicio, Gastos y el detalle muestran un `ActivityIndicator`.

Sin ese control, el efecto de guardado corre en el primer render y escribe `[]` en la clave antes de que termine la lectura: se pierden todos los datos guardados. Es el error más común de este patrón. La bandera existe para que el primer guardado ocurra después de la hidratación.

**PWA.** `localStorage` es síncrono, así que se lee directamente en el valor inicial del estado (`useState(() => leerGastos())`). El primer render ya tiene los datos y no hay render vacío. En React Native no se puede hacer igual: `AsyncStorage.getItem()` devuelve una promesa, y el inicializador de `useState` no puede esperarla.

**Con Firestore.** En las dos apps, `isLoaded` pasa a `true` con el primer snapshot de `onSnapshot()`. En la PWA ese snapshot puede venir de IndexedDB, así que llega aunque no haya conexión.

En las dos apps, la lectura local está dentro de `try/catch`. Si el JSON guardado está dañado, la app arranca con la lista vacía y los ajustes por defecto en lugar de romperse.

**US 4 en la PWA instalada (27/11/2026).** Con una compilación local sin Firebase, se instaló la PWA en un perfil de prueba de Chrome para Windows y se abrió en una ventana independiente. Se guardó un gasto de $2.500, se desactivaron las notificaciones y se activó el ajuste de modo oscuro. Se comprobó el JSON de ambas claves en `localStorage`. Después de cerrar la ventana y relanzar la PWA, el gasto se mostró al abrir su enlace de detalle y ambos ajustes conservaron su valor. Al probar JSON inválido en las dos claves, la app abrió con el listado vacío y los ajustes predeterminados.

[Gasto recuperado al reabrir](docs/evidence/stp3/pwa-us4-gasto-reapertura.png) · [Ajustes recuperados al reabrir](docs/evidence/stp3/pwa-us4-ajustes-reapertura.png)

## 3. Conexión con Firestore y tiempo real

| Archivo | Qué hace |
| --- | --- |
| [`src/services/firebase.js`](src/services/firebase.js) | Expo: `initializeApp` + `getFirestore` (caché en memoria) |
| [`pwa/src/services/firebase.js`](pwa/src/services/firebase.js) | PWA: `initializeFirestore` con `persistentLocalCache` (IndexedDB) y `persistentMultipleTabManager`, para que la caché funcione con varias pestañas abiertas |
| [`src/context/ExpensesContext.js`](src/context/ExpensesContext.js), [`pwa/src/context/ExpensesContext.jsx`](pwa/src/context/ExpensesContext.jsx) | `onSnapshot()` sobre `expenses` ordenado por `createdAt` descendente, `addDoc()` con `serverTimestamp()` y `deleteDoc()` |
| [`firebase.json`](firebase.json), [`.firebaserc`](.firebaserc) | Vinculan el repo al proyecto y definen qué reglas se publican |
| [`firestore.test.rules`](firestore.test.rules) | Reglas publicadas: modo de prueba hasta el 20/12/2026 |
| [`firestore.rules`](firestore.rules) | Alternativa estricta: valida el modelo y bloquea la edición |

- **Configuración:** la configuración de la app web sale de variables de entorno (`EXPO_PUBLIC_` en Expo y `VITE_` en la PWA). No está escrita en el código.
- **Tiempo real:** `onSnapshot()` deja una suscripción abierta sobre la colección. Un alta o una baja hecha en la otra app llega sola y actualiza el estado del Provider, sin recargar.
- **Optimistic UI:** el formulario no espera a `addDoc()`. Sin conexión esa promesa no se resuelve hasta que el servidor confirma, y el formulario quedaría colgado. El snapshot local muestra el gasto al instante.
- **Fechas pendientes:** `serverTimestamp()` vale `null` hasta que el servidor confirma. Por eso se lee con `doc.data({ serverTimestamps: 'estimate' })`.
- **Escrituras pendientes:** el Provider expone `pending` a partir de `doc.metadata.hasPendingWrites`, que es la forma de ver la cola de sincronización de Firestore. Las pantallas todavía no lo muestran.
- **Diferencia de caché:** el SDK web guarda la caché en IndexedDB, que no existe en React Native. En Expo la caché vive en memoria: funciona sin conexión mientras la app está abierta, pero lo que no se sincronizó se pierde al cerrarla.

## 4. Pruebas sin conexión (US 6)

| # | Prueba | React Native (Expo Go) | PWA |
| --- | --- | --- | --- |
| 1 | Sin conexión, crear un gasto. ¿Aparece en el listado? | Pendiente | **Sí**, al instante, desde la caché local |
| 2 | Volver a conectar. ¿Aparece en Firestore y en la otra app? | Pendiente | **Sí**: llegó a Firestore con `createdAt` del servidor y apareció sin recargar en otra instancia |
| 3 | Sin conexión, crear un gasto, cerrar la app y volver a abrirla con conexión. ¿Se conservó? | Pendiente (se espera que **no**) | **Sí**: sobrevivió al cierre y se sincronizó al reabrir |
| 4 | Sin conexión, abrir la app desde cero. ¿Se ven los gastos? | Pendiente | **Sí**: el Service Worker sirve la app y Firestore muestra los gastos desde IndexedDB |

### PWA

Las pruebas se repitieron el 27/11/2026 contra la URL publicada de STP3, con Chromium en un perfil persistente de 390 × 844 px. El modo sin conexión se simuló como en DevTools → Offline. El script [`pwa/checks/us6-offline.mjs`](pwa/checks/us6-offline.mjs) consulta Firestore por REST para comprobar en qué momento el gasto llega al servidor. Al terminar, borra los gastos de prueba.

Para repetirlas (desde `pwa/`, con `pwa/.env` y Playwright con Chromium):

```sh
npm run test:us6
```

| 1. Alta sin conexión | 2. Al reconectar | 2. En otra instancia |
| --- | --- | --- |
| ![Gasto creado sin conexión en el listado](docs/evidence/stp3/pwa-us6-1-alta-sin-conexion.png) | ![La misma PWA después de reconectar](docs/evidence/stp3/pwa-us6-2-reconectada.png) | ![Otra instancia recibe el gasto sin recargar](docs/evidence/stp3/pwa-us6-2-otra-instancia.png) |

| 3. Antes de cerrar (sin conexión) | 3. Reabierta con conexión | 4. Apertura sin conexión |
| --- | --- | --- |
| ![Segundo gasto creado sin conexión](docs/evidence/stp3/pwa-us6-3-antes-de-cerrar.png) | ![El gasto sigue después de reabrir](docs/evidence/stp3/pwa-us6-3-reabierta.png) | ![La app abre sin conexión con los gastos guardados](docs/evidence/stp3/pwa-us6-4-apertura-sin-conexion.png) |

Las capturas no muestran un indicador de "sin conexión", porque la interfaz no tiene uno. El estado de la red lo controla el script, y en cada paso comprueba en Firestore que el gasto todavía no llegó (pruebas 1 y 3) o que ya llegó (pruebas 2 y 3). Son capturas de Chromium en computadora, no de un teléfono.

**Video de la PWA publicada.** Dos sesiones independientes de Chromium, una con móvil emulado y otra de escritorio, muestran los cuatro escenarios de la US 6. Se ve el alta sin conexión, la sincronización con Firestore al reconectar, la recuperación de un gasto pendiente tras cerrar y reabrir el navegador y el arranque sin conexión con los gastos guardados. [Ver o descargar el video (39 s, MP4)](docs/evidence/stp3/pwa-sincronizacion-offline.mp4)

### React Native (pendiente en Expo Go)

En un teléfono queda pendiente verificar que los gastos locales de la US 3 se conservan al cerrar y reabrir Expo Go sin configurar Firebase, y completar los cuatro escenarios de la US 6 con Firestore.

1. Con conexión, abrir la app con `npx expo start --clear` y el `.env` cargado. Esperar a que carguen los gastos.
2. **Prueba 1:** activar el modo avión, crear un gasto y comprobar que aparece en el listado. Captura.
3. **Prueba 2:** desactivar el modo avión. Comprobar que el gasto aparece en la PWA abierta en otro dispositivo, y en Firestore Console o por REST. Captura de las dos apps.
4. **Prueba 3:** activar el modo avión, crear otro gasto, cerrar Expo Go desde el selector de apps, desactivar el modo avión y volver a abrir. Anotar si el gasto sigue.
5. **Prueba 4:** activar el modo avión, cerrar Expo Go y abrirlo de nuevo. Anotar si se ven los gastos.

Guardar las capturas en `docs/evidence/stp3/` con el prefijo `expo-us6-` y completar la columna de la tabla.

**Por qué la prueba 3 debería dar distinto.** En la PWA, la escritura pendiente queda guardada en IndexedDB, que sobrevive al cierre. Al reabrir con conexión, el SDK la envía. En React Native no hay IndexedDB, así que `getFirestore()` usa una caché en memoria: la escritura pendiente vive solo en la memoria del proceso. Al cerrar la app desde el selector, el proceso termina y el gasto se pierde antes de llegar al servidor. Por la misma razón, en la prueba 4 la app móvil abierta en modo avión no tiene datos que mostrar, mientras que la PWA los lee de IndexedDB.

Queda pendiente grabar un video o GIF que muestre un gasto creado en Expo Go y su aparición en la PWA.

## 5. Comparación entre versiones

| Concepto | React Native (Expo) | PWA (React + Vite) |
| --- | --- | --- |
| Almacenamiento local | AsyncStorage (asíncrono) | localStorage (síncrono) |
| Hidratación | `useEffect` + bandera `isLoaded` | Valor inicial de `useState` |
| Provider | `App.js`, envolviendo `NavigationContainer` | `main.jsx`, envolviendo la app y su router |
| Confirmar eliminación | `Alert.alert()` | `window.confirm()` |
| Detalle | Se navega con el id y se busca en el Context | `useParams()` y se busca en el Context |
| Variables de entorno | `.env` con `EXPO_PUBLIC_` | `.env` con `VITE_` |
| Caché offline de Firestore | En memoria (se pierde al cerrar) | `persistentLocalCache()` en IndexedDB |
| App sin conexión | Requiere que la app siga abierta | Service Worker + IndexedDB |
| Publicación | Expo Go | Cloudflare Workers |

## Publicación

| Worker de Cloudflare | Rama que lo publica | Contenido |
| --- | --- | --- |
| `expense-tracker-pwa-stp3` | `STP3` (Workers Builds) | Solo archivos estáticos; los gastos van a Firestore |
| `expense-tracker-pwa` | `STP2` (Workers Builds) | STP2: API con D1 |

La configuración de Firebase entra al build de la PWA mediante las variables de build `VITE_FIREBASE_*` de Workers Builds. Para publicar a mano, desde la rama `STP3` y en `pwa/`: `npm run build` y `npx wrangler deploy --config dist/wrangler.json`.

## Verificación

- El 27/11/2026, con Expo `57.0.34`, pasaron `npm test`, `npm run lint`, `npm run typecheck` y `npx expo-doctor` (21/21). Metro sirvió los bundles de Android e iOS en modo local y con Firebase.
- En `pwa/` pasan `npm test` y `npm run build`. `npm run test:ui` pasa con la PWA corriendo en `http://127.0.0.1:5173` sin `.env`. `npm run test:us6` pasa contra la URL publicada.
- `npm run test:offline` falla porque todavía espera que un alta se pierda al recargar. El [informe de STP3](docs/informe-sprint-3.md#comprobaciones-del-27-de-noviembre) explica la causa.
- Después de cambiar desde `STP2`, ejecutá `npm ci` en la raíz y en `pwa/` antes de validar.
- La PWA publicada se probó contra Firestore: un alta en una instancia aparece sin recargar en otra, el documento respeta el modelo y la baja se refleja en las dos.

## Limitaciones conocidas

- **Seguridad:** sin Authentication, que es parte del Bonus, cualquiera que tenga la configuración puede leer y borrar gastos.
- **Configuración incorrecta:** si el `projectId` no existe y hay conexión, el SDK reintenta sin emitir ni snapshot ni error, y las pantallas se quedan en "Cargando gastos…".
- **Modo oscuro:** el switch guarda su valor, pero todavía no aplica un tema oscuro.
- **Notas:** solo la PWA permite cargarlas y las muestra en el detalle.
- **Código de STP2:** `pwa/worker/` y `pwa/migrations/` quedan del STP2. El Worker de STP3 ya no los usa.
