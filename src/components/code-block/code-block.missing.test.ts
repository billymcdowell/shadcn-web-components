import { describe, expect, test, vi } from 'vitest';
import { get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { CodeBlockContent } from './index.js';

// What an app without the optional peer gets from each `import('shiki/…')`.
vi.mock('./shiki.js', () => {
  const missing = async () => {
    throw new Error("Cannot find module 'shiki'");
  };
  return {
    importCore: missing,
    importEngine: missing,
    shikiLanguages: { typescript: missing, python: missing },
    shikiThemes: { light: missing, dark: missing },
  };
});

describe('shadcn-code-block without Shiki', () => {
  test('shows the code plain, with a hint in the console and no error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const page = await mount(`
      <shadcn-code-block-content code="const a = 1;" language="ts"></shadcn-code-block-content>
      <shadcn-code-block-content code="print(1)" language="python"></shadcn-code-block-content>`);
    const [first, second] = [...page.querySelectorAll<CodeBlockContent>('shadcn-code-block-content')];
    await expect.poll(() => warn.mock.calls.length).toBe(1);
    await settle();

    expect(part(first, 'code').textContent).toBe('const a = 1;');
    expect(part(second, 'code').textContent).toBe('print(1)');
    expect(get(page, 'shadcn-code-block-content').hasAttribute('data-highlighted')).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('npm install shiki');
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  test('says nothing for code with no language', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mount('<shadcn-code-block-content code="ls"></shadcn-code-block-content>');
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
