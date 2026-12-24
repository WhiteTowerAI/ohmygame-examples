import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  base: './',
  css: {
    postcss: {
      plugins: [],
    },
  },
  server: {
    open: false,
  },
  resolve: {
    alias: [
      { find: '@', replacement: path.resolve(__dirname, 'src') },
      { find: /^@remake\/data\/etc\/(.+)$/, replacement: path.resolve(__dirname, 'packages/data/etc/$1') },
      { find: /^@remake\/data\/(.+)$/, replacement: path.resolve(__dirname, 'packages/data/dist/$1') },
      { find: '@remake/data', replacement: path.resolve(__dirname, 'packages/data/src/index.ts') },
      { find: /^@remake\/core\/(.+)$/, replacement: path.resolve(__dirname, 'packages/core/src/$1') },
      { find: '@remake/core', replacement: path.resolve(__dirname, 'packages/core/src/index.ts') },
      { find: /^@remake\/hooks\/(.+)$/, replacement: path.resolve(__dirname, 'packages/hooks/src/$1') },
      { find: '@remake/hooks', replacement: path.resolve(__dirname, 'packages/hooks/src/index.ts') },
      { find: '@remake/condition', replacement: path.resolve(__dirname, 'packages/condition/index.ts') },
      { find: '@remake/vitex', replacement: path.resolve(__dirname, 'packages/vitex/index.ts') },
      { find: '@remake/thirdparty-bili-toy', replacement: path.resolve(__dirname, 'thirdparty/bili-toy/index.ts') },
    ],
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
})
