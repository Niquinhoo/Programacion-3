// [BARREL — única puerta de entrada de la carpeta (re-exporta).]
// Área: cámara guiada para fotografiar el ticket (US 3).
//
//   ReceiptCapture.jsx      ← entrada: elige qué pantalla mostrar según la fase
//   ├── useCaptureFlow.js     fases checking → intro → camera, permiso y disparo final (capture)
//   ├── CaptureIntro.jsx      pantalla previa al permiso (Pre-Permission Dialog)
//   ├── CaptureViewfinder.jsx recuadro guía, aviso de calidad, linterna y obturador sobre el video
//   ├── CaptureFailure.jsx    cámara bloqueada / sin cámara / sin HTTPS / error, con salidas alternativas
//   └── useFrameAnalysis.js   bucle cada 200 ms: mide el recuadro y dispara solo tras 0,9 s bien encuadrado
//
// Afuera de la carpeta usa: hooks/useCamera.js (getUserMedia), services/ticketCanvas.js (recortes y calidad).
export { default } from './ReceiptCapture.jsx';
