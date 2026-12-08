// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Ícono animado para los estados del escáner y del guardado.
// kind: success | error | review | loading. Las animaciones viven en receipt-scanner.css
// y se anulan con prefers-reduced-motion.
const LABELS = { success: 'Listo', error: 'Error', review: 'Revisar', loading: 'Procesando' };

export default function StatusBurst({ kind, size = 64 }) {
  return <span className={`status-burst status-${kind}`} style={{ width: size, height: size }} role="img" aria-label={LABELS[kind]}>
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      {kind === 'loading'
        ? <circle className="burst-spinner" cx="32" cy="32" r="26" pathLength="100" />
        : <circle className="burst-ring" cx="32" cy="32" r="26" pathLength="100" />}
      {kind === 'success' && <path className="burst-mark" d="M20 33l8 8 16-17" pathLength="100" />}
      {kind === 'error' && <path className="burst-mark" d="M23 23l18 18M41 23L23 41" pathLength="100" />}
      {kind === 'review' && <><path className="burst-mark" d="M32 19v16" pathLength="100" /><circle className="burst-dot" cx="32" cy="44" r="2.6" /></>}
    </svg>
  </span>;
}
