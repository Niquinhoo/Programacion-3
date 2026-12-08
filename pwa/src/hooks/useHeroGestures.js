// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Gestos del scroll de Inicio que piden colapsar o expandir el hero:
// - scroll > 0 colapsa; volver arriba expande (salvo que el arrastre haya empezado ya colapsado).
// - rueda o dedo hacia abajo estando arriba de todo expande.
// Devuelve el ref y los handlers para el contenedor con scroll.
import { useRef } from 'react';

export default function useHeroGestures({ active, collapsed, onHeroRequest }) {
  const scroll = useRef(null);
  const dragStartedCollapsed = useRef(false);
  const touchY = useRef(0);
  const atTop = () => scroll.current.scrollTop <= 0;
  return {
    ref: scroll,
    onScroll(event) {
      if (!active) return;
      const y = event.currentTarget.scrollTop;
      if (y <= 0 && collapsed && !dragStartedCollapsed.current) return;
      onHeroRequest(y > 0);
    },
    onWheel(event) {
      if (!active) return;
      if (event.deltaY > 0) dragStartedCollapsed.current = false;
      if (event.deltaY < 0 && collapsed) {
        dragStartedCollapsed.current = true;
        if (atTop()) onHeroRequest(false);
      }
    },
    onTouchStart(event) {
      dragStartedCollapsed.current = collapsed;
      touchY.current = event.touches[0].clientY;
      if (collapsed && atTop()) onHeroRequest(false);
    },
    onTouchMove(event) {
      if (collapsed && event.touches[0].clientY > touchY.current && atTop()) onHeroRequest(false);
    },
  };
}
