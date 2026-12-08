# ExpenseTracker — Sprint 4: dispositivos

Proyecto elegido: **PWA** (`pwa/`) · Sensor: **Vibraciones** ·
[PWA publicada](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev) ·
[Consigna relevada](docs/requerimientos-sprint-4.md)

## Cámara y comprobantes

**Estado:** la captura, la lectura del ticket, la subida, la optimización y `receiptUrl` están integradas en el alta. Cloudinary está configurado (cloud `dltealb5k`, preset *unsigned* `expense-tracker`, carpeta `expense-tracker/receipts`). Falta probarlo en un teléfono. El 27/11/2026, en la PWA local con Firestore real, un ticket elegido desde la galería se leyó bien (comercio, $ 3.700, Alimentos). Se subió a Cloudinary y el gasto se guardó con `receiptUrl`; la miniatura `w_200` (la transformación de ese día) del listado y la imagen `w_800` del detalle cargaron. El gasto de prueba se borró después; la imagen queda en Cloudinary, porque borrarla requiere una operación firmada. Las pruebas automáticas (`npm test`) cubren el servicio de Cloudinary, `getReceiptThumbnail()`, `fitWidth()`, `isImageFile()`, el control de calidad de la foto y el parser del ticket. La interfaz se probó en el navegador de la computadora con una cámara simulada (un `<canvas>` que dibuja un ticket); eso **no** reemplaza la prueba en un teléfono.

### Cámara

El alta ofrece **Escanear ticket** y **Galería**:

- **Cámara guiada con `getUserMedia()`** ([`ReceiptCapture.jsx`](pwa/src/components/receipt-capture/ReceiptCapture.jsx), [`useFrameAnalysis.js`](pwa/src/components/receipt-capture/useFrameAnalysis.js), [`useCamera.js`](pwa/src/hooks/useCamera.js)). Se eligió controlar la captura, y no solo pedir una foto, porque el objetivo es leer el ticket con OCR: la app **obliga** a sacar una foto que sirva. Muestra un recuadro con forma de ticket y analiza el video cada 200 ms ([`imageQuality.js`](pwa/src/utils/imageQuality.js)): luz, reflejos, contraste, presencia de texto, movimiento y nitidez (varianza del laplaciano). El disparador queda deshabilitado hasta que todo está bien. Cuando el encuadre se mantiene bien durante 0,9 s, la foto se toma sola. Si la foto final no pasa el control, se rechaza con el motivo. Hay linterna si el teléfono la ofrece.
- **Cámara del sistema** con `<input type="file" accept="image/*" capture="environment">`, como alternativa si `getUserMedia()` falla o se bloquea.
- **Galería** con el mismo `input` sin `capture`. Como no pasa por el recuadro, se mide la calidad después: si es mala, los datos leídos quedan marcados para revisar.
- Vista previa con `URL.createObjectURL()`, liberada con `URL.revokeObjectURL()`, y opciones para volver a tomar o quitar la foto. La foto es opcional.

Los umbrales de calidad (`QUALITY_THRESHOLDS`) son iniciales y hay que **calibrarlos con fotos reales** en el teléfono.

### Permisos

- Se piden *just-in-time*: recién al tocar «Escanear ticket», nunca al abrir la app.
- Antes del diálogo del navegador se muestra una pantalla propia (*Pre-Permission Dialog*) que explica para qué se usa la cámara y da consejos para la foto. Se saltea si el permiso ya estaba concedido (`navigator.permissions.query`).
- Si se rechaza o se bloquea, la app explica cómo habilitarla desde el candado de la barra de direcciones y ofrece la cámara del sistema, la galería o cargar a mano. Sin HTTPS o sin cámara ofrece la galería.
- Pendiente: capturas del diálogo propio, del diálogo del navegador y de la pantalla de rechazo en el teléfono.

### Lectura del ticket (OCR, fuera de la consigna)

La consigna deja el OCR fuera del alcance; es un agregado del equipo. Se usa **Tesseract.js** con el modelo en **español** ([`ocr.js`](pwa/src/services/ocr.js)):

