# Lectura de tickets: diseño, límites y avance

Rama `STP4` (publica sola con Workers Builds), integrada en `main`. Última actualización: 28/11/2026.

## Cómo se lee un ticket

```
foto (cámara o galería)
  → 720p (lado corto 720 px, lado largo máximo 2560 px, sin agrandar)
  → Tesseract en el teléfono (gratis, sin conexión)
      ├─ lectura confiable ───────────────────────────→ formulario
      └─ lectura dudosa o falla
           → sesión anónima de Firebase
           → POST /api/receipts/read (Worker)
                ID token → formato y tamaño → límite por minuto → tope de gasto → clairic-flash
                ├─ propuesta con total válido ────────→ formulario
                └─ cualquier error o cuota agotada ───→ lectura de Tesseract (o carga manual)
```

La persona siempre revisa y confirma antes de guardar.

## Índice de confianza

Una lectura local es **confiable** si cumple todo:

| Condición | Motivo si falla |
|---|---|
| Confianza de Tesseract ≥ 80 sobre 100 | `low-confidence` |
| Encontró la línea del total | `no-total` |
| El total no es adivinado (monto más alto) | `amount-guessed` |
| Encontró el comercio | `no-title` |

Las tres últimas se suman a la confianza porque Tesseract puede estar seguro de las letras y aun así no encontrar el total.

Respuesta de la IA: sin un total mayor que cero se descarta. El total tiene confianza propia: si es menor a 0,8 se marca para revisar. Comercio, categoría y fecha comparten una confianza: si es menor a 0,4 se marca el comercio.

Umbrales: `MIN_OCR_CONFIDENCE` y `MIN_AI_CONFIDENCE` en `src/utils/receipt/index.js`. Todavía no se calibraron con tickets reales.

## Límites

| Límite | Valor | Dónde |
|---|---|---|
| Lecturas con IA por usuario | 10 por minuto | `worker/services/quota/quota.js` |
| Lecturas con IA por IP | 10 por minuto | `worker/services/quota/quota.js` |
| Excedente de Workers AI | US$0,50 por mes (45.454 neuronas) | `worker/services/quota/quota.js` |
| Neuronas gratis | 10.000 por día (reinicia 00:00 UTC) | Cloudflare |
| Foto aceptada | JPEG, hasta 1 MiB y 720 × 2560 px | `worker/middlewares/readJpeg.js` |

Los límites solo afectan a la IA: la lectura local nunca se bloquea.

