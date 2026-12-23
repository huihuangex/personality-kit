import { fileURLToPath, URL } from 'node:url';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es'],
      fileName: 'index',
    },
    rollupOptions: {
      // Vue 与 plotly.js 由宿主提供，避免把 4.7MB 的 plotly 打进 kit 产物
      external: ['vue', 'plotly.js', 'plotly.js/dist/plotly.min.js'],
    },
  },
});