- La librería y el modelo se cargan recién al abrir el escáner. La primera vez se descargan varios MB desde jsDelivr y Tesseract los guarda en IndexedDB. Sin conexión, el OCR funciona solo si el modelo ya se había descargado antes.
- Antes de leer, la foto pasa a escala de grises a unos 1400 px de ancho y por un umbral adaptativo (Bradley), que corrige sombras y luz despareja.
- [`receipt.js`](pwa/src/utils/receipt/index.js) interpreta el texto: el total (la última línea «TOTAL», sin contar subtotal, IVA ni vuelto), el comercio (la primera línea con texto que no es un dato fiscal ni un precio), la fecha (va a las notas) y la categoría por palabras clave (YPF → Transporte, Carrefour → Alimentos, Edesur → Servicios).
- Resultado: **ok** completa los campos; **revisar** los completa y marca en ámbar los dudosos (total supuesto, sin comercio, baja confianza o foto mala); **falló** no encuentra el total y el comprobante queda adjunto para cargar a mano. La persona siempre confirma antes de guardar.

### Animaciones y vibraciones del escáner

[`StatusBurst.jsx`](pwa/src/components/StatusBurst.jsx) dibuja el estado: un círculo que gira mientras lee, un tilde con onda (éxito), una cruz que tiembla (error) y un signo de exclamación que se balancea (revisar). Los campos completados destellan en azul, el recuadro de la cámara se vuelve azul y se cierra un poco cuando el encuadre está listo, el disparador se llena mientras se mantiene el encuadre y hay un destello al tomar la foto. Todo se anula con `prefers-reduced-motion`. Las vibraciones nuevas están en la [tabla del sensor](#qué-se-eligió-y-para-qué).

### Optimización

[`optimizeImage()`](pwa/src/services/image.js) redimensiona con `<canvas>` y exporta con `toBlob()`:

- Ancho máximo de 1200 px, con la proporción original. Una foto más chica no se agranda (`fitWidth()`).
- WebP con calidad 0,6. Si el navegador no codifica WebP desde `<canvas>` (Safari), se exporta JPEG sobre fondo blanco y Cloudinary lo convierte: para eso el preset debe tener el formato `webp`.
- Peso antes y después: pendiente de medir en el teléfono.

### Subida a Cloudinary y gasto

[`cloudinary.js`](pwa/src/services/cloudinary.js) es el único archivo que habla con Cloudinary:

- `uploadReceipt(blob)` arma un `FormData` con el archivo (`receipt.webp`, o `receipt.jpg` en el respaldo) y el preset `expense-tracker`, en modo *unsigned*. Hace `POST` a `https://api.cloudinary.com/v1_1/<cloud>/image/upload` y devuelve `secure_url`.
- El Cloud Name y el preset salen de `VITE_CLOUDINARY_CLOUD_NAME` y `VITE_CLOUDINARY_UPLOAD_PRESET` ([`.env.example`](pwa/.env.example)). La PWA no usa la API Key ni el API Secret.
- `secure_url` se guarda como `receiptUrl` en el documento del gasto, junto con el resto de los campos. Firestore recibe solo la URL, nunca la imagen ni base64.
- Un gasto sin comprobante guarda `receiptUrl: null`. Los gastos anteriores no tienen el campo y se tratan igual.
- `getReceiptThumbnail(url, ancho, alto)` agrega la transformación después de `/upload/` y pide siempre WebP (`q_auto,f_webp`): recorte de 144×144 en el listado (`c_fill`), 800 px de ancho en el detalle y 1200 px en el visor a pantalla completa (`c_limit`, sin agrandar).
- [`firestore.rules`](firestore.rules) admite `receiptUrl` como campo opcional: `null` o una URL que empiece con `https://res.cloudinary.com/`, de hasta 500 caracteres. Con el [Bonus](#bonus-4) también permite editar un gasto, pero solo su `receiptUrl`. Está en el repositorio, pero las reglas **no se publicaron**: hoy rige el modo de prueba.

#### Preset de Cloudinary

Configuración de `expense-tracker` desde el 28/11/2026 (Settings → Upload → Upload presets):

| Pestaña | Opción | Valor | Para qué |
| --- | --- | --- | --- |
| General | Signing mode | Unsigned | La PWA sube sin API Secret |
| General | Asset folder | `expense-tracker/receipts` | Orden en *Media Library*; por sí sola no cambia la URL |
| General | Prepend a path to the public ID | Use the initial asset folder path | La carpeta queda en el `public_id` y en la URL, como exige el Worker |
| Optimize and Deliver | Format | `webp` | Todo comprobante nuevo se guarda en WebP, aunque llegue en JPEG |

**Error corregido el 28/11/2026:** el preset no anteponía la carpeta al `public_id`. Las URLs guardadas no incluían `expense-tracker/receipts/` y el Worker rechazaba el borrado con `400`; los tests no lo detectaban porque usan URLs de ejemplo con la carpeta. Los comprobantes subidos antes del cambio conservan su URL: se siguen viendo, pero el Worker no puede borrarlos y hay que eliminarlos a mano en *Media Library*. Los que ya estaban en JPEG se entregan en WebP por la transformación de la URL.

#### Peso de las versiones entregadas

Medido el 28/11/2026 con `curl` sobre dos comprobantes subidos en JPEG antes del cambio:

| Comprobante | Guardado (JPEG) | Listado, 144×144 WebP | Detalle, hasta 800 px WebP |
| --- | --- | --- | --- |
| 1 | 87,3 KB | 3,2 KB | 87,0 KB |
| 2 | 19,0 KB | 1,9 KB | 16,5 KB |

La mejora está en el listado; en el detalle depende de la foto.

#### Prueba en producción

El 28/11/2026, con el commit `92c3a45` publicado y Chrome de computadora, contra Cloudinary y Firestore reales. El ticket se generó en un `<canvas>` (PNG) y se cargó por el `input` de galería:

| Paso | Resultado |
| --- | --- |
| Elegir la imagen | La tarjeta del comprobante mostró «128 KB → 18 KB»; el OCR leyó comercio y total y los marcó para revisar |
| Guardar el gasto | La URL quedó en `expense-tracker/receipts/` con extensión `.webp` (18,5 KB, `image/webp`) |
| Listado | Pidió `c_fill,w_144,h_144,q_auto,f_webp`: 1,5 KB |
| Detalle y visor | Pidieron `c_limit` con 800 y 1200 px, en WebP (800 px: 17,9 KB) |
| Eliminar el gasto | El Worker respondió `200 {"result":"ok"}` y la imagen dejó de estar en Cloudinary (`404`) |

El diálogo de confirmación se respondió por script. **No** se probó la cámara ni un teléfono; falta confirmar el respaldo JPEG en un iPhone.

### Sin conexión

La subida necesita conexión y no hay caché local: un gasto con comprobante no se puede subir sin ella. Cada caso falla con un código distinto:

| Situación | `code` | Qué pasa |
| --- | --- | --- |
| `navigator.onLine` es `false` | `offline` | No se intenta la subida: el gasto se guarda y la foto queda en la [cola](#bonus-4) |
| El navegador tiene conexión, pero el envío falla | `network` | Falla con un mensaje |
| Cloudinary no responde en 30 s | `timeout` | Se corta la petición y falla con un mensaje |
| Cloudinary rechaza la subida (preset, tamaño) | `http` | Falla con el mensaje de Cloudinary |

Así, guardar un gasto con comprobante sin conexión no deja la pantalla colgada. Sin conexión, el gasto se guarda al instante y el aviso «El comprobante se subirá cuando vuelva la conexión» explica qué pasa ([Bonus](#bonus-4)). Con conexión, mientras sube, el botón muestra «Subiendo comprobante…» y queda deshabilitado. Si falla, el alta muestra el motivo, vibra con «Error» y ofrece **Reintentar**, **Subir más tarde** (a la cola) o **Guardar sin comprobante**. Si la app se compiló sin las variables de Cloudinary, la tarjeta del comprobante avisa que la foto solo se usa para leer el ticket, y el gasto se guarda con `receiptUrl: null`. Antes de crear el preset, la subida falló con «Upload preset not found» y el alta mostró ese error con Reintentar y Guardar sin comprobante, sin colgarse. Pendiente: probar sin conexión en el teléfono.

### Capturas y pruebas pendientes

- [ ] Pendiente: captura de «Escanear ticket» y «Galería» en el alta, y de la cámara con el recuadro guía.
- [ ] Pendiente: medir el peso antes y después de optimizar (la tarjeta del comprobante lo muestra, p. ej. «45 KB → 23 KB»).
- [ ] Pendiente: calibrar `QUALITY_THRESHOLDS` y medir cuántos tickets reales lee bien el OCR.
- [ ] Pendiente: captura de la vista previa, con volver a tomar y quitar la foto.
- [ ] Pendiente: captura del listado con la miniatura.
- [ ] Pendiente: captura del detalle y del visor a pantalla completa.
- [ ] Pendiente: prueba en Android con Chrome, con la PWA publicada por HTTPS.
- [ ] Pendiente: prueba en iPhone con Safari.
- [ ] Pendiente: prueba sin conexión del alta con un comprobante.
- [ ] Pendiente: video corto del flujo: foto, gasto guardado y comprobante en el detalle.

## Sensor

**Estado al 27/11/2026:** implementado y probado en navegador con la API reemplazada.
**Falta probarlo en un teléfono real.**

### Qué se eligió y para qué

La vibración responde a cada toque y confirma el resultado de las acciones sobre un
gasto, sin tener que leer la pantalla.

| Momento | Variación | Patrón (ms) |
| --- | --- | --- |
| Cualquier otro botón o interruptor | Toque | `[30]` |
| Filtros y categorías | Selección | `[20]` |
| Barra inferior, «Ver todos» y «Visión general» | Navegación | `[50]` |
| Abrir el alta, un detalle o el laboratorio | Apertura | `[20, 40, 60]` |
| Volver o tocar fuera de un panel | Cierre | `[60, 40, 20]` |
| Tocar «Eliminar gasto» | Advertencia | `[200]` |
| Gasto guardado | Guardado | `[100]` |
| Gasto eliminado | Eliminado | `[80, 80, 80]` |
| Guardar con datos inválidos | Error | `[60, 40, 60, 40, 60]` |
| Fallar la subida del comprobante | Error | `[60, 40, 60, 40, 60]` |
| El ticket quedó bien encuadrado y nítido | Encuadre listo | `[12, 30, 12]` |
| Se tomó la foto del ticket | Disparo | `[15]` |
| El OCR completó el gasto | Ticket leído | `[30, 60, 30]` |
| El OCR leyó con dudas | Revisar | `[70, 50, 25]` |
| Foto rechazada o ticket ilegible | Lectura fallida | `[90, 50, 90]` |
| Activar «Vibración» en Ajustes | Guardado, como prueba | `[100]` |

Los patrones se leen como vibrar, pausa, vibrar. No vibra al abrir la app, al tocar
campos de texto ni al desplazarse. Con el ajuste apagado no vibra ningún botón; el
laboratorio sí, porque cada prueba es un pedido explícito. Cerrar un panel con
«atrás» o Escape tampoco vibra, porque no se toca un botón.

Cada pedido reemplaza al anterior. Por eso «Guardar» no usa el toque genérico: vibra
solo con el resultado (guardado o error).

La confirmación corresponde al **alta o baja local**. Con Firestore, el gasto se
muestra antes de que el servidor responda, incluso sin conexión. Si el servidor lo
rechaza después, la vibración ya ocurrió y el error solo queda en la consola.

### Variaciones y laboratorio

La API solo permite definir duraciones y pausas: **no controla la intensidad**. Las
variaciones salen del largo y del ritmo.

**Ajustes → Probar vibraciones** reproduce cada patrón, dibuja su ritmo y permite
escribir uno propio (hasta 20 tiempos de 0 a 2000 ms, límites de la app) o detenerlo.
Además de las catorce en uso incluye:

| Variación | Patrón (ms) | Qué se quiere averiguar |
| --- | --- | --- |
| Mínima | `[10]` | Si un pulso tan corto se siente |
| Larga | `[500]` | Cómo se percibe un pulso sostenido |
| Latido | `[40, 100, 40, 400, 40, 100, 40]` | Si se reconocen dos golpes dobles |
| Zumbido cortado | pulsos de 8 con pausas de 12 | Si se percibe como una vibración más suave |
| Creciente | `[20, 80, 40, 80, 80, 80, 160]` | Si se nota el aumento de duración |
| SOS | 3 cortos, 3 largos, 3 cortos | Si un ritmo largo es reconocible |

<img src="docs/evidence/stp4/laboratorio-vibraciones-chromium.png" alt="Laboratorio de vibraciones en Chrome de computadora" width="320">

### Qué API se usó y por qué

La [Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API)
del navegador, `navigator.vibrate()`. Es la forma de acceder al motor de vibración
desde la web y no agrega dependencias. Alcanza con duraciones y pausas.

| Capa | Archivo | Responsabilidad |
| --- | --- | --- |
| Servicio | [`pwa/src/services/vibration.js`](pwa/src/services/vibration.js) | Único lugar que llama a `navigator.vibrate()`; detecta soporte, define patrones y captura errores |
| Hook | [`pwa/src/hooks/useVibration.js`](pwa/src/hooks/useVibration.js) | Combina soporte y preferencia; ofrece `play()`, `preview()`, `stop()` y `setEnabled()` |
| Hook de botones | [`pwa/src/hooks/useButtonVibration.js`](pwa/src/hooks/useButtonVibration.js) | Un único escucha para todos los botones y enlaces; `data-vibration` elige la variación |
| Context | [`pwa/src/context/ExpensesContext.jsx`](pwa/src/context/ExpensesContext.jsx) | Guarda `vibration` junto a los demás ajustes |
| Pantallas | Alta, detalle, Ajustes y [laboratorio](pwa/src/components/VibrationLab.jsx) | Usan los hooks; no llaman a la API |

### Permisos

La Vibration API no muestra un diálogo de permiso, así que no hay explicación previa
que dar. El navegador exige que la persona
[ya haya interactuado con la página](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate);
la app solo vibra como respuesta a un toque.

El control queda en la persona con **Ajustes → Vibración**, activado por defecto. La
preferencia se guarda en `localStorage` (`@expensetracker/settings`), solo en ese
dispositivo.

### Cuando no está disponible

| Situación | Qué pasa |
| --- | --- |
| El navegador no tiene `navigator.vibrate` | El interruptor queda apagado y deshabilitado con «No disponible en este navegador.». El laboratorio muestra los ritmos con las pruebas deshabilitadas. El resto funciona igual |
| El navegador rechaza el pedido o lanza un error | La app sigue; un error queda como aviso en la consola |
| Hay API pero el equipo no vibra (sin motor, silencio, No molestar, ajustes del sistema) | La app no puede detectarlo: no muestra aviso y la acción se completa |

No existe «permiso rechazado» para esta API. La preferencia apagada es el equivalente
que controla la persona.

| Con la API | Sin la API |
| --- | --- |
| ![Ajustes con la vibración disponible, en Chromium](docs/evidence/stp4/ajustes-con-vibracion-chromium.png) | ![Ajustes con la vibración no disponible, en Chromium](docs/evidence/stp4/ajustes-sin-vibracion-chromium.png) |

Capturas de Chrome en computadora con tamaño de teléfono. La segunda simula un
navegador sin la API. No son evidencia de un dispositivo real.

### Compatibilidad probada

| Dispositivo y navegador | Resultado |
| --- | --- |
| Windows, Chrome 158 sin ventana | Parcial: la API existe y devolvió `true` incluso sin interacción previa; no permite comprobar una vibración física |
| Android, Chrome | Pendiente |
| Android, PWA instalada | Pendiente |
| iPhone, Safari | Pendiente |

El soporte publicado por terceros está en las
[notas de la consigna](docs/requerimientos-sprint-4.md#compatibilidad-de-la-vibración):
anticipa que funciona en Chrome para Android y que Safari en iOS no lo admite. No
reemplaza estas pruebas.

### En React Native

Se puede implementar, con diferencias:

| Aspecto | PWA | React Native / Expo |
| --- | --- | --- |
| API | `navigator.vibrate()` | [`Vibration`](https://reactnative.dev/docs/vibration) de React Native o [`expo-haptics`](https://docs.expo.dev/versions/v57.0.0/sdk/haptics/) |
| iPhone | Safari no la admite | Disponible. Con `Vibration`, cada pulso dura unos 400 ms fijos y el patrón solo define pausas |
| Android | Duraciones y pausas | `Vibration` permite duraciones y pausas; requiere el permiso `VIBRATE` |
| Tipos de respuesta | Solo tiempos | `expo-haptics` ofrece éxito, advertencia, error e impactos de distinta intensidad |
| Cuándo no responde | Sin soporte o según el equipo | En iOS, `expo-haptics` no actúa con bajo consumo, la háptica desactivada, la cámara activa o el dictado |

Fuentes consultadas el 27/11/2026. La página de React Native correspondía a la versión
0.88; el proyecto usa 0.86. No se implementó ni probó en Expo.

### Cómo probar la vibración

| Dónde | Qué comprueba | Qué no comprueba |
| --- | --- | --- |
| Teléfono Android con Chrome | Si se siente y si las variaciones se distinguen | iPhone y otros navegadores |
| Computadora, consola del navegador | Qué patrón pide cada botón | Que algo vibre |
| `npm run test:vibration` | Que cada acción pida la variación correcta | Que algo vibre |

#### En un teléfono Android

1. Abrir en Chrome del teléfono la [versión publicada](#publicación). Si ya estaba
   abierta o instalada, cerrarla y volver a abrirla para recibir la actualización.
2. Desactivar el modo silencio y No molestar, y revisar la vibración del sistema.
3. En **Ajustes → Probar vibraciones**, probar cada una y completar la tabla.
4. Usar la app: navegar, filtrar, guardar con el formulario vacío, guardar y eliminar.
5. Repetir con la PWA instalada desde la versión publicada y grabar un video.

La versión publicada escribe en la colección `expenses` de Firestore. Para probar
cambios sin publicar: `npm run dev -- --host` desde `pwa/`, y abrir en el teléfono, en
la misma red, la dirección `Network`; sin `pwa/.env`, guarda en `localStorage`.

| Variación | ¿Se siente? | ¿Se distingue de las otras? |
| --- | --- | --- |
| Toque | | |
| Selección | | |
| Navegación | | |
| Apertura | | |
| Cierre | | |
| Advertencia | | |
| Guardado | | |
| Eliminado | | |
| Error | | |
| Mínima | | |
| Larga | | |
| Latido | | |
| Zumbido cortado | | |
| Creciente | | |
| SOS | | |

Modelo del teléfono, versión de Android y de Chrome: pendiente.

#### En la computadora

Pegar en la consola de las herramientas de desarrollo y usar la app:

```js
const vibrar = navigator.vibrate.bind(navigator);
navigator.vibrate = (patron) => { console.log('vibrate', JSON.stringify(patron)); return vibrar(patron); };
```

Se quita al recargar la página.

### Publicación

[expense-tracker-pwa-stp4.nicotrib699.workers.dev](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev),
Worker `expense-tracker-pwa-stp4`.

| Publicación del 27/11/2026 | Versión | Contenido |
| --- | --- | --- |
| Primera | `badd0e87-415e-4ced-bec5-dc419fc48c51` | Vibración al guardar, eliminar y activar el ajuste |
| Segunda | `d5c82805-ba3d-45e8-a675-d87388d918af` | Vibración en todos los botones y laboratorio |
| Tercera (vigente) | `27246798-1723-45b6-847a-7f038dc5b3a0` | El mismo contenido, compilado desde el commit `5517efb` de `STP4` |

La segunda se publicó antes de confirmar sus cambios en git. Después de la tercera, en
Chrome de computadora y con `navigator.vibrate` reemplazado, se comprobó que activa el
Service Worker y pide los patrones de apertura, error, navegación y «Latido» del
laboratorio, sin errores en la consola. No se crearon gastos ni se probó una vibración
física.

Desde el 27/11/2026 el Worker tiene **Workers Builds**: cada push a `STP4` se compila y publica solo. Repositorio `Niquinhoo/Programacion-3`, directorio raíz `/pwa`, build `npm run build`, deploy `npx wrangler deploy --config dist/wrangler.json` (con el Bonus pasa a ser `npx wrangler deploy`, ver [Publicar el Bonus](#publicar-el-bonus)), sin preview builds y con las ocho variables `VITE_*` como variables de build.

El 28/11/2026 Workers Builds pasó a leer de GitLab (`nicotrib699/Programacion-3`). Al reconectar, el directorio raíz volvió a `/` y hubo que ponerlo otra vez en `/pwa`.

### Comprobaciones automáticas

Desde `pwa/`:

```sh
npm test
npm run dev              # en una terminal
npm run test:vibration   # en otra
```

`test:vibration` necesita Playwright con Chromium. Para usar el Chrome instalado, se
define `PWA_BROWSER_CHANNEL=chrome`. Reemplaza `navigator.vibrate` para registrar las
llamadas: comprueba cuándo vibra la app, no que el equipo vibre.

### Pendiente

- [ ] Prueba en un Android real, con video o capturas.
- [ ] Prueba en iPhone, si hay uno disponible, para confirmar la degradación.
- [x] Publicar la PWA de STP4 y agregar su URL al README.

## Bonus 4

**Estado al 28/11/2026:** publicado y probado en Chrome de computadora en modo `localStorage`, con Cloudinary y el Worker simulados en la página. En producción, la ruta de borrado tiene sus secretos y respondió bien (ver [Publicar el Bonus](#publicar-el-bonus)). Falta la prueba en un teléfono.

Se eligieron tres ideas de la consigna, que comparten la misma cola:

### Cola de subida sin conexión

Antes, sin conexión había que elegir entre esperar o guardar sin comprobante. Ahora el gasto se guarda igual y la foto espera:

1. El alta crea el gasto con `receiptUrl: null`. Con Firestore, el id del documento se genera antes de escribir (`doc(collection(...))` y `setDoc()` en lugar de `addDoc()`), así se conoce aunque no haya conexión.
2. El `Blob` optimizado se guarda en **IndexedDB** ([`receiptQueue.js`](pwa/src/services/receiptQueue.js)), que sobrevive al cierre de la PWA, igual que la caché de Firestore.
3. [`useReceiptQueue`](pwa/src/hooks/useReceiptQueue.js), usado por `ExpensesProvider`, vacía la cola al abrir la app, con el evento `online` y al volver a la pestaña. Sube con `uploadReceipt()` y completa el gasto con `updateDoc()` (`updateExpense()` del Context).
4. Mientras espera, el listado muestra la foto local con una marca azul y el detalle dice «Comprobante pendiente de subir», con **Reintentar ahora**. Si Cloudinary rechaza la foto, se conserva y se muestra el motivo.

Si el gasto se elimina antes de subir la foto, la tarea se descarta. Si se elimina mientras sube, la imagen recién subida se encola para borrarse.

### Cambiar o quitar el comprobante desde el detalle

El detalle tiene **Cambiar comprobante** (o **Agregar comprobante**), con la misma cámara guiada o la galería, y **Quitar comprobante**. La foto nueva se optimiza igual que en el alta ([`useReceiptPhoto`](pwa/src/pages/expense-detail/useReceiptPhoto.js), sin OCR) y entra en la cola: se ve al instante y se sube cuando hay conexión. [`firestore.rules`](firestore.rules) permite un `update` solo si cambia únicamente `receiptUrl`.

### Borrar la imagen de Cloudinary

La consigna deja fuera del alcance el borrado porque requiere una operación firmada desde un servidor. El proyecto ya tiene un servidor: el Worker de Cloudflare que publica la PWA. Se le agregó una sola ruta, `POST /api/receipts/delete` ([`worker/controllers/deleteReceipt.controller.js`](pwa/worker/controllers/deleteReceipt.controller.js)):

| Paso | Qué hace |
| --- | --- |
| 1 | Valida que la URL sea del cloud `dltealb5k` y de la carpeta `expense-tracker/receipts/`, sin transformaciones |
| 2 | Consulta Firestore por REST: si algún gasto todavía tiene esa `receiptUrl`, responde `409` y no borra |
| 3 | Firma `public_id` y `timestamp` con el API Secret (SHA-1, como pide Cloudinary) y llama a `image/destroy` |

- El **API Secret y el API Key** son secretos del Worker (`wrangler secret put`). No están en el código, en `.env`, en variables `VITE_` ni en el navegador.
- La ruta es pública, igual que la colección (no hay Authentication). Por el paso 2 solo puede borrar comprobantes **huérfanos**: nadie puede borrar el comprobante de un gasto que existe. Para lograrlo habría que borrar antes el gasto, algo que las reglas ya permiten a cualquiera.
- La PWA pide el borrado al eliminar un gasto, al quitar su comprobante y al reemplazarlo. El pedido pasa por la misma cola: sin conexión espera, y si Firestore todavía no confirmó la baja (`409`) se reintenta a los 15 s. Después de 8 intentos se abandona y la imagen queda en Cloudinary.
- Sin los secretos (por ejemplo en `vite preview`), la app funciona igual y los borrados quedan en la cola.

### Prueba en la computadora

Con `npm run dev` sin Firestore (gastos en `localStorage`), `navigator.onLine` reemplazado y `fetch` interceptado para Cloudinary y la ruta de borrado:

| Paso | Resultado |
| --- | --- |
| Guardar un gasto con ticket «sin conexión» | Se guardó con `receiptUrl: null`, la foto (15 KB) quedó en IndexedDB y no se intentó la subida; marca azul en el listado |
| Volver la conexión (evento `online`) | Se subió y el gasto quedó con su `receiptUrl`; la cola quedó vacía |
| Cambiar el comprobante desde el detalle, sin conexión | Se vio la foto nueva con «pendiente de subir» |
| Volver la conexión | Se subió la nueva y, en el reintento, se pidió borrar la anterior |
| Quitar el comprobante | `receiptUrl: null` y pedido de borrado de esa imagen |
| Agregar un comprobante y eliminar el gasto | Se pidió borrar su imagen |

El Worker en `npm run dev` respondió `503 not-configured` sin secretos y `404` en otras rutas de `/api/`. `npm test` cubre la cola, la ruta del Worker (validación de la URL, firma, `409` si está en uso) y `deleteReceipt()`. **No** se probó contra Cloudinary y Firestore reales ni en un teléfono.

### Publicar el Bonus

1. Cargar los secretos, desde `pwa/`: `npx wrangler secret put CLOUDINARY_API_KEY` y `npx wrangler secret put CLOUDINARY_API_SECRET` (Cloudinary → Settings → API Keys).
2. En Workers Builds, cambiar el comando de deploy a `npx wrangler deploy`: con `main`, el build ya no deja `dist/wrangler.json`.
3. Publicar [`firestore.rules`](firestore.rules) si se quiere validar el `update` (hoy `firebase.json` apunta a las reglas de prueba). Con el modo de prueba, vigente hasta el 20/12/2026, funciona sin hacerlo.
4. Probar en el teléfono: alta en modo avión, volver a conectar, cambiar, quitar y eliminar, y revisar *Media Library*.

Hecho el 28/11/2026: Workers Builds usa `npx wrangler deploy` y el Worker tiene `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET` como secretos. En producción, `POST /api/receipts/delete` respondió `400` con una URL ajena y `200 {"result":"not found"}` con un comprobante inexistente de la carpeta: Firestore no lo encontró en uso y Cloudinary aceptó la firma. Las firestore.rules siguen sin publicarse.

**Incidente del 28/11/2026.** La versión publicada a las 01:42 UTC incluyó en el JavaScript público la API Key y el API Secret de Cloudinary. Habían quedado como variables de build con prefijo `VITE_`, y `cloudinary.js` usaba el objeto `import.meta.env` completo, así que Vite incrustó todas las `VITE_`. Se corrigió el código para leer solo el Cloud Name y el preset (commit `8b15594`). Se comprobó que la versión siguiente ya no contiene la clave y se rotó la clave en Cloudinary. El secreto nunca estuvo en el historial de git. Regla: una clave privada nunca lleva el prefijo `VITE_`.

Pendiente: video del flujo sin conexión en el teléfono.
