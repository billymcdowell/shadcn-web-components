import { globSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { visualizer } from 'rollup-plugin-visualizer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

/** Strings, which stay as they are, then comments, space beside punctuation or after a colon, and any other space. */
const cssSpace = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|\s*\/\*[\s\S]*?\*\/\s*|\s*([{};,])\s*|(:)\s+|\s+/g;

const shorten = (css: string) => css.replace(cssSpace, (_, text, punctuation, colon) => text ?? punctuation ?? colon ?? ' ');

/**
 * Takes the comments and line breaks out of the `css` templates. A minifier sees
 * text there and leaves it, so every page would load them.
 */
function shortStyles(): Plugin {
    return {
        name: 'short-styles',
        renderChunk(code, _chunk, _options, { magicString }) {
            if (!magicString || !code.includes('css`')) return;
            const visit = (node: unknown): void => {
                if (!node || typeof node !== 'object') return;
                const { type, tag, quasi } = node as { type?: string; tag?: { name?: string }; quasi?: { quasis: { start: number; end: number }[] } };
                if (type === 'TaggedTemplateExpression' && tag?.name === 'css') {
                    for (const { start, end } of quasi!.quasis) {
                        const css = code.slice(start, end);
                        const short = shorten(css);
                        if (short !== css) magicString.update(start, end, short);
                    }
                }
                Object.values(node).forEach(visit);
            };
            visit(this.parse(code));
            return { code: magicString };
        },
    };
}

export default defineConfig({
    base: '/shadcn-web-components/',
    plugins: [
        shortStyles(),
        ...(process.env.ANALYZE
            ? [
                  visualizer({
                      filename: 'stats.html',
                      gzipSize: true,
                      brotliSize: true,
                      open: false,
                  }),
              ]
            : []),
    ],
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
