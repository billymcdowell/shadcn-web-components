/**
 * Makes `dist/cdn.js`, the library as one file, from `src/cdn.ts` and the built modules.
 * Chart.js and Shiki stay on jsDelivr: a page downloads them when it shows a chart or highlights code.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { rootDir } from './lib/components.mjs';

const installed = (name) => JSON.parse(readFileSync(join(rootDir, 'node_modules', name, 'package.json'), 'utf8')).version;

const parts = {
  name: 'parts',
  setup({ onResolve, onLoad }) {
    onResolve({ filter: /^\.\/index\.js$/ }, ({ importer }) =>
      importer.endsWith('cdn.ts') ? { path: join(rootDir, 'dist/index.js') } : undefined,
    );
    onResolve({ filter: /\.css\?raw$/ }, ({ path, resolveDir }) => ({ path: join(resolveDir, path.replace('?raw', '')), namespace: 'raw' }));
    onLoad({ filter: /./, namespace: 'raw' }, ({ path }) => ({ contents: readFileSync(path, 'utf8'), loader: 'text' }));
    onResolve({ filter: /^(chart\.js|shiki)(\/|$)/ }, ({ path }) => {
      const [name, ...file] = path.split('/');
      return { path: ['https://cdn.jsdelivr.net/npm', `${name}@${installed(name)}`, ...file, '+esm'].join('/'), external: true };
    });
  },
};

await build({
  entryPoints: [join(rootDir, 'src/cdn.ts')],
  outfile: join(rootDir, 'dist/cdn.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  // Lit asks for its licence to stay with its code.
  legalComments: 'eof',
  plugins: [parts],
});
