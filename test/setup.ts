import '../src/styles/tokens.css';
import '../src/styles/reset.css';
import { afterEach } from 'vitest';
import { cleanup } from './helpers.ts';

document.body.style.background = 'var(--background)';
document.body.style.color = 'var(--foreground)';

afterEach(cleanup);
