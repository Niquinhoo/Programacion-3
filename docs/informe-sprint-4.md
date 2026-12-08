# ExpenseTracker — informe de STP4: dispositivos, comprobantes y sensor

**Fecha:** 4 de diciembre de 2026 · **Rama:** `STP4` · **Punto de partida:** `STP3`
en el commit `cdddc6d` · **Proyecto elegido:** la PWA (`pwa/`).

STP4 pide que ExpenseTracker use el dispositivo: fotografiar el comprobante de cada
gasto, guardarlo en la nube y sumar un sensor elegido por el equipo. A diferencia de
los sprints anteriores, la consigna se resuelve **sobre un solo proyecto**. Elegimos
la PWA, y por eso esta rama ya no tiene la app Expo (sigue en las ramas `STP1` y
`STP3`).

Este informe recorre los 21 commits del sprint, uno por uno, y relaciona cada
decisión con la teoría de la cátedra. Para el detalle operativo (cómo configurar
Cloudinary, cómo probar, registros de publicación) está [DISPOSITIVOS.md](../DISPOSITIVOS.md);
para la lectura de tickets con IA, [pwa/docs/lectura-de-tickets.md](../pwa/docs/lectura-de-tickets.md);
la consigna completa está en [requerimientos-sprint-4.md](requerimientos-sprint-4.md).

## Índice

