// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import ReceiptCapture from '../receipt-capture/index.js';

// Inputs ocultos de galería y cámara del sistema, y la cámara guiada mientras está abierta.
// `picker` es lo que devuelve useReceiptPicker.
export default function ReceiptPicker({ picker }) {
  return <>
    <input ref={picker.gallery} type="file" accept="image/*" hidden onChange={picker.pickFile} />
    <input ref={picker.systemCamera} type="file" accept="image/*" capture="environment" hidden onChange={picker.pickFile} />
    {picker.capturing && <ReceiptCapture
      onClose={picker.closeCamera}
      onCapture={picker.capture}
      onGallery={picker.openGallery}
      onSystemCamera={picker.openSystemCamera}
    />}
  </>;
}
