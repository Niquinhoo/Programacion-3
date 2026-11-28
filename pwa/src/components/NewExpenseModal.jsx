import { useEffect, useRef, useState } from 'react';
import { categories } from '../data/categories.js';
import { useExpenses } from '../context/ExpensesContext.jsx';
import useReceiptScanner from '../hooks/useReceiptScanner.js';
import useReduceMotion from '../hooks/useReduceMotion.js';
import useVibration from '../hooks/useVibration.js';
import { isCloudinaryConfigured, uploadReceipt } from '../services/cloudinary.js';
import { validateExpense } from '../utils/expense.js';
import ExpenseSheet from './ExpenseSheet.jsx';
import Icon from './Icon.jsx';
import ReceiptCapture from './ReceiptCapture.jsx';
import StatusBurst from './StatusBurst.jsx';
import '../styles/receipt-scanner.css';

const formatKb = (bytes) => `${Math.round(bytes / 1024)} KB`;

// Qué campos hay que mirar según por qué el OCR pidió revisión.
function doubtfulFields(reasons) {
  const fields = new Set();
  if (reasons.includes('amount-guessed') || reasons.includes('no-total')) fields.add('amount');
  if (reasons.includes('no-title')) fields.add('name');
  if (reasons.includes('low-confidence') || reasons.includes('low-quality')) { fields.add('name'); fields.add('amount'); }
  return fields;
}

