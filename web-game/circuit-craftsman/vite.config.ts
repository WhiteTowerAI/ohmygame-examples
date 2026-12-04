import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['logic-solver'] },
  plugins: [{
    name: 'circuit-licenses',
    apply: 'build',
    async generateBundle() {
      for (const [name, file] of [['phaser', 'phaser/LICENSE.md'], ['lucide', 'lucide/LICENSE'], ['logic-solver', 'logic-solver/LICENSE']]) {
        this.emitFile({ type: 'asset', fileName: `licenses/${name}.txt`, source: await readFile(`node_modules/${file}`) });
      }
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
          if (id.includes('node_modules/lucide')) return 'icons';
        },
      },
    },
  },
  worker: { format: 'es' },
});
