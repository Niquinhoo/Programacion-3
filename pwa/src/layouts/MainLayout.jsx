// [CAPA VISTA (layout) — marco común de las pantallas.]
// Marco de la app: encabezado (ExpenseHero), las 3 pestañas siempre montadas y la barra inferior.
import { useCallback, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useMatch, useNavigate } from 'react-router-dom';
import ExpenseHero from '../components/ExpenseHero.jsx';
import NewExpenseButton from '../components/NewExpenseButton.jsx';
import NewExpenseModal from '../components/new-expense/index.js';
import VibrationLab from '../components/VibrationLab.jsx';
import useButtonVibration from '../hooks/useButtonVibration.js';
import Icon from '../components/Icon.jsx';
import HomeScreen from '../pages/HomeScreen.jsx';
import ExpensesScreen from '../pages/ExpensesScreen.jsx';
import SettingsScreen from '../pages/SettingsScreen.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import { heroEase, motion } from '../utils/motion.js';

const links = [['/', 'Inicio', 'home'], ['/expenses', 'Gastos', 'bar-chart'], ['/settings', 'Ajustes', 'settings']];

export default function MainLayout() {
  useButtonVibration();
  const location = useLocation();
  const navigate = useNavigate();
  const detail = useMatch('/expenses/:id');
  const path = detail ? location.state?.backgroundPath || '/expenses' : location.pathname;
  const home = path === '/';
  const settings = path === '/settings';
  const { expenses } = useExpenses();
  const [collapsed, setCollapsed] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const heroLock = useRef({ complete: true, lockedUntil: 0 });
  const onTransitionChange = useCallback((status) => {
    heroLock.current = status;
    setTransitioning(!status.complete);
  }, []);
  function requestHero(value) {
    if (!home || detail || location.state?.newExpense || !heroLock.current.complete || Date.now() < heroLock.current.lockedUntil) return;
    if (value === collapsed) return;
    heroLock.current = { complete: false, lockedUntil: Date.now() + motion.heroStable };
    setCollapsed(value);
  }
  return <div className="app-shell" style={{ '--hero-ease': heroEase, '--morph-duration': `${motion.morph}ms` }}>
    {!settings && <ExpenseHero home={home} collapsed={collapsed} expenses={expenses} onTransitionChange={onTransitionChange} />}
    <div className="scene-area">
      {!settings && <NewExpenseButton expanded={home} onClick={() => navigate(location.pathname + location.search, { state: { ...location.state, newExpense: true } })} />}
      <main className="page-main">
        <HomeScreen active={home} collapsed={collapsed} transitioning={transitioning} onHeroRequest={requestHero} />
        <ExpensesScreen active={!home && !settings} />
        <SettingsScreen active={settings} />
        <Outlet />
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Navegación principal" data-vibration="navigate">{links.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === '/'} className={() => `nav-link${path === to ? ' active' : ''}`}><span className="nav-icon"><Icon name={icon} size={25} /></span><span>{label}</span></NavLink>)}</nav>
    {!detail && location.state?.newExpense && <NewExpenseModal onClose={() => navigate(-1)} />}
    {!detail && location.state?.vibrationLab && <VibrationLab onClose={() => navigate(-1)} />}
  </div>;
}
