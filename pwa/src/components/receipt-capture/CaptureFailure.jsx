// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import Icon from '../Icon.jsx';

// Estados de useCamera en los que la cámara guiada no se puede usar, con su explicación y salida.
export const CAMERA_FAILURES = {
  denied: { title: 'La cámara está bloqueada', text: 'Podés habilitarla desde el candado de la barra de direcciones (Permisos → Cámara) y volver a intentar. Mientras tanto, usá la cámara del sistema o una foto de la galería.' },
  unavailable: { title: 'No encontramos una cámara', text: 'Este navegador o equipo no ofrece cámara. Elegí una foto de la galería.' },
  insecure: { title: 'La cámara necesita HTTPS', text: 'Abrí la versión publicada de la app para usar la cámara guiada. Podés elegir una foto de la galería.' },
  error: { title: 'No se pudo abrir la cámara', text: 'Puede estar en uso por otra app. Cerrala y probá de nuevo, o usá la galería.' },
};

// Degradación: sin cámara guiada siempre queda la galería, y si hay cámara, la del sistema.
export default function CaptureFailure({ status, onSystemCamera, onRetry, onGallery, onClose }) {
  const failure = CAMERA_FAILURES[status];
  return <section className="capture-panel">
    <span className="capture-panel-icon warn"><Icon name="alert-circle-outline" size={40} /></span>
    <h2>{failure.title}</h2>
    <p>{failure.text}</p>
    {status !== 'insecure' && status !== 'unavailable' && <button type="button" className="button" onClick={onSystemCamera}><Icon name="camera-outline" size={22} />Usar la cámara del sistema</button>}
    {status === 'error' && <button type="button" className="text-button centered" onClick={onRetry}>Reintentar</button>}
    <button type="button" className="text-button centered" onClick={onGallery}>Elegir de la galería</button>
    <button type="button" className="text-button centered muted-button" data-vibration="close" onClick={onClose}>Cargar a mano</button>
  </section>;
}
