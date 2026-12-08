// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Botón flotante «Nuevo gasto»; el salto animado al expandirse/contraerse vive en useJumpAnimation.
import useJumpAnimation from '../hooks/useJumpAnimation.js';
import Icon from './Icon.jsx';

export default function NewExpenseButton({ expanded, onClick }) {
  const button = useJumpAnimation(expanded);
  return <div className={`new-button-slot${expanded ? ' expanded' : ''}`}>
    <button ref={button} data-testid="new-expense-button" data-vibration="open" className="new-expense-button" aria-label={expanded ? 'Cargar un gasto' : 'Nuevo gasto'} onClick={onClick}>
      <Icon className="new-button-plus" name="add" size={30} /><span className="new-button-label" aria-hidden="true">Cargar un gasto</span><Icon className="new-button-arrow" name="arrow-forward" size={22} />
    </button>
  </div>;
}
