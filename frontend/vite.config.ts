import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/components/*.tsx', 'src/hooks/*.ts', 'src/services/*.ts', 'src/App.tsx'],
      exclude: ['**/*.test.*'],
    },
  },
});
