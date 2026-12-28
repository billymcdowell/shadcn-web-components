/** Runs vue-tsc, which cannot use TypeScript 7 yet, on TypeScript 6. */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('vue-tsc').run(require.resolve('@typescript/typescript6/lib/tsc.js'));
