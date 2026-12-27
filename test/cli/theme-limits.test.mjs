import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { describe, it } from 'node:test';
import { parseThemeCss } from '../../cli/lib/theme/index.mjs';
import { jsImports } from '../../cli/lib/theme-edit.mjs';

const time = (fn) => {
  const start = performance.now();
  let error;
  try {
    fn();
  } catch (caught) {
    error = caught;
  }
  return { ms: performance.now() - start, error };
};

describe('parseThemeCss on hostile input', () => {
  it('refuses more than 200 KB, in words', () => {
    const { error, ms } = time(() => parseThemeCss(`:root{${'--a:1;'.repeat(50_000)}}`));
    assert.equal(error?.name, 'ThemeCssError');
    assert.match(error.message, /more than a theme/);
    assert.ok(ms < 500, `${ms} ms`);
  });

  it('reads a large theme in one pass', () => {
    const { ms, error } = time(() => parseThemeCss(`:root{--radius:1rem;${'--x:a;'.repeat(30_000)}}`));
    assert.equal(error, undefined);
    assert.ok(ms < 300, `${ms} ms`);
  });

  it('stops at a depth limit with a ThemeCssError, not a RangeError', () => {
    const { error } = time(() => parseThemeCss(`${'@layer a{'.repeat(10_000)}${'}'.repeat(10_000)}`));
    assert.equal(error?.name, 'ThemeCssError');
  });

  it('does not slow down on comments that never close or fonts with many quotes', () => {
    assert.ok(time(() => parseThemeCss(`${'/*'.repeat(90_000)}:root{--radius:1rem}`)).ms < 500);
    const quotes = time(() => parseThemeCss(`:root{--radius:1rem;--font-sans:${"'a,".repeat(30_000)}}`));
    assert.ok(quotes.ms < 500, `${quotes.ms} ms`);
  });
});

describe('jsImports on odd lines', () => {
  it('is linear on a long run of spaces after import', () => {
    const { ms } = time(() => jsImports(`import${' '.repeat(20_000)}x\n`));
    assert.ok(ms < 200, `${ms} ms`);
  });

  it('still finds the usual forms', () => {
    const text = "import './a.css';\nimport b from \"b\";\nimport {\n  c,\n} from 'c'\nimport type { D } from 'd';\nimport * as e from 'e';\nimport f, { g } from 'f';\n";
    assert.deepEqual(jsImports(text).map((item) => item.spec), ['./a.css', 'b', 'c', 'd', 'e', 'f']);
  });
});
