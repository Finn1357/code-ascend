import { defineConfig } from 'vitest/config';

// Authoring tools that change content files (npm run content:fill). Never part of npm test.
export default defineConfig({
  test: {
    include: ['test/authoring/**/*.test.ts'],
    environment: 'node',
    testTimeout: 300000,
    pool: 'threads',
  },
});