export default function NewExpenseModal({ onClose }) {
  const { addExpense } = useExpenses();
  const { play } = useVibration();
  const reduced = useReduceMotion();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [message, setMessage] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [filled, setFilled] = useState(new Set());
  const [doubtful, setDoubtful] = useState(new Set());
  const [saveState, setSaveState] = useState('idle'); // idle | uploading | uploadFailed | saved
  const [uploadError, setUploadError] = useState('');
  const [queued, setQueued] = useState(false);
  const galleryInput = useRef(null);
  const systemCameraInput = useRef(null);
  const submitting = useRef(false);
  const upload = useRef(null);
  const closeTimer = useRef(null);

  // Al terminar la lectura se completan los campos con lo que se encontró.
  const scanner = useReceiptScanner({ onResult: (result) => {
    const changed = new Set();
    if (result.title) { setName(result.title); changed.add('name'); }
    if (result.amountText) { setAmount(result.amountText); changed.add('amount'); }
    if (result.category) { setCategory(result.category); changed.add('category'); }
    if (result.date) { setNotes((current) => current || `Ticket del ${result.date}`); changed.add('notes'); }
    setFilled(changed);
    setDoubtful(doubtfulFields(result.reasons));
    setMessage('');
  } });
  const { receipt, scan } = scanner;

  useEffect(() => () => { upload.current?.abort(); clearTimeout(closeTimer.current); }, []);

  const edit = (field, setter) => (event) => {
    setter(event.target.value);
    setDoubtful((current) => { if (!current.has(field)) return current; const next = new Set(current); next.delete(field); return next; });
  };

  function openScanner() {
    scanner.warmUp();
    setCapturing(true);
  }

  function pickFile(event) {
    const [file] = event.target.files;
    event.target.value = ''; // Permite elegir el mismo archivo otra vez.
    setCapturing(false);
    if (file) { scanner.warmUp(); scanner.processFile(file); }
  }

  function removeReceipt() {
    scanner.clear();
    setFilled(new Set());
    setDoubtful(new Set());
    setSaveState('idle');
    setUploadError('');
  }

  // receiptBlob: la foto queda en la cola y se sube sola cuando vuelva la conexión (Bonus 4).
  function finish(expense, receiptUrl, close, receiptBlob) {
    addExpense({ ...expense, receiptUrl }, { receiptBlob });
    setQueued(Boolean(receiptBlob));
    play('saved');
    setSaveState('saved');
    closeTimer.current = setTimeout(close, receiptBlob ? (reduced ? 1400 : 1900) : (reduced ? 350 : 950));
  }

  async function save(close, { withReceipt = true, later = false } = {}) {
    const { error, expense } = validateExpense({ name, amount, category, notes });
    if (error) { setMessage(error); play('error'); submitting.current = false; return; }
    setMessage('');
    // Sin Cloudinary la foto solo sirve para leer el ticket: el aviso ya está en la tarjeta del comprobante.
    if (!withReceipt || !receipt || !isCloudinaryConfigured) { finish(expense, null, close); return; }
    // Sin conexión no se intenta: el gasto se guarda ya y el comprobante espera en la cola.
    if (later || navigator.onLine === false) { finish(expense, null, close, receipt.blob); return; }
    setSaveState('uploading');
    setUploadError('');
    upload.current = new AbortController();
    try {
      const url = await uploadReceipt(receipt.blob, { signal: upload.current.signal });
      finish(expense, url, close);
    } catch (uploadFailure) {
      if (upload.current?.signal.aborted) return; // Se cerró el formulario.
      setUploadError(`No se pudo subir el comprobante. ${uploadFailure.message}`);
      setSaveState('uploadFailed');
      play('error');
      submitting.current = false;
    }
  }

  function submit(event, close, options) {
    event?.preventDefault();
    if (submitting.current) return;
    if (scan.status === 'reading') { setMessage('Esperá a que termine la lectura del ticket.'); play('error'); return; }
    submitting.current = true;
    save(close, options);
  }

  const busy = saveState === 'uploading' || saveState === 'saved';
  const fieldClass = (field) => `field${filled.has(field) ? ' autofilled' : ''}${doubtful.has(field) ? ' doubtful' : ''}`;
  const burstKind = { reading: 'loading', ok: 'success', review: 'review', failed: 'error' }[scan.status];

  return <ExpenseSheet title="Nuevo gasto" onClose={onClose} headerAction={<button type="button" className="icon-button note-toggle" aria-label="Notas opcionales" aria-expanded={showNotes} onClick={() => setShowNotes(!showNotes)}><Icon name="create-outline" size={20} /></button>}>{(close) => <>
    <h3 className="sheet-title">Cargá un gasto</h3>

    <section className="receipt-block" aria-label="Comprobante">
      {!receipt && scan.status !== 'reading' && <div className="receipt-actions">
        <button type="button" className="button receipt-scan" data-vibration="open" onClick={openScanner}><Icon name="scan-outline" size={22} /><span>Escanear ticket</span></button>
        <button type="button" className="button receipt-gallery" data-vibration="open" onClick={() => galleryInput.current.click()}><Icon name="images-outline" size={22} /><span>Galería</span></button>
      </div>}
      {!receipt && scan.status === 'idle' && <p className="receipt-hint">Escaneá el ticket y completamos el comercio, el total y la categoría. También podés cargar el gasto a mano.</p>}
      {(receipt || scan.status !== 'idle') && <div className={`receipt-card scan-${scan.status}`}>
        {receipt && <img className="receipt-preview" src={receipt.previewUrl} alt="Vista previa del comprobante" />}
        <div className="receipt-status">
          <div className="receipt-status-row">
            {burstKind && <StatusBurst key={scan.status} kind={burstKind} size={40} />}
            <p role="status" aria-live="polite">{scan.message}</p>
          </div>
          {scan.status === 'reading' && <progress className="receipt-progress" max="1" value={scan.progress || undefined} aria-label="Progreso de lectura" />}
          {receipt && scan.status !== 'reading' && <small className="receipt-weight">{formatKb(receipt.originalBytes)} → {formatKb(receipt.optimizedBytes)}</small>}
          {receipt && !isCloudinaryConfigured && <small className="receipt-note">La subida de comprobantes no está configurada: la foto solo se usa para leer el ticket y no se guarda.</small>}
          {scan.status !== 'reading' && <div className="receipt-card-actions">
            <button type="button" className="text-button" data-vibration="open" disabled={busy} onClick={openScanner}><Icon name="refresh" size={16} /> Volver a tomar</button>
            {receipt && <button type="button" className="text-button danger" disabled={busy} onClick={removeReceipt}><Icon name="trash-outline" size={16} /> Quitar</button>}
          </div>}
        </div>
      </div>}
      <input ref={galleryInput} type="file" accept="image/*" hidden onChange={pickFile} />
      <input ref={systemCameraInput} type="file" accept="image/*" capture="environment" hidden onChange={pickFile} />
    </section>

    <form noValidate onSubmit={(event) => submit(event, close)}>
      <div className="form-fields">
        <label className={fieldClass('name')}>Nombre{doubtful.has('name') && <span className="field-flag">Revisar</span>}<input required maxLength="100" value={name} onChange={edit('name', setName)} placeholder="Ej.: Supermercado" autoCapitalize="sentences" disabled={busy} /></label>
        <label className={fieldClass('amount')}>Monto (ARS){doubtful.has('amount') && <span className="field-flag">Revisar</span>}<input required inputMode="decimal" maxLength="18" value={amount} onChange={edit('amount', setAmount)} placeholder="Ej.: 25000,50" disabled={busy} /></label>
        <fieldset className={fieldClass('category')} data-vibration="select" disabled={busy}><legend>Categoría</legend><div className="category-options">{categories.map((item) => <label className={`choice${category === item ? ' selected' : ''}`} key={item}><input type="radio" name="category" value={item} checked={category === item} onChange={() => setCategory(item)} />{item}</label>)}</div></fieldset>
        {(showNotes || notes) && <label className={fieldClass('notes')}>Notas (opcional)<textarea maxLength="1000" rows="2" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Agregá un detalle" disabled={busy} /></label>}
      </div>
      {saveState === 'uploadFailed' && <div className="upload-error" role="alert">
        <StatusBurst kind="error" size={36} />
        <p>{uploadError}</p>
        <div className="upload-error-actions">
          <button type="button" className="button button-small" onClick={(event) => submit(event, close)}><Icon name="refresh" size={18} />Reintentar</button>
          <button type="button" className="button button-small button-quiet" onClick={(event) => submit(event, close, { later: true })}>Subir más tarde</button>
          <button type="button" className="button button-small button-quiet" onClick={(event) => submit(event, close, { withReceipt: false })}>Guardar sin comprobante</button>
        </div>
      </div>}
      <button className="button action-button" type="submit" data-vibration="none" disabled={busy} aria-busy={saveState === 'uploading'}>
        {saveState === 'uploading' ? <><span className="button-spinner" aria-hidden="true" /><span>Subiendo comprobante…</span></> : <><svg className="save-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg><span>Guardar</span></>}
      </button>
      {message && <p className="form-message" role="alert">{message}</p>}
    </form>

    {saveState === 'saved' && <div className="save-success" role="status"><StatusBurst kind="success" size={84} /><strong>Gasto guardado</strong>{queued && <small>El comprobante se subirá cuando vuelva la conexión.</small>}</div>}
    {capturing && <ReceiptCapture
      onClose={() => setCapturing(false)}
      onCapture={(canvas) => { setCapturing(false); scanner.processCanvas(canvas); }}
      onGallery={() => galleryInput.current.click()}
      onSystemCamera={() => systemCameraInput.current.click()}
    />}
  </>}</ExpenseSheet>;
}
