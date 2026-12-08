// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { categories } from '../../data/categories.js';

const ReviewFlag = () => <span className="field-flag">Revisar</span>;

// Campos del alta. `draft` es lo que devuelve useExpenseDraft.
export default function ExpenseFormFields({ draft, showNotes, busy }) {
  const { name, amount, category, notes } = draft.values;
  return <div className="form-fields">
    <label className={draft.fieldClass('name')}>Nombre{draft.isDoubtful('name') && <ReviewFlag />}<input required maxLength="100" value={name} onChange={draft.editName} placeholder="Ej.: Supermercado" autoCapitalize="sentences" disabled={busy} /></label>
    <label className={draft.fieldClass('amount')}>Monto (ARS){draft.isDoubtful('amount') && <ReviewFlag />}<input required inputMode="decimal" maxLength="18" value={amount} onChange={draft.editAmount} placeholder="Ej.: 25000,50" disabled={busy} /></label>
    <fieldset className={draft.fieldClass('category')} data-vibration="select" disabled={busy}>
      <legend>Categoría</legend>
      <div className="category-options">{categories.map((item) => <label className={`choice${category === item ? ' selected' : ''}`} key={item}><input type="radio" name="category" value={item} checked={category === item} onChange={() => draft.setCategory(item)} />{item}</label>)}</div>
    </fieldset>
    {(showNotes || notes) && <label className={draft.fieldClass('notes')}>Notas (opcional)<textarea maxLength="1000" rows="2" value={notes} onChange={(event) => draft.setNotes(event.target.value)} placeholder="Agregá un detalle" disabled={busy} /></label>}
  </div>;
}
