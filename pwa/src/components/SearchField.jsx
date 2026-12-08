// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Buscador de la lista de gastos, con botón para limpiar.
import Icon from './Icon.jsx';

export default function SearchField({ value, onChange }) {
  return <label className="search-field"><Icon name="search-outline" size={22} /><span className="visually-hidden">Buscar gastos, comercios o categorías</span><input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Buscar gastos, comercios o categorías..." />{value && <button className="icon-button" onClick={() => onChange('')} aria-label="Limpiar búsqueda"><Icon name="close" size={20} /></button>}</label>;
}
