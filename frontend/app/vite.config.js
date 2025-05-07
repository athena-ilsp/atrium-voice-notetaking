import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 4000, // Change this to your desired port
    open: true, // Automatically open the browser
    host: true, // Listen on all addresses
    allowedHosts: ['asimov.athenarc.gr'],
  },
})
