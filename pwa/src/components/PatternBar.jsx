// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Dibuja el ritmo de un patrón de vibración (desde 600 ms ocupa todo el ancho), útil también donde no se puede vibrar.
export default function PatternBar({ pattern }) {
  const total = pattern.reduce((sum, ms) => sum + ms, 0);
  return <span className="pattern-bar" aria-hidden="true" style={{ width: `${Math.min(100, Math.max(3, total / 6))}%` }}>
    {pattern.map((ms, index) => <span key={index} className={index % 2 ? 'pause' : 'pulse'} style={{ flexGrow: ms }} />)}
  </span>;
}
