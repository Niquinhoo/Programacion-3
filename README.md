# ExpenseTracker — Programación III

Repositorio con las dos implementaciones de ExpenseTracker. `main` solo contiene este README: el código de cada sprint está en su rama.

| Sprint | Rama | Proyecto | Ejecución |
| --- | --- | --- | --- |
| STP1 | `STP1` | Expo / React Native en la raíz, con datos de ejemplo | `npm install` y `npm start`, abrir con Expo Go compatible con SDK 57 |
| STP2 | `STP2` | React / Vite PWA en `pwa/`, con D1 | [PWA publicada](https://expense-tracker-pwa.nicotrib699.workers.dev) |
| STP3 | `STP3` | Expo en la raíz y PWA en `pwa/`, con persistencia y Firestore | [Guía de persistencia](https://github.com/Niquinhoo/Programacion-3/blob/STP4/PERSISTENCIA.md) y [PWA publicada](https://expense-tracker-pwa-stp3.nicotrib699.workers.dev) |
| STP4 | `STP4` | PWA con vibración, escáner de tickets (cámara guiada + OCR) y comprobantes en Cloudinary; falta probar en un teléfono (en desarrollo) | [Dispositivos](https://github.com/Niquinhoo/Programacion-3/blob/STP4/DISPOSITIVOS.md), [consigna](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/requerimientos-sprint-4.md) y [PWA publicada](https://expense-tracker-pwa-stp4.nicotrib699.workers.dev) |

## Progreso de STP3 sobre STP2

| Antes (STP2) | Ahora (STP3) |
| --- | --- |
| Expo con tres gastos fijos y PWA con D1, sin datos en común | Las dos apps comparten los gastos en Firestore, en tiempo real |
| Alta solo en la PWA y con internet | Alta y baja en las dos; la PWA admite altas sin conexión y las sincroniza |
| Ajustes informativos | Notificaciones y modo oscuro conservan su valor (todavía sin tema oscuro) |

| Historia de STP3 | Expo | PWA |
| --- | --- | --- |
| US1 — Context | Implementada | Implementada |
| US2 — Registrar y eliminar | Implementada | Verificada en navegador |
| US3 / US4 — Persistencia local | Falta probar en Expo Go | Verificada en la PWA instalada |
| US5 — Firestore | Falta probar en Expo Go | Publicada y verificada |
| US6 — Sin conexión | Pendiente | Verificada, con capturas y video |

El [informe de STP3](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/informe-sprint-3.md) detalla la comparación, las
comprobaciones del 27 de noviembre de 2026, las diferencias respecto de STP2 y los
pendientes.

## Validación

En la raíz, con la rama `STP4`:

```sh
npm ci
npm test
npm run lint
npm run typecheck
npx expo-doctor
```

En `pwa/`:

```sh
npm ci
npm test
npm run build
```

Resultados y límites: [informe de STP3](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/informe-sprint-3.md#comprobaciones-del-27-de-noviembre).

## Estado de la entrega de STP2

Registro histórico del sprint anterior; describe la rama `STP2`.

PWA de STP2: [expense-tracker-pwa.nicotrib699.workers.dev](https://expense-tracker-pwa.nicotrib699.workers.dev), con acceso público temporal para que la cátedra pueda revisarla sin iniciar sesión. Se quitó Cloudflare Access solo durante la corrección; los riesgos y la fecha de cierre están en el [análisis de riesgo](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/despliegue-cloudflare-sprint-2.md#riesgo-de-la-apertura-y-por-qué-se-acepta). No cargues datos reales en la demostración.

El [informe de STP2](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/informe-sprint-2.md) reúne la comparación Expo/PWA,
las comprobaciones, el informe Lighthouse y los pendientes de entrega.
Las mejoras del 8 de noviembre de 2026 están verificadas en la rama `STP2`,
incluidas en el [commit 7abdbcf](https://github.com/Niquinhoo/Programacion-3/commit/7abdbcfa3e14ba41be4f007dc0aa3fc105a05043)
y desplegadas en Cloudflare al 100% del tráfico. El [registro de publicación](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/despliegue-cloudflare-sprint-2.md#publicación-del-8-de-noviembre-de-2026)
identifica la versión y sus comprobaciones.

La PWA de STP2 conserva la última lista de D1 para consultar gastos y detalles sin
conexión, después de una primera carga correcta. Las altas requieren internet.
Expo está actualizado a `57.0.32`, dentro del SDK 57.

Falta verificar la PWA instalada en un teléfono y la aplicación nativa en Expo Go,
y adjuntar sus capturas equivalentes. Las capturas de Chromium son evidencia web.
La versión publicada se verificó, incluidos lectura offline y guardado online con
persistencia tras recargar. El 9 de noviembre de 2026 se corrigió el diseño
responsive con nombres y montos largos y se quitó Cloudflare Access para que la
cátedra pueda entrar sin cuenta. El [hotfix del 9 de noviembre](https://github.com/Niquinhoo/Programacion-3/blob/STP4/docs/despliegue-cloudflare-sprint-2.md#hotfix-del-9-de-noviembre-de-2026-acceso-público-y-responsive)
detalla los pasos de publicación y verificación.
