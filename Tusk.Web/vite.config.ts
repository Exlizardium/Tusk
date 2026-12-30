import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && !loadEnv(mode, import.meta.dirname).VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Set it to the address of the API before building.')
  }

  return {
    plugins: [react()],
    test: {
      environment: 'jsdom',
      testTimeout: 15_000,
      setupFiles: ['./vitest.files.ts', './src/test/setup.ts'],
      env: {
        VITE_API_URL: 'http://api.test/',
      },
    },
  }
})
