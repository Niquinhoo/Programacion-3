# ExpenseTracker — Sprint 3

La rama `STP3` contiene Expo en la raíz y la PWA en `pwa/`. [Consigna de la cátedra](https://programacion3.notion.site/ExpenseTracker-Sprint-3-41a28c25041380349619f419429b2ead)

## Estado actual

| Historia | Estado |
| --- | --- |
| US 1 — Context de gastos | Hecha en ambas apps |
| US 2 — Registrar y eliminar | Hecha en ambas apps |
| US 3 — AsyncStorage (Expo) | Hecha; falta probar el cierre desde el selector de apps en Expo Go |
| US 4 — localStorage (PWA) | Hecha y verificada en el navegador |
| US 5 — Cloud Firestore | Proyecto configurado. Probado en la PWA (alta, tiempo real y baja); falta Expo Go y publicar en Cloudflare |
| US 6 — Pruebas sin conexión | Pendiente: hay que hacerlas en el teléfono y en la PWA, con capturas |

## Arquitectura por capas

| Capa | Qué guarda | Expo | PWA | Por qué |
| --- | --- | --- | --- | --- |
| 1 — Local, clave-valor | Ajustes (`notifications`, `darkMode`) | AsyncStorage | localStorage | Son preferencias de cada dispositivo: no tiene sentido compartirlas |
| 2 — Remota | Gastos | Firestore con caché en memoria | Firestore con caché en IndexedDB | Tienen que verse iguales en el teléfono y en la PWA, en tiempo real |

Las pantallas no conocen ninguna de las dos capas: solo usan `useExpenses()`. La migración a Firestore cambió el Provider y nada más.

**Modo sin configuración.** Si faltan las variables de Firebase, `db` vale `null` y el Provider guarda los gastos en la capa 1, igual que en las US 3 y 4. Así la app funciona antes de crear el proyecto de Firebase, y las pruebas locales no escriben en la nube. Cuando las variables existen, los gastos ya no se guardan localmente.

## Modelo de datos

Ambas apps escriben el mismo documento en la colección `expenses`:

```js
{
  title: 'Supermercado',   // string, 1 a 100 caracteres
  amount: 25000,           // número mayor que cero
  category: 'Alimentos',   // Alimentos | Transporte | Servicios | Otros
  notes: null,             // string de hasta 1000 caracteres o null
  createdAt: serverTimestamp(),
}
```

El `id` es el `doc.id` de Firestore. Al leer, el Provider convierte `createdAt` a fecha ISO, así que las pantallas reciben lo mismo que en la etapa local. También agrega `pending` a partir de `doc.metadata.hasPendingWrites`, que indica si el gasto todavía no llegó al servidor. Ese campo no se guarda. El color y el ícono de la categoría no se guardan.

> **Para revisar:** el ejemplo de la consigna usa la categoría `"Alimentación"`; las apps usan `"Alimentos"` desde STP1. Si la cátedra exige los nombres exactos, hay que cambiar `src/data/categories.js`, `pwa/src/data/categories.js` y `firestore.rules`.

## Context

Cada app monta un `ExpensesProvider`: en `App.js` envuelve `NavigationContainer` y en `main.jsx` envuelve la app con el router. `useExpenses()` entrega `expenses`, `settings`, `isLoaded`, `addExpense`, `removeExpense` y `updateSetting`.

Las claves locales son las mismas en las dos plataformas:

| Clave | Contenido |
| --- | --- |
| `@expensetracker/expenses` | Arreglo de gastos en JSON (solo en el modo sin configuración) |
| `@expensetracker/settings` | `{ notifications, darkMode }` en JSON |

## Hidratación y la bandera `isLoaded`

**React Native.** AsyncStorage es asíncrono, así que el primer render siempre arranca vacío. Un `useEffect` de montaje lee la clave, hace `JSON.parse` y recién entonces marca los datos como cargados. Otro `useEffect` guarda con `JSON.stringify` cada vez que cambian los datos, pero solo después de esa lectura. Mientras tanto, Inicio, Gastos y el detalle muestran un `ActivityIndicator`. Hay una bandera para los ajustes y otra para los gastos, e `isLoaded` es `true` cuando las dos lo son.

Sin ese control, el efecto de guardado corre en el primer render y escribe `[]` antes de que termine la lectura: se pierden todos los datos. *(Pendiente: reproducirlo a propósito en Expo Go y dejar la captura acá.)*

**PWA.** `localStorage` es síncrono, así que se lee en el valor inicial del estado (`useState(() => leerGastos())`). El primer render ya tiene los datos, así que no hay render vacío. En React Native no se puede hacer igual: `AsyncStorage.getItem()` devuelve una promesa, y el inicializador de `useState` no puede esperarla.

**Con Firestore.** En las dos apps, `isLoaded` pasa a `true` con el primer snapshot. En la PWA ese snapshot puede venir de la caché de IndexedDB, así que llega aunque no haya conexión.

En las dos apps, la lectura local está dentro de `try/catch`. Si el JSON guardado está dañado, la app arranca con la lista vacía y los ajustes por defecto en lugar de romperse.

## Conexión con Firestore

| Archivo | Qué hace |
| --- | --- |
| `src/services/firebase.js` | Expo: `initializeApp` + `getFirestore` (caché en memoria) |
| `pwa/src/services/firebase.js` | PWA: `initializeApp` + `initializeFirestore` con `persistentLocalCache` (IndexedDB) y `persistentMultipleTabManager`, para que la caché funcione con la PWA abierta en varias pestañas |
| `src/context/ExpensesContext.js` y `pwa/src/context/ExpensesContext.jsx` | Lectura con `onSnapshot()` ordenada por `createdAt` descendente, alta con `addDoc()` y baja con `deleteDoc()` |
| `firebase.json`, `.firebaserc` | Vinculan el repo al proyecto y definen las reglas que se publican |
| `firestore.test.rules` | Reglas publicadas (modo de prueba hasta el 20/12/2026) |
| `firestore.rules` | Alternativa estricta: valida el modelo y bloquea la edición |

- **Tiempo real:** `onSnapshot()` queda suscrito a la colección. Un alta o baja hecha en la otra app llega sola y actualiza el estado, sin recargar.
- **Optimistic UI:** el formulario no espera a `addDoc()`. Sin conexión esa promesa no se resuelve hasta que el servidor confirma, y el formulario quedaría colgado. El snapshot local muestra el gasto al instante.
- **Fechas pendientes:** `serverTimestamp()` vale `null` hasta que el servidor confirma. Por eso se lee con `doc.data({ serverTimestamps: 'estimate' })`.
- **Diferencia de caché:** el SDK web guarda la caché en IndexedDB, que no existe en React Native. En Expo la caché vive en memoria: funciona sin conexión mientras la app está abierta, pero lo que no se sincronizó se pierde al cerrarla. La US 6 lo va a comprobar en la prueba 3.

## Configuración de Firebase

Se configuró con Firebase CLI el 20/11/2026:

| Recurso | Valor |
| --- | --- |
| Proyecto | `expensetracker-prog3` (nombre visible: ExpenseTracker) |
| Base de datos | Firestore nativo `(default)` en `southamerica-east1` (São Paulo) |
| App web | `expense-tracker-web`; Expo y la PWA usan la misma configuración |
| Reglas publicadas | `firestore.test.rules`: modo de prueba, lectura y escritura abiertas **hasta el 20/12/2026** |

`firebase.json` y `.firebaserc` dejan el proyecto vinculado. Para volver a publicar las reglas:

```sh
firebase deploy --only firestore
```

`firestore.rules` queda como alternativa más estricta: valida el modelo y bloquea la edición. Para usarla, cambiá `"rules"` en `firebase.json` y volvé a publicar. **Antes del 20/12/2026** hay que extender la fecha de `firestore.test.rules` o pasar a `firestore.rules`. Si no, Firestore rechaza todas las lecturas y escrituras.

### Variables de entorno

Los valores salen de `firebase apps:sdkconfig WEB`. Ya están cargados en `.env` (Expo) y `pwa/.env` (PWA), que están en `.gitignore`. En git solo van los `.env.example`.

| Dato de Firebase | Expo (`.env` en la raíz) | PWA (`pwa/.env`) |
| --- | --- | --- |
| `apiKey` | `EXPO_PUBLIC_FIREBASE_API_KEY` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `VITE_FIREBASE_PROJECT_ID` |
| `storageBucket` | `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | `VITE_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `VITE_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `EXPO_PUBLIC_FIREBASE_APP_ID` | `VITE_FIREBASE_APP_ID` |

En otra computadora, copiá `.env.example` a `.env` y completalo con la salida de `firebase apps:sdkconfig WEB`. Después de cambiar un `.env`, reiniciá `npx expo start --clear` y `npm run dev`.

### Pendiente

1. **Cloudflare.** STP3 se publica en su propio Worker, `expense-tracker-pwa-stp3`, y STP2 sigue online en `expense-tracker-pwa`:

   | Worker | URL | Contenido |
   | --- | --- | --- |
   | `expense-tracker-pwa-stp3` | [expense-tracker-pwa-stp3.nicotrib699.workers.dev](https://expense-tracker-pwa-stp3.nicotrib699.workers.dev) | STP3: solo archivos estáticos; los gastos van a Firestore |
   | `expense-tracker-pwa` | [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev) | STP2: API con D1; Workers Builds publica la rama `STP2` |

   El 20/11/2026, STP3 se publicó con Wrangler (versión `53853167`) y se probó contra Firestore en su URL. El Worker de STP2 volvió a su última versión (`cbe0abe9`). Para que los pushes a `STP3` se publiquen solos, falta conectar Workers Builds al Worker nuevo, **después de pushear** el `pwa/wrangler.jsonc` que lo nombra:
   - Repositorio `Niquinhoo/Programacion-3`, rama de producción `STP3` y directorio raíz `pwa`.
   - Build command `npm run build` y deploy command `npx wrangler deploy --config dist/wrangler.json`.
   - Las seis variables `VITE_FIREBASE_*` como variables de build.

   Si se conecta antes del push, el build usa el `wrangler.jsonc` viejo, que todavía apunta a `expense-tracker-pwa`.
2. **API key (opcional).** En Google Cloud Console, restringir la API key a los referrers `expense-tracker-pwa.nicotrib699.workers.dev/*` y `localhost`. Ojo: Expo Go no envía referrer. Si se restringe la key, la app móvil necesita otra key sin esa restricción.

### Decisiones abiertas para revisar

- **Worker y D1:** `pwa/wrangler.jsonc` y `pwa/worker/index.js` siguen sirviendo la API `/api/expenses` de STP2 sobre D1, que la PWA ya no usa. Se dejaron para no cambiar el deploy sin tu revisión. Para servir solo archivos estáticos, habría que quitar `main`, `run_worker_first` y `d1_databases`. La base D1 no se borra al sacarla de la configuración.
- **Deploy automático:** `STP2` se publica sola desde git. Revisá en Cloudflare qué rama dispara la publicación antes de pushear `STP3`.
- **Seguridad:** sin Authentication, cualquiera que tenga la configuración puede leer y borrar gastos. Las reglas solo validan la forma de los documentos. Authentication es parte del Bonus.
- **Indicador de pendientes:** cada gasto ya trae `pending`, pero las pantallas todavía no lo muestran.
- **Modo oscuro:** el switch guarda su valor, pero todavía no aplica un tema oscuro.

## Pruebas de la US 6

| # | Prueba | React Native | PWA |
| --- | --- | --- | --- |
| 1 | Sin conexión, crear un gasto. ¿Aparece en el listado? | Pendiente | Pendiente |
| 2 | Volver a conectar. ¿Aparece en Firestore Console y en la otra app? | Pendiente | Pendiente |
| 3 | Sin conexión, crear un gasto, cerrar la app y volver a abrirla con conexión. ¿Se conservó? | Pendiente (se espera que **no**, por la caché en memoria) | Pendiente (se espera que **sí**, por IndexedDB) |
| 4 | Sin conexión, abrir la app desde cero. ¿Se ven los gastos? | Pendiente | Pendiente |

Faltan las capturas y el video o GIF con las dos apps abiertas a la vez.

## Comparación entre versiones

| Concepto | React Native (Expo) | PWA (React + Vite) |
| --- | --- | --- |
| Almacenamiento local | AsyncStorage (asíncrono) | localStorage (síncrono) |
| Hidratación | `useEffect` + bandera | Valor inicial de `useState` |
| Provider | `App.js`, envolviendo `NavigationContainer` | `main.jsx`, envolviendo la app y su router |
| Confirmar eliminación | `Alert.alert()` | `window.confirm()` |
| Detalle | Se navega con el id y se busca en el Context | `useParams()` y se busca en el Context |
| Variables de entorno | `.env` con `EXPO_PUBLIC_` | `.env` con `VITE_` |
| Caché offline de Firestore | En memoria | `persistentLocalCache()` (IndexedDB) |
| Hosting | Expo Go | Cloudflare Workers |

## Verificación

- `npm test`, `npm run lint`, `npm run typecheck` y `npx expo-doctor` pasan en la raíz.
- En `pwa/`: `npm test` y `npm run build` pasan. `npm run test:ui` también, con la PWA en `http://127.0.0.1:5173` y sin `.env`. Esa prueba comprueba que el detalle sigue funcionando al recargar `/expenses/:id`.
- En la PWA se comprobó en Chromium que el switch se conserva al recargar, que las dos claves aparecen en Local Storage y que un JSON dañado no rompe la app.
- `npx expo export --platform android` arma el bundle con `firebase` y con las variables `EXPO_PUBLIC_` incluidas.
- Se probó la PWA con una configuración falsa y la red cortada: el primer snapshot sale de IndexedDB, el alta aparece al instante (Optimistic UI) y no se escribe nada en `localStorage`.
- **Prueba contra Firestore real (PWA, 20/11/2026):** dos contextos de Chromium aislados abrieron la PWA. El gasto creado en uno apareció en el otro sin recargar. Por REST se comprobó que el documento tenía exactamente `title`, `amount` (número), `category`, `notes` (`null`) y `createdAt` (timestamp del servidor). La baja desde el segundo contexto lo borró en el primero y en Firestore. La colección quedó vacía. Es evidencia web, no reemplaza las pruebas en Expo Go.
- **Si la configuración está mal** (por ejemplo, un `projectId` inexistente) y hay conexión, el SDK reintenta sin emitir ni snapshot ni error, y las pantallas se quedan en "Cargando gastos…". Si pasa eso, revisá las variables y la pestaña Network (`firestore.googleapis.com`).
