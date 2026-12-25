import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const api = process.env.VITE_API_URL ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  envDir: '../..', // the shared root .env; only VITE_* names reach the browser
  // Same origin in dev. Elsewhere set VITE_BACKEND_URL; Django allows FRONTEND_URL (core/cors.py).
  server: { port: 5173, proxy: { '/api': api, '/auth/': api } },
  test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_BACKEND_URL: '' } },
});
