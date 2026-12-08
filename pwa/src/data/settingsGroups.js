// [CAPA DATOS — valores fijos de la app, sin lógica.]
// Filas de la pestaña Ajustes. Cada fila hace una sola cosa:
// - setting: interruptor guardado en el Context.
// - action: abre un panel con estado de historial (ej. laboratorio de vibraciones).
// - message: muestra un aviso informativo.
import { categories } from './categories.js';

export const settingsGroups = [
  { title: 'CUENTA', rows: [
    { label: 'Editar perfil', icon: 'person-outline', message: 'El perfil es de ejemplo. La edición de cuentas no está habilitada en esta demostración.' },
    { label: 'Notificaciones', icon: 'notifications-outline', setting: 'notifications' },
  ] },
  { title: 'APP', rows: [
    { label: 'Modo oscuro', icon: 'color-palette-outline', setting: 'darkMode' },
    { label: 'Vibración', icon: 'phone-portrait-outline', setting: 'vibration' },
    { label: 'Probar vibraciones', icon: 'phone-portrait-outline', action: 'vibrationLab' },
    { label: 'Seguridad', icon: 'shield-checkmark-outline', message: 'La app no solicita credenciales. Los gastos y los ajustes se guardan en este navegador.' },
    { label: 'Categorías', icon: 'pie-chart-outline', message: `Categorías disponibles: ${categories.join(', ')}.` },
    { label: 'Moneda y formato', icon: 'wallet-outline', value: 'ARS', message: 'Los montos se muestran en pesos argentinos (ARS), con punto para miles y coma para decimales.' },
  ] },
  { title: 'SOPORTE', rows: [
    { label: 'Ayuda y soporte', icon: 'help-circle-outline', message: 'Registrá un gasto desde Inicio. Para eliminarlo, abrí su detalle y tocá Eliminar gasto.' },
    { label: 'Enviar sugerencia', icon: 'chatbox-ellipses-outline', message: 'El envío de sugerencias no está habilitado en esta demostración.' },
    { label: 'Sobre la app', icon: 'information-circle-outline', value: 'v3.0.0', message: 'ExpenseTracker · PWA del Sprint 3.' },
  ] },
];
