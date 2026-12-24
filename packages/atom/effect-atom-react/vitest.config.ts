import { inlineSchemaTests } from '@systemfsoftware/effect-schema-vite'
import { defineConfig, sharedConfig } from '@systemfsoftware/vitest-config'
import { playwright } from '@vitest/browser-playwright'

export default defineConfig({
  ...sharedConfig,
  test: {
    ...sharedConfig.test,
    projects: [
      {
        extends: true,
        define: {
          'process.platform': JSON.stringify('linux'),
        },
        test: {
          name: 'browser',
          include: ['./tests/**/*.integration.test.ts', '!./tests/ssr.integration.test.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: 'chromium' }],
          },
        },
      },
      {
        extends: true,
        plugins: [inlineSchemaTests({ shards: 2 })],
        test: {
          name: 'node',
          include: ['./tests/ssr.integration.test.ts', './src/**/*.test.ts'],
          environment: 'node',
        },
      },
    ],
    coverage: {
      ...sharedConfig.test?.coverage,
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}'],
    },
  },
})
