import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
const ASSET_URL = process.env.ASSET_URL || '';

// https://vite.dev/config/
export default defineConfig({
    base: `${ASSET_URL}/atrium/`,
    plugins: [react()],
    server: {
        port: 4000, // Change this to your desired port
        open: true, // Automatically open the browser
        host: true, // Listen on all addresses
        allowedHosts: ['asimov.athenarc.gr', 'borges.ilsp.gr', 'dialogue2.ilsp.gr', 'apps.ilsp.gr']
    },
});