1. [Avance en resumen](#avance-en-resumen)
2. [Marco teórico](#marco-teórico)
3. [Por qué la PWA](#por-qué-elegimos-la-pwa)
4. [Commit por commit](#commit-por-commit)
5. [Lo mismo en React Native](#lo-mismo-en-react-native)
6. [Cumplimiento de las pautas](#cumplimiento-de-las-pautas-de-la-consigna)
7. [Pendientes y límites](#pendientes-y-límites)
8. [Bibliografía](#bibliografía)

## Avance en resumen

| Aspecto | STP3 | STP4 |
| --- | --- | --- |
| Proyectos en la rama | Expo en la raíz y PWA en `pwa/` | Solo la PWA |
| Comprobantes | No existían | Foto con cámara guiada, cámara del sistema o galería; optimizada en el teléfono, guardada en Cloudinary y con su URL en Firestore |
| Lectura del ticket | — | OCR en el teléfono (Tesseract.js) y, si duda, IA en el Worker (agregado, fuera de la consigna) |
| Sensor | — | Vibration API: confirmación al guardar y borrar, vibración por tipo de botón y laboratorio de patrones |
| Sin conexión | Altas y bajas de gastos sincronizadas por Firestore | Además, cola de fotos en IndexedDB que se sube al volver internet (Bonus) |
| Backend propio | Ninguno: el navegador habla directo con Firestore | Un Worker de Cloudflare con dos rutas: borrar comprobantes con firma y leer tickets con IA |
| Publicación | Worker `expense-tracker-pwa-stp3`, deploy a mano | Worker `expense-tracker-pwa-stp4`, con Workers Builds en cada push |

| Historia de STP4 | Estado |
| --- | --- |
| US 1 — Elegir sensor y proyecto | PWA + vibración |
| US 2 — Cloudinary y servicio de carga | Hecha (`cloudinary.js`, preset *unsigned*) |
| US 3 — Fotografiar un comprobante | Hecha (cámara guiada, cámara del sistema y galería) |
| US 4 — Guardar y mostrar el comprobante | Hecha (miniatura en el listado, imagen y visor en el detalle) |
| US 5 — Incorporar el sensor | Hecha; falta probarla en un teléfono Android |
| US 6 — Bonus | Cola offline, edición del comprobante y borrado firmado en Cloudinary |

## Marco teórico

Todo lo de esta sección resume el material de la cátedra en
[programacion3.notion.site](https://programacion3.notion.site/). Los enlaces de
cada tema llevan a la página de origen.

### El mapa de alternativas

La unidad [Introducción al Desarrollo Móvil](https://programacion3.notion.site/introduccion-al-desarrollo-movil)
ordena las opciones en cuatro familias. Cada una apareció para corregir un problema
de la anterior, y las cuatro siguen vigentes porque equilibran de forma distinta
rendimiento, experiencia de uso, costo y velocidad de entrega:

| Criterio | Nativo (Swift, Kotlin) | Híbrido (Cordova, Ionic) | Cross-platform nativo (React Native, Flutter) | PWA |
| --- | --- | --- | --- | --- |
| Interfaz | Componentes nativos | DOM dentro de una WebView | Componentes nativos reales (RN) o lienzo propio (Flutter) | Motor del navegador |
| Rendimiento | El máximo | Medio o bajo en animaciones y listas largas | Cercano al nativo | Alto; limitado en animaciones complejas |
| Código compartido | 0 %: una base por sistema | ~95 % | 80–90 % entre iOS y Android | 100 % entre móvil, escritorio y web |
| Hardware | Directo | Plugins | JSI o módulos nativos | APIs web estándar, más limitadas en iOS |
| Distribución | Tiendas | Tiendas | Tiendas | URL; instalación opcional |
| Costo | Muy alto | Bajo | Moderado | Mínimo |

La misma unidad advierte que la decisión ya no es puramente técnica: casos como el
de Shopify, que en 2026 volvió a Swift y Kotlin argumentando que los agentes de
programación abarataron mantener dos bases de código, muestran que el contexto de
negocio pesa tanto como las características de cada tecnología.

### React y React Native

La página [React Native](https://programacion3.notion.site/react-native) aclara la
confusión más común: React Native no es «React para celulares». Los dos comparten
el modelo (componentes, props, estado, hooks, renderizado declarativo y flujo de
datos en un solo sentido), pero difieren en **qué se dibuja al final**:

| | React (web) | React Native |
| --- | --- | --- |
| Destino del árbol de componentes | Elementos HTML del DOM (`<div>`, `<span>`, `<button>`) | Vistas nativas (`<View>` → `UIView` en iOS / `android.view.View` en Android; `<Text>` → `UILabel` / `TextView`) |
| Estilos | CSS | Objetos de estilo con Flexbox, sin cascada |
| Navegación | URL e historial del navegador (React Router) | Pilas y pestañas nativas (React Navigation) |
| Ejecución | Motor JavaScript del navegador | Hermes, motor diseñado para móviles con bytecode precompilado |
| Acceso al hardware | APIs web, con permiso del navegador | Módulos nativos (Expo SDK) |
| Entrega | Un `build` estático en un servidor | Un binario por plataforma (o Expo Go en desarrollo) |

Meta resume la propuesta con *«Learn once, write anywhere»*, en contraste con el
*«write once, run anywhere»* de Java: no promete que la misma app funcione igual en
todos lados, sino que con un mismo conocimiento se construyan apps que respeten las
convenciones de cada plataforma.

La unidad también repasa la evolución interna de React Native: el **Bridge** original,
que serializaba mensajes entre JavaScript y el código nativo; **Hermes** (opcional
desde la 0.60, en 2019), que redujo los tiempos de arranque; y la **Nueva
Arquitectura** (2021–2023), con **JSI**, **Fabric** y **TurboModules**, que permite
llamadas directas sin pasar por la serialización del Bridge. El caso de Airbnb, que
abandonó React Native en 2018, se presenta no como un fracaso sino como el
diagnóstico de las limitaciones que esa nueva arquitectura vino a resolver.

### Ventajas y desventajas, según la cátedra

**Cross-platform nativo (React Native).**

- A favor: reutiliza la mayor parte del código entre iOS y Android, ofrece una
  experiencia mucho más cercana a la nativa que una WebView y tiene buena
  experiencia de desarrollo (Hot Reload).
- En contra: algunas funciones siguen pidiendo código específico por plataforma,
  sobre todo con hardware o APIs nuevas; depende de una capa mantenida por terceros
  que puede tardar en adoptar novedades del sistema operativo; y cuando algo falla,
  el equipo necesita saber del framework y también de la plataforma nativa.

**PWA.**

- A favor: se distribuye con una URL, sin tiendas, sin procesos de aprobación ni
  comisiones; las actualizaciones llegan al instante; pesa mucho menos que una app
  nativa; y una sola base sirve para móvil, escritorio y web.
- En contra: el soporte no es parejo, y Android/Chrome integran mucho más que
  iOS/Safari (en especial en segundo plano); y el acceso a hardware especializado
  sigue siendo más limitado que en una app nativa.
- Encaja mejor en apps de contenido, productividad, comercio o gestión de datos,
  donde distribuir y mantener fácil vale más que acceder a todo el hardware.
  ExpenseTracker es exactamente ese caso.

### Los tres pilares de una PWA

Según [La Web como Plataforma Abierta](https://programacion3.notion.site/la-web-como-plataforma-abierta),
una PWA es una aplicación web común (en nuestro caso, una SPA con React) que gana
capacidades según lo que soporte el navegador. A eso se lo llama **mejora
progresiva** (*progressive enhancement*): la app nunca deja de funcionar por falta
de una característica. Se apoya en tres piezas:

1. **Web App Manifest**: el JSON que le dice al sistema operativo cómo presentar la
   app instalada (nombre, íconos, colores, modo `standalone`).
2. **Service Worker**: un script que corre en otro hilo, fuera del DOM, y hace de
   proxy entre la app y la red. Permite cachear recursos y trabajar *offline-first*.
   [Service Workers y Estrategias Offline](https://programacion3.notion.site/service-workers-y-estrategias-offline)
   detalla su ciclo de vida (`register` → `install` → `activate`) y que fuera de
   `localhost` exige **HTTPS**.
3. **APIs web de hardware**: cámara (`MediaDevices`), almacenamiento persistente
   (IndexedDB), estado de la red y sensores.

### Dispositivos: permisos, cámara y nube

El módulo [Arquitectura y Dispositivos](https://waltermolina.notion.site/arquitectura-y-dispositivos)
es el soporte directo de este sprint:

- **[Cámara y Captura Multimedia](https://waltermolina.notion.site/camara-y-captura-multimedia).**
  Todo permiso tiene un ciclo de vida: indeterminado → solicitud → diálogo del
  sistema → concedido o denegado. La cátedra recomienda pedirlo ***just-in-time***
  (recién cuando la persona toca la función), anteponer un ***Pre-Permission
  Dialog*** propio que explique para qué se usa, y aplicar **degradación elegante**
  si se rechaza: la app tiene que seguir siendo útil. Para la captura plantea la
  pregunta clave: *¿necesito solo una foto o necesito controlar el proceso de
  captura?* Si alcanza con una foto, se delega al sistema (`expo-image-picker` /
  `<input capture>`); si hay que controlar el encuadre o procesar fotogramas, se
  usa la cámara dentro de la app (`expo-camera` / `getUserMedia()`). Antes de
  guardar, la imagen se optimiza: se redibuja en un `<canvas>` a 1200 px de ancho y
  se exporta con compresión 0,6 (en React Native, `expo-image-manipulator`).
- **[Almacenamiento en la nube](https://waltermolina.notion.site/almacenamiento-en-la-nube).**
  Las bases documentales guardan datos estructurados, no archivos de varios MB. Por
  eso se separan las responsabilidades: la imagen va a **Cloudinary**, que devuelve
  una URL pública (`secure_url`), y esa URL se guarda en **Firestore** junto al
  gasto. La subida se hace con `FormData` y un **Upload Preset unsigned**, sin
  secretos en el cliente. Las **transformaciones por URL** (`w_400`, `q_auto`)
  generan variantes al vuelo, y se combinan con la optimización local en lugar de
  reemplazarla.
- **[Offline First con Cloud Firestore](https://waltermolina.notion.site/offline-first-con-cloud-firestore).**
  Firebase es un *Backend as a Service*: cachea los datos en el dispositivo y los
  sincroniza al volver la conexión, sin que tengamos que escribir esa lógica.

## Por qué elegimos la PWA

La consigna pide elegir un proyecto y desarrollar ahí todo el sprint. Elegimos la
PWA por tres motivos:

1. **Se puede probar y entregar con una URL.** La cámara y los sensores web exigen
   HTTPS, y el Worker de Cloudflare ya lo daba. Cualquiera puede abrir la app sin
   instalar Expo Go ni compilar nada.
2. **El problema elegido pedía controlar la captura.** Para leer el ticket con OCR
   hacía falta una foto que sirva, así que usamos `getUserMedia()`. En la web eso
   no requiere dependencias nativas.
3. **El costo de mantener las dos apps ya no se justificaba.** La teoría lo señala
   como la principal desventaja del desarrollo con varias bases. La consigna aclara
   que el otro proyecto no necesita cambios, así que lo sacamos de esta rama
   (commit `6a0e008`).

La contra conocida es el sensor. Safari no implementa `navigator.vibrate()`, así que
en iPhone la vibración no funciona. Lo resolvimos con mejora progresiva: en iPhone
el interruptor aparece deshabilitado, con un mensaje que explica por qué (detalle
en el commit `90adc81`).

## Commit por commit

Los 21 commits van desde `815e31d` (27/11/2026) hasta `6a0e008` (04/12/2026). Se
agrupan en seis etapas.

| # | Commit | Fecha | Tipo | Resumen |
| --- | --- | --- | --- | --- |
| 1 | `815e31d` | 27/11 | docs | Cierre documental de STP3 |
| 2 | `90adc81` | 27/11 | feat | Vibración al guardar y borrar; interruptor en Ajustes |
| 3 | `5517efb` | 27/11 | feat | Vibración en todos los botones y laboratorio de patrones |
| 4 | `970e838` | 27/11 | docs | Registro de la publicación |
| 5 | `8275abe` | 27/11 | feat | Cámara guiada, OCR, Cloudinary y `receiptUrl` (US 2–4) |
| 6 | `411b909` | 27/11 | docs | Variables de `.env.example` explicadas |
| 7 | `b5b6901` | 27/11 | fix | El parser no toma un producto como comercio |
| 8 | `fa1b8e6` | 27/11 | docs | Workers Builds y prueba de subida |
| 9 | `781220f` | 27/11 | feat | Bonus: cola offline, edición y borrado firmado |
| 10 | `8b15594` | 27/11 | fix | No incrustar todas las variables `VITE_` en el bundle |
| 11 | `97285f0` | 27/11 | docs | Publicación del Bonus e incidente de la clave |
| 12 | `92c3a45` | 28/11 | feat | Comprobantes en WebP y miniaturas livianas |
| 13 | `6cbdb3b` | 28/11 | docs | Prueba en producción de WebP |
| 14 | `b63da39` | 28/11 | feat | Lectura con IA cuando el OCR duda, con cuota |
| 15 | `0037a9a` | 28/11 | chore | Registro de confianza de cada lectura |
| 16 | `e22ebdb` | 28/11 | fix | Cuota ajustada al consumo real |
| 17 | `c417761` | 28/11 | fix | La lectura con IA no queda colgada |
| 18 | `957f0ad` | 28/11 | fix | Confirmación de guardado y Worker en local |
| 19 | `7835845` | 28/11 | fix | No recargar la app mientras se carga un gasto |
| 20 | `4a47617` / `75ee832` | 28/11 | docs / chore | Workers Builds desde GitLab y rebuild |
| 21 | `6a0e008` | 04/12 | chore | Quitar la app React Native de la rama |

### Etapa 1 — Punto de partida

#### `815e31d` — docs: cierre de STP3

Agrega el [informe de STP3](informe-sprint-3.md) y actualiza los README. Deja
asentado el estado del que parte STP4: las dos apps sobre la misma colección de
Firestore, con la PWA funcionando sin conexión.

### Etapa 2 — Sensor: Vibration API (US 1 y US 5)

#### `90adc81` — feat: confirmar con vibración el alta y la baja

**Qué hace.** Un pulso al guardar un gasto y dos al eliminarlo, más un interruptor
«Vibración» en Ajustes. También crea el Worker propio `expense-tracker-pwa-stp4`, sin
pisar el de STP3, y vuelca la consigna en `requerimientos-sprint-4.md`.

**Funciones.**

- [`services/vibration.js`](../pwa/src/services/vibration.js): `isVibrationSupported()`
  y `vibrate(pattern)`. Es el **único** archivo que llama a `navigator.vibrate()`, y
  captura los errores.
- [`hooks/useVibration.js`](../pwa/src/hooks/useVibration.js): combina el soporte
  del navegador con la preferencia guardada en el Context.
- `SettingsScreen.jsx`: si el navegador no soporta la API, el interruptor queda
  deshabilitado y explica por qué.
- Pruebas: `tests/vibration.test.mjs` y la prueba de navegador `checks/vibration.mjs`.

**Respaldo teórico.**

- Las pautas piden que las pantallas no hablen directamente con las APIs del
  sensor, sino a través de servicios, hooks y Context. Por eso hay tres capas:
  servicio → hook → pantalla.
- El interruptor deshabilitado aplica la **mejora progresiva** de *La Web como
  Plataforma Abierta*: en Safari la app funciona igual, solo que sin vibrar.
- La vibración se guarda junto a los demás ajustes, con la persistencia de STP3.

#### `5517efb` — feat: vibrar en todos los botones y probar variaciones

**Qué hace.** Cada botón vibra según su intención (selección, navegación, apertura,
cierre, advertencia, guardado, eliminado, error). Agrega un laboratorio en Ajustes
con 15 patrones, su ritmo dibujado y la opción de escribir un patrón propio.

**Funciones.**

- [`hooks/useButtonVibration.js`](../pwa/src/hooks/useButtonVibration.js): un único
  *listener* en `MainLayout` para todos los botones y enlaces. El atributo
  `data-vibration` de cada elemento elige el patrón, así que ningún botón necesita
  código propio.
- `VIBRATIONS`, `VIBRATION_PATTERNS` y `parsePattern()` en `vibration.js`.
- [`components/VibrationLab.jsx`](../pwa/src/components/VibrationLab.jsx).

**Respaldo teórico.** Es la «investigación» del Paso 1 de la US 5. Delegar el
evento en un único listener reemplaza decenas de manejadores y mantiene la
separación de capas que piden las pautas.

#### `970e838` — docs: registrar la publicación de STP4 desde `5517efb`

Documenta qué versión del Worker quedó publicada y cómo se verificó. En ese momento
el deploy todavía era manual: un push no actualizaba el sitio.

### Etapa 3 — Comprobantes: cámara, optimización y Cloudinary (US 2, 3 y 4)

#### `8275abe` — feat: escanear tickets con OCR y guardar comprobantes en Cloudinary

Es el commit más grande del sprint (+1671 líneas).

**Captura (US 3).**

- [`hooks/useCamera.js`](../pwa/src/hooks/useCamera.js) encapsula
  `navigator.mediaDevices.getUserMedia()`. `cameraSupport()` detecta si existe la
  API; `cameraPermissionState()` consulta `navigator.permissions` para saber si el
  permiso ya estaba dado.
- [`components/receipt-capture/ReceiptCapture.jsx`](../pwa/src/components/receipt-capture/ReceiptCapture.jsx) dibuja
  un recuadro con forma de ticket y
  [`components/receipt-capture/useFrameAnalysis.js`](../pwa/src/components/receipt-capture/useFrameAnalysis.js) analiza el
  video cada 200 ms con [`utils/imageQuality.js`](../pwa/src/utils/imageQuality.js): luz, reflejos,
  contraste, presencia de texto, movimiento y nitidez (varianza del laplaciano). El
  disparador se habilita solo cuando la foto va a servir, y dispara solo si el
  encuadre se mantiene 0,9 s.
- Alternativas: `<input type="file" accept="image/*" capture="environment">` (la
  cámara del sistema) y el mismo `input` sin `capture` (la galería).

**Permisos.**

- *Just-in-time*: el permiso se pide recién al tocar «Escanear ticket».
- *Pre-Permission Dialog*: una pantalla propia explica el uso; se saltea si el
  permiso ya estaba concedido.
- Si se rechaza (`denied`, `unavailable`, `insecure`), se explica cómo habilitarlo
  desde el candado y se ofrece la cámara del sistema, la galería o cargar a mano.

**Optimización.**
[`services/image.js`](../pwa/src/services/image.js) → `optimizeImage()` redimensiona
con `<canvas>` a un máximo de 1200 px y exporta con `toBlob()` en JPEG 0,6.
`fitWidth()` evita agrandar fotos chicas, un caso que el ejemplo de la cátedra
aclara que no contempla.

**Subida (US 2).**
[`services/cloudinary.js`](../pwa/src/services/cloudinary.js) → `uploadReceipt(blob)`
arma un `FormData` con `file` y `upload_preset` y hace `POST` a
`api.cloudinary.com/v1_1/<cloud>/image/upload`. Devuelve errores tipados
(`offline`, `timeout`, `network`, `http`…) y usa un `AbortController` que corta tanto
por cancelación como por *timeout*.

**Guardar y mostrar (US 4).**

- `receiptUrl` entra al modelo del Context y a [`firestore.rules`](../firestore.rules),
  que solo aceptan URLs `https://res.cloudinary.com/...` de hasta 500 caracteres.
- `getReceiptThumbnail()` pide miniaturas por URL para el listado y una imagen más
  grande para el detalle.

**OCR (agregado, fuera de la consigna).**

- [`services/ocr.js`](../pwa/src/services/ocr.js) usa Tesseract.js con el modelo en
  español.
- [`utils/receipt/index.js`](../pwa/src/utils/receipt/index.js) interpreta tickets argentinos:
  total, comercio, fecha y categoría por palabras clave.
- [`StatusBurst.jsx`](../pwa/src/components/StatusBurst.jsx) anima los estados
  *ok*, *revisar* y *falló*.

**Respaldo teórico.** Este commit sigue punto por punto *Cámara y Captura
Multimedia* y *Almacenamiento en la nube*:

| Concepto de la cátedra | Cómo aparece en el código |
| --- | --- |
| ¿Solo una foto o controlar la captura? | Se controla la captura (`getUserMedia`), porque el OCR necesita una foto legible; la cámara del sistema queda como alternativa |
| Ciclo de vida del permiso | `cameraPermissionState()` lee el estado antes de pedir |
| *Just-in-time* y *Pre-Permission Dialog* | Pantalla propia al tocar «Escanear ticket» |
| Degradación elegante | Cámara del sistema → galería → carga manual |
| Optimización con `<canvas>` (1200 px, 0,6) | `optimizeImage()` con los mismos valores |
| Imágenes fuera de Firestore | Blob a Cloudinary, solo la URL a Firestore |
| `FormData` + preset *unsigned* | `uploadReceipt()` |
| Transformaciones por URL | `getReceiptThumbnail()` |
| HTTPS obligatorio | Si el sitio no es seguro, el estado es `insecure` y se ofrece la galería |

#### `411b909` — docs: dónde obtener cada variable de `.env.example`

Explica de dónde sale cada variable `VITE_FIREBASE_*` y `VITE_CLOUDINARY_*`. Responde
a la pauta de que ninguna credencial privada esté en el repositorio: solo se
versiona el ejemplo, sin valores.

#### `b5b6901` — fix: no tomar como comercio una línea de producto

Corrige el parser cuando el OCR lee mal un precio y la línea de un producto parecía
el nombre del comercio. Agrega el caso a `tests/receipt.test.mjs`.

#### `fa1b8e6` — docs: Workers Builds y prueba de subida a Cloudinary

Desde acá cada push a `STP4` compila `pwa/` y publica solo. Es la ventaja de la PWA
que señala la teoría: las actualizaciones llegan al instante, sin pasar por una
tienda.

### Etapa 4 — Bonus: cola offline, edición y borrado (US 6)

#### `781220f` — feat: cola offline de comprobantes, edición desde el detalle y borrado en Cloudinary

**Cola offline.**

- [`services/receiptQueue.js`](../pwa/src/services/receiptQueue.js) guarda en
  **IndexedDB** las tareas `upload` (subir la foto y completar `receiptUrl`) y
  `delete`. Funciones: `enqueueUpload()`, `enqueueDelete()`, `cancelUploads()` y
  `runQueue()`, con hasta 8 intentos (`MAX_ATTEMPTS`).
- [`hooks/useReceiptQueue.js`](../pwa/src/hooks/useReceiptQueue.js) vacía la cola al
  abrir la app, con el evento `online` y al volver a la pestaña.
- `isQueueSupported()` desactiva la cola si el navegador no tiene IndexedDB.

**Edición.**

- El detalle permite agregar, cambiar o quitar el comprobante
  ([`useReceiptPhoto.js`](../pwa/src/pages/expense-detail/useReceiptPhoto.js)).
- `firestore.rules` permite un `update` solo si cambia únicamente `receiptUrl`
  (`diff(...).affectedKeys().hasOnly(['receiptUrl'])`).

**Borrado firmado.**

- [`worker/controllers/deleteReceipt.controller.js`](../pwa/worker/controllers/deleteReceipt.controller.js) atiende
  `POST /api/receipts/delete`.
- `signParams()` firma con SHA-1 usando `CLOUDINARY_API_SECRET`, que vive como
  secreto del Worker.
- `isReceiptReferenced()` consulta Firestore y solo borra imágenes que ningún gasto
  usa.

**Respaldo teórico.**

- La cola aplica *offline-first*, con IndexedDB, la base persistente que la cátedra
  ubica entre los pilares de la PWA. Firestore ya encolaba los datos sin conexión,
  pero no los archivos; la cola cubre ese hueco.
- La consigna aclara que borrar en Cloudinary requiere una carga firmada desde un
  servidor. Por eso la firma vive en el Worker y el *API Secret* nunca llega al
  navegador.

#### `8b15594` — fix: no incrustar todas las variables `VITE_` en el bundle

`cloudinary.js` leía el objeto `import.meta.env` completo, y Vite incrustaba en el
JavaScript público **todas** las variables `VITE_` del build. Ahora lee solo el
*Cloud Name* y el preset, una por una.

**Respaldo teórico.** Es una consecuencia práctica de la arquitectura web: todo lo
que llega al bundle es público. Solo pueden estar del lado del cliente los valores
que no dan permisos, como la configuración web de Firebase o un preset *unsigned*.

#### `97285f0` — docs: publicación del Bonus e incidente de la clave de Cloudinary

Registra el incidente del commit anterior y su resolución en
[DISPOSITIVOS.md](../DISPOSITIVOS.md).

### Etapa 5 — Optimización y lectura con IA

#### `92c3a45` — feat: comprobantes en WebP con miniaturas livianas

**Qué hace.**

- `optimizeImage()` exporta en **WebP**. `encodeCanvas()` cae a JPEG si el navegador
  no codifica WebP (Safari).
- `getReceiptThumbnail()` pide `c_fill,w_144,h_144,q_auto,f_webp` en el listado, 800
  px en el detalle y 1200 px en el visor.
- El preset ahora antepone la carpeta al `public_id`, para que el Worker pueda
  borrar las imágenes.

**Respaldo teórico.** Aplica la combinación que recomienda *Almacenamiento en la
nube*: optimizar en el teléfono antes de subir y pedir variantes por URL al mostrar.

#### `6cbdb3b` — docs: prueba en producción de WebP

Deja constancia de la verificación en el sitio publicado.

#### `b63da39` — feat: leer tickets con IA cuando el OCR duda

**Qué hace.**

- Tesseract lee primero en el teléfono.
- Si la confianza es menor a 80 o faltan datos,
  [`services/aiReceipt.js`](../pwa/src/services/aiReceipt.js) → `readReceiptWithAi()`
  envía la foto a `POST /api/receipts/read`, donde el Worker consulta un modelo de
  Workers AI.

**Controles.**

- [`worker/services/auth/verifyIdToken.js`](../pwa/worker/services/auth/verifyIdToken.js) → `verifyIdToken()` exige una sesión
  anónima de Firebase y valida la firma RS256 con `crypto.subtle`.
- [`worker/services/quota/quota.js`](../pwa/worker/services/quota/quota.js) limita a 10 lecturas por minuto por usuario y por IP (`RATE_LIMIT_PER_MINUTE`).
- Frena en US$0,50 de excedente por mes, con contadores en la colección `aiQuota`,
  cerrada a los clientes.
- Las fotos se reducen a 720 px antes de enviarlas.

**Respaldo teórico.**

- Es un caso de la arquitectura en capas de *Offline First con Cloud Firestore*:
  como el cliente no puede guardar secretos, la lógica que cuesta dinero va a un
  servidor intermedio.
- El orden (primero el teléfono, después la nube) sigue la mejora progresiva: sin
  conexión el OCR local sigue funcionando.

#### `0037a9a` — chore: registrar en el Worker la confianza de cada lectura

Guarda en los logs la confianza de Tesseract, la del modelo, los campos hallados y
los tokens, **sin datos del ticket**. Sirve para calibrar los umbrales con uso real.

#### `e22ebdb` — fix: dos copias de imagen y cuota ajustada al consumo real

El modelo cobraba la imagen una vez por campo de primer nivel: con cuatro campos,
una lectura costaba 39 neuronas y la cuota reservaba 14. Ahora el total va aparte y
el resto en un objeto (unas 21 neuronas). La reserva contempla las dos copias
(`IMAGE_COPIES = 2`) y después se corrige con los tokens cobrados.

#### `c417761` — fix: la lectura con IA no queda colgada

Con una fecha de año en dos cifras, el modelo no terminaba de responder. Ahora la
fecha tiene un largo máximo, el Worker corta a los 10 s y la PWA usa
`AbortSignal.timeout(15000)`. Si se agota el tiempo, avisa que muestra la lectura
del teléfono. Es degradación elegante aplicada a la red.

### Etapa 6 — Experiencia, publicación y orden del repositorio

#### `957f0ad` — fix: confirmación de guardado y Worker en local

La tilde a medio dibujar parecía una flecha: ahora es un disco lleno sobre fondo
sólido. `workerd` no admite constantes exportadas en el módulo principal, así que la
entrada pasa a [`worker/entry.js`](../pwa/worker/entry.js).

#### `7835845` — fix: no recargar la app mientras se carga un gasto

**Problema.** Con la actualización automática del Service Worker, la primera
apertura después de un deploy recargaba la página y se perdía la foto.

**Solución.**

- [`services/appUpdate.js`](../pwa/src/services/appUpdate.js) → `applyWhenIdle()`
  espera a que no haya formulario ni cámara abiertos.
- `vite.config.js` pasa a `registerType: 'prompt'`.

**Respaldo teórico.** *Service Workers y Estrategias Offline* explica que el Service
Worker tiene un ciclo de vida propio, independiente de la pestaña. Por eso la
versión nueva puede quedar instalada y en espera hasta que activarla no
interrumpa a la persona.

#### `4a47617` y `75ee832` — Workers Builds desde GitLab

Workers Builds pasó a leer el repositorio espejo de GitLab. Al reconectarlo, el
directorio raíz volvió a `/` y hubo que ponerlo otra vez en `/pwa`. `75ee832` es un
commit vacío para forzar un build con las variables `VITE_*` cargadas.

#### `6a0e008` — chore: quitar la app React Native de STP4

Borra de la raíz `App.js`, `index.js`, `app.json`, `src/`, `tests/` y la
configuración de Expo, ESLint y TypeScript (−13 918 líneas). Conserva
`firebase.json` y las reglas, porque la PWA usa el mismo Firestore. El deploy no
cambia, porque compila desde `/pwa`.

**Respaldo teórico.** La consigna aclara que solo se evalúa el proyecto elegido.
Mantener dos bases de código sin trabajo nuevo en una de ellas es justamente el
costo que la cátedra atribuye a tener más de una base.

## Lo mismo en React Native

La consigna busca comparar qué ofrece cada plataforma. Esta tabla muestra cómo se
habría resuelto cada pieza de STP4 en la app Expo, con las herramientas que nombra
la cátedra:

| Pieza | PWA (hecho) | React Native / Expo (equivalente) | Diferencia práctica |
| --- | --- | --- | --- |
| Foto delegada al sistema | `<input capture="environment">` | `expo-image-picker` | Las dos son una caja negra; en escritorio, `capture` se ignora |
| Cámara controlada | `getUserMedia()` + `<video>` + `<canvas>` | `expo-camera` + `takePictureAsync()` | En RN hace falta una dependencia nativa; en la web, HTTPS |
| Permiso | `navigator.permissions` y el diálogo del navegador | `useCameraPermissions()` y el diálogo del SO | En la web se rehabilita desde el candado; en el teléfono, desde los ajustes de la app |
| Optimizar | `<canvas>` + `toBlob()` (WebP/JPEG) | `expo-image-manipulator` (`resize`, `compress`) | Mismo resultado; en la web no hay librerías |
| Subir | `FormData` con `Blob` | `FormData` con `{ uri, type, name }` | Mismo endpoint y preset |
| Cola offline | IndexedDB (guarda el `Blob`) | AsyncStorage o SQLite (guardan la URI del archivo) | En RN el archivo ya está en el disco de la app |
| Vibración | `navigator.vibrate()`: solo tiempos, no anda en iOS | `Vibration` o `expo-haptics` (éxito, advertencia, impactos) | RN funciona en iOS y ofrece hápticos más ricos |
| Actualizar | Service Worker, al instante | Binario por tienda u OTA con EAS Update | La PWA no depende de la revisión de una tienda |
| Distribuir | URL pública | Expo Go en desarrollo; tiendas en producción | La PWA se prueba sin instalar nada |

**Conclusión de la comparación.** Para ExpenseTracker la PWA resolvió todo lo pedido
y además permitió el control fino de la cámara sin dependencias nativas. Su punto
débil fue el sensor en iOS. En React Native la vibración habría funcionado en los
dos sistemas, a cambio de un ciclo de distribución más pesado. Eso coincide con lo
que plantea la cátedra: no hay una tecnología superior en todo, sino una que encaja
mejor según los requisitos. Para una app de gestión de datos, la facilidad de
distribución pesó más que el hardware completo.

## Cumplimiento de las pautas de la consigna

| Pauta | Cómo se cumple |
| --- | --- |
| Permisos *just-in-time* y app útil si se rechazan | Se pide al tocar «Escanear ticket»; si se rechaza, quedan la cámara del sistema, la galería y la carga manual |
| Pantallas sin acceso directo a Cloudinary, Firestore ni al sensor | `cloudinary.js`, `vibration.js`, `firebase.js` y `receiptQueue.js` son los únicos que hablan con cada API; las pantallas usan hooks y el Context |
| Ninguna credencial privada en el código | El *API Secret* de Cloudinary y la cuenta de servicio son secretos del Worker; `.env` está en `.gitignore`; el incidente de `8b15594` se corrigió |
| URL pública en el README | [expense-tracker-pwa-stp4.nicotrib699.workers.dev](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev), con HTTPS |
| `DISPOSITIVOS.md` con «Cámara y comprobantes» y «Sensor» | [DISPOSITIVOS.md](../DISPOSITIVOS.md) |
| Trabajo en ramas | Todo el sprint está en `STP4`; `main` solo tiene el README |

## Pendientes y límites

- **Prueba en un teléfono real.** Todo se verificó en Chromium de escritorio, con
  una cámara simulada. Eso **no** reemplaza la prueba en Android y iPhone (cámara,
  permisos, vibración e instalación).
- **Peso de una foto antes y después de optimizar.** Lo pide `DISPOSITIVOS.md`, y
  hay que medirlo en el teléfono.
- **Capturas de los permisos** (diálogo propio, diálogo del navegador y rechazo) en
  el teléfono.
- **Calibrar los umbrales** de `QUALITY_THRESHOLDS` y de la confianza del OCR con
  tickets reales.
- **Reglas de Firestore.** Según [DISPOSITIVOS.md](../DISPOSITIVOS.md), las de
  `firestore.rules` siguen sin publicarse; `firebase.json` apunta a
  `firestore.test.rules`.
- **Comprobantes viejos.** Los que se subieron antes de `92c3a45` no tienen la
  carpeta en el `public_id`, y el Worker no puede borrarlos.

## Bibliografía

**Material de la cátedra** (Walter Molina y Germán Muñoz, Universidad Nacional de
Villa Mercedes, versiones 1.202609 y 1.202611):

- [Introducción al Desarrollo Móvil](https://programacion3.notion.site/introduccion-al-desarrollo-movil)
- [React Native](https://programacion3.notion.site/react-native), en la unidad
  [Inmersión en React Native](https://programacion3.notion.site/Inmersi-n-en-React-Native-3ee28c25041380dbaab5fa406918b2be)
- [La Web como Plataforma Abierta](https://programacion3.notion.site/la-web-como-plataforma-abierta)
  y [Service Workers y Estrategias Offline](https://programacion3.notion.site/service-workers-y-estrategias-offline),
  en [Aplicaciones Web de Primera Clase](https://programacion3.notion.site/aplicaciones-web-de-primera-clase)
- [Arquitectura y Dispositivos](https://waltermolina.notion.site/arquitectura-y-dispositivos):
  [Offline First con Cloud Firestore](https://waltermolina.notion.site/offline-first-con-cloud-firestore),
  [Cámara y Captura Multimedia](https://waltermolina.notion.site/camara-y-captura-multimedia)
  y [Almacenamiento en la nube](https://waltermolina.notion.site/almacenamiento-en-la-nube)
- [Consigna de ExpenseTracker Sprint 4](https://programacion3.notion.site/ExpenseTracker-Sprint-4-42228c25041380f4a1ecdeb389cddfb1)

**Libros recomendados por la cátedra** (sección
[Recursos Extra](https://programacion3.notion.site/3ee28c2504138091a890eece35bab8d9)):

- *React Native for Mobile Development: Creating Stunning Cross-Platform Mobile
  Applications with React Native*, tercera edición.
- *Building Progressive Web Apps: Bringing the Power of Native to the Browser*.

**Referencias citadas por la cátedra:**

- MDN: [`MediaDevices.getUserMedia()`](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia),
  [atributo `capture`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture)
  y [`Navigator.vibrate()`](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate).
- Cloudinary: [Upload Presets](https://cloudinary.com/documentation/upload_presets)
  y [Transformation URL API](https://cloudinary.com/documentation/transformation_reference).
- Shopify Engineering, [*Native is now the future of mobile at Shopify*](https://shopify.engineering/back-to-native) (2026).
- Airbnb Engineering, [*React Native at Airbnb*](https://medium.com/airbnb-engineering/react-native-at-airbnb-f95aa460be1c)
  y [*Sunsetting React Native*](https://medium.com/airbnb-engineering/sunsetting-react-native-1868ba28e30a) (2018).
- [Can I use: Vibration API](https://caniuse.com/vibration) y [What Web Can Do Today](https://whatwebcando.today/).
