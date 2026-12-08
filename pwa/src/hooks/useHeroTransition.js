// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Cuando el hero se expande o contrae, avisa al layout que hay una transición en curso y, al terminar,
// lo bloquea un rato (motion.heroStable) para que el scroll no lo haga rebotar. Devuelve el ref del hero.
import { useLayoutEffect, useRef } from 'react';
import useReduceMotion from './useReduceMotion.js';
import { keepTransitionDuration, motion } from '../utils/motion.js';

export default function useHeroTransition(details, onTransitionChange) {
  const hero = useRef(null);
  const previousDetails = useRef(details);
  const reduceMotion = useReduceMotion();
  useLayoutEffect(() => {
    if (previousDetails.current === details) return;
    previousDetails.current = details;
    keepTransitionDuration(hero.current, reduceMotion ? 0 : motion.morph);
    onTransitionChange({ complete: false, lockedUntil: 0 });
    const timeout = setTimeout(() => onTransitionChange({ complete: true, lockedUntil: Date.now() + motion.heroStable }), reduceMotion ? 0 : motion.morph);
    return () => {
      clearTimeout(timeout);
      onTransitionChange({ complete: true, lockedUntil: 0 });
    };
  }, [details, onTransitionChange, reduceMotion]);
  return hero;
}
