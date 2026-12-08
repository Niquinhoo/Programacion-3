// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Props del interruptor de cada ajuste. La vibración tiene su propio estado (useVibration) porque puede no
// estar soportada; el resto se guarda directo en el Context.
import { useExpenses } from '../context/ExpensesContext.jsx';
import useVibration from './useVibration.js';

export default function useSettingSwitch() {
  const { settings, updateSetting } = useExpenses();
  const vibration = useVibration();
  function switchProps(setting) {
    if (setting !== 'vibration') return { checked: settings[setting], onChange: (event) => updateSetting(setting, event.target.checked) };
    return {
      checked: vibration.enabled,
      disabled: !vibration.supported,
      'aria-describedby': 'vibration-hint',
      'data-vibration': 'none',
      onChange: (event) => vibration.setEnabled(event.target.checked),
    };
  }
  return { switchProps, vibrationSupported: vibration.supported };
}
