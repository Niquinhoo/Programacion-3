# Lectura de tickets: diseño, límites y avance

Rama `STP4`. Última actualización: 28/11/2026.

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

Respuesta de la IA: sin un total mayor que cero se descarta. Si la confianza del total es menor a 0,8, o la del comercio menor a 0,6, el campo se marca para revisar.

Umbrales: `MIN_OCR_CONFIDENCE` y `MIN_AI_CONFIDENCE` en `src/utils/receipt.js`. Todavía no se calibraron con tickets reales.

## Límites

| Límite | Valor | Dónde |
|---|---|---|
| Lecturas con IA por usuario | 10 por minuto | `worker/quota.js` |
| Lecturas con IA por IP | 10 por minuto | `worker/quota.js` |
| Excedente de Workers AI | US$0,50 por mes (45.454 neuronas) | `worker/quota.js` |
| Neuronas gratis | 10.000 por día (reinicia 00:00 UTC) | Cloudflare |
| Foto aceptada | JPEG, hasta 1 MiB y 720 × 2560 px | `worker/receipts.js` |

Los límites solo afectan a la IA: la lectura local nunca se bloquea.

Costo estimado de una foto de 720 × 1280: 13 neuronas (920 tokens de imagen + 2 + 500 de esquema). Con eso son unas 760 lecturas gratis por día y unas 3.500 más con los US$0,50. Es una estimación por fórmula: comparar con `usage` en los logs del Worker.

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
- Se reserva el costo antes de llamar al modelo: una llamada fallida también cuenta.
- Las cuentas anónimas se pueden crear en cantidad; el límite por IP y el tope de gasto cubren ese caso.
- Una red compartida (misma IP) comparte las 10 lecturas por minuto.
- El plan gratuito de Firestore permite 20.000 escrituras por día; cada lectura con IA usa de 3 a 4. Los intentos rechazados también escriben.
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
| IA `clairic-flash` en el Worker | Hecho, probado solo con modelo simulado |
| Sesión anónima y verificación del ID token | Hecho, probado con claves simuladas |
| Límite por usuario e IP | Hecho, probado con Firestore simulado |
| Tope de US$0,50 | Hecho, probado con Firestore simulado |
| Configuración en Firebase y Cloudflare | Hecho, falta la alerta de facturación |
| Reglas publicadas (`aiQuota` responde 403, `expenses` 200) | Hecho el 28/11/2026 |
| Despliegue (versión `63c575c6`) con build local | Hecho el 28/11/2026; falta commit para que Workers Builds no lo pise |
| Prueba real en el teléfono | Pendiente |
| Calibrar umbrales | Pendiente |

## Medición para calibrar

La consola del navegador muestra `Ticket leído { engine, confidence, status }` en todas las lecturas. Los logs del Worker (Cloudflare → Workers → Observability, sin muestreo) guardan `ocrConfidence`, `aiConfidence`, `found` y `tokens`, solo de las lecturas que llegan a la IA: las que resuelve Tesseract no pasan por el Worker. Probar al menos 20 tickets y completar:

| # | Ticket | Confianza Tesseract | Motor usado | Total correcto | Comercio correcto | Tokens |
|---|---|---|---|---|---|---|
| 1 | | | | | | |

Con la tabla completa:

- Si Tesseract acierta con confianza menor a 80, bajar el umbral (ahorra tokens).
- Si se equivoca con 80 o más, subirlo.
- Si la IA falla en tickets largos, subir la resolución en `fitTicket` y en los límites del Worker.
