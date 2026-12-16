import restart from 'vite-plugin-restart'
import glsl from 'vite-plugin-glsl'

export default {
    base: './',
    root: 'src/', // Sources files (typically where index.html is)
    publicDir: '../static/', // Path from "root" to static assets (files that are served as they are)
    css:
    {
        postcss: { plugins: [] }
    },
    server:
    {
        host: true, // Open to local network and display URL
        open: false
    },
    build:
    {
        outDir: '../dist', // Output in the dist/ folder
        emptyOutDir: true, // Empty the folder first
        sourcemap: true // Add sourcemap
    },
    plugins:
    [
        glsl(), // Support GLSL files
        restart({ restart: [ '../static/**', ] }) // Restart server on static file change
    ],
}