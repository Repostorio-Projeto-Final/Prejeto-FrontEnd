import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/Prejeto-FrontEnd/',
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
})
