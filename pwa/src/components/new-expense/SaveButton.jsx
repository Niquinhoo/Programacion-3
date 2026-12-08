// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Botón Guardar del alta. Mientras sube el comprobante muestra un spinner y queda deshabilitado.
export default function SaveButton({ uploading, disabled }) {
  return <button className="button action-button" type="submit" data-vibration="none" disabled={disabled} aria-busy={uploading}>
    {uploading
      ? <><span className="button-spinner" aria-hidden="true" /><span>Subiendo comprobante…</span></>
      : <><svg className="save-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span>Guardar</span></>}
  </button>;
}
