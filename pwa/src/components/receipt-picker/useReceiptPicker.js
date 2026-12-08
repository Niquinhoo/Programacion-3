// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
import { useRef, useState } from 'react';

// Las tres fuentes de una foto de comprobante: cámara guiada, cámara del sistema y galería.
// Lo comparten el alta (NewExpenseModal) y el detalle (ExpenseDetailScreen); el markup está en ReceiptPicker.
// onFile recibe el archivo elegido (o undefined si se canceló); onCanvas, la foto de la cámara guiada.
export default function useReceiptPicker({ onFile, onCanvas }) {
  const gallery = useRef(null);
  const systemCamera = useRef(null);
  const [capturing, setCapturing] = useState(false);

  function pickFile(event) {
    const [file] = event.target.files;
    event.target.value = ''; // Permite elegir el mismo archivo otra vez.
    setCapturing(false);
    onFile(file);
  }

  return {
    gallery,
    systemCamera,
    capturing,
    pickFile,
    openCamera: () => setCapturing(true),
    closeCamera: () => setCapturing(false),
    openGallery: () => gallery.current.click(),
    openSystemCamera: () => systemCamera.current.click(),
    capture: (canvas) => { setCapturing(false); onCanvas(canvas); },
  };
}
