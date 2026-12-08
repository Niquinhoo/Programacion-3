// [CAPA VISTA (layout) — marco común de las pantallas.]
// Marco de la app: encabezado (ExpenseHero), las 3 pestañas siempre montadas y la barra inferior.
// - useActiveTab: qué pestaña está activa (también con el detalle abierto encima).
// - useHeroCollapse: colapsar/expandir el hero de Inicio sin rebotes.
// - useHistoryPanel: abre el alta con estado de historial, para que «atrás» la cierre.
import { useNavigate, Outlet } from 'react-router-dom';
import ExpenseHero from '../components/ExpenseHero.jsx';
import NewExpenseButton from '../components/NewExpenseButton.jsx';
import NewExpenseModal from '../components/new-expense/index.js';
import VibrationLab from '../components/VibrationLab.jsx';
import useButtonVibration from '../hooks/useButtonVibration.js';
import useHistoryPanel from '../hooks/useHistoryPanel.js';
import HomeScreen from '../pages/HomeScreen.jsx';
import ExpensesScreen from '../pages/ExpensesScreen.jsx';
import SettingsScreen from '../pages/SettingsScreen.jsx';
import { useExpenses } from '../context/ExpensesContext.jsx';
import { heroEase, motion } from '../utils/motion.js';
import BottomNav from './BottomNav.jsx';
import useActiveTab from './useActiveTab.js';
import useHeroCollapse from './useHeroCollapse.js';

export default function MainLayout() {
  useButtonVibration();
  const navigate = useNavigate();
  const openPanel = useHistoryPanel();
  const { path, detail, home, settings, state } = useActiveTab();
  const { expenses } = useExpenses();
  const hero = useHeroCollapse({ enabled: home && !detail && !state?.newExpense });

  return <div className="app-shell" style={{ '--hero-ease': heroEase, '--morph-duration': `${motion.morph}ms` }}>
    {!settings && <ExpenseHero home={home} collapsed={hero.collapsed} expenses={expenses} onTransitionChange={hero.onTransitionChange} />}
    <div className="scene-area">
      {!settings && <NewExpenseButton expanded={home} onClick={() => openPanel('newExpense')} />}
      <main className="page-main">
        <HomeScreen active={home} collapsed={hero.collapsed} transitioning={hero.transitioning} onHeroRequest={hero.requestHero} />
        <ExpensesScreen active={!home && !settings} />
        <SettingsScreen active={settings} />
        <Outlet />
      </main>
    </div>
    <BottomNav path={path} />
    {!detail && state?.newExpense && <NewExpenseModal onClose={() => navigate(-1)} />}
    {!detail && state?.vibrationLab && <VibrationLab onClose={() => navigate(-1)} />}
  </div>;
}
