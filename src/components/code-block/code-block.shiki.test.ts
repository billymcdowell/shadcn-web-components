/** With the real Shiki, which the other tests replace. */
import { afterEach, expect, test, vi } from 'vitest';
import { axeViolations, get, mount, part } from '../../../test/helpers.js';
import { shikiLanguages, type CodeBlockContent } from './index.js';

const samples: Record<string, string> = {
  bash: 'if [ -f "$file" ]; then echo "found"; fi # done',
  css: '.card { color: red; /* note */ }',
  diff: '--- a\n+++ b\n@@ -1 +1 @@\n-old\n+new',
  html: '<a href="/docs">Docs</a>',
  javascript: 'const answer = 42; // note',
  json: '{ "name": "demo", "count": 3 }',
  jsx: 'const card = <Card title="One" />;',
  markdown: '# Title\n\nSome **bold** text and `code`.',
  python: 'def greet(name):\n    return f"Hello {name}"',
  sql: "SELECT name FROM users WHERE id = 1 -- note",
  tsx: 'const card: JSX.Element = <Card title="One" />;',
  typescript: 'const answer: number = 42; // note',
  yaml: 'name: demo\non: [push]',
};

afterEach(() => vi.restoreAllMocks());

test('has a sample for every language', () => {
  expect(Object.keys(samples)).toEqual(Object.keys(shikiLanguages));
});

test('highlights every language it knows, and keeps the code as it is', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const page = await mount('<div></div>');
  for (const [language, code] of Object.entries(samples)) {
    const content = document.createElement('shadcn-code-block-content') as CodeBlockContent;
    Object.assign(content, { language, code });
    get(page, 'div').append(content);
  }
  const contents = [...page.querySelectorAll<CodeBlockContent>('shadcn-code-block-content')];
  await vi.waitFor(
    () => {
      const plain = contents.filter((each) => !each.hasAttribute('data-highlighted')).map((each) => each.language);
      expect(plain).toEqual([]);
    },
    { timeout: 10_000 },
  );
  for (const content of contents) {
    const code = part(content, 'code');
    expect(code.textContent).toBe(content.code);
    const colors = new Set([...code.querySelectorAll('.text span')].map((span) => getComputedStyle(span).color));
    expect(colors.size, content.language!).toBeGreaterThan(1);
  }
  expect(await axeViolations(page)).toEqual([]);
  expect(warn).not.toHaveBeenCalled();
});
