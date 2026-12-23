import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  // Относительные пути к ассетам позволяют класть сборку и в корень,
  // и в любой подкаталог. Сервер должен отдавать каталог с завершающим
  // слэшем (/webadmin/), иначе относительные пути разрешатся от родителя.
  base: './',
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
