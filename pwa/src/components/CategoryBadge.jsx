// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Ícono de color de una categoría (Alimentos, Transporte…).
export default function CategoryBadge({ category }) {
  return <span className="category-badge">{category}</span>;
}
