# ExpenseTracker — Sprint 4: dispositivos

Proyecto elegido: **PWA** (`pwa/`) · Sensor: **Vibraciones** ·
[PWA publicada](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev) ·
[Consigna relevada](docs/requerimientos-sprint-4.md)

## Cámara y comprobantes

Pendiente (US 2 a 4). Todavía no hay cámara, Cloudinary ni `receiptUrl`.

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
Además de las nueve en uso incluye:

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

Este Worker no tiene Workers Builds: un push a `STP4` no lo actualiza.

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
