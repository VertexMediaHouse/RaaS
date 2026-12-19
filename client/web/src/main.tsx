import { colors, font } from '@raas/tokens';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

for (const [k, v] of Object.entries(colors)) document.documentElement.style.setProperty(`--${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`, v);
document.documentElement.style.setProperty('--font', font.family);

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
