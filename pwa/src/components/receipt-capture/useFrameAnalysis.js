// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ANALYSIS_WIDTH, grabGuide, measureCanvas } from '../../services/ticketCanvas.js';
import { evaluateQuality, QUALITY_MESSAGES } from '../../utils/imageQuality.js';

const ANALYSIS_EVERY_MS = 200;
const HOLD_MS = 900; // Tiempo que el encuadre tiene que estar bien antes del disparo automático.
const HELP_AFTER_MS = 15000;
const EMPTY = { ok: false, issue: 'empty', message: QUALITY_MESSAGES.empty };

// Análisis en vivo del recuadro guía mientras la cámara está abierta (`live`).
// Cada 200 ms mide el recorte del video; cuando el encuadre queda bien HOLD_MS seguidos llama a onSteady (disparo).
// onFramed avisa el paso de «mal» a «bien» (vibración). Devuelve el veredicto, el avance del disparo (0 a 1)
// y si ya conviene ofrecer la carga a mano.
export default function useFrameAnalysis({ live, video, guide, onFramed, onSteady }) {
  const [quality, setQuality] = useState(EMPTY);
  const [hold, setHold] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  // El bucle usa siempre los últimos callbacks sin reiniciarse en cada render.
  const callbacks = useRef({ onFramed, onSteady });
  useLayoutEffect(() => { callbacks.current = { onFramed, onSteady }; });

  useEffect(() => {
    if (!live) return undefined;
    let timer;
    let previous = null;
    let goodSince = 0;
    let wasOk = false;
    const startedAt = performance.now();
    function tick() {
      const element = video.current;
      if (element?.readyState >= 2 && guide.current) {
        const { gray, metrics } = measureCanvas(grabGuide(element, guide.current, ANALYSIS_WIDTH), previous);
        previous = gray;
        const result = evaluateQuality(metrics);
        setQuality(result);
        const now = performance.now();
        if (result.ok) {
          if (!wasOk) callbacks.current.onFramed();
          goodSince ||= now;
          const progress = Math.min(1, (now - goodSince) / HOLD_MS);
          setHold(progress);
          if (progress >= 1) { goodSince = 0; callbacks.current.onSteady(); }
        } else {
          goodSince = 0;
          setHold(0);
        }
        wasOk = result.ok;
        if (now - startedAt > HELP_AFTER_MS) setShowHelp(true);
      }
      timer = setTimeout(tick, ANALYSIS_EVERY_MS);
    }
    tick();
    return () => clearTimeout(timer);
  }, [live, video, guide]);

  const resetHold = useCallback(() => setHold(0), []);
  return { quality, hold, showHelp, resetHold };
}
