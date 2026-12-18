/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import preact from '@preact/preset-vite'
import Icons from 'unplugin-icons/vite'

export default defineConfig({
  plugins: [preact(), Icons({ compiler: 'jsx', jsx: 'preact', scale: 1 })],
  test: {
    environment: 'jsdom',
    css: { include: /tokens\.css/ },
    setupFiles: ['./src/test/setup.ts'],
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})
