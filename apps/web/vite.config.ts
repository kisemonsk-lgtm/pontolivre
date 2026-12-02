import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode, command }) => ({
  plugins: [react()],
  base: command === 'build' && mode === 'demo' ? '/pontolivre/' : '/',
  define: {
    __DEMO__: JSON.stringify(mode === 'demo'),
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: mode === 'demo' ? 'dist-demo' : 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
}));
