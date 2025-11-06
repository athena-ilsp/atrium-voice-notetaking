import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

// https://vite.dev/config/
export default defineConfig({
    // base: '/': Serves assets from root path for Docker compatibility  
    // For subdirectory deployment, use: base: '/atrium/'
    base: '/atrium/',
    plugins: [react()],
    server: {
        port: 4000, // Change this to your desired port
        open: true, // Automatically open the browser
        host: true, // Listen on all addresses
        allowedHosts: ['asimov.athenarc.gr', 'borges.ilsp.gr', 'dialogue2.ilsp.gr', 'apps.ilsp.gr']
    },
    define: {
        'global': 'globalThis',
    },
    resolve: {
        alias: {
            buffer: 'buffer',
        },
    },
    optimizeDeps: {
        esbuildOptions: {
            define: {
                global: 'globalThis',
            },
        },
    },
});
