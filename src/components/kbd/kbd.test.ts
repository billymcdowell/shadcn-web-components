import { describe, expect, test } from 'vitest';
import { axeViolations, get, mount, part } from '../../../test/helpers.js';
import './index.js';

const box = (page: Element, selector = 'shadcn-kbd') => part(get(page, selector), 'kbd');

describe('shadcn-kbd', () => {
  test('is a kbd element with the size of the current look', async () => {
    const page = await mount('<shadcn-kbd>S</shadcn-kbd>');
    const style = getComputedStyle(box(page));
    const rect = box(page).getBoundingClientRect();

    expect(box(page).localName).toBe('kbd');
    expect([rect.width, rect.height]).toEqual([20, 20]);
    expect(style.fontFamily).toContain('Geist,');
    expect(style.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    expect(get(page, 'shadcn-kbd').dataset.slot).toBe('kbd');
  });

  test('a group is one kbd around its keys, with a gap between them', async () => {
    const page = await mount('<shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>K</shadcn-kbd></shadcn-kbd-group>');
    const [first, second] = [...page.querySelectorAll('shadcn-kbd')].map((key) => key.getBoundingClientRect());

    expect(part(get(page, 'shadcn-kbd-group'), 'group').localName).toBe('kbd');
    expect(second.left - first.right).toBe(4);
    expect(second.top).toBe(first.top);
    expect(get(page, 'shadcn-kbd-group').dataset.slot).toBe('kbd-group');
  });

  test('right to left, the first key is on the right', async () => {
    const page = await mount(
      '<div dir="rtl"><shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>K</shadcn-kbd></shadcn-kbd-group></div>',
    );
    const [first, second] = [...page.querySelectorAll('shadcn-kbd')].map((key) => key.getBoundingClientRect());

    expect(first.left).toBeGreaterThan(second.right);
  });

  test('an icon in it is 12px', async () => {
    const page = await mount('<shadcn-kbd><svg viewBox="0 0 24 24" aria-hidden="true"></svg></shadcn-kbd>');

    expect(get(page, 'svg').getBoundingClientRect().width).toBe(12);
  });

  test('--kbd-bg, --kbd-color and --kbd-border set its colors', async () => {
    const page = await mount(`
      <shadcn-kbd style="--kbd-bg: rgb(0, 0, 0); --kbd-color: rgb(255, 255, 255); --kbd-border: rgb(255, 0, 0)">S</shadcn-kbd>`);
    const style = getComputedStyle(box(page));

    expect(style.backgroundColor).toBe('rgb(0, 0, 0)');
    expect(style.color).toBe('rgb(255, 255, 255)');
    expect(style.borderTopColor).toBe('rgb(255, 0, 0)');
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(`
      <p>Save with <shadcn-kbd-group><shadcn-kbd>Ctrl</shadcn-kbd><shadcn-kbd>S</shadcn-kbd></shadcn-kbd-group></p>
      <div style="background: var(--muted); padding: 8px"><shadcn-kbd>Esc</shadcn-kbd></div>`);

    expect(await axeViolations(page)).toEqual([]);
  });

  test('long text stays inside a narrow parent', async () => {
    const page = await mount('<div style="width: 60px"><shadcn-kbd>Command Option Escape</shadcn-kbd></div>');

    expect(box(page).getBoundingClientRect().width).toBeLessThanOrEqual(60);
  });
});
