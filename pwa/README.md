# ExpenseTracker PWA

## STP4 — Dispositivos (en desarrollo)

La rama `STP4` agrega vibración en todos los botones, con una variación según la acción, un interruptor en Ajustes y un laboratorio para probarlas (**Ajustes → Probar vibraciones**). El alta permite **escanear el ticket**: una cámara guiada que solo dispara con una foto nítida, lectura local con Tesseract.js y, si no es confiable, con IA en el Worker (`clairic-flash`, con límites por minuto y tope de gasto: [detalle](docs/lectura-de-tickets.md)) que completa comercio, total y categoría, y subida del comprobante a Cloudinary (`receiptUrl`). Bonus: una cola en IndexedDB sube los comprobantes guardados sin conexión, el detalle permite cambiar o quitar el comprobante y el Worker ([`worker/controllers/deleteReceipt.controller.js`](worker/controllers/deleteReceipt.controller.js)) borra de Cloudinary los que quedan sin uso, con una firma que solo él conoce. Para subir comprobantes hacen falta `VITE_CLOUDINARY_CLOUD_NAME` y `VITE_CLOUDINARY_UPLOAD_PRESET` (preset *unsigned*, con formato `webp` y la carpeta como prefijo del `public_id`: [configuración](../DISPOSITIVOS.md#preset-de-cloudinary)), y publicar antes [`firestore.rules`](../firestore.rules). [Arquitectura por capas](docs/arquitectura.md) · [Documentación del sensor y cómo probarlo en un teléfono](../DISPOSITIVOS.md) · [consigna](../docs/requerimientos-sprint-4.md).

URL pública de STP4: [expense-tracker-pwa-stp4.nicotrib699.workers.dev](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev). Usa la misma colección de Firestore que STP3 y es de acceso público: no cargues datos reales.

Se publica sola con **Workers Builds**: cada push a `STP4` compila `pwa/` con las variables `VITE_FIREBASE_*` y `VITE_CLOUDINARY_*` cargadas en Cloudflare (Settings → Build → Variables) y la despliega. Para probar en local, copiá `.env.example` a `.env` y completalo.

```sh
npm run build
npx wrangler deploy
```

Desde el Bonus, `wrangler.jsonc` tiene `main` (el Worker con la ruta de borrado) y el build deja la configuración en `dist/expense_tracker_pwa_stp4/wrangler.json`, no en `dist/wrangler.json`. `npx wrangler deploy` sin `--config` la encuentra sola (`.wrangler/deploy/config.json`). El comando de deploy de Workers Builds también tiene que ser `npx wrangler deploy`.

Para borrar comprobantes, el Worker necesita dos secretos, que se cargan una vez desde `pwa/` (la consola los pide; no se escriben en ningún archivo versionado):

```sh
npx wrangler secret put CLOUDINARY_API_KEY
npx wrangler secret put CLOUDINARY_API_SECRET
```

En local van en `pwa/.dev.vars` (ver [`.dev.vars.example`](.dev.vars.example)). Sin ellos la app funciona igual y los borrados esperan en la cola.

## STP3 — Firestore

En `STP3`, ejecutá `npm install` y `npm run dev` desde `pwa/`. La [guía de persistencia](../PERSISTENCIA.md) explica la arquitectura y el [informe de STP3](../docs/informe-sprint-3.md) reúne el progreso sobre STP2 y lo que falta para la entrega.

- **Sin `.env`:** los gastos y los ajustes se guardan en `localStorage` (US 4). Sirve para desarrollar sin Firebase.
- **Con `.env`:** copiá `.env.example` a `.env` y completá las variables `VITE_FIREBASE_*` con los datos de la app web de Firebase. Los gastos pasan a la colección `expenses` de Firestore, con caché persistente en IndexedDB. Los ajustes siguen en `localStorage`.

La PWA se sigue sirviendo desde Cloudflare Workers. El navegador usa el SDK de Firebase para hablar directo con Firestore; el Worker no hace de intermediario, porque así se perderían `onSnapshot()` y la caché offline. Vite incrusta las variables `VITE_` al compilar, así que tienen que existir en el entorno donde se ejecuta `npm run build`: en tu `.env` si publicás con Wrangler desde tu máquina, o en las variables de build de Workers Builds si el deploy lo hace Cloudflare desde git.

Con el servidor activo, `npm run test:ui` verifica el flujo en modo `localStorage`. Si `.env` existe, la prueba escribe en Firestore: corré `npm run dev` sin `.env` o usá un proyecto de prueba. `npm run test:offline` está desactualizada y hoy falla ([causa](../docs/informe-sprint-3.md#comprobaciones-del-27-de-noviembre)).

URL pública de STP3: [expense-tracker-pwa-stp3.nicotrib699.workers.dev](https://expense-tracker-pwa-stp3.nicotrib699.workers.dev). Es un Worker propio que solo sirve archivos estáticos (`pwa/wrangler.jsonc`), así que STP2 sigue online, con D1, en [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev). Para publicar STP3 a mano, desde la rama `STP3`: `npm run build` y `npx wrangler deploy --config dist/wrangler.json`.

## Referencia de STP2

Desde esta sección hasta el final se describe la versión de la rama `STP2`: sus comandos, API, comportamiento offline y comprobaciones no aplican a la PWA de STP3.

Aplicación React + Vite servida por un Cloudflare Worker. El Worker entrega la SPA y expone una API same-origin; los gastos viven en D1 (SQLite). Desde el 9/11/2026 la demostración es pública, sin Cloudflare Access, **solo mientras la cátedra corrige STP2**: Access únicamente admitía miembros de la cuenta Cloudflare del alumno. Cualquier visitante puede leer y crear gastos, por lo que no deben cargarse datos personales ni financieros reales. El [análisis de riesgo](../docs/despliegue-cloudflare-sprint-2.md#riesgo-de-la-apertura-y-por-qué-se-acepta) explica qué queda expuesto, por qué se acepta y cuándo se vuelve a activar Access.

## Desarrollo local

Requisitos: Node.js 22.16 o posterior y npm.

`compatibility_date` usa `2026-10-26`, la fecha más reciente que admite el runtime `workerd` incluido con las dependencias locales instaladas.

```sh
npm install
npm run dev
```

El plugin Cloudflare ejecuta el Worker local y Wrangler simula D1 localmente. Para datos iniciales y altas locales, aplicá las migraciones a la base local:

```sh
npx wrangler d1 migrations apply expense-tracker-pwa --local
npm run test
npm run build
npm run preview
```

El `database_id` de `expense-tracker-pwa` ya está configurado en `wrangler.jsonc`. Para crear/aplicar el esquema inicial en una D1 nueva:

```sh
npx wrangler d1 create expense-tracker-pwa
npx wrangler d1 migrations apply expense-tracker-pwa --remote
```

La semilla usa `INSERT OR IGNORE`, así que se puede volver a aplicar sin duplicar los gastos 1/2/3. El alta de la interfaz se confirma únicamente tras una respuesta exitosa del Worker y D1. Las migraciones versionadas se guardan en `migrations/`.

## API

- `GET /api/expenses`: lista gastos.
- `GET /api/expenses/:id`: detalle por ID (404 si falta).
- `POST /api/expenses`: crea un gasto `{ "name", "amount", "category", "notes?" }`.

El servidor valida los campos y ejecuta SQL parametrizado. Las rutas de API no usan CORS. No hay credenciales en el cliente. La API es pública mientras dure la revisión; para volver a restringirla, reactivá Cloudflare Access sobre el Worker completo.

## Publicación

El Worker está publicado en [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev) con acceso público. Hasta el 8/11/2026 estuvo protegido por Cloudflare Access para miembros de la cuenta; se quitó en el hotfix del 9/11/2026 para que la cátedra pueda entrar. `workers.dev` está habilitado y las URLs de preview permanecen desactivadas. El historial de configuración y el procedimiento de despliegue están en [el runbook](../docs/despliegue-cloudflare-sprint-2.md).

## Instalación y conexión

El manifest, el Service Worker y los assets estáticos permiten instalar y abrir la interfaz después de la primera carga. El servicio de gastos guarda la última lista obtenida correctamente de D1 en Cache Storage (`expense-tracker-expenses-v1`). Al fallar la conexión, Inicio, Gastos y los detalles por ID usan esa lista, incluso si el detalle nunca se abrió online. Se muestra un aviso de copia offline; una lista vacía también es válida. Sin una carga previa correcta se informa que no hay copia disponible.

**Las altas requieren internet.** Un alta confirmada actualiza también la copia local. Si falla, se conservan los campos del formulario y no se encola ni se confirma un gasto. Al recibir el evento `online` del navegador se actualizan listado y detalle desde D1; también se puede recargar manualmente. Un error HTTP online no se sustituye por la copia. Las respuestas de autenticación (401/403, redirección o HTML de login) invalidan la copia y piden iniciar sesión; no se cachean cookies ni páginas de Access.

La copia pertenece al perfil y origen del navegador y puede contener gastos privados. Puede quedar desactualizada o ser eliminada por el navegador. Para quitarla, borrá los datos del sitio desde la configuración del navegador; el botón «Cerrar sesión» de Ajustes sigue siendo demostrativo. Si Cache Storage está bloqueado o sin espacio, las operaciones online siguen funcionando y la lectura offline puede no estar disponible. No se agrega persistencia a la app Expo.

En Android/Chrome se ofrece «Instalar App» cuando el navegador emite `beforeinstallprompt`. En iOS/Safari, usá Compartir → Agregar a pantalla de inicio.

## Continuidad visual con STP1

La PWA usa las mismas fuentes locales (Plus Jakarta Sans y JetBrains Mono), Ionicons, colores, medidas, tarjetas, filtros y barra inferior del proyecto Expo. El encabezado responde al scroll de Inicio; al cambiar entre Inicio y Gastos, el botón de alta se transforma en botón flotante y conserva su salto final.

- Paneles de alta y detalle: apertura de **340 ms**, cierre de **220 ms**, curvas cúbicas y fondo `#101D38A6`.
- Encabezado y botón: transformación de **360 ms**, salto de **110 ms**, resorte con rigidez 220, amortiguación 14 y masa 0,5. El encabezado permanece estable **3500 ms** después de cada transición.
- Escape, fondo, flecha y atrás del navegador esperan el cierre antes de desmontar. Los filtros, el scroll y las pantallas de fondo se conservan; el detalle mantiene `/expenses/:id` y admite enlaces directos.
- El formulario inicial conserva la altura de STP1. Su ícono de nota permite desplegar las notas opcionales de STP2; el detalle muestra notas cuando existen. El guardado sigue utilizando la API/D1 y conserva el formulario ante un error.
- Se respeta la preferencia de movimiento reducido. Las fuentes e íconos se incluyen en el precache; los gastos consultados tienen una copia de lectura offline separada.

Con el servidor local activo, `npm run test:ui` ejecuta la comprobación de navegador. Requiere Playwright con Chromium disponible; se puede indicar su módulo mediante `PLAYWRIGHT_MODULE` y otro servidor mediante `PWA_URL`. No realiza altas reales: las respuestas de guardado y error se simulan dentro del navegador.

El 29/10/2026 se compararon STP1 web y STP2 con Chromium a 320, 390, 600 y 1024 px: coinciden las medidas del encabezado, botón, tarjetas, barra y formulario inicial. Se comprobaron historial, foco, filtros, apertura/cierre, scroll del encabezado, movimiento reducido, errores/confirmación de guardado y fuentes offline en producción local. La versión `2680fe12-8e4b-44e4-8830-2c55d7d2ce83` se publicó ese día en [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev). Tras el despliegue, las pantallas y rutas de API probadas devolvieron `302` al inicio de sesión de Cloudflare Access. No se hicieron altas reales en D1 ni se probó desde un teléfono físico o Expo Go.

## Cierre local del 8 de noviembre de 2026

La lectura offline de datos, la actualización de Expo y la documentación de esta fecha están incluidas en el commit `7abdbcf`, enviado a `origin/STP2`. La PWA se desplegó el 8/11/2026 a las 19:31 de Buenos Aires: versión `2dbc13a9-ad01-4bc0-ab24-93e478d51a32` al 100% del tráfico. Se conservaron D1 y Access; las rutas de la app, API, manifest, Service Worker y assets redirigen a Access sin sesión. Después se verificaron navegación autenticada, lectura offline y guardado online con persistencia en Chrome de escritorio. Se conserva un gasto de prueba de ARS 1,00 (ID `4`), por lo que producción tiene cuatro gastos y total $75.001. Quedan las pruebas físicas y las capturas de teléfono/Expo Go. El [informe del sprint](../docs/informe-sprint-2.md#verificación-autenticada-en-producción) registra la evidencia; el [registro de publicación](../docs/despliegue-cloudflare-sprint-2.md#publicación-del-8-de-noviembre-de-2026) identifica el despliegue.

Para repetir las comprobaciones de navegador, primero generar y servir producción:

```sh
npm run build
npm run preview
```

Con preview en `http://127.0.0.1:4173`, en otra terminal de `pwa/`:

```powershell
npm run test:offline
$env:PWA_URL = 'http://127.0.0.1:4173'
npm run test:ui
npm test
```

`test:offline` comprueba recargas de Inicio, Gastos, Ajustes y un detalle nunca visitado online, ID inexistente, formulario conservado al fallar el alta, recuperación de conexión, lista vacía, errores HTTP, invalidación por autenticación y almacenamiento bloqueado. Las consultas usan D1 local; los POST de prueba se simulan en el navegador. No crea gastos remotos. Requiere Playwright/Chromium, con la misma resolución de `PLAYWRIGHT_MODULE` que `test:ui`.

Si se vuelve a compilar mientras preview está abierto, reiniciar preview: el servidor puede conservar el índice de assets anterior y responder HTML para un archivo JS nuevo.

### Lighthouse Mobile

Se ejecutó Lighthouse **12.8.2**, en modo Mobile, sobre el preview de producción con D1 local. No se auditó la página de login de Access ni se atribuyen estos resultados a la URL desplegada.

[Informe HTML](../docs/evidence/stp2/lighthouse-mobile.report.html) · [Datos JSON](../docs/evidence/stp2/lighthouse-mobile.report.json) · [Resultados y límites](../docs/informe-sprint-2.md)

![Captura del informe Lighthouse Mobile local](../docs/evidence/stp2/lighthouse-mobile.png)

Para reproducir en Windows/PowerShell, con preview activo:

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npx.cmd --yes lighthouse@12.8.2 http://127.0.0.1:4173 --output=html --output=json --output-path=../docs/evidence/stp2/lighthouse-mobile --chrome-flags=--headless=new --only-categories=performance,accessibility,best-practices,seo --quiet
```

### Capturas de navegador

Estas capturas tienen viewport 390 × 844 y corresponden a Chromium en computadora. La comparación y las capturas de PWA instalada/Expo Go en teléfono siguen pendientes.

| Inicio online | Inicio recargado offline |
| --- | --- |
| ![PWA online en Chromium](../docs/evidence/stp2/inicio-chromium.png) | ![PWA offline en Chromium](../docs/evidence/stp2/offline-chromium.png) |
