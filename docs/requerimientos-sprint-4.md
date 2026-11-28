# ExpenseTracker — requerimientos del Sprint 4

**Fuente:** [ExpenseTracker Sprint 4](https://programacion3.notion.site/ExpenseTracker-Sprint-4-42228c25041380f4a1ecdeb389cddfb1), consultada el 27 de noviembre de 2026.
**Rama de trabajo:** `STP4`, creada desde `STP3` (commit `815e31d`).
**Elección del equipo:** proyecto React (PWA), sensor o capacidad **Vibraciones**.
**Estado:** US 2 a US 5 implementadas y pendientes de prueba en un teléfono ([detalle](../DISPOSITIVOS.md)). US 6 (Bonus): cola sin conexión, cambiar o quitar el comprobante y borrado en Cloudinary desde el Worker ([detalle](../DISPOSITIVOS.md#bonus-4)). US 1: falta registrar la planilla.

Es un relevamiento completo, redactado con palabras propias. Ante cualquier
diferencia vale la página de la cátedra. Las
[notas del equipo](#notas-del-equipo-fuera-de-la-consigna) no forman parte de ella.

## Requisitos previos

Hay que tener terminado el Sprint 3 (persistencia local y Cloud Firestore) y haber
leído estas secciones del módulo «Arquitectura y Dispositivos»:

- **Cámara y Captura Multimedia:** permisos (solicitud *just-in-time*,
  *Pre-Permission Dialog* y degradación elegante), `expo-image-picker`,
  `<input capture>` y optimización local de imágenes.
- **Almacenamiento en la nube:** por qué las imágenes no van a Firestore, *Upload
  Preset unsigned*, carga con `FormData` y transformaciones por URL de Cloudinary.

Se necesita una computadora, un teléfono Android o iOS (con Expo Go si se elige React
Native), internet, el proyecto de Firebase del Sprint 3 y una cuenta gratuita de
Cloudinary.

## Objetivos

ExpenseTracker debe empezar a aprovechar el dispositivo: cada gasto puede tener un
comprobante fotografiado y guardado en la nube, y cada equipo incorpora un sensor o
capacidad. A diferencia de los sprints anteriores, **se trabaja sobre un solo
proyecto** (PWA o React Native), el que se registre en la planilla.

La aplicación elegida tiene que poder:

- Fotografiar un comprobante, o elegirlo de la galería, al registrar un gasto.
- Pedir el permiso de cámara en el momento adecuado y seguir funcionando si se
  rechaza.
- Optimizar la imagen en el dispositivo antes de enviarla.
- Guardar la imagen en Cloudinary y su URL en Firestore, junto con el gasto.
- Mostrar el comprobante en el listado y en el detalle.
- Usar el sensor o capacidad elegido.

## Criterios de evaluación

- Progreso individual.
- Trabajo colaborativo, si se trabaja en grupo.
- Permisos pedidos *just-in-time* y app útil cuando se rechazan.
- Pantallas que no hablen directamente con Cloudinary, Firestore ni las API del
  sensor, sino mediante servicios, *custom hooks* y el Context.
- Todo el trabajo en el proyecto registrado en la planilla.
- Ninguna credencial privada de Cloudinary (API Key o API Secret) en el código ni en
  el repositorio.

Se puede trabajar solo o en grupo. Si algo no se conoce o no se entiende, hay que
avisar cuanto antes para recibir ayuda.

## Fuera del alcance

- El proyecto no elegido no se evalúa ni necesita cambios, aunque ambos sigan usando
  la misma colección de Firestore.
- Para la cámara alcanza con delegar la captura al sistema (`expo-image-picker` o
  `<input capture>`). `expo-camera` y `getUserMedia()` son opcionales.
- Borrar la imagen de Cloudinary al eliminar un gasto (requiere una operación firmada
  desde un servidor).
- Cola de subida de imágenes sin conexión (es parte del Bonus).
- Reconocimiento automático del texto del ticket (OCR).
- Notificaciones push (son parte del Bonus).

## Entregable

- El mismo repositorio del proyecto elegido (React Native del Sprint 1 o PWA del
  Sprint 2), con este trabajo en una rama; la fuente da como ejemplo
  `feature/sprint4-dispositivos`. Se valora el trabajo en ramas.
- Un archivo `DISPOSITIVOS.md` con dos secciones:
  - **Cámara y comprobantes**
    - Librería o API usada para la cámara y por qué, relacionándolo con si hace falta
      solo una foto o controlar el proceso de captura.
    - Gestión de permisos: cuándo se piden, qué ve la persona y qué pasa si los
      rechaza. Con capturas.
    - Cómo se optimiza la imagen, con el peso de una foto antes y después.
    - Cómo se sube a Cloudinary y cómo se relaciona con el gasto en Firestore.
    - Qué pasa al intentar guardar sin conexión un gasto con comprobante.
  - **Sensor:** todo lo del [paso 3 de la US 5](#paso-3-documentar).
- Si se elige la PWA, la URL pública actualizada en su README. La cámara y la mayoría
  de los sensores solo funcionan con HTTPS.
- Evidencia de participación individual.
- Exposición grupal ([cierre del proyecto](#cierre-del-proyecto-integrador)).

## Requerimientos del producto

Las personas que probaron la app piden poder guardar la foto del ticket junto al
gasto para consultarla cuando la necesiten. Además, Producto quiere explorar qué otras
capacidades del dispositivo aportan valor.

### Arquitectura de los comprobantes

1. La foto se captura con la cámara y se optimiza en el dispositivo.
2. La imagen optimizada se envía a Cloudinary, que devuelve una URL pública
   (`secure_url`).
3. La URL se guarda en Firestore con el resto del gasto.

```text
Cámara o galería → optimización local → Cloudinary → secure_url
→ addDoc en Firestore → onSnapshot: listado y detalle
```

### Modelo de datos

Respecto del Sprint 3 se agrega un solo campo: `receiptUrl`.

| Campo | Contenido |
| --- | --- |
| `id` | `doc.id` de Firestore |
| `title` | Texto |
| `amount` | Número, no texto |
| `category` | Texto (la fuente usa `"Alimentación"` como ejemplo) |
| `notes` | Texto |
| `createdAt` | `serverTimestamp()` |
| `receiptUrl` | URL de Cloudinary, o `null` si no hay comprobante |

En Firestore se guarda **solo la URL**, nunca la imagen ni su versión en base64. Los
gastos del Sprint 3, o creados desde la otra app, no tienen `receiptUrl`: se tratan
igual que un gasto sin comprobante.

### Equivalencias entre proyectos

| Concepto | React Native (Expo) | PWA (React + Vite) |
| --- | --- | --- |
| Capturar una foto | `launchCameraAsync()` de `expo-image-picker` | `<input type="file" accept="image/*" capture="environment">` |
| Elegir de la galería | `launchImageLibraryAsync()` | El mismo `input`, sin `capture` |
| Pedir el permiso | `requestCameraPermissionsAsync()` | Lo gestiona el navegador o el sistema al abrir la cámara |
| Resultado de la captura | URI local (`file:///...`) | Objeto `File` |
| Optimizar | `expo-image-manipulator` | `<canvas>` y `toBlob()` |
| Archivo en `FormData` | `{ uri, type: "image/jpeg", name: "receipt.jpg" }` | El `Blob` o `File` |
| Vista previa | `<Image source={{ uri }} />` | `URL.createObjectURL(file)` |
| Variables de entorno | `EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME` y `EXPO_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | `VITE_CLOUDINARY_CLOUD_NAME` y `VITE_CLOUDINARY_UPLOAD_PRESET` |

## Historias de usuario

### US 1 — Elegir el sensor y el proyecto (`#per-s4-us1`)

**Modalidad sugerida:** colaborativa.

Como equipo queremos definir el proyecto y el sensor, porque de esa decisión depende
todo el sprint.

**Tareas**

1. Elegir un sensor o capacidad de la lista y el proyecto donde implementarlo.
2. Antes de decidir, investigar si está disponible en esa plataforma (Expo Go,
   Android, iOS, navegadores). Para la PWA se puede partir de
   [whatwebcando.today](https://whatwebcando.today/).
3. Completar en la fila del grupo de la
   [planilla de grupos](https://docs.google.com/spreadsheets/d/1n_Dt_MQaS_HC_cXwKmhoncUeeGfLXFhddXZ02g99xCo/edit?usp=sharing)
   las columnas `Sensores` y `Proyecto` (React o React Native).

| Sensor o capacidad | Idea de uso |
| --- | --- |
| Geolocalización | Guardar dónde se hizo el gasto y mostrarlo en el detalle |
| **Vibraciones** (elegido) | **Confirmar con una vibración que un gasto se guardó o se eliminó** |
| Grabación de video | Adjuntar un video corto del producto o comprobante |
| Lectura de QR | Completar datos del formulario desde el QR de una factura o pago |
| Grabación de audio | Agregar una nota de voz en lugar de escribirla |
| Bluetooth | Recibir datos de un dispositivo cercano, como un lector o una balanza |
| NFC | Registrar un gasto acercando una etiqueta configurada con una categoría |
| Portapapeles o captura de pantalla | Copiar el resumen de un gasto o pegar un monto de otra app |
| Movimiento o posición | Agitar el teléfono para abrir el alta |
| Sensor de luz | Activar el modo oscuro según la luz ambiente |
| Batería | Evitar subidas o bajar la calidad con batería baja |
| Red | Avisar que no hay conexión y deshabilitar la carga de comprobantes |
| Autenticación biométrica | Pedir huella o rostro para abrir la app o eliminar un gasto |

- Dos grupos no pueden tener el mismo sensor en el mismo proyecto; sí en proyectos
  distintos. Antes de anotarse hay que revisar lo ya cargado.
- Las ideas son orientativas: se puede proponer otro uso relacionado con
  ExpenseTracker. El soporte puede diferir mucho entre React Native y la web, y
  descubrirlo es parte del trabajo.

**Validación**

- [ ] La fila del grupo tiene completas las columnas `Sensores` y `Proyecto`.
- [ ] La combinación sensor + proyecto no se repite.

### US 2 — Configurar Cloudinary y el servicio de carga (`#per-s4-us2`)

**Modalidad sugerida:** colaborativa.

Como equipo queremos un único servicio que reciba una imagen y devuelva su URL
pública, para que las pantallas no sepan cómo ni dónde se guardan los archivos.

**Tareas**

1. Crear una cuenta de Cloudinary por equipo e identificar el *Cloud Name*.
2. En *Settings → Upload → Upload Presets*, crear el preset `expense-tracker` en modo
   *unsigned*. Opcional: definir una carpeta, por ejemplo `expense-tracker/receipts`.
3. Agregar al `.env` el *Cloud Name* y el preset (prefijo `VITE_` en la PWA o
   `EXPO_PUBLIC_` en React Native) y actualizar `.env.example`.
4. Crear `src/services/cloudinary.js` con `uploadReceipt()`, que:
   - arma el `FormData` con el archivo y el `upload_preset`;
   - hace `POST` a `https://api.cloudinary.com/v1_1/<cloud_name>/image/upload`;
   - devuelve `secure_url`;
   - lanza un error si `response.ok` es `false`.
5. Probar con cualquier imagen y comprobar que aparece en *Media Library*.

La API Key y el API Secret del panel de Cloudinary son privados y no se usan. Que
aparezcan en el código o en el historial del repositorio se considera un error grave.

**Validación**

- [ ] Se usa un preset *unsigned*.
- [ ] Existe `src/services/cloudinary.js` con `uploadReceipt()`.
- [ ] *Cloud Name* y preset salen de variables de entorno; `.env` no se versiona y
  `.env.example` sí.
- [ ] En la PWA, la versión publicada tiene las variables configuradas en Vercel o
  Netlify.
- [ ] Las imágenes subidas se ven en *Media Library*.

### US 3 — Fotografiar un comprobante (`#per-s4-us3`)

**Modalidad sugerida:** individual; se puede asignar a una persona.

Como persona usuaria quiero fotografiar el ticket mientras cargo el gasto, para no
tener que guardarlo en papel.

**Tareas comunes**

1. Agregar al alta el botón «Fotografiar comprobante» y la opción «Elegir de la
   galería».
2. Optimizar antes de usar la imagen: ancho máximo 1200 px, JPEG con compresión 0,6,
   sin agrandar imágenes más chicas.
3. Mostrar una vista previa, con opciones para volver a tomar y quitar la foto.
4. La foto es opcional: un gasto sin comprobante se guarda como en el Sprint 3.

**Si el proyecto es la PWA (nuestro caso)**

1. Usar un `<input type="file" accept="image/*" capture="environment">` para la cámara
   (puede estar oculto y abrirse desde el botón) y otro sin `capture` para la galería.
2. Validar que el archivo recibido sea una imagen.
3. Optimizar con `<canvas>` y `toBlob()` y conservar el `Blob` optimizado.
4. Mostrar la vista previa con `URL.createObjectURL()` y liberarla con
   `URL.revokeObjectURL()` cuando no se use.

`capture` es solo una sugerencia: Chrome en Android y Safari en iPhone suelen abrir la
cámara, pero en computadora normalmente se ignora y aparece el selector de archivos.
Hay que probarlo en el teléfono con la PWA publicada por HTTPS y contar en
`DISPOSITIVOS.md` qué pasó en cada dispositivo.

**Si el proyecto es React Native**

1. Instalar con `npx expo install expo-image-picker expo-image-manipulator`.
2. Recién al tocar el botón, mostrar un *Pre-Permission Dialog* propio que explique
   para qué se usa la cámara y después llamar a `requestCameraPermissionsAsync()`.
3. Abrir cámara y galería con `launchCameraAsync()` y `launchImageLibraryAsync()`,
   contemplando la cancelación.
4. Si se rechaza el permiso, ofrecer la galería e indicar cómo habilitar la cámara en
   los ajustes (`Linking.openSettings()`).
5. Optimizar con `expo-image-manipulator` y conservar la URI optimizada.

El ejemplo `optimizeImage()` de la cátedra agranda imágenes de menos de 1200 px: hay
que usar el `width` de `result.assets[0]` y redimensionar solo si hace falta.

**Validación**

- [ ] React Native: el permiso se pide al tocar el botón, nunca al abrir la app, con
  un mensaje propio antes del diálogo del sistema.
- [ ] PWA: en el teléfono el botón abre la cámara trasera; en computadora permite
  elegir un archivo.
- [ ] Rechazar el permiso o cancelar no rompe la app: se puede usar la galería o
  guardar sin comprobante.
- [ ] Se usa la imagen optimizada y `DISPOSITIVOS.md` indica su peso y el original.
- [ ] Se puede volver a tomar y quitar la foto antes de guardar.

### US 4 — Guardar y mostrar el comprobante (`#per-s4-us4`)

**Modalidad sugerida:** colaborativa.

Como persona usuaria quiero que el comprobante quede guardado con el gasto y poder
verlo cuando lo necesite.

**Tareas**

1. Al guardar con un comprobante:
   - llamar a `uploadReceipt()` y esperar la `secure_url`, mostrando «Subiendo
     comprobante…» y deshabilitando el botón para evitar envíos duplicados;
   - llamar a `addExpense()` con `receiptUrl`, que es `null` si no hay comprobante.
2. Separar responsabilidades: la pantalla obtiene la imagen, el servicio la sube y
   `ExpensesProvider` guarda el gasto.
3. En el listado, mostrar una miniatura o un ícono en los gastos con comprobante,
   pidiendo a Cloudinary una versión chica por URL (por ejemplo `w_200,q_auto`).
4. En el detalle, mostrarlo más grande (por ejemplo `w_800,q_auto`) y permitir verlo
   completo al tocarlo.
5. Si la subida falla, por ejemplo sin conexión, avisar y ofrecer guardar sin
   comprobante o reintentar.

A diferencia de `addDoc()`, Cloudinary necesita conexión y no hay caché local. En el
Sprint 3 el formulario se cerraba sin esperar a Firestore; ahora hay que esperar a
Cloudinary antes de guardar. La solución se documenta en `DISPOSITIVOS.md`.

Las transformaciones se agregan en la URL, justo después de `/upload/`. Una función
`getReceiptThumbnail(url, width)` en `src/services/cloudinary.js` evita repetir esa
lógica.

**Validación**

- [ ] Los documentos respetan el modelo y no contienen imágenes ni base64.
- [ ] Los gastos con comprobante muestran la imagen en listado y detalle, también tras
  cerrar y reabrir la app.
- [ ] El listado usa una versión reducida y el detalle una mayor, ambas generadas por
  Cloudinary.
- [ ] Los gastos sin comprobante, incluidos los del Sprint 3, se muestran sin errores.
- [ ] Sin conexión, guardar un gasto con comprobante no cuelga la app y la persona
  sabe qué pasó.
- [ ] Hay un video o GIF corto del flujo: foto → gasto guardado → comprobante en el
  detalle.

### US 5 — Incorporar el sensor (`#per-s4-us5`)

**Modalidad sugerida:** colaborativa.

Como equipo queremos incorporar el sensor elegido con un uso que tenga sentido, para
conocer qué ofrece la plataforma y sus límites.

#### Paso 1: investigar

1. Qué librería (React Native) o API del navegador (PWA) permite acceder al sensor.
2. Qué permisos requiere y en qué dispositivos o navegadores está disponible.

#### Paso 2: implementar

1. Integrarlo en una pantalla o flujo existente.
2. Si requiere permisos: solicitud *just-in-time*, explicación previa y degradación
   elegante.
3. Detectar si no está disponible y ocultar o deshabilitar la función con un mensaje
   claro, sin romper la app.
4. Encapsular el acceso en un servicio o *custom hook* (por ejemplo
   `src/hooks/useBattery.js`); las pantallas no usan la API directamente.

#### Paso 3: documentar

La sección **Sensor** de `DISPOSITIVOS.md` debe incluir:

- Qué sensor se eligió y para qué se usa en ExpenseTracker.
- Qué librería o API se usó y por qué.
- Qué permisos requiere y cómo se piden.
- Tabla de compatibilidad de los dispositivos o navegadores probados (funciona, no
  funciona o parcial).
- Qué pasa si no está disponible o se rechaza el permiso.
- Si podría implementarse en la otra plataforma y qué cambiaría.
- Capturas o video corto en un dispositivo real.

**Validación**

- [ ] Está implementado en el proyecto indicado en la planilla y cumple una función
  relacionada con ExpenseTracker.
- [ ] El acceso está encapsulado en un servicio o *custom hook*.
- [ ] Sin sensor, o con permiso rechazado, la app sigue funcionando.
- [ ] La sección Sensor incluye todo el paso 3.

### US 6 — Bonus 4 (`#per-s4-us6`)

**No obligatoria.** Ideas para investigar:

- Notificaciones push para recordar cargar los gastos del día: `expo-notifications` en
  React Native; Push API y Service Worker en la PWA. Documentar límites (en iPhone, la
  PWA debe estar instalada en la pantalla de inicio).
- Captura propia con `expo-camera` o `getUserMedia()`, con un recuadro guía, comparada
  con la captura delegada al sistema.
- Cola de subida offline: guardar el comprobante pendiente (URI en archivos o `Blob`
  en IndexedDB), subirlo al volver la conexión y actualizar `receiptUrl` con
  `updateDoc()`.
- Cambiar o quitar desde el detalle el comprobante de un gasto guardado.
- Mostrar los comprobantes en el otro proyecto, que comparte la colección.

## Cierre del Proyecto Integrador

Es el último sprint: ExpenseTracker pasa a guardar información real, compartirla entre
dispositivos, tolerar la falta de conexión, usar la cámara, guardar archivos en la
nube y aprovechar el hardware. Cada grupo expone el proyecto elegido:

- La app en un dispositivo real: el flujo completo de un gasto con comprobante y el
  sensor.
- Por qué eligieron ese sensor y proyecto, y qué límites encontraron.
- Las decisiones de arquitectura: servicios, Context, Cloudinary y Firestore.
- Participan todas las personas del grupo.

También habrá preguntas sobre los Sprints 1 (Expo y React Native), 2 (PWA con React y
Vite) y 3 (persistencia local y Cloud Firestore), dirigidas a cualquier integrante.

## Notas del equipo (fuera de la consigna)

### Compatibilidad de la vibración

Consultado el 27/11/2026 en
[caniuse](https://caniuse.com/vibration) y
[MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate). No
reemplaza la tabla de pruebas propias que pide la US 5.

| Navegador | `navigator.vibrate()` |
| --- | --- |
| Chrome para Android | Soportado |
| Samsung Internet | Soportado |
| Firefox para Android | No soportado |
| Safari en iOS | No soportado |
| Chrome y Edge de escritorio | La API figura como soportada; sin hardware no vibra |

- Requiere que la persona ya haya interactuado con la página; no figura un diálogo de
  permiso.
- Devolver `true` no garantiza que el teléfono haya vibrado: el modo silencio, No
  molestar o los ajustes del sistema pueden impedirlo.
- Si el dispositivo no vibra, la llamada no hace nada. Detectar la API
  (`'vibrate' in navigator`) no confirma que exista el hardware.
- La demostración necesita un teléfono Android.

### Puntos del repositorio a resolver

- [ ] Revisar en la planilla que «Vibraciones + React» esté libre y registrarlo. No se
  consultó la planilla durante este relevamiento.
- [x] STP4 tiene un Worker propio, `expense-tracker-pwa-stp4`, publicado el
  27/11/2026 sin reemplazar STP3.
- [ ] La consigna menciona Vercel o Netlify; el proyecto publica en Cloudflare.
  Confirmar con la cátedra que las variables de Workers Builds son equivalentes.
- [x] [`firestore.rules`](../firestore.rules) admite `receiptUrl` como campo opcional
  (`null` o una URL de Cloudinary de hasta 500 caracteres). Está hecho en el repo, pero
  las reglas **no se publicaron**: falta el `firebase deploy`. Las
  [reglas de prueba](../firestore.test.rules) vencen el 20/12/2026.
- [x] `toExpense()` y `addExpense()` leen y guardan `receiptUrl`, en `null` si el gasto
  no tiene comprobante. Los gastos anteriores se leen como `null`.
- [ ] Las apps usan la categoría `"Alimentos"` y el ejemplo de la consigna dice
  `"Alimentación"`.
- [ ] [`AGENTS.md`](../AGENTS.md) conserva reglas del Sprint 1, como no usar Context,
  persistencia ni API remotas.
