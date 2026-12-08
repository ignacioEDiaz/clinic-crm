import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HttpClinicGateway } from './infrastructure/HttpClinicGateway';
import { App } from './ui/App';
import { DataProvider } from './ui/data';
import './ui/theme.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <DataProvider gateway={new HttpClinicGateway()}>
        <App />
      </DataProvider>
    </BrowserRouter>
  </StrictMode>,
);
