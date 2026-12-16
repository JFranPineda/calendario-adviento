import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: funciona en github.io/<repo>/ y en un dominio propio sin cambios.
export default defineConfig({ base: './', plugins: [react()], build: { chunkSizeWarningLimit: 900 } });
