// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// true si el sistema pide reducir animaciones (prefers-reduced-motion).
import { useEffect, useState } from 'react';

export default function useReduceMotion() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}
