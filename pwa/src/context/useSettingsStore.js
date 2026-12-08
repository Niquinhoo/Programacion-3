// [CAPA CONTROLADOR DE VISTA (hook) — estado y eventos de la UI; llama a servicios, no dibuja.]
// Ajustes de la app (notificaciones, modo oscuro, vibración), guardados siempre en localStorage.
import { useEffect, useState } from 'react';
import { readJson, writeJson } from '../services/localStore.js';
import { STORAGE_KEYS } from './storageKeys.js';

const DEFAULT_SETTINGS = { notifications: true, darkMode: false, vibration: true };

export default function useSettingsStore() {
  const [settings, setSettings] = useState(() => ({ ...DEFAULT_SETTINGS, ...readJson(STORAGE_KEYS.settings, {}) }));
  useEffect(() => { writeJson(STORAGE_KEYS.settings, settings); }, [settings]);
  const updateSetting = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  return { settings, updateSetting };
}
