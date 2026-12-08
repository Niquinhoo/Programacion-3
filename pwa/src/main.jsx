// [ENTRADA — monta React, el router y el estado global.]
import React from 'react';
import { createRoot } from 'react-dom/client';
// eslint-disable-next-line import/no-unresolved -- Módulo virtual generado por vite-plugin-pwa.
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import { ExpensesProvider } from './context/ExpensesContext.jsx';
import { applyWhenIdle } from './services/appUpdate.js';
import './styles/app.css';

const updateApp = registerSW({ immediate: true, onNeedRefresh: () => applyWhenIdle(() => updateApp(true)) });
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ExpensesProvider><App /></ExpensesProvider>
  </React.StrictMode>,
);
