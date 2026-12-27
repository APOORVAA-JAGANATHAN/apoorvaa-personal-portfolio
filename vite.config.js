import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { localProjectManagerPlugin } from './vite-project-manager.js';

export default defineConfig({
  plugins: [
    react(),
    // Strictly dev-only (`apply: 'serve'`): writes projects.json and public/projects/* locally
    localProjectManagerPlugin()
  ],
  server: {
    port: 5173
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@supabase/') || id.includes('\\node_modules\\@supabase\\')) {
            return 'supabase';
          }
          return undefined;
        }
      }
    }
  }
});
