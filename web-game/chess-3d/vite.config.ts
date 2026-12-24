import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    base: './',
    publicDir: 'public',
    css: {
        postcss: { plugins: [] }
    },
    worker: {
        format: 'es'
    },
    server: {
        host: true,
        open: false
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        sourcemap: false
    },
    plugins: [react()]
})
