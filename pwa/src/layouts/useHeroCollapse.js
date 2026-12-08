// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Estado colapsado/expandido del hero de Inicio.
// requestHero(valor) lo ignora mientras hay una transición o el bloqueo posterior (motion.heroStable),
// fuera de Inicio o con un panel abierto: evita que el scroll lo haga rebotar.
import { useCallback, useRef, useState } from 'react';
import { motion } from '../utils/motion.js';

export default function useHeroCollapse({ enabled }) {
  const [collapsed, setCollapsed] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const heroLock = useRef({ complete: true, lockedUntil: 0 });
  const onTransitionChange = useCallback((status) => {
    heroLock.current = status;
    setTransitioning(!status.complete);
  }, []);
  function requestHero(value) {
    if (!enabled || !heroLock.current.complete || Date.now() < heroLock.current.lockedUntil) return;
    if (value === collapsed) return;
    heroLock.current = { complete: false, lockedUntil: Date.now() + motion.heroStable };
    setCollapsed(value);
  }
  return { collapsed, transitioning, onTransitionChange, requestHero };
}
