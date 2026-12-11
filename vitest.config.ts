import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    passWithNoTests: false,
    // First local-time Date construction is slow under some sandboxed /
    // fuse-mounted environments; keep the suite robust without changing logic.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
})
