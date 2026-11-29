import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // Proxy PocketBase so the app and API share one origin in dev, as they do behind Nginx in production.
    proxy: {
      '/api': 'http://127.0.0.1:8090', // REST API and realtime (SSE)
      '/_/': 'http://127.0.0.1:8090', // PocketBase admin UI
    },
  },
})
