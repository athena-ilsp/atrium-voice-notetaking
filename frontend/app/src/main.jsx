import './polyfills';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
    // basename='/': Serves app from root path for Docker compatibility
    // For subdirectory deployment, use: basename='/atrium/'
    <BrowserRouter basename='/atrium/'>
        <App />
    </BrowserRouter>
);
