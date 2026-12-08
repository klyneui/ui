import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Resolve `@/…` the way the app does (tsconfig paths, including fallbacks).
  resolve: {
    tsconfigPaths: true,
    // One React for the app code and Testing Library (Bun links packages, Vite could load both paths).
    dedupe: ['react', 'react-dom'],
  },
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', 'dist/**'],
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
  },
})
