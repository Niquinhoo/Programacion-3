// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Animación de apertura/cierre de la hoja (panel que sube + fondo que aparece).
// Mientras se cierra bloquea la navegación (useBlocker): «atrás» del sistema también espera la animación.
// Al terminar el cierre llama a onClose, o deja seguir la navegación bloqueada.
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useBlocker } from 'react-router-dom';
import useReduceMotion from './useReduceMotion.js';
import { easing, motion, timingFrames } from '../utils/motion.js';

export default function useSheetMotion({ dialog, panel, scrim, onClose }) {
  const finished = useRef(false);
  const [requestedClose, setClosing] = useState(false);
  const reduced = useReduceMotion();
  const blocker = useBlocker(useCallback(() => !finished.current, []));
  const closing = requestedClose || blocker.state === 'blocked';
  const completion = useRef({ onClose, blocker });
  useLayoutEffect(() => { completion.current = { onClose, blocker }; });
  const close = useCallback(() => setClosing(true), []);

  useLayoutEffect(() => {
    let canceled = false;
    if (closing && dialog.current.contains(document.activeElement)) document.activeElement.blur();
    const element = panel.current;
    const backdrop = scrim.current;
    const height = window.visualViewport?.height ?? window.innerHeight;
    const startY = closing ? new DOMMatrixReadOnly(getComputedStyle(element).transform).m42 : height;
    const startOpacity = closing ? Number(getComputedStyle(backdrop).opacity) : 0;
    const endY = closing ? height : 0;
    const endOpacity = closing ? 0 : 1;
    const duration = reduced ? 0 : closing ? motion.sheetClose : motion.sheetOpen;
    const curve = closing ? easing.in : easing.out;
    const animation = element.animate(timingFrames((p) => ({ transform: `translateY(${startY + (endY - startY) * p}px)` }), curve), { id: 'sheet-motion', duration, fill: 'both' });
    const fade = backdrop.animate(timingFrames((p) => ({ opacity: startOpacity + (endOpacity - startOpacity) * p }), curve), { duration, fill: 'both' });
    animation.finished.then(() => {
      if (canceled || !closing) return;
      finished.current = true;
      dialog.current.close();
      const { blocker: pending, onClose: complete } = completion.current;
      if (pending.state === 'blocked') pending.proceed();
      else complete();
    }).catch(() => {});
    return () => {
      canceled = true;
      element.style.transform = getComputedStyle(element).transform;
      backdrop.style.opacity = getComputedStyle(backdrop).opacity;
      animation.cancel();
      fade.cancel();
    };
  }, [closing, reduced, dialog, panel, scrim]);

  return { closing, close };
}
