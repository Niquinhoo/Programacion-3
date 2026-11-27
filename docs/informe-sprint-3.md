# ExpenseTracker — progreso de STP3 sobre STP2

**Fecha:** 27 de noviembre de 2026 · **Rama:** `STP3` · **Punto de partida:** `STP2`
en el commit `1097b2a`.

STP2 dejó dos implementaciones separadas: la app Expo de STP1 con datos fijos y una
PWA que guardaba los gastos en D1. STP3 hace que **las dos trabajen sobre los mismos
gastos**, con estado compartido mediante Context, persistencia local y Cloud
Firestore en tiempo real. La PWA está publicada y verificada; la app Expo tiene el
código terminado y le falta la verificación en un teléfono.

El detalle de arquitectura, configuración y pruebas sin conexión está en la
[guía de persistencia](../PERSISTENCIA.md). El estado anterior está en el
[informe de STP2](informe-sprint-2.md).

## Avance en resumen

| Aspecto | STP2 | STP3 |
| --- | --- | --- |
| Datos de la app Expo | Tres gastos fijos en el código; el alta solo mostraba una confirmación | Alta y baja reales, persistidas en AsyncStorage o Firestore |
| Datos de la PWA | API propia en el Worker + D1 | SDK de Firebase contra Firestore, o `localStorage` sin configuración |
| Datos compartidos entre apps | No | Sí: misma colección `expenses` y mismo modelo |
| Actualización | Al cargar y al recibir el evento `online` | En tiempo real con `onSnapshot()` |
| Estado en el cliente | Cada app leía su fuente; la PWA pasaba los gastos por props | `ExpensesProvider` y `useExpenses()` en ambas |
| Eliminar gastos | No | Sí, con confirmación, desde el detalle |
| Ajustes | Filas informativas | Notificaciones y modo oscuro se guardan en el dispositivo |
| Alta sin conexión (PWA) | Rechazada: se conservaba el formulario | Aparece al instante y se sincroniza al reconectar |
| Lectura sin conexión (PWA) | Copia de la última lista en Cache API | Caché de Firestore en IndexedDB |
| Datos iniciales | Supermercado, Combustible e Internet ($75.000) | La lista empieza vacía |
| Backend publicado | Worker con código + D1 | Worker de archivos estáticos + Firestore |

STP2 sigue publicado por separado: STP3 usa un Worker propio y no lo reemplaza.

## Historias de STP3

