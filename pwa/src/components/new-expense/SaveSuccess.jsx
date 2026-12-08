// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Confirmación «Gasto guardado» con la animación de éxito; avisa si el comprobante quedó en cola.
import StatusBurst from '../StatusBurst.jsx';

export default function SaveSuccess({ queued }) {
  return <div className="save-success" role="status"><StatusBurst kind="success" size={84} /><strong>Gasto guardado</strong>{queued && <small>El comprobante se subirá cuando vuelva la conexión.</small>}</div>;
}
