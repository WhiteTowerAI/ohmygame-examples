import wasm from 'vite-plugin-wasm'

export default {
    base: './',
    publicDir: 'public',
    css:
    {
        postcss: { plugins: [] }
    },
    server:
    {
        host: true,
        open: false
    },
    build:
    {
        outDir: 'dist',
        emptyOutDir: true,
        sourcemap: false,
        target: 'es2022'
    },
    plugins:
    [
        wasm()
    ]
}
