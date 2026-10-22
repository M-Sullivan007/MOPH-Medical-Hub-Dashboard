/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Fixed at build time so the unused engine's code is dropped from the bundle.
  define: { 'import.meta.env.VITE_ENGINE': JSON.stringify(process.env.VITE_ENGINE ?? 'model') },
  server: {
    host: '127.0.0.1',
    port: 5173,
    // The UI imports ../model (mapping and generated coefficients).
    fs: { allow: ['..'] },
    // Excel mode only (VITE_ENGINE=excel): the Python backend does the calculation.
    proxy: { '/api': 'http://127.0.0.1:8765' },
  },
  test: {
    environment: 'node',
  },
});
