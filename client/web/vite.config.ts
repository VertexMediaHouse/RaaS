import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Same-origin /api in dev, so Django needs no CORS setup.
  server: { port: 5173, proxy: { '/api': process.env.VITE_API_URL ?? 'http://localhost:8000' } },
  test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'] },
});
