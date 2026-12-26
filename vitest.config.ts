import { svelte } from '@sveltejs/vite-plugin-svelte';
import vue from '@vitejs/plugin-vue';
import { playwright } from '@vitest/browser-playwright';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { browsersToRun } from './test/browsers.ts';
import {
  accessibleNodes,
  callInTimeZone,
  emulateMedia,
  holdPointer,
  leaveClipboard,
  midnightsInTimeZone,
  movePointer,
  resetPointer,
  takeClipboard,
  tapAt,
} from './test/commands.ts';
import { separateFirefoxes } from './test/provider.ts';

// What `src/components/code-block/shiki.ts` imports.
const shiki = [
  'core',
  'engine/javascript',
  'themes/github-light-default.mjs',
  'themes/github-dark-default.mjs',
  ...[
    'css',
    'diff',
    'html',
    'javascript',
    'json',
    'jsx',
    'markdown',
    'python',
    'shellscript',
    'sql',
    'tsx',
    'typescript',
    'yaml',
  ].map((language) => `langs/${language}.mjs`),
].map((path) => `shiki/${path}`);

export default defineConfig(async () => ({
  // The small apps in test/frameworks, which use the library by its name.
  plugins: [
    // Svelte takes an element with a hyphen for a plain one, and asks for a role.
    svelte({ onwarn: (warning, warn) => warning.code.startsWith('a11y') || warn?.(warning) }),
    vue({ template: { compilerOptions: { isCustomElement: (tag) => tag.startsWith('shadcn-') } } }),
  ],
  resolve: {
    alias: { '@billy_mcdowell/shadcn-web-components': fileURLToPath(new URL('src/index.ts', import.meta.url)) },
  },
  // Listed so Vite bundles them up front; finding one mid-run reloads the page.
  optimizeDeps: {
    include: [
      'axe-core',
      'chart.js',
      'lit',
      'lit/decorators.js',
      'lit/directive.js',
      'lit/directives/if-defined.js',
      'lit/directives/keyed.js',
      'lit/directives/live.js',
      'lit/directives/repeat.js',
      '@floating-ui/dom',
      '@lit/context',
      'react',
      'react/jsx-dev-runtime',
      'react-dom',
      'react-dom/client',
      'react-dom/server.browser',
      'svelte',
      'vue',
      'vue/server-renderer',
      ...shiki,
    ],
  },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts', 'site/**/*.test.ts'],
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
        leaveClipboard,
        midnightsInTimeZone,
        movePointer,
        resetPointer,
        takeClipboard,
        tapAt,
      },
    },
  },
}));
