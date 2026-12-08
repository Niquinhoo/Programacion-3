// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Achica la fuente de un texto de una línea hasta que entre en su contenedor (nunca menos de minSize).
// Si aún no entra, el CSS lo recorta con puntos suspensivos. Se recalcula al cambiar el texto, el ancho o
// al terminar de cargar las fuentes.
import { useLayoutEffect, useRef } from 'react';

export default function useFitText(text, { maxSize = 48, minSize = 22 } = {}) {
  const node = useRef(null);
  useLayoutEffect(() => {
    const element = node.current;
    let active = true;
    const fit = () => {
      element.style.fontSize = `${maxSize}px`;
      for (let pass = 0; pass < 2 && element.scrollWidth > element.clientWidth; pass += 1) {
        const size = parseFloat(element.style.fontSize);
        element.style.fontSize = `${Math.max(minSize, Math.floor(size * element.clientWidth / element.scrollWidth * 10) / 10)}px`;
      }
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element.parentElement);
    fit();
    document.fonts.ready.then(() => { if (active) fit(); });
    return () => { active = false; observer.disconnect(); };
  }, [text, maxSize, minSize]);
  return node;
}
