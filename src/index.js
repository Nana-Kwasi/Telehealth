import './styles/inOrder';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import './styles/empty-states.css';
// Last: NessaHub green for the therapy client's pages only.
import './styles/therapy-client-colours.css';
import './styles/therapist-colours.css';
import './styles/therapy-client.css';
import './styles/clinician-homes.css';
import './styles/notice.css';
import { installNotices } from './utils/notice';

installNotices();

const container = document.getElementById('root');
const root = createRoot(container);
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);

