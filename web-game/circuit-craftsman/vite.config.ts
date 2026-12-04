import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['logic-solver'] },
  plugins: [{
    name: 'circuit-licenses',
    apply: 'build',
    async generateBundle() {
      for (const [name, file] of [['phaser', 'node_modules/phaser/LICENSE.md'], ['logic-solver', 'node_modules/logic-solver/LICENSE'], ['nunito', 'src/fonts/nunito-LICENSE.txt']]) {
        this.emitFile({ type: 'asset', fileName: `licenses/${name}.txt`, source: await readFile(file) });
      }
    },
  }],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'phaser';
        },
      },
    },
  },
  worker: { format: 'es' },
});
