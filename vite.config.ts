import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative Pfade: läuft unter games.elmarhepp.de/games/pelagos/ (platform NEUE-APP-PUSH-DEPLOY 5.3)
  base: './',
  server: {
    port: 5173,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
