// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { useState } from 'react';
import useExpenseDraft from './useExpenseDraft.js';
import useReceiptScanner from './useReceiptScanner.js';
import useSaveExpense from './useSaveExpense.js';
import ExpenseFormFields from './ExpenseFormFields.jsx';
import ExpenseSheet from '../ExpenseSheet.jsx';
import Icon from '../Icon.jsx';
import ReceiptScanCard from './ReceiptScanCard.jsx';
import SaveButton from './SaveButton.jsx';
import StatusBurst from '../StatusBurst.jsx';
import UploadErrorPanel from './UploadErrorPanel.jsx';
import { ReceiptPicker, ReceiptSourceButtons, useReceiptPicker } from '../receipt-picker/index.js';
import '../../styles/receipt-scanner.css';

// Alta de un gasto. Cada responsabilidad vive en su hook:
// - useExpenseDraft: valores del formulario y marcas de lo que completó la lectura.
// - useReceiptScanner: foto → comprobante optimizado + datos propuestos (OCR o IA).
// - useReceiptPicker: de dónde sale la foto (cámara guiada, cámara del sistema o galería).
// - useSaveExpense: validación, subida a Cloudinary o cola offline, y alta en el Context.
export default function NewExpenseModal({ onClose }) {
  const [showNotes, setShowNotes] = useState(false);
  const draft = useExpenseDraft();
  const saving = useSaveExpense();
  const scanner = useReceiptScanner({ onResult: (result) => { draft.applyScan(result); saving.clearMessage(); } });
  const picker = useReceiptPicker({
    onFile: (file) => { if (file) { scanner.warmUp(); scanner.processFile(file); } },
    onCanvas: scanner.processCanvas,
  });
  const { receipt, scan } = scanner;
  const { busy } = saving;

  function openScanner() {
    scanner.warmUp();
    picker.openCamera();
  }

  function removeReceipt() {
    scanner.clear();
    draft.clearMarks();
    saving.resetUpload();
  }

  function submit(event, close, options) {
    event?.preventDefault();
    saving.submit({ values: draft.values, receipt, scanning: scan.status === 'reading' }, close, options);
  }

  const notesToggle = <button type="button" className="icon-button note-toggle" aria-label="Notas opcionales" aria-expanded={showNotes} onClick={() => setShowNotes(!showNotes)}><Icon name="create-outline" size={20} /></button>;

  return <ExpenseSheet title="Nuevo gasto" onClose={onClose} headerAction={notesToggle}>{(close) => <>
    <h3 className="sheet-title">Cargá un gasto</h3>

    <section className="receipt-block" aria-label="Comprobante">
      {!receipt && scan.status !== 'reading' && <ReceiptSourceButtons scanLabel="Escanear ticket" onScan={openScanner} onGallery={picker.openGallery} />}
      {!receipt && scan.status === 'idle' && <p className="receipt-hint">Escaneá el ticket y completamos el comercio, el total y la categoría. También podés cargar el gasto a mano.</p>}
      {(receipt || scan.status !== 'idle') && <ReceiptScanCard receipt={receipt} scan={scan} busy={busy} onRetake={openScanner} onRemove={removeReceipt} />}
      <ReceiptPicker picker={picker} />
    </section>

    <form noValidate onSubmit={(event) => submit(event, close)}>
      <ExpenseFormFields draft={draft} showNotes={showNotes} busy={busy} />
      {saving.saveState === 'uploadFailed' && <UploadErrorPanel
        error={saving.uploadError}
        onRetry={(event) => submit(event, close)}
        onLater={(event) => submit(event, close, { later: true })}
        onWithoutReceipt={(event) => submit(event, close, { withReceipt: false })}
      />}
      <SaveButton uploading={saving.saveState === 'uploading'} disabled={busy} />
      {saving.message && <p className="form-message" role="alert">{saving.message}</p>}
    </form>

    {saving.saveState === 'saved' && <div className="save-success" role="status"><StatusBurst kind="success" size={84} /><strong>Gasto guardado</strong>{saving.queued && <small>El comprobante se subirá cuando vuelva la conexión.</small>}</div>}
  </>}</ExpenseSheet>;
}
