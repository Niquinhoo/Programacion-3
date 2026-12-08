// [CAPA VISTA (pantalla) — solo dibuja; la lógica está en hooks/servicios.]
// Pestaña Inicio: últimos gastos; el scroll colapsa/expande el encabezado (useHeroGestures).
import { Link } from 'react-router-dom';
import ExpenseList from '../components/ExpenseList.jsx';
import InstallBanner from '../components/InstallBanner.jsx';
import Icon from '../components/Icon.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useHeroGestures from '../hooks/useHeroGestures.js';

export default function HomeScreen({ active, collapsed, transitioning, onHeroRequest }) {
  const { expenses, isLoaded } = useExpenses();
  const gestures = useHeroGestures({ active, collapsed, onHeroRequest });
  return <div className="screen-scroll" hidden={!active} {...gestures}>
    <div className={`home-page${collapsed && transitioning ? ' hero-transitioning' : ''}`}>
      <section className="home-body"><div className="section-heading"><h2>Movimientos recientes</h2><Link to="/expenses" data-vibration="navigate">Ver todos<Icon name="arrow-forward" size={17} /></Link></div>
        <ExpenseList isLoaded={isLoaded} items={expenses.slice(0, 3)} empty={<p className="muted">Todavía no registraste gastos.</p>} />
        <InstallBanner />
      </section>
    </div>
  </div>;
}
