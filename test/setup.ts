import '../src/styles/tokens.css';
import '../src/styles/reset.css';
import { afterEach, vi } from 'vitest';
import { cleanup } from './helpers.ts';

document.body.style.background = 'var(--background)';
document.body.style.color = 'var(--foreground)';

// As long as `expect.poll` waits, which `vitest.config.ts` sets. After the default
// second, a browser on a busy machine may not have painted yet.
const { waitFor } = vi;
vi.waitFor = (callback, options) =>
  waitFor(callback, typeof options === 'number' ? options : { timeout: 5000, ...options });

afterEach(cleanup);