Estimación inicial para una foto de 720 × 1280: 13 neuronas (920 tokens de imagen + 2 + 500 de esquema). Con eso son unas 760 lecturas gratis por día y unas 3.500 más con los US$0,50. **Esta estimación resultó baja:** la primera lectura real consumió 4.309 tokens (39,17 neuronas), unas 3 veces más. Ver [Lecturas reales](#lecturas-reales).

### Contadores en Firestore (colección `aiQuota`)

| Documento | Cuenta |
|---|---|
| `user_<uid>_<minuto>` | Lecturas del usuario en ese minuto |
| `ip_<hash>_<minuto>` | Lecturas de la IP (se guarda un hash, no la IP) |
| `day_<AAAA-MM-DD>` | Neuronas reservadas en el día |
| `month_<AAAA-MM>` | Neuronas por encima de las gratis en el mes |

Cada suma es atómica (`documents:commit` con `increment`). Las reglas (`firestore.test.rules` y `firestore.rules`) la cierran a los clientes; el Worker entra con una cuenta de servicio. No se usa D1.

## Limitaciones conocidas

- La ventana por minuto es fija: en el cambio de minuto pueden pasar hasta 20 lecturas seguidas.
- El tope cuenta solo las lecturas de esta app. Las neuronas gratis son de toda la cuenta: si otro Worker usa Workers AI, el excedente real puede ser mayor. Configurar además una alerta de facturación en Cloudflare.
- El mes del tope es el calendario en UTC, no el ciclo de facturación.
- Se reserva el costo antes de llamar al modelo y se ajusta con el consumo informado: una llamada fallida deja la reserva.
- Las cuentas anónimas se pueden crear en cantidad; el límite por IP y el tope de gasto cubren ese caso.
- Una red compartida (misma IP) comparte las 10 lecturas por minuto.
- El plan gratuito de Firestore permite 20.000 escrituras por día; cada lectura con IA usa hasta 6. Los intentos rechazados también escriben.
- `clairic-flash` es una versión preliminar y no declara precisión en español.
- A 720p la letra chica de tickets largos puede leerse peor.

## Puesta en marcha

- [x] Firebase → Authentication → Sign-in method → habilitar **Anónimo**.
- [x] Google Cloud → IAM → cuenta de servicio `worker-cuota-ia` solo con el rol **Usuario de Cloud Datastore** (creada el 28/11/2026).
- [x] Cuenta `worker-cuota-ia` → Claves → Agregar clave → JSON (no versionarla; borrarla después de cargar los secretos).
- [x] Desde `pwa/`: `npx wrangler secret put FIREBASE_CLIENT_EMAIL` y `npx wrangler secret put FIREBASE_PRIVATE_KEY` (campos `client_email` y `private_key` del JSON). Para `npm run dev`, en `.dev.vars`.
- [x] `npx wrangler login` (el binding de IA se usa en remoto también en desarrollo).
- [ ] Opcional: Firestore → TTL sobre `aiQuota.expiresAt` para borrar contadores viejos (puede requerir facturación activada).
- [ ] Cloudflare → alerta de facturación.
- [x] Publicar `firestore.test.rules` (cierra `aiQuota`; sin esto cualquiera puede reiniciar los contadores): `npx firebase-tools deploy --only firestore:rules`, desde la raíz.
- [x] Desplegar.

## Avance

| Paso | Estado |
|---|---|
| Foto estándar 720p | Hecho, con prueba |
| Filtro por confianza (Tesseract → IA) | Hecho, con prueba |
| IA `clairic-flash` en el Worker | Hecho, una lectura real |
| Sesión anónima y verificación del ID token | Hecho, una sesión real aceptada |
| Límite por usuario e IP | Hecho; contadores reales creados, corte probado solo simulado |
| Tope de US$0,50 | Hecho, probado con Firestore simulado |
| Configuración en Firebase y Cloudflare | Hecho, falta la alerta de facturación |
| Reglas publicadas (`aiQuota` responde 403, `expenses` 200) | Hecho el 28/11/2026 |
| Despliegue (versión `63c575c6`) con build local | Hecho el 28/11/2026; falta commit para que Workers Builds no lo pise |
| Prueba real en el teléfono | Primera lectura con IA correcta de punta a punta (28/11/2026) |
| Reserva de cuota ajustada al consumo real | Hecho y con prueba; falta ver una lectura real con el cambio |
| Calibrar umbrales | Pendiente |

## Medición para calibrar

La consola del navegador muestra `Ticket leído { engine, confidence, status }` en todas las lecturas. Los logs del Worker (Cloudflare → Workers → Observability, sin muestreo) guardan `ocrConfidence`, `aiConfidence`, `found`, `reserved` y `usage`, solo de las lecturas que llegan a la IA: las que resuelve Tesseract no pasan por el Worker. Probar al menos 20 tickets y completar:

| # | Ticket | Confianza Tesseract | Motor usado | Total correcto | Comercio correcto | Tokens |
|---|---|---|---|---|---|---|
| 1 | | | | | | |

Con la tabla completa:

- Si Tesseract acierta con confianza menor a 80, bajar el umbral (ahorra tokens).
- Si se equivoca con 80 o más, subirlo.
- Si la IA falla en tickets largos, subir la resolución en `fitTicket` y en los límites del Worker.

## Lecturas reales

Fuentes: Cloudflare → Workers → Observability, Cloudflare → Workers AI → uso, y Firestore `aiQuota`.

### 1. Lectura del 28/11/2026, 13:45:43 (UTC-3)

Teléfono Android con Chrome. Worker versión `9233e7af`.

| Dato | Valor |
|---|---|
| Confianza de Tesseract | 68 de 100 (menor a 80: pasó a la IA) |
| Respuesta | `200`, resultado `ok` |
| Campos hallados | comercio, total, fecha y categoría |
| Confianza del comercio | 0,889 (umbral 0,6) |
| Confianza del total | 0,926 (umbral 0,8) |
| Confianza de la fecha | 0,389 (sin umbral: se completa igual) |
| Confianza de la categoría | 0,941 (sin umbral) |
| Tamaño de la foto enviada | 251.889 bytes (JPEG) |
| Tiempo total del Worker | 1.601 ms |
| Tiempo de CPU | 59 ms |
| Tokens de entrada | 4.309 |
| Tokens de salida | 20 (no se cobran) |
| Neuronas consumidas | 39,17 |
| Costo equivalente | US$0,00043 (dentro de las 10.000 gratis del día) |
| Neuronas reservadas por la cuota | 14 |
| Contadores creados | `user_…`, `ip_…` y `day_2026-11-28` = 14; sin documento de mes (no hubo excedente) |
| Total y comercio correctos | Sin confirmar |

Consumo de Workers AI de la cuenta ese día: 39,17 neuronas, todas de esta lectura.

### La cuota cuenta de menos

La reserva calcula un token por bloque de 32 × 32 px más 500 de esquema (unos 1.500 para esta foto) y el modelo cobró 4.309. Causa (medida después): el modelo cobra la imagen una vez por cada campo de primer nivel; eran 4 campos, 4 copias (`usage.passes` cuenta pasos de decodificación, no copias).

Con este consumo (antes de la corrección):

| | Estimado antes | Con la medición |
|---|---|---|
| Neuronas por lectura | 13 | 39 |
| Lecturas gratis por día | 760 | 255 |
| Lecturas extra con US$0,50 | 3.500 | 1.160 |

El contador cree que quedan neuronas gratis cuando ya se agotaron, así que **el tope de US$0,50 no se cumple**: con uso máximo todos los días el excedente real podría rondar los US$7 por mes (solo en plan Workers Paid; en el gratuito la IA se detiene al llegar a las 10.000 diarias).

**Corrección (28/11/2026):** antes de llamar se reserva el costo estimado (primero 3 pasadas, hoy las 2 copias: 22 neuronas para 720 × 1280); con la respuesta, `settleQuota` suma o devuelve la diferencia con `input_tokens` y los logs guardan `reserved` y `usage` completo. Si el ajuste falla queda la reserva. El contador del 28/11 conserva las 14 de la primera lectura. Una lectura que cueste más que la reserva puede pasar el tope por esa diferencia.

## Pasadas de imagen: medición del 28/11/2026

Modelo real, llamado con un Worker de prueba local y dos fotos sintéticas de 720 × 1360 (una limpia y otra borrosa, con sombra y ruido). Todas las variantes leyeron bien comercio (salvo la actual en la foto mala: «EL CEIBO»), total, categoría y fecha. Tokens = copias × 924 + esquema, exacto en todos los casos.

| Variante | Copias | Tokens | Neuronas | Confianza limpia | Confianza mala |
|---|---|---|---|---|---|
| 4 campos sueltos (anterior) | 4 | 4.309 | 39,2 | total 0,98 · comercio 0,83 · fecha 0,89 | total 0,99 · comercio 0,23 · fecha 0,88 |
| 1 objeto con todo (descartada) | 1 | 1.252 | 11,4 | 0,30 | 0,44 |
| 1 objeto sin fecha | 1 | 1.218 | 11,1 | 0,55 | 0,55 |
| objeto sin fecha + fecha | 2 | 2.363 | 21,5 | 0,55 · fecha 0,89 | 0,55 · fecha 0,88 |
| **total + objeto (comercio, categoría, fecha): en uso** | 2 | 2.242 | 20,4 | total 0,98 · resto 0,50 | total 0,99 · resto 0,67 |

Con 1 copia la confianza es baja aun acertando y no sigue la calidad de la foto (la limpia puntúa menos que la mala).

**Decisión (28/11/2026): 2 copias por defecto y como máximo**, con la variante «total + objeto», que recupera la confianza propia del total (una prueba controla la cantidad). Se reservan 22 neuronas para 720 × 1280 y la lectura medida cuesta unas 21: alrededor de 490 lecturas gratis por día y 2.200 más con los US$0,50.

### 2. Lectura del 28/11/2026, 13:58:56 (UTC-3): la IA no respondió

Android con Chrome, Worker versión `08c57918` (2 copias). Ticket térmico en la mano sobre fondo oscuro, legible.

| Dato | Valor |
|---|---|
| Confianza de Tesseract | 65 de 100 |
| Foto | 720 × 960, 82.439 bytes |
| Resultado | `canceled` a los 14.932 ms: la PWA corta a los 15 s y quedó la lectura de Tesseract (mala) |
| Tiempo de CPU | 14 ms (el resto fue espera del modelo) |
| Cuota | reservó 18 neuronas, sin ajuste ni log de la lectura (el Worker se canceló) |
| Consumo real del pedido | No se pudo aislar |

Reproducción con la misma foto (modelo real, Worker local):

| Variante | Tiempo | Total | Comercio | Fecha | Tokens |
|---|---|---|---|---|---|
| En producción (fecha `text` sin largo máximo) | sin respuesta en 90 s | — | — | — | — |
| Fecha con `maxLength: 10` | 1,1 s | 11.700 (0,97) | D AMORE (0,21) | 14/11/26 | 1.725 |
| Sin fecha en el objeto | 0,7 s | 11.700 (0,97) | D AMORE (0,22) | — | 1.680 |
| 4 campos sueltos (anterior) | 0,5 s | 11.700 (0,97) | D AMORE PLAZA DE LOS NINOS (0,52) | 14/11/26 (0,74) | 3.253 |

Causa probable: el campo de fecha, pedido como DD/MM/AAAA y sin largo máximo, no termina de generarse cuando el ticket trae el año con dos cifras. Con `maxLength: 10` responde.

**Corrección (28/11/2026):**

- La fecha tiene `maxLength: 10` y una prueba exige largo máximo en todo campo `text`.
- El Worker corta al modelo a los 10 s, responde `502` y registra `ocrConfidence` y `reserved`. Queda la reserva en la cuota: el consumo de un pedido cortado no se conoce.
- Si la IA no responde, la PWA avisa «La IA no respondió; esta es la lectura del teléfono».

Verificado con el modelo real y la misma foto, con los campos del Worker: 3 de 3 respuestas en 1,1 a 1,2 s (total 11.700, D AMORE, 14/11/26, 1.725 tokens, unas 16 neuronas).

Pendiente: en esta foto el comercio salió bien con confianza 0,21 y se marca para revisar (umbral 0,4). Juntar más tickets antes de moverlo.

## Despliegue del 28/11/2026

Workers Builds falló tres veces al clonar el repositorio (`error occurred while fetching repository`) con `c417761` y `957f0ad`. Se publicó `957f0ad` a mano con Wrangler desde una copia limpia (versión `7b177d13`), pasando `VITE_CLOUDINARY_CLOUD_NAME` y `VITE_CLOUDINARY_UPLOAD_PRESET` al build.

Pendiente: revisar la conexión con GitHub en Cloudflare → Settings → Build, y quitar de las variables de build `CLOUDINARY_API_SECRET`, `VITE_CLOUDINARY_API_SECRET` y `VITE_CLOUDINARY_API_KEY`.

### 3. Lectura del 28/11/2026, 14:30:36 (UTC-3): correcta

Versión `7b177d13`, mismo ticket de heladería.

| Dato | Valor |
|---|---|
| Confianza de Tesseract | 65 |
| Respuesta | `200` en 1.809 ms (CPU 17 ms) |
| Confianza del total | 0,97 |
| Confianza de comercio, categoría y fecha | 0,30 (se marca el comercio para revisar) |
| Tokens | 1.725 de entrada (660 imagen, 405 esquema), 52 de salida |
| Neuronas | unas 16; reserva 18 |
| Resultado según la persona | Lo leyó bien |

## Primera foto perdida

En esa prueba la primera carga de la foto no hizo nada y hubo que repetirla; los logs muestran un solo pedido, o sea que el primero no llegó al Worker. Causa probable (sin reproducir en el teléfono): con `registerType: 'autoUpdate'` la PWA recargaba la página apenas se activaba una versión nueva, y esa fue la primera apertura después de un despliegue.

**Corrección:** `registerType: 'prompt'` y `applyWhenIdle()`: la versión nueva espera a que no haya formulario ni cámara abiertos. El cambio rige a partir de la versión que ya lo incluye; para tomarla hay que cerrar la app y volver a abrirla.

`checks/offline.mjs` pasa el arranque y el alta sin conexión pero falla al final porque todavía espera que el gasto desaparezca al recargar (comportamiento anterior a Firestore).
