import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const PTY_PORT = Number(process.env.MOONCODE_PTY_PORT ?? 4317);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/pty': { target: `ws://localhost:${PTY_PORT}`, ws: true },
      '/health': { target: `http://localhost:${PTY_PORT}` },
      '/git-proxy': { target: `http://localhost:${PTY_PORT}` },
      '/api/claude': { target: `http://localhost:${PTY_PORT}` },
    },
  },
  worker: { format: 'es' },
  // Monaco's language workers (TypeScript especially) are inherently large.
  build: { chunkSizeWarningLimit: 8000 },
});
