import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // While developing, send every /api call on to the .NET API.
    proxy: {
      '/api': 'http://localhost:5264',
    },
  },
  build: {
    // `npm run build` puts the finished site into the API's wwwroot folder,
    // so the API can serve the whole app from one address.
    outDir: '../ClinicSpace.Api/wwwroot',
    emptyOutDir: true,
  },
})
