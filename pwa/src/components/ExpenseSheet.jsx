// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Hoja modal (<dialog>) reutilizada por el alta, el detalle y el laboratorio de vibraciones.
// - useSheetDialog: abrir como modal, foco y alto según el teclado.
// - useSheetMotion: animación de apertura/cierre y bloqueo de la navegación mientras se cierra.
import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import useSheetDialog from '../hooks/useSheetDialog.js';
import useSheetMotion from '../hooks/useSheetMotion.js';
import Icon from './Icon.jsx';

export default function ExpenseSheet({ title, onClose, children, headerAction }) {
  const dialog = useRef(null);
  const panel = useRef(null);
  const scrim = useRef(null);
  const back = useRef(null);
  const headingId = useId();
  useSheetDialog(dialog, back);
  const { closing, close } = useSheetMotion({ dialog, panel, scrim, onClose });

  return createPortal(<dialog ref={dialog} className="expense-dialog" aria-labelledby={headingId} onCancel={(event) => { event.preventDefault(); close(); }}>
    <div ref={scrim} className="sheet-scrim" aria-hidden="true" />
    <button data-testid="sheet-backdrop" data-vibration="close" className="sheet-backdrop" tabIndex={-1} aria-label="Cerrar tocando fuera del panel" onClick={close} />
    <section ref={panel} data-testid="expense-sheet" className="expense-sheet" data-closing={closing}>
      <div className="dialog-handle" aria-hidden="true" />
      <header className="dialog-heading"><button ref={back} className="icon-button" data-vibration="close" aria-label="Volver" title="Cancelar" onClick={close}><Icon name="arrow-back" size={23} /></button><h2 id={headingId}>{title}</h2>{headerAction}</header>
      <div className="sheet-content">{typeof children === 'function' ? children(close) : children}</div>
    </section>
  </dialog>, document.body);
}
