import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@folio/domain': path.resolve(__dirname, 'packages/domain/src/index.ts'),
      '@folio/design': path.resolve(__dirname, 'packages/design/src/index.ts'),
      '@folio/data/server': path.resolve(__dirname, 'packages/data/src/server/index.ts'),
      '@folio/data': path.resolve(__dirname, 'packages/data/src/index.ts'),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/rls/**/*.test.ts'],
    testTimeout: 30000,
    environment: 'node',
  },
});
