import { afterEach, describe, expect, test, vi } from 'vitest';
import '../src/cdn.js';
import { get, mount, part } from './helpers.js';

// The file for a CDN brings its own tokens. Those that the other tests load would hide that it did not.
for (const { ownerNode } of [...document.styleSheets]) (ownerNode as Element).remove();

const added: Element[] = [];

function addToHead(css: string) {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.prepend(style);
  added.push(style);
}

afterEach(() => {
  added.splice(0).forEach((element) => element.remove());
  document.documentElement.classList.remove('dark');
});

const background = async (variant = 'default') => {
  const page = await mount(`<shadcn-button variant="${variant}">Save</shadcn-button>`);
  return getComputedStyle(part(get(page, 'shadcn-button'), 'button')).backgroundColor;
};

describe('one script from a CDN', () => {
  test('brings the tokens', async () => {
    expect(getComputedStyle(document.documentElement).getPropertyValue('--primary')).not.toBe('');
    expect(await background()).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('has the dark theme', async () => {
    const light = await background();
    document.documentElement.classList.add('dark');

    expect(await background()).not.toBe(light);
  });

  test("lets the page's own theme win, even one that stands before the script", async () => {
    addToHead(':root { --primary: rgb(1, 2, 3); }');

    expect(await background()).toBe('rgb(1, 2, 3)');
  });

  test('says which elements do not exist', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mount('<shadcn-icon></shadcn-icon><shadcn-icon></shadcn-icon><shadcn-button>Save</shadcn-button><my-icon></my-icon>');

    dispatchEvent(new Event('load'));

    expect(warn.mock.calls.map(([message]) => message)).toEqual([expect.stringContaining('<shadcn-icon> is not an element')]);
    warn.mockRestore();
  });
});
