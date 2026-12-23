import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/libre-franklin/400.css';
import '@fontsource/libre-franklin/600.css';
import '@fontsource/libre-franklin/700.css';
import '@fontsource/libre-franklin/800.css';
import './style.css';
import App from './App.jsx';
import config from '../firebase-config.js';
import { useDb } from './store.js';

const LocalApp = () => <App {...useDb()} />;
const cloud = config || (import.meta.env.DEV && import.meta.env.VITE_EMULATOR);
const CloudApp = cloud && lazy(() => import('./CloudApp.jsx'));

createRoot(document.getElementById('root')).render(cloud ? <Suspense fallback={null}><CloudApp /></Suspense> : <LocalApp />);
