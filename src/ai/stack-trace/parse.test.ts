import { describe, expect, test } from 'vitest';
import { parseStackTrace } from './parse.js';

const places = (stack: string) =>
  parseStackTrace(stack).frames.map((frame) => [
    frame.functionName,
    frame.file,
    frame.line,
    frame.column,
    frame.internal,
  ]);

describe('reading a stack', () => {
  test('from Node', () => {
    const stack = `TypeError: Cannot read properties of undefined (reading 'email')
    at seedUsers (/app/prisma/seed.ts:27:34)
    at async main (file:///app/prisma/seed.ts:51:9)
    at Module._compile (node:internal/modules/cjs/loader:1554:14)
    at Object.transformer (C:\\Program Files (x86)\\app\\node_modules\\tsx\\register.cjs:3:1104)
    at node:internal/main/run_main_module:28:49
    at async Promise.all (index 0)
Caused by: Error: no profile`;
    expect(parseStackTrace(stack).message).toBe("TypeError: Cannot read properties of undefined (reading 'email')");
    expect(parseStackTrace(stack).notes).toEqual(['Caused by: Error: no profile']);
    expect(places(stack)).toEqual([
      ['seedUsers', '/app/prisma/seed.ts', 27, 34, false],
      ['main', 'file:///app/prisma/seed.ts', 51, 9, false],
      ['Module._compile', 'node:internal/modules/cjs/loader', 1554, 14, true],
      ['Object.transformer', 'C:\\Program Files (x86)\\app\\node_modules\\tsx\\register.cjs', 3, 1104, true],
      [undefined, 'node:internal/main/run_main_module', 28, 49, true],
      ['Promise.all', 'index 0', undefined, undefined, true],
    ]);
  });

  test('from Chrome', () => {
    const stack = `Error: one
two
    at new Invoice (http://localhost:5173/src/billing.ts:42:31)
    at http://localhost:5173/src/main.ts:3:1
    at Array.map (<anonymous>)
    at eval (eval at run (http://localhost:5173/src/run.js:5:9), <anonymous>:3:1)
    at chrome-extension://abc/content.js:1:2`;
    expect(parseStackTrace(stack).message).toBe('Error: one\ntwo');
    expect(places(stack)).toEqual([
      ['new Invoice', 'http://localhost:5173/src/billing.ts', 42, 31, false],
      [undefined, 'http://localhost:5173/src/main.ts', 3, 1, false],
      ['Array.map', '<anonymous>', undefined, undefined, true],
      ['eval', 'http://localhost:5173/src/run.js', 5, 9, false],
      [undefined, 'chrome-extension://abc/content.js', 1, 2, true],
    ]);
  });

  test('from Firefox', () => {
    const stack = `formatInvoice@http://localhost:5173/src/billing.ts:42:31
async*InvoiceRow@http://localhost:5173/src/invoice-row.tsx:18:12
renderWithHooks@http://localhost:5173/node_modules/.vite/deps/react-dom.js:11548:26
@https://unpkg.com/react@18/umd/react.js:1:5
`;
    expect(parseStackTrace(stack).message).toBe('');
    expect(places(stack)).toEqual([
      ['formatInvoice', 'http://localhost:5173/src/billing.ts', 42, 31, false],
      ['async*InvoiceRow', 'http://localhost:5173/src/invoice-row.tsx', 18, 12, false],
      ['renderWithHooks', 'http://localhost:5173/node_modules/.vite/deps/react-dom.js', 11548, 26, true],
      [undefined, 'https://unpkg.com/react@18/umd/react.js', 1, 5, false],
    ]);
  });

  test('from Safari', () => {
    const stack = `map@[native code]
global code@http://localhost:5173/src/main.ts:3:1
[native code]
http://localhost:5173/src/anon.js:1:2
https://unpkg.com/react@18/umd/react.js:1:5`;
    expect(places(stack)).toEqual([
      ['map', '[native code]', undefined, undefined, true],
      ['global code', 'http://localhost:5173/src/main.ts', 3, 1, false],
      [undefined, '[native code]', undefined, undefined, true],
      [undefined, 'http://localhost:5173/src/anon.js', 1, 2, false],
      [undefined, 'https://unpkg.com/react@18/umd/react.js', 1, 5, false],
    ]);
  });

  test('from the browser running this test', () => {
    function thrower(): never {
      throw new Error('boom');
    }
    try {
      thrower();
    } catch (error) {
      const { frames } = parseStackTrace((error as Error).stack!);
      expect(frames[0].functionName).toContain('thrower');
      expect(frames[0].file).toContain('parse.test');
      expect(frames[0].line).toBeGreaterThan(0);
    }
    expect.assertions(3);
  });

  test('leaves what is not a frame alone', () => {
    for (const line of [
      'Error: write to bob@example.com: it failed at 10:30:00',
      'at the end of the day',
      'The command exited with code 1',
      '    at seedUsers (app/seed.ts:27:3',
    ]) {
      expect(parseStackTrace(line).frames, line).toEqual([]);
    }
  });
});

describe('a line made to be slow to read', () => {
  test.each([
    ['open brackets', `at ${' ('.repeat(50_000)}`],
    ['dots', '.'.repeat(100_000)],
    ['colons', `at x (${':1'.repeat(50_000)}`],
  ])('of many %s is text', (_name, line) => {
    const start = performance.now();
    expect(parseStackTrace(`Error: x\n${line}`).frames).toEqual([]);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
