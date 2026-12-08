// [CAPA VISTA (componente) — solo dibuja; la lógica está en hooks/servicios.]
import { isCloudinaryConfigured } from '../../services/cloudinary.js';
import Icon from '../Icon.jsx';

// Pre-Permission Dialog: explica para qué es la cámara antes de que el navegador pida el permiso.
export default function CaptureIntro({ onActivate, onGallery, onClose }) {
  return <section className="capture-panel">
    <span className="capture-panel-icon"><Icon name="scan-outline" size={40} /></span>
    <h2>Escaneá el ticket</h2>
    <p>Vamos a usar la cámara solo mientras esta pantalla esté abierta, para leer el comercio y el total.{isCloudinaryConfigured && ' La foto se guarda como comprobante del gasto.'}</p>
    <ul className="capture-tips">
      <li><Icon name="document-text-outline" size={20} />Ticket estirado, sin pliegues, sobre un fondo oscuro.</li>
      <li><Icon name="flash-outline" size={20} />Buena luz y sin reflejos.</li>
      <li><Icon name="scan-outline" size={20} />Que entre completo en el recuadro: la foto se toma sola cuando está nítida.</li>
    </ul>
    <button type="button" className="button" onClick={onActivate}><Icon name="camera-outline" size={22} />Activar cámara</button>
    <button type="button" className="text-button centered" onClick={onGallery}>Elegir de la galería</button>
    <button type="button" className="text-button centered muted-button" data-vibration="close" onClick={onClose}>Ahora no</button>
  </section>;
}
