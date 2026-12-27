import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installLegacyDeviceShim } from './utils/native';
import { initSelfHostedOta } from './utils/ota';
import './index.css';

installLegacyDeviceShim();
initSelfHostedOta();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
