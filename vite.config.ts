import {defineConfig} from 'vite'

export default defineConfig({
  base: '/bubble-town-wash/',
  build: {target: 'es2022', chunkSizeWarningLimit: 2000}
})
