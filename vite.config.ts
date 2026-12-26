import { globSync } from 'node:fs';
import { defineConfig } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { visualizer } from 'rollup-plugin-visualizer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default defineConfig({
    base: '/shadcn-web-components/',
    plugins: process.env.ANALYZE
        ? [
              visualizer({
                  filename: 'stats.html',
                  gzipSize: true,
                  brotliSize: true,
                  open: false,
              }),
          ]
        : [],
    build: {
        lib: {
            // Every path that can be imported. What only one of those exports, such as
            // `toast` from `/toast`, is left out of its file if only the root is listed.
            entry: globSync(['src/index.ts', 'src/styles/index.ts', 'src/{components,ai}/*/index.ts'], {
                cwd: __dirname,
            }).map((file) => resolve(__dirname, file)),
            formats: ['es'],
        },
        rollupOptions: {
            external: [
                'lit',
                /^lit\//,
                'chart.js',
                /^chart\.js\//,
                'shiki',
                /^shiki\//,
                '@floating-ui/dom',
                '@lit/context',
            ],
            output: {
                preserveModules: true,
                preserveModulesRoot: 'src',
                entryFileNames: '[name].js',
            },
        },
        sourcemap: true,
        outDir: 'dist',
        emptyOutDir: false,
    },
});
