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

La vibración confirma que una acción sobre un gasto quedó hecha, sin tener que leer
la pantalla.

| Momento | Patrón (ms) | Se percibe como |
| --- | --- | --- |
| Guardar un gasto | `[100]` | Un pulso |
| Eliminar un gasto | `[80, 80, 80]` (vibrar, pausa, vibrar) | Dos pulsos |
| Activar «Vibración» en Ajustes | `[100]` | Un pulso de prueba |

No vibra al abrir la app, con un formulario inválido, al cancelar la eliminación ni
con el ajuste apagado.

La confirmación corresponde al **alta o baja local**. Con Firestore, el gasto se
muestra antes de que el servidor responda, incluso sin conexión. Si el servidor lo
rechaza después, la vibración ya ocurrió y el error solo queda en la consola.

### Qué API se usó y por qué

La [Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API)
del navegador, `navigator.vibrate()`. Es la forma de acceder al motor de vibración
desde la web y no agrega dependencias. Alcanza con duraciones y pausas.

| Capa | Archivo | Responsabilidad |
| --- | --- | --- |
| Servicio | [`pwa/src/services/vibration.js`](pwa/src/services/vibration.js) | Único lugar que llama a `navigator.vibrate()`; detecta soporte, define patrones y captura errores |
| Hook | [`pwa/src/hooks/useVibration.js`](pwa/src/hooks/useVibration.js) | Combina soporte y preferencia; ofrece `confirmSaved()`, `confirmRemoved()` y `setEnabled()` |
| Context | [`pwa/src/context/ExpensesContext.jsx`](pwa/src/context/ExpensesContext.jsx) | Guarda `vibration` junto a los demás ajustes |
| Pantallas | Alta, detalle y Ajustes | Usan el hook; no conocen la API |

### Permisos

La Vibration API no muestra un diálogo de permiso, así que no hay explicación previa
que dar. El navegador exige que la persona
[ya haya interactuado con la página](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate);
la app solo vibra como respuesta a Guardar, Eliminar o el interruptor.

El control queda en la persona con **Ajustes → Vibración**, activado por defecto. La
preferencia se guarda en `localStorage` (`@expensetracker/settings`), solo en ese
dispositivo.

### Cuando no está disponible

| Situación | Qué pasa |
| --- | --- |
| El navegador no tiene `navigator.vibrate` | El interruptor queda apagado y deshabilitado con «No disponible en este navegador.». Guardar y eliminar funcionan igual |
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

### Probar en un teléfono Android

1. En el teléfono, abrir en Chrome
   [expense-tracker-pwa-stp4.nicotrib699.workers.dev](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev).
2. Desactivar el modo silencio y No molestar.
3. En Ajustes, apagar y encender «Vibración»: debe sentirse un pulso.
4. Guardar un gasto de prueba (un pulso) y eliminarlo (dos pulsos).
5. Repetir con la PWA instalada.
6. Grabar un video y completar la tabla de compatibilidad con modelo y versiones.

La versión publicada escribe en la colección `expenses` de Firestore, la misma de
STP3. Para probar cambios sin publicar: `npm run dev -- --host` desde `pwa/`, y abrir
en el teléfono la dirección `Network`.

### Publicación

El 27/11/2026 se publicó en el Worker `expense-tracker-pwa-stp4` (versión
`badd0e87-415e-4ced-bec5-dc419fc48c51`), antes de confirmar estos cambios en git. Desde Chrome
en computadora se comprobó que carga, activa el Service Worker, consulta Firestore y
muestra «Vibración» habilitada. No se crearon gastos ni se probó una vibración.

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
