// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Salto con rebote del botón «Nuevo gasto» cuando se expande o contrae: sube (jump) y cae con un resorte,
// después de que termina la transformación del layout (motion.morph). Devuelve el ref del botón.
import { useLayoutEffect, useRef } from 'react';
import useReduceMotion from './useReduceMotion.js';
import { keepTransitionDuration, motion, springFrames, timingFrames } from '../utils/motion.js';

export default function useJumpAnimation(expanded) {
  const button = useRef(null);
  const previous = useRef(expanded);
  const reduced = useReduceMotion();
  useLayoutEffect(() => {
    if (previous.current === expanded) return;
    previous.current = expanded;
    keepTransitionDuration(button.current.parentElement, reduced ? 0 : motion.morph);
    if (reduced) return;
    const jump = expanded ? -8 : -14;
    const spring = springFrames(jump);
    const duration = motion.jump + spring.at(-1).time;
    const frames = timingFrames((p) => ({ transform: `translateY(${jump * p}px)` }), (t) => 1 - (1 - t) ** 2)
      .map((frame) => ({ ...frame, offset: frame.offset * motion.jump / duration }));
    frames.push(...spring.slice(1).map(({ time, y }) => ({ transform: `translateY(${y}px)`, offset: (motion.jump + time) / duration })));
    const animation = button.current.animate(frames, { id: 'button-jump', delay: motion.morph, duration, fill: 'backwards' });
    return () => animation.cancel();
  }, [expanded, reduced]);
  return button;
}