| Historia | Expo | PWA | Evidencia |
| --- | --- | --- | --- |
| US1 — Context de gastos | Implementada | Implementada | [Provider Expo](../src/context/ExpensesContext.js) · [Provider PWA](../pwa/src/context/ExpensesContext.jsx) |
| US2 — Registrar y eliminar | Implementada | Implementada y probada en navegador | `npm run test:ui` en `pwa/` |
| US3 — AsyncStorage | Implementada; falta la prueba de cierre en Expo Go | — | Solo código y comprobaciones estáticas |
| US4 — localStorage | — | Verificada en la PWA instalada en Chrome para Windows | [Gasto](evidence/stp3/pwa-us4-gasto-reapertura.png) · [Ajustes](evidence/stp3/pwa-us4-ajustes-reapertura.png) |
| US5 — Cloud Firestore | Implementada; falta verificarla en Expo Go | Publicada y verificada contra Firestore | [Guía](../PERSISTENCIA.md#3-conexión-con-firestore-y-tiempo-real) |
| US6 — Pruebas sin conexión | Pendiente en teléfono | Cuatro escenarios correctos | [Resultados y capturas](../PERSISTENCIA.md#4-pruebas-sin-conexión-us-6) · [Video](evidence/stp3/pwa-sincronizacion-offline.mp4) |

"Implementada" indica que el código está en la rama; no que se haya probado en un
dispositivo.

## Qué cambió en el código

### En las dos aplicaciones

- Un `ExpensesProvider` concentra gastos, ajustes, `isLoaded`, `addExpense`,
  `removeExpense` y `updateSetting`. Las pantallas dejaron de importar datos fijos o
  de llamar al servicio HTTP.
- El modelo pasó de `name` y `date` a `title` y `createdAt`.
- Inicio, Gastos y detalle tienen estados de carga y de lista vacía.
- Sin variables de entorno, las apps funcionan en modo local. Con ellas, usan
  Firestore.

### Solo en Expo

- Se agregaron `@react-native-async-storage/async-storage` y `firebase`, y Expo pasó
  de `57.0.32` a `57.0.34`.
- El formulario guarda el gasto y se cierra; antes mostraba un resumen sin guardarlo.

### Solo en la PWA

- Se quitaron el servicio de gastos por HTTP, su copia en Cache API, el aviso de
  copia sin conexión y los datos de ejemplo.
- `wrangler.jsonc` ya no declara código de Worker ni D1.
- Se agregó [`checks/us6-offline.mjs`](../pwa/checks/us6-offline.mjs)
  (`npm run test:us6`).

## Commits sobre STP2

| Commit | Fecha | Aporte |
| --- | --- | --- |
| `e62334f` | 20/11 | Quita los gastos de ejemplo |
| `659dad8` | 20/11 | Context, persistencia local y Firestore en ambas apps |
| `83830f5` | 20/11 | Proyecto de Firebase, reglas y documentación |
| `3d4a241` | 20/11 | Worker propio para STP3 |
| `57af7d0` | 20/11 | Registro de Workers Builds |
| `083a676` | 20/11 | Prueba automática y capturas de US6 |
| `e39ef35` | 22/11 | Video de sincronización de la PWA |
| `cdddc6d` | 27/11 | Persistencia verificada en la PWA instalada |

## Comprobaciones del 27 de noviembre

Se ejecutaron sobre una copia limpia del commit `cdddc6d`, con las dependencias de
los `package-lock.json` (`npm ci`), Node.js `24.20.0` y sin `.env`.

| Comprobación | Resultado |
| --- | --- |
| Raíz: `npm test` | Correcto |
| Raíz: `npm run lint` | Correcto |
| Raíz: `npm run typecheck` | Correcto |
| Raíz: `npx expo-doctor` | 21/21 |
| PWA: `npm test` | 5/5 |
| PWA: `npm run build` | Correcto, con aviso de un archivo JS mayor que 500 kB |
| PWA: `npm run test:ui` | Correcto, contra el preview local y con Chrome instalado¹ |
| PWA: `npm run test:offline` | **Falla**: la prueba quedó desactualizada (ver abajo)¹ |
| Las dos URL publicadas (STP2 y STP3) | Responden HTTP 200 |

¹ El Chromium de Playwright no estaba instalado: en la copia de verificación se
lanzó el navegador con `channel: 'chrome'`. Los scripts del repositorio no cambiaron.

`npm run test:us6` no se repitió en esta revisión porque escribe en el Firestore del
proyecto. Su última ejecución está registrada en la
[guía de persistencia](../PERSISTENCIA.md#verificación).

**`test:offline`.** La prueba carga un gasto sin conexión, recarga y espera "No se
encontró el gasto", es decir, que el alta viva solo en memoria. Desde la US4 el gasto
se conserva en `localStorage`, así que esa espera vence. En la copia de verificación,
al cambiarla para esperar el gasto guardado, la prueba terminó correctamente. Falta
aplicar la corrección en el repositorio.

**Instalaciones anteriores.** Una copia que conserve el `node_modules` de STP2 falla
en `lint`, `typecheck` y el build porque no tiene `firebase` ni AsyncStorage. Hay que
ejecutar `npm ci` en la raíz y en `pwa/`.

## Costo del cambio en la PWA

| Archivo JS principal del build | STP2 (`1097b2a`) | STP3 (`cdddc6d`) |
| --- | ---: | ---: |
| Minificado | 340,87 kB | 906,35 kB |
| Con gzip | 108,18 kB | 277,80 kB |
| Precache del Service Worker | 356,58 KiB | 908,69 KiB |

Los dos builds se generaron sin `.env`. El aumento coincide con la incorporación
del SDK de Firebase. No se midió Lighthouse en STP3, así que no se compara con el
[resultado de STP2](informe-sprint-2.md#lighthouse-mobile).

## Diferencias y retrocesos respecto de STP2

- **Datos de D1:** no se migraron a Firestore. Los gastos cargados en STP2 siguen
  solo en la versión de STP2.
- **Aviso sin conexión:** la PWA de STP3 ya no indica en pantalla que está sin red ni
  qué gastos faltan sincronizar. El Provider expone `pending`, pero no se muestra.
- **Notas:** se cargan y se ven en la PWA. La app Expo no tiene el campo ni las
  muestra en el detalle.
- **Modo oscuro:** guarda la preferencia, pero no cambia el tema.
- **Seguridad:** sin autenticación y con reglas de prueba, cualquiera con la
  configuración puede leer y escribir hasta el 20/12/2026; después Firestore rechaza
  los accesos. Ver [limitaciones](../PERSISTENCIA.md#limitaciones-conocidas).
- **Código heredado:** `pwa/worker/` y `pwa/migrations/` ya no se publican, aunque
  una prueba todavía valida el Worker.

## Pendientes

- [ ] En Expo Go: cerrar y reabrir sin Firebase para comprobar la US3.
- [ ] En Expo Go: verificar la US5 y completar los cuatro escenarios de la US6, con
  capturas ([pasos](../PERSISTENCIA.md#react-native-pendiente-en-expo-go)).
- [ ] Grabar un gasto creado en Expo Go apareciendo en la PWA.
- [ ] Actualizar `pwa/checks/offline.mjs` al comportamiento con `localStorage`.
- [ ] Antes del 20/12/2026, decidir si se publican las reglas de
  [`firestore.rules`](../firestore.rules) o se extiende la vigencia.

Las pruebas en un teléfono pendientes de STP2 siguen registradas en su
[informe](informe-sprint-2.md#pendientes-para-el-teléfono-y-la-entrega).
