// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useEffect } from 'react';
import useVibration from './useVibration.js';

const CONTROLS = 'button, a[href], input[type="checkbox"], input[type="radio"]';

// Hace vibrar todos los botones y enlaces desde un único lugar.
// data-vibration elige la variación en un control o en su grupo; "none" lo excluye.
export default function useButtonVibration() {
  const { play } = useVibration();

  useEffect(() => {
    function onClick(event) {
      if (!(event.target instanceof Element) || !event.target.closest(CONTROLS)) return;
      const id = event.target.closest('[data-vibration]')?.dataset.vibration ?? 'tap';
      if (id !== 'none') play(id);
    }
    // Fase de captura: corre antes que la acción del botón, así «error» o «eliminado» reemplazan al toque.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [play]);
}
