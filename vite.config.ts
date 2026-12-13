import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { diagramsApi } from './server/diagramsApi.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), diagramsApi()],
  server: {
    // Writing a saved flow must never trigger a page reload.
    watch: { ignored: ['**/saved_diagrams/**'] },
  },
})
