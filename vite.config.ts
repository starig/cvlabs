import { defineConfig } from 'vitest/config'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins: [tailwind()],
  build: { rollupOptions: { input: ['index.html', 'stats.html'] } },
  test: { include: ['tests/**/*.test.{ts,tsx}'] },
})
