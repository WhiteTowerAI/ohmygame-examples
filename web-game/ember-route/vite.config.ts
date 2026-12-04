import { readFile } from 'node:fs/promises';
import { defineConfig } from 'vite';

// Publishes the licenses of bundled code and fonts with every build.
export default defineConfig({
  base: './',
  plugins: [{
    name: 'runtime-licenses',
    apply: 'build',
    async generateBundle() {
      for (const [name, file] of [
        ['phaser.txt', 'node_modules/phaser/LICENSE.md'],
        ['eventemitter3.txt', 'node_modules/eventemitter3/LICENSE'],
        ['lilita-one.txt', 'src/fonts/lilita-one-LICENSE.txt'],
        ['nunito.txt', 'src/fonts/nunito-LICENSE.txt'],
        ['project.txt', 'LICENSE'],
        ['credits.md', 'CREDITS.md'],
      ]) {
        this.emitFile({ type: 'asset', fileName: `licenses/${name}`, source: await readFile(file) });
      }
    },
  }],
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
  },
});
