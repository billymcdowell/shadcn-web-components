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
import { separateFirefoxes } from './test/provider.ts';

export default defineConfig(async () => ({
  // Listed so Vite bundles them up front; finding one mid-run reloads the page.
  optimizeDeps: {
    include: [
      'axe-core',
      'chart.js',
      'lit',
      'lit/decorators.js',
      'lit/directives/if-defined.js',
      'lit/directives/keyed.js',
      'lit/directives/live.js',
      'lit/directives/repeat.js',
      '@floating-ui/dom',
      '@lit/context',
    ],
  },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    setupFiles: ['./test/setup.ts'],
    // A browser on a busy machine may take more than the default second to paint.
    expect: { poll: { timeout: 5000 } },
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      screenshotFailures: false,
      instances: (await browsersToRun()).map((browser) => ({
        browser,
        ...(browser === 'firefox' && { provider: separateFirefoxes() }),
      })),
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
