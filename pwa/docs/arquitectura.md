# Arquitectura por capas

Cada archivo arranca con una etiqueta `[CAPA …]` (PWA) o un recuadro `CAPA …` (Worker) que dice a qué capa pertenece. Regla general: **una capa solo llama a la de abajo**.

## Worker (servidor, `pwa/worker/`)

```
entry.js ─► routes/router.js ─► controllers/*.controller.js ─► middlewares/  (cortan el pedido si algo falla)
                                                            └► services/     (Cloudinary, Firestore, Auth, IA, Cuota)
                                       utils/ y config/ ◄── cualquier capa
```

| Capa | Carpeta | Responsabilidad | No hace |
|---|---|---|---|
| Entrada | `entry.js` | Exporta el handler que pide workerd | Lógica |
| Router | `routes/router.js` | Ruta + método → controlador; 404 y 405 | Validar datos |
| Controlador | `controllers/` | Orquesta un caso de uso y arma la respuesta HTTP | Firmar, consultar APIs |
| Middleware | `middlewares/` | Precondiciones: config (`requireEnv`), sesión (`requireUser`), cuerpo (`readJpeg`). Devuelven `{ response }` para cortar | Lógica de negocio |
| Servicio | `services/<área>/` | Negocio y APIs externas; recibe datos y devuelve datos o lanza | Leer `Request` o armar `Response` |
| Config | `config/limits.js` | Constantes (tamaños, tiempos) | — |
| Utils | `utils/` | Funciones puras (JSON, Base64, tamaño de JPEG) | Estado, red |

Ejemplo, **POST `/api/receipts/read`**:
`router` → `readReceipt.controller` → `requireEnv` → `requireUser` (→ `services/auth/verifyIdToken`) → `readJpeg` → `services/quota/takeQuota` → `services/ai/askModel` → `services/quota/settleQuota` → `json({ data })`.

`worker/index.js` es la API D1 de STP2: no se despliega (queda solo como referencia probada).

## PWA (cliente, `pwa/src/`)

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Router | `router/` | URL → pantalla |
| Vista | `pages/`, `components/`, `layouts/` | Solo dibujan (JSX) |
| Controlador de vista | `hooks/`, `use*.js` dentro de cada carpeta | Estado y eventos de la pantalla; llaman a servicios |
| Estado global | `context/ExpensesContext.jsx` (+ `useExpenseSource`, `useSettingsStore`) | Fuente única de gastos y ajustes |
| Servicio | `services/` | Firestore (`expensesStore.js`), Cloudinary, Worker, Tesseract, IndexedDB, vibración |
| Datos | `data/` | Valores fijos: categorías, estilos por categoría, filas de Ajustes |
| Utils (dominio) | `utils/` | Funciones puras: lectura del ticket, formato, filtros, validación |

**Regla de los componentes:** un `.jsx` solo importa y dibuja. Efectos, animaciones, handlers con más de una línea y listas de datos van a su propio archivo (`use*.js`, `data/*.js` o un subcomponente). Ejemplos: `ExpenseSheet` → `useSheetDialog` + `useSheetMotion`; `ExpenseHero` → `useObservedHeights` + `useHeroTransition` + `useFitText`; `MainLayout` → `useActiveTab` + `useHeroCollapse` + `BottomNav`.

Ejemplo, **guardar un gasto**: `NewExpenseModal` (vista) → `useSaveExpense` (controlador de vista) → `utils/expense.validateExpense` → `services/cloudinary` (subida) → `ExpensesContext.addExpense` → Firestore.
