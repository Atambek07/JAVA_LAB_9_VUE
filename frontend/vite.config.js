import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Сервер разработки Vite (:5173) пересылает запросы к API и WebSocket в Spring Boot (:8080).
// Для браузера всё идёт с одного адреса, поэтому CORS для REST не нужен.
// Адрес бэкенда можно поменять переменной BACKEND_URL.
const backend = process.env.BACKEND_URL ?? 'http://localhost:8080'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },
    },
  },
  test: {
    environment: 'jsdom',
  },
})
