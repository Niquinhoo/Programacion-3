// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Mide el alto de contenido (scrollHeight) de varios elementos y lo vuelve a medir cuando cambian de tamaño.
// ExpenseHero lo usa para animar el plegado de su introducción y su pie con alturas reales.
// refs: { clave: ref }, initial: { clave: alto } usado hasta la primera medición.
import { useLayoutEffect, useState } from 'react';

export default function useObservedHeights(refs, initial) {
  const [heights, setHeights] = useState(initial);
  useLayoutEffect(() => {
    const entries = Object.entries(refs);
    const measure = () => setHeights(Object.fromEntries(entries.map(([key, ref]) => [key, ref.current.scrollHeight])));
    const observer = new ResizeObserver(measure);
    entries.forEach(([, ref]) => observer.observe(ref.current));
    return () => observer.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- los elementos medidos no cambian
  return heights;
}
