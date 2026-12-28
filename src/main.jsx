import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/instrument-sans';
import App from './App.jsx';
import { setHost } from './lib/rest.js';
import { applyStored } from './lib/settings.js';
import { CatalogProvider, StoreProvider } from './store.jsx';
import './styles.css';

if (import.meta.env.VITE_EMULATOR) setHost(`http://${import.meta.env.VITE_EMULATOR}:8080`); // tests sur l'ordinateur
applyStored();
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CatalogProvider>
      <StoreProvider>
        <App />
      </StoreProvider>
    </CatalogProvider>
  </StrictMode>
);
