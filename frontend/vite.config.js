import process from 'node:process'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { validateProductionApiBaseUrl } from './src/api/apiBaseUrl.js'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    const rawApiUrl =
      process.env.VITE_API_BASE_URL !== undefined
        ? process.env.VITE_API_BASE_URL
        : env.VITE_API_BASE_URL
    validateProductionApiBaseUrl(rawApiUrl, true)
  }

  return {
    plugins: [react(), tailwindcss()],
  }
})
