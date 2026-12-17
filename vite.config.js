import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En desarrollo, server.js monta Vite como middleware (un solo proceso y puerto).
// En producción, `npm run build` genera dist/ y server.js lo sirve.
export default defineConfig({
  plugins: [react()],
});
