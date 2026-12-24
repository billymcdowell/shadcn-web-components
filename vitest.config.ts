import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';
import { browsersToRun } from './test/browsers.ts';
import {
  accessibleNodes,
  callInTimeZone,
  emulateMedia,
  holdPointer,
  midnightsInTimeZone,
  movePointer,
  resetPointer,
  tapAt,
} from './test/commands.ts';

export default defineConfig(async () => ({
  // Listed so Vite bundles them up front; finding one mid-run reloads the page.
  optimizeDeps: {
    include: [
      'axe-core',
      'chart.js',
      'chart.js/auto',
      'lit',
      'lit/decorators.js',
      'lit/directives/keyed.js',
      '@floating-ui/dom',
      '@lit/context',
    ],
  },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    setupFiles: ['./test/setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      screenshotFailures: false,
      instances: (await browsersToRun()).map((browser) => ({ browser })),
      commands: {
        accessibleNodes,
        callInTimeZone,
        emulateMedia,
        holdPointer,
        midnightsInTimeZone,
        movePointer,
        resetPointer,
        tapAt,
      },
    },
  },
}));
