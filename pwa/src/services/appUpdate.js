// [CAPA SERVICIO — habla con el exterior (Firestore, Cloudinary, Worker, navegador). Sin JSX.]
// Una versión nueva recarga la página. Si pasa mientras se carga un gasto se pierde la foto,
// así que se aplica recién cuando no hay ningún formulario ni la cámara abiertos.
const isBusy = () => Boolean(document.querySelector('[data-testid="expense-sheet"], dialog[open]'));

export function applyWhenIdle(apply, { busy = isBusy, wait = 2000 } = {}) {
  if (busy()) setTimeout(() => applyWhenIdle(apply, { busy, wait }), wait);
  else apply();
}
