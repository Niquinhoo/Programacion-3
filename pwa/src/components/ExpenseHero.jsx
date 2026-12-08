// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
// Encabezado con el total. En Inicio se expande (intro + pie); en Gastos muestra el total del mes.
// - useObservedHeights: altos reales de la intro y el pie para animar su plegado.
// - useHeroTransition: avisa al layout cuándo empieza y termina la transformación.
// - useFitText: achica el total para que entre en una línea.
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { filterExpenses, formatAmount, totalAmount } from '../utils/expense.js';
import useFitText from '../hooks/useFitText.js';
import useHeroTransition from '../hooks/useHeroTransition.js';
import useObservedHeights from '../hooks/useObservedHeights.js';
import Icon from './Icon.jsx';

export default function ExpenseHero({ home, collapsed, expenses, onTransitionChange }) {
  const details = home && !collapsed;
  const intro = useRef(null);
  const footer = useRef(null);
  const heights = useObservedHeights({ intro, footer }, { intro: 154, footer: 64 });
  const hero = useHeroTransition(details, onTransitionChange);
  const total = formatAmount(totalAmount(home ? expenses : filterExpenses(expenses, { period: 'Mes' })));
  const amount = useFitText(total);

  return <header ref={hero} data-testid="expense-hero" className={`hero${details ? ' expanded' : ''}`} style={{ '--intro-height': `${heights.intro}px`, '--footer-height': `${heights.footer}px` }}>
    <div className="hero-art" aria-hidden="true"><span className="outer-orbit" /><span className="inner-orbit" /><span className="light-orbit" /></div>
    <div className="hero-top"><p className="eyebrow">{home ? 'EXPENSETRACKER' : 'EXPENSETRACKER / GASTOS'}</p></div>
    <div className="hero-intro-fold" aria-hidden={!details} inert={!details}>
      <div ref={intro} className="hero-intro"><h1>Tus gastos,<br />más claros.</h1><p>Bienvenido. Registrá tus gastos y conocé en qué usás tu dinero.</p></div>
    </div>
    <div className="balance"><div className="hero-total"><span>{home ? 'TOTAL DE GASTOS' : 'ESTE MES'}</span><strong ref={amount} className="hero-amount" title={total}>{total}</strong></div>
      <div className="chart-fold" aria-hidden="true"><div className="chart">{[28, 46, 70, 96].map((height) => <span key={height} style={{ height }} />)}</div></div>
    </div>
    <div className="hero-footer-fold" aria-hidden={!details} inert={!details}><div ref={footer} className="hero-footer"><div className="hero-activity"><span className="count-pill">{expenses.length} gastos</span><span className="hero-hint">registrados</span></div><Link className="overview" data-vibration="navigate" to="/expenses" aria-label="Ver visión general de los gastos"><Icon name="pie-chart-outline" size={19} /><span>VISIÓN GENERAL</span><Icon name="arrow-forward" size={18} /></Link></div></div>
  </header>;
}
