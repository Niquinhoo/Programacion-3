// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Abre el <dialog> de la hoja como modal, le da el foco al botón Volver y lo ajusta al viewport visible
// (con teclado abierto en el teléfono). Al desmontar lo cierra y devuelve el foco a donde estaba.
import { useLayoutEffect } from 'react';

export default function useSheetDialog(dialog, firstFocus) {
  useLayoutEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    element.showModal();
    firstFocus.current.focus({ preventScroll: true });
    const viewport = window.visualViewport;
    const resize = () => {
      element.style.height = `${viewport?.height ?? window.innerHeight}px`;
      element.style.top = `${viewport?.offsetTop ?? 0}px`;
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      element.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [dialog, firstFocus]);
}
