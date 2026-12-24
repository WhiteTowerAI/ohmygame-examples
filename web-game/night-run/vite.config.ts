import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  css: {
    postcss: {
      plugins: [],
    },
  },
  server: {
    port: 5350,
    strictPort: true,
  },
  preview: {
    port: 5351,
    strictPort: true,
  },
  worker: {
    format: 'es',
  },
  build: {
    sourcemap: false,
    target: 'es2022',
    assetsDir: 'assets',
  },
});
