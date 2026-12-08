// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Abre un <dialog> como modal al montarse y lo cierra al desmontarse. Devuelve el ref para el <dialog>.
import { useLayoutEffect, useRef } from 'react';

export default function useShowModal() {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  return dialog;
}
