import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    watch: {
      ignored: ['**/release/**', '**/release-update/**'],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('firestore') || id.includes('@grpc') || id.includes('@opentelemetry')) {
              return 'vendor-firestore';
            }
            if (id.includes('firebase') || id.includes('@firebase')) {
              return 'vendor-firebase-auth';
            }
            if (id.includes('recharts') || id.includes('d3-')) return 'vendor-charts';
            if (id.includes('pdfjs-dist')) return 'vendor-pdf';
            if (id.includes('@mlc-ai/web-llm')) return 'vendor-webllm';
            if (id.includes('lucide-react')) return 'vendor-icons';
            if (id.includes('react-dom') || id.includes('/react/')) return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
});
